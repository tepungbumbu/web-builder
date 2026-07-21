/**
 * @file Right rail: editable properties of the selected node. Phase 2 adds
 * layout (flexbox/grid), four-side spacing, alignment, and a semantic tag
 * selector. All *style* edits target the active breakpoint (`device`) so the
 * same panel authors responsive overrides; content edits are breakpoint-independent.
 */

import { useState, type ChangeEvent } from 'react';
import type { ComponentNode, StyleMap } from '@builder/core';
import { CONTAINER_TAGS, DEVICE_PRESETS, getComponentSpec, isContainer, resolveStyles } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { useConfirm } from '../hooks/useConfirm.js';
import { asText } from '../utils/strings.js';
import {
  ButtonGroupRow,
  ColorRow,
  GridTemplateEditor,
  Row,
  SelectRow,
  SpacingRow,
  TextRow,
} from './PropertyControls.js';
import { CollapsedRail, CollapseButton } from './CollapseToggle.js';

const FLEX_DIRECTION = ['row', 'column', 'row-reverse', 'column-reverse'];
const JUSTIFY = ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'];
const ALIGN = ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'];
const FLEX_WRAP = ['nowrap', 'wrap', 'wrap-reverse'];
const TEXT_ALIGN = ['left', 'center', 'right', 'justify'];

const inputClass =
  'w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

/** Content editor for the selected node's type-specific props (from registry). */
function ContentEditor({ node }: { node: ComponentNode }) {
  const updateComponent = useEditorStore((s) => s.updateComponent);
  const fields = getComponentSpec(node.type).contentFields;
  if (fields.length === 0) return null;

  return (
    <Section title="Content">
      {fields.map((f) => {
        if (f.kind === 'boolean') {
          return (
            <Row key={f.key} label={f.label}>
              <input
                type="checkbox"
                data-property={f.key}
                checked={node.props[f.key] === true}
                onChange={(e) => {
                  updateComponent(node.id, { props: { [f.key]: e.target.checked } });
                }}
              />
            </Row>
          );
        }
        if (f.kind === 'select') {
          return (
            <Row key={f.key} label={f.label}>
              <select
                className={inputClass}
                data-property={f.key}
                value={asText(node.props[f.key])}
                onChange={(e) => {
                  updateComponent(node.id, { props: { [f.key]: e.target.value } });
                }}
              >
                {(f.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </Row>
          );
        }
        const onChange = (e: ChangeEvent<HTMLInputElement>) => {
          const raw = e.target.value;
          updateComponent(node.id, { props: { [f.key]: f.kind === 'number' ? Number(raw) : raw } });
        };
        return (
          <Row key={f.key} label={f.label}>
            <input
              className={inputClass}
              data-property={f.key}
              type={f.kind === 'number' ? 'number' : f.kind === 'url' ? 'url' : 'text'}
              value={asText(node.props[f.key])}
              onChange={onChange}
            />
          </Row>
        );
      })}
    </Section>
  );
}

/** A titled panel section. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-5" data-section={title}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">{title}</h3>
      {children}
    </section>
  );
}

/** Layout controls for a Container: display + flexbox or grid. */
function LayoutEditor({ node, styles, setStyle }: EditorProps) {
  const updateComponent = useEditorStore((s) => s.updateComponent);
  const display = asText(styles.display) || 'block';

  return (
    <Section title="Layout">
      {node.type === 'Container' && (
        <SelectRow
          label="HTML tag"
          dataAttr="tag"
          value={asText(node.props.tag) || 'div'}
          options={CONTAINER_TAGS}
          onChange={(v) => {
            updateComponent(node.id, { props: { tag: v } });
          }}
        />
      )}
      <ButtonGroupRow
        label="Display"
        dataAttr="display"
        value={display}
        options={[
          { value: 'block', label: 'Block' },
          { value: 'flex', label: 'Flex' },
          { value: 'grid', label: 'Grid' },
        ]}
        onChange={(v) => {
          setStyle({ display: v });
        }}
      />

      {display === 'flex' && (
        <>
          <ButtonGroupRow
            label="Direction"
            dataAttr="flexDirection"
            value={asText(styles.flexDirection) || 'row'}
            options={FLEX_DIRECTION.map((v) => ({ value: v, label: v }))}
            onChange={(v) => {
              setStyle({ flexDirection: v });
            }}
          />
          <SelectRow
            label="Justify content"
            dataAttr="justifyContent"
            value={asText(styles.justifyContent) || 'flex-start'}
            options={JUSTIFY}
            onChange={(v) => {
              setStyle({ justifyContent: v });
            }}
          />
          <SelectRow
            label="Align items"
            dataAttr="alignItems"
            value={asText(styles.alignItems) || 'stretch'}
            options={ALIGN}
            onChange={(v) => {
              setStyle({ alignItems: v });
            }}
          />
          <ButtonGroupRow
            label="Wrap"
            dataAttr="flexWrap"
            value={asText(styles.flexWrap) || 'nowrap'}
            options={FLEX_WRAP.map((v) => ({ value: v, label: v }))}
            onChange={(v) => {
              setStyle({ flexWrap: v });
            }}
          />
          <TextRow
            label="Gap"
            dataAttr="gap"
            value={asText(styles.gap)}
            placeholder="e.g. 12px or 1rem"
            onChange={(v) => {
              setStyle({ gap: v });
            }}
          />
        </>
      )}

      {display === 'grid' && (
        <>
          <GridTemplateEditor
            label="Columns"
            dataAttr="gridTemplateColumns"
            value={asText(styles.gridTemplateColumns)}
            onChange={(v) => {
              setStyle({ gridTemplateColumns: v });
            }}
          />
          <GridTemplateEditor
            label="Rows"
            dataAttr="gridTemplateRows"
            value={asText(styles.gridTemplateRows)}
            onChange={(v) => {
              setStyle({ gridTemplateRows: v });
            }}
          />
          <TextRow
            label="Column gap"
            dataAttr="columnGap"
            value={asText(styles.columnGap)}
            placeholder="e.g. 16px"
            onChange={(v) => {
              setStyle({ columnGap: v });
            }}
          />
          <TextRow
            label="Row gap"
            dataAttr="rowGap"
            value={asText(styles.rowGap)}
            placeholder="e.g. 16px"
            onChange={(v) => {
              setStyle({ rowGap: v });
            }}
          />
        </>
      )}
    </Section>
  );
}

/** Grid placement controls shown when the node's parent is a grid. */
function GridPlacementEditor({ node, styles, setStyle }: EditorProps) {
  const breakpoint = useEditorStore((s) => s.device);
  const parent = useEditorStore((s) => (node.parentId ? s.document.nodes[node.parentId] : undefined));
  const parentIsGrid = parent ? asText(resolveStyles(parent, breakpoint).display) === 'grid' : false;
  if (!parentIsGrid) return null;

  return (
    <Section title="Grid placement">
      <TextRow
        label="Grid column"
        dataAttr="gridColumn"
        value={asText(styles.gridColumn)}
        placeholder="e.g. span 2 or 1 / 3"
        onChange={(v) => {
          setStyle({ gridColumn: v });
        }}
      />
      <TextRow
        label="Grid row"
        dataAttr="gridRow"
        value={asText(styles.gridRow)}
        placeholder="e.g. span 2"
        onChange={(v) => {
          setStyle({ gridRow: v });
        }}
      />
    </Section>
  );
}

/** Spacing editor: four-side padding and margin. */
function SpacingEditor({ styles, setStyle }: EditorProps) {
  return (
    <Section title="Spacing">
      <SpacingRow label="Padding" prop="padding" styles={styles} dataAttr="padding" onChange={setStyle} />
      <SpacingRow label="Margin" prop="margin" styles={styles} dataAttr="margin" onChange={setStyle} />
    </Section>
  );
}

/** Typography + colour controls (for text-bearing components). */
function AppearanceEditor({ node, styles, setStyle }: EditorProps) {
  const showText = node.type === 'Heading' || node.type === 'Text' || node.type === 'Button';
  return (
    <Section title="Appearance">
      {showText && (
        <>
          <ButtonGroupRow
            label="Text align"
            dataAttr="textAlign"
            value={asText(styles.textAlign) || 'left'}
            options={TEXT_ALIGN.map((v) => ({ value: v, label: v }))}
            onChange={(v) => {
              setStyle({ textAlign: v });
            }}
          />
          <ColorRow
            label="Text color"
            dataAttr="color"
            value={asText(styles.color)}
            onChange={(v) => {
              setStyle({ color: v });
            }}
          />
          <TextRow
            label="Font size"
            dataAttr="fontSize"
            value={asText(styles.fontSize)}
            onChange={(v) => {
              setStyle({ fontSize: v });
            }}
          />
        </>
      )}
      <ColorRow
        label="Background"
        dataAttr="backgroundColor"
        value={asText(styles.backgroundColor)}
        onChange={(v) => {
          setStyle({ backgroundColor: v });
        }}
      />
    </Section>
  );
}

/** Shared props for the section editors. */
interface EditorProps {
  node: ComponentNode;
  styles: StyleMap;
  setStyle: (patch: StyleMap) => void;
}

/** The property panel. Shows an empty state when nothing is selected. */
export function PropertyPanel() {
  const [collapsed, setCollapsed] = useState(false);
  const selectedId = useEditorStore((s) => s.selectedId);
  const node = useEditorStore((s) => (selectedId ? s.document.nodes[selectedId] : undefined));
  const breakpoint = useEditorStore((s) => s.device);
  const updateStyle = useEditorStore((s) => s.updateStyle);
  const deleteComponent = useEditorStore((s) => s.deleteComponent);
  const { confirm, dialog } = useConfirm();

  if (collapsed) {
    return <CollapsedRail side="right" label="Expand properties panel" onExpand={() => setCollapsed(false)} />;
  }

  if (!node) {
    return (
      <aside data-property-panel className="flex w-72 flex-col border-l border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="flex justify-end p-2">
          <CollapseButton side="right" label="Collapse properties panel" onCollapse={() => setCollapsed(true)} />
        </div>
        <div className="flex flex-1 items-center justify-center p-4 text-center text-sm text-slate-400 dark:text-slate-500">
          Select a component to edit its properties.
        </div>
      </aside>
    );
  }

  const styles = resolveStyles(node, breakpoint);
  const setStyle = (patch: StyleMap) => {
    updateStyle(node.id, patch, breakpoint);
  };
  const editorProps: EditorProps = { node, styles, setStyle };
  const containerNode = isContainer(node.type);

  const onDelete = async () => {
    const ok = await confirm({
      title: `Delete this ${node.type}?`,
      message: containerNode
        ? `This will remove the ${node.type} and everything inside it. This can't be undone.`
        : `This can't be undone.`,
      confirmLabel: 'Delete',
    });
    if (ok) deleteComponent(node.id);
  };

  return (
    <aside data-property-panel className="w-72 overflow-auto border-l border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{node.type}</h2>
        <div className="flex items-center gap-1">
          <button
            data-action="delete"
            onClick={() => void onDelete()}
            className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
          >
            Delete
          </button>
          <CollapseButton side="right" label="Collapse properties panel" onCollapse={() => setCollapsed(true)} />
        </div>
      </div>
      {dialog}
      <div
        data-editing-breakpoint={breakpoint}
        className="mb-4 rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400"
      >
        Editing <span className="font-semibold text-slate-700 dark:text-slate-200">{DEVICE_PRESETS[breakpoint].label}</span>
        {breakpoint !== 'desktop' && ' override'}
      </div>

      <ContentEditor node={node} />
      {containerNode && <LayoutEditor {...editorProps} />}
      <GridPlacementEditor {...editorProps} />
      <SpacingEditor {...editorProps} />
      <AppearanceEditor {...editorProps} />
    </aside>
  );
}
