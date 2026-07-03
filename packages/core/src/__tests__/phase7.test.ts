/**
 * @file QG7 unit tests for the advanced-feature engines: plugin registry,
 * dynamic data binding, form validation, and analytics.
 */

import { describe, it, expect, vi } from 'vitest';
import {
  PluginRegistry,
  lookupSpec,
  CmsStore,
  resolveBinding,
  resolveTemplate,
  evalCondition,
  getByPath,
  validateField,
  validateForm,
  ga4Snippet,
  trackingAttributes,
  el,
  type ComponentNode,
  type Plugin,
} from '../index.js';

/** A minimal plugin contributing one component + hooks. */
function ratingPlugin(onAdd = vi.fn()): Plugin {
  return {
    name: 'ratings',
    version: '1.0.0',
    registerComponents: () => [
      {
        type: 'ratings/Stars',
        category: 'Data',
        label: 'Stars',
        icon: '★',
        description: 'A star rating.',
        defaultProps: { value: 4 },
        defaultStyles: {},
        contentFields: [{ key: 'value', label: 'Stars', kind: 'number' }],
        describe: (n) => el('span', { className: 'stars', text: '★'.repeat(Number(n.props.value) || 0) }),
      },
    ],
    onComponentAdd: onAdd,
  };
}

describe('Plugin system', () => {
  it('registers plugin components and exposes them for the sidebar', () => {
    const registry = new PluginRegistry();
    registry.register(ratingPlugin());
    expect(registry.componentDefinitions().map((d) => d.type)).toContain('ratings/Stars');
    // Plugin components resolve through the shared lookup.
    expect(lookupSpec('ratings/Stars', registry)?.label).toBe('Stars');
    // Built-ins still resolve without a registry.
    expect(lookupSpec('Heading')?.label).toBe('Heading');
  });

  it('fires lifecycle hooks (onComponentAdd)', () => {
    const onAdd = vi.fn();
    const registry = new PluginRegistry();
    registry.register(ratingPlugin(onAdd));
    const node = { id: 'x', type: 'ratings/Stars', props: {}, styles: {}, parentId: null, childIds: [], order: 0 } as unknown as ComponentNode;
    registry.fireComponentAdd(node);
    expect(onAdd).toHaveBeenCalledWith(node);
  });

  it('rejects duplicate plugin or component registration', () => {
    const registry = new PluginRegistry();
    registry.register(ratingPlugin());
    expect(() => registry.register(ratingPlugin())).toThrow(/already registered/);
  });

  it('unregisters a plugin (hot-reload)', () => {
    const registry = new PluginRegistry();
    registry.register(ratingPlugin());
    registry.unregister('ratings');
    expect(registry.getComponent('ratings/Stars')).toBeUndefined();
  });
});

describe('Dynamic data binding', () => {
  it('creates CMS collections and resolves bound content', () => {
    const cms = new CmsStore();
    cms.createCollection('people', [{ name: 'name', type: 'text' }]);
    cms.addEntry('people', { name: 'Ada' });
    cms.addEntry('people', { name: 'Grace' });
    expect(cms.getEntries('people')).toHaveLength(2);

    const ctx = { record: cms.getEntries('people')[0] };
    expect(resolveBinding({ source: 'cms', path: 'name', fallback: '—' }, ctx)).toBe('Ada');
    expect(resolveBinding({ source: 'cms', path: 'missing', fallback: '—' }, ctx)).toBe('—');
  });

  it('resolves url-param and api bindings', () => {
    expect(resolveBinding({ source: 'url-param', path: 'ref', fallback: '' }, { params: { ref: 'abc' } })).toBe('abc');
    expect(resolveBinding({ source: 'api', path: 'user.name', fallback: '' }, { api: { user: { name: 'Neo' } } })).toBe('Neo');
    expect(getByPath({ a: { b: 1 } }, 'a.b')).toBe(1);
  });

  it('fills templates and evaluates conditions', () => {
    expect(resolveTemplate('Hi {{name}}!', { name: 'Ada' })).toBe('Hi Ada!');
    expect(resolveTemplate('{{missing}}', {})).toBe('');
    expect(evalCondition('active', { active: true })).toBe(true);
    expect(evalCondition('active', { active: '' })).toBe(false);
  });
});

describe('Form validation', () => {
  it('enforces required/email/length/number/pattern rules', () => {
    expect(validateField('', { required: true })).toMatch(/required/);
    expect(validateField('nope', { type: 'email' })).toMatch(/valid email/);
    expect(validateField('a@b.com', { type: 'email' })).toBeNull();
    expect(validateField('hi', { minLength: 3 })).toMatch(/at least/);
    expect(validateField('5', { type: 'number', min: 10 })).toMatch(/≥/);
    expect(validateField('abc', { pattern: '^[0-9]+$' })).toMatch(/Invalid/);
    // Optional empty fields pass.
    expect(validateField('', { type: 'email' })).toBeNull();
  });

  it('validates a whole form and rejects honeypot spam', () => {
    const fields = [{ name: 'email', label: 'Email', validation: { required: true, type: 'email' as const } }];
    expect(validateForm(fields, { email: 'a@b.com' }).valid).toBe(true);
    expect(validateForm(fields, { email: 'bad' }).valid).toBe(false);
    // Honeypot filled → spam.
    const spam = validateForm(fields, { email: 'a@b.com', company: 'bot' }, 'company');
    expect(spam.valid).toBe(false);
    expect(spam.errors.company).toMatch(/Spam/);
  });
});

describe('Analytics', () => {
  it('emits a GA4 snippet with the sanitized measurement id', () => {
    const snippet = ga4Snippet({ ga4MeasurementId: 'G-ABC123' });
    expect(snippet).toContain('googletagmanager.com/gtag/js?id=G-ABC123');
    expect(snippet).toContain("gtag('config','G-ABC123')");
    expect(ga4Snippet({})).toBe('');
    // Injection attempts are stripped from the id.
    expect(ga4Snippet({ ga4MeasurementId: "G-1');alert(1)//" })).not.toContain('alert(1)');
  });

  it('builds declarative event-tracking attributes', () => {
    expect(trackingAttributes('signup', { plan: 'pro' })).toEqual({
      'data-ga-event': 'signup',
      'data-ga-params': '{"plan":"pro"}',
    });
  });
});
