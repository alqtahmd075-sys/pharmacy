/* Server-side access to the product catalogue.
   data.js stays the single source of truth: it only touches `window`, so we run
   it in a sandbox and read the object back out. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let cached = null;

function load() {
  if (cached) return cached;
  const file = path.join(process.cwd(), 'data.js');
  const src = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'data.js' });
  const D = sandbox.window.HADY;
  if (!D || !Array.isArray(D.products)) throw new Error('catalogue unavailable');
  cached = {
    settings: D.settings || {},
    categories: D.categories || [],
    products: D.products,
    byId: new Map(D.products.map((p) => [p.id, p]))
  };
  return cached;
}

module.exports = { load };
