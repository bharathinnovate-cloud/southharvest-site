/* South Harvest shop: product prices, cart and checkout helpers.
   Spices and pickles = Devon MRP (price list wef 10-09-2026) minus Rs 5; coffee, tea and oats set by South Harvest. A product with sizes: [] shows as
   'coming soon' and cannot be added to the cart.
   ─────────────────────────────────────────────────────────────
   EDIT PRICES HERE. Each product lists the pack sizes sold online and
   the MRP (₹, inclusive of all taxes) for each size.
   Delivery: DELIVERY_FEE per order, free when the subtotal reaches FREE_DELIVERY_ABOVE.
   PAY_ENDPOINT: the payment server (Cloudflare Worker). Its price list must
   match the prices here: change both together. */
(function () {
  var CATALOG = [
    { id: 'chilli',    name: 'Chilli Powder',    group: 'Spices',  color: '#B3261E', sizes: [['100 g', 35], ['250 g', 94], ['500 g', 192], ['1 kg', 387]] },
    { id: 'coriander', name: 'Coriander Powder', group: 'Spices',  color: '#4E7A2C', sizes: [['100 g', 32], ['250 g', 86.5], ['500 g', 177], ['1 kg', 357]] },
    { id: 'turmeric',  name: 'Turmeric Powder',  group: 'Spices',  color: '#C99A1E', sizes: [['100 g', 35], ['250 g', 95], ['1 kg', 385]] },
    { id: 'coffee',    name: 'Coffee Powder',    group: 'Coffee & tea', color: '#9A6A35', sizes: [['300 g', 590]] },
    { id: 'tea',       name: 'Tea Powder',       group: 'Coffee & tea', color: '#5A8F2E', sizes: [['300 g', 245]] },
    { id: 'dates',     name: 'Dates Pickle',     group: 'Pickles', color: '#8A4A22', sizes: [['300 g', 115]] },
    { id: 'lime',      name: 'Lime Pickle',      group: 'Pickles', color: '#C8B31F', sizes: [['300 g', 72]] },
    { id: 'mango',     name: 'Cut Mango Pickle', group: 'Pickles', color: '#5E9A3A', sizes: [['300 g', 75]] },
    { id: 'oats',      name: 'Oat Flakes',       group: 'Cereals', color: '#A8794A', sizes: [['Jar', 195]] }
  ];
  var DELIVERY_FEE = 50;
  var FREE_DELIVERY_ABOVE = 499;
  var PAY_ENDPOINT = 'https://api.southharvest.in';
  var WHATSAPP = '918075255088';

  var KEY = 'sh_cart_v1', memory = {};
  function read() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
    catch (e) { return memory; }
  }
  function write(c) {
    memory = c;
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    document.dispatchEvent(new CustomEvent('sh:cart'));
  }
  function product(id) { for (var i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i]; return null; }
  function priceOf(id, size) {
    var p = product(id); if (!p) return null;
    for (var i = 0; i < p.sizes.length; i++) if (p.sizes[i][0] === size) return p.sizes[i][1];
    return null;
  }
  function lines() {
    var c = read(), out = [];
    Object.keys(c).forEach(function (k) {
      var parts = k.split('|'), p = product(parts[0]), price = priceOf(parts[0], parts[1]), q = c[k] | 0;
      if (!p || price == null || q < 1) return;
      out.push({ key: k, id: p.id, name: p.name, size: parts[1], color: p.color, price: price, qty: q, total: price * q });
    });
    return out;
  }
  function subtotal() { return lines().reduce(function (s, l) { return s + l.total; }, 0); }
  function delivery(sub) { return sub === 0 || sub >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE; }
  function count() { return lines().reduce(function (s, l) { return s + l.qty; }, 0); }
  function add(id, size, qty) {
    var c = read(), k = id + '|' + size; c[k] = Math.min(99, (c[k] | 0) + (qty || 1)); write(c);
  }
  function setQty(k, q) {
    var c = read(); if (q < 1) delete c[k]; else c[k] = Math.min(99, q); write(c);
  }
  function clear() { write({}); }
  function rupees(n) { n = Math.round(Number(n) * 100) / 100; return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }

  window.SH = {
    CATALOG: CATALOG, DELIVERY_FEE: DELIVERY_FEE, FREE_DELIVERY_ABOVE: FREE_DELIVERY_ABOVE,
    PAY_ENDPOINT: PAY_ENDPOINT, WHATSAPP: WHATSAPP,
    product: product, priceOf: priceOf, lines: lines, subtotal: subtotal, delivery: delivery,
    count: count, add: add, setQty: setQty, clear: clear, rupees: rupees
  };
})();
