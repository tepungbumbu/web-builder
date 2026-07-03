/**
 * @file QG7 renderer tests: dynamic data binding (templates, repeat lists,
 * conditionals), XSS safety in dynamic content, form rendering with honeypot,
 * multi-page navigation, and analytics injection.
 */

import { describe, it, expect } from 'vitest';
import type { BuilderDocument, ComponentNode } from '@builder/core';
import { generateBodyHtml, generateNav, pageHref, renderPage, type PageInput } from '../index.js';

function node(partial: Partial<ComponentNode> & Pick<ComponentNode, 'id' | 'type'>): ComponentNode {
  return { props: {}, styles: {}, parentId: null, childIds: [], order: 0, ...partial };
}

describe('Dynamic data binding (render)', () => {
  it('repeats a node per collection entry, filling templates', () => {
    const doc: BuilderDocument = {
      version: 1,
      rootIds: ['t'],
      nodes: {
        t: node({ id: 't', type: 'Text', props: { text: 'Hi {{name}}', repeat: 'people' } }),
      },
    };
    const html = generateBodyHtml(doc, {
      data: { collections: { people: [{ name: 'Ada' }, { name: 'Grace' }] } },
    });
    expect(html).toContain('Hi Ada');
    expect(html).toContain('Hi Grace');
    expect(html.match(/<p/g)).toHaveLength(2);
  });

  it('skips nodes whose showIf condition is falsy', () => {
    const doc: BuilderDocument = {
      version: 1,
      rootIds: ['a', 'b'],
      nodes: {
        a: node({ id: 'a', type: 'Text', props: { text: 'shown', showIf: 'ok' } }),
        b: node({ id: 'b', type: 'Text', props: { text: 'hidden', showIf: 'missing' } }),
      },
    };
    const html = generateBodyHtml(doc, { data: { record: { ok: true } } });
    expect(html).toContain('shown');
    expect(html).not.toContain('hidden');
  });

  it('escapes injected markup in dynamic content (XSS-safe)', () => {
    const doc: BuilderDocument = {
      version: 1,
      rootIds: ['t'],
      nodes: { t: node({ id: 't', type: 'Text', props: { text: '{{bio}}', repeat: 'users' } }) },
    };
    const html = generateBodyHtml(doc, {
      data: { collections: { users: [{ bio: '<script>alert(1)</script>' }] } },
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
  });
});

describe('Form rendering', () => {
  it('renders a form with action, method, and a hidden honeypot', () => {
    const doc: BuilderDocument = {
      version: 1,
      rootIds: ['f'],
      nodes: {
        f: node({
          id: 'f',
          type: 'Form',
          props: { action: 'https://hook.example/submit', method: 'webhook', honeypotField: 'company' },
          childIds: ['i'],
        }),
        i: node({ id: 'i', type: 'Input', parentId: 'f' }),
      },
    };
    const html = generateBodyHtml(doc);
    expect(html).toContain('<form data-cid="f"');
    expect(html).toContain('action="https://hook.example/submit"');
    expect(html).toContain('name="company"');
    expect(html).toContain('left:-9999px'); // honeypot is visually hidden
    expect(html).toContain('bld-input'); // the child field renders
  });
});

describe('Multi-page navigation', () => {
  it('generates links for every page, marking the current one', () => {
    const pages = [
      { name: 'Home', slug: 'index' },
      { name: 'About', slug: 'about' },
      { name: 'Contact', slug: 'contact' },
    ];
    const nav = generateNav(pages, 'about');
    expect(nav).toContain('href="/"'); // home
    expect(nav).toContain('href="/about"');
    expect(nav).toContain('href="/contact"');
    expect(nav).toContain('aria-current="page"');
    expect(pageHref('index')).toBe('/');
    expect(pageHref('pricing')).toBe('/pricing');
  });
});

describe('Analytics injection', () => {
  it('injects the GA4 snippet into the page head when configured', () => {
    const page: PageInput = { name: 'Home', slug: 'index', document: { version: 1, rootIds: [], nodes: {} } };
    const html = renderPage(page, { analytics: { ga4MeasurementId: 'G-TEST123' } });
    expect(html).toContain('gtag/js?id=G-TEST123');
    // No analytics config → no snippet.
    expect(renderPage(page, {})).not.toContain('googletagmanager');
  });
});
