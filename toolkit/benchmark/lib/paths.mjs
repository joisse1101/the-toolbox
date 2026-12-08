// Where the benchmark finds the toolkit, its agent files and the sample. The toolkit imports nothing outside itself.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BENCHMARK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TOOLKIT_DIR = path.resolve(BENCHMARK_DIR, '..');
export const REPO_ROOT = path.resolve(TOOLKIT_DIR, '..');
export const CASES_DIR = path.join(BENCHMARK_DIR, 'cases');
export const AGENTS_DIR = path.join(TOOLKIT_DIR, 'agents');
export const SAMPLE_DIR = path.join(TOOLKIT_DIR, 'sample', 'story-to-code');
export const RESULTS_FILE = path.join(BENCHMARK_DIR, 'results.csv');
