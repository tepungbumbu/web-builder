/**
 * @file Animation system (spec 6.4): preset entrance/exit animations with
 * duration, easing, delay, and per-item stagger. Emits real `@keyframes` + a
 * per-node rule so animations work identically in the editor and in published
 * static HTML (no runtime JS required for on-load animations).
 */

/** Built-in animation presets. */
export const ANIMATION_PRESETS = ['none', 'fade', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'scale', 'rotate'] as const;

/** A preset animation name. */
export type AnimationPreset = (typeof ANIMATION_PRESETS)[number];

/** When an animation runs. */
export type AnimationTrigger = 'load' | 'scroll' | 'hover';

/** Easing options exposed in the UI. */
export const EASINGS = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'] as const;
export type Easing = (typeof EASINGS)[number];

/** A node's animation configuration. */
export interface AnimationConfig {
  preset: AnimationPreset;
  trigger?: AnimationTrigger;
  durationMs?: number;
  delayMs?: number;
  easing?: Easing;
  /** Per-index stagger (ms) added to the delay for children/lists. */
  staggerMs?: number;
}

/** `@keyframes` bodies for each preset (`from`/`to`). */
const KEYFRAMES: Record<Exclude<AnimationPreset, 'none'>, string> = {
  fade: 'from{opacity:0}to{opacity:1}',
  'slide-up': 'from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}',
  'slide-down': 'from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:translateY(0)}',
  'slide-left': 'from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}',
  'slide-right': 'from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:translateX(0)}',
  scale: 'from{opacity:0;transform:scale(0.9)}to{opacity:1;transform:scale(1)}',
  rotate: 'from{opacity:0;transform:rotate(-6deg) scale(0.98)}to{opacity:1;transform:rotate(0) scale(1)}',
};

/** Default duration by preset (ms). */
const DEFAULT_DURATION = 400;

/** The `@keyframes` block for a preset (empty for `none`). */
export function keyframesFor(preset: AnimationPreset): string {
  if (preset === 'none') return '';
  return `@keyframes bld-${preset} { ${KEYFRAMES[preset]} }`;
}

/** All keyframe blocks (deduped) for the presets actually used. */
export function keyframesForPresets(presets: Iterable<AnimationPreset>): string {
  const seen = new Set<AnimationPreset>();
  const blocks: string[] = [];
  for (const preset of presets) {
    if (preset === 'none' || seen.has(preset)) continue;
    seen.add(preset);
    blocks.push(keyframesFor(preset));
  }
  return blocks.join('\n');
}

/**
 * Resolve an animation config into concrete CSS `animation` properties.
 *
 * @param config - The node's animation config.
 * @param index - Position among siblings, for stagger (defaults to 0).
 * @returns A style map (empty for the `none` preset).
 */
export function animationStyle(config: AnimationConfig, index = 0): Record<string, string> {
  if (config.preset === 'none') return {};
  const duration = config.durationMs ?? DEFAULT_DURATION;
  const delay = (config.delayMs ?? 0) + (config.staggerMs ?? 0) * index;
  const easing = config.easing ?? 'ease-out';
  const fill = 'both';
  return {
    animationName: `bld-${config.preset}`,
    animationDuration: `${String(duration)}ms`,
    animationDelay: `${String(delay)}ms`,
    animationTimingFunction: easing,
    animationFillMode: fill,
  };
}

/**
 * Total time (ms) from start until an animation finishes, for a given index —
 * used to reason about/verify timing.
 */
export function animationTotalMs(config: AnimationConfig, index = 0): number {
  if (config.preset === 'none') return 0;
  const duration = config.durationMs ?? DEFAULT_DURATION;
  const delay = (config.delayMs ?? 0) + (config.staggerMs ?? 0) * index;
  return duration + delay;
}
