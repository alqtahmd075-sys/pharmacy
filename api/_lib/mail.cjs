/* Order notification. The Web3Forms key lives in the server environment now,
   not in the page source. A failed notification never fails the order. */
const KEY = process.env.WEB3FORMS_KEY || '';
const TO = process.env.SHOP_EMAIL || '';

function arDate(iso) {
  try { return new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }); }
  catch (e) { return iso; }
}

async function notify(order) {
  if (!KEY) return { emailed: false, reason: 'no-key' };
  const payload = {
    access_key: KEY,
    subject: '🛒 طلب جديد ' + order.no + ' — ' + order.customer.name,
    from_name: 'ALHADY Pharmacy — طلب من الموقع',
    botcheck: false,
    'رقم الطلب': order.no,
    'اسم العميل': order.customer.name,
    'الموبايل': order.customer.phone,
    'المدينة / المنطقة': order.customer.city,
    'العنوان': order.customer.address,
    'ميعاد التوصيل': order.slot,
    'طريقة الدفع': order.payment,
    'الأصناف': order.items.map((i) => i.name + ' × ' + i.qty + ' = ' + i.qty * i.price + ' ج.م').join(' | '),
    'الإجمالي': order.total + ' ج.م (توصيل ' + order.delivery + ' ج.م)',
    'ملاحظات / رقم الروشتة': order.customer.notes || '—',
    'وقت الطلب': arDate(order.at)
  };
  if (TO) payload.to = TO;
  try {
    const r = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    const j = await r.json().catch(() => ({}));
    return { emailed: Boolean(j.success), reason: j.message || '' };
  } catch (e) {
    return { emailed: false, reason: String(e && e.message || e) };
  }
}

module.exports = { notify };
