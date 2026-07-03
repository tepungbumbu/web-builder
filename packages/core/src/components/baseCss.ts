/**
 * @file Structural base CSS for the composite components' `bld-*` classes. This
 * ships once (in the editor globally and inlined into published pages); a node's
 * own styles still override via higher-specificity `[data-cid]` rules.
 */

export const BASE_COMPONENT_CSS = `
.bld-list{margin:0}
.bld-quote cite{display:block;margin-top:8px;font-size:0.85em;opacity:0.8}
.bld-link{cursor:pointer}
.bld-breadcrumb a,.bld-pagination a{text-decoration:none}
.bld-pagination a{display:inline-flex;min-width:32px;height:32px;align-items:center;justify-content:center;border:1px solid var(--colors-border,#e2e8f0);border-radius:6px}
.bld-pagination a.is-current{background:var(--colors-primary,#2563eb);color:#fff;border-color:transparent}
.bld-table th,.bld-table td{border:1px solid var(--colors-border,#e2e8f0);padding:8px 12px;text-align:left}
.bld-table th{background:var(--colors-surface,#f8fafc);font-weight:600}
.bld-progress-fill{height:100%;background:var(--colors-primary,#2563eb)}
.bld-accordion details{border-bottom:1px solid var(--colors-border,#e2e8f0)}
.bld-accordion summary{cursor:pointer;padding:12px 16px;font-weight:600}
.bld-accordion details>div{padding:0 16px 12px}
.bld-tab-list{display:flex;gap:4px;border-bottom:1px solid var(--colors-border,#e2e8f0)}
.bld-tab-list button{border:none;background:none;padding:8px 14px;cursor:pointer;border-bottom:2px solid transparent}
.bld-tab-list button.is-active{border-bottom-color:var(--colors-primary,#2563eb);font-weight:600}
.bld-tab-panel{padding:16px 4px}
.bld-alert-success{background:var(--colors-success,#16a34a)}
.bld-alert-warning{background:var(--colors-warning,#d97706)}
.bld-alert-error{background:var(--colors-error,#dc2626)}
.bld-tooltip{position:relative}
.bld-tooltip-bubble{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:6px;padding:4px 8px;background:#0f172a;color:#fff;border-radius:6px;font-size:12px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity 120ms}
.bld-tooltip:hover .bld-tooltip-bubble{opacity:1}
.bld-tooltip-target{text-decoration:underline dotted;cursor:help}
`;
