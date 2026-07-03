/**
 * @file Plugin system (spec 7.1). Plugins contribute components, toolbar items,
 * and property panels, and hook into lifecycle events (component add, publish).
 * Plugin-provided components are ordinary {@link ComponentSpec}s keyed by a
 * (namespaced) string type, so they render through the same VNode pipeline as
 * built-ins — a plugin can only describe escaped structure, never inject raw
 * HTML, which is the data-level half of the sandbox model.
 */

import type { ComponentCategory, ComponentType } from '../constants/index.js';
import { COMPONENT_REGISTRY, type ComponentSpec } from '../components/registry.js';
import type { ComponentNode } from '../types/index.js';

/** A plugin-contributed component definition (a spec plus its type key). */
export interface ComponentDefinition extends ComponentSpec {
  /** Unique component type key (namespace with the plugin, e.g. `myplugin/Rating`). */
  type: string;
}

/** A plugin-contributed toolbar item. */
export interface ToolbarItem {
  id: string;
  label: string;
  icon?: string;
  onClick: () => void;
}

/** A plugin-contributed property panel section. */
export interface PropertyPanelExtension {
  id: string;
  title: string;
  appliesTo?: (node: ComponentNode) => boolean;
}

/** The plugin contract (spec 7.1). */
export interface Plugin {
  name: string;
  version: string;
  registerComponents?: () => ComponentDefinition[];
  registerToolbarItems?: () => ToolbarItem[];
  registerPropertyPanels?: () => PropertyPanelExtension[];
  onComponentAdd?: (component: ComponentNode) => void;
  onPublish?: (pageId: string) => Promise<void> | void;
}

/**
 * A registry of installed plugins. The editor keeps one instance; tests create
 * throwaway instances for isolation.
 */
export class PluginRegistry {
  private readonly plugins = new Map<string, Plugin>();
  private readonly components = new Map<string, ComponentDefinition>();
  private readonly toolbarItems: ToolbarItem[] = [];
  private readonly panels: PropertyPanelExtension[] = [];

  /**
   * Install a plugin, collecting its components/toolbar/panels.
   * @throws if a plugin with the same name is already installed.
   */
  register(plugin: Plugin): void {
    if (this.plugins.has(plugin.name)) {
      throw new Error(`Plugin "${plugin.name}" is already registered`);
    }
    this.plugins.set(plugin.name, plugin);
    for (const def of plugin.registerComponents?.() ?? []) {
      if (def.type in COMPONENT_REGISTRY || this.components.has(def.type)) {
        throw new Error(`Component type "${def.type}" is already registered`);
      }
      this.components.set(def.type, def);
    }
    this.toolbarItems.push(...(plugin.registerToolbarItems?.() ?? []));
    this.panels.push(...(plugin.registerPropertyPanels?.() ?? []));
  }

  /** Remove a plugin and its contributions (for hot-reload). */
  unregister(name: string): void {
    const plugin = this.plugins.get(name);
    if (!plugin) return;
    for (const def of plugin.registerComponents?.() ?? []) this.components.delete(def.type);
    this.plugins.delete(name);
  }

  /** All installed plugins. */
  list(): Plugin[] {
    return [...this.plugins.values()];
  }

  /** A plugin component spec by type, or `undefined`. */
  getComponent(type: string): ComponentDefinition | undefined {
    return this.components.get(type);
  }

  /** All plugin component definitions. */
  componentDefinitions(): ComponentDefinition[] {
    return [...this.components.values()];
  }

  /** Contributed toolbar items. */
  getToolbarItems(): ToolbarItem[] {
    return [...this.toolbarItems];
  }

  /** Contributed property panels. */
  getPropertyPanels(): PropertyPanelExtension[] {
    return [...this.panels];
  }

  /** Fire the `onComponentAdd` hook on every plugin (errors are isolated). */
  fireComponentAdd(component: ComponentNode): void {
    for (const plugin of this.plugins.values()) {
      try {
        plugin.onComponentAdd?.(component);
      } catch {
        // A misbehaving plugin must not break the editor.
      }
    }
  }

  /** Fire the `onPublish` hook on every plugin. */
  async firePublish(pageId: string): Promise<void> {
    for (const plugin of this.plugins.values()) {
      try {
        await plugin.onPublish?.(pageId);
      } catch {
        // Isolate plugin failures from the publish flow.
      }
    }
  }
}

/**
 * Resolve a component spec by type from the built-ins first, then the given
 * plugin registry. Returns `undefined` for unknown types.
 */
export function lookupSpec(type: string, registry?: PluginRegistry): ComponentSpec | undefined {
  return type in COMPONENT_REGISTRY ? COMPONENT_REGISTRY[type as ComponentType] : registry?.getComponent(type);
}

/** Categories that plugin components may declare (same set as built-ins). */
export type PluginComponentCategory = ComponentCategory;
