const { send, body, limited, ip } = require('../_lib/http.cjs');
const auth = require('../_lib/auth.cjs');

module.exports = async function handler(req, res) {
  if (req.method === 'DELETE') {
    return send(res, 200, { ok: true, admin: false }, { 'Set-Cookie': auth.clearHeader() });
  }
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' });
  if (limited('login:' + ip(req), 8, 10 * 60 * 1000)) return send(res, 429, { ok: false, error: 'too_many' });

  const password = String(body(req).password || '');
  if (!auth.checkPassword(password)) return send(res, 401, { ok: false, error: 'bad_password' });

  const secure = String(req.headers['x-forwarded-proto'] || '').indexOf('https') >= 0;
  return send(res, 200, { ok: true, admin: true }, { 'Set-Cookie': auth.cookieHeader(auth.issue(), secure) });
};
