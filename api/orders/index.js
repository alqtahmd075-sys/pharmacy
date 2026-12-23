const { send, body, limited, ip } = require('../_lib/http.cjs');
const catalog = require('../_lib/catalog.cjs');
const store = require('../_lib/store.cjs');
const mail = require('../_lib/mail.cjs');
const auth = require('../_lib/auth.cjs');

const PHONE = /^01[0125]\d{8}$/;

function newNo() {
  const d = new Date();
  const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  return 'HD-' + ymd + '-' + String(Math.floor(1000 + Math.random() * 9000));
}

function validate(input) {
  const D = catalog.load();
  const errors = [];
  const c = input.customer || {};
  const name = String(c.name || '').trim();
  const phone = String(c.phone || '').replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[\s\-()]/g, '');
  const city = String(c.city || '').trim();
  const address = String(c.address || '').trim();
  const notes = String(c.notes || '').trim().slice(0, 600);
  if (name.length < 3) errors.push('name');
  if (!PHONE.test(phone)) errors.push('phone');
  if (city.length < 2) errors.push('city');
  if (address.length < 10) errors.push('address');

  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (!rawItems.length) errors.push('items');
  const items = [];
  rawItems.slice(0, 40).forEach((line) => {
    const p = D.byId.get(String(line && line.id));
    if (!p) { errors.push('items'); return; }
    const qty = Math.floor(Number(line.qty) || 0);
    if (qty < 1 || qty > Math.max(1, p.stock)) { errors.push('items'); return; }
    items.push({ id: p.id, name: p.name, qty, price: p.price });
  });

  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const delivery = subtotal >= (D.settings.freeDeliveryOver || 0) ? 0 : (D.settings.deliveryFee || 0);
  const total = subtotal + delivery;

  const payment = ['الدفع عند الاستلام', 'تحويل إنستاباي'].indexOf(input.payment) >= 0 ? input.payment : 'الدفع عند الاستلام';
  const slot = String(input.slot || '').trim().slice(0, 80) || 'أسرع وقت ممكن (خلال 60 دقيقة)';

  if (errors.length) return { errors: Array.from(new Set(errors)) };
  return {
    order: {
      items,
      subtotal,
      delivery,
      total,
      customer: { name, phone, city, address, notes },
      payment,
      slot
    }
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    if (!auth.isAdmin(req)) return send(res, 401, { ok: false, error: 'unauthorized' });
    const orders = await store.all();
    return send(res, 200, { ok: true, count: orders.length, orders });
  }

  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' });

  if (limited('order:' + ip(req), 12, 60 * 1000)) return send(res, 429, { ok: false, error: 'too_many' });

  const input = body(req);
  if (String(input.website || '').trim()) return send(res, 200, { ok: true, spam: true });

  const result = validate(input);
  if (result.errors) return send(res, 400, { ok: false, error: 'validation', fields: result.errors });

  const order = Object.assign({ no: '', at: new Date().toISOString(), status: 'new', emailed: false }, result.order);
  for (let i = 0; i < 6; i++) {
    const no = newNo();
    if (!(await store.exists(no))) { order.no = no; break; }
  }
  if (!order.no) order.no = 'HD-' + Date.now().toString(36).toUpperCase();

  await store.put(order);
  const note = await mail.notify(order);
  order.emailed = note.emailed;
  await store.put(order);

  return send(res, 201, { ok: true, no: order.no, total: order.total, emailed: order.emailed, at: order.at });
};
