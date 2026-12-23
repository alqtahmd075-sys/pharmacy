/* Admin session: password checked server-side, session carried in an HMAC-signed
   cookie. Nothing secret ships to the browser any more. */
const crypto = require('crypto');

const SECRET = process.env.ADMIN_SESSION_SECRET || 'dev-only-secret-change-me';
const PASSWORD = process.env.ADMIN_PASSWORD || '';
const COOKIE = 'hady_admin';
const TTL_MS = 8 * 60 * 60 * 1000;

function b64url(buf) { return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64url(s) { return Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }

function sign(payload) {
  const body = b64url(JSON.stringify(payload));
  const mac = b64url(crypto.createHmac('sha256', SECRET).update(body).digest());
  return body + '.' + mac;
}

function verify(token) {
  if (!token || typeof token !== 'string' || token.indexOf('.') < 0) return null;
  const [body, mac] = token.split('.');
  const expect = b64url(crypto.createHmac('sha256', SECRET).update(body).digest());
  const a = Buffer.from(String(mac)); const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(unb64url(body).toString('utf8'));
    if (!p.exp || p.exp < Date.now()) return null;
    return p;
  } catch (e) { return null; }
}

function checkPassword(input) {
  if (!PASSWORD) return false;
  const a = Buffer.from(String(input || ''));
  const b = Buffer.from(PASSWORD);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function isAdmin(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  return Boolean(verify(token));
}

function issue() {
  return sign({ role: 'admin', exp: Date.now() + TTL_MS });
}

function cookieHeader(token, secure) {
  const parts = [COOKIE + '=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=' + Math.floor(TTL_MS / 1000)];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function clearHeader() { return COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'; }

module.exports = { checkPassword, isAdmin, issue, cookieHeader, clearHeader };
