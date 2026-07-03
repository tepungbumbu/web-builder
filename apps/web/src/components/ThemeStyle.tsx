/**
 * @file Injects the active theme's design tokens as CSS variables, plus the
 * component base styles and animation keyframes, into the document. Switching
 * preset/mode rewrites the `:root` variables, so every `$token`-referencing
 * style (rendered as `var(--…)`) updates live (spec 6.3).
 */

import {
  ANIMATION_PRESETS,
  BASE_COMPONENT_CSS,
  keyframesForPresets,
  resolveTheme,
  tokensToCssVars,
} from '@builder/core';
import { useEditorStore } from '../stores/editorStore.js';

/** Global `<style>` carrying theme variables, base component CSS, keyframes. */
export function ThemeStyle() {
  const themePreset = useEditorStore((s) => s.themePreset);
  const themeMode = useEditorStore((s) => s.themeMode);
  const tokens = resolveTheme(themePreset, themeMode);

  const css = `${tokensToCssVars(tokens)}\n${BASE_COMPONENT_CSS}\n${keyframesForPresets(ANIMATION_PRESETS)}`;
  return <style data-theme-style data-theme={`${themePreset}-${themeMode}`}>{css}</style>;
}
