/**
 * @file The editor's singleton {@link PluginRegistry} plus helpers that resolve
 * a component type's spec/metadata from built-ins first, then installed plugins.
 * Plugin components flow through the same registry-driven rendering as built-ins.
 */

import { PluginRegistry, lookupSpec, type ComponentSpec, type Plugin } from '@builder/core';

/** The editor-wide plugin registry (single instance). */
export const pluginRegistry = new PluginRegistry();

/** Install a plugin into the editor registry. */
export function installPlugin(plugin: Plugin): void {
  pluginRegistry.register(plugin);
}

/** Resolve a component spec (built-in or plugin) by type. */
export function specFor(type: string): ComponentSpec | undefined {
  return lookupSpec(type, pluginRegistry);
}

/** Sidebar/tree metadata for a component type, with a safe fallback. */
export function metaFor(type: string): { label: string; icon: string; description: string } {
  const spec = specFor(type);
  return spec
    ? { label: spec.label, icon: spec.icon, description: spec.description }
    : { label: type, icon: '▪', description: '' };
}

const CUSTOM_TYPE_PREFIX = 'custom/';

/** The `type` key a user-created custom component registers under. */
export function customComponentType(id: string): string {
  return `${CUSTOM_TYPE_PREFIX}${id}`;
}

/** Recover a custom component's id from its `type` key, or `null` if it isn't one. */
export function parseCustomComponentId(type: string): string | null {
  return type.startsWith(CUSTOM_TYPE_PREFIX) ? type.slice(CUSTOM_TYPE_PREFIX.length) : null;
}

/**
 * Register a user-created custom component's sidebar metadata as a
 * minimal plugin-contributed spec (`category: 'Custom'`). Its actual content
 * (a saved subtree) is inserted separately via `pasteComponents`, not through
 * this spec's `defaultProps`/`defaultStyles` — so those are left empty.
 * No-ops if already registered (e.g. React StrictMode double-invoking effects).
 */
export function registerCustomComponent(id: string, name: string, icon: string): void {
  const type = customComponentType(id);
  if (pluginRegistry.getComponent(type)) return;
  pluginRegistry.register({
    name: `custom-component:${id}`,
    version: '1.0.0',
    registerComponents: () => [
      {
        type,
        category: 'Custom',
        label: name,
        icon,
        description: 'A saved custom component.',
        defaultProps: {},
        defaultStyles: {},
        contentFields: [],
      },
    ],
  });
}

/** Unregister a previously-registered custom component. */
export function unregisterCustomComponent(id: string): void {
  pluginRegistry.unregister(`custom-component:${id}`);
}
