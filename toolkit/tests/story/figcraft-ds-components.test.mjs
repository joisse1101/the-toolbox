// The made-up design system, with previews that use classes and one drawn by a script, through the installed FigCraft once: its
// components and variants, the bound colours, the README documents and the completeness of the report. It is skipped without FigCraft
// or playwright-cli.

import test from 'node:test';
import assert from 'node:assert/strict';
import { classesOf } from '../../skills/jois-figcraft-convert/convert/ds-convert.mjs';
import { readPreviews } from '../../skills/jois-figcraft-convert/convert/ds-read.mjs';
import { claimants } from '../../skills/jois-figcraft-convert/convert/walk-mounts.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertExport, EXIT, reportFile } from '../../skills/jois-figcraft-convert/convert/convert-export.mjs';
import { variantNames } from '../../skills/jois-figcraft-convert/convert/ds-names.mjs';
import { summarize, systemLines } from '../../skills/jois-figcraft-convert/convert/ds-report.mjs';
import { readDocument, runScript } from '../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';
import { folderFiles } from './helpers/canvas-export-zip.mjs';
import { tools, workFolder } from './helpers/figcraft.mjs';

const FOLDER = fileURLToPath(new URL('fixtures/figcraft-design-system', import.meta.url));
const { cli, skip } = tools();

const example = (over) => ({ settings: {}, classes: [], disabled: false, label: '', tag: 'button', ...over });

test('a variant is named after its settings, class or label, with a number for a second one', () => {
  const names = variantNames([
    example({ settings: { tone: 'info', title: 'Saved' }, classes: ['x'] }),
    example({ settings: { tone: 'info', loading: true }, classes: ['x'] }),
    example({ classes: ['x', 'primary'] }),
    example({ classes: ['x', 'primary'] }),
    example({ classes: ['x'], disabled: true }),
    example({ classes: ['x'], label: 'Keep, a=b' }),
  ]);
  assert.deepEqual(names, ['info', 'info loading', 'primary', 'primary 2', 'disabled', 'Keep a b']);
});

test('a missing component or document makes the conversion poor', () => {
  const system = { name: 'Mock Kit', components: [{ name: 'MockButton', readme: 'a' }, { name: 'MockTag', readme: null }], others: [] };
  const plan = { sources: [], unmatched: [], effects: [] };
  const documents = [{ name: 'MockButton' }];
  const doc = (...nodes) => ({ nodes: { 1: { children: nodes.map((n, i) => i + 2) }, ...Object.fromEntries(nodes.map((n, i) => [i + 2, n])) } });
  const [button, tag, rule] = [{ type: 'component', name: 'MockButton' }, { type: 'component', name: 'MockTag' }, { type: 'frame', name: 'MockButton', markdown: 'a' }];
  const of = (...nodes) => summarize({ system, plan, documents, doc: doc(...nodes), pageId: 1, results: [{ name: 'MockButton', result: 'good' }] });
  assert.equal(of(button, tag, rule).result, 'good');
  assert.deepEqual([of(button, rule).result, of(button, rule).components.missing], ['poor', ['MockTag']]);
  assert.deepEqual([of(button, tag).result, of(button, tag).documents.missing], ['poor', ['MockButton']]);
  assert.ok(systemLines(of(button, rule)).join('\n').includes('Missing components:\n- MockTag'));
});

test('a component that the script library draws is never told by classes', () => {
  const card = { tag: 'div', classes: ['mock-card'], named: [] };
  const classes = classesOf({
    // Its preview draws it inside a plain card.
    MockLoader: { library: ['MockLoader'], examples: [card] },
    // A preview that failed lists no library, and another preview lists it.
    MockBare: { examples: [card] },
    MockList: { library: ['MockLoader', 'MockBare'], examples: [{ tag: 'div', classes: ['mock-list-wrap'] }] },
    MockNote: { library: [], examples: [{ tag: 'p', classes: ['mock-note'] }] },
  });
  assert.deepEqual(Object.keys(classes).sort(), ['div.mock-list-wrap', 'p.mock-note']);
});

test('a prefixed class of the component\'s name makes a wrapper need it', () => {
  // As the preview page names it: no element carries `mock-tag-list` alone, one carries it after a prefix.
  const named = [{ tag: 'ul', classes: ['mk-tag-list'], root: false, name: 'mk-tag-list', prefix: 'mk' }];
  const claimed = (words) => classesOf({ MockTagList: { words, examples: [{ tag: 'div', classes: ['mock-card'], named }] } });
  const holding = (...names) => ({ querySelector: (selector) => (names.includes(selector.slice(1)) ? {} : null) });
  const classes = claimed(['mk-card', 'mk-tag-list']);
  assert.deepEqual(claimants(holding(), classes['div.mock-card']), []);
  assert.deepEqual(claimants(holding('mk-tag-list'), classes['div.mock-card']), ['MockTagList']);
  // Where most class names do not start with that word, it is no prefix of the system, only part of another name.
  assert.deepEqual(claimants(holding(), claimed(['mk-tag-list', 'card', 'muted'])['div.mock-card']), ['MockTagList']);
});

// A stand-in for React and ReactDOM with what the fixture's leaves out: fragments, components that draw nothing of their own, and the
// props of each element on its record.
const STAND_IN = {
  '_runtime/react.js': `window.React = {
    Fragment: 'fragment',
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.flat() } }),
  };`,
  '_runtime/react-dom.js': `function draw(node, fiber) {
    if (node === null || node === undefined) return [];
    if (Array.isArray(node)) return node.flatMap((each) => draw(each, fiber));
    if (typeof node !== 'object') return [document.createTextNode(String(node))];
    if (node.type === 'fragment') return draw(node.props.children, fiber);
    if (typeof node.type === 'function') return draw(node.type(node.props), { type: node.type, memoizedProps: node.props, return: fiber });
    const element = document.createElement(node.type);
    if (node.props.className) element.className = node.props.className;
    const own = { type: node.type, memoizedProps: node.props, return: fiber };
    element.__reactFiber$mock = own;
    element.append(...draw(node.props.children, own));
    return [element];
  }
  window.ReactDOM = { createRoot: (mount) => ({ render: (node) => mount.append(...draw(node, null)) }) };`,
};

const LIBRARY = `window.MockKit = (() => {
  const h = React.createElement;
  const MockTag = (props) => h('span', { className: 'mock-tag' }, props.children);
  const MockPair = () => h(React.Fragment, null, h('b', null, 'First'), h('i', null, 'Second'));
  const MockBox = (props) => h('div', { className: 'mock-box' }, h(MockTag, null, 'Inner'), props.children);
  const MockNone = (props) => props.children ?? null;
  return { MockTag, MockPair, MockBox, MockNone };
})();`;

// A made-up system whose previews hold more than their component: captions, headings and other components.
function mockLibrary(root, previews) {
  const files = new Map(Object.entries(STAND_IN).map(([name, code]) => [name, () => Buffer.from(code)]));
  files.set('components/bundle.js', () => Buffer.from(LIBRARY));
  const components = Object.entries(previews).map(([name, body]) => {
    const preview = `components/${name}/preview.html`;
    const html = `<!doctype html><body><div id="root"></div><script>var K = window.MockKit, h = React.createElement; ReactDOM.createRoot(document.getElementById('root')).render(${body});</script>`;
    files.set(preview, () => Buffer.from(html));
    return { name, preview, readme: null };
  });
  return readPreviews({ system: { namespace: 'MockKit', components, files }, work: root, colours: [], families: [] });
}

test('the examples of a scripted component are what it drew, each whole', { skip, timeout: 120000 }, async (t) => {
  const { root } = workFolder(t);
  const stack = (...parts) => `h('div', { className: 'mock-stack' }, ${parts.join(', ')})`;
  const { previews } = await mockLibrary(root, {
    MockTag: stack("h('p', null, 'A caption')", "h('section', null, h('h3', null, 'A heading'), h(K.MockTag, null, 'Draft'))", "h('div', null, h(K.MockBox))", "h(K.MockTag, null, 'Sent')"),
    MockPair: stack("h('p', null, 'A caption')", 'h(K.MockPair)'),
    MockBox: stack("h(K.MockBox, null, h(K.MockBox))", "h(K.MockTag, null, 'Beside')"),
    // It shows nothing by itself, so its preview is split as any other.
    MockNone: "h(K.MockNone, null, " + stack("h('p', null, 'One')", "h('p', null, 'Two')") + ')',
  });
  assert.deepEqual(Object.entries(previews).filter(([, p]) => p.error).map(([name, p]) => `${name}: ${p.error}`), []);
  const labels = (name) => previews[name].examples.map((e) => e.label);
  assert.deepEqual(labels('MockTag'), ['Draft', 'Sent']);
  // Both elements of the one mount are in its one example.
  assert.equal(previews.MockPair.examples.length, 1);
  assert.match(JSON.stringify(previews.MockPair.examples[0].tree), /First.*Second/);
  assert.doesNotMatch(JSON.stringify(previews.MockPair.examples[0].tree), /A caption/);
  assert.equal(previews.MockBox.examples.length, 1);
  assert.deepEqual(labels('MockNone'), ['One', 'Two']);
});

test('the made-up design system comes over whole', { skip, timeout: 600000 }, async (t) => {
  const { root } = workFolder(t);
  const out = path.join(root, 'mock.figcraft');
  const result = await convertExport({ designSystem: FOLDER, out, cli });

  const output = path.join(root, 'read.json');
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], input: out, output });
  const doc = readDocument(output);
  const nodes = Object.values(doc.nodes);
  const page = nodes.find((n) => n.type === 'page' && n.name === 'Design system');
  const top = page.children.map((id) => doc.nodes[id]);
  const component = (name) => top.find((n) => n.name === name && (n.type === 'component' || n.type === 'componentSet'));
  const variants = (name) => component(name).children.map((id) => doc.nodes[id]);
  const inside = (node) => [node, ...(node.children ?? []).flatMap((id) => inside(doc.nodes[id]))];
  const variable = (name) => doc.variables.variables.find((v) => v.name === name).id;
  const report = fs.readFileSync(reportFile(out), 'utf8');

  await t.test('every component is good and the report counts the whole system', () => {
    assert.deepEqual(result.system.components.results.filter((r) => r.result !== 'good'), [], report);
    assert.equal(result.code, EXIT.good, report);
    assert.match(report, /Tokens: 10 in the source, 9 in the file/);
    assert.match(report, /Components: 3 in the source, 3 in the file \(9 variants\)/);
    assert.match(report, /Documents: 3 in the source, 3 in the file/);
    assert.match(report, /mock-warning: its value/);
    assert.match(report, /Components without written rules:\n- MockPanel/);
    assert.match(report, /Previews that are no component in the list of the system:\n- MockCover/);
  });

  await t.test('each example of a class preview is a variant, and a name used twice gets a number', () => {
    assert.equal(component('MockButton').type, 'componentSet');
    assert.deepEqual(variants('MockButton').map((v) => v.name), ['primary', 'Cancel', 'danger', 'disabled', 'primary 2'].map((n) => `Variant=${n}`));
  });

  await t.test('a preview drawn by a script gives the layers the browser shows, without a plain element around the component', () => {
    assert.deepEqual(variants('MockTag').map((v) => v.name), ['Variant=info', 'Variant=quiet', 'Variant=quiet 2']);
    assert.deepEqual(variants('MockTag').flatMap((v) => inside(v).filter((n) => n.type === 'text').map((n) => n.characters)), ['Draft', 'Sent', 'Read']);
  });

  await t.test('a preview that cannot be split is one component, and the report says so', () => {
    assert.equal(component('MockPanel').type, 'component');
    assert.match(report, /could not be told apart:\n- MockPanel/);
  });

  await t.test('a colour that the source takes from a token is bound, and a written-out one is not', () => {
    const [primary, , danger] = variants('MockButton');
    assert.equal(primary.bound.fill, variable('accent'));
    assert.equal(primary.bound.stroke, variable('accent'));
    assert.equal(danger.bound?.fill, undefined);
    assert.equal(variants('MockTag')[0].bound.fill, variable('mock-blue'));
    assert.equal(inside(component('MockPanel')).find((n) => n.name === 'mock-panel').bound.stroke, variable('mock-blue'));
  });

  await t.test('a rule is read back through FigCraft under its component', async () => {
    const rule = top.find((n) => n.name === 'MockButton' && n.markdown !== undefined);
    const file = path.join(root, 'rule.md');
    await runScript({ cli, work: root, commands: [{ command: 'file.exportMarkdown', params: { id: rule.id, path: file } }], input: out });
    assert.match(fs.readFileSync(file, 'utf8'), /Use one \*\*primary\*\* button on a screen\./);
  });

  await t.test('a preview that needs React and finds none is reported, and the theme the previews are drawn in comes first', async () => {
    const source = path.join(root, 'no-runtime');
    for (const [name, content] of Object.entries(folderFiles(FOLDER))) {
      if (name.startsWith('_runtime/')) continue;
      fs.mkdirSync(path.dirname(path.join(source, name)), { recursive: true });
      fs.writeFileSync(path.join(source, name), content);
    }
    // Like a stylesheet copied from an app whose own colours are those of the second theme.
    fs.appendFileSync(path.join(source, 'components/bundle.css'), ':root { --mock-blue: #60a5fa; --surface: #111827; --ink: #f9fafb; }\n');
    const dark = path.join(root, 'without.figcraft');
    const without = await convertExport({ designSystem: source, out: dark, cli });
    const read = path.join(root, 'without.json');
    await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], input: dark, output: read });
    const file = readDocument(read);
    assert.deepEqual(file.variables.collections[0].modes.map((m) => m.name), ['Dark', 'Light']);
    const accent = file.variables.variables.find((v) => v.name === 'accent').id;
    assert.equal(Object.values(file.nodes).find((n) => n.name === 'Variant=primary').bound.fill, accent);
    assert.equal(without.code, EXIT.poor);
    const tag = without.system.components.results.find((r) => r.name === 'MockTag');
    assert.deepEqual([tag.result, /needs React/.test(tag.reasons[0])], ['not converted', true]);
    assert.deepEqual(without.system.components.missing, ['MockTag']);
  });
});

test('among components that claim an element by its classes, the one it fits most closely wins', () => {
  const part = (classes, root, name, tag = 'div') => ({ tag, classes, root, name });
  const examples = {
    // A card is the element that carries the class, wherever its preview draws it.
    MockCard: { examples: [{ tag: 'ul', classes: ['mock-list'], named: [part(['mock-card'], false, 'mock-card')] }, { tag: 'p', classes: ['mock-card', 'muted'], named: [part(['mock-card', 'muted'], true, 'mock-card', 'p')] }] },
    // An empty state is a card that holds its own element, so a card alone is not one.
    MockEmpty: { examples: [{ tag: 'div', classes: ['mock-card'], named: [part(['mock-empty'], false, 'mock-empty')] }] },
  };
  const classes = classesOf(examples);
  const holding = (...names) => ({ querySelector: (selector) => (names.includes(selector.slice(1)) ? {} : null) });
  assert.deepEqual(claimants(holding(), classes['div.mock-card']), ['MockCard']);
  assert.deepEqual(claimants(holding('mock-empty'), classes['div.mock-card']), ['MockEmpty']);
  assert.deepEqual(claimants(holding(), classes['ul.mock-list']), []);
  assert.deepEqual(claimants(holding('mock-card'), classes['ul.mock-list']), ['MockCard']);
  assert.equal(classes['div.mock-empty'], undefined);

  // Two components that claim an element equally closely leave it unclear.
  const same = { examples: [{ tag: 'span', classes: ['mock-tag'] }] };
  assert.deepEqual(claimants(holding(), classesOf({ MockA: same, MockB: same })['span.mock-tag']), ['MockA', 'MockB']);
});
