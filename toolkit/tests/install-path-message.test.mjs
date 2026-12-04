import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// "Full global install asks the user to add bin to PATH" (toolkit-skills): the real installer runs from a throwaway
// toolkit copy and a throwaway home folder under .scratch/. USERPROFILE and HOME point at that home, so the real
// ~/.claude is never written, and JOIS_PROTECT_PATH replaces the PATH string the installer checks.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const INSTALL_DIR = path.join(REPO, 'toolkit', 'install');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'install-path-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const POWERSHELL = ['powershell', 'pwsh'].find((exe) => spawnSync(exe, ['-NoProfile', '-Command', '1']).status === 0);
const MESSAGE = /jois-protect doctor/;

// A throwaway toolkit: a copy of install/ and one demo rule, under <root>\toolkit.
function makeCheckout(root) {
  const toolkit = path.join(root, 'toolkit');
  fs.cpSync(INSTALL_DIR, path.join(toolkit, 'install'), { recursive: true });
  fs.mkdirSync(path.join(toolkit, 'rules'), { recursive: true });
  fs.writeFileSync(path.join(toolkit, 'rules', 'jois-demo.md'), 'Demo\n');
  return { installer: path.join(toolkit, 'install', 'Install-Toolkit.ps1'), bin: path.join(root, 'bin') };
}

let counter = 0;
function freshHome() {
  const home = path.join(dir, `home-${counter++}`);
  fs.mkdirSync(home);
  return home;
}

function install(checkout, flags, { pathString = 'C:\\nowhere', home = freshHome() } = {}) {
  const args = ['-NoProfile', '-File', checkout.installer, ...flags];
  const env = { ...process.env, USERPROFILE: home, HOME: home, JOIS_PROTECT_PATH: pathString };
  const r = spawnSync(POWERSHELL, args, { encoding: 'utf8', env, input: '' });
  return { code: r.status, out: r.stdout, err: r.stderr, home };
}

function userPath() {
  const r = spawnSync(POWERSHELL, ['-NoProfile', '-Command', "[Environment]::GetEnvironmentVariable('Path','User')"], { encoding: 'utf8' });
  return r.stdout;
}

const checkout = makeCheckout(path.join(dir, 'main'));
const worktree = makeCheckout(path.join(dir, 'main2', '.trees', 'feature'));
const skip = POWERSHELL ? false : 'needs PowerShell';

test('a full global install with bin off PATH ends with the bin path, the command and the doctor hint', { skip }, () => {
  const pathBefore = userPath();
  const r = install(checkout, []);
  assert.equal(r.code, 0, r.err + r.out);
  const lines = r.out.trimEnd().split(/\r?\n/);
  const tail = lines.slice(-4).join('\n');
  assert.ok(tail.includes(`bin folder: ${checkout.bin}`), tail);
  assert.ok(tail.includes("[Environment]::SetEnvironmentVariable('Path'"), tail);
  assert.ok(tail.includes(`;${checkout.bin}', 'User')`), tail);
  assert.match(lines[lines.length - 1], MESSAGE);
  // The scratch folder of a worktree session sits under .trees itself, so only assert the absence of the warning elsewhere.
  if (!dir.includes(`${path.sep}.trees${path.sep}`)) assert.ok(!/WARNING.*worktree/.test(r.out), 'no worktree warning outside .trees');
  assert.equal(userPath(), pathBefore, 'the user PATH is unchanged');
});

test('no message when bin is already on PATH, whatever the case, slash or neighbours', { skip }, () => {
  const mixed = `C:\\other;${checkout.bin.toUpperCase()}\\;D:\\more`;
  const r = install(checkout, [], { pathString: mixed });
  assert.equal(r.code, 0, r.err + r.out);
  assert.ok(!MESSAGE.test(r.out), r.out);
});

test('a run from a .trees checkout warns and names the main checkout bin', { skip }, () => {
  const r = install(worktree, []);
  assert.equal(r.code, 0, r.err + r.out);
  assert.match(r.out, /WARNING.*worktree.*may be deleted/);
  const mainBin = path.join(dir, 'main2', 'bin');
  assert.ok(r.out.includes(`instead: ${mainBin}`), r.out);
  assert.match(r.out.trimEnd().split(/\r?\n/).at(-1), MESSAGE);
});

test('-List and -Uninstall print no message', { skip }, () => {
  const home = freshHome();
  install(checkout, [], { pathString: checkout.bin, home });
  for (const flags of [['-List'], ['-Uninstall']]) {
    const r = install(checkout, flags, { home });
    assert.equal(r.code, 0, r.err + r.out);
    assert.ok(!MESSAGE.test(r.out), `${flags[0]}: ${r.out}`);
  }
});

test('an install that names one item prints no message', { skip }, () => {
  const r = install(checkout, ['-Rule', 'jois-demo.md']);
  assert.equal(r.code, 0, r.err + r.out);
  assert.match(r.out, /installed\s+rule jois-demo.md/);
  assert.ok(!MESSAGE.test(r.out), r.out);
});

test('a project-scope install prints no message', { skip }, () => {
  const project = path.join(dir, 'project');
  fs.mkdirSync(project, { recursive: true });
  const r = install(checkout, ['-Scope', 'project', '-Path', project]);
  assert.equal(r.code, 0, r.err + r.out);
  assert.ok(!MESSAGE.test(r.out), r.out);
});

test('the message does not change the exit code', { skip }, () => {
  const quiet = install(checkout, [], { pathString: checkout.bin });
  const loud = install(checkout, []);
  assert.equal(quiet.code, 0);
  assert.equal(loud.code, 0);

  const home = freshHome();
  fs.mkdirSync(path.join(home, '.claude'));
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), '{ not json');
  const failing = install(checkout, [], { home });
  assert.equal(failing.code, 1, 'an invalid settings.json still gives exit code 1');
  assert.match(failing.out, MESSAGE);
});
