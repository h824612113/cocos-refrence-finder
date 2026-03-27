const Path = require('path');

const AssetDB = {
    async request(method, ...args) {
        return Editor.Message.request('asset-db', method, ...args);
    },
};

const EditorAPI = {
    getProjectPath() {
        return Editor.Project.path;
    },

    getExtensionPath() {
        return Path.join(Editor.Project.path, 'extensions', 'cocos-reference-finder');
    },

    getCurrentSelectedAssets() {
        return Editor.Selection.getSelected('asset');
    },

    async queryAllAssets() {
        return AssetDB.request('query-assets');
    },

    async assetInfoByUuid(uuid) {
        return AssetDB.request('query-asset-info', uuid);
    },

    async assetInfoByUrl(url) {
        return AssetDB.request('query-asset-info', url);
    },

    async urlToFile(url) {
        return AssetDB.request('query-path', url);
    },

    async openAsset(urlOrUuid) {
        return AssetDB.request('open-asset', urlOrUuid);
    },
};

module.exports = EditorAPI;
