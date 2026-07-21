/**
 * @file Shared collapse/expand affordances for the left (Sidebar) and right
 * (PropertyPanel) rails: a thin rail shown when collapsed, and a chevron
 * button for the expanded header. Chevrons point the direction the panel
 * will move — outward to collapse, inward to expand.
 */

type Side = 'left' | 'right';

/** The slim strip shown in place of a collapsed side panel. */
export function CollapsedRail({ side, label, onExpand }: { side: Side; label: string; onExpand: () => void }) {
  const border = side === 'left' ? 'border-r' : 'border-l';
  const chevron = side === 'left' ? '▶' : '◀';
  return (
    <div className={`flex w-6 flex-col items-center border-slate-200 bg-slate-50 py-2 dark:border-slate-700 dark:bg-slate-950 ${border}`}>
      <button
        type="button"
        data-action={`expand-${side}-panel`}
        aria-label={label}
        title={label}
        onClick={onExpand}
        className="rounded p-1 text-xs text-slate-400 hover:bg-slate-200 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300"
      >
        {chevron}
      </button>
    </div>
  );
}

/** The chevron button an expanded panel renders in its own header to collapse itself. */
export function CollapseButton({ side, label, onCollapse }: { side: Side; label: string; onCollapse: () => void }) {
  const chevron = side === 'left' ? '◀' : '▶';
  return (
    <button
      type="button"
      data-action={`collapse-${side}-panel`}
      aria-label={label}
      title={label}
      onClick={onCollapse}
      className="rounded p-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300"
    >
      {chevron}
    </button>
  );
}
