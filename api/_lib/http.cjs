function send(res, code, body, headers) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (headers) Object.keys(headers).forEach((k) => res.setHeader(k, headers[k]));
  res.end(JSON.stringify(body));
}

function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return {};
}

/* Small in-memory throttle. Serverless instances are short lived, so this is a
   speed bump rather than a wall, but it stops naive loops. */
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  const rec = hits.get(key) || { n: 0, t: now };
  if (now - rec.t > windowMs) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(key, rec);
  return rec.n > max;
}

function ip(req) {
  const f = req.headers['x-forwarded-for'];
  return (Array.isArray(f) ? f[0] : String(f || '')).split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'unknown';
}

module.exports = { send, body, limited, ip };
