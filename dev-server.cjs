/* Local development server: serves the static site and routes /api/* to the
   same handler files Vercel runs, so the checkout, tracking and admin can be
   exercised end to end without deploying. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8899);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon'
};

function routeApi(pathname) {
  if (pathname === '/api/health') return { file: 'api/health.js', query: {} };
  if (pathname === '/api/orders' || pathname === '/api/orders/') return { file: 'api/orders/index.js', query: {} };
  const m = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (m) return { file: 'api/orders/[no].js', query: { no: decodeURIComponent(m[1]) } };
  if (pathname === '/api/admin/login') return { file: 'api/admin/login.js', query: {} };
  if (pathname === '/api/admin/session') return { file: 'api/admin/session.js', query: {} };
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = decodeURIComponent(url.pathname);

  if (pathname.startsWith('/api/')) {
    const hit = routeApi(pathname);
    if (!hit) { res.statusCode = 404; return res.end(JSON.stringify({ ok: false, error: 'no_route' })); }
    const query = Object.assign({}, hit.query);
    url.searchParams.forEach((v, k) => { query[k] = v; });

    let raw = '';
    for await (const chunk of req) raw += chunk;
    let parsed = {};
    if (raw) { try { parsed = JSON.parse(raw); } catch (e) { parsed = {}; } }

    req.body = parsed;
    req.query = query;
    const mod = require(path.join(ROOT, hit.file));
    try { await mod(req, res); }
    catch (e) { console.error('api error', e); if (!res.writableEnded) { res.statusCode = 500; res.end(JSON.stringify({ ok: false, error: 'server' })); } }
    return;
  }

  let file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
  if (!file.startsWith(ROOT)) { res.statusCode = 403; return res.end('forbidden'); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const notFound = path.join(ROOT, '404.html');
    if (fs.existsSync(notFound)) { res.statusCode = 404; res.setHeader('Content-Type', TYPES['.html']); return res.end(fs.readFileSync(notFound)); }
    res.statusCode = 404; return res.end('not found');
  }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});

server.listen(PORT, () => console.log('dev server on http://127.0.0.1:' + PORT + ' storage=' + require('./api/_lib/store.cjs').backend));
