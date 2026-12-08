// The benchmark must never start from automation. This finds every place under `root` that names the runner:
// the scripts of each package.json, each workflow file under .github/workflows and each command file under toolkit/commands.
import fs from 'node:fs';
import path from 'node:path';

export const RUNNER_PATTERN = /run-benchmark/;
const SKIP = new Set(['node_modules', '.scratch', '.git', '.trees']);

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

// Returns [{ file, where }] relative to root, empty when nothing references the runner.
export function findRunnerReferences(root) {
  const found = [];
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  for (const file of walk(root)) {
    const r = rel(file);
    if (path.basename(file) === 'package.json') {
      let scripts = {};
      try { scripts = JSON.parse(fs.readFileSync(file, 'utf8')).scripts ?? {}; } catch { scripts = {}; }
      for (const [name, command] of Object.entries(scripts)) {
        if (RUNNER_PATTERN.test(String(command))) found.push({ file: r, where: `script ${name}` });
      }
    } else if (/^\.github\/workflows\//.test(r) || /^toolkit\/commands\//.test(r)) {
      if (RUNNER_PATTERN.test(fs.readFileSync(file, 'utf8'))) found.push({ file: r, where: 'file text' });
    }
  }
  return found;
}
