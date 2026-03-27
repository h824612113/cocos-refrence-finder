function isObject(value) {
    return value && Object.prototype.toString.call(value) === '[object Object]';
}

function addUuidRecord(map, uuid, detail) {
    if (!uuid) {
        return;
    }
    if (!map[uuid]) {
        map[uuid] = [];
    }
    map[uuid].push(detail);
}

function collectUuidMap(target, context, map) {
    if (Array.isArray(target)) {
        for (const item of target) {
            collectUuidMap(item, context, map);
        }
        return;
    }

    if (!isObject(target)) {
        return;
    }

    if (typeof target.__uuid__ === 'string') {
        addUuidRecord(map, target.__uuid__, {
            nodePath: context.nodePath || '',
            component: context.component || '',
            property: context.property || '',
        });
    }

    for (const [key, value] of Object.entries(target)) {
        const nextContext = { ...context };
        if (!nextContext.property && key !== '__uuid__' && key !== '__expectedType__') {
            nextContext.property = key;
        }
        collectUuidMap(value, nextContext, map);
    }
}

function extractValidInfo(source) {
    const result = Object.create(null);
    if (!source || typeof source !== 'object') {
        return result;
    }

    for (const key of ['__type__', '_name', 'fileId']) {
        if (source[key] !== undefined) {
            result[key] = source[key];
        }
    }

    for (const [key, value] of Object.entries(source)) {
        if (value && typeof value === 'object') {
            result[key] = value;
        }
    }

    return result;
}

function convertNode(source, nodeId, parent) {
    const srcNode = source[nodeId];
    if (!srcNode) {
        return null;
    }

    const node = Object.create(null);
    node.name = srcNode._name || '(Unnamed)';
    node.id = nodeId;
    node.uuid = srcNode._id || '';
    node.type = srcNode.__type__;
    const parentPath = parent.path || null;
    node.path = parentPath ? `${parentPath}/${node.name}` : node.name;

    const srcPrefab = srcNode._prefab;
    if (srcPrefab && typeof srcPrefab.__id__ === 'number') {
        node.prefab = extractValidInfo(source[srcPrefab.__id__]);
    }

    node.components = [];
    const srcComponents = srcNode._components;
    if (Array.isArray(srcComponents)) {
        for (const compRef of srcComponents) {
            const compId = compRef && compRef.__id__;
            if (typeof compId === 'number') {
                node.components.push(extractValidInfo(source[compId]));
            }
        }
    }

    node.children = [];
    const srcChildren = srcNode._children;
    if (Array.isArray(srcChildren)) {
        for (const childRef of srcChildren) {
            const childId = childRef && childRef.__id__;
            if (typeof childId === 'number') {
                const childNode = convertNode(source, childId, node);
                if (childNode) {
                    node.children.push(childNode);
                }
            }
        }
    }

    return node;
}

function parseSceneOrPrefab(source) {
    const root = Array.isArray(source) ? source[0] : null;
    const type = root && root.__type__;
    if (type === 'cc.SceneAsset') {
        const sceneId = root.scene && root.scene.__id__;
        const sceneNode = source[sceneId];
        const children = sceneNode && sceneNode._children;
        if (typeof sceneId !== 'number' || !Array.isArray(children)) {
            return null;
        }
        const tree = {
            type: 'cc.Scene',
            children: [],
        };
        for (const child of children) {
            const nodeId = child && child.__id__;
            if (typeof nodeId === 'number') {
                const node = convertNode(source, nodeId, tree);
                if (node) {
                    tree.children.push(node);
                }
            }
        }
        return tree;
    }
    if (type === 'cc.Prefab') {
        const nodeId = root.data && root.data.__id__;
        if (typeof nodeId !== 'number') {
            return null;
        }
        const tree = {
            type: 'cc.Prefab',
            children: [],
        };
        const node = convertNode(source, nodeId, tree);
        if (node) {
            tree.children.push(node);
        }
        return tree;
    }
    return null;
}

function collectNodeReferences(tree) {
    const map = Object.create(null);

    const walk = (node) => {
        if (!node) {
            return;
        }

        if (node.prefab) {
            collectUuidMap(node.prefab, { nodePath: node.path }, map);
        }

        for (const component of node.components || []) {
            const componentType = component.__type__ || '';
            for (const [key, value] of Object.entries(component)) {
                if (key === '__type__' || key === '_name' || key === 'fileId') {
                    continue;
                }
                collectUuidMap(value, {
                    nodePath: node.path,
                    component: componentType,
                    property: key,
                }, map);
            }
        }

        for (const child of node.children || []) {
            walk(child);
        }
    };

    for (const child of tree.children || []) {
        walk(child);
    }

    return map;
}

function collectGenericReferences(source) {
    const map = Object.create(null);
    collectUuidMap(source, {}, map);
    return map;
}

module.exports = {
    parseSceneOrPrefab,
    collectNodeReferences,
    collectGenericReferences,
};
