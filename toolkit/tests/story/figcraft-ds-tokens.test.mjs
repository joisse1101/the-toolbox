// The tokens of a made-up design system as variables and styles, and the same through the installed FigCraft. The second part is
// skipped without FigCraft.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColor, parseShadows } from '../../skills/jois-figcraft-convert/convert/css-values.mjs';
import { openDesignSystem } from '../../skills/jois-figcraft-convert/convert/ds-source.mjs';
import { planTokens, tokenCommands } from '../../skills/jois-figcraft-convert/convert/ds-tokens.mjs';
import { readDocument, runScript } from '../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';
import { folderFiles } from './helpers/canvas-export-zip.mjs';
import { tools, workFolder } from './helpers/figcraft.mjs';

const FOLDER = fileURLToPath(new URL('fixtures/figcraft-design-system', import.meta.url));
const { cli, skip } = tools();

test('css values', () => {
  assert.equal(parseColor('#fff'), '#ffffffff');
  assert.equal(parseColor('rgba(0, 0, 0, 0.5)'), '#00000080');
  assert.equal(parseColor('hsl(0 100% 50%)'), '#ff0000ff');
  assert.equal(parseColor('var(--x)'), null);
  assert.deepEqual(parseShadows('inset 0 1px 2px 3px #000'), [{ type: 'innerShadow', offset: [0, 1], radius: 2, spread: 3, color: '#000000ff' }]);
  assert.equal(parseShadows('none'), null);
});

test('a zip with a folder around everything reads as the folder does', (t) => {
  const { write } = workFolder(t);
  const files = Object.fromEntries(Object.entries(folderFiles(FOLDER)).map(([name, content]) => [`Mock Kit/${name}`, content]));
  const zipped = openDesignSystem(write('mock-kit.zip', files));
  const system = openDesignSystem(FOLDER);
  assert.equal(zipped.name, 'Mock Kit');
  assert.deepEqual(zipped.components, system.components);
  assert.deepEqual(system.components.map((c) => [c.name, Boolean(c.preview), Boolean(c.readme)]), [['MockButton', true, true], ['MockTag', true, true], ['MockPanel', true, false]]);
  assert.deepEqual(system.others, ['MockCover']);
});

test('themes, references, sizes, fonts, shadows, text styles and a token with no match', () => {
  const plan = planTokens(openDesignSystem(FOLDER).tokens);
  const variable = (name) => plan.variables.find((v) => v.name === name);
  assert.deepEqual(plan.modes, ['Light', 'Dark']);
  assert.deepEqual(variable('accent').values, { Light: { alias: 'mock-blue' }, Dark: { alias: 'mock-blue' } });
  assert.deepEqual(variable('mock-blue').values, { Light: '#1d4ed8ff', Dark: '#60a5faff' });
  assert.ok(plan.variables.indexOf(variable('mock-blue')) < plan.variables.indexOf(variable('accent')), 'a variable comes after the one it refers to');
  assert.deepEqual([variable('space-2').type, variable('space-2').resolved], ['number', 8]);
  assert.deepEqual([variable('mock-sans').type, variable('mock-sans').resolved], ['string', 'Arial']);
  assert.deepEqual(plan.effects.map((e) => e.name), ['raised']);
  assert.deepEqual(plan.texts, [{ name: 'mock-title', value: { fontFamily: 'Arial', fontSize: 20, fontWeight: 700, letterSpacing: 0, lineHeight: 30 } }]);
  assert.deepEqual(plan.unmatched.map((u) => u.name), ['mock-warning']);
  assert.equal(plan.sources.length, 10);
});

test('FigCraft holds the variables with their modes and references, and the styles', { skip, timeout: 60000 }, async (t) => {
  const { root } = workFolder(t);
  const { commands, ids } = tokenCommands(planTokens(openDesignSystem(FOLDER).tokens), 'Mock Kit');
  const output = path.join(root, 'tokens.json');
  const made = ids(await runScript({ cli, work: root, commands, output }));
  const doc = readDocument(output);
  const { collections, variables } = doc.variables;
  assert.deepEqual(collections.map((c) => [c.name, c.modes.map((m) => m.name)]), [['Mock Kit', ['Light', 'Dark']]]);
  const values = (name) => Object.values(variables.find((v) => v.name === name).values);
  assert.deepEqual(values('accent').map((v) => [v.type, v.value]), [['alias', made.variables['mock-blue']], ['alias', made.variables['mock-blue']]]);
  assert.equal(values('mock-blue').length, 2);
  assert.deepEqual(doc.styles.map((s) => [s.name, s.type]), [['raised', 'effect'], ['mock-title', 'text']]);
  assert.equal(doc.styles[0].bound['effects/0/color'], made.variables['raised/colour']);
});
