// Two made-up screens that use a made-up design system, the second one dark, through the installed FigCraft once: the instances and
// their own texts and icons, the bound values, and what a change of a token or a main component shows in rendered pictures. It is
// skipped without FigCraft or playwright-cli.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertExport, EXIT, reportFile } from '../../skills/jois-figcraft-convert/convert/convert-export.mjs';
import { documentOf } from '../../skills/jois-figcraft-convert/convert/linked.mjs';
import { readDocument, runScript } from '../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';
import { asProgram } from '../../skills/jois-figcraft-convert/figcraft/program.mjs';
import { folderFiles } from './helpers/canvas-export-zip.mjs';
import { tools, workFolder } from './helpers/figcraft.mjs';
import { readPng } from './helpers/png.mjs';

const fixture = (name) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));
const { cli, skip } = tools();
const SCREENS = ['mock-link-one-desktop', 'mock-link-two-desktop'];

function exportFiles() {
  const system = Object.entries(folderFiles(fixture('figcraft-linked/design-system'))).map(([name, content]) => [`ds/mock-link/${name}`, content]);
  const runtime = Object.entries(folderFiles(fixture('figcraft-design-system'))).filter(([name]) => name.startsWith('_runtime/'));
  return { ...folderFiles(fixture('figcraft-linked/export')), ...Object.fromEntries([...system, ...runtime]), '_runtime/support.js': '// The screens draw themselves.\n' };
}

test('screens are linked to the design system', { skip, timeout: 900000 }, async (t) => {
  const { root, write } = workFolder(t);
  const zip = write('mock-link.zip', exportFiles());
  const out = path.join(root, 'linked.figcraft');
  const result = await convertExport({ zip, designSystem: fixture('figcraft-linked/design-system'), out, cli });
  const report = fs.readFileSync(reportFile(out), 'utf8');

  const read = path.join(root, 'read.json');
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], input: out, output: read });
  const { nodes, variables } = readDocument(read);
  const frames = SCREENS.map((name) => result.screens.find((s) => s.name === name).frameId);
  const components = Object.values(nodes).filter((n) => n.type === 'component' || n.type === 'componentSet');
  const layersOf = async (file) => documentOf(await runScript({ cli, work: root, commands: frames.map((id) => ({ command: 'node.get', params: { id, depth: 20 } })), input: file })).nodes;
  const within = (all, id) => [all[id], ...(all[id].children ?? []).flatMap((child) => within(all, child))];
  const instances = (all, id) => within(all, id).filter((n) => n.type === 'instance');
  const texts = (all, id) => within(all, id).filter((n) => n.type === 'text').map((n) => n.characters);
  const render = (file, name, page = 'Canvas') => {
    const picture = path.join(root, `${name.replace(/\W+/g, '-')}.png`);
    const program = asProgram(cli);
    execFileSync(program.command, [...program.args, 'export', file, '--page', page, '--node', name, '--out', picture], { timeout: 60000, windowsHide: true });
    return readPng(picture);
  };
  const changed = async (name, commands) => {
    const file = path.join(root, name);
    await runScript({ cli, work: root, commands, input: out, output: file });
    return file;
  };

  await t.test('every screen is good, and the report counts what is linked', () => {
    assert.deepEqual(result.screens.filter((s) => s.result !== 'good').map((s) => [s.name, s.reasons]), [], report);
    assert.equal(result.code, EXIT.good, report);
    assert.match(report, /- MockButton: 5 uses, 5 instances, 0 plain/, report);
    assert.match(report, /Variants added for the screens: 1/, report);
    assert.match(report, /- MockIcon: 2 uses, 2 instances, 0 plain/, report);
    assert.match(report, /- MockChip: 2 uses, 2 instances, 0 plain/, report);
    assert.match(report, /- \(fits more than one\): 2 uses, 0 instances, 2 plain \(2 because it fits more than one component\)/, report);
    assert.match(report, /Values bound to a token: [1-9]/);
    assert.match(report, /- #ffffff equals surface: \d+/, report);
  });

  const layers = await layersOf(out);

  await t.test('each use is an instance with its own text, and the icon inside stays an instance', () => {
    assert.deepEqual(frames.map((id) => instances(layers, id).length), [5, 4]);
    assert.ok(['Save alice', 'Not now', 'Ready'].every((text) => texts(layers, frames[0]).includes(text)));
    assert.ok(['Send to bob', 'Go back', 'Done'].every((text) => texts(layers, frames[1]).includes(text)));
    const button = instances(layers, frames[1]).find((i) => texts(layers, i.id).includes('Send to bob'));
    const [icon] = instances(layers, button.id).slice(1);
    assert.equal(nodes[icon.mainComponent].name, 'Variant=check');
  });

  await t.test('a look that no preview shows becomes a variant of its component', () => {
    const set = components.find((c) => c.name === 'MockButton');
    assert.deepEqual(set.children.map((id) => nodes[id].name), ['primary cart', 'mock-button-plain', 'danger'].map((n) => `Variant=${n}`));
  });

  await t.test('a document without a title of its own shows the name above its words', () => {
    assert.match(Object.values(nodes).find((n) => n.markdown !== undefined && n.name === 'MockChip').markdown, /^# MockChip\n\nUse a mock chip for one state\./);
  });

  await t.test('the dark screen is in the dark mode of the variables', () => {
    const [light, dark] = frames.map((id) => nodes[id].var_modes);
    assert.equal(light, undefined);
    assert.equal(Object.keys(dark).length, 1);
    assert.equal(render(out, SCREENS[1]).at(2, 2), '#111827');
  });

  await t.test('a changed variable shows in a rendered screen and a component, and a written-out value stays', async () => {
    const colour = (variable, mode, value) => ({ command: 'variable.set', params: { variable, mode, value } });
    const file = await changed('colour.figcraft', [colour('accent', 'Light', '#ff00ffff'), colour('accent', 'Dark', '#00ff00ff'), colour('surface', 'Light', '#ffff00ff')]);
    const [light, dark] = SCREENS.map((name) => render(file, name));
    assert.ok(light.has('#ff00ff') && !light.has('#1d4ed8'));
    assert.ok(dark.has('#00ff00') && !dark.has('#60a5fa'));
    assert.ok(light.has('#ffffff'), 'the written-out white box keeps its colour');
    assert.ok(render(file, 'MockButton', 'Design system').has('#ff00ff'));
    assert.ok(variables.variables.length >= 5);
  });

  await t.test('a changed main component shows in both screens, which keep their labels', async () => {
    const set = components.find((c) => c.name === 'MockButton');
    const file = await changed('radius.figcraft', [{ command: 'node.set', params: { ids: set.children, cornerRadius: 16 } }]);
    const after = await layersOf(file);
    for (const [i, label] of ['Save alice', 'Send to bob'].entries()) {
      const button = instances(after, frames[i]).find((n) => texts(after, n.id).includes(label));
      assert.ok(button, label);
      const [x, y] = [button.transform[4], button.transform[5]];
      let [at, px, py] = [button, x, y];
      for (at = after[button.parent]; at.id !== frames[i]; at = after[at.parent]) [px, py] = [px + at.transform[4], py + at.transform[5]];
      // The corner of the button is rounded away, so the ground of the screen shows there.
      const picture = render(file, SCREENS[i]);
      assert.equal(picture.at(Math.round(px) + 1, Math.round(py) + 1), picture.at(2, 2), label);
    }
  });
});
