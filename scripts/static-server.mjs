// Minimal static file server that mirrors GitHub Pages behaviour closely enough for local runs:
// directory URLs serve index.html, a missing trailing slash redirects, unknown paths return 404.
// Usage: SITE_DIR=../okoshki.github.io PORT=4173 node scripts/static-server.mjs
import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.env.SITE_DIR ?? '.');
const port = Number(process.env.PORT ?? 4173);
const mount = (process.env.MOUNT ?? '/').replace(/\/?$/, '/'); // e.g. /itogi/

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    let path = decodeURIComponent(url.pathname);
    if (!path.startsWith(mount)) { res.writeHead(404).end('Not found'); return; }
    path = path.slice(mount.length - 1);
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || /(^|\/)\.git(\/|$)/.test(file)) { res.writeHead(404).end('Not found'); return; }
    let target = file;
    const info = await stat(target).catch(() => null);
    if (info?.isDirectory()) {
      if (!url.pathname.endsWith('/')) { res.writeHead(301, { Location: url.pathname + '/' + url.search }).end(); return; }
      target = join(target, 'index.html');
    }
    const body = await readFile(target).catch(() => null);
    if (!body) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end('<h1>404</h1>'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(target)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    res.writeHead(500).end(String(e));
  }
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}${mount}`));
