/**
 * @file Shared, immutable constants for the builder.
 * These values are consumed by both the editor (`apps/web`) and, later,
 * the renderer and API packages, so they live in `@builder/core`.
 */

/**
 * All component types (Phase 6 library, 30+). The first five are the Phase 1
 * core components; the rest were added with the component library.
 */
export const COMPONENT_TYPES = [
  // Layout
  'Container',
  'Grid',
  'Flex',
  'Divider',
  'Spacer',
  'Hero',
  // Typography
  'Heading',
  'Text',
  'Paragraph',
  'Quote',
  'List',
  // Media
  'Image',
  'Video',
  'Icon',
  'Avatar',
  // Forms
  'Form',
  'Input',
  'Textarea',
  'Select',
  'Checkbox',
  'Radio',
  'Button',
  // Navigation
  'Navbar',
  'Link',
  'Breadcrumb',
  'Pagination',
  // Data
  'Card',
  'Table',
  'Badge',
  'Progress',
  'Accordion',
  'Tabs',
  // Feedback
  'Alert',
  'Toast',
  'Modal',
  'Tooltip',
] as const;

/** Union of the component type string literals. */
export type ComponentType = (typeof COMPONENT_TYPES)[number];

/** Component categories for the sidebar grouping (spec 6.1). */
export const COMPONENT_CATEGORIES = [
  'Layout',
  'Typography',
  'Media',
  'Forms',
  'Navigation',
  'Data',
  'Feedback',
  'Custom',
] as const;

/** A component category. */
export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];

/**
 * Component types that may contain children (valid drop targets). These render
 * as an element wrapping child nodes; everything else is a leaf.
 */
export const CONTAINER_TYPES: ReadonlySet<ComponentType> = new Set([
  'Container',
  'Grid',
  'Flex',
  'Card',
  'Navbar',
  'Form',
  'Hero',
]);

/** Canvas zoom levels exposed by the zoom control, as decimal multipliers. */
export const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5] as const;

/** A single zoom multiplier (e.g. `1` = 100%). */
export type ZoomLevel = (typeof ZOOM_LEVELS)[number];

/** Device presets for the responsive width toggle, in CSS pixels. */
export const DEVICE_PRESETS = {
  desktop: { label: 'Desktop', width: 1440 },
  tablet: { label: 'Tablet', width: 768 },
  mobile: { label: 'Mobile', width: 375 },
} as const;

/** Identifier of a device preset (`'desktop' | 'tablet' | 'mobile'`). */
export type DeviceId = keyof typeof DEVICE_PRESETS;

/**
 * Responsive breakpoints, ordered small → large. `desktop` is the base layer
 * (Phase 1 styles map to it); `tablet` and `mobile` hold overrides.
 */
export const BREAKPOINTS = ['mobile', 'tablet', 'desktop'] as const;

/** A responsive breakpoint id. */
export type Breakpoint = (typeof BREAKPOINTS)[number];

/**
 * `min-width` (px) at which each breakpoint's rules take effect in the
 * generated mobile-first CSS. `mobile` is the base layer (no media query).
 */
export const BREAKPOINT_MIN_WIDTH: Record<Breakpoint, number> = {
  mobile: 0,
  tablet: 768,
  desktop: 1440,
};

/** HTML tag options for the `Container` component (spec 2.4). */
export const CONTAINER_TAGS = [
  'div',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
] as const;

/** A valid semantic tag for a `Container`. */
export type ContainerTag = (typeof CONTAINER_TAGS)[number];

/** Preset spacing steps (px) offered by the spacing editor (spec 2.5). */
export const SPACING_PRESETS = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128] as const;

/** Grid size, in pixels, for the canvas background. */
export const CANVAS_GRID_SIZE = 8;

/** localStorage key under which the editor document is auto-saved. */
export const STORAGE_KEY = 'builder:document:v1';

/** Auto-save debounce interval, in milliseconds. */
export const AUTOSAVE_INTERVAL_MS = 2000;

/** Sentinel `parentId` value marking a component mounted at the canvas root. */
export const ROOT_PARENT_ID = null;
