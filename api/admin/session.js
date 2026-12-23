const { send } = require('../_lib/http.cjs');
const auth = require('../_lib/auth.cjs');

module.exports = async function handler(req, res) {
  return send(res, 200, { ok: true, admin: auth.isAdmin(req) });
};
