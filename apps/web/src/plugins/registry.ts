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
