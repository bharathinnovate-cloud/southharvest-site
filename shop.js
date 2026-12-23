/* South Harvest shop: products, prices, stock and delivery charges come from the
   Google Sheet "South Harvest Shop" (Products and Settings tabs). Edit them there,
   not here. The list below is only a fallback used if the Sheet can't be reached;
   payment is always charged at the Sheet's price.

   CARDS links a product name in the Sheet to its designed card on the home page.
   A Sheet product with no card here appears under "More from South Harvest". */
(function () {
  var API = 'https://southharvest-checkout.bharathinnovate.workers.dev';
  var WHATSAPP = '918075255088';
  var CARDS = {
    'chilli powder': 'chilli', 'coriander powder': 'coriander', 'turmeric powder': 'turmeric',
    'coffee powder': 'coffee', 'tea powder': 'tea', 'dates pickle': 'dates', 'lime pickle': 'lime',
    'cut mango pickle': 'mango', 'mango pickle': 'mango', 'oat flakes': 'oats', 'oats': 'oats'
  };
  var COLORS = { chilli: '#B3261E', coriander: '#4E7A2C', turmeric: '#C99A1E', coffee: '#9A6A35', tea: '#5A8F2E',
    dates: '#8A4A22', lime: '#C8B31F', mango: '#5E9A3A', oats: '#A8794A' };
  var GROUP_COLORS = { 'spices': '#B3261E', 'curry powders': '#B3261E', 'coffee & tea': '#9A6A35', 'pickles': '#5E9A3A', 'cereals': '#A8794A' };

  // Fallback (last known prices). Each size: [pack, price, sheetRowId, stock]
  var CATALOG = [
    { id: 'chilli', name: 'Chilli Powder', group: 'Spices', color: COLORS.chilli, sizes: [['100 g', 35], ['250 g', 94], ['500 g', 192], ['1 kg', 387]] },
    { id: 'coriander', name: 'Coriander Powder', group: 'Spices', color: COLORS.coriander, sizes: [['100 g', 32], ['250 g', 86.5], ['500 g', 177], ['1 kg', 357]] },
    { id: 'turmeric', name: 'Turmeric Powder', group: 'Spices', color: COLORS.turmeric, sizes: [['100 g', 35], ['250 g', 95], ['1 kg', 385]] },
    { id: 'coffee', name: 'Coffee Powder', group: 'Coffee & tea', color: COLORS.coffee, sizes: [['300 g', 590]] },
    { id: 'tea', name: 'Tea Powder', group: 'Coffee & tea', color: COLORS.tea, sizes: [['300 g', 245]] },
    { id: 'dates', name: 'Dates Pickle', group: 'Pickles', color: COLORS.dates, sizes: [['300 g', 115]] },
    { id: 'lime', name: 'Lime Pickle', group: 'Pickles', color: COLORS.lime, sizes: [['300 g', 72]] },
    { id: 'mango', name: 'Cut Mango Pickle', group: 'Pickles', color: COLORS.mango, sizes: [['300 g', 75]] },
    { id: 'oats', name: 'Oat Flakes', group: 'Cereals', color: COLORS.oats, sizes: [['Jar', 195]] }
  ];
  CATALOG.forEach(function (p) { p.card = true; });
  var DELIVERY_FEE = 50, FREE_DELIVERY_ABOVE = 500, MAX_QTY = 20, LIVE = false;

  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  // Turn the Sheet's one-row-per-pack list into one product with several sizes.
  function fromSheet(data) {
    var byName = {}, list = [];
    (data.products || []).forEach(function (r) {
      var key = String(r.name).trim().toLowerCase();
      var p = byName[key];
      if (!p) {
        var card = CARDS[key];
        p = byName[key] = { id: card || 'x-' + slug(r.name), name: r.name, group: r.category, card: !!card,
          color: COLORS[card] || GROUP_COLORS[String(r.category).toLowerCase()] || '#C99A1E', image: '', sizes: [] };
        list.push(p);
      }
      if (!p.image && r.image) p.image = r.image;
      if (!p.tag && r.tag) p.tag = r.tag;
      if (!p.langs && r.langs) p.langs = r.langs;
      if (!p.desc && r.desc) p.desc = r.desc;
      p.sizes.push([r.pack, r.price, r.id, r.stock == null ? null : r.stock]);
    });
    return list;
  }

  function apply(data, fromCache) {
    if (!data || !Array.isArray(data.products)) return;
    CATALOG = fromSheet(data);
    if (data.delivery) { DELIVERY_FEE = Number(data.delivery.charge) || 0; FREE_DELIVERY_ABOVE = Number(data.delivery.free_above) || 0; }
    MAX_QTY = Number(data.max_qty_per_item) || 20;
    LIVE = !fromCache;
    document.dispatchEvent(new CustomEvent('sh:catalog'));
    document.dispatchEvent(new CustomEvent('sh:cart'));
  }

  var CKEY = 'sh_catalog_v2';
  try { var cached = JSON.parse(localStorage.getItem(CKEY) || 'null'); if (cached) apply(cached, true); } catch (e) {}

  function refresh(fresh) {
    return fetch(API + '/catalog' + (fresh ? '?fresh=1' : ''))
      .then(function (r) { if (!r.ok) throw new Error('catalog ' + r.status); return r.json(); })
      .then(function (d) { try { localStorage.setItem(CKEY, JSON.stringify(d)); } catch (e) {} apply(d, false); fitCart(); return true; })
      .catch(function () { return false; });
  }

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
  function sizeOf(id, size) {
    var p = product(id); if (!p) return null;
    for (var i = 0; i < p.sizes.length; i++) if (p.sizes[i][0] === size) return p.sizes[i];
    return null;
  }
  function priceOf(id, size) { var s = sizeOf(id, size); return s ? s[1] : null; }
  function stockOf(id, size) { var s = sizeOf(id, size); return s ? (s[3] == null ? null : s[3]) : 0; }
  function limit(id, size) { var st = stockOf(id, size); return st == null ? MAX_QTY : Math.min(MAX_QTY, st); }
  function lines() {
    var c = read(), out = [];
    Object.keys(c).forEach(function (k) {
      var parts = k.split('|'), p = product(parts[0]), s = sizeOf(parts[0], parts[1]), q = c[k] | 0;
      if (!p || !s || q < 1) return;
      out.push({ key: k, id: p.id, rowId: s[2], name: p.name, size: parts[1], color: p.color, price: s[1], qty: q, total: s[1] * q, stock: s[3] });
    });
    return out;
  }
  // Remove items that no longer exist or are out of stock, and trim to what's left.
  function fitCart() {
    if (!LIVE) return;
    var c = read(), changed = false;
    Object.keys(c).forEach(function (k) {
      var parts = k.split('|'), s = sizeOf(parts[0], parts[1]), max = s ? limit(parts[0], parts[1]) : 0;
      if (c[k] > max) { changed = true; if (max > 0) c[k] = max; else delete c[k]; }
    });
    if (changed) write(c);
  }
  function subtotal() { return lines().reduce(function (s, l) { return s + l.total; }, 0); }
  function delivery(sub) { return sub === 0 || sub >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE; }
  function count() { return lines().reduce(function (s, l) { return s + l.qty; }, 0); }
  function add(id, size, qty) {
    var c = read(), k = id + '|' + size, max = limit(id, size);
    var want = (c[k] | 0) + (qty || 1);
    if (max <= 0) return 0;
    c[k] = Math.min(max, want); write(c);
    return c[k] < want ? max : -1;    // -1 = added fine, otherwise the cap that was hit
  }
  function setQty(k, q) {
    var c = read(), parts = k.split('|'), max = limit(parts[0], parts[1]);
    if (q < 1) delete c[k]; else c[k] = Math.min(max, q); write(c);
  }
  function clear() { write({}); }
  function rupees(n) { n = Math.round(Number(n) * 100) / 100; return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }

  var SH = {
    API: API, PAY_ENDPOINT: API, WHATSAPP: WHATSAPP,
    product: product, priceOf: priceOf, stockOf: stockOf, limit: limit, lines: lines, subtotal: subtotal,
    delivery: delivery, count: count, add: add, setQty: setQty, clear: clear, rupees: rupees, refresh: refresh,
    extras: function () { return CATALOG.filter(function (p) { return !p.card && p.sizes.length; }); }
  };
  Object.defineProperty(SH, 'CATALOG', { get: function () { return CATALOG; } });
  Object.defineProperty(SH, 'DELIVERY_FEE', { get: function () { return DELIVERY_FEE; } });
  Object.defineProperty(SH, 'FREE_DELIVERY_ABOVE', { get: function () { return FREE_DELIVERY_ABOVE; } });
  Object.defineProperty(SH, 'LIVE', { get: function () { return LIVE; } });
  window.SH = SH;
  refresh(false);
})();
