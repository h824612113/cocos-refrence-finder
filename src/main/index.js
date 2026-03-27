const DataService = require('./data-service');
const EditorAPI = require('./editor-api');

const PANEL_ID = 'cocos-reference-finder';
const CHANNEL_STATE = `${PANEL_ID}:state`;

function isPanelOpened() {
    try {
        if (!Editor.Panel.find) {
            return false;
        }
        return !!Editor.Panel.find(PANEL_ID);
    } catch (error) {
        return false;
    }
}

function findTreeNodeByPath(tree, path) {
    if (!tree || !path) {
        return null;
    }

    const segments = path.split('/').filter(Boolean);
    const walk = (node, index) => {
        if (!node) {
            return null;
        }
        const name = node.name || node.label;
        if (name !== segments[index]) {
            return null;
        }
        if (index === segments.length - 1) {
            return node;
        }
        for (const child of node.children || []) {
            const found = walk(child, index + 1);
            if (found) {
                return found;
            }
        }
        return null;
    };

    const roots = Array.isArray(tree) ? tree : (tree.children || []);
    for (const root of roots) {
        const found = walk(root, 0);
        if (found) {
            return found;
        }
    }
    return null;
}

async function revealEntry(entry) {
    if (!entry || !entry.url) {
        return;
    }

    await EditorAPI.openAsset(entry.url);

    if (!entry.relationDetails || entry.relationDetails.length === 0) {
        const info = await EditorAPI.assetInfoByUrl(entry.url);
        if (info && info.uuid) {
            Editor.Selection.clear('asset');
            Editor.Selection.select('asset', info.uuid);
            Editor.Message.broadcast('scene:focus-on-asset');
        }
        return;
    }

    const detail = entry.relationDetails.find((item) => item.nodePath) || null;
    if (!detail) {
        return;
    }

    for (let attempt = 0; attempt < 8; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 150));
        try {
            const tree = await Editor.Message.request('scene', 'query-node-tree');
            const node = findTreeNodeByPath(tree, detail.nodePath);
            const nodeUuid = node && (node.uuid || node.id);
            if (nodeUuid) {
                Editor.Selection.clear('node');
                Editor.Selection.select('node', nodeUuid, true, true);
                return;
            }
        } catch (error) {
        }
    }
}

async function syncPanelState(options = {}) {
    const { ensureOpen = false } = options;
    const state = {
        hasIndex: !!DataService.index,
        builtAt: DataService.index ? DataService.index.builtAt : 0,
        mode: DataService.lastResult.mode,
        roots: DataService.lastResult.roots,
        selected: DataService.lastResult.selected,
    };
    if (ensureOpen || !isPanelOpened()) {
        await Editor.Panel.open(PANEL_ID);
    }
    setTimeout(() => {
        Editor.Message.broadcast(CHANNEL_STATE, state);
    }, 80);
}

async function findSelected(mode = 'reference') {
    const uuids = EditorAPI.getCurrentSelectedAssets();
    if (uuids.length === 0) {
        await syncPanelState({ ensureOpen: true });
        return;
    }
    await DataService.buildTree(uuids, mode);
    await syncPanelState({ ensureOpen: isPanelOpened() ? false : true });
}

module.exports = {
    methods: {
        async openPanel() {
            await syncPanelState({ ensureOpen: true });
        },

        async findSelected() {
            await findSelected(DataService.lastResult.mode || 'reference');
        },

        async refreshIndex() {
            await DataService.buildIndex();
            await syncPanelState({ ensureOpen: false });
        },

        async revealEntry(entry) {
            await revealEntry(entry);
        },

        async getPanelState() {
            await DataService.ensureIndex();
            return {
                hasIndex: !!DataService.index,
                builtAt: DataService.index ? DataService.index.builtAt : 0,
                mode: DataService.lastResult.mode,
                roots: DataService.lastResult.roots,
                selected: DataService.lastResult.selected,
            };
        },

        async setMode(mode) {
            const uuids = (DataService.lastResult.selected || []).map((item) => item.uuid);
            if (uuids.length === 0) {
                DataService.lastResult.mode = mode;
                await syncPanelState({ ensureOpen: false });
                return;
            }
            await DataService.buildTree(uuids, mode);
            await syncPanelState({ ensureOpen: false });
        },
    },

    async load() {
        DataService.loadCache();
    },

    unload() {
    },
};
