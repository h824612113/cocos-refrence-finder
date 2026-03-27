const Fs = require('fs');
const Path = require('path');
const EditorAPI = require('./editor-api');
const Parser = require('./parser');

const CACHE_DIR = Path.join(EditorAPI.getExtensionPath(), '.cache');
const CACHE_PATH = Path.join(CACHE_DIR, 'index.json');

function ensureCacheDir() {
    if (!Fs.existsSync(CACHE_DIR)) {
        Fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
}

function fileExists(path) {
    try {
        return Fs.existsSync(path);
    } catch (error) {
        return false;
    }
}

function safeJsonParse(content) {
    try {
        return JSON.parse(content);
    } catch (error) {
        return null;
    }
}

function normalizeType(assetInfo) {
    return assetInfo.type || assetInfo.importer || 'unknown';
}

function fileMtime(path) {
    try {
        return Fs.statSync(path).mtimeMs;
    } catch (error) {
        return 0;
    }
}

function buildState(indexAsset) {
    if (!indexAsset) {
        return 'no-data';
    }
    if (!indexAsset.file || !fileExists(indexAsset.file)) {
        return 'missing';
    }
    if (indexAsset.mtime !== fileMtime(indexAsset.file)) {
        return 'changed';
    }
    return 'normal';
}

const DataService = {
    index: null,
    lastResult: {
        mode: 'reference',
        roots: [],
        selected: [],
    },

    loadCache() {
        if (!fileExists(CACHE_PATH)) {
            return false;
        }
        try {
            this.index = JSON.parse(Fs.readFileSync(CACHE_PATH, 'utf8'));
            this.prepareIndex();
            return true;
        } catch (error) {
            console.warn('[cocos-reference-finder] Failed to load cache', error);
            return false;
        }
    },

    saveCache() {
        ensureCacheDir();
        Fs.writeFileSync(CACHE_PATH, JSON.stringify(this.index, null, 2));
    },

    prepareIndex() {
        if (!this.index) {
            return;
        }
        if (!this.index.assetsByUuid) {
            this.index.assetsByUuid = Object.create(null);
            for (const asset of this.index.assets || []) {
                this.index.assetsByUuid[asset.uuid] = asset;
            }
        }
        this.index.reverseRefs = Object.create(null);
        for (const asset of this.index.assets || []) {
            for (const depUuid of asset.deps || []) {
                if (!this.index.reverseRefs[depUuid]) {
                    this.index.reverseRefs[depUuid] = [];
                }
                this.index.reverseRefs[depUuid].push(asset.uuid);
            }
        }
    },

    async ensureIndex() {
        if (this.index) {
            return this.index;
        }
        if (this.loadCache()) {
            return this.index;
        }
        await this.buildIndex();
        return this.index;
    },

    async buildIndex() {
        const assetInfos = await EditorAPI.queryAllAssets();
        const assets = [];

        for (const assetInfo of assetInfos) {
            if (!assetInfo || assetInfo.isDirectory || !assetInfo.url || !assetInfo.file) {
                continue;
            }
            if (!assetInfo.url.startsWith('db://assets')) {
                continue;
            }

            const ext = Path.extname(assetInfo.file).toLowerCase();
            let matches = Object.create(null);
            let deps = [];

            if (['.prefab', '.scene', '.anim', '.mtl', '.json', '.meta'].includes(ext)) {
                const content = Fs.readFileSync(assetInfo.file, 'utf8');
                const parsed = safeJsonParse(content);
                if (parsed) {
                    const tree = (ext === '.prefab' || ext === '.scene') ? Parser.parseSceneOrPrefab(parsed) : null;
                    matches = tree ? Parser.collectNodeReferences(tree) : Parser.collectGenericReferences(parsed);
                    deps = Object.keys(matches).filter((uuid) => uuid !== assetInfo.uuid);
                }
            }

            assets.push({
                uuid: assetInfo.uuid,
                name: assetInfo.name,
                url: assetInfo.url,
                file: assetInfo.file,
                type: normalizeType(assetInfo),
                mtime: fileMtime(assetInfo.file),
                deps,
                matches,
            });
        }

        this.index = {
            version: 1,
            builtAt: Date.now(),
            assets,
            assetsByUuid: Object.create(null),
            reverseRefs: Object.create(null),
        };
        this.prepareIndex();
        this.saveCache();
        return this.index;
    },

    getAsset(uuid) {
        return this.index && this.index.assetsByUuid ? this.index.assetsByUuid[uuid] || null : null;
    },

    async getAssetOrQuery(uuid) {
        const indexed = this.getAsset(uuid);
        if (indexed) {
            return indexed;
        }
        const info = await EditorAPI.assetInfoByUuid(uuid);
        if (!info) {
            return null;
        }
        return {
            uuid: info.uuid,
            name: info.name,
            url: info.url,
            file: info.file,
            type: normalizeType(info),
            mtime: info.file ? fileMtime(info.file) : 0,
            deps: [],
            matches: Object.create(null),
        };
    },

    async buildTree(uuids, mode) {
        await this.ensureIndex();
        const roots = [];
        const selected = [];

        for (const uuid of uuids) {
            const asset = await this.getAssetOrQuery(uuid);
            if (!asset) {
                continue;
            }
            selected.push(asset);
            roots.push(await this.buildTreeNode(asset.uuid, mode, []));
        }

        this.lastResult = {
            mode,
            roots,
            selected,
        };
        return this.lastResult;
    },

    async buildTreeNode(uuid, mode, stack) {
        const asset = await this.getAssetOrQuery(uuid);
        const state = buildState(asset);
        const node = {
            uuid,
            name: asset ? asset.name : uuid,
            url: asset ? asset.url : uuid,
            file: asset ? asset.file : '',
            type: asset ? asset.type : 'unknown',
            state,
            relationCount: 0,
            relationDetails: [],
            children: [],
        };

        if (stack.includes(uuid)) {
            return node;
        }

        const nextStack = [...stack, uuid];
        const childUuids = mode === 'depend'
            ? (asset ? asset.deps || [] : [])
            : ((this.index.reverseRefs && this.index.reverseRefs[uuid]) || []);

        for (const childUuid of childUuids) {
            const childAsset = await this.getAssetOrQuery(childUuid);
            const details = mode === 'depend'
                ? ((asset && asset.matches && asset.matches[childUuid]) || [])
                : ((childAsset && childAsset.matches && childAsset.matches[uuid]) || []);

            const childNode = await this.buildTreeNode(childUuid, mode, nextStack);
            childNode.relationDetails = details;
            childNode.relationCount = details.length;
            node.children.push(childNode);
        }

        return node;
    },
};

module.exports = DataService;
