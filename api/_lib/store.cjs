/* Order storage. Two backends behind one interface:
   - Upstash Redis over REST when UPSTASH_REDIS_REST_URL / _TOKEN are set (production)
   - a local JSON file for development and tests (ORDER_STORE_FILE)
   No dependencies: plain fetch for Redis, fs for the file. */
const fs = require('fs');
const path = require('path');

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const USE_REDIS = Boolean(REDIS_URL && REDIS_TOKEN);
const FILE = process.env.ORDER_STORE_FILE || path.join(process.cwd(), '.data', 'orders.json');
const HASH = 'hady:orders';

function readFile() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return {}; }
}
function writeFile(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}
async function redis(...args) {
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const j = await r.json();
  if (j.error) throw new Error('store: ' + j.error);
  return j.result;
}

async function put(order) {
  const json = JSON.stringify(order);
  if (USE_REDIS) { await redis('HSET', HASH, order.no, json); return order; }
  const db = readFile(); db[order.no] = order; writeFile(db); return order;
}

async function get(no) {
  if (!no) return null;
  if (USE_REDIS) {
    const v = await redis('HGET', HASH, String(no));
    return v ? JSON.parse(v) : null;
  }
  return readFile()[String(no)] || null;
}

async function all() {
  let list;
  if (USE_REDIS) {
    const vals = await redis('HVALS', HASH);
    list = (vals || []).map((v) => JSON.parse(v));
  } else {
    list = Object.values(readFile());
  }
  return list.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

async function setStatus(no, status) {
  const o = await get(no);
  if (!o) return null;
  o.status = status;
  o.updatedAt = new Date().toISOString();
  await put(o);
  return o;
}

async function exists(no) { return Boolean(await get(no)); }

module.exports = { put, get, all, setStatus, exists, backend: USE_REDIS ? 'redis' : 'file' };
