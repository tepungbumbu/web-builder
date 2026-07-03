/**
 * @file QG6 tests for the animation system (spec 6.4): keyframes, resolved
 * animation properties, timing, and stagger.
 */

import { describe, it, expect } from 'vitest';
import {
  ANIMATION_PRESETS,
  keyframesFor,
  keyframesForPresets,
  animationStyle,
  animationTotalMs,
  type AnimationConfig,
} from '../index.js';

describe('Animation', () => {
  it('emits keyframes for a preset', () => {
    expect(keyframesFor('fade')).toContain('@keyframes bld-fade');
    expect(keyframesFor('slide-up')).toContain('translateY');
    expect(keyframesFor('none')).toBe('');
  });

  it('dedupes keyframes across presets and skips none', () => {
    const css = keyframesForPresets(['fade', 'fade', 'scale', 'none']);
    expect(css.match(/@keyframes bld-fade/g)).toHaveLength(1);
    expect(css).toContain('@keyframes bld-scale');
  });

  it('resolves animation config to CSS properties with correct timing', () => {
    const cfg: AnimationConfig = { preset: 'fade', durationMs: 500, delayMs: 100, easing: 'ease-in' };
    const style = animationStyle(cfg);
    expect(style.animationName).toBe('bld-fade');
    expect(style.animationDuration).toBe('500ms');
    expect(style.animationDelay).toBe('100ms');
    expect(style.animationTimingFunction).toBe('ease-in');
    expect(style.animationFillMode).toBe('both');
  });

  it('applies per-index stagger to the delay', () => {
    const cfg: AnimationConfig = { preset: 'slide-up', durationMs: 300, staggerMs: 80 };
    expect(animationStyle(cfg, 0).animationDelay).toBe('0ms');
    expect(animationStyle(cfg, 2).animationDelay).toBe('160ms');
    // Total time = duration + (delay + stagger*index).
    expect(animationTotalMs(cfg, 2)).toBe(300 + 160);
  });

  it('the none preset produces no animation', () => {
    expect(animationStyle({ preset: 'none' })).toEqual({});
    expect(animationTotalMs({ preset: 'none' })).toBe(0);
  });

  it('exposes all documented presets', () => {
    expect(ANIMATION_PRESETS).toContain('fade');
    expect(ANIMATION_PRESETS).toContain('scale');
    expect(ANIMATION_PRESETS).toContain('rotate');
  });
});
