const { send, body, limited, ip } = require('../_lib/http.cjs');
const store = require('../_lib/store.cjs');
const auth = require('../_lib/auth.cjs');

const STATUSES = ['new', 'preparing', 'shipped', 'delivered', 'canceled'];
const digits = (v) => String(v || '').replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[\s\-()]/g, '');

function publicView(o) {
  return {
    no: o.no,
    at: o.at,
    status: o.status,
    updatedAt: o.updatedAt || o.at,
    items: o.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
    subtotal: o.subtotal,
    delivery: o.delivery,
    total: o.total,
    slot: o.slot,
    payment: o.payment,
    customer: { name: o.customer.name, city: o.customer.city }
  };
}

module.exports = async function handler(req, res) {
  const no = String((req.query && req.query.no) || '').trim();
  const order = await store.get(no);

  if (req.method === 'GET') {
    if (limited('track:' + ip(req), 30, 60 * 1000)) return send(res, 429, { ok: false, error: 'too_many' });
    if (!order) return send(res, 404, { ok: false, error: 'not_found' });
    const admin = auth.isAdmin(req);
    const phone = digits((req.query && req.query.phone) || '');
    if (!admin && (!phone || phone !== digits(order.customer.phone))) return send(res, 403, { ok: false, error: 'phone_mismatch' });
    return send(res, 200, { ok: true, order: admin ? order : publicView(order) });
  }

  if (req.method === 'PATCH') {
    if (!auth.isAdmin(req)) return send(res, 401, { ok: false, error: 'unauthorized' });
    if (!order) return send(res, 404, { ok: false, error: 'not_found' });
    const status = String(body(req).status || '');
    if (STATUSES.indexOf(status) < 0) return send(res, 400, { ok: false, error: 'bad_status' });
    const updated = await store.setStatus(order.no, status);
    return send(res, 200, { ok: true, order: updated });
  }

  return send(res, 405, { ok: false, error: 'method' });
};
