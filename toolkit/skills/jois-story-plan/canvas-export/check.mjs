// The check of the packed screens. A check is called with { dir, screens: [{ screen, path }] }, `dir` holding the packed files, and
// answers with one { path, result, problems, reason } per screen; `result` is "complete", "incomplete" or "not checked".
// checkScreens opens each screen in a browser. Setting the environment variable CANVAS_EXPORT_NO_BROWSER to any value keeps the
// browser closed and reports every screen as not checked; the tests that run the command line use it.

import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { playwrightBrowser } from './browser.mjs';
import { checkPageHtml, collectorScript, screenUrl } from './check-page.mjs';
import { componentNames, previewSize } from './screen-source.mjs';
import { startServer } from './server.mjs';

const NO_BROWSER = 'CANVAS_EXPORT_NO_BROWSER';

// `atOnce` screens load together and each has `screenMs`. The whole check has `baseMs`, to start the browser, plus `perScreenMs` for
// each screen, and then `graceMs` to close what it opened.
export const LIMITS = { atOnce: 4, screenMs: 8000, quietMs: 1000, unfinishedQuietMs: 3000, baseMs: 45000, perScreenMs: 3000, graceMs: 40000 };

const uncheckedAll = (screens, reason) => screens.map(({ path: screenPath }) => ({ path: screenPath, result: 'not checked', reason }));

export const notChecked = async ({ screens }) => uncheckedAll(screens, 'this run did not open the screens in a browser');

// Runs the browser call under the overall limit. The call is asked to stop and given time to close its session; one that does not
// stop is left behind.
async function withinLimit(browser, url, limitMs, graceMs) {
  const controller = new AbortController();
  const tooLate = () => new Error(`the browser gave no result within ${Math.round(limitMs / 1000)} s`);
  const timers = [setTimeout(() => controller.abort(), limitMs)];
  const gaveUp = new Promise((_, reject) => timers.push(setTimeout(() => reject(tooLate()), limitMs + graceMs)));
  try {
    return await Promise.race([browser(url, { signal: controller.signal }), gaveUp]);
  } catch (err) {
    throw controller.signal.aborted ? tooLate() : err;
  } finally {
    timers.forEach(clearTimeout);
  }
}

// `browser(url, { signal })` answers with what the check page found: [{ path, problems }] or [{ path, reason }].
export async function checkScreens({ dir, screens, browser = playwrightBrowser, limits = {} }) {
  if (process.env[NO_BROWSER] && browser === playwrightBrowser) return uncheckedAll(screens, `the browser check is switched off by ${NO_BROWSER}`);
  const limit = { ...LIMITS, ...limits };
  const listed = screens.map(({ path: screenPath }) => ({
    path: screenPath,
    url: screenUrl(screenPath),
    ...previewSize(fs.readFileSync(path.join(dir, screenPath), 'utf8')),
    components: componentNames(dir, screenPath),
  }));
  // A path of the server that no file of a pack can have.
  const pagePath = `/canvas-check-${randomBytes(8).toString('hex')}`;
  let server;
  let found;
  try {
    server = await startServer({ dir, pagePath, page: checkPageHtml(listed, limit), collector: collectorScript });
    found = await withinLimit(browser, `${server.origin}${pagePath}`, limit.baseMs + limit.perScreenMs * screens.length, limit.graceMs);
    if (!Array.isArray(found)) throw new Error('the browser gave no list of results');
  } catch (err) {
    return uncheckedAll(screens, server ? plain(err.message, server.origin) : err.message);
  } finally {
    await server?.close();
  }
  return screens.map(({ path: screenPath }) => {
    const entry = found.find((f) => f?.path === screenPath);
    if (!Array.isArray(entry?.problems)) {
      return { path: screenPath, result: 'not checked', reason: plain(entry?.reason ?? 'the check gave no result for this screen', server.origin) };
    }
    const problems = [...new Set(entry.problems.map((p) => plain(p, server.origin)))];
    return problems.length ? { path: screenPath, result: 'incomplete', problems } : { path: screenPath, result: 'complete' };
  });
}

// Names the files by their path in the pack, without the server's address.
const plain = (sentence, origin) => String(sentence).replaceAll(`${origin}/`, '').replaceAll(origin, 'the pack').replaceAll(`?canvas-check`, '');
