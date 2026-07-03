/**
 * @file Typed browser client for the builder API (spec 4.3). Requests send the
 * session cookie (`credentials: 'include'`) and attach the CSRF double-submit
 * token to mutating calls. Kept dependency-free (uses `fetch`) and isolated so
 * it can be unit-tested with a mocked `fetch`.
 */

import type { BuilderDocument } from '@builder/core';

/** Minimal shapes returned by the API. */
export interface ApiProject {
  id: string;
  name: string;
  slug: string | null;
}
export interface ApiPage {
  id: string;
  name: string;
  components: BuilderDocument;
  updatedAt: string;
}

/** Thrown when the API responds with a non-2xx status. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** A configured API client bound to a base URL. */
export class ApiClient {
  private csrf: string | null = null;

  constructor(private readonly baseUrl = '') {}

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (method !== 'GET') {
      headers['content-type'] = 'application/json';
      headers['x-csrf-token'] = await this.ensureCsrf();
    }
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data: unknown = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const message =
        typeof data === 'object' && data !== null && 'error' in data
          ? String(data.error)
          : res.statusText;
      throw new ApiError(res.status, message);
    }
    return data as T;
  }

  /** Fetch (and cache) a CSRF token for mutating requests. */
  async ensureCsrf(): Promise<string> {
    if (this.csrf) return this.csrf;
    const res = await fetch(`${this.baseUrl}/api/auth/csrf`, { credentials: 'include' });
    const { token } = (await res.json()) as { token: string };
    this.csrf = token;
    return token;
  }

  /** Dev credential login (returns the user). */
  loginDev(email: string, name?: string) {
    return this.request<{ user: { id: string; email: string } }>('POST', '/api/auth/login/dev', {
      email,
      name,
    });
  }

  listProjects() {
    return this.request<{ projects: ApiProject[] }>('GET', '/api/projects');
  }
  createProject(name: string) {
    return this.request<{ project: ApiProject }>('POST', '/api/projects', { name });
  }
  createPage(projectId: string, name: string, components: BuilderDocument) {
    return this.request<{ page: ApiPage }>('POST', `/api/projects/${projectId}/pages`, {
      name,
      components,
    });
  }
  getPage(pageId: string) {
    return this.request<{ page: ApiPage }>('GET', `/api/pages/${pageId}`);
  }
  /** Save a page's components; sends the last-known `updatedAt` for LWW. */
  savePage(pageId: string, components: BuilderDocument, updatedAt?: string) {
    return this.request<{ page: ApiPage; conflict: boolean }>('PUT', `/api/pages/${pageId}`, {
      components,
      updatedAt,
    });
  }
}
