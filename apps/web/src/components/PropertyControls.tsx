/* eslint-disable react-refresh/only-export-components --
   This module is a library of presentational controls plus the small
   `parseTracks` helper they share; they always ship together. */
/**
 * @file Reusable, presentational property-panel controls. Each is a controlled
 * input that reports changes through an `onChange` callback; none touch the
 * store directly, so they stay easy to test and reuse across sections.
 */

import type { StyleMap } from '@builder/core';
import { SPACING_PRESETS } from '@builder/core';
import { asText } from '../utils/strings.js';

const inputClass =
  'w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

/** A labelled control row. */
export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </span>
      {children}
    </label>
  );
}

/** A `<select>` bound to one value. */
export function SelectRow({
  label,
  value,
  options,
  dataAttr,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  dataAttr?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Row label={label}>
      <select
        className={inputClass}
        data-control={dataAttr}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </Row>
  );
}

/** A segmented button group for a small set of mutually-exclusive options. */
export function ButtonGroupRow({
  label,
  value,
  options,
  dataAttr,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  dataAttr?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Row label={label}>
      <div className="flex flex-wrap gap-1" data-control={dataAttr} role="group" aria-label={label}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            data-value={opt.value}
            aria-pressed={value === opt.value}
            title={opt.value}
            onClick={() => {
              onChange(opt.value);
            }}
            className={`rounded border px-2 py-1 text-xs ${
              value === opt.value
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </Row>
  );
}

/** A free-text input row (e.g. CSS length or template string). */
export function TextRow({
  label,
  value,
  placeholder,
  dataAttr,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  dataAttr?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Row label={label}>
      <input
        className={inputClass}
        data-control={dataAttr}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </Row>
  );
}

/** A colour input row. */
export function ColorRow({
  label,
  value,
  dataAttr,
  onChange,
}: {
  label: string;
  value: string;
  dataAttr?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Row label={label}>
      <input
        className={inputClass}
        data-control={dataAttr}
        type="color"
        value={value || '#000000'}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </Row>
  );
}

/** Split a grid-template string into its track tokens. */
export function parseTracks(template: string): string[] {
  const trimmed = template.trim();
  return trimmed === '' ? [] : trimmed.split(/\s+/);
}

/**
 * Visual grid-track editor (spec 2.2). Shows one editable token per track with
 * a remove button, plus an "add" button. Track values are free text so any CSS
 * unit works (`1fr`, `200px`, `20%`, `auto`).
 */
export function GridTemplateEditor({
  label,
  value,
  dataAttr,
  onChange,
}: {
  label: string;
  value: string;
  dataAttr?: string;
  onChange: (template: string) => void;
}) {
  const tracks = parseTracks(value);
  const commit = (next: string[]) => {
    onChange(next.join(' '));
  };

  return (
    <Row label={label}>
      <div className="flex flex-col gap-1" data-control={dataAttr}>
        {tracks.map((track, i) => (
          <div key={i} className="flex items-center gap-1">
            <input
              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              data-track={i}
              value={track}
              onChange={(e) => {
                commit(tracks.map((t, j) => (j === i ? e.target.value : t)));
              }}
            />
            <button
              type="button"
              data-track-remove={i}
              title="Remove track"
              className="rounded border border-slate-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950"
              onClick={() => {
                commit(tracks.filter((_, j) => j !== i));
              }}
            >
              −
            </button>
          </div>
        ))}
        <button
          type="button"
          data-track-add
          className="rounded border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          onClick={() => {
            commit([...tracks, '1fr']);
          }}
        >
          + Add track ({tracks.length})
        </button>
      </div>
    </Row>
  );
}

/** Options for a spacing side selector: presets plus a blank "unset". */
const SPACING_OPTIONS = ['', ...SPACING_PRESETS.map((n) => `${String(n)}px`)];

/**
 * Four-side spacing editor for `padding` or `margin`. Renders top/right/bottom/
 * left preset selectors plus an "all" shortcut. Values are written as
 * `paddingTop`, `paddingRight`, … so each side is independent.
 */
export function SpacingRow({
  label,
  prop,
  styles,
  dataAttr,
  onChange,
}: {
  label: string;
  prop: 'padding' | 'margin';
  styles: StyleMap;
  dataAttr?: string;
  onChange: (patch: StyleMap) => void;
}) {
  const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
  const sideValue = (side: string) => asText(styles[`${prop}${side}`]);

  return (
    <Row label={label}>
      <div className="grid grid-cols-4 gap-1" data-control={dataAttr}>
        {sides.map((side) => (
          <select
            key={side}
            title={`${prop} ${side.toLowerCase()}`}
            data-side={`${prop}-${side.toLowerCase()}`}
            className="rounded border border-slate-200 bg-white px-1 py-1 text-xs outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            value={sideValue(side)}
            onChange={(e) => {
              onChange({ [`${prop}${side}`]: e.target.value });
            }}
          >
            {SPACING_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === '' ? side : opt}
              </option>
            ))}
          </select>
        ))}
      </div>
      <button
        type="button"
        data-spacing-all={prop}
        className="mt-1 text-[11px] text-blue-600 hover:underline dark:text-blue-400"
        onClick={() => {
          // Apply the top value to all four sides.
          const all = sideValue('Top');
          onChange({
            [`${prop}Top`]: all,
            [`${prop}Right`]: all,
            [`${prop}Bottom`]: all,
            [`${prop}Left`]: all,
          });
        }}
      >
        Apply top to all sides
      </button>
    </Row>
  );
}
