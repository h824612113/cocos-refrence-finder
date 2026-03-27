const PANEL_ID = 'cocos-reference-finder';
const CHANNEL_STATE = `${PANEL_ID}:state`;

function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderDetails(details) {
    if (!Array.isArray(details) || details.length === 0) {
        return '';
    }
    return `
        <div class="rf-details">
            ${details.map((detail) => `
                <div class="rf-detail">
                    ${detail.nodePath ? `<div><span>Node</span>${escapeHtml(detail.nodePath)}</div>` : ''}
                    ${detail.component ? `<div><span>Component</span>${escapeHtml(detail.component)}</div>` : ''}
                    ${detail.property ? `<div><span>Property</span>${escapeHtml(detail.property)}</div>` : ''}
                </div>
            `).join('')}
        </div>
    `;
}

function renderNode(node, depth = 0) {
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    return `
        <div class="rf-node depth-${Math.min(depth, 6)}">
            <div class="rf-row" data-entry='${escapeHtml(JSON.stringify({
                uuid: node.uuid,
                url: node.url,
                relationDetails: node.relationDetails || [],
            }))}'>
                <div class="rf-main">
                    <span class="rf-name">${escapeHtml(node.name)}</span>
                    <span class="rf-type">${escapeHtml(node.type)}</span>
                    <span class="rf-state state-${escapeHtml(node.state)}">${escapeHtml(node.state)}</span>
                </div>
                <div class="rf-url">${escapeHtml(node.url)}</div>
                ${renderDetails(node.relationDetails)}
            </div>
            ${hasChildren ? `<div class="rf-children">${node.children.map((child) => renderNode(child, depth + 1)).join('')}</div>` : ''}
        </div>
    `;
}

const style = `
    .rf-root {
        box-sizing: border-box;
        min-height: 100%;
        padding: 12px;
        color: var(--color-normal-contrast);
        background: var(--color-normal-fill-emphasis);
        font-size: 13px;
    }
    .rf-toolbar {
        display: flex;
        gap: 8px;
        align-items: center;
        margin-bottom: 12px;
        flex-wrap: wrap;
    }
    .rf-status {
        margin-left: auto;
        opacity: 0.8;
    }
    .rf-empty {
        padding: 32px 0;
        opacity: 0.75;
    }
    .rf-section {
        border: 1px solid var(--color-default-border);
        border-radius: 10px;
        margin-bottom: 12px;
        background: var(--color-normal-fill);
    }
    .rf-section-title {
        padding: 10px 12px;
        font-weight: 700;
        border-bottom: 1px solid var(--color-default-border);
    }
    .rf-tree {
        padding: 6px 10px 10px;
    }
    .rf-node {
        margin-left: 0;
    }
    .rf-children {
        margin-left: 18px;
        border-left: 1px solid rgba(255,255,255,0.08);
        padding-left: 10px;
    }
    .rf-row {
        padding: 8px 10px;
        border-radius: 8px;
        cursor: pointer;
    }
    .rf-row:hover {
        background: rgba(255,255,255,0.05);
    }
    .rf-main {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
    }
    .rf-name {
        font-weight: 700;
    }
    .rf-type {
        opacity: 0.75;
    }
    .rf-state {
        border-radius: 999px;
        padding: 1px 7px;
        font-size: 12px;
        text-transform: uppercase;
    }
    .state-normal {
        background: rgba(66, 185, 131, 0.18);
    }
    .state-changed {
        background: rgba(255, 179, 71, 0.18);
    }
    .state-missing, .state-no-data {
        background: rgba(255, 99, 71, 0.18);
    }
    .rf-url {
        margin-top: 3px;
        opacity: 0.8;
        word-break: break-all;
    }
    .rf-details {
        margin-top: 6px;
        display: grid;
        gap: 4px;
    }
    .rf-detail div {
        display: grid;
        grid-template-columns: 72px 1fr;
        gap: 8px;
        word-break: break-all;
    }
    .rf-detail span {
        opacity: 0.75;
    }
`;

module.exports = Editor.Panel.define({
    template: `
        <div class="rf-root">
            <div class="rf-toolbar">
                <ui-button id="refresh">Refresh Index</ui-button>
                <ui-button id="find">Find Selected</ui-button>
                <ui-button id="mode-reference">Reference</ui-button>
                <ui-button id="mode-depend">Depend</ui-button>
                <div id="status" class="rf-status"></div>
            </div>
            <div id="content" class="rf-empty">Loading...</div>
        </div>
    `,
    style,
    $: {
        refresh: '#refresh',
        find: '#find',
        modeReference: '#mode-reference',
        modeDepend: '#mode-depend',
        status: '#status',
        content: '#content',
    },
    listeners: {
        async show() {
            await this.refreshState();
        },
        async focus() {
            await this.refreshState();
        },
    },
    methods: {
        async refreshState() {
            const state = await Editor.Message.request(PANEL_ID, 'get-panel-state');
            this.applyState(state);
        },

        applyState(state) {
            this._state = state;
            this.$.status.textContent = state.hasIndex
                ? `Index: ${new Date(state.builtAt).toLocaleString()} | Mode: ${state.mode}`
                : 'Index not built';

            if (!Array.isArray(state.roots) || state.roots.length === 0) {
                this.$.content.innerHTML = '<div class="rf-empty">Select asset(s), then click "Find Selected".</div>';
                return;
            }

            this.$.content.innerHTML = state.roots.map((root) => `
                <section class="rf-section">
                    <div class="rf-section-title">${escapeHtml(root.url)}</div>
                    <div class="rf-tree">${renderNode(root)}</div>
                </section>
            `).join('');
        },

        bindActions() {
            const bindButton = (element, handler) => {
                element.addEventListener('confirm', handler);
                element.addEventListener('click', handler);
            };
            bindButton(this.$.refresh, async () => {
                await Editor.Message.request(PANEL_ID, 'refresh-index');
                await this.refreshState();
            });
            bindButton(this.$.find, async () => {
                await Editor.Message.request(PANEL_ID, 'find-selected');
                await this.refreshState();
            });
            bindButton(this.$.modeReference, async () => {
                await Editor.Message.request(PANEL_ID, 'set-mode', 'reference');
                await this.refreshState();
            });
            bindButton(this.$.modeDepend, async () => {
                await Editor.Message.request(PANEL_ID, 'set-mode', 'depend');
                await this.refreshState();
            });
            this.$.content.addEventListener('click', async (event) => {
                const row = event.target.closest('.rf-row');
                if (!row) {
                    return;
                }
                const entry = JSON.parse(row.dataset.entry);
                await Editor.Message.request(PANEL_ID, 'reveal-entry', entry);
            });
        },

        bindStateChannel() {
            Editor.Message.addBroadcastListener(CHANNEL_STATE, (state) => {
                this.applyState(state);
            });
        },

    },
    ready() {
        this._state = null;
        this.bindActions();
        this.bindStateChannel();
        this.refreshState();
    },
});
