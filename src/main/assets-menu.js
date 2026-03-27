function createMenuItem() {
    return {
        label: 'Find References',
        async click() {
            await Editor.Message.request('cocos-reference-finder', 'find-selected');
        },
    };
}

exports.onAssetMenu = function onAssetMenu() {
    return [createMenuItem()];
};

exports.onDBMenu = function onDBMenu() {
    return [];
};

exports.onPanelMenu = function onPanelMenu() {
    return [];
};
