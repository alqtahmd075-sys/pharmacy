const { send } = require('./_lib/http.cjs');
const store = require('./_lib/store.cjs');

module.exports = async function handler(req, res) {
  return send(res, 200, {
    ok: true,
    storage: store.backend,
    email: Boolean(process.env.WEB3FORMS_KEY),
    admin: Boolean(process.env.ADMIN_PASSWORD),
    time: new Date().toISOString()
  });
};
