/**
 * @file Connects the editor to the backend for custom-component sync: dev-logs
 * in, ensures a project exists, and hydrates saved custom components. This is
 * the minimal bridge needed for the "Custom" sidebar category — everything
 * else in the editor stays fully local/offline. Any failure (API not running,
 * network error) leaves the feature disabled rather than breaking the editor.
 */

import { useEffect, useRef } from 'react';
import { apiClient } from '../api/client.js';
import { useEditorStore } from '../stores/editorStore.js';
import type { ClipboardData } from '../utils/clipboard.js';

/** A stable local identity used only to scope where custom components are saved. */
const DEV_EMAIL = 'local@builder.dev';
const DEFAULT_PROJECT_NAME = 'My Project';

export function useBackendBootstrap(): void {
  const setBackendContext = useEditorStore((s) => s.setBackendContext);
  const hydrateCustomComponents = useEditorStore((s) => s.hydrateCustomComponents);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void (async () => {
      try {
        await apiClient.loginDev(DEV_EMAIL, 'Local');
        const { projects } = await apiClient.listProjects();
        const project = projects[0] ?? (await apiClient.createProject(DEFAULT_PROJECT_NAME)).project;
        const { customComponents } = await apiClient.listCustomComponents(project.id);
        hydrateCustomComponents(
          customComponents.map((c) => ({
            id: c.id,
            name: c.name,
            icon: c.icon,
            definition: c.definition as ClipboardData,
          })),
        );
        setBackendContext(project.id, 'ready');
      } catch {
        setBackendContext(null, 'unavailable');
      }
    })();
  }, [setBackendContext, hydrateCustomComponents]);
}
