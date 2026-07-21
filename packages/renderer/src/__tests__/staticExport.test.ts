/**
 * @file Tests for the deterministic multi-file static export (no AI, no
 * network): file list/paths, split CSS, a11y scaffolding, and nav behavior.
 */

import { describe, it, expect } from 'vitest';
import type { BuilderDocument, ComponentNode } from '@builder/core';
import { generateStaticExport, type PageInput } from '../index.js';

function node(partial: Partial<ComponentNode> & Pick<ComponentNode, 'id' | 'type'>): ComponentNode {
  return {
    props: {},
    styles: {},
    parentId: null,
    childIds: [],
    order: 0,
    ...partial,
  };
}

function sampleDoc(): BuilderDocument {
  return {
    version: 1,
    rootIds: ['c'],
    nodes: {
      c: node({
        id: 'c',
        type: 'Container',
        props: { tag: 'section' },
        styles: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' },
        responsive: { mobile: { gridTemplateColumns: '1fr' } },
        childIds: ['h'],
      }),
      h: node({ id: 'h', type: 'Heading', props: { text: 'Hello', level: 2 }, parentId: 'c', order: 0 }),
    },
  };
}

const homePage = (): PageInput => ({
  name: 'Home',
  slug: 'index',
  document: sampleDoc(),
  meta: { title: 'My Site', description: 'A great site' },
});

const aboutPage = (): PageInput => ({
  name: 'About',
  slug: 'about',
  document: sampleDoc(),
  meta: { title: 'About', description: 'About us' },
});

describe('generateStaticExport', () => {
  it('emits the requested single-page file structure', () => {
    const files = generateStaticExport([homePage()]);
    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual([
      'README.md',
      'css/components.css',
      'css/main.css',
      'css/responsive.css',
      'index.html',
      'js/main.js',
      'js/utils.js',
    ]);
  });

  it('names extra pages after their slug and the first page index.html', () => {
    const files = generateStaticExport([homePage(), aboutPage()]);
    const paths = files.map((f) => f.path);
    expect(paths).toContain('index.html');
    expect(paths).toContain('about.html');
  });

  it('links the split stylesheets and script from each page', () => {
    const files = generateStaticExport([homePage()]);
    const index = files.find((f) => f.path === 'index.html');
    expect(index?.content).toContain('href="./css/main.css"');
    expect(index?.content).toContain('href="./css/components.css"');
    expect(index?.content).toContain('href="./css/responsive.css"');
    expect(index?.content).toContain('src="./js/main.js"');
  });

  it('includes a skip link and a main landmark for a11y', () => {
    const files = generateStaticExport([homePage()]);
    const index = files.find((f) => f.path === 'index.html');
    expect(index?.content).toContain('class="skip-link"');
    expect(index?.content).toContain('<main id="main-content">');
  });

  it('only emits nav markup when there is more than one page', () => {
    const single = generateStaticExport([homePage()]);
    const singleIndex = single.find((f) => f.path === 'index.html');
    expect(singleIndex?.content).not.toContain('<nav');

    const multi = generateStaticExport([homePage(), aboutPage()]);
    const multiIndex = multi.find((f) => f.path === 'index.html');
    expect(multiIndex?.content).toContain('<nav');
    expect(multiIndex?.content).toContain('href="/about"');
  });

  it('splits CSS into variables/reset, shared components, and responsive rules', () => {
    const files = generateStaticExport([homePage()]);
    const main = files.find((f) => f.path === 'css/main.css');
    const components = files.find((f) => f.path === 'css/components.css');
    const responsive = files.find((f) => f.path === 'css/responsive.css');

    expect(main?.content).toContain(':root');
    expect(main?.content).toContain('box-sizing:border-box');
    expect(components?.content).toContain('.bld-accordion');
    expect(responsive?.content).toContain('[data-cid="c"]');
    expect(responsive?.content).toContain('@media (min-width: 768px)');
  });

  it('merges responsive CSS from every page into one file', () => {
    const single = generateStaticExport([homePage()]).find((f) => f.path === 'css/responsive.css');
    const singleCount = (single?.content.split('[data-cid="c"]').length ?? 1) - 1;

    const multi = generateStaticExport([homePage(), aboutPage()]).find((f) => f.path === 'css/responsive.css');
    const multiCount = (multi?.content.split('[data-cid="c"]').length ?? 1) - 1;

    expect(multiCount).toBe(singleCount * 2);
  });

  it('emits a minimal JS entry and utils module with no network calls', () => {
    const files = generateStaticExport([homePage()]);
    const mainJs = files.find((f) => f.path === 'js/main.js');
    const utilsJs = files.find((f) => f.path === 'js/utils.js');
    expect(mainJs?.content).toContain('DOMContentLoaded');
    expect(mainJs?.content).not.toContain('fetch(');
    expect(utilsJs?.content).toContain('export function $');
  });

  it('lists every page in the README', () => {
    const files = generateStaticExport([homePage(), aboutPage()]);
    const readme = files.find((f) => f.path === 'README.md');
    expect(readme?.content).toContain('index.html');
    expect(readme?.content).toContain('about.html');
    expect(readme?.content).toContain('Home');
    expect(readme?.content).toContain('About');
  });
});
