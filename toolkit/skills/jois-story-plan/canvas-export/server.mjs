// The web server of the browser check. It listens on this computer only and serves the pack folder and the check page, nothing else.
// The Content-Security-Policy of every reply blocks each other address: canvas scripts can be written by other people.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const POLICY = "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; form-action 'self'";

// The query with which the check page asks for a screen. Only then is the collector added: a screen that another screen fetches as its
// import is served as it is on disk.
export const CHECKED_QUERY = 'canvas-check';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

// Right after <head> (or the doctype), so that it runs before every script of the screen, and on the same line, so that the line
// numbers of a script error stay those of the file.
function addToTop(html, script) {
  const start = /<head(?=[\s>])[^>]*>/i.exec(html) ?? /^\uFEFF?\s*<!doctype[^>]*>/i.exec(html);
  const at = start ? start.index + start[0].length : 0;
  return `${html.slice(0, at)}<script>${script}</script>${html.slice(at)}`;
}

// The file of the pack that a request path names, or null when it names none, such as a path that climbs out of the folder.
function fileOf(root, pathname) {
  let name;
  try {
    name = decodeURIComponent(pathname).slice(1);
  } catch {
    return null;
  }
  const file = path.resolve(root, name);
  const inside = path.relative(root, file);
  if (!inside || inside === '..' || inside.startsWith(`..${path.sep}`) || path.isAbsolute(inside)) return null;
  return fs.statSync(file, { throwIfNoEntry: false })?.isFile() ? file : null;
}

// -> { origin, close() }. `page` is served at `pagePath`; `collector` is added to the top of a screen that the check page asks for.
export async function startServer({ dir, pagePath, page, collector }) {
  const root = path.resolve(dir);
  const reply = (res, status, type, body) => {
    res.writeHead(status, {
      'Content-Type': type,
      'Content-Security-Policy': POLICY,
      'X-DNS-Prefetch-Control': 'off',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  };
  const server = http.createServer((req, res) => {
    try {
      // Split by hand: a URL parser would fold ".." away before it can be refused.
      const [pathname, query] = req.url.split('?');
      if (pathname === pagePath) return reply(res, 200, TYPES['.html'], page);
      const file = fileOf(root, pathname);
      // The browser asks for an icon of its own accord; its absence says nothing about a screen.
      if (!file) return reply(res, pathname === '/favicon.ico' ? 204 : 404, 'text/plain', '');
      const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      const body = query === CHECKED_QUERY ? addToTop(fs.readFileSync(file, 'utf8'), collector) : fs.readFileSync(file);
      return reply(res, 200, type, body);
    } catch {
      return reply(res, 500, 'text/plain', '');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const close = () =>
    new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  return { origin: `http://127.0.0.1:${server.address().port}`, close };
}
