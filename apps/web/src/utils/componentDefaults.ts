/**
 * @file Per-type factory defaults for new component nodes plus display metadata
 * (label, icon) used by the sidebar. Everything is derived from the shared
 * `COMPONENT_REGISTRY` in `@builder/core`, so adding a component is a one-place
 * change.
 */

import type { ComponentNode, ComponentType } from '@builder/core';
import { COMPONENT_REGISTRY } from '@builder/core';
import { v4 as uuid } from 'uuid';
import { specFor } from '../plugins/registry.js';

/** Sidebar/display + default props/styles for one component type. */
export interface ComponentBlueprint {
  label: string;
  icon: string;
  description: string;
  props: Record<string, unknown>;
  styles: Record<string, string | number>;
}

/** Blueprints for every component type, projected from the registry. */
export const BLUEPRINTS: Record<ComponentType, ComponentBlueprint> = Object.fromEntries(
  (Object.entries(COMPONENT_REGISTRY) as [ComponentType, (typeof COMPONENT_REGISTRY)[ComponentType]][]).map(
    ([type, spec]) => [
      type,
      {
        label: spec.label,
        icon: spec.icon,
        description: spec.description,
        props: spec.defaultProps,
        styles: spec.defaultStyles,
      },
    ],
  ),
) as Record<ComponentType, ComponentBlueprint>;

/**
 * Build a fresh {@link ComponentNode} of the given type.
 *
 * @param type - Which component to create.
 * @param parentId - Parent to attach to (`null` = canvas root). Placement
 *   ordering is finalized by {@link addNode}; `order` starts at 0.
 * @returns A new node with a fresh UUID and default props/styles.
 */
export function createNode(type: ComponentType, parentId: string | null): ComponentNode {
  // Built-in first, then plugin-contributed components.
  const spec = specFor(type) ?? COMPONENT_REGISTRY[type];
  return {
    id: uuid(),
    type,
    props: structuredClone(spec.defaultProps),
    styles: structuredClone(spec.defaultStyles),
    parentId,
    childIds: [],
    order: 0,
  };
}
