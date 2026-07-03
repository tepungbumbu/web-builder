/**
 * @file QG6 component-library tests: every component renders in the editor
 * without errors, design tokens resolve to CSS vars, themes switch, and
 * animations apply timing.
 */

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { COMPONENT_TYPES } from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';
import { EditorWrapper } from '../components/EditorWrapper.js';
import { ThemeStyle } from '../components/ThemeStyle.js';

const store = () => useEditorStore.getState();

/** Render a node id through the editor wrapper inside a DndContext. */
function renderNode(id: string) {
  return render(
    <DndContext>
      <EditorWrapper id={id} />
    </DndContext>,
  );
}

describe('Component library', () => {
  it('renders all components without errors', () => {
    for (const type of COMPONENT_TYPES) {
      const id = store().addComponent(type, null);
      const view = renderNode(id);
      expect(view.container.querySelector(`[data-component-id="${id}"]`)).toBeInTheDocument();
      view.unmount();
    }
  });

  it('applies design tokens by resolving $refs to CSS variables', () => {
    // Badge's default background is `$colors.primary`.
    const id = store().addComponent('Badge', null);
    const { container } = renderNode(id);
    const badge = container.querySelector('.bld-badge');
    expect(badge?.getAttribute('style')).toContain('var(--colors-primary)');
  });

  it('applies animation properties with correct timing', () => {
    const id = store().addComponent('Text', null);
    store().updateComponent(id, {
      props: { animation: { preset: 'fade', durationMs: 600, easing: 'ease-out' } },
    });
    const { container } = renderNode(id);
    const style = container.querySelector(`[data-component-id="${id}"] p`)?.getAttribute('style') ?? '';
    expect(style).toContain('bld-fade');
    expect(style).toContain('600ms');
  });
});

describe('Theme switching', () => {
  it('emits different CSS variables per preset/mode', () => {
    store().setThemePreset('Modern');
    store().setThemeMode('light');
    const light = render(<ThemeStyle />);
    const lightCss = light.container.querySelector('[data-theme-style]')?.textContent ?? '';
    expect(lightCss).toContain('--colors-background: #ffffff;');
    light.unmount();

    store().setThemeMode('dark');
    const dark = render(<ThemeStyle />);
    const darkCss = dark.container.querySelector('[data-theme-style]')?.textContent ?? '';
    expect(darkCss).toContain('--colors-background: #0f172a;');
    expect(darkCss).not.toContain('--colors-background: #ffffff;');
  });
});
