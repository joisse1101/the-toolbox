// The two scripts the check runs in the browser: the collector at the top of each screen, and the check page that loads the screens in
// frames and reads what they show. Both are sent as the source text of a function, so neither may use anything from outside itself.

/* global window, document, performance, location */

import { CHECKED_QUERY } from './server.mjs';

// Runs in a screen, before its own scripts: keeps the errors that nothing caught.
function collector() {
  const errors = (window.canvasCheckErrors = []);
  let blocked = false;
  // An outside address is blocked on purpose, so the failed request it leaves behind is not an error of the screen.
  document.addEventListener('securitypolicyviolation', () => (blocked = true));
  window.addEventListener('error', (event) => {
    errors.push({ message: String(event.message), file: event.filename, line: event.lineno });
  });
  window.addEventListener('unhandledrejection', (event) => {
    const message = String(event.reason?.message ?? event.reason);
    if (blocked && /failed to fetch|network ?error/i.test(message)) return;
    errors.push({ message });
  });
  performance.setResourceTimingBufferSize(5000);
}

// Runs in the check page. `screens` is [{ path, url, width, height, components }].
async function checkPage(screens, limits) {
  const pause = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const inPack = (address) => {
    const url = new URL(address, location.href);
    return url.origin === location.origin ? decodeURIComponent(url.pathname.slice(1)) : address;
  };

  const textOf = (doc) => doc.body?.innerText.trim() ?? '';
  const holesOf = (text) => [...new Set(text.match(/\{\{[^{}]*\}\}/g) ?? [])];

  // Whether the screen puts anything a person can see on the page, other than text.
  function draws(doc) {
    const view = doc.defaultView;
    const media = ['img', 'svg', 'canvas', 'video', 'input', 'select', 'textarea', 'button', 'iframe', 'object', 'embed'];
    return [...(doc.body?.querySelectorAll('*') ?? [])].some((element) => {
      const box = element.getBoundingClientRect();
      if (box.width < 1 || box.height < 1 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      if (media.includes(element.localName)) return true;
      // An empty box is seen only when it paints: a wrapper with a size and nothing in it shows nothing.
      const style = view.getComputedStyle(element);
      return (
        style.backgroundImage !== 'none' ||
        !['rgba(0, 0, 0, 0)', 'transparent'].includes(style.backgroundColor) ||
        (style.borderTopStyle !== 'none' && parseFloat(style.borderTopWidth) > 0) ||
        style.boxShadow !== 'none'
      );
    });
  }

  // Waits until the visible text stops changing. A screen that is still empty or has holes gets a longer quiet time, because the
  // runtime may not have started to fill it.
  async function settle(frame, loaded, deadline) {
    await Promise.race([loaded, pause(limits.screenMs)]);
    let last;
    let since = Date.now();
    while (Date.now() < deadline) {
      const doc = frame.contentDocument;
      const text = textOf(doc);
      if (text !== last) {
        last = text;
        since = Date.now();
      }
      const unfinished = holesOf(text).length > 0 || (text === '' && !draws(doc));
      if (Date.now() - since >= (unfinished ? limits.unfinishedQuietMs : limits.quietMs)) return;
      await pause(100);
    }
  }

  function findings(frame, screen) {
    const view = frame.contentWindow;
    const doc = frame.contentDocument;
    const problems = [];
    const text = textOf(doc);
    for (const hole of holesOf(text)) problems.push(`shows the unfilled value ${hole}`);
    for (const name of screen.components) {
      if (name.split('.').reduce((value, key) => value?.[key], view) === undefined) problems.push(`the component ${name} is not defined`);
    }
    for (const { message, file, line } of view.canvasCheckErrors ?? []) {
      problems.push(`script error: ${message}${file ? ` (${inPack(file).split('?')[0]} line ${line})` : ''}`);
    }
    for (const entry of view.performance.getEntriesByType('resource')) {
      const name = inPack(entry.name);
      if (name !== entry.name && entry.responseStatus >= 400 && name !== 'favicon.ico') problems.push(`the file ${name} is missing`);
    }
    if (text === '' && !draws(doc)) problems.push('the screen shows nothing');
    return [...new Set(problems)];
  }

  async function checkScreen(screen) {
    const frame = document.createElement('iframe');
    // No sandbox permission for dialogs, popups or leaving the page: a dialog would stop the check.
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.style.cssText = `position:absolute;top:0;left:0;border:0;width:${screen.width}px;height:${screen.height}px`;
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    frame.src = screen.url;
    document.body.append(frame);
    try {
      await settle(frame, loaded, Date.now() + limits.screenMs);
      return { path: screen.path, problems: findings(frame, screen) };
    } catch (err) {
      return { path: screen.path, reason: `the screen could not be read: ${err.message}` };
    } finally {
      frame.remove();
    }
  }

  const results = [];
  const queue = [...screens];
  const worker = async () => {
    while (queue.length) results.push(await checkScreen(queue.shift()));
  };
  await Promise.all(Array.from({ length: limits.atOnce }, worker));
  return results;
}

export const collectorScript = `(${collector})();`.replace(/^\s*\/\/.*$/gm, '').replace(/\s*\n\s*/g, ' ');

// The source of a screen's path as a URL of the server.
export const screenUrl = (screenPath) => `/${screenPath.split('/').map(encodeURIComponent).join('/')}?${CHECKED_QUERY}`;

// The check page. It sets window.canvasCheckDone, a promise of the findings, which the browser call reads.
export function checkPageHtml(screens, limits) {
  const data = JSON.stringify([screens, limits]).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Canvas export check</title></head>
<body>
<script>
window.canvasCheckDone = new Promise((resolve) => window.addEventListener('load', resolve)).then(() => (${checkPage})(...${data}));
</script>
</body>
</html>`;
}
