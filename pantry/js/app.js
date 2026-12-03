/* Pantry v1.5.0 — MOCK checkout (cart, sample coupons, app fee, exit pass).
   $0 charged, no real payment, no real card, no real coupons.
   v1.4.1 — same ML Kit logic for receipts and best-by dates,
   plus units per package, receipt shorthand clarification, and the
   receipt barcode as a reference.
   (1) ML Kit Text Recognition (native, via a hand-written plugin —
   no Capacitor 7 npm package exists) reads receipts and printed
   dates FIRST; bundled Tesseract is the fallback. Same pattern as
   the v1.4.0 barcode scanner.
   (2) Units per package: qty = packages, units = inside one package.
   "Use one" takes one unit; the package only leaves (and only then
   hits the Shopping List) at zero units.
   (3) Receipt shorthand is NEVER silently expanded — the wizard asks
   the user to confirm the guess ("did you mean…?"), flags ambiguous words,
   and learns confirmed mappings.
   (4) The receipt's 12-digit code is kept as the item's barcode and
   looked up like a scan; a hit resolves the shorthand for free, and
   a confirmed item saves the barcode → product mapping.
   Pantry v1.4.0 — scan what you have, save it on this phone.
   Storage: localStorage (persists in a native Android WebView).
   v1.4.0 — the camera/scan system, reworked WIC-style. the user: "I think
   the whole camera/scan system needs to be reworked. Really it just
   needs to try and pull the numbers, maybe do it like the mn WIC app
   somehow." The WIC Food Finder has exactly two options — Scan UPC or
   Enter UPC — and the scan just reads the numbers and checks them
   instantly. That is the model now:
   (1) PRIMARY: native ML Kit Barcode Scanning
   (@capacitor-mlkit/barcode-scanning 7.5.0, on-device, offline). Tap
   Scan and the camera opens full-screen with a viewfinder; it reads
   the code and goes straight to the add form. ML Kit is what real
   store/WIC-style apps use — it handles curved cans, glare, sideways
   codes and UPC-E far better than ZXing in a WebView.
   (2) FALLBACK: the old ZXing live scanner + auto still-frame round,
   unchanged, if the native scanner is not available on the phone
   (no Play Services / module won't install).
   (3) PULL THE NUMBERS: if the bars won't decode, the app OCRs the
   PRINTED numbers under the barcode from a still frame (the bundled
   Tesseract, digits-only, several page-segmentation modes). Digit
   runs are turned into candidates — an 8-digit run is checked as a
   UPC-E (or EAN-8) by its checksum, a 7-digit run is completed as a
   UPC-E by computing its check digit from the UPC-A expansion, a
   6-digit run gets the leading 0 first. The best candidate is shown
   as "Is this it? 08067308 — Yes / No" — one tap to accept, never a
   silent add, and No cycles to the next candidate.
   (4) ENTER UPC, front and centre in the same Scan screen: a big
   "Or type the barcode number" field + Look up button right under
   the camera, same multi-source lookup as a scan.
   WHY (proven in a Node harness against the user's sharp tuna photo,
   2026-11-29): ZXing decodes a perfect synthetic EAN-13 and a
   perfect synthetic UPC-A instantly, but it decodes NEITHER a
   perfect synthetic UPC-E (08067308, and the classic 04210005) NOR
   the user's sharp tuna photo, full frame or tight crop — the bundled
   ZXing 0.21.3 simply does not read UPC-E. The tuna code 08067308
   fails the EAN-8 checksum (correct check digit is 2, the code has
   8) and is a UPC-E that expands to UPC-A 080000006738 — both forms
   are in OpenFoodFacts (StarKist Chunk Light Tuna 142g / Chunk light
   tuna in water). Tesseract reads the printed numbers as "0806730"
   (7 digits, the trailing 8 sits apart and is never read) or
   "806730" in almost every pass — so the checksum-completion step
   is what saves the can. ML Kit itself cannot run in the Node
   harness (it is native Android, needs a real phone + Play
   Services), so its live behaviour on the tuna is UNTESTED here and
   is marked as such in the README — the first thing to try on the
   phone is a sharp photo of the can with the native scanner.
   Barcode: ZXing library bundled locally in js/zxing.min.js — no CDN needed.
   v1.3.3: tuna cans. A can's barcode is printed SIDEWAYS on a curved,
   reflective surface, and StarKist's is only 8 digits (08067308 — an
   EAN-8 / restricted-circulation code). The live video scanner only
   tries upright frames at default resolution, so a sideways 8-digit
   code on a curve rarely decodes. Fix: live mode now uses TRY_HARDER
   + an explicit format list (EAN-8, EAN-13, UPC-A, UPC-E, Code 128,
   Code 39, ITF, QR) and asks for the highest camera resolution; and
   there is a Photo-scan mode that decodes a still photo at 0/90/180/
   270 degrees, plain and contrast-enhanced, first hit wins. Tested
   against the user's actual tuna photo in a Node harness (see README) —
   that one photo is too blurry for ZXing even rotated, so the photo
   mode also tells the user to hold the can still, upright, and close; a
   sharp still is what makes a can read.
   Product lookup: local database first, then (in parallel) the four
   Open*Facts databases (Food / Beauty / Pet Food / Products — all free,
   no key, CORS: *), then UPCitemdb's free trial endpoint as a last try.
   UPCitemdb works over curl but its CORS header only allows its own site,
   so a WebView fetch to it is usually blocked — it is a best-effort try
   only, it fails fast and never blocks the manual-entry fallback.
   USDA FoodData Central was tested and left OUT: DEMO_KEY answers, but a
   barcode search returns 0 hits (it is not a barcode lookup) and it is slow.
   Go-UPC, BarcodeSpider and Barcode Lookup all need a paid key — left out.
   Expiry (v1.2): the use-by date is AUTO-SET from a category table
   (below) and from what the user has taught the app — the scan form only shows
   the date so he can check it, and one-tap chips change it if it's wrong.
   If the user edits a date, that shelf life is learned per product (per
   location) and beats the generic table next time that barcode is scanned.
   Grocers don't type a date per item, and neither does the user.
   Expiry (v1.3): the PRINTED date wins over everything. "Scan the date
   on the package" runs Tesseract OCR (bundled in js/tesseract/, on-device,
   no account, no cloud) over a camera frame or a photo, finds a date
   near BEST BY / USE BY / EXP / SELL BY, and fills the Use-by field.
   A printed date is NEVER learned as the product's shelf life — it
   changes with every purchase. Lot codes are never used for dates:
   they are ambiguous, so only a clearly printed date counts.
   v1.3.4: photo scan froze on every uploaded photo. Root cause:
   tryDecodeCanvas passed a <canvas> to decodeFromImageElement(),
   which only accepts an <img> — it threw synchronously, the chain
   had no .catch, and photoScanning stayed true forever. Fixed by
   decoding the canvas directly (luminance source -> binarizer ->
   bitmap -> decodeBitmap), unwrapping captureVideoFrame()'s {blob}
   object, downscaling photos to 1600px, yielding between attempts,
   per-attempt status, a Cancel button, and a .catch on everything. */
(function () {
  'use strict';
  var PANTRY_KEY = 'pantry.v1', DB_KEY = 'products.v1';

  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }
  var pantry = load(PANTRY_KEY, []);
  var products = load(DB_KEY, {});
  function saveAll() { save(PANTRY_KEY, pantry); save(DB_KEY, products); }
  /* ---------- units per package (v1.4.1) ----------
     qty = how many PACKAGES are on the shelf. units = how many units
     are inside ONE package (a 6-pack, a 12-count box, a bag of 20).
     unitsLeft = how many are still in the open package. "Use one"
     takes one unit out of the package; the package only leaves the
     pantry (and only then lands on the Shopping List) when its units
     hit zero. Old items (no units field) are single units: 1 of 1. */
  function unitsOf(p) { return Math.max(1, parseInt((p && p.units) || 1, 10) || 1); }
  function unitsLeftOf(p) {
    var u = unitsOf(p);
    var l = parseInt(p && p.unitsLeft, 10);
    if (isNaN(l)) return u;
    return Math.max(0, Math.min(u, l));
  }
  pantry.forEach(function (p) {
    p.qty = Math.max(1, parseInt(p.qty, 10) || 1);
    p.units = unitsOf(p);
    p.unitsLeft = unitsLeftOf(p);
  });
  // Best guess at units in a package from the name/size: "12 CT",
  // "6-PACK", "24 PK", "6P". A bare "PK" with no number before it is
  // pork, not a pack (PEPPERCN PK TENDRL), so it never matches here.
  function guessUnits(name, size) {
    var t = ((name || '') + ' ' + (size || '')).toUpperCase();
    var m = t.match(/(\d{1,3})\s*[-\s]?(?:CT|COUNT|PK|PACK)\b/) || t.match(/(\d{1,3})\s*P\b/);
    if (m) { var n = parseInt(m[1], 10); if (n >= 2 && n <= 120) return n; }
    return 1;
  }
  // One package's worth of "Use one": take a unit out of the open
  // package; when it empties, either open the next package (units
  // reset) or, if that was the last package, the item is gone and it
  // goes on the Shopping List. Returns true if the item left the pantry.
  function useOneItem(p) {
    var u = unitsOf(p), ul = unitsLeftOf(p);
    if (ul > 1) { p.unitsLeft = ul - 1; return false; }
    p.qty -= 1;
    if (p.qty <= 0) { addToShopping(p.name, p.size); return true; }
    p.unitsLeft = u; // opened the next package
    return false;
  }
  // Shopping list (v1.3 QOL) and brand-level best-before hints (v1.3 BBD).
  var SHOPPING_KEY = 'shopping.v1', BBD_BRAND_KEY = 'bbdBrand.v1';
  var shopping = load(SHOPPING_KEY, []);
  var bbdBrand = load(BBD_BRAND_KEY, {});
  function saveShopping() { save(SHOPPING_KEY, shopping); }
  function saveBbdBrand() { save(BBD_BRAND_KEY, bbdBrand); }

  /* ---------- MOCK checkout (v1.5.0) ----------
     Proof-of-function only: $0 charged, no real payment, no real
     card, no real coupons, no real fees collected. The app has NO
     price data of its own (lookups return name/size only), so a cart
     item's price is null — "price unknown" — unless the user types it in
     from the shelf tag in the scan form. Nothing is ever invented:
     the subtotal only counts items with a price, and the UI says
     how many items have no price. Coupons below are SAMPLES, made
     up for the demo — not real brand/store deals. The app fee is
     the user's 1-2% cut shown at 1.5%, the middle of his
     range, as a mock line item. Tax is $0.00 in the mock — no tax
     rate is set, and none is guessed. */
  var CART_KEY = 'cart.v1', MOCK_ORDERS_KEY = 'mockOrders.v1', CLIPPED_KEY = 'mockCoupons.v1';
  var cart = load(CART_KEY, []);
  var mockOrders = load(MOCK_ORDERS_KEY, []);
  var clippedCoupons = load(CLIPPED_KEY, []);
  function saveCart() { save(CART_KEY, cart); }
  function saveMockOrders() { save(MOCK_ORDERS_KEY, mockOrders); }
  function saveClipped() { save(CLIPPED_KEY, clippedCoupons); }
  var APP_FEE_RATE = 0.015; // mock: 1.5%, the middle of the user's 1-2% cut
  var MOCK_COUPONS = [
    { id: 'MOCK10', label: 'SAMPLE — 10% off this mock shop', kind: 'pct', value: 0.10 },
    { id: 'MOCK-GROCER-2', label: 'SAMPLE grocer coupon — $2.00 off $20.00+', kind: 'fixed', value: 2.00, minSubtotal: 20 },
    { id: 'MOCK-TUNA-1', label: 'SAMPLE distributor coupon — $1.00 off StarKist tuna', kind: 'item', value: 1.00, match: 'tuna' }
  ];
  function fmtMoney(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); }
  function cartPricedSubtotal() {
    var t = 0;
    cart.forEach(function (it) { if (it.price != null) t += it.price * (it.qty || 1); });
    return Math.round(t * 100) / 100;
  }
  function cartUnknownCount() {
    var n = 0;
    cart.forEach(function (it) { if (it.price == null) n += (it.qty || 1); });
    return n;
  }
  function cartHas(namePart) {
    var t = String(namePart || '').toLowerCase(), found = false;
    cart.forEach(function (it) { if (String(it.name || '').toLowerCase().indexOf(t) !== -1) found = true; });
    return found;
  }
  // Savings per clipped SAMPLE coupon, line by line. % coupons are
  // worked out on the priced subtotal; fixed ones only count when
  // their condition holds (min spend / matching item in the cart).
  // Total coupon savings never exceed the priced subtotal.
  function couponSavingsFor() {
    var sub = cartPricedSubtotal(), out = [];
    clippedCoupons.forEach(function (id) {
      var c = null;
      MOCK_COUPONS.forEach(function (m) { if (m.id === id) c = m; });
      if (!c) return;
      var amt = 0, why = '';
      if (c.kind === 'pct') amt = sub * c.value;
      else if (c.kind === 'fixed') { if (sub >= (c.minSubtotal || 0)) amt = c.value; else why = 'needs ' + fmtMoney(c.minSubtotal || 0) + ' priced subtotal'; }
      else if (c.kind === 'item') { if (cartHas(c.match)) amt = c.value; else why = 'no ' + c.match + ' in the cart'; }
      amt = Math.round(amt * 100) / 100;
      out.push({ id: c.id, label: c.label, amount: amt, why: why });
    });
    var tot = 0;
    out.forEach(function (o) { tot += o.amount; });
    if (tot > sub) { // cap: coupons can never pay the user to shop
      var scale = sub / tot;
      out.forEach(function (o) { o.amount = Math.round(o.amount * scale * 100) / 100; });
      tot = sub;
    }
    return { lines: out, total: Math.round(tot * 100) / 100 };
  }
  function cartBreakdown() {
    var sub = cartPricedSubtotal();
    var cp = couponSavingsFor();
    var afterCoupons = Math.max(0, Math.round((sub - cp.total) * 100) / 100);
    var tax = 0; // mock: no tax rate is set, none is guessed
    var fee = Math.round(afterCoupons * APP_FEE_RATE * 100) / 100;
    var total = Math.round((afterCoupons + tax + fee) * 100) / 100;
    return { subtotal: sub, coupons: cp.lines, couponTotal: cp.total, afterCoupons: afterCoupons, tax: tax, fee: fee, feeRate: APP_FEE_RATE, total: total, unknownCount: cartUnknownCount(), itemCount: cart.reduce(function (a, it) { return a + (it.qty || 1); }, 0) };
  }
  function addToCart(item) {
    item = item || {};
    cart.push({ id: Date.now() + '-' + Math.floor(Math.random() * 1000), barcode: item.barcode || '', name: item.name || '', size: item.size || '', qty: Math.max(1, parseInt(item.qty, 10) || 1), units: item.units || 1, unitsLeft: item.unitsLeft || item.units || 1, loc: item.loc || 'Pantry', exp: item.exp || '', noExp: !!item.noExp, price: (item.price == null ? null : item.price), added: todayStr() });
    saveCart();
    renderCart(); renderHome();
  }
  function clipCoupon(id) { if (clippedCoupons.indexOf(id) === -1) { clippedCoupons.push(id); saveClipped(); renderCart(); } }
  function unclipCoupon(id) { clippedCoupons = clippedCoupons.filter(function (x) { return x !== id; }); saveClipped(); renderCart(); }

  /* ---------- color schemes / themes (v1.3.2) ----------
     Six schemes; the CSS variables in style.css do the actual work,
     this just picks which one body[data-theme] is. Saved on device
     and carried in backups (v3), so it comes back after a reinstall. */
  var THEMES = { green: 1, dark: 1, light: 1, blue: 1, warm: 1, contrast: 1, darkblue: 1, darkamber: 1, amber: 1, purple: 1, forest: 1 };
  var THEME_KEY = 'theme.v1';
  var currentTheme = load(THEME_KEY, 'green');
  if (!THEMES[currentTheme]) currentTheme = 'green';
  function applyTheme(name) {
    if (!THEMES[name]) name = 'green';
    currentTheme = name;
    try { document.body.dataset.theme = name; } catch (e) {}
    save(THEME_KEY, name);
    renderThemePicker();
  }
  function renderThemePicker() {
    document.querySelectorAll('#themeRow .theme-btn').forEach(function (b) {
      b.classList.toggle('selected', b.dataset.theme === currentTheme);
    });
  }
  document.querySelectorAll('#themeRow .theme-btn').forEach(function (b) {
    b.addEventListener('click', function () { applyTheme(b.dataset.theme); });
  });

  /* ---------- custom locations + home tile order (v1.3.2) ----------
     Built-ins are Fridge / Freezer / Pantry. Custom locations are just
     { name, icon } records in localStorage; a custom location gets its
     own Home tile and shelf screen like a built-in. locKind() maps any
     location name to an expiry rule: a name with "freezer"/"deep" uses
     freezer rules, "fridge"/"refrigerator" uses fridge rules, anything
     else (Garage, Cupboard, Spice Rack…) is pantry-like (long life).
     Tile order is a saved list of tile ids: 'scan', 'shelf:<loc>',
     'recipes', 'shopping'. Receipt is no longer a Home tile — it lives
     inside the Scan hub (v1.3.5). */
  var BUILTIN_LOCS = [
    { name: 'Fridge', icon: '\uD83E\uDDCA', builtin: true },
    { name: 'Freezer', icon: '\u2744\uFE0F', builtin: true },
    { name: 'Pantry', icon: '\uD83E\uDD6B', builtin: true }
  ];
  var LOCATIONS_KEY = 'locations.v1', TILE_ORDER_KEY = 'tileOrder.v1';
  var customLocations = load(LOCATIONS_KEY, []);
  function saveLocations() { save(LOCATIONS_KEY, customLocations); }
  function allLocations() { return BUILTIN_LOCS.concat(customLocations); }
  function locByName(n) {
    var found = null;
    allLocations().forEach(function (l) { if (l.name === n) found = l; });
    return found;
  }
  function locIcon(n) { var l = locByName(n); return l ? l.icon : '\uD83D\uDCE6'; }
  function locKind(loc) {
    var t = String(loc || '').toLowerCase();
    if (/freez|deep/.test(t)) return 'Freezer';
    if (/fridge|refriger/.test(t)) return 'Fridge';
    return 'Pantry';
  }
  var DEFAULT_TILE_ORDER = ['scan', 'cart', 'shelf:Fridge', 'shelf:Freezer', 'shelf:Pantry', 'recipes', 'shopping']; // v1.5.0: cart tile added after Scan
  var tileOrder = load(TILE_ORDER_KEY, null) || DEFAULT_TILE_ORDER.slice();
  function saveTileOrder() { save(TILE_ORDER_KEY, tileOrder); }
  function allTileIds() {
    var ids = DEFAULT_TILE_ORDER.slice();
    customLocations.forEach(function (l) {
      var id = 'shelf:' + l.name;
      if (ids.indexOf(id) === -1) ids.push(id);
    });
    return ids;
  }
  function sanitizeTileOrder() {
    var valid = allTileIds();
    tileOrder = tileOrder.filter(function (id) { return valid.indexOf(id) !== -1; });
    valid.forEach(function (id) { if (tileOrder.indexOf(id) === -1) tileOrder.push(id); });
    return tileOrder;
  }
  function moveTile(id, toIndex) {
    sanitizeTileOrder();
    var from = tileOrder.indexOf(id);
    if (from < 0) return false;
    tileOrder.splice(from, 1);
    toIndex = Math.max(0, Math.min(tileOrder.length, toIndex));
    tileOrder.splice(toIndex, 0, id);
    saveTileOrder();
    return true;
  }
  function addLocation(name, icon) {
    name = String(name || '').trim();
    if (!name) return { ok: false, msg: 'Give the place a name first.' };
    if (allLocations().some(function (l) { return l.name.toLowerCase() === name.toLowerCase(); })) return { ok: false, msg: 'There is already a place called ' + name + '.' };
    customLocations.push({ name: name, icon: icon || '\uD83D\uDCE6', builtin: false });
    tileOrder.push('shelf:' + name);
    saveLocations(); saveTileOrder();
    refreshLocationSelects(); renderHome();
    return { ok: true, msg: name + ' added — it has its own tile now.' };
  }
  function renameLocation(oldName, newName) {
    var loc = locByName(oldName);
    if (!loc || loc.builtin) return { ok: false, msg: 'Built-in places cannot be renamed.' };
    newName = String(newName || '').trim();
    if (!newName) return { ok: false, msg: 'Give the place a name first.' };
    if (newName.toLowerCase() !== oldName.toLowerCase() && allLocations().some(function (l) { return l.name.toLowerCase() === newName.toLowerCase(); })) return { ok: false, msg: 'There is already a place called ' + newName + '.' };
    pantry.forEach(function (it) { if (it.loc === oldName) it.loc = newName; });
    Object.keys(products).forEach(function (code) { if (products[code] && products[code].shelf === oldName) products[code].shelf = newName; });
    loc.name = newName;
    tileOrder = tileOrder.map(function (id) { return id === 'shelf:' + oldName ? 'shelf:' + newName : id; });
    if (currentShelf === oldName) currentShelf = newName;
    saveLocations(); saveTileOrder(); saveAll();
    refreshLocationSelects(); renderHome(); renderPantry();
    if (showingShelf) renderShelf(currentShelf);
    return { ok: true };
  }
  function deleteLocation(name) {
    var loc = locByName(name);
    if (!loc || loc.builtin) return { ok: false, msg: 'Built-in places cannot be deleted.' };
    var items = pantry.filter(function (it) { return it.loc === name; });
    if (items.length) {
      if (!confirm(name + ' has ' + items.length + ' item(s). Delete it and move them to the Pantry?')) return { ok: false, msg: 'Kept ' + name + '.' };
      items.forEach(function (it) {
        it.loc = 'Pantry';
        var prod = it.barcode ? products[it.barcode] : null;
        var info = expiryInfo(prod, 'Pantry', it.name, '');
        it.exp = info.exp; it.noExp = info.noExp;
      });
    } else if (!confirm('Delete ' + name + '?')) return { ok: false, msg: 'Kept ' + name + '.' };
    Object.keys(products).forEach(function (code) { if (products[code] && products[code].shelf === name) products[code].shelf = 'Pantry'; });
    customLocations = customLocations.filter(function (l) { return l.name !== name; });
    tileOrder = tileOrder.filter(function (id) { return id !== 'shelf:' + name; });
    if (currentShelf === name) currentShelf = 'Fridge';
    saveLocations(); saveTileOrder(); saveAll();
    refreshLocationSelects(); renderHome(); renderPantry();
    if (showingShelf) renderShelf(currentShelf);
    return { ok: true, msg: name + ' deleted' + (items.length ? ' — ' + items.length + ' item(s) moved to the Pantry.' : '.') };
  }
  function refreshLocationSelects() {
    var opts = allLocations().map(function (l) { return '<option>' + esc(l.name) + '</option>'; }).join('');
    var f = $('fLoc');
    if (f) { var cur = f.value || 'Fridge'; f.innerHTML = opts; if (locByName(cur)) f.value = cur; }
    var fl = $('filterLoc');
    if (fl) { var cur2 = fl.value || ''; fl.innerHTML = '<option value="">All locations</option>' + opts; fl.value = cur2; }
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDaysStr(days) { var d = new Date(); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysUntil(dateStr) {
    if (!dateStr) return null;
    var p = dateStr.split('-'); if (p.length !== 3) return null;
    var t = new Date(+p[0], +p[1] - 1, +p[2]); var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((t - today) / 86400000);
  }
  function parseDateStr(s) {
    if (!s) return null;
    var p = String(s).split('-'); if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d.getTime()) ? null : d;
  }
  function daysBetween(a, b) { // whole days from date a to date b (b - a)
    var da = parseDateStr(a), db = parseDateStr(b);
    if (!da || !db) return null;
    var ta = new Date(da.getFullYear(), da.getMonth(), da.getDate());
    var tb = new Date(db.getFullYear(), db.getMonth(), db.getDate());
    return Math.round((tb - ta) / 86400000);
  }

  /* ---------- smart auto-expiry (v1.2) ----------
     Days are AFTER OPENING / from the day it is added, for the location
     it is stored in. They are the usual US guidance (USDA / FDA FoodKeeper
     style numbers), not the date printed on the pack — the printed date
     on fresh meat is the one case the table cannot know, see README.
     Order matters: specific entries are checked before generic ones
     (cream cheese before cream, canned tuna before fish).
     days: null = no expiry (long-life staple). fridge/pantry/freezer are
     days in that location; a missing location falls back sensibly. */
  var EXPIRY_TABLE = [
    { k: ['ice cream', 'frozen dessert', 'sherbet', 'sorbet'], label: 'ice cream', fridge: 3, pantry: 3, freezer: 180 },
    { k: ['cream cheese', 'cottage cheese', 'sour cream', 'creme fraiche'], label: 'cream cheese / sour cream', fridge: 14, freezer: 90 },
    { k: ['milk', 'half and half', 'buttermilk', 'kefir', 'heavy cream', 'whipping cream'], label: 'milk / cream', fridge: 14, freezer: 90 },
    { k: ['yogurt', 'yoghurt', 'skyr'], label: 'yogurt', fridge: 14, freezer: 60 },
    { k: ['egg'], label: 'eggs', fridge: 21, freezer: 90 },
    { k: ['butter', 'margarine'], label: 'butter', fridge: 30, pantry: 7, freezer: 180 },
    { k: ['cheddar', 'parmesan', 'swiss cheese', 'gouda', 'provolone', 'hard cheese'], label: 'hard cheese', fridge: 21, freezer: 180 },
    { k: ['mozzarella', 'feta', 'brie', 'goat cheese', 'soft cheese'], label: 'soft cheese', fridge: 14, freezer: 90 },
    { k: ['cheese'], label: 'cheese', fridge: 14, freezer: 90 },
    { k: ['canned tuna', 'canned chicken', 'canned soup', 'canned bean', 'canned tomato', 'canned corn', 'canned vegetable', 'canned fruit', 'canned'], label: 'canned goods', noExp: true },
    { k: ['deli meat', 'deli ham', 'lunch meat', 'cold cut', 'salami', 'pepperoni', 'sliced ham'], label: 'deli meat', fridge: 5, freezer: 90 },
    { k: ['chicken', 'turkey', 'ground beef', 'ground meat', 'beef', 'pork', 'lamb', 'steak', 'roast', 'ribs', 'meat'], label: 'fresh meat / poultry', fridge: 2, freezer: 180 },
    { k: ['bacon'], label: 'bacon', fridge: 7, freezer: 90 },
    { k: ['sausage'], label: 'sausage', fridge: 3, freezer: 90 },
    { k: ['fish', 'seafood', 'shrimp', 'salmon', 'cod', 'tilapia', 'tuna'], label: 'fresh fish / seafood', fridge: 2, freezer: 180 },
    { k: ['pasta sauce', 'salsa'], label: 'jarred sauce / salsa', fridge: 14, pantry: 365 },
    { k: ['ketchup', 'mustard', 'mayonnaise', 'mayo', 'soy sauce', 'hot sauce', 'bbq sauce', 'barbecue sauce', 'salad dressing', 'jam', 'jelly', 'peanut butter', 'syrup'], label: 'condiments / spreads', fridge: 180, pantry: 365 },
    { k: ['lettuce', 'spinach', 'kale', 'salad mix', 'spring mix', 'arugula', 'cilantro', 'parsley', 'herb'], label: 'leafy greens / herbs', fridge: 4, freezer: 90 },
    { k: ['strawberr', 'raspberr', 'blueberr', 'blackberr', 'grape'], label: 'berries / grapes', fridge: 4, freezer: 180 },
    { k: ['potato', 'onion', 'garlic', 'sweet potato', 'squash', 'carrot'], label: 'root veg', fridge: 21, pantry: 30, freezer: 180 },
    { k: ['apple', 'banana', 'orange', 'peach', 'pear', 'melon', 'avocado', 'lemon', 'lime', 'mango', 'fruit'], label: 'fresh fruit', fridge: 7, pantry: 7, freezer: 180 },
    { k: ['tomato', 'cucumber', 'pepper', 'broccoli', 'cauliflower', 'zucchini', 'green bean', 'corn', 'celery', 'mushroom', 'vegetable'], label: 'fresh veg', fridge: 7, freezer: 180 },
    { k: ['bread', 'bagel', 'tortilla', 'bun', 'roll', 'muffin', 'croissant', 'pita', 'naan'], label: 'bread / tortillas', fridge: 5, pantry: 5, freezer: 90 },
    { k: ['pasta', 'spaghetti', 'macaroni', 'noodle', 'rice', 'flour', 'sugar', 'cereal', 'oat', 'dried bean', 'lentil', 'cracker', 'pretzel', 'popcorn', 'coffee', 'tea', 'baking'], label: 'dry goods', noExp: true },
    { k: ['honey'], label: 'honey', noExp: true },
    { k: ['oil', 'vinegar'], label: 'oil / vinegar', fridge: 365, pantry: 365 },
    { k: ['juice'], label: 'juice', fridge: 7, pantry: 180 },
    { k: ['soda', 'sparkling water', 'energy drink'], label: 'soda / sparkling water', fridge: 180, pantry: 180 },
    { k: ['beer'], label: 'beer', fridge: 180, pantry: 180 },
    { k: ['wine'], label: 'wine', fridge: 365, pantry: 365 },
    { k: ['chip', 'cookie', 'granola bar', 'snack'], label: 'snacks', fridge: 90, pantry: 90 },
    { k: ['pet food', 'dog food', 'cat food', 'kibble'], label: 'pet food', fridge: 7, pantry: 365 },
    { k: ['shampoo', 'soap', 'toothpaste', 'deodorant', 'lotion', 'detergent', 'cleaner', 'dish soap', 'laundry'], label: 'toiletries / cleaning', noExp: true },
    { k: ['water'], label: 'bottled water', fridge: 365, pantry: 365 },
    { k: ['frozen'], label: 'frozen food', fridge: 7, pantry: 7, freezer: 180 }
  ];
  function matchCategory(text) {
    if (!text) return null;
    var t = ' ' + String(text).toLowerCase().replace(/[_-]+/g, ' ') + ' ';
    for (var i = 0; i < EXPIRY_TABLE.length; i++) {
      var e = EXPIRY_TABLE[i];
      for (var j = 0; j < e.k.length; j++) {
        if (t.indexOf(e.k[j]) !== -1) return e;
      }
    }
    return null;
  }
  // Returns { exp: 'YYYY-MM-DD' or '', noExp: bool, days: number|null,
  //   source: 'learned' | 'table' | 'default', label: string }.
  // Priority: learned shelf life for this exact product+location beats
  // the generic table; the table beats the old flat default (5d fridge).
  function expiryInfo(prod, loc, name, cats) {
    var eff = locKind(loc); // custom locations: freezer/fridge by name, else pantry-like
    var text = ((name || (prod && prod.name) || '') + ' ' + (cats || '')).trim();
    // 1. Learned: prod.life = { Fridge: days|null, Freezer: ..., Pantry: ... }
    if (prod && prod.life && Object.prototype.hasOwnProperty.call(prod.life, loc)) {
      var ld = prod.life[loc];
      if (ld === null) return { exp: '', noExp: true, days: null, source: 'learned', label: 'learned — no expiry' };
      if (typeof ld === 'number' && ld >= 0) return { exp: addDaysStr(ld), noExp: false, days: ld, source: 'learned', label: 'learned — about ' + ld + ' days' };
    }
    // Learned for the same KIND of location (e.g. a Deep Freezer learns
    // from Freezer values) when there is no exact-location value.
    if (prod && prod.life && eff !== loc && Object.prototype.hasOwnProperty.call(prod.life, eff)) {
      var kd = prod.life[eff];
      if (kd === null) return { exp: '', noExp: true, days: null, source: 'learned', label: 'learned — no expiry' };
      if (typeof kd === 'number' && kd >= 0) return { exp: addDaysStr(kd), noExp: false, days: kd, source: 'learned', label: 'learned — about ' + kd + ' days' };
    }
    // Legacy products saved by v1.0/v1.1 only have shelfDays (fridge days).
    if (prod && prod.life == null && typeof prod.shelfDays === 'number' && eff === 'Fridge' && !(prod.shelf === 'Pantry')) {
      return { exp: addDaysStr(prod.shelfDays), noExp: false, days: prod.shelfDays, source: 'learned', label: 'learned — about ' + prod.shelfDays + ' days' };
    }
    // 2. Category table.
    var cat = matchCategory(text);
    if (cat) {
      if (cat.noExp) return { exp: '', noExp: true, days: null, source: 'table', label: cat.label + ' — no expiry' };
      var d;
      if (eff === 'Freezer') d = (cat.freezer != null) ? cat.freezer : 180;
      else if (eff === 'Pantry') d = (cat.pantry != null) ? cat.pantry : Math.min(cat.fridge || 5, 7);
      else d = (cat.fridge != null) ? cat.fridge : 5;
      return { exp: addDaysStr(d), noExp: false, days: d, source: 'table', label: cat.label + ', about ' + d + ' days in the ' + loc.toLowerCase() };
    }
    // 3. Flat default (old behaviour): 5d fridge, 7d pantry, 180d freezer.
    var dd = eff === 'Freezer' ? 180 : (eff === 'Pantry' ? 7 : 5);
    return { exp: addDaysStr(dd), noExp: false, days: dd, source: 'default', label: 'about ' + dd + ' days in the ' + loc.toLowerCase() };
  }
  // Backwards-compatible string version: '' means no expiry.
  function expiryFor(prod, loc, name, cats) { return expiryInfo(prod, loc, name, cats).exp; }

  /* ---------- navigation: Home tiles are the front door (v1.3 QOL) ----------
     Shelves, shopping list, receipt scan and the wizard are sub-screens
     reached from the Home tiles (each has a back button to Home). The old
     tabs still work underneath. */
  var currentShelf = 'Fridge';
  function showTab(name) {
    document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.toggle('active', x.dataset.tab === name); });
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
    var sec = $('tab-' + name);
    if (sec) sec.classList.add('active');
    showingShelf = (name === 'shelf');
    if (name === 'home') renderHome();
    if (name === 'scan') showScanMode('hub');
    if (name === 'pantry') renderPantry();
    if (name === 'recipes') renderRecipes();
    if (name === 'db') renderDb();
    if (name === 'shopping') renderShopping();
    if (name === 'cart') renderCart();
    if (name === 'shelf') renderShelf(currentShelf);
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); });
  });
  /* ---------- Scan hub (v1.3.5) ----------
     Scan is now a hub, like the pantry shelves: one Scan tile on Home,
     and inside it three sub-tiles — Barcode (the live scanner),
     Receipt (receipt OCR + wizard) and Scan a date (printed best-by
     date reader). Each mode has a "Back to Scan" button. The receipt
     tile is gone from Home; nothing else about the wizard changes. */
  var currentScanMode = 'hub';
  function showScanMode(mode) {
    currentScanMode = mode || 'hub';
    var hub = $('scanHub');
    if (hub) hub.classList.toggle('hidden', currentScanMode !== 'hub');
    ['barcode', 'receipt', 'date', 'receive'].forEach(function (m) {
      var el = $('scanMode-' + m);
      if (el) el.classList.toggle('hidden', currentScanMode !== m);
    });
    // Leaving Receive turns receive mode off, so a later barcode scan
    // is a product scan again, not a transfer code.
    if (currentScanMode !== 'receive') receiveActive = false;
    if (currentScanMode !== 'barcode' && currentScanMode !== 'receive' && scanning) stopCam();
    // Browser adaptation: the native app opens a full-screen scanner for
    // Receive, but the web version reuses the one ZXing video preview.
    // Move that preview into whichever mode is visible so QR receiving
    // is not a blind camera.
    try {
      var camBox = $('camBox');
      var camSlot = $(currentScanMode === 'receive' ? 'receiveCamSlot' : 'barcodeCamSlot');
      if (camBox && camSlot && camBox.parentNode !== camSlot) camSlot.appendChild(camBox);
      var overlay = $('camOverlay');
      if (overlay) overlay.textContent = currentScanMode === 'receive'
        ? 'Point the camera at a Pantry QR code'
        : 'Point the camera at a barcode — click or tap the preview to try a still photo';
    } catch (e) {}
  }
  document.querySelectorAll('[data-scanmode]').forEach(function (b) {
    b.addEventListener('click', function () { showScanMode(b.dataset.scanmode); });
  });
  document.querySelectorAll('[data-scanmode-back]').forEach(function (b) {
    b.addEventListener('click', function () { showScanMode('hub'); });
  });
  document.querySelectorAll('.tile[data-go]').forEach(function (t) {
    t.addEventListener('click', function () {
      var go = t.dataset.go;
      if (go === 'shelf') { currentShelf = t.dataset.loc || 'Fridge'; showTab('shelf'); }
      else showTab(go);
    });
  });
  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.back); });
  });
  $('reorderDoneBtn').addEventListener('click', exitReorderMode);
  $('locAddBtn').addEventListener('click', function () {
    var r = addLocation($('locName').value, $('locIcon').value);
    var st = $('locStatus');
    if (st) st.textContent = r.msg || '';
    if (r.ok) $('locName').value = '';
  });
  $('locName').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('locAddBtn').click(); });
  $('shelfBackBtn').addEventListener('click', function () { showTab('home'); });
  /* ---------- Home tiles: dynamic, long-press to rearrange (v1.3.2) ----------
     Tiles are rendered from the saved tile order. Long-press (550 ms)
     enters rearrange mode: tiles wiggle, tap one to pick it up, tap
     another to drop it in that spot, Done to exit. Tap-to-move is used
     instead of a touch drag — a drag is unreliable in a WebView, a tap
     always lands where the user meant it. Order is saved on the device. */
  var reorderMode = false, pickedTileId = null, longPressFired = false;
  function enterReorderMode() {
    reorderMode = true; pickedTileId = null;
    try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) {}
    var bar = $('reorderBar'); if (bar) bar.classList.remove('hidden');
    renderHomeTiles();
  }
  function exitReorderMode() {
    reorderMode = false; pickedTileId = null;
    var bar = $('reorderBar'); if (bar) bar.classList.add('hidden');
    renderHomeTiles();
  }
  /* ---------- custom tile art (v1.3.5, simplistic) ----------
     Simple flat line icons, one per category — no emoji as the main
     art, no stock photos. Single-colour (currentColor), thick simple
     shapes, drawn as inline SVG so they recolour with the theme. */
  var TILE_SVG = {
    scan: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><rect x="6" y="8" width="36" height="32" rx="4"/><line x1="14" y1="16" x2="14" y2="32"/><line x1="19" y1="16" x2="19" y2="32"/><line x1="23" y1="16" x2="23" y2="28"/><line x1="27" y1="16" x2="27" y2="32"/><line x1="32" y1="16" x2="32" y2="28"/><line x1="36" y1="16" x2="36" y2="32"/></svg>',
    fridge: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="5" width="24" height="38" rx="3"/><line x1="12" y1="19" x2="36" y2="19"/><line x1="30" y1="12" x2="30" y2="16"/><line x1="30" y1="25" x2="30" y2="29"/></svg>',
    freezer: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="16" width="34" height="24" rx="3"/><line x1="7" y1="23" x2="41" y2="23"/><line x1="24" y1="6" x2="24" y2="13"/><path d="M18 9l12 4M30 9l-12 4"/></svg>',
    pantry: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="16" x2="40" y2="16"/><line x1="8" y1="32" x2="40" y2="32"/><rect x="13" y="6" width="8" height="10" rx="1"/><rect x="28" y="6" width="8" height="10" rx="1"/><rect x="13" y="22" width="8" height="10" rx="1"/><rect x="28" y="22" width="8" height="10" rx="1"/></svg>',
    recipes: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 20h28v12a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V20z"/><line x1="6" y1="20" x2="42" y2="20"/><line x1="18" y1="12" x2="18" y2="16"/><line x1="24" y1="10" x2="24" y2="15"/><line x1="30" y1="12" x2="30" y2="16"/></svg>',
    shopping: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10h4l4 20h22l4-14H14"/><circle cx="18" cy="38" r="3"/><circle cx="34" cy="38" r="3"/></svg>',
    receipt: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5h24v38l-4-3-4 3-4-3-4 3-4-3-4 3V5z"/><line x1="18" y1="14" x2="30" y2="14"/><line x1="18" y1="21" x2="30" y2="21"/><line x1="18" y1="28" x2="26" y2="28"/></svg>',
    date: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="10" width="32" height="30" rx="3"/><line x1="8" y1="18" x2="40" y2="18"/><line x1="16" y1="5" x2="16" y2="12"/><line x1="32" y1="5" x2="32" y2="12"/><line x1="16" y1="26" x2="22" y2="26"/><line x1="16" y1="32" x2="28" y2="32"/></svg>',
    box: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 14l16-7 16 7v20l-16 7-16-7V14z"/><path d="M8 14l16 7 16-7M24 21v20"/></svg>'
  };
  function tileArtFor(id, locName) {
    if (id === 'scan') return TILE_SVG.scan;
    if (id === 'recipes') return TILE_SVG.recipes;
    if (id === 'shopping') return TILE_SVG.shopping;
    if (id === 'cart') return TILE_SVG.shopping;
    if (id === 'receipt') return TILE_SVG.receipt;
    if (id && id.indexOf('shelf:') === 0) {
      var nm = locName || id.slice(6);
      if (/fridge/i.test(nm)) return TILE_SVG.fridge;
      if (/freez|deep/i.test(nm)) return TILE_SVG.freezer;
      var l = locByName(nm);
      var ic = l ? l.icon : '';
      if (ic === '\u2744\uFE0F' || ic === '\uD83E\uDDCA') return TILE_SVG.fridge;
      if (ic === '\uD83D\uDCE6') return TILE_SVG.box;
      return TILE_SVG.pantry;
    }
    return TILE_SVG.box;
  }
  function tileCounts(loc) {
    var n = pantry.filter(function (p) { return p.loc === loc; }).length;
    var soon = pantry.filter(function (p) {
      if (p.loc !== loc || p.noExp || !p.exp) return false;
      var d = daysUntil(p.exp); return d != null && d >= 0 && d <= 3;
    }).length;
    return n + ' item' + (n === 1 ? '' : 's') + (soon ? ', ' + soon + ' expiring soon' : '');
  }
  function renderHomeTiles() {
    sanitizeTileOrder();
    var box = $('homeTiles');
    if (!box) return;
    box.innerHTML = '';
    tileOrder.forEach(function (id) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile';
      b.dataset.tileId = id;
      var ico = '', name = '', sub = '', go = '', loc = '';
      if (id === 'scan') { b.classList.add('primary'); name = 'Scan'; sub = 'Barcode, receipt & dates'; go = 'scan'; }
      else if (id === 'cart') { name = 'Shop & Pay'; sub = cart.length ? cart.length + ' item' + (cart.length === 1 ? '' : 's') + ' in cart — mock pay' : 'Mock shop & pay — $0 charged'; go = 'cart'; }
      else if (id.indexOf('shelf:') === 0) { loc = id.slice(6); name = loc; sub = tileCounts(loc); go = 'shelf'; }
      else if (id === 'recipes') { name = 'Recipes'; sub = "From what's on hand"; go = 'recipes'; }
      else if (id === 'shopping') { name = 'Shopping list'; sub = shopping.length + ' item' + (shopping.length === 1 ? '' : 's') + ' to buy'; go = 'shopping'; }
      else return; // 'receipt' tiles from older versions are filtered out by sanitizeTileOrder
      b.innerHTML = '<span class="tile-art">' + tileArtFor(id, loc) + '</span><span class="tile-name">' + esc(name) + '</span><span class="tile-sub">' + esc(sub) + '</span>';
      if (reorderMode) b.classList.add('reordering');
      if (pickedTileId === id) b.classList.add('picked');
      // Long-press to rearrange (pointer events work for touch + mouse).
      var lpTimer = null;
      b.addEventListener('pointerdown', function () {
        longPressFired = false;
        clearTimeout(lpTimer);
        lpTimer = setTimeout(function () { longPressFired = true; enterReorderMode(); }, 550);
      });
      ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach(function (ev) {
        b.addEventListener(ev, function () { clearTimeout(lpTimer); });
      });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        if (longPressFired) { longPressFired = false; return; } // the long-press itself, not a tap
        if (reorderMode) {
          if (!pickedTileId) { pickedTileId = id; renderHomeTiles(); return; }
          if (pickedTileId === id) { pickedTileId = null; renderHomeTiles(); return; }
          var targetIdx = tileOrder.indexOf(id);
          var fromIdx = tileOrder.indexOf(pickedTileId);
          var finalIdx = targetIdx > fromIdx ? targetIdx - 1 : targetIdx;
          var picked = pickedTileId;
          pickedTileId = null;
          moveTile(picked, finalIdx);
          renderHomeTiles();
          return;
        }
        if (go === 'shelf') { currentShelf = loc; showTab('shelf'); }
        else showTab(go);
      });
      box.appendChild(b);
    });
  }
  function renderLocManage() {
    var list = $('locManageList');
    if (!list) return;
    if (!customLocations.length) { list.innerHTML = '<p class="muted small">No custom places yet — the built-ins are Fridge, Freezer and Pantry.</p>'; return; }
    list.innerHTML = customLocations.map(function (l) {
      var n = pantry.filter(function (p) { return p.loc === l.name; }).length;
      return '<div class="item"><h3>' + esc(l.icon) + ' ' + esc(l.name) + '</h3>' +
        '<span class="chip chip-gray">' + n + ' item' + (n === 1 ? '' : 's') + '</span>' +
        '<span class="chip chip-gray">' + esc(locKind(l.name)) + '-like expiry</span>' +
        '<div class="actions">' +
        '<button data-loc-rename="' + esc(l.name) + '">Rename</button>' +
        '<button data-loc-del="' + esc(l.name) + '">Delete</button>' +
        '</div></div>';
    }).join('');
    list.querySelectorAll('[data-loc-rename]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var oldName = btn.dataset.locRename;
        var next = prompt('Rename ' + oldName + ' to:', oldName);
        if (next == null) return;
        var r = renameLocation(oldName, next);
        var st = $('locStatus');
        if (st) st.textContent = r.ok ? oldName + ' is now ' + next.trim() + '.' : (r.msg || 'Could not rename it.');
      });
    });
    list.querySelectorAll('[data-loc-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var r = deleteLocation(btn.dataset.locDel);
        var st = $('locStatus');
        if (st) st.textContent = r.msg || '';
      });
    });
  }
  function renderHome() {
    renderThemePicker();
    renderHomeTiles();
    renderLocManage();
    refreshLocationSelects();
    var soonAll = pantry.filter(function (p) { if (p.noExp || !p.exp) return false; var d = daysUntil(p.exp); return d != null && d >= 0 && d <= 3; }).length;
    var hs = $('homeSoon');
    if (hs) hs.textContent = soonAll ? '\u23F0 ' + soonAll + ' thing(s) need using in the next 3 days — check the Fridge tile.' : '';
  }

  /* ---------- camera / barcode (v1.3.3: cans) ----------
     The live scanner is built with TRY_HARDER and an explicit format
     list — the defaults do not reliably include EAN-8, and StarKist
     tuna is an 8-digit EAN-8 code (08067308). Live mode also asks for
     the highest camera resolution the phone offers, so small barcodes
     on cans resolve instead of smearing. */
  var reader = null, scanning = false, lastCode = '', lastAt = 0, torchOn = false, streamTrack = null;
  function status(msg, cls) {
    var el = $('camStatus'); if (el) { el.textContent = msg; el.className = 'status' + (cls ? ' ' + cls : ''); }
    try { if (typeof receiveActive !== 'undefined' && receiveActive) receiveStatus(msg); } catch (e) {}
  }
  function makeScanHints() {
    try {
      var h = new Map();
      h.set(ZXing.DecodeHintType.TRY_HARDER, true);
      h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
        ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.EAN_13,
        ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E,
        ZXing.BarcodeFormat.CODE_128, ZXing.BarcodeFormat.CODE_39,
        ZXing.BarcodeFormat.ITF, ZXing.BarcodeFormat.QR_CODE
      ]);
      return h;
    } catch (e) { return null; }
  }
  function newScanReader() {
    try { return new ZXing.BrowserMultiFormatReader(makeScanHints(), 500); }
    catch (e) { return new ZXing.BrowserMultiFormatReader(); }
  }

  /* ---------- Native scanner: Google ML Kit (v1.4.0, WIC-style) ----------
     The WIC Food Finder has exactly two options — Scan UPC or Enter
     UPC — and the scan just reads the numbers and checks them
     instantly. The primary scanner is now the NATIVE one: Google ML
     Kit Barcode Scanning via @capacitor-mlkit/barcode-scanning
     (7.5.0, Capacitor 7, on-device and offline once its module is
     installed). Tap "Start camera" and the camera opens full-screen
     with a viewfinder; ML Kit reads the code and the app goes
     straight to the add form. No modes, no second button.
     WHY ML Kit instead of ZXing in the WebView: proven in a Node
     harness (see README) — the bundled ZXing 0.21.3 decodes a perfect
     synthetic EAN-13 and UPC-A instantly, but it decodes NEITHER a
     perfect synthetic UPC-E (08067308, or the classic 04210005) NOR
     the user's sharp tuna photo. ML Kit is built for exactly this: curved
     cans, glare, sideways codes, UPC-E. It needs Google Play Services
     and the Google Barcode Scanner module on the phone — the first
     run installs it (a few seconds, once). If the phone has no Play
     Services, or the module won't install, the app falls back to the
     ZXing live scanner below, so the Scan button always does
     something. ML Kit cannot run in the Node harness (native Android
     only), so its live behaviour on the user's phone is UNTESTED here.
     The plugin registers as window.Capacitor.Plugins.BarcodeScanner
     (native name "BarcodeScanner"); on the web it is a stub that
     throws, so every call is guarded by mlKitAvailable(). */
  var MlKit = null;
  try { MlKit = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BarcodeScanner) || null; } catch (e) {}
  var mlKitActive = false;
  function mlKitAvailable() {
    try { return !!(MlKit && MlKit.scan && window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android'); } catch (e) { return false; }
  }
  // BarcodeFormat enum values (uppercase strings) from the plugin.
  var MLKIT_FORMATS = ['EAN_8', 'EAN_13', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'ITF', 'QR_CODE'];
  function startMlKitScan() {
    mlKitActive = true;
    status('Opening the fast scanner…', 'ok');
    function failToZxing(msg) {
      mlKitActive = false;
      status(msg + ' Using the built-in camera instead.', 'err');
      startZxingCam();
    }
    var chain;
    try {
      chain = MlKit.isSupported().then(function (r) {
        if (!r || !r.supported) throw new Error('not-supported');
        return MlKit.isGoogleBarcodeScannerModuleAvailable();
      }).then(function (r) {
        if (r && r.available) return null;
        status('Getting the fast scanner ready — first time only, a few seconds…', 'ok');
        return MlKit.installGoogleBarcodeScannerModule();
      }).then(function () {
        return MlKit.scan({ formats: MLKIT_FORMATS, autoZoom: true });
      }).then(function (res) {
        mlKitActive = false;
        var bars = (res && res.barcodes) || [];
        if (bars.length && bars[0].rawValue) {
          status('Read it: ' + bars[0].rawValue, 'ok');
          handleBarcode(bars[0].rawValue);
        } else {
          status('Scanner closed — tap Start camera to try again, or type the number below.', 'ok');
        }
      });
    } catch (e) { failToZxing('The fast scanner could not start.'); return; }
    chain.catch(function (e) {
      mlKitActive = false;
      var msg = (e && e.message) || '';
      // The user backing out of the native scanner is not an error and
      // not a reason to start the other camera — just leave it closed.
      if (/cancel/i.test(msg)) { status('Scanner closed — tap Start camera to try again, or type the number below.', 'ok'); return; }
      failToZxing('The fast scanner hit a problem (' + (msg || 'unknown') + ').');
    });
  }
  // One Scan button, WIC-style: native ML Kit if the phone has it,
  // otherwise the ZXing live camera below. The button, the deep link
  // (pantry://scan) and the home-screen widget all call this.
  function startCam() {
    if (mlKitAvailable()) startMlKitScan();
    else startZxingCam();
  }

  /* ---------- Pull the numbers: OCR the printed digits (v1.4.0) ----------
     "Really it just needs to try and pull the numbers." If the bars
     won't decode — the tuna can's UPC-E is exactly this case — the
     app reads the PRINTED numbers under the barcode from a still
     frame, using the bundled Tesseract (digits-only, several
     page-segmentation modes). The numbers sit at the bottom of the
     label, under the bars, so only the bottom strip of the frame is
     OCR'd — the lot code (L006730.8, printed ABOVE the bars) is
     excluded, so it can never be mistaken for the barcode.
     Proven on the user's sharp tuna photo : Tesseract reads
     "0806730" (7 digits) or "806730" (6 digits) in almost every pass
     — the trailing 8 sits apart from the rest and is never read. So
     the extractor COMPLETES short runs with checksum maths, it does
     not guess: a 7-digit run is finished as a UPC-E by computing its
     check digit from the UPC-A expansion (0806730 -> 08067308); a
     6-digit run gets the leading 0 first (806730 -> 08067308); an
     8-digit run is kept only if it passes the UPC-E or EAN-8
     checksum. Candidates are ranked by how many OCR passes produced
     them, so the number Tesseract agrees on most wins. The best
     candidate is shown as "Is this it? 08067308 — Yes / No": one tap
     to accept, never a silent add, and No cycles to the next
     candidate. */
  // Pure: OCR text(s) -> ranked barcode candidates. Testable in Node.
  function extractBarcodeNumbers(texts) {
    var list = typeof texts === 'string' ? [texts] : (texts || []);
    var counts = {};
    function add(code) {
      code = normCode(code);
      if (!code) return;
      counts[code] = (counts[code] || 0) + 1;
    }
    function completeUpcE7(body7) {
      // 7 digits = number system + 6 compressed digits, check digit
      // missing. Expand with a dummy check digit, compute the real
      // one from the UPC-A checksum, append it.
      var upca = expandUpcE(body7 + '0');
      if (!upca) return null;
      return body7 + String(upcCheckDigit(upca.slice(0, 11)));
    }
    function ean13Ok(code) {
      var s = 0;
      for (var i = 0; i < 12; i++) s += parseInt(code.charAt(i), 10) * (i % 2 === 0 ? 1 : 3);
      return (10 - (s % 10)) % 10 === parseInt(code.charAt(12), 10);
    }
    list.forEach(function (text) {
      var runs = String(text || '').match(/\d+/g) || [];
      runs.forEach(function (run) {
        if (run.length >= 8 && run.length <= 14) {
          if (run.length === 8) {
            if (isValidUpcE(run) || ean8CheckDigit(run.slice(0, 7)) === parseInt(run.charAt(7), 10)) add(run);
          } else if (run.length === 12) {
            if (upcCheckDigit(run.slice(0, 11)) === parseInt(run.charAt(11), 10)) add(run);
          } else if (run.length === 13) {
            if (ean13Ok(run)) add(run);
          } else add(run);
        } else if (run.length === 7) {
          var full = completeUpcE7(run);
          if (full) add(full);
        } else if (run.length === 6) {
          var full6 = completeUpcE7('0' + run);
          if (full6) add(full6);
        }
      });
    });
    return Object.keys(counts).sort(function (a, b) {
      if (counts[b] !== counts[a]) return counts[b] - counts[a];
      var pa = (a.length === 8 || a.length === 12 || a.length === 13) ? 0 : 1;
      var pb = (b.length === 8 || b.length === 12 || b.length === 13) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return b.length - a.length;
    });
  }
  var ocrNumRunning = false;
  function ocrBarcodeNumbers(frame, done) {
    if (ocrNumRunning) { if (done) done([]); return; }
    ocrNumRunning = true;
    if (typeof ocrRunning !== 'undefined') ocrRunning = true; // don't let date OCR clobber the shared worker
    var settled = false;
    function finish(cands) {
      if (settled) return;
      settled = true;
      ocrNumRunning = false;
      if (typeof ocrRunning !== 'undefined') ocrRunning = false;
      // The worker is shared with the date reader — put its settings
      // back to normal, or the next date scan would be digits-only.
      try { if (ocrWorker && ocrWorker.setParameters) ocrWorker.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' }); } catch (e) {}
      if (done) done(cands || []);
    }
    try {
      if (!frame || !frame.toBlob) { finish([]); return; }
      frame.toBlob(function (b) {
        if (!b) { finish([]); return; }
        cropImageBlob(b, { x0: 0, y0: 0.62, x1: 1, y1: 1 }).then(function (strip) {
          if (!strip || !strip.blob) { finish([]); return; }
          getOcrWorker().then(function (wk) {
            var texts = [];
            var psms = ['7', '6', '13', '11'];
            var i = 0;
            function next() {
              if (i >= psms.length) { finish(extractBarcodeNumbers(texts)); return; }
              var psm = psms[i++];
              try { if (wk.setParameters) wk.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: psm }); } catch (e) {}
              wk.recognize(strip.blob).then(function (res) {
                texts.push((res && res.data && res.data.text) || '');
                next();
              }).catch(function () { next(); });
            }
            next();
          }).catch(function () { finish([]); });
        }).catch(function () { finish([]); });
      }, 'image/jpeg', 0.92);
    } catch (e) { finish([]); }
  }
  // "Is this it? 08067308 — Yes / No". Yes looks the number up, No
  // shows the next candidate (if any), then goes back to scanning.
  var ocrNumCandidates = [], ocrNumIndex = 0;
  function showOcrNumConfirm(candidates) {
    ocrNumCandidates = candidates || [];
    ocrNumIndex = 0;
    if (!ocrNumCandidates.length) return false;
    var box = $('ocrNumBox'), code = $('ocrNumCode');
    if (!box || !code) return false;
    code.textContent = ocrNumCandidates[0];
    box.classList.remove('hidden');
    status('The bars would not read, but the printed numbers did — is this it?', 'ok');
    return true;
  }
  function hideOcrNumConfirm() {
    var box = $('ocrNumBox');
    if (box) box.classList.add('hidden');
    ocrNumCandidates = [];
    ocrNumIndex = 0;
  }

  $('startCam').addEventListener('click', startCam);
  $('stopCam').addEventListener('click', stopCam);
  $('torchBtn').addEventListener('click', function () {
    if (!streamTrack) { status('Start the camera first, then the torch can turn on.', 'err'); return; }
    torchOn = !torchOn;
    try {
      streamTrack.applyConstraints({ advanced: [{ torch: torchOn }] });
      $('torchBtn').textContent = torchOn ? '🔦 Torch on' : '🔦 Torch';
    } catch (e) { status('This browser or camera does not allow torch control here.', 'err'); }
  });

  // Fallback camera: ZXing in the WebView (v1.3.4 behaviour, kept
  // for phones where the native ML Kit scanner is not available).
  function startZxingCam() {
    if (!window.ZXing) { status('Barcode library did not load. Reload the page and try again, or type the barcode below.', 'err'); return; }
    status('Asking for the camera…');
    try { reader = newScanReader(); } catch (e) { status('Could not start the scanner: ' + e.message, 'err'); return; }
    scanning = true;
    var cb = function (result, err) {
      if (result) {
        var code = result.getText();
        var now = Date.now();
        lastLiveHitAt = now;
        if (code === lastCode && now - lastAt < 3000) return; // same barcode, don't spam
        lastCode = code; lastAt = now;
        try { var v = $('video'); if (v.srcObject) { var tr = v.srcObject.getVideoTracks()[0]; if (tr) streamTrack = tr; } } catch (e) {}
        handleBarcode(code);
      } else if (err && !((window.ZXing && ((ZXing.NotFoundException && err instanceof ZXing.NotFoundException) || (ZXing.ChecksumException && err instanceof ZXing.ChecksumException) || (ZXing.FormatException && err instanceof ZXing.FormatException))) || /No MultiFormat Readers|not found|checksum|format/i.test(String(err.message || err.name || '')))) {
        // No-code/checksum/format errors just mean this frame did not
        // contain a readable barcode — normal while scanning.
        if (err.name === 'NotAllowedError') status('Camera permission was denied. Allow camera access for this site in your browser settings, then try again — or type the barcode / choose a photo.', 'err');
        else if (err.name === 'NotFoundError') status('No camera was found on this device.', 'err');
        else if (err.name === 'NotReadableError') status('The camera is in use by another app or tab. Close it and try again.', 'err');
        else status('Camera problem: ' + err.name + ' — ' + (err.message || ''), 'err');
      }
    };
    var done = function () {
      try { var v = $('video'); if (v.srcObject) { var tr = v.srcObject.getVideoTracks()[0]; if (tr) streamTrack = tr; } } catch (e) {}
      scanStartedAt = Date.now(); lastLiveHitAt = Date.now();
      try { if (stillTimer) clearInterval(stillTimer); } catch (e) {}
      // One scanner: if live video finds nothing for a few seconds, it
      // tries a still frame on its own (see autoStillCheck). Checked
      // once a second; the check itself decides whether a round is due.
      stillTimer = setInterval(autoStillCheck, 1000);
      status((typeof receiveActive !== 'undefined' && receiveActive) ? 'Camera is on — point it at a Pantry QR code.' : 'Camera is on — point it at a barcode. It will beep in by itself when it reads one.', 'ok');
    };
    var fail = function (e) {
      scanning = false;
      try { if (stillTimer) clearInterval(stillTimer); stillTimer = null; } catch (e2) {}
      if (e && e.name === 'NotAllowedError') status('Camera permission was denied. Allow camera access for this site in your browser settings, then try again — or type the barcode / choose a photo.', 'err');
      else if (e && e.name === 'NotFoundError') status('No camera was found on this device.', 'err');
      else if (e && e.name === 'NotReadableError') status('The camera is in use by another app or tab. Close it and try again.', 'err');
      else status('Camera problem: ' + (e && e.name ? e.name + ' — ' : '') + (e && e.message ? e.message : 'unknown error'), 'err');
    };
    // Highest resolution first, so small can barcodes resolve; if the
    // phone refuses those constraints, fall back to the plain call.
    try {
      reader.decodeFromConstraints({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }, $('video'), cb)
        .then(done)
        .catch(function () {
          try { reader.decodeFromVideoDevice(null, $('video'), cb).then(done).catch(fail); }
          catch (e2) { fail(e2); }
        });
    } catch (e) {
      try { reader.decodeFromVideoDevice(null, $('video'), cb).then(done).catch(fail); }
      catch (e2) { fail(e2); }
    }
  }
  function stopCam() {
    scanning = false;
    try { if (stillTimer) clearInterval(stillTimer); } catch (e) {}
    stillTimer = null;
    // Stop any still-frame round in flight too: its next attempt check
    // sees the cancelled flag and ends it, so nothing is left hanging.
    photoScanCancelled = true; stillBusy = false; photoScanning = false;
    showPhotoCancel(false);
    try { if (reader) reader.reset(); } catch (e) {}
    var v = $('video'); if (v.srcObject) { v.srcObject.getTracks().forEach(function (t) { t.stop(); }); v.srcObject = null; }
    streamTrack = null; torchOn = false; $('torchBtn').textContent = '🔦 Torch';
    status('Camera is off.');
  }

  // Tap the preview to try a still frame right away — that is a tap on
  // the thing the user is already looking at, not a second scanner button.
  // (Attached to camBox: a tap on the video bubbles up to it.)
  $('camBox').addEventListener('click', function () { try { if (typeof receiveActive !== 'undefined' && receiveActive) return; } catch (e) {} if (scanning) runStillRound('tap'); });

  /* ---------- still-frame fallback, inside the ONE scanner (v1.3.4) ----------
     One scanner, one button: Start camera. The live video decoder only
     tries upright barcodes, and a can's barcode is printed sideways
     (StarKist's is only 8 digits, 08067308), so live video often never
     reads a can. Instead of a second "photo scan" mode, the scanner
     tries harder on its own: while live scanning, if nothing is found
     for a few seconds it automatically snaps a still frame from the
     video and tries it at 0/90/180/270 degrees, plain and
     contrast-enhanced, downscaled first — then goes back to live
     scanning. Tapping the camera preview does the same thing right
     away. No separate button, no file picker, no second flow.
     Freeze fix (v1.3.4): v1.3.3 passed a <canvas> to ZXing's
     decodeFromImageElement(), which only accepts an <img> — it threw
     synchronously, the chain had no .catch, and the scanning flag
     stayed true forever. Still frames are now decoded directly from
     the canvas (luminance source -> binarizer -> bitmap -> decodeBitmap),
     every path has a .catch, a per-attempt timeout and a round watchdog,
     and the scanning flags are always reset by the round's finish(). */
  var photoScanning = false; // a still-frame round is running (live scan keeps going)
  var photoScanCancelled = false;
  var stillBusy = false, lastLiveHitAt = 0, scanStartedAt = 0, lastStillAt = 0, stillTimer = null;
  var STILL_AUTO_AFTER_MS = 5000, STILL_ATTEMPT_MS = 4000, STILL_ROUND_MS = 20000;
  function showPhotoCancel(show) { var b = $('photoCancelBtn'); if (b) b.classList.toggle('hidden', !show); }
  function cancelPhotoScan() {
    if (!photoScanning) return;
    // The round's next attempt check sees the flag, ends the round and
    // reports "cancelled" — the flag is the only thing cancel needs.
    photoScanCancelled = true;
  }
  $('photoCancelBtn').addEventListener('click', cancelPhotoScan);
  // A still frame straight from the video — a canvas, not a Blob and not
  // a file upload, so there is no createObjectURL step to throw and no
  // {blob} object to unwrap (that mismatch was the second v1.3.3 freeze).
  function snapStillFrame() {
    try {
      var v = $('video');
      if (!v || !v.srcObject || !v.videoWidth) return null;
      var c = document.createElement('canvas');
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      return c;
    } catch (e) { return null; }
  }
  // Once-a-second check while live scanning: nothing found for a while,
  // and no round running or recently run, and the scan form is not open
  // (don't churn the status line while the user is typing in the form).
  function autoStillCheck() {
    if (!scanning || stillBusy || ocrNumRunning) return;
    try { if (typeof receiveActive !== 'undefined' && receiveActive) return; } catch (e) {}
    var now = Date.now();
    if (now - lastLiveHitAt < STILL_AUTO_AFTER_MS) return;
    if (now - lastStillAt < STILL_AUTO_AFTER_MS) return;
    try { if (!$('scanForm').classList.contains('hidden')) return; } catch (e) {}
    runStillRound('auto');
  }
  function runStillRound(reason) {
    if (stillBusy || !scanning) return false;
    var frame;
    try { frame = snapStillFrame(); } catch (e) { frame = null; }
    if (!frame) return false;
    stillBusy = true;
    photoScanning = true;
    photoScanCancelled = false;
    showPhotoCancel(true);
    lastStillAt = Date.now();
    status(reason === 'tap' ? 'Trying a still frame — upright and sideways…' : 'No barcode yet — trying a still frame, upright and sideways…', 'ok');
    var finished = false;
    function finish(code) {
      if (finished) return;
      finished = true;
      stillBusy = false;
      photoScanning = false;
      showPhotoCancel(false);
      lastLiveHitAt = Date.now(); // don't auto-fire again immediately
      if (photoScanCancelled) {
        if (scanning) status('Still frame cancelled — still scanning live.', 'ok');
      } else if (code) {
        status('Still frame read it: ' + code, 'ok');
        handleBarcode(code);
      } else if (scanning) {
        // Bars failed on the still frame — pull the printed numbers
        // under the barcode (v1.4.0). If OCR finds a number, it is
        // offered as "Is this it?" — never added silently.
        status('Still frame didn\'t read the bars — reading the printed numbers under the barcode…', 'ok');
        try {
          ocrBarcodeNumbers(frame, function (cands) {
            if (!scanning) return;
            if (cands && cands.length) showOcrNumConfirm(cands);
            else status('Still frame didn\'t read it — still scanning live. Tap the preview to try a still frame again, or type the number below.', 'ok');
          });
        } catch (e) {
          status('Still frame didn\'t read it — still scanning live. Tap the preview to try a still frame again, or type the number below.', 'ok');
        }
      }
    }
    // Watchdog: a round must finish even if an attempt stalls somehow.
    var watchdog = setTimeout(function () { photoScanCancelled = true; finish(null); }, STILL_ROUND_MS);
    try {
      decodePhotoImage(frame, function (code) { try { clearTimeout(watchdog); } catch (e) {} finish(code); });
    } catch (e) {
      try { clearTimeout(watchdog); } catch (e2) {}
      finish(null);
    }
    return true;
  }
  // Let the UI breathe between decode attempts so the app never looks frozen.
  function yieldUI() {
    return new Promise(function (res) {
      try { requestAnimationFrame(function () { res(); }); } catch (e) { setTimeout(res, 0); }
    });
  }
  function photoCanvas(img, deg, enhanced) {
    var w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    // v1.3.4: downscale FIRST. A phone photo can be 4000x3000; decoding
    // at full resolution is slow, and the contrast pass walks every
    // pixel of every rotation. 1600px on the long side still resolves
    // a barcode and keeps all 8 attempts fast.
    var MAX = 1600;
    var scale = Math.min(1, MAX / Math.max(w0, h0));
    var w = Math.max(1, Math.round(w0 * scale)), h = Math.max(1, Math.round(h0 * scale));
    var swap = (deg === 90 || deg === 270);
    var c = document.createElement('canvas');
    c.width = swap ? h : w; c.height = swap ? w : h;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(deg * Math.PI / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    if (enhanced) {
      try {
        var id = ctx.getImageData(0, 0, c.width, c.height);
        var d = id.data, i, v, min = 255, max = 0;
        for (i = 0; i < d.length; i += 4) { v = (d[i] + d[i + 1] + d[i + 2]) / 3; if (v < min) min = v; if (v > max) max = v; }
        var range = (max - min) || 1;
        for (i = 0; i < d.length; i += 4) {
          v = Math.round(((d[i] + d[i + 1] + d[i + 2]) / 3 - min) * 255 / range);
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        ctx.putImageData(id, 0, 0);
      } catch (e) {}
    }
    return c;
  }
  function tryDecodeCanvas(canvas) {
    // v1.3.4 — this was the freeze. v1.3.3 called
    // r.decodeFromImageElement(canvas), but in the bundled ZXing
    // (www/js/zxing.min.js) BrowserCodeReader.prepareImageElement()
    // only accepts an <img>, a string id, or undefined — for a canvas
    // it returns undefined, and isImageLoaded(undefined) throws
    // synchronously. The throw had no .catch anywhere, so the promise
    // chain died, photoScanning stayed true, and the button was dead
    // until the app was restarted. Decode the canvas directly instead:
    // luminance source -> binarizer -> bitmap -> the same reader
    // live scan uses (TRY_HARDER + explicit formats, via newScanReader).
    // All four classes are exported by the bundled ZXing — verified
    // in zxing.min.js (HTMLCanvasElementLuminanceSource,
    // HybridBinarizer, BinaryBitmap, BrowserMultiFormatReader.decodeBitmap).
    return new Promise(function (resolve, reject) {
      var r = newScanReader();
      try {
        var src = new ZXing.HTMLCanvasElementLuminanceSource(canvas);
        var bmp = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(src));
        var res = r.decodeBitmap(bmp);
        try { r.reset(); } catch (e) {}
        resolve(res);
      } catch (e) {
        try { r.reset(); } catch (e2) {}
        reject(e);
      }
    });
  }
  // A promise that gives up after ms — a single stalled attempt can
  // never hang the round (the round watchdog is the second net).
  function withTimeout(p, ms) {
    return new Promise(function (res, rej) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; rej(new Error('decode attempt timed out')); } }, ms);
      p.then(function (v) { if (!done) { done = true; clearTimeout(t); res(v); } },
        function (e) { if (!done) { done = true; clearTimeout(t); rej(e); } });
    });
  }
  // Tries one still frame at 0/90/180/270, plain + contrast-enhanced.
  // img may be an <img> or a <canvas> (snapStillFrame gives a canvas).
  // Always calls onDone exactly once — with the code, or null — so the
  // caller can never be left hanging. Cancel is checked before every
  // attempt and yields to the UI between attempts so it never looks frozen.
  function decodePhotoImage(img, onDone) {
    var doneCalled = false;
    function done(code) { if (!doneCalled) { doneCalled = true; try { onDone(code || null); } catch (e) {} } }
    var attempts = [];
    [0, 90, 180, 270].forEach(function (deg) {
      [false, true].forEach(function (enhanced) { attempts.push([deg, enhanced]); });
    });
    var labels = { 0: 'upright', 90: 'sideways', 180: 'upside-down', 270: 'sideways' };
    var i = 0;
    function next() {
      if (photoScanCancelled) { done(null); return; }
      if (i >= attempts.length) { done(null); return; }
      var a = attempts[i++], deg = a[0], enhanced = a[1];
      status('Still frame — trying it ' + labels[deg] + (enhanced ? ' (boosted)…' : '…'), 'ok');
      yieldUI().then(function () {
        if (photoScanCancelled) { done(null); return; }
        var canvas;
        try { canvas = photoCanvas(img, deg, enhanced); }
        catch (e) { next(); return; }
        withTimeout(tryDecodeCanvas(canvas), STILL_ATTEMPT_MS).then(function (res) {
          if (photoScanCancelled) { done(null); return; }
          if (res && res.getText) done(res.getText());
          else next();
        }, function () { next(); });
      }).catch(function () { next(); });
    }
    try { next(); }
    catch (e) { done(null); }
  }

  // Browser file-photo path: decode a chosen barcode photo with the same
  // rotation/contrast attempts as a camera still frame. If the bars do
  // not decode, offer the printed-number OCR result for confirmation.
  var barcodePhotoBtn = $('barcodePhotoBtn'), barcodePhotoInput = $('barcodePhotoInput');
  if (barcodePhotoBtn && barcodePhotoInput) {
    barcodePhotoBtn.addEventListener('click', function () { barcodePhotoInput.click(); });
    barcodePhotoInput.addEventListener('change', function () {
      var f = barcodePhotoInput.files && barcodePhotoInput.files[0];
      barcodePhotoInput.value = '';
      if (!f) return;
      var url = URL.createObjectURL(f);
      var img = new Image();
      img.onload = function () {
        photoScanCancelled = false;
        status('Reading the barcode photo…', 'ok');
        decodePhotoImage(img, function (code) {
          if (code) {
            try { URL.revokeObjectURL(url); } catch (e) {}
            status('Photo read it: ' + code, 'ok');
            handleBarcode(code);
            return;
          }
          var frame = null;
          try { frame = photoCanvas(img, 0, false); } catch (e) {}
          try { URL.revokeObjectURL(url); } catch (e) {}
          if (!frame) { status('That photo could not be read. Try a sharper, closer photo or type the number below.', 'err'); return; }
          status('The bars did not read — reading the printed numbers under the barcode…', 'ok');
          ocrBarcodeNumbers(frame, function (cands) {
            if (cands && cands.length) showOcrNumConfirm(cands);
            else status('That photo could not be read. Try a sharper, closer photo or type the number below.', 'err');
          });
        });
      };
      img.onerror = function () {
        try { URL.revokeObjectURL(url); } catch (e) {}
        status('That image could not be opened. Choose another photo or type the barcode below.', 'err');
      };
      img.src = url;
    });
  }

  /* ---------- barcode lookup: multi-source, no-key, CORS-friendly ---------- */
  var OFF_FIELDS = 'fields=code,status,product_name,brands,quantity,categories_tags';
  var OFF_SOURCES = [
    { host: 'world.openfoodfacts.org', label: 'OpenFoodFacts' },
    { host: 'world.openbeautyfacts.org', label: 'Open Beauty Facts' },
    { host: 'world.openpetfoodfacts.org', label: 'Open Pet Food Facts' },
    { host: 'world.openproductsfacts.org', label: 'Open Products Facts' }
  ];
  // Digits only. Also handles EAN-13 vs UPC-A: a 13-digit code starting
  // with 0 is usually the same product as the 12-digit code without the
  // leading 0 (and vice versa) — US products are listed both ways, so we
  // try both forms against every source.
  function normCode(code) { return String(code || '').replace(/[^0-9]/g, ''); }
  // UPC check digit for an 11-digit UPC-A body (no check digit yet).
  function upcCheckDigit(body11) {
    var s = 0;
    for (var i = 0; i < 11; i++) s += parseInt(body11.charAt(i), 10) * (i % 2 === 0 ? 3 : 1);
    return (10 - (s % 10)) % 10;
  }
  // EAN-8 check digit for a 7-digit body. (The tuna can 08067308 fails
  // this — its correct EAN-8 check digit is 2, not 8 — so it is NOT an
  // EAN-8, it is a UPC-E. See expandUpcE.)
  function ean8CheckDigit(body7) {
    var s = 0;
    for (var i = 0; i < 7; i++) s += parseInt(body7.charAt(i), 10) * (i % 2 === 0 ? 3 : 1);
    return (10 - (s % 10)) % 10;
  }
  // UPC-E (8 digits) -> UPC-A (12 digits). GS1 expansion, from ZXing's
  // own convertUPCEtoUPCA: the 6 compressed digits d1..d6, last digit
  // d6 decides the shape. StarKist tuna 08067308 (d6 = 0) ->
  // 0 + 80 + 0 + 0000 + 673 + 8 = 080000006738, which OpenFoodFacts
  // lists as "Chunk light tuna in water". Returns null if not 8 digits.
  function expandUpcE(code) {
    code = normCode(code);
    if (!/^\d{8}$/.test(code)) return null;
    var ns = code.charAt(0), check = code.charAt(7), m = code.slice(1, 7).split('');
    var last = m[5], man, item;
    if (last === '0' || last === '1' || last === '2') { man = m[0] + m[1] + last + '00'; item = '00' + m[2] + m[3] + m[4]; }
    else if (last === '3') { man = m[0] + m[1] + m[2] + '00'; item = '000' + m[3] + m[4]; }
    else if (last === '4') { man = m[0] + m[1] + m[2] + m[3] + '0'; item = '0000' + m[4]; }
    else { man = m[0] + m[1] + m[2] + m[3] + m[4]; item = '0000' + last; }
    return ns + man + item + check;
  }
  // Is an 8-digit code a valid UPC-E? Expand it to UPC-A and check the
  // UPC-A checksum — a UPC-E's check digit IS its UPC-A check digit.
  function isValidUpcE(code) {
    code = normCode(code);
    if (!/^\d{8}$/.test(code)) return false;
    var upca = expandUpcE(code);
    if (!upca) return false;
    return upcCheckDigit(upca.slice(0, 11)) === parseInt(upca.charAt(11), 10);
  }
  function codeVariants(code) {
    code = normCode(code);
    var out = [];
    if (code) out.push(code);
    if (code.length === 13 && code.charAt(0) === '0') { var v12 = code.slice(1); if (out.indexOf(v12) < 0) out.push(v12); }
    if (code.length === 12) { var v13 = '0' + code; if (out.indexOf(v13) < 0) out.push(v13); }
    // 8-digit codes: if it is a UPC-E, the expanded UPC-A (and its
    // 13-digit zero-padded form) are the same product in the databases.
    // The tuna can 08067308 is only listed under its raw form and its
    // expansion 080000006738 — without this, the lookup misses.
    if (code.length === 8) {
      var upca = expandUpcE(code);
      if (upca && out.indexOf(upca) < 0) out.push(upca);
      if (upca) { var v13b = '0' + upca; if (out.indexOf(v13b) < 0) out.push(v13b); }
    }
    return out;
  }
  // fetch that never throws: null on timeout, HTTP error, bad JSON or CORS block.
  function fetchJson(url, ms) {
    return new Promise(function (resolve) {
      var ctl;
      try { ctl = new AbortController(); } catch (e) { resolve(null); return; }
      var t = setTimeout(function () { try { ctl.abort(); } catch (e) {} resolve(null); }, ms);
      fetch(url, { signal: ctl.signal }).then(function (r) {
        if (!r.ok) { clearTimeout(t); resolve(null); return null; }
        return r.json();
      }).then(function (j) { clearTimeout(t); resolve(j || null); })
        .catch(function () { clearTimeout(t); resolve(null); });
    });
  }
  // First non-null hit wins; null if every try misses or the timeout hits.
  function firstHit(promises, ms) {
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; resolve(null); } }, ms);
      promises.forEach(function (pr) {
        pr.then(function (hit) {
          if (hit && !settled) { settled = true; clearTimeout(timer); resolve(hit); }
        });
      });
      Promise.all(promises.map(function (pr) { return pr.catch(function () { return null; }); })).then(function () {
        if (!settled) { settled = true; clearTimeout(timer); resolve(null); }
      });
    });
  }
  function parseOffProduct(j) {
    if (!j || j.status !== 1 || !j.product) return null;
    var p = j.product;
    var brand = (p.brands || '').split(',')[0].trim(); // first brand only, not the whole list
    var pname = (p.product_name || '').trim();
    var name = [brand, pname].filter(Boolean).join(' ');
    if (brand && pname && brand.toLowerCase().indexOf(pname.toLowerCase()) !== -1) name = brand;
    if (pname && brand && pname.toLowerCase().indexOf(brand.toLowerCase()) !== -1) name = pname;
    if (!name) return null;
    var cats = '';
    if (p.categories_tags && p.categories_tags.length) {
      cats = p.categories_tags.map(function (c) { return String(c).replace(/^en:/, ''); }).join(' ');
    }
    return { name: name, size: (p.quantity || '').trim(), categories: cats };
  }
  function parseUpcItem(j) {
    if (!j || j.code !== 'OK' || !j.items || !j.items.length) return null;
    var it = j.items[0];
    var title = (it.title || '').trim();
    if (!title) return null;
    return { name: title, size: (it.size || it.weight || it.dimension || '').trim() };
  }

  var lookupToken = 0, lookupCode = '', lookupAt = 0;
  function lookupBarcode(code, cb) {
    var my = ++lookupToken;
    var variants = codeVariants(code);
    var deadline = setTimeout(function () {
      if (my === lookupToken) cb(null, 'Lookup timed out — type the name and size, it will be remembered for next time.');
    }, 8000);
    function done(hit, note) {
      if (my !== lookupToken) return;
      clearTimeout(deadline);
      cb(hit, note);
    }
    // Round 1: the four Open*Facts databases in parallel, raw code first,
    // then the UPC-A / EAN-13 variant. Each only lists its own product type,
    // so a hit from any of them is a real hit.
    function roundOff(i) {
      if (my !== lookupToken) return;
      if (i >= variants.length) { roundUpc(0); return; }
      status('Barcode ' + code + ' — checking food & product databases…', 'ok');
      var tries = OFF_SOURCES.map(function (s) {
        return fetchJson('https://' + s.host + '/api/v2/product/' + encodeURIComponent(variants[i]) + '.json?' + OFF_FIELDS, 5000)
          .then(function (j) { var h = parseOffProduct(j); return h ? { name: h.name, size: h.size, categories: h.categories, source: s.label } : null; });
      });
      firstHit(tries, 5200).then(function (hit) {
        if (my !== lookupToken) return;
        if (hit) done(hit, 'Found online (' + hit.source + '). Check the name and size, then add it.');
        else roundOff(i + 1);
      });
    }
    // Round 2 (last try): UPCitemdb free trial, 100 lookups/day, no key.
    // CORS on this endpoint only allows upcitemdb.com itself, so from the
    // app's WebView the fetch is usually rejected — that fails fast (the
    // fetchJson wrapper turns it into a miss) and we fall through to manual
    // entry. Included so it works if that ever changes, at no cost to the user.
    function roundUpc(i) {
      if (my !== lookupToken) return;
      if (i >= variants.length) { done(null, 'Barcode not in any database yet — type the name and size, it will be remembered for next time.'); return; }
      status('Barcode ' + code + ' — trying the big UPC database…', 'ok');
      fetchJson('https://api.upcitemdb.com/prod/trial/lookup?upc=' + encodeURIComponent(variants[i]), 3500)
        .then(function (j) {
          if (my !== lookupToken) return;
          var h = parseUpcItem(j);
          if (h) done({ name: h.name, size: h.size, categories: '', source: 'UPCitemdb' }, 'Found online (UPCitemdb). Check the name and size, then add it.');
          else roundUpc(i + 1);
        });
    }
    roundOff(0);
  }

  function handleBarcode(code) {
    // v1.4.1 QR transfer: in Receive mode a scanned code is a pantry
    // chunk ("P1|2/4|..."), not a product barcode — it must reach
    // handleTransferChunk BEFORE normCode strips it to digits.
    // A non-Pantry code scanned in Receive mode is just ignored with
    // a note, never looked up as a product.
    if (receiveActive) {
      if (typeof code === 'string' && code.indexOf('P1|') === 0) { handleTransferChunk(code); return; }
      receiveStatus('That is not a Pantry code — point the camera at one of the pantry QR codes.');
      return;
    }
    code = normCode(code);
    if (!code) return;
    // Don't restart a lookup for the same barcode while one is running
    // (the camera can read the same code again a few seconds later).
    if (code === lookupCode && Date.now() - lookupAt < 8000) return;
    lookupCode = code; lookupAt = Date.now();
    var variants = codeVariants(code);
    for (var i = 0; i < variants.length; i++) {
      var known = products[variants[i]];
      if (known) { openScanForm(code, known.name, known.size, known, 'Found in your product database.'); return; }
    }
    status('Barcode ' + code + ' — looking it up…', 'ok');
    lookupBarcode(code, function (hit, note) {
      if (hit) openScanForm(code, hit.name, hit.size, null, note, hit.categories || '');
      else openScanForm(code, '', '', null, note || 'Type the name and size, it will be remembered for next time.');
    });
  }

  $('lookupBarcodeBtn').addEventListener('click', function () {
    var code = $('manualBarcode').value.trim();
    if (!code) { status('Type a barcode number first.', 'err'); return; }
    handleBarcode(code);
  });
  // Enter in the "type the barcode number" field looks it up too.
  $('manualBarcode').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('lookupBarcodeBtn').click(); }
  });
  // "Is this it?" — Yes looks the printed number up, No tries the
  // next candidate the OCR found, then goes back to scanning.
  $('ocrNumYes').addEventListener('click', function () {
    var code = ocrNumCandidates[ocrNumIndex];
    hideOcrNumConfirm();
    if (code) handleBarcode(code);
  });
  $('ocrNumNo').addEventListener('click', function () {
    ocrNumIndex++;
    if (ocrNumIndex < ocrNumCandidates.length) {
      $('ocrNumCode').textContent = ocrNumCandidates[ocrNumIndex];
      status('OK — how about this one?', 'ok');
    } else {
      hideOcrNumConfirm();
      status('No match — still scanning live, or type the number below.', 'ok');
    }
  });
  $('manualAddBtn').addEventListener('click', function () { openScanForm('', '', '', null, 'No barcode — just type what it is.'); });

  /* ---------- scan form: expiry is auto-set, never typed ----------
     formNoExp: the current item has no expiry (long-life staple).
     expTouched: the user changed the date / tapped a chip — don't overwrite
     his choice when the name or location changes after that.
     formPrinted: the date came from the printed date on the package
     (OCR, v1.3) — it beats the table and learned values, it is never
     overwritten by a location/name change, and it is NEVER learned as
     the product's permanent shelf life (it changes every purchase). */
  var formCats = '', formNoExp = false, expTouched = false, formProd = null, formPrinted = false;
  function setExpNote(info) {
    var el = $('expNote');
    if (!el) return;
    if (info.noExp) el.textContent = 'Auto-set: ' + info.label + '. No date needed — it will not show as expiring.';
    else el.textContent = 'Auto-set: ' + info.label + ' (use by ' + info.exp + '). Change it below only if that is wrong.';
  }
  function applyAutoExpiry() {
    var code = normCode($('fBarcode').value);
    var prod = formProd || products[code] || null;
    var info = expiryInfo(prod, $('fLoc').value, $('fName').value, formCats);
    formNoExp = info.noExp;
    $('fExp').value = info.exp;
    setExpNote(info);
  }
  function openScanForm(code, name, size, prod, note, cats) {
    $('scanForm').classList.remove('hidden');
    $('scanFormNote').textContent = note || '';
    $('fBarcode').value = code || '';
    $('fName').value = name || '';
    $('fSize').value = size || '';
    $('fQty').value = 1;
    if ($('fPrice')) $('fPrice').value = '';
    if ($('fDest')) { $('fDest').value = 'pantry'; updateSaveBtnLabel(); }
    // v1.4.1: units in this package — remembered from the product
    // record if this barcode was scanned before, else guessed from
    // the name/size ("12 CT", "6-PACK"), else 1.
    var _prod = prod || (code ? products[normCode(code)] : null);
    $('fUnits').value = (_prod && _prod.units) || guessUnits(name, size) || 1;
    formCats = cats || '';
    formProd = prod || null;
    expTouched = false;
    formPrinted = false;
    $('ocrStatus').textContent = '';
    $('ocrCandidates').innerHTML = '';
    var bw = $('bbdWhere'); if (bw) bw.classList.add('hidden');
    pendingBbd = null;
    var loc = (prod && prod.shelf) || 'Fridge';
    $('fLoc').value = loc;
    applyAutoExpiry();
    showBbdHintPrompt(); // "Last time the date was on the top flap…" (if known)
    var loc = (prod && prod.shelf) || 'Fridge';
    $('fLoc').value = loc;
    applyAutoExpiry();
    $('fName').focus();
    $('scanForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  // One-tap expiry changes — no calendar typing. A chip sets the date
  // relative to today; "No expiry" clears it. Tapping a chip counts as
  // the user choosing the date, so it is learned on save.
  document.querySelectorAll('#expChips .chipbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      expTouched = true;
      formPrinted = false; // the user overrode the printed date — his choice now
      if (btn.dataset.noexp) {
        formNoExp = true;
        $('fExp').value = '';
        setExpNote({ noExp: true, label: 'no expiry' });
      } else {
        var d = parseInt(btn.dataset.days, 10) || 7;
        formNoExp = false;
        $('fExp').value = addDaysStr(d);
        setExpNote({ noExp: false, exp: $('fExp').value, label: 'about ' + d + ' days' });
      }
    });
  });
  $('fExp').addEventListener('change', function () {
    expTouched = true;
    formPrinted = false; // the user overrode the printed date — his choice now
    formNoExp = !$('fExp').value;
    if (formNoExp) setExpNote({ noExp: true, label: 'no expiry' });
    else setExpNote({ noExp: false, exp: $('fExp').value, label: 'your date' });
  });
  $('fLoc').addEventListener('change', function () {
    if (!expTouched && !formPrinted) applyAutoExpiry(); // location changes the auto date
  });
  $('fName').addEventListener('change', function () {
    // If the user typed a new name and hasn't touched the date, re-run the
    // category guess on the new name (e.g. manual add, name typed first).
    if (!expTouched && !formPrinted) applyAutoExpiry();
  });
  function updateSaveBtnLabel() {
    var b = $('saveScanBtn'); if (!b) return;
    b.textContent = ($('fDest') && $('fDest').value === 'cart') ? '🛒 Add to cart (mock shop)' : '✓ Add to pantry';
  }
  if ($('fDest')) $('fDest').addEventListener('change', updateSaveBtnLabel);
  $('cancelScanBtn').addEventListener('click', function () { $('scanForm').classList.add('hidden'); });
  // Remember a scanned product (barcode -> name/size/units + learned
  // shelf life) — shared by the pantry save and the cart save, so a
  // product scanned at the store is remembered the same way.
  function rememberScannedProduct(item, code, loc) {
    if (!code || !$('fSaveProduct').checked) return;
    var rec = products[code] || { name: item.name, size: item.size, shelf: loc, shelfDays: 5 };
    rec.name = item.name; rec.size = item.size; rec.shelf = loc;
    rec.units = item.units;
    if (!formPrinted) {
      var learnedDays = item.noExp ? null : daysBetween(item.added, item.exp);
      rec.life = rec.life || {};
      rec.life[loc] = learnedDays;
      if (learnedDays != null) rec.shelfDays = learnedDays;
    }
    products[code] = rec;
    codeVariants(code).forEach(function (v) { if (v !== code) products[v] = rec; });
  }
  $('saveScanBtn').addEventListener('click', function () {
    var name = $('fName').value.trim();
    if (!name) { alert('Give the item a name first.'); $('fName').focus(); return; }
    var code = normCode($('fBarcode').value);
    var loc = $('fLoc').value;
    var prod = formProd || products[code] || null;
    // If the user never touched the date, the auto value stands. If the date
    // box is empty and it's not a no-expiry item, fall back to auto.
    var expVal = formNoExp ? '' : ($('fExp').value || expiryFor(prod, loc, name, formCats));
    var unitsVal = Math.max(1, parseInt($('fUnits').value, 10) || 1);
    var item = {
      id: Date.now() + '-' + Math.floor(Math.random() * 1000),
      barcode: code, name: name, size: $('fSize').value.trim(),
      qty: Math.max(1, parseInt($('fQty').value, 10) || 1),
      units: unitsVal, unitsLeft: unitsVal,
      loc: loc, exp: expVal, noExp: formNoExp || !expVal,
      added: todayStr()
    };
    // v1.5.0: price is optional and never guessed — blank = unknown.
    var priceVal = null;
    if ($('fPrice')) { var pv = parseFloat(String($('fPrice').value || '').replace(/[^0-9.]/g, '')); if (!isNaN(pv) && pv > 0) priceVal = Math.round(pv * 100) / 100; }
    item.price = priceVal;
    rememberScannedProduct(item, code, loc);
    saveAll();
    $('scanForm').classList.add('hidden');
    $('manualBarcode').value = '';
    if ($('fDest') && $('fDest').value === 'cart') {
      addToCart(item);
      status('Added to cart (mock shop): ' + name + (priceVal == null ? ' — price unknown, not in the mock total yet.' : ' — ' + fmtMoney(priceVal) + '.'), 'ok');
    } else {
      pantry.push(item);
      saveAll();
      status('Added: ' + name + ' (' + loc + (item.noExp ? ', no expiry' : ', use by ' + item.exp) + '). Saved in this browser.', 'ok');
      renderPantry();
      $('pantryCount').textContent = String(pantry.length);
    }
  });

  /* ---------- pantry list ---------- */
  function expChip(item) {
    if (item.noExp || !item.exp) return '<span class="chip chip-gray">no expiry</span>';
    var d = daysUntil(item.exp);
    if (d == null) return '<span class="chip chip-gray">no date</span>';
    if (d < 0) return '<span class="chip chip-red">expired ' + (-d) + 'd ago</span>';
    if (d === 0) return '<span class="chip chip-red">use today</span>';
    if (d <= 3) return '<span class="chip chip-amber">in ' + d + 'd</span>';
    return '<span class="chip chip-green">in ' + d + 'd</span>';
  }
  /* ---------- shared item card + actions (pantry list and shelf screens) ---------- */
  var showingShelf = false;
  function itemCardHtml(p) {
    var u = unitsOf(p), ul = unitsLeftOf(p);
    return '<div class="item"><h3>' + esc(p.name) + '</h3>' +
      '<span class="chip chip-gray">' + esc(p.loc) + '</span>' + expChip(p) +
      '<span class="chip chip-gray">×' + p.qty + ' pkg</span>' +
      (u > 1 ? '<span class="chip chip-green">' + ul + ' of ' + u + ' left</span>' : '') +
      (p.size ? '<span class="chip chip-gray">' + esc(p.size) + '</span>' : '') +
      (p.barcode ? '<span class="chip chip-gray">' + esc(p.barcode) + '</span>' : '') +
      '<div class="muted small">' + (p.noExp || !p.exp ? 'No expiry' : 'Use by ' + esc(p.exp)) + ' · added ' + esc(p.added || '') + '</div>' +
      '<div class="actions">' +
      '<button data-act="use" data-id="' + p.id + '">− Use one</button>' +
      '<button data-act="move" data-id="' + p.id + '">Move location</button>' +
      '<button data-act="freeze" data-id="' + p.id + '">❄ Freeze it</button>' +
      '<button data-act="del" data-id="' + p.id + '">Remove</button>' +
      '</div></div>';
  }
  function wireItemActions(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    rootEl.querySelectorAll('button[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.id, act = btn.dataset.act;
        var i = pantry.findIndex(function (x) { return x.id === id; });
        if (i < 0) return;
        var p = pantry[i];
        if (act === 'use') {
          // v1.4.1: "Use one" takes one UNIT out of the package.
          // The package only leaves (and only then lands on the
          // Shopping List) when its units hit zero — useOneItem
          // handles opening the next package too.
          if (useOneItem(p)) pantry.splice(i, 1);
        }
        if (act === 'del') { if (confirm('Remove ' + p.name + ' from the pantry?')) pantry.splice(i, 1); }
        if (act === 'freeze' || act === 'move') {
          var locs = allLocations().map(function (l) { return l.name; });
          var next;
          if (act === 'freeze') {
            next = 'Freezer';
            locs.forEach(function (l) { if (locKind(l) === 'Freezer' && l !== p.loc) next = l; });
            if (next === p.loc) next = 'Freezer';
          } else {
            var idx = locs.indexOf(p.loc);
            next = locs[(idx + 1) % locs.length] || 'Fridge';
          }
          p.loc = next;
          var prod = p.barcode ? products[p.barcode] : null;
          var info = expiryInfo(prod, next, p.name, '');
          p.exp = info.exp; p.noExp = info.noExp;
        }
        saveAll(); refreshLists();
      });
    });
  }
  function refreshLists() {
    renderPantry(); renderHome();
    if (showingShelf) renderShelf(currentShelf);
  }
  function renderShelf(loc) {
    currentShelf = loc;
    var title = $('shelfTitle');
    if (title) title.textContent = locIcon(loc) + ' ' + loc;
    var items = pantry.filter(function (p) { return p.loc === loc; })
      .sort(function (a, b) { return (a.exp || '9999').localeCompare(b.exp || '9999'); });
    var soon = items.filter(function (p) { if (p.noExp || !p.exp) return false; var d = daysUntil(p.exp); return d != null && d >= 0 && d <= 3; }).length;
    var ss = $('shelfSoon');
    if (ss) ss.textContent = items.length ? items.length + ' item' + (items.length === 1 ? '' : 's') + (soon ? ' — ' + soon + ' expiring in the next 3 days' : ' — nothing expiring soon') : '';
    var html = items.map(function (p) { return itemCardHtml(p); }).join('');
    $('shelfList').innerHTML = html || '<p class="muted">Nothing in the ' + loc.toLowerCase() + ' yet. Scan something or buy it from the shopping list.</p>';
    wireItemActions($('shelfList'));
  }

  /* ---------- shopping list (v1.3 QOL) ----------
     Auto-adds when the last of something is used up. "Bought" puts it
     back on the shelf with the auto expiry date — no re-typing. */
  function addToShopping(name, size) {
    name = String(name || '').trim();
    if (!name) return;
    var key = name.toLowerCase();
    var ex = null;
    shopping.forEach(function (s) { if (String(s.name || '').toLowerCase() === key) ex = s; });
    if (ex) { ex.qty = (ex.qty || 1) + 1; }
    else shopping.push({ id: Date.now() + '-' + Math.floor(Math.random() * 1000), name: name, size: size || '', qty: 1 });
    saveShopping();
    if (showingShopping()) renderShopping();
    renderHome();
  }
  function showingShopping() { try { return document.getElementById('tab-shopping').classList.contains('active'); } catch (e) { return false; } }
  /* ---------- mock store comparison (v1.5.0) ----------
     "If people follow the app's list, pick the most cost-effective
     store for that list." Real store pricing is NOT connected — the
     app has no price feed at all — so this proves the comparison
     flow with SAMPLE prices only, on SAMPLE stores (not real Cub /
     Walmart / Target prices, and no real store is claimed cheapest).
     Base sample prices: a small table for common items, otherwise a
     deterministic price from the name itself ($1.00–$5.99), so the
     same list always gives the same comparison. Each mock store has
     its own factor, so the cheapest store genuinely depends on the
     list, not on a hard-coded winner. */
  var MOCK_STORES = [
    { id: 'A', name: 'Mock Store A', factor: 1.00 },
    { id: 'B', name: 'Mock Store B', factor: 0.92 },
    { id: 'C', name: 'Mock Store C', factor: 1.08 }
  ];
  var SAMPLE_BASE_PRICES = { tuna: 1.29, milk: 3.49, bread: 2.49, eggs: 2.99, butter: 4.49, cheese: 3.99, yogurt: 0.99, chicken: 5.99, pork: 6.49, beef: 7.99, rice: 2.99, pasta: 1.49, cereal: 3.99, coffee: 7.49, banana: 0.69, apple: 1.99, 'corn dog': 4.99, pizza: 5.49, bacon: 5.99, sausage: 4.49, juice: 3.29, soda: 1.99, 'ice cream': 4.99, pancake: 3.49, pierog: 3.99 };
  function sampleBasePrice(name) {
    var t = String(name || '').toLowerCase(), k;
    for (k in SAMPLE_BASE_PRICES) { if (t.indexOf(k) !== -1) return SAMPLE_BASE_PRICES[k]; }
    var h = 0, i;
    for (i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 100000;
    return Math.round((100 + (h % 500)) ) / 100; // $1.00–$5.99, deterministic per name
  }
  function storeCompare() {
    var items = shopping.map(function (it) {
      var base = sampleBasePrice(it.name), prices = {}, qty = it.qty || 1;
      MOCK_STORES.forEach(function (st) { prices[st.id] = Math.round(base * st.factor * 100) / 100; });
      return { name: it.name, qty: qty, base: base, prices: prices };
    });
    var stores = MOCK_STORES.map(function (st) {
      var tot = 0;
      items.forEach(function (it) { tot += it.prices[st.id] * it.qty; });
      return { id: st.id, name: st.name, total: Math.round(tot * 100) / 100, cheapest: false };
    });
    var cheapest = null;
    stores.forEach(function (st) { if (!cheapest || st.total < cheapest.total) cheapest = st; });
    if (cheapest) cheapest.cheapest = true;
    return { items: items, stores: stores, cheapest: cheapest ? cheapest.name : null };
  }
  function renderStoreCompare() {
    var el = $('storeCompare'); if (!el) return;
    if (!shopping.length) {
      el.innerHTML = '<h3>🏪 Cheapest store for this list — MOCK</h3><p class="muted small">Add items to the shopping list and the app compares SAMPLE prices across three mock stores and highlights the cheapest. Sample prices only — no real store pricing is connected yet.</p>';
      return;
    }
    var cmp = storeCompare();
    el.innerHTML = '<h3>🏪 Cheapest store for this list — MOCK</h3>' +
      '<p class="muted small"><b>SAMPLE prices only</b> — made up for the demo, not real Cub / Walmart / Target prices. No real store is claimed cheapest here; this proves the comparison flow. Real store pricing is not connected yet.</p>' +
      cmp.stores.map(function (st) {
        return '<p>' + esc(st.name) + ': <b>' + fmtMoney(st.total) + '</b>' + (st.cheapest ? ' <span class="chip chip-green">★ Cheapest in this mock</span>' : '') + '</p>';
      }).join('') +
      '<p class="muted small">Per item (sample):</p>' +
      cmp.items.map(function (it) {
        return '<p class="muted small">' + esc(it.name) + ' ×' + it.qty + ' — ' + MOCK_STORES.map(function (st) { return esc(st.name.replace('Mock ', '')) + ' ' + fmtMoney(it.prices[st.id]); }).join(' · ') + '</p>';
      }).join('');
  }
  function renderShopping() {
    var box = $('shopList');
    if (!box) return;
    if (!shopping.length) { box.innerHTML = '<p class="muted">List is empty. Things you run out of land here on their own.</p>'; renderStoreCompare(); return; }
    box.innerHTML = shopping.map(function (s) {
      return '<div class="item"><h3>' + esc(s.name) + '</h3>' +
        (s.size ? '<span class="chip chip-gray">' + esc(s.size) + '</span>' : '') +
        '<span class="chip chip-gray">×' + (s.qty || 1) + '</span>' +
        '<div class="actions">' +
        '<button data-shop="bought" data-id="' + s.id + '">✓ Bought — back on the shelf</button>' +
        '<button data-shop="del" data-id="' + s.id + '">✕ Remove</button>' +
        '</div></div>';
    }).join('');
    box.querySelectorAll('button[data-shop]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.id;
        var i = shopping.findIndex(function (x) { return x.id === id; });
        if (i < 0) return;
        var s = shopping[i];
        if (btn.dataset.shop === 'bought') {
          var loc = guessLocation(s.name);
          var info = expiryInfo(null, loc, s.name, '');
          // v1.4.1: if this product was remembered with units (from a
          // scan or a confirmed receipt), the bought package has them.
          var boughtUnits = 1;
          Object.keys(products).forEach(function (k) {
            if (products[k] && String(products[k].name || '').toLowerCase() === String(s.name || '').toLowerCase() && products[k].units) boughtUnits = products[k].units;
          });
          pantry.push({ id: Date.now() + '-' + Math.floor(Math.random() * 1000), barcode: '', name: s.name, size: s.size || '', qty: s.qty || 1, units: boughtUnits, unitsLeft: boughtUnits, loc: loc, exp: info.exp, noExp: info.noExp, added: todayStr() });
          saveAll();
          var st = $('shopStatus');
          if (st) st.textContent = s.name + ' is back on the shelf (' + loc + (info.noExp ? ', no expiry' : ', use by ' + info.exp) + ').';
        }
        shopping.splice(i, 1);
        saveShopping(); renderShopping(); renderHome();
      });
    });
    renderStoreCompare();
  }
  /* ---------- mock checkout (v1.5.0) ----------
     Cart tab: items, SAMPLE coupons, breakdown, MOCK pay, exit pass.
     Nothing here charges anything — Pay always charges $0.00. */
  function renderCart() {
    var badge = $('cartCount'); if (badge) badge.textContent = String(cart.length);
    var box = $('cartList'); if (!box) return;
    if (!cart.length) { box.innerHTML = '<p class="muted">Cart is empty. Scan something at the store and pick “Cart — mock shop &amp; pay” in the scan form, or add a price from the shelf tag.</p>'; }
    else {
      box.innerHTML = cart.map(function (it) {
        return '<div class="item"><h3>' + esc(it.name) + '</h3>' +
          (it.size ? '<span class="chip chip-gray">' + esc(it.size) + '</span>' : '') +
          '<span class="chip chip-gray">×' + (it.qty || 1) + '</span>' +
          (it.barcode ? '<span class="chip chip-gray">' + esc(it.barcode) + '</span>' : '') +
          '<span class="chip ' + (it.price == null ? 'chip-amber' : 'chip-green') + '">' + (it.price == null ? 'price unknown' : fmtMoney(it.price) + ' each') + '</span>' +
          '<div class="actions">' +
          '<button data-cart="dec" data-id="' + it.id + '">− 1</button>' +
          '<button data-cart="inc" data-id="' + it.id + '">+ 1</button>' +
          '<button data-cart="del" data-id="' + it.id + '">✕ Remove</button>' +
          '</div></div>';
      }).join('');
      box.querySelectorAll('button[data-cart]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = cart.findIndex(function (x) { return x.id === btn.dataset.id; });
          if (i < 0) return;
          if (btn.dataset.cart === 'del') cart.splice(i, 1);
          else if (btn.dataset.cart === 'inc') cart[i].qty = (cart[i].qty || 1) + 1;
          else if (btn.dataset.cart === 'dec') { cart[i].qty = (cart[i].qty || 1) - 1; if (cart[i].qty <= 0) cart.splice(i, 1); }
          saveCart(); renderCart(); renderHome();
        });
      });
    }
    // SAMPLE coupons — clip / unclip, savings shown line by line.
    var cb = $('cartCoupons');
    if (cb) {
      var sv = couponSavingsFor();
      cb.innerHTML = '<h3>🎟 Deals / coupons — SAMPLES only</h3>' +
        '<p class="muted small">These are made-up sample coupons to show how clipping works — not real brand or store deals. Clip one and watch the total below drop.</p>' +
        MOCK_COUPONS.map(function (c) {
          var clipped = clippedCoupons.indexOf(c.id) !== -1;
          var line = null;
          sv.lines.forEach(function (l) { if (l.id === c.id) line = l; });
          return '<div class="item"><h3>' + esc(c.label) + '</h3>' +
            '<p class="muted small">' + (clipped ? (line && line.amount > 0 ? 'Saves ' + fmtMoney(line.amount) + ' on this cart.' : 'Clipped — saves $0.00 here' + (line && line.why ? ' (' + esc(line.why) + ').' : '.')) : 'Not clipped.') + '</p>' +
            '<div class="actions"><button data-coupon="' + (clipped ? 'unclip' : 'clip') + '" data-id="' + c.id + '">' + (clipped ? '✕ Unclip' : '🎟 Clip this coupon') + '</button></div></div>';
        }).join('');
      cb.querySelectorAll('button[data-coupon]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (btn.dataset.coupon === 'clip') clipCoupon(btn.dataset.id); else unclipCoupon(btn.dataset.id);
        });
      });
    }
    // Breakdown: subtotal − coupons + tax + app fee = total.
    var tb = $('cartTotals');
    if (tb) {
      var bd = cartBreakdown();
      tb.innerHTML = '<h3>🧾 Mock total</h3>' +
        '<p>Subtotal (priced items only): <b>' + fmtMoney(bd.subtotal) + '</b>' + (bd.unknownCount ? ' — ' + bd.unknownCount + ' item' + (bd.unknownCount === 1 ? '' : 's') + ' have no price, so they are not in this total.' : '') + '</p>' +
        (bd.coupons.length ? bd.coupons.map(function (l) { return '<p>Coupon — ' + esc(l.label) + ': <b>−' + fmtMoney(l.amount) + '</b>' + (l.amount === 0 && l.why ? ' <span class="muted small">(' + esc(l.why) + ')</span>' : '') + '</p>'; }).join('') : '<p class="muted small">No coupons clipped — clip a sample above to see the savings.</p>') +
        '<p>Coupons total: <b>−' + fmtMoney(bd.couponTotal) + '</b></p>' +
        '<p>Tax (mock): <b>$0.00</b> <span class="muted small">— no tax rate is set in the mock, none is guessed.</span></p>' +
        '<p>App cut — mock (1.5%, in the proposed 1–2% range): <b>+' + fmtMoney(bd.fee) + '</b></p>' +
        '<p><b>Total: ' + fmtMoney(bd.total) + '</b> — but the mock charges <b>$0.00</b>. No money moves.</p>';
    }
    // MOCK pay card.
    var pb = $('mockPayCard');
    if (pb) {
      var bd2 = cartBreakdown();
      pb.innerHTML = '<h3>💳 MOCK payment — $0 charged</h3>' +
        '<p class="muted small">This is a demo checkout. No real card, no real payment, nothing is charged and no money moves. The test card below is Stripe’s public test card — it is not a real card number.</p>' +
        '<p>Test card (mock): <b>4242 **** **** 4242</b></p>' +
        '<label>Test card (mock) <input value="4242 **** **** 4242" readonly></label>' +
        '<p class="muted small">Cardholder: MOCK SHOPPER · Expiry: 12/34 · CVC: 000 — all fake, for the demo only.</p>' +
        '<button id="mockPayBtn" class="btn primary block" ' + (cart.length ? '' : 'disabled') + '>Pay ' + fmtMoney(bd2.total) + ' — MOCK, $0.00 actually charged</button>' +
        '<p class="muted small">Paying the mock stocks everything in the cart into your pantry with fresh expiry dates, and shows you a walk-out / exit pass.</p>';
      var payBtn = $('mockPayBtn');
      if (payBtn) payBtn.addEventListener('click', function () { mockPay(); });
    }
    renderExitPass();
  }
  function renderExitPass() {
    var el = $('exitPass'); if (!el) return;
    var last = mockOrders.length ? mockOrders[mockOrders.length - 1] : null;
    if (!last) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    el.innerHTML = '<h3>🎫 Walk-out / exit pass — MOCK</h3>' +
      '<p><b>Order ' + esc(last.orderNo) + '</b></p>' +
      '<p>' + esc(last.date) + ' ' + esc(last.time) + ' · ' + last.itemCount + ' item' + (last.itemCount === 1 ? '' : 's') + ' · Mock total ' + fmtMoney(last.total) + ' · <b>Charged $0.00</b></p>' +
      '<p class="muted small">MOCK pass — no real payment was made. Show it at the door in the demo, then check the pantry: everything you paid for in the mock is now on the shelf.</p>' +
      '<p class="muted small">Subtotal ' + fmtMoney(last.subtotal) + ' − coupons ' + fmtMoney(last.couponTotal) + ' + tax ' + fmtMoney(last.tax) + ' + app cut ' + fmtMoney(last.fee) + ' = ' + fmtMoney(last.total) + ' (mock).</p>';
  }
  // Mock pay: build the order, stock the cart into the pantry with
  // fresh expiry dates (same expiry logic as a normal scan), clear
  // the cart and the clipped coupons, keep the exit pass.
  function mockPay() {
    if (!cart.length) return null;
    var bd = cartBreakdown();
    var now = new Date();
    var orderNo = 'MOCK-' + now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '-' + String(mockOrders.length + 1).padStart(3, '0');
    var stocked = 0;
    cart.forEach(function (it) {
      var prod = it.barcode ? products[it.barcode] : null;
      var exp = it.exp || expiryFor(prod, it.loc, it.name, '');
      var noExp = it.noExp || !exp;
      pantry.push({ id: Date.now() + '-' + Math.floor(Math.random() * 1000) + '-' + stocked, barcode: it.barcode || '', name: it.name, size: it.size || '', qty: it.qty || 1, units: it.units || 1, unitsLeft: it.unitsLeft || it.units || 1, loc: it.loc || 'Pantry', exp: noExp ? '' : exp, noExp: noExp, added: todayStr() });
      stocked++;
    });
    var order = { orderNo: orderNo, date: todayStr(), time: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), itemCount: bd.itemCount, subtotal: bd.subtotal, coupons: bd.coupons, couponTotal: bd.couponTotal, tax: bd.tax, fee: bd.fee, total: bd.total, charged: 0 };
    mockOrders.push(order);
    cart = []; clippedCoupons = [];
    saveCart(); saveClipped(); saveMockOrders(); saveAll();
    renderCart(); renderHome(); renderPantry();
    return order;
  }

  function renderPantry() {
    $('pantryCount').textContent = String(pantry.length);
    var q = ($('searchPantry').value || '').toLowerCase();
    var loc = $('filterLoc').value;
    var list = pantry.slice().sort(function (a, b) { return (a.exp || '9999').localeCompare(b.exp || '9999'); });
    // No-expiry items (canned / dry goods) never land in the Preserve box.
    var soon = pantry.filter(function (p) { if (p.noExp || !p.exp) return false; var d = daysUntil(p.exp); return d != null && d >= 0 && d <= 3; });
    var box = $('expiringBox');
    if (soon.length) {
      box.innerHTML = '<div class="card"><h3>⏰ Use soon — preserve it instead of losing it</h3>' +
        soon.map(function (p) {
          return '<p><b>' + esc(p.name) + '</b> — ' + esc(p.loc) + ', ' + daysUntil(p.exp) + ' day(s) left. ' +
            'Freeze it, cook it now, or pickle / jam it.</p>';
        }).join('') + '</div>';
    } else box.innerHTML = '';

    var html = '';
    list.forEach(function (p) {
      if (loc && p.loc !== loc) return;
      if (q && (p.name + ' ' + (p.size || '')).toLowerCase().indexOf(q) === -1) return;
      html += itemCardHtml(p);
    });
    $('pantryList').innerHTML = html || '<p class="muted">Pantry is empty. Scan something or add it by hand.</p>';
    wireItemActions($('pantryList'));
  }
  $('filterLoc').addEventListener('change', renderPantry);
  $('searchPantry').addEventListener('input', renderPantry);
  $('clearUsedBtn').addEventListener('click', function () {
    var before = pantry.length;
    pantry = pantry.filter(function (p) { return p.qty > 0; });
    saveAll(); renderPantry();
    alert('Removed ' + (before - pantry.length) + ' used-up item(s).');
  });
  $('shopAddBtn').addEventListener('click', function () {
    var v = ($('shopAddName').value || '').trim();
    if (!v) return;
    addToShopping(v, '');
    $('shopAddName').value = '';
    renderShopping();
  });
  $('shopAddName').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('shopAddBtn').click(); });
  $('shopClearBtn').addEventListener('click', function () {
    if (!shopping.length) return;
    if (confirm('Clear the whole shopping list?')) { shopping = []; saveShopping(); renderShopping(); renderHome(); }
  });

  /* ---------- recipes: 3 at a time, respin ---------- */
  var RECIPES = [
    { name: 'Pasta with garlic butter', need: ['pasta', 'butter', 'garlic'], text: 'Boil pasta. Melt butter with garlic, toss together, salt and pepper.' },
    { name: 'Egg fried rice', need: ['rice', 'egg'], text: 'Fry cold rice in oil, push aside, scramble eggs in, mix, soy sauce if you have it.' },
    { name: 'Omelette', need: ['egg', 'cheese'], text: 'Beat eggs, pour in a hot buttered pan, add cheese and anything else, fold.' },
    { name: 'Tacos', need: ['tortilla', 'beef', 'cheese'], text: 'Brown the meat with seasoning, warm tortillas, fill with meat, cheese and veg.' },
    { name: 'Stir fry', need: ['rice', 'chicken', 'soy'], text: 'Fry chicken, add veg, add soy sauce, serve over rice.' },
    { name: 'Chicken soup', need: ['chicken', 'carrot', 'onion'], text: 'Simmer chicken, carrots, onion and celery in water or stock for 40 minutes.' },
    { name: 'Grilled cheese + tomato soup', need: ['bread', 'cheese', 'tomato'], text: 'Butter bread, cheese inside, fry golden. Heat tomato soup alongside.' },
    { name: 'Beans on toast', need: ['beans', 'bread', 'butter'], text: 'Heat beans, toast bread, butter it, beans on top.' },
    { name: 'Pancakes', need: ['flour', 'egg', 'milk'], text: 'Mix flour, egg, milk and a pinch of salt. Fry small pancakes, serve with jam or syrup.' },
    { name: 'Spaghetti bolognese', need: ['pasta', 'beef', 'tomato'], text: 'Brown beef with onion, add tomato, simmer 20 minutes, serve over pasta.' },
    { name: 'Baked potatoes', need: ['potato', 'butter', 'cheese'], text: 'Bake potatoes until soft, split, butter and cheese inside.' },
    { name: 'Tuna pasta', need: ['pasta', 'tuna', 'sweetcorn'], text: 'Boil pasta, drain, stir in tuna and sweetcorn, a little mayo if you have it.' },
    { name: 'Sausage and mash', need: ['sausage', 'potato', 'onion'], text: 'Fry sausages, mash potatoes with butter and milk, fry onions on top.' },
    { name: 'Veggie curry', need: ['rice', 'potato', 'onion'], text: 'Fry onion, add curry powder, potatoes and veg, simmer in water or coconut milk, serve over rice.' },
    { name: 'BLT sandwich', need: ['bread', 'bacon', 'lettuce', 'tomato'], text: 'Fry bacon crisp, toast bread, layer bacon, lettuce and tomato with mayo.' },
    { name: 'Cheese quesadilla', need: ['tortilla', 'cheese'], text: 'Cheese on a tortilla, fold, fry in a dry pan until melted and crisp.' },
    { name: 'Fried egg sandwich', need: ['bread', 'egg', 'butter'], text: 'Fry an egg, butter toasted bread, egg inside, salt and pepper.' },
    { name: 'Chicken and rice', need: ['chicken', 'rice'], text: 'Season chicken, fry or bake, serve with rice and any veg you have.' }
  ];
  function pantryWords() { return pantry.map(function (p) { return p.name.toLowerCase(); }).join(' '); }
  function recipeScore(r) {
    var words = pantryWords();
    var have = r.need.filter(function (n) { return words.indexOf(n) !== -1; }).length;
    return have;
  }
  function renderRecipes() {
    var scored = RECIPES.map(function (r) { return { r: r, s: recipeScore(r) }; })
      .sort(function (a, b) { return b.s - a.s || Math.random() - 0.5; });
    var top = scored.slice(0, 3);
    $('recipeList').innerHTML = top.map(function (x) {
      var missing = x.r.need.filter(function (n) { return pantryWords().indexOf(n) === -1; });
      return '<div class="item"><h3>' + esc(x.r.name) + '</h3>' +
        '<span class="chip ' + (x.s === x.r.need.length ? 'chip-green' : 'chip-amber') + '">' +
        (x.s === x.r.need.length ? 'You have everything' : 'You have ' + x.s + ' of ' + x.r.need.length) + '</span>' +
        (missing.length ? '<span class="chip chip-gray">Missing: ' + esc(missing.join(', ')) + '</span>' : '') +
        '<p>' + esc(x.r.text) + '</p></div>';
    }).join('') || '<p class="muted">No recipes yet — add some food to the pantry first.</p>';
  }
  $('respinBtn').addEventListener('click', renderRecipes);

  /* ---------- product database ---------- */
  function renderDb() {
    var keys = Object.keys(products).sort();
    $('dbList').innerHTML = keys.length ? keys.map(function (code) {
      var p = products[code];
      var learned = '';
      if (p.life) {
        learned = Object.keys(p.life).map(function (loc) {
          return loc + ': ' + (p.life[loc] === null ? 'no expiry' : p.life[loc] + 'd');
        }).join(', ');
      }
      return '<div class="item"><h3>' + esc(p.name) + '</h3>' +
        '<span class="chip chip-gray">' + esc(code) + '</span>' +
        (p.size ? '<span class="chip chip-gray">' + esc(p.size) + '</span>' : '') +
        '<span class="chip chip-gray">' + esc(p.shelf || 'Fridge') + '</span>' +
        (learned ? '<span class="chip chip-green">learned: ' + esc(learned) + '</span>' : '') +
        '<div class="actions"><button data-del="' + esc(code) + '">Forget this product</button></div></div>';
    }).join('') : '<p class="muted">No products remembered yet. Scan a barcode and save it, and it will show up here.</p>';
    $('dbList').querySelectorAll('button[data-del]').forEach(function (b) {
      b.addEventListener('click', function () { delete products[b.dataset.del]; saveAll(); renderDb(); });
    });
  }

  /* ---------- printed date reader — OCR (v1.3, ML Kit first in v1.4.1) ----------
     v1.4.1: ML Kit Text Recognition (native, fast) reads the date
     first; the bundled Tesseract below is the fallback if ML Kit is
     missing or finds nothing. Either way the rules are the same.
     Tesseract.js, bundled in js/tesseract/ (worker + LSTM core + the
     "fast" English data, ~2 MB). Runs entirely on the phone: no cloud,
     no account, no key, no internet needed once installed.
     Only a clearly printed date counts. Lot codes are NEVER used —
     they are ambiguous. If several dates are found, the user taps the right
     one; nothing is ever silently picked. */
  var OCR_MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
  var OCR_MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var OCR_KEYWORDS = ['BEST IF USED BY', 'BEST BY', 'BEST BEFORE', 'USE BY', 'USE BEFORE', 'SELL BY', 'EXPIRATION', 'EXPIRES', 'EXP', 'ENJOY BY', 'FREEZE BY'];
  function ocrMakeDate(y, m, d) {
    if (m == null || m < 0 || m > 11 || d == null || d < 1 || d > 31 || y == null) return null;
    var dt = new Date(y, m, d);
    if (dt.getMonth() !== m || dt.getDate() !== d) return null; // e.g. Feb 30
    return dt;
  }
  function ocrIso(dt) {
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  }
  function ocrDisplay(dt) { return OCR_MONTH_NAMES[dt.getMonth()] + ' ' + dt.getDate() + ' ' + dt.getFullYear(); }
  function ocrYear(y) { // 2-digit years are 20xx here — a use-by date is never 19xx
    y = parseInt(y, 10);
    if (String(y).length <= 2 || y < 100) return 2000 + y;
    return y;
  }
  // Finds printed dates in OCR text. Returns [{iso, display, keyword, score}]
  // best first. A date counts only if it is sane: no more than 14 days in
  // the past (something already in the fridge) and no more than 5 years out.
  // preferKeyword (v1.3 BBD): if the learned hint says the date is usually
  // near e.g. BEST BY, dates near that label score +2 so they win ties.
  function findPrintedDates(rawText, preferKeyword) {
    if (!rawText) return [];
    var text = ' ' + String(rawText).toUpperCase().replace(/\s+/g, ' ') + ' ';
    // OCR digit fixes: O/I/| misread for 0 or / when wedged between digits.
    text = text.replace(/([0-9])O(?=[0-9])/g, '$10').replace(/([0-9])I(?=[0-9])/g, '$1/').replace(/([0-9])\|(?=[0-9])/g, '$1/');
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var minD = new Date(today); minD.setDate(minD.getDate() - 14);
    var maxD = new Date(today); maxD.setFullYear(maxD.getFullYear() + 5);
    var byIso = {};
    function consider(dt, pos, hasYear) {
      if (!dt) return;
      if (dt < minD || dt > maxD) return;
      var iso = ocrIso(dt);
      var score = 0;
      if (hasYear) score += 1;
      var before = text.slice(Math.max(0, pos - 120), pos);
      var kw = '';
      OCR_KEYWORDS.forEach(function (k) {
        var i = before.lastIndexOf(k);
        if (i >= 0 && before.length - i <= 60) { score += 3; if (!kw) kw = k; }
        else if (i >= 0) { score += 1; if (!kw) kw = k; }
      });
      if (dt >= today) score += 1;
      if (preferKeyword && kw === preferKeyword) score += 2; // BBD hint bias
      if (!byIso[iso] || byIso[iso].score < score) {
        byIso[iso] = { iso: iso, display: ocrDisplay(dt), keyword: kw, score: score };
      }
    }
    function rollYear(dt) { // no-year date in the past: it must mean next year
      if (dt < today) { var n = new Date(dt); n.setFullYear(n.getFullYear() + 1); return n; }
      return dt;
    }
    var m, re;
    // ISO: 2027-01-12
    re = /(\d{4})-(\d{1,2})-(\d{1,2})/g;
    while ((m = re.exec(text))) consider(ocrMakeDate(+m[1], +m[2] - 1, +m[3]), m.index, true);
    // Numeric with year: 01/15/2027, 01-15-27, 1.15.2027 (US order: month first)
    re = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/g;
    while ((m = re.exec(text))) {
      var a = +m[1], b = +m[2], y = ocrYear(m[3]);
      if (a > 12 && b <= 12) { var t = a; a = b; b = t; } // day-first, tolerate it
      if (a < 1 || a > 12) continue;
      consider(ocrMakeDate(y, a - 1, b), m.index, true);
    }
    // Month name first: JAN 12 2027, JAN 12, 2027, JAN 12 (no year)
    re = /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*\s+(\d{1,2})(?:ST|ND|RD|TH)?(?:[,\s]+(\d{2,4}))?/g;
    while ((m = re.exec(text))) {
      var mo = OCR_MONTHS[m[1].toLowerCase()];
      var dt = ocrMakeDate(m[3] ? ocrYear(m[3]) : now.getFullYear(), mo, +m[2]);
      if (!m[3]) dt = rollYear(dt);
      consider(dt, m.index, !!m[3]);
    }
    // Day first: 12 JAN 2027, 12 JAN (no year)
    re = /(\d{1,2})(?:ST|ND|RD|TH)?\s+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*(?:[,\s]+(\d{2,4}))?/g;
    while ((m = re.exec(text))) {
      var mo2 = OCR_MONTHS[m[2].toLowerCase()];
      var dt2 = ocrMakeDate(m[3] ? ocrYear(m[3]) : now.getFullYear(), mo2, +m[1]);
      if (!m[3]) dt2 = rollYear(dt2);
      consider(dt2, m.index, !!m[3]);
    }
    // Numeric, no year: 01/15 (assumed this year, or next if already past)
    re = /(\d{1,2})[\/\-.](\d{1,2})(?![\/\-.0-9])/g;
    while ((m = re.exec(text))) {
      var a2 = +m[1], b2 = +m[2];
      if (a2 > 12 && b2 <= 12) { var t2 = a2; a2 = b2; b2 = t2; }
      if (a2 < 1 || a2 > 12) continue;
      consider(rollYear(ocrMakeDate(now.getFullYear(), a2 - 1, b2)), m.index, false);
    }
    var out = Object.keys(byIso).map(function (k) { return byIso[k]; });
    out.sort(function (x, y) { return y.score - x.score || x.iso.localeCompare(y.iso); });
    return out;
  }
  var ocrWorker = null, ocrWorkerPromise = null, ocrRunning = false, ocrProgressEl = null;
  function ocrStatus(msg) { var el = $('ocrStatus'); if (el) el.textContent = msg || ''; }
  function getOcrWorker() {
    if (ocrWorker) return Promise.resolve(ocrWorker);
    if (ocrWorkerPromise) return ocrWorkerPromise;
    ocrWorkerPromise = new Promise(function (resolve, reject) {
      if (!window.Tesseract || !window.Tesseract.createWorker) { reject(new Error('Date reader library did not load.')); return; }
      var workerPath = 'https://cdn.jsdelivr.net/npm/tesseract.js@v6.0.1/dist/worker.min.js';
      function startWorker() {
        return Tesseract.createWorker('eng', 1, {
          // Browser build: the small Tesseract.js loader is bundled, but
          // the worker, WASM core, and English data load from version-
          // pinned jsDelivr paths. That keeps binary OCR assets out of
          // the GitHub Pages source. Photos are still processed locally
          // in the browser; only the OCR engine files are downloaded.
          workerPath: workerPath,
          corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@v6.0.0',
          langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
          gzip: true,
          errorHandler: function () { /* createWorker rejection is handled by callers */ },
          logger: function (mm) {
            if (mm.status !== 'recognizing text') return;
            var msg = 'Reading… ' + Math.round((mm.progress || 0) * 100) + '%';
            if (ocrProgressEl) ocrProgressEl.textContent = msg;
            else ocrStatus(msg);
          }
        });
      }
      // Preflight the CDN worker so an offline/CDN failure rejects
      // cleanly here instead of throwing inside a blob worker.
      var p = (window.fetch
        ? fetch(workerPath, { cache: 'force-cache' }).then(function (r) {
            if (!r.ok) throw new Error('OCR worker download failed (' + r.status + ').');
            return startWorker();
          })
        : Promise.resolve().then(startWorker));
      Promise.resolve(p).then(function (wk) { ocrWorker = wk; resolve(wk); }).catch(reject);
    });
    // If CDN OCR loading fails, do not cache the rejection forever;
    // a later attempt can retry after connectivity returns.
    ocrWorkerPromise.catch(function () { ocrWorkerPromise = null; });
    return ocrWorkerPromise;
  }
  function captureVideoFrame() {
    return new Promise(function (resolve) {
      try {
        var v = $('video');
        if (!v || !v.srcObject || !v.videoWidth) { resolve(null); return; }
        var c = document.createElement('canvas');
        c.width = v.videoWidth; c.height = v.videoHeight;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        if (c.toBlob) c.toBlob(function (b) { resolve(b ? { blob: b, w: c.width, h: c.height } : null); }, 'image/jpeg', 0.92);
        else resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  function imageDims(blob) {
    return new Promise(function (resolve) {
      try {
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () { try { URL.revokeObjectURL(url); } catch (e) {} resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
        img.onerror = function () { resolve(null); };
        img.src = url;
      } catch (e) { resolve(null); }
    });
  }
  // Normalise an OCR input (a {blob,w,h} video frame, a File or a Blob).
  function ocrImageParts(image) {
    if (!image) return Promise.resolve(null);
    if (image.blob) return Promise.resolve({ blob: image.blob, w: image.w || 0, h: image.h || 0 });
    return imageDims(image).then(function (d) { return { blob: image, w: d ? d.w : 0, h: d ? d.h : 0 }; });
  }
  function cropImageBlob(blob, rect) {
    return new Promise(function (resolve) {
      try {
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement('canvas');
            var sx = Math.floor(rect.x0 * img.naturalWidth), sy = Math.floor(rect.y0 * img.naturalHeight);
            var sw = Math.floor((rect.x1 - rect.x0) * img.naturalWidth), sh = Math.floor((rect.y1 - rect.y0) * img.naturalHeight);
            c.width = Math.max(1, sw); c.height = Math.max(1, sh);
            c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            if (c.toBlob) c.toBlob(function (b) { resolve(b ? { blob: b, w: c.width, h: c.height } : null); }, 'image/jpeg', 0.92);
            else resolve(null);
          } catch (e) { resolve(null); }
        };
        img.onerror = function () { resolve(null); };
        img.src = url;
      } catch (e) { resolve(null); }
    });
  }
  // Zone names ("top right") -> crop rectangles (fractions of the image).
  var ZONE_RECTS = {
    'top': { x0: 0, y0: 0, x1: 1, y1: 0.45 },
    'middle': { x0: 0, y0: 0.3, x1: 1, y1: 0.72 },
    'bottom': { x0: 0, y0: 0.55, x1: 1, y1: 1 },
    'top left': { x0: 0, y0: 0, x1: 0.42, y1: 0.45 },
    'top center': { x0: 0.29, y0: 0, x1: 0.71, y1: 0.45 },
    'top right': { x0: 0.58, y0: 0, x1: 1, y1: 0.45 },
    'middle left': { x0: 0, y0: 0.3, x1: 0.42, y1: 0.72 },
    'middle center': { x0: 0.29, y0: 0.3, x1: 0.71, y1: 0.72 },
    'middle right': { x0: 0.58, y0: 0.3, x1: 1, y1: 0.72 },
    'bottom left': { x0: 0, y0: 0.55, x1: 0.42, y1: 1 },
    'bottom center': { x0: 0.29, y0: 0.55, x1: 0.71, y1: 1 },
    'bottom right': { x0: 0.58, y0: 0.55, x1: 1, y1: 1 }
  };
  // Where in the photo was this date? Uses Tesseract's word boxes.
  function dateZoneFromWords(words, cand, W, H) {
    if (!words || !words.length || !W || !H || !cand) return '';
    var parts = String(cand.iso || '').split('-');
    if (parts.length !== 3) return '';
    var mon = OCR_MONTH_NAMES[parseInt(parts[1], 10) - 1] || '';
    var day = String(parseInt(parts[2], 10));
    var yr = parts[0];
    for (var i = 0; i < words.length; i++) {
      var t = String(words[i].text || '').toUpperCase();
      var hit = (mon && t.indexOf(mon) !== -1) || (t.indexOf(yr) !== -1) || (t === day);
      if (!hit) continue;
      var b = words[i].bbox; if (!b) continue;
      var cx = (b.x0 + b.x1) / 2 / W, cy = (b.y0 + b.y1) / 2 / H;
      var v = cy < 0.34 ? 'top' : (cy < 0.67 ? 'middle' : 'bottom');
      var hz = cx < 0.34 ? 'left' : (cx < 0.67 ? 'center' : 'right');
      return v + ' ' + hz;
    }
    return '';
  }
  /* Generic printed-date reader (v1.3): image in, candidates out.
     opts: { statusEl, hint } — hint = { label, zone } from BBD learning:
     the hinted zone is OCR'd FIRST (cropped); one miss there falls back
     to a full-image scan, so a wrong hint never gets stuck.
     Callbacks: onFound(cand, ctx), onMultiple(cands, ctx), onNone(), onError(err).
     ctx = { words, w, h, zone } — zone is where the date was found. */
  function runOcrDate(image, opts, cb) {
    opts = opts || {}; cb = cb || {};
    var statusEl = opts.statusEl || null;
    function setStatus(m) { if (statusEl) statusEl.textContent = m; }
    if (ocrRunning) { setStatus('Already reading something — wait a second.'); return; }
    ocrRunning = true;
    ocrProgressEl = statusEl;
    setStatus('Reading the date… (first time takes a few seconds while the reader loads)');
    ocrImageParts(image).then(function (parts) {
      if (!parts || !parts.blob) throw new Error('No photo to read.');
      var hint = opts.hint || null;
      var prefer = (hint && hint.label) || null;
      // v1.4.1: ML Kit reads the date first (fast, native). If it
      // finds a date, that is the answer — the Tesseract path below
      // only runs if ML Kit is missing or finds nothing.
      function tryMlKit() {
        if (!mlKitTextAvailable()) return Promise.resolve(null);
        setStatus('Reading the date with the fast reader…');
        return recognizeTextMlKit(parts.blob).then(function (r) {
          if (!r.text || r.text.trim().length < 3) return null;
          var found = findPrintedDates(r.text, prefer);
          if (!found.length) return null;
          return { found: found, words: r.words || [], zone: dateZoneFromWords(r.words || [], found[0], r.w, r.h) };
        }).catch(function () { return null; });
      }
      function tryFull() {
        return getOcrWorker().then(function (wk) { return wk.recognize(parts.blob); }).then(function (res) {
          return { res: res, zone: '' };
        });
      }
      function tryHinted() {
        var rect = hint && hint.zone && ZONE_RECTS[hint.zone];
        if (!rect) return Promise.resolve(null);
        return cropImageBlob(parts.blob, rect).then(function (cropped) {
          if (!cropped) return null;
          return getOcrWorker().then(function (wk) { return wk.recognize(cropped.blob); }).then(function (res) {
            var found = findPrintedDates((res && res.data && res.data.text) || '', prefer);
            if (found.length) return { res: res, zone: hint.zone, found: found };
            return null; // hinted spot missed — fall through to the full scan
          });
        });
      }
      function tryTesseract() {
        return tryHinted().then(function (hinted) {
          if (hinted) return hinted;
          return tryFull().then(function (full) {
            var found = findPrintedDates((full.res && full.res.data && full.res.data.text) || '', prefer);
            return { res: full.res, zone: '', found: found };
          });
        });
      }
      return tryMlKit().then(function (ml) {
        if (ml) return ml;
        setStatus('Reading the date… (first time takes a few seconds while the reader loads)');
        return tryTesseract();
      }).then(function (out) {
        ocrRunning = false; ocrProgressEl = null;
        var found = out.found || [];
        var words = out.words || (out.res && out.res.data && out.res.data.words) || [];
        var zone = out.zone || dateZoneFromWords(words, found[0], parts.w, parts.h);
        var ctx = { words: words, w: parts.w, h: parts.h, zone: zone };
        if (!found.length) { if (cb.onNone) cb.onNone(); return; }
        if (found.length === 1) { if (cb.onFound) cb.onFound(found[0], ctx); return; }
        if (cb.onMultiple) cb.onMultiple(found, ctx);
      });
    }).catch(function (e) {
      ocrRunning = false; ocrProgressEl = null;
      if (cb.onError) cb.onError(e);
    });
  }
  function applyPrintedDate(c, ctx) {
    formPrinted = true; expTouched = false; formNoExp = false;
    $('fExp').value = c.iso;
    setExpNote({ noExp: false, exp: c.iso, label: 'printed date — ' + c.display });
    $('ocrCandidates').innerHTML = '';
    ocrStatus('Found: ' + (c.keyword ? c.keyword + ' ' : '') + c.display + ' — date filled in. Tap a chip if it\'s wrong.');
    // BBD learning: remember where this product's date lives.
    var code = normCode($('fBarcode').value);
    recordBbdHint(code, $('fName').value, c, (ctx && ctx.zone) || '', '');
    pendingBbd = { cand: c, zone: (ctx && ctx.zone) || '' };
    showBbdWhere();
  }
  function runOcr(image) {
    runOcrDate(image, { statusEl: $('ocrStatus'), hint: (currentBbdHint() || {}).hint || null }, {
      onFound: function (c, ctx) { applyPrintedDate(c, ctx); },
      onMultiple: function (found, ctx) {
        ocrStatus('Found more than one date — tap the right one:');
        var box = $('ocrCandidates');
        box.innerHTML = '';
        found.forEach(function (c) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'chipbtn';
          b.textContent = c.display + (c.keyword ? ' (' + c.keyword + ')' : '');
          b.addEventListener('click', function () { applyPrintedDate(c, ctx); });
          box.appendChild(b);
        });
      },
      onNone: function () { ocrStatus('Couldn\'t read a date — using the usual shelf life, tap a chip if it\'s wrong.'); },
      onError: function (e) { ocrStatus('Date reader couldn\'t start in this browser — using the usual shelf life. Check your connection and try again. (' + (e && e.message ? e.message : 'unknown error') + ')'); }
    });
  }
  $('ocrDateBtn').addEventListener('click', function () {
    if (ocrRunning) return;
    captureVideoFrame().then(function (frame) {
      if (frame) { runOcr(frame); return; }
      // No live camera — open the camera app directly (v1.3.5: the
      // old hidden file input opened the gallery instead).
      ocrStatus('Take a close photo of the printed date…');
      takePhotoWithCamera('CAMERA', $('ocrPhotoInput'), function (blob) { runOcr(blob); });
    });
  });
  $('ocrPhotoInput').addEventListener('change', function () {
    var f = $('ocrPhotoInput').files && $('ocrPhotoInput').files[0];
    $('ocrPhotoInput').value = '';
    if (f) runOcr(f);
  });

  /* ---------- standalone date reader (v1.3.5, Scan hub) ----------
     The date OCR used to live only inside the scan form (after a
     barcode) and the wizard. The Scan hub now has its own "Scan a
     date" sub-tile: take a photo of a printed BEST BY / USE BY date
     and it reads it. If the scan form is open, the date fills in
     there too (applyPrintedDate); otherwise it just shows the date,
     and the user can tap a candidate to use it. Camera plugin first, file
     input as fallback — same fix as the receipt photo. */
  function runStandaloneDate(image) {
    var stEl = $('dateStatus');
    function setSt(m) { if (stEl) stEl.textContent = m; }
    runOcrDate(image, { statusEl: stEl }, {
      onFound: function (c, ctx) {
        setSt('Found: ' + (c.keyword ? c.keyword + ' ' : '') + c.display + '.');
        var box = $('dateCandidates'); if (box) box.innerHTML = '';
        try { if ($('scanForm') && !$('scanForm').classList.contains('hidden')) applyPrintedDate(c, ctx); } catch (e) {}
      },
      onMultiple: function (found, ctx) {
        setSt('Found more than one date — tap the right one:');
        var box = $('dateCandidates');
        if (!box) return;
        box.innerHTML = '';
        found.forEach(function (c) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'chipbtn';
          b.textContent = c.display + (c.keyword ? ' (' + c.keyword + ')' : '');
          b.addEventListener('click', function () {
            setSt('Found: ' + (c.keyword ? c.keyword + ' ' : '') + c.display + '.');
            box.innerHTML = '';
            try { if ($('scanForm') && !$('scanForm').classList.contains('hidden')) applyPrintedDate(c, ctx); } catch (e) {}
          });
          box.appendChild(b);
        });
      },
      onNone: function () { setSt('Couldn\'t read a date — try closer, flatter, in good light.'); },
      onError: function (e) { setSt('Date reader couldn\'t start in this browser. Check your connection and try again. (' + (e && e.message ? e.message : 'unknown error') + ')'); }
    });
  }
  var datePhotoBtn = $('datePhotoBtn');
  if (datePhotoBtn) datePhotoBtn.addEventListener('click', function () {
    takePhotoWithCamera('CAMERA', $('datePhotoInput'), function (blob) { runStandaloneDate(blob); });
  });
  var datePickBtn = $('datePickBtn');
  if (datePickBtn) datePickBtn.addEventListener('click', function () {
    takePhotoWithCamera('PHOTOS', $('datePickInput'), function (blob) { runStandaloneDate(blob); });
  });
  ['datePhotoInput', 'datePickInput'].forEach(function (id) {
    var input = $(id);
    if (!input) return;
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      input.value = '';
      if (f) runStandaloneDate(f);
    });
  });

  /* ---------- best-before-date learning (v1.3 BBD) ----------
     bbdHint on a product: { label, zone, location, count, source }.
     label = the words near the date (BEST BY…), zone = where in the
     photo it was (top right…), location = the user's one-tap answer to
     "where was it?" (top flap / lid / bottom / side / near the barcode).
     Barcode-level first; a brand-level map (bbdBrand, keyed by the first
     word of the name) is the fallback for products never scanned before.
     A hint is a suggestion, never a lock: the hinted zone is tried
     first, one miss falls back to a full scan, and a new confirmed
     spot overwrites the old hint. */
  function brandKey(name) {
    var w = String(name || '').trim().split(/\s+/)[0] || '';
    w = w.replace(/[^A-Za-z]/g, '').toLowerCase();
    return w.length >= 2 ? w : null;
  }
  function currentBbdHint() {
    var code = normCode($('fBarcode').value);
    var prod = formProd || products[code] || null;
    if (prod && prod.bbdHint) return { hint: prod.bbdHint, level: 'product' };
    var bk = brandKey($('fName').value);
    if (bk && bbdBrand[bk]) return { hint: bbdBrand[bk], level: 'brand', brand: bk };
    return null;
  }
  function describeBbdHint(h) {
    var bits = [];
    if (h.location) bits.push('on the ' + h.location);
    else if (h.zone) bits.push('in the ' + h.zone + ' of the photo');
    if (h.label && h.label !== 'printed date') bits.push('near ' + h.label);
    return bits.length ? bits.join(', ') : 'there';
  }
  function showBbdHintPrompt() {
    var found = currentBbdHint();
    var el = $('ocrStatus');
    if (!el || !found) return; // first time for this product: full scan, no prompt
    var h = found.hint;
    var who = found.level === 'brand' ? 'Other ' + (found.brand || 'same-brand') + ' items usually have the date ' : 'Last time the date was ';
    el.textContent = who + describeBbdHint(h) + ' — point the camera there.' + (h.count > 1 ? ' (found there ' + h.count + ' times)' : '');
  }
  function recordBbdHint(code, name, cand, zone, whereLabel) {
    if (!cand) return null;
    var hint = { label: cand.keyword || 'printed date', zone: zone || '', location: whereLabel || '', count: 1, source: 'printed' };
    if (code && products[code]) {
      var old = products[code].bbdHint;
      if (old && old.zone === hint.zone && old.label === hint.label) { hint.count = (old.count || 1) + 1; hint.location = whereLabel || old.location || ''; }
      products[code].bbdHint = hint;
      codeVariants(code).forEach(function (v) { if (v !== code && products[v]) products[v].bbdHint = hint; });
      saveAll();
    }
    var bk = brandKey(name);
    if (bk) {
      var ob = bbdBrand[bk];
      if (ob && ob.zone === hint.zone && ob.label === hint.label) { hint.count = Math.max(hint.count, (ob.count || 1) + 1); if (!hint.location) hint.location = ob.location || ''; }
      bbdBrand[bk] = { label: hint.label, zone: hint.zone, location: hint.location, count: hint.count, source: 'printed' };
      saveBbdBrand();
    }
    return hint;
  }
  var pendingBbd = null; // {cand, zone} waiting for the user's "where was it?" tap
  function showBbdWhere() {
    var box = $('bbdWhere');
    if (box) box.classList.remove('hidden');
  }
  document.querySelectorAll('#bbdWhereChips .chipbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var where = btn.dataset.where || '';
      if (pendingBbd) {
        var code = normCode($('fBarcode').value);
        recordBbdHint(code, $('fName').value, pendingBbd.cand, pendingBbd.zone, where);
        pendingBbd = null;
      }
      var box = $('bbdWhere');
      if (box) box.classList.add('hidden');
      ocrStatus('Noted — next time I\'ll point you to the ' + where + '.');
    });
  });

  /* ---------- Capacitor Camera plugin (v1.3.5) ----------
     The hidden <input type="file" capture="environment"> trick does NOT
     open the camera in this Capacitor WebView — Android shows a chooser
     (gallery) instead. That was the receipt-photo bug, and the same
     pattern was in the date-OCR photo and the wizard date photo.
     Fix: @capacitor/camera (installed 7.0.5, wired by `npx cap sync`).
     Camera.getPhoto({ source: 'CAMERA' }) opens the camera app
     directly; source 'PHOTOS' opens the gallery on purpose. The
     native plugin requests the CAMERA permission itself. resultType
     'base64' gives us a Blob in JS (no file:// URI / FileProvider
     dance for Tesseract). If the plugin is missing (e.g. running in
     a plain browser), the caller falls back to the hidden file input. */
  var CapCamera = null;
  try { CapCamera = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera) || null; } catch (e) {}
  function cameraPhotoBlob(source) {
    return new Promise(function (resolve) {
      if (!CapCamera || !CapCamera.getPhoto) { resolve(null); return; }
      try {
        CapCamera.getPhoto({ quality: 90, allowEditing: false, resultType: 'base64', source: source || 'CAMERA' }).then(function (photo) {
          var b64 = photo && photo.base64String;
          if (!b64) { resolve(null); return; }
          try {
            var bin = atob(b64), arr = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            resolve(new Blob([arr], { type: 'image/jpeg' }));
          } catch (e) { resolve(null); }
        }).catch(function () { resolve(null); });
      } catch (e) { resolve(null); }
    });
  }
  // Try the real camera first; if it gives nothing (no plugin / user
  // backed out), fall back to the hidden file input the caller passes.
  function takePhotoWithCamera(source, fallbackInput, onBlob) {
    if (CapCamera && CapCamera.getPhoto) {
      cameraPhotoBlob(source).then(function (blob) {
        if (blob) { try { onBlob(blob); } catch (e) {} }
        else if (fallbackInput) fallbackInput.click();
      });
      return true;
    }
    if (fallbackInput) fallbackInput.click();
    return false;
  }

  /* ---------- receipt scan + review wizard (v1.3 QOL) ----------
     Receipts are read with the same on-device Tesseract OCR as the
     date reader — nothing is sent anywhere. Lines are parsed into
     items (name + quantity, price stripped); totals, tax, payment and
     header lines are skipped and counted, never silently kept. A line
     that looks odd is kept as an "uncertain" item for the user to fix in the
     wizard, not dropped. */
  function titleCase(s) {
    return String(s || '').toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }
  function guessLocation(name) {
    var cat = matchCategory(name || '');
    if (!cat) return 'Fridge';
    if (cat.noExp) return 'Pantry';
    if (cat.label === 'ice cream' || cat.label === 'frozen food') return 'Freezer';
    return 'Fridge';
  }
  /* Receipt line parser (v1.3.5 rewrite — tested against the user's grocery receipt). Cub prints the 12-digit item
     code IN THE MIDDLE of the line ("SELECT WHOLE 041483022011 $5.29
     F") and splits names across two lines ("SELECT WHOLE" / "MILK",
     "SALTED BUTTER" / "QTRS", "PEPPERCN PK" / "TENDRL"). The old
     parser only stripped a trailing price and a LEADING code, so the
     code stayed in the name, and every continuation line ("MILK",
     "TOTS", "BUNS") became a bogus item of its own — while section
     headers ("GROCERY", "MEAT") did the same. It also only started
     parsing at a line ENDING in a price, so OCR junk after the price
     ("$5.29 | |") made whole photos lose their first items.
     New rules, in order per line:
     - totals/tax/payment end the list; discount lines (MEAT SVNGS
       -$21.00) and qty/weight lines ("2 @ $3.99", "2.119 lb @
       $5.99/lb") are never items — a "2 @ ..." line sets the
       previous item's qty to 2 instead.
     - a price is found ANYWHERE in the line ($5.29, $3,99 with an
       OCR comma, $5.29 F), a 12-13 digit code is stripped ANYWHERE
       in the line, and OCR digit confusions inside long digit runs
       (O->0, I/l/|->1) are fixed before either is read.
     - a line with no code and no price is a continuation ONLY if it
       is short (<=12 chars), letters/spaces only, and the previous
       line was a real item — it is JOINED to that item's name
       ("Select Whole" + "Milk"). Section headers (DAIRY, FROZEN
     FOODS, GROCERY, MEAT, PRODUCE…) are skipped, never joined.
     - a line that is neither an item nor a clean continuation is
       skipped, not kept as an "uncertain" item — the wizard is for
       fixing real items, not OCR garbage. */
  /* ---------- receipt shorthand (v1.4.1) ----------
     Cub receipts are shorthand: "LF CRMY STRWBY YOG" is Low Fat Creamy
     Strawberry Yogurt. This dictionary expands it word by word, whole
     words only, so it never mangles a real word. It is a GUESS, not a
     fact: the wizard shows the shorthand AND the guess and asks the user to
     confirm (see the wizard clarification step), and ambiguous words
     (PK = pork or pack) are flagged, never guessed silently. Once the user
     confirms a shorthand once, the mapping is learned (shorthandMap)
     and pre-filled next time — still one tap to confirm. */
  var RECEIPT_SHORT = {
    WHL: 'whole', LF: 'low fat', FF: 'fat free', CRMY: 'creamy',
    STRWBY: 'strawberry', STRWBRY: 'strawberry', YOG: 'yogurt',
    'H/D': 'hot dog', BNS: 'buns', BUN: 'bun', TENDRL: 'tenderloin',
    TENDR: 'tenderloin', PEPPERCN: 'peppercorn', QTRS: 'quarters',
    QTR: 'quarter', CHED: 'cheddar', CHDR: 'cheddar', GRLC: 'garlic',
    GNGR: 'ginger', PRK: 'pork', CKN: 'chicken', WHI: 'white',
    WHT: 'white', BRD: 'bread', SNK: 'snack', DEBBI: 'debbie',
    BLND: 'blend', CALIFRNIA: 'california', VEG: 'vegetables',
    TATER: 'tater', JMB: 'jumbo', LLD: 'lakeland', SLCD: 'sliced',
    // Frequent OCR misreads of the words above (Tesseract on a curved
    // receipt reads R as M, Q as T): same expansions, still confirmed
    // in the wizard, never saved silently.
    CEMY: 'creamy', STRUBY: 'strawberry', TRS: 'quarters'
  };
  // Words the dictionary cannot settle on its own — the wizard must
  // flag these specifically and ask. PK with a number before it is a
  // pack ("24 PK"); without one it is pork ("PEPPERCN PK TENDRL").
  function expandReceiptShorthand(name) {
    var out = { text: String(name || ''), hasShort: false, ambiguous: [] };
    if (!name) return out;
    var words = String(name).split(/\s+/);
    var expanded = words.map(function (w, i) {
      var up = w.toUpperCase().replace(/[^A-Z0-9\/]/g, '');
      if (up === 'PK') {
        var prev = (words[i - 1] || '').toUpperCase();
        if (/^\d+$/.test(prev)) return 'pack';
        out.hasShort = true;
        out.ambiguous.push({ word: 'PK', options: ['pork', 'pack'], note: 'PK could be pork or pack' });
        return 'pork';
      }
      if (up === 'H/D') {
        out.hasShort = true;
        out.ambiguous.push({ word: 'H/D', options: ['hot dog'], note: 'H/D is hot dog — check it, it can be misread' });
        return 'hot dog';
      }
      if (RECEIPT_SHORT[up]) { out.hasShort = true; return RECEIPT_SHORT[up]; }
      // "12CT" / "6P" — a count stuck to the number.
      var cm = up.match(/^(\d+)(CT|COUNT|PK)$/);
      if (cm) { out.hasShort = true; return cm[1] + ' count'; }
      var pm = up.match(/^(\d+)P$/);
      if (pm) { out.hasShort = true; return pm[1] + ' pack'; }
      return w;
    });
    out.text = titleCase(expanded.join(' ').replace(/\s+/g, ' ').trim());
    return out;
  }
  // Learned shorthand: the user confirmed "LF CRMY STRWBY YOG" = "Low Fat
  // Creamy Strawberry Yogurt" once, so next time it pre-fills that
  // (still one tap to confirm in the wizard). Saved on device and in
  // backups (v4).
  var SHORTHAND_KEY = 'shorthand.v1';
  var shorthandMap = load(SHORTHAND_KEY, {});
  function saveShorthand() { save(SHORTHAND_KEY, shorthandMap); }
  function recordShorthand(shortName, confirmedName) {
    var k = String(shortName || '').toUpperCase().replace(/\s+/g, ' ').trim();
    var v = String(confirmedName || '').trim();
    if (!k || !v || k === v.toUpperCase()) return;
    shorthandMap[k] = v;
    saveShorthand();
  }
  var RECEIPT_SECTIONS = ['DAIRY', 'FROZEN FOODS', 'FROZEN FOOD', 'GROCERY', 'MEAT', 'PRODUCE', 'DELI', 'BAKERY', 'SEAFOOD', 'HOUSEHOLD', 'HEALTH', 'BEAUTY', 'CANDY', 'SNACKS', 'GENERAL MERCHANDISE'];
  function receiptDigitFix(line) {
    return String(line || '').replace(/[0-9OIl|]{8,}/g, function (tok) {
      return tok.replace(/O/g, '0').replace(/[Il|]/g, '1');
    });
  }
  function parseReceiptLines(rawText) {
    var items = [], skipped = 0, uncertain = 0;
    if (!rawText) return { items: items, skipped: skipped, uncertain: uncertain };
    var lines = String(rawText).split(/\r?\n/);
    var seen = {};
    var started = false; // header is over once a section or an item line is seen
    var ended = false; // stop at the totals: everything after is footer/payment
    var lastItem = null;
    lines.forEach(function (rawLine) {
      var line = receiptDigitFix(String(rawLine || '').trim());
      if (!line) return;
      if (ended) { skipped++; return; }
      var up = line.toUpperCase().replace(/\s+/g, ' ').trim();
      // Totals / tax / payment end the item list.
      if (/(GRAND TOTAL|AMOUNT DUE|BALANCE DUE|CHANGE DUE)\b/.test(up) || /^(TOTAL|SUBTOTAL|MN STATE TAX|SCOTT CNTY TAX|METRO.*TAX|TAX)\b/.test(up)) { ended = true; skipped++; return; }
      // Discount / savings lines are never items (MEAT SVNGS -$21.00).
      if (/SVNGS|SAVINGS|COUPON/.test(up) || /-\s*\$?\d/.test(line)) { skipped++; return; }
      // Qty / weight lines belong to the previous item, they are not items.
      // "2 @ $3.99" (2 of the wheat bread above it), "2.119 lb @ $5.99/lb".
      var qm = line.match(/^\s*(\d+)\s*@\s*\$?[\d.,]+/);
      if (qm) {
        if (lastItem) lastItem.qty = Math.max(lastItem.qty || 1, parseInt(qm[1], 10) || 1);
        skipped++; return;
      }
      if (/^\s*\d+(\.\d+)?\s*(LB|OZ|KG|G)\s*@/i.test(line)) { skipped++; return; }
      // Section headers: skipped, never joined to the previous item.
      var upClean = up.replace(/^[^A-Z]+/, '');
      if (RECEIPT_SECTIONS.indexOf(upClean) !== -1 || upClean === 'GROCER') { started = true; skipped++; return; }
      // Store header (before the first section/item): name, address,
      // phone, cashier, date — all skipped, never items.
      if (!started && /(CUB|SHAKOPEE|VIERLING|STORE DIRECTOR|CASHIER|PAUL BREITER|^\d{3}-\d{3}-\d{4}|^\d{1,2}\/\d{1,2}\/\d{2}\b)/i.test(line)) { skipped++; return; }
      // A line that is only a weight + price ("2.119 lb @ $5.99/lb",
      // OCR-mangled to "2,119 Lb /Ib $5.99" or "D No / Lb $5.99") is
      // not an item — it belongs to the spareribs line above it.
      if (/^\s*[\d.,]+\s*(LB|OZ|KG|G)\b/i.test(line)) { skipped++; return; }
      // Clean the line for matching: OCR junk chars, comma-as-decimal.
      var work = line.replace(/[|\[\]{}~`^]+/g, ' ').replace(/(\d),(\d{2})\b/g, '$1.$2').replace(/\s+/g, ' ').trim();
      // Price ANYWHERE in the line (Cub: "... $5.29 F", OCR may add junk after it).
      var price = null, pm = work.match(/\$?\s*(\d{1,3}\.\d{2})\s*[FT]?\b/i);
      if (pm) { price = pm[1]; work = (work.slice(0, pm.index) + ' ' + work.slice(pm.index + pm[0].length)).replace(/\s+/g, ' ').trim(); }
      // Item code ANYWHERE in the line (Cub puts it in the middle).
      // OCR mangles codes badly ("Oa1303024829", "N41303012031",
      // "O/0b40025848", "67605 7002359" split in two), so strip any
      // token that LOOKS like a mangled code: a pure digit run of
      // 9-14, or a 11-14 char token that is >=70% digit-like
      // (digits + O/I/l/U/N/B/S// — the usual OCR confusions).
      // The code itself is not needed — the name is what matters,
      // and the wizard lets the user fix a name; a code left in the name
      // is what made the old parser's output unreadable.
      // v1.4.1: the code is KEPT, not thrown away — it is the item's
      // barcode/UPC, used after parsing to look the product up (local
      // DB, then Open*Facts), which resolves the shorthand for free.
      // A code can be one 9-14 digit token, two split tokens ("67605
      // 7002359"), or one OCR-mangled token (O/I misread as digits).
      var cm = null, codeParts = [];
      work = work.split(' ').map(function (tok) {
        if (/^\d{9,14}$/.test(tok)) { cm = tok; codeParts.push(tok); return ''; }
        if (price && /^\d{5,8}$/.test(tok)) { cm = tok; codeParts.push(tok); return ''; } // split code: "67605 7002359"
        if (tok.length >= 11) {
          var dig = tok.replace(/[^0-9OIl\/UBNnSs]/g, '').length;
          if (dig / tok.length >= 0.7) {
            cm = tok;
            var fixed = tok.replace(/O/g, '0').replace(/[Il|]/g, '1');
            if (/^\d{12,13}$/.test(fixed)) codeParts.push(fixed);
            return '';
          }
        }
        return tok;
      }).join(' ').replace(/\s+/g, ' ').trim();
      var lineBarcode = '';
      if (codeParts.length) {
        var joined = codeParts.join('');
        if (/^\d{12,13}$/.test(joined)) lineBarcode = joined;
        else if (codeParts.length === 1 && /^\d{12,13}$/.test(codeParts[0])) lineBarcode = codeParts[0];
      }
      var isItem = !!(price || cm);
      if (isItem) {
        started = true;
        // Name: letters/digits/spaces and a few safe marks only; strip
        // stray leading/trailing junk OCR leaves behind ("_ CHEESE BREAI!").
        var name = work.replace(/[^A-Za-z0-9 %&\/\-.,]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[.\-, ]+/, '').replace(/[.\-, ]+$/, '');
        // A lone trailing F/T flag, or a trailing size, is not the name.
        // A lone trailing F/T flag ("$5.29 F", OCR "ft"), and lone
        // single-digit tokens left over from a split/mangled code,
        // are not part of the name.
        name = name.replace(/\.(?!\d)/g, '').replace(/\s+(f|t|ft|ff)$/i, '').replace(/\s+[A-Za-z]$/, '').replace(/\b\d\b/g, ' ').replace(/\s+/g, ' ').trim();
        // A weight-only remnant ("Lb", "D No", ",119 Lb /Ib") is not
        // an item: it has an lb/oz token and <=3 other letters.
        var restLetters = name.replace(/\b(LB|OZ|KG|G)\b/gi, '').replace(/[^A-Za-z]/g, '');
        if (restLetters.length < 2 || (/\b(LB|OZ|KG|G)\b/i.test(name) && restLetters.length <= 3)) { skipped++; return; }
        var letters = name.replace(/[^A-Za-z]/g, '');
        if (letters.length < 2 || name.length < 3) { skipped++; return; }
        if (/^(PLU|SKU|UPC|ITEM|QTY|PRICE|DEPT)\b/i.test(name)) { skipped++; return; }
        var clean = titleCase(name);
        var key = clean.toLowerCase();
        if (seen[key]) { seen[key].qty += 1; lastItem = seen[key]; return; }
        var item = { name: clean, qty: 1, price: price, barcode: lineBarcode, raw: String(rawLine || '').trim(), uncertain: false };
        if (!price) { item.uncertain = true; uncertain++; }
        seen[key] = item; items.push(item); lastItem = item;
        return;
      }
      // No code, no price: a clean short line is a continuation of the
      // previous item's name ("SELECT WHOLE" / "MILK", "PEPPERCN PK" /
      // "TENDRL", "100GRND IC BARS" / "6P"). Anything else is skipped.
      if (!started) { skipped++; return; }
      var cont = work.replace(/[^A-Za-z0-9 %&\/\-]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s+[A-Za-z]$/, '');
      if (lastItem && /^[A-Za-z0-9]{1,12}$/.test(cont) && /[A-Za-z]/.test(cont) && cont.toUpperCase() !== 'F' && cont.toUpperCase() !== 'T') {
        lastItem.name = titleCase((lastItem.name + ' ' + cont).trim());
        return;
      }
      skipped++;
    });
    // v1.4.1: shorthand guess, attached but NEVER silently applied —
    // the wizard asks the user to confirm it (see the clarification step).
    // lookupName is filled in later by lookupReceiptBarcodes().
    items.forEach(function (it) {
      it.shortName = it.name;
      var g = expandReceiptShorthand(it.name);
      it.nameGuess = g.hasShort ? g.text : null;
      it.ambiguous = g.ambiguous || [];
      it.lookupName = null;
      it.lookupSize = null;
    });
    return { items: items, skipped: skipped, uncertain: uncertain };
  }
  /* ---------- Native text reader: Google ML Kit (v1.4.1) ----------
     Same logic as the v1.4.0 barcode scanner, applied to reading text:
     the receipt and the printed best-by date used to be read by
     Tesseract.js in the WebView — slow, and it misspelled names on
     the user's Cub receipt ("Yalted Butter", "Ore-Ida Jater") and misread
     prices ("$3.99" → "$9.99"). ML Kit Text Recognition is native,
     on-device, offline, and fast — it is what made the barcode scan
     "way faster". There is NO Capacitor 7 npm plugin for it
     (@capacitor-mlkit/text-recognition was first published at 8.1.0,
     peer @capacitor/core >= 8), and upgrading the whole app to
     Capacitor 8 would risk the barcode scanner the user just confirmed
     works — so the app talks to Google's own SDK directly through a
     hand-written ~90-line native plugin (TextRecognitionPlugin.java,
     registered in MainActivity), using com.google.mlkit:text-
     recognition 16.0.1 (Latin, bundled model). ML Kit first; if it
     is missing, returns nothing, or finds too little text, the
     bundled Tesseract runs as before — same pattern as v1.4.0, never
     silently fail. ML Kit cannot run in the Node harness (native
     Android only), so its accuracy on the user's receipt is UNTESTED here
     and is marked as such in the README. */
  var MlKitText = null;
  try { MlKitText = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PantryTextRecognition) || null; } catch (e) {}
  function mlKitTextAvailable() {
    try { return !!(MlKitText && MlKitText.recognize && window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android'); } catch (e) { return false; }
  }
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      try {
        var r = new FileReader();
        r.onload = function () { resolve(String(r.result || '').split(',')[1] || ''); };
        r.onerror = function () { reject(new Error('Could not read photo')); };
        r.readAsDataURL(blob);
      } catch (e) { reject(e); }
    });
  }
  // Returns { text, lines, words, w, h, engine } — words carry the
  // ML Kit line boxes in image pixels, in the same {text, bbox}
  // shape as Tesseract's words, so dateZoneFromWords works unchanged.
  function recognizeTextMlKit(blob) {
    return blobToBase64(blob).then(function (b64) {
      return MlKitText.recognize({ base64: b64 });
    }).then(function (ret) {
      var lines = [], words = [];
      (ret.blocks || []).forEach(function (b) {
        (b.lines || []).forEach(function (l) {
          lines.push(l.text || '');
          if (l.bbox) words.push({ text: l.text || '', bbox: { x0: l.bbox.x0, y0: l.bbox.y0, x1: l.bbox.x1, y1: l.bbox.y1 } });
        });
      });
      return { text: lines.join('\n'), lines: lines, words: words, w: ret.width || 0, h: ret.height || 0, engine: 'mlkit' };
    });
  }
  var receiptItemsAccum = []; // items found so far (long receipts: two half-photos add up)
  // Receipt barcode lookup (v1.4.1): same databases as a barcode
  // scan, but token-free (lookupBarcode's shared token would cancel
  // parallel calls). Local DB first, then the Open*Facts databases
  // in parallel across the code's variants, then UPCitemdb. Returns
  // a Promise of {name, size, source} or null — never throws.
  function lookupProductCode(code) {
    var variants = codeVariants(code);
    var local = null;
    variants.forEach(function (v) { if (!local && products[v]) local = { name: products[v].name, size: products[v].size || '', source: 'your products' }; });
    if (local) return Promise.resolve(local);
    var tries = [];
    variants.forEach(function (v) {
      OFF_SOURCES.forEach(function (s) {
        tries.push(fetchJson('https://' + s.host + '/api/v2/product/' + encodeURIComponent(v) + '.json?' + OFF_FIELDS, 5000)
          .then(function (j) { var h = parseOffProduct(j); return h ? { name: h.name, size: h.size, source: s.label } : null; }));
      });
    });
    return firstHit(tries, 5500).then(function (hit) {
      if (hit) return hit;
      // Last try: UPCitemdb, first variant only (trial endpoint).
      return fetchJson('https://api.upcitemdb.com/prod/trial/lookup?upc=' + encodeURIComponent(variants[0]), 3500)
        .then(function (j) { var h = parseUpcItem(j); return h ? { name: h.name, size: h.size, source: 'UPCitemdb' } : null; });
    });
  }
  // For every receipt item that kept a barcode, look it up (4 at a
  // time so the phone isn't hammered) and attach the found name as
  // lookupName. A hit resolves the shorthand for free; a miss just
  // leaves the wizard clarification to do it.
  function lookupReceiptBarcodes(parsed) {
    var todo = parsed.items.filter(function (it) { return it.barcode; }).slice(0, 12);
    if (!todo.length) return Promise.resolve();
    var i = 0, running = 0;
    return new Promise(function (resolve) {
      function next() {
        if (i >= todo.length && running === 0) { resolve(); return; }
        while (running < 4 && i < todo.length) {
          running++;
          (function (it) {
            lookupProductCode(it.barcode).then(function (hit) {
              if (hit) { it.lookupName = hit.name; if (hit.size) it.lookupSize = hit.size; }
            }).catch(function () {}).then(function () { running--; next(); });
          })(todo[i++]);
        }
      }
      next();
    });
  }
  function runReceiptOcr(file) {
    var st = $('receiptStatus');
    function setStatus(m) { if (st) st.textContent = m; }
    if (ocrRunning) { setStatus('Already reading something — wait a second.'); return; }
    ocrRunning = true; ocrProgressEl = st;
    // v1.4.1: ML Kit reads the receipt first (fast, native). If it
    // is missing or finds too little text, Tesseract runs as before.
    function viaTesseract() {
      setStatus('Reading the receipt in this browser… (first time takes a few seconds while the OCR reader downloads)');
      return getOcrWorker().then(function (wk) {
        return Promise.resolve().then(function () {
          return wk.setParameters ? wk.setParameters({ tessedit_pageseg_mode: '6' }) : null;
        }).catch(function () {}).then(function () { return wk.recognize(file); });
      }).then(function (res) { return (res && res.data && res.data.text) || ''; });
    }
    function viaMlKit() {
      setStatus('Reading the receipt in this browser…');
      return recognizeTextMlKit(file).then(function (r) {
        if (!r.text || r.text.trim().length < 20) throw new Error('fast reader found too little text');
        return r.text;
      });
    }
    var read = mlKitTextAvailable()
      ? viaMlKit().catch(function () { return viaTesseract(); })
      : viaTesseract();
    read.then(function (text) {
      var parsed = parseReceiptLines(text);
      setStatus('Found ' + parsed.items.length + ' item(s) — looking up their barcodes…');
      return lookupReceiptBarcodes(parsed).then(function () { return parsed; });
    }).then(function (parsed) {
      ocrRunning = false; ocrProgressEl = null;
      showReceiptResult(parsed);
    }).catch(function (e) {
      ocrRunning = false; ocrProgressEl = null;
      setStatus('Couldn\'t read the receipt — try a brighter, flatter photo. (' + (e && e.message ? e.message : 'unknown error') + ')');
    });
  }
  function showReceiptResult(parsed) {
    var st = $('receiptStatus');
    var box = $('receiptLines');
    // Accumulate: a long receipt photographed in two overlapping
    // halves adds its items to the same list (deduped by name).
    var added = 0;
    parsed.items.forEach(function (it) {
      var key = it.name.toLowerCase();
      var ex = receiptItemsAccum.find(function (x) { return x.name.toLowerCase() === key; });
      if (ex) { ex.qty = Math.max(ex.qty || 1, it.qty || 1); }
      else { receiptItemsAccum.push(it); added++; }
    });
    var total = receiptItemsAccum.length;
    if (!total) {
      if (st) st.textContent = 'Couldn\'t pick any items out of that photo — try again closer, flatter, and in good light. (Skipped ' + parsed.skipped + ' non-item lines.)';
      if (box) box.innerHTML = '';
      return;
    }
    var unc = receiptItemsAccum.filter(function (x) { return x.uncertain; }).length;
    if (st) st.textContent = 'Found ' + added + ' new item(s) — ' + total + ' total so far' + (unc ? ' — ' + unc + ' line(s) weren\'t clear, check them in the review' : '') + '. For a long receipt, photograph the other half to add more, or Review to check the dates.';
    if (box) {
      box.innerHTML = '<div class="card"><h3>Items found (' + total + ')</h3>' +
        receiptItemsAccum.map(function (it) {
          return '<p>' + (it.qty > 1 ? it.qty + '× ' : '') + '<b>' + esc(it.name) + '</b>' +
            (it.price ? ' — $' + esc(it.price) : '') +
            (it.barcode ? ' <span class="muted small">· ' + esc(it.barcode) + '</span>' : '') +
            (it.lookupName ? ' <span class="chip chip-green">barcode says ' + esc(it.lookupName) + '</span>' : '') +
            (it.uncertain ? ' <span class="chip chip-amber">check this one</span>' : '') + '</p>';
        }).join('') +
        '<button id="receiptReviewBtn" class="btn primary block">✓ Review ' + total + ' items — check the dates</button>' +
        '<button id="receiptClearBtn" class="btn block">Clear these items</button></div>';
      var btn = $('receiptReviewBtn');
      if (btn) btn.addEventListener('click', function () { startWizard(receiptItemsAccum.slice()); });
      var clr = $('receiptClearBtn');
      if (clr) clr.addEventListener('click', function () {
        receiptItemsAccum = [];
        if (st) st.textContent = 'Cleared — photograph a receipt to start again.';
        if (box) box.innerHTML = '';
      });
    }
  }
  // Photograph = the camera app directly (v1.3.5: the old hidden
  // file input opened the gallery instead). Choose a photo = gallery
  // on purpose. Either falls back to the file input if the plugin
  // is missing.
  $('receiptPhotoBtn').addEventListener('click', function () {
    takePhotoWithCamera('CAMERA', $('receiptPhotoInput'), function (blob) { runReceiptOcr(blob); });
  });
  $('receiptPickBtn').addEventListener('click', function () {
    takePhotoWithCamera('PHOTOS', $('receiptPickInput'), function (blob) { runReceiptOcr(blob); });
  });
  function receiptFilePicked(input) {
    var f = input.files && input.files[0];
    input.value = '';
    if (f) runReceiptOcr(f);
  }
  $('receiptPhotoInput').addEventListener('change', function () { receiptFilePicked($('receiptPhotoInput')); });
  $('receiptPickInput').addEventListener('change', function () { receiptFilePicked($('receiptPickInput')); });

  /* ---------- review wizard (v1.3 QOL) ----------
     One item at a time: name, location, date (prominent, with chips),
     and a "Scan the date / lot" button that reads the printed date for
     THAT item. Lot-code dates count only if they parse unambiguously
     as a date — the date parser only accepts clear date patterns, so a
     lot code that isn't a date is ignored and the table date stands. */
  var wizItems = [], wizIndex = 0, wizAdded = 0, wizSkipped = 0, wizPrinted = false, wizTouched = false, wizOcrGo = null;
  function wizardItemFromReceipt(r) {
    var loc = guessLocation(r.name);
    var info = expiryInfo(null, loc, r.name, '');
    // v1.4.1: shorthand is a GUESS to confirm, never a silent rename.
    // learned = the user confirmed this shorthand before; lookupName = the
    // receipt barcode looked the product up; nameGuess = dictionary
    // expansion. The clarification card in renderWizardStep shows
    // whichever of these exist and asks the user to pick.
    var shortKey = String(r.name || '').toUpperCase().replace(/\s+/g, ' ').trim();
    var learned = shorthandMap[shortKey] || null;
    var guess = expandReceiptShorthand(r.name);
    var units = guessUnits(r.name, '');
    if (r.barcode && products[r.barcode] && products[r.barcode].units) units = products[r.barcode].units;
    return { name: learned || r.name, size: r.lookupSize || '', qty: r.qty || 1, units: units, unitsLeft: units, loc: loc, exp: info.exp, noExp: info.noExp, printed: false, barcode: r.barcode || '', shortName: r.name, nameGuess: guess.hasShort ? guess.text : null, ambiguous: guess.ambiguous || [], lookupName: r.lookupName || null, learnedName: learned, clarified: false };
  }
  function startWizard(receiptItems) {
    wizItems = (receiptItems || []).map(wizardItemFromReceipt);
    wizIndex = 0; wizAdded = 0; wizSkipped = 0;
    var done = $('wizDone'); if (done) done.classList.add('hidden');
    var body = $('wizBody'); if (body) body.classList.remove('hidden');
    showTab('wizard');
    renderWizardStep();
  }
  function wizSetNote(info) {
    var el = $('wizExpNote');
    if (!el) return;
    if (info.noExp) el.textContent = 'Auto-set: ' + info.label + '. No date needed.';
    else el.textContent = 'Auto-set: ' + info.label + ' (use by ' + info.exp + '). Change it below only if that is wrong.';
  }
  function renderWizardStep() {
    var title = $('wizTitle'), step = $('wizStep'), body = $('wizBody');
    if (wizIndex >= wizItems.length) {
      if (title) title.textContent = 'Check your items';
      if (step) step.textContent = '';
      if (body) body.classList.add('hidden');
      var done = $('wizDone');
      if (done) {
        done.classList.remove('hidden');
        var dt = $('wizDoneText');
        if (dt) dt.textContent = 'All done — ' + wizAdded + ' added, ' + wizSkipped + ' skipped.';
      }
      refreshLists();
      return;
    }
    var it = wizItems[wizIndex];
    wizPrinted = !!it.printed; wizTouched = false;
    if (title) title.textContent = 'Check your items';
    if (step) step.textContent = 'Item ' + (wizIndex + 1) + ' of ' + wizItems.length + ' — the date is the thing to check.';
    var info = expiryInfo(null, it.loc, it.name, '');
    if (!wizPrinted) { it.exp = info.exp; it.noExp = info.noExp; }
    // v1.4.1 clarification card: the receipt's shorthand is shown
    // next to what it might mean, and the user confirms or fixes it. The
    // lookup name (from the receipt barcode) and the dictionary
    // expansion are both offered when they disagree — the app never
    // silently picks one. Nothing here is saved until Confirm below.
    function normName(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
    var clarHtml = '';
    if (it.shortName && (it.lookupName || it.nameGuess || it.learnedName) && !it.clarified) {
      var agree = it.lookupName && it.nameGuess && normName(it.lookupName) === normName(it.nameGuess);
      clarHtml = '<div id="wizClarify" class="card" style="border:2px solid var(--hatch-widget-accent, #2e7d32)">' +
        '<p><b>Receipt said:</b> ' + esc(it.shortName) + (it.barcode ? ' <span class="muted small">· ' + esc(it.barcode) + '</span>' : '') + '</p>';
      if (it.learnedName) {
        clarHtml += '<p>Last time you said this was <b>' + esc(it.learnedName) + '</b>.</p>' +
          '<div class="row"><button type="button" id="wizClarYes" class="btn primary">✓ Yes, that again</button></div>';
      } else if (it.lookupName && it.nameGuess && !agree) {
        clarHtml += '<p>Barcode says: <b>' + esc(it.lookupName) + '</b></p>' +
          '<p>Shorthand expands to: <b>' + esc(it.nameGuess) + '</b></p>' +
          '<p class="muted small">They disagree — which one is it?</p>' +
          '<div class="row wrap"><button type="button" id="wizUseLookup" class="btn primary">Use the barcode name</button>' +
          '<button type="button" id="wizUseGuess" class="btn">Use the expanded name</button></div>';
      } else if (it.lookupName) {
        clarHtml += '<p>Barcode says: <b>' + esc(it.lookupName) + '</b> — is this right?</p>' +
          '<div class="row"><button type="button" id="wizUseLookup" class="btn primary">✓ Yes, use that name</button></div>';
      } else if (it.nameGuess) {
        clarHtml += '<p>Did you mean: <b>' + esc(it.nameGuess) + '</b>?</p>' +
          '<div class="row"><button type="button" id="wizUseGuess" class="btn primary">✓ Yes, that\'s it</button></div>';
      }
      (it.ambiguous || []).forEach(function (a) {
        clarHtml += '<p><span class="chip chip-amber">Check: ' + esc(a.note || (a.word + ' is ambiguous')) + '</span></p>';
      });
      clarHtml += '<p class="muted small">Tap to use a suggestion, or just fix the name below — nothing is saved until you tap Confirm &amp; next.</p>' +
        '<div class="row"><button type="button" id="wizEditNameBtn" class="btn">✏️ Edit the name</button></div></div>';
    }
    if (body) {
      body.innerHTML =
        clarHtml +
        '<label>Item name <input id="wizName" value="' + esc(it.name) + '"></label>' +
        '<label>Quantity <input id="wizQty" type="number" min="1" value="' + (it.qty || 1) + '"></label>' +
        '<label>Units in this package <input id="wizUnits" type="number" min="1" value="' + (it.units || 1) + '"></label>' +
        '<p class="muted small">Quantity is how many packages; units is how many are inside one package (a 6-pack is 6). "Use one" takes one unit out, not the whole package.</p>' +
        '<label>Where does it go? <select id="wizLoc">' +
        allLocations().map(function (l) { return '<option' + (l.name === it.loc ? ' selected' : '') + '>' + l.name + '</option>'; }).join('') +
        '</select></label>' +
        '<label>Use by — check this date <input id="wizExp" type="date" value="' + esc(it.exp || '') + '"></label>' +
        '<p id="wizExpNote" class="muted small"></p>' +
        '<div class="row wrap chips-row" id="wizChips">' +
        '<button type="button" class="chipbtn" data-days="3">+3 days</button>' +
        '<button type="button" class="chipbtn" data-days="7">+1 week</button>' +
        '<button type="button" class="chipbtn" data-days="14">+2 weeks</button>' +
        '<button type="button" class="chipbtn" data-days="30">+1 month</button>' +
        '<button type="button" class="chipbtn" data-noexp="1">No expiry</button>' +
        '</div>' +
        '<div class="row"><button type="button" id="wizOcrBtn" class="btn block">📅 Scan the date / lot on the package</button></div>' +
        '<p class="muted small">Point the camera at the printed BEST BY / USE BY date (or the lot code — if it holds a clear date, that counts; if not, the date above stands).</p>' +
        '<p id="wizBbd" class="muted small"></p>' +
        '<p id="wizOcrStatus" class="muted small"></p>' +
        '<div id="wizOcrCandidates" class="row wrap chips-row"></div>' +
        '<div class="row">' +
        '<button id="wizConfirmBtn" class="btn primary">✓ Confirm &amp; next</button>' +
        '<button id="wizSkipBtn" class="btn">Skip</button>' +
        '<button id="wizEditBtn" class="btn">✏️ Edit</button>' +
        '</div>';
      wizSetNote(info);
      var bk = brandKey(it.name);
      var bh = bk && bbdBrand[bk];
      var bbdEl = $('wizBbd');
      if (bbdEl && bh) bbdEl.textContent = 'Tip: other ' + bk + ' items usually have the date ' + describeBbdHint(bh) + ' — point the camera there.';
      // Clarification buttons: one tap fills the name field; the
      // item is still only saved when Confirm & next is tapped.
      function clarDone(name) {
        it.name = name; it.clarified = true;
        var nf = $('wizName'); if (nf) nf.value = name;
        var card = $('wizClarify'); if (card) card.style.display = 'none';
      }
      var cl = $('wizClarYes'); if (cl) cl.addEventListener('click', function () { clarDone(it.learnedName || it.name); });
      var ul = $('wizUseLookup'); if (ul) ul.addEventListener('click', function () { clarDone(it.lookupName); });
      var ug = $('wizUseGuess'); if (ug) ug.addEventListener('click', function () { clarDone(it.nameGuess); });
      var en = $('wizEditNameBtn'); if (en) en.addEventListener('click', function () { var n = $('wizName'); if (n) { n.focus(); n.select(); } });
      $('wizLoc').addEventListener('change', function () {
        it.loc = $('wizLoc').value;
        if (!wizTouched && !wizPrinted) {
          var ni = expiryInfo(null, it.loc, $('wizName').value, '');
          it.exp = ni.exp; it.noExp = ni.noExp;
          $('wizExp').value = ni.exp;
          wizSetNote(ni);
        }
      });
      $('wizName').addEventListener('change', function () {
        it.name = $('wizName').value.trim() || it.name;
        if (!wizTouched && !wizPrinted) {
          var ni2 = expiryInfo(null, it.loc, it.name, '');
          it.exp = ni2.exp; it.noExp = ni2.noExp;
          $('wizExp').value = ni2.exp;
          wizSetNote(ni2);
        }
      });
      $('wizExp').addEventListener('change', function () {
        wizTouched = true; wizPrinted = false;
        it.exp = $('wizExp').value; it.noExp = !it.exp;
      });
      $('wizChips').querySelectorAll('.chipbtn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          wizTouched = true; wizPrinted = false;
          if (btn.dataset.noexp) { it.noExp = true; it.exp = ''; $('wizExp').value = ''; wizSetNote({ noExp: true, label: 'no expiry' }); }
          else { var d = parseInt(btn.dataset.days, 10) || 7; it.noExp = false; it.exp = addDaysStr(d); $('wizExp').value = it.exp; wizSetNote({ noExp: false, exp: it.exp, label: 'about ' + d + ' days' }); }
        });
      });
      $('wizOcrBtn').addEventListener('click', function () {
        if (ocrRunning) return;
        var hint = (bk && bbdBrand[bk]) || null;
        wizOcrGo = function (image) {
          runOcrDate(image, { statusEl: $('wizOcrStatus'), hint: hint }, {
            onFound: function (c, ctx) {
              wizPrinted = true; it.printed = true; it.exp = c.iso; it.noExp = false;
              $('wizExp').value = c.iso;
              wizSetNote({ noExp: false, exp: c.iso, label: 'printed date — ' + c.display });
              $('wizOcrStatus').textContent = 'Found: ' + (c.keyword ? c.keyword + ' ' : '') + c.display + ' — date filled in.';
              $('wizOcrCandidates').innerHTML = '';
              recordBbdHint('', it.name, c, (ctx && ctx.zone) || '', '');
            },
            onMultiple: function (found, ctx) {
              $('wizOcrStatus').textContent = 'Found more than one date — tap the right one:';
              var box = $('wizOcrCandidates');
              box.innerHTML = '';
              found.forEach(function (c) {
                var b = document.createElement('button');
                b.type = 'button'; b.className = 'chipbtn';
                b.textContent = c.display + (c.keyword ? ' (' + c.keyword + ')' : '');
                b.addEventListener('click', function () {
                  wizPrinted = true; it.printed = true; it.exp = c.iso; it.noExp = false;
                  $('wizExp').value = c.iso;
                  wizSetNote({ noExp: false, exp: c.iso, label: 'printed date — ' + c.display });
                  $('wizOcrStatus').textContent = 'Found: ' + c.display + ' — date filled in.';
                  $('wizOcrCandidates').innerHTML = '';
                  recordBbdHint('', it.name, c, (ctx && ctx.zone) || '', '');
                });
                box.appendChild(b);
              });
            },
            onNone: function () { $('wizOcrStatus').textContent = 'No date found in the photo or lot code — keeping the usual shelf life.'; },
            onError: function () { $('wizOcrStatus').textContent = 'Date reader couldn\'t start — keeping the usual shelf life.'; }
          });
        }
        captureVideoFrame().then(function (frame) {
          if (frame) { wizOcrGo(frame); return; }
          $('wizOcrStatus').textContent = 'Take a close photo of the printed date…';
          takePhotoWithCamera('CAMERA', $('wizPhotoInput'), function (blob) { wizOcrGo(blob); });
        });
      });
      $('wizConfirmBtn').addEventListener('click', function () {
        it.name = ($('wizName').value || '').trim() || it.name;
        it.qty = Math.max(1, parseInt($('wizQty').value, 10) || 1);
        it.units = Math.max(1, parseInt($('wizUnits').value, 10) || 1);
        it.loc = $('wizLoc').value;
        it.exp = $('wizExp').value || '';
        it.noExp = !it.exp;
        pantry.push({ id: Date.now() + '-' + Math.floor(Math.random() * 1000), barcode: it.barcode || '', name: it.name, size: it.size || '', qty: it.qty, units: it.units, unitsLeft: it.units, loc: it.loc, exp: it.exp, noExp: it.noExp, added: todayStr() });
        // v1.4.1: what the user confirmed is learned — the shorthand meaning
        // (so next time it pre-fills, still one tap to confirm) and
        // the barcode → product mapping (so the next receipt with the
        // same code, or a barcode scan of the same product, already
        // knows the name, the shorthand meaning and the units).
        if (it.shortName && it.name) recordShorthand(it.shortName, it.name);
        if (it.barcode) {
          var rec = products[it.barcode] || { name: it.name, size: it.size || '', shelf: it.loc, shelfDays: 5 };
          rec.name = it.name; rec.shelf = it.loc; rec.units = it.units;
          products[it.barcode] = rec;
        }
        wizAdded++;
        saveAll();
        wizIndex++;
        renderWizardStep();
      });
      $('wizSkipBtn').addEventListener('click', function () { wizSkipped++; wizIndex++; renderWizardStep(); });
      $('wizEditBtn').addEventListener('click', function () { var n = $('wizName'); if (n) { n.focus(); n.select(); } });
    }
  }
  $('wizHomeBtn').addEventListener('click', function () { showTab('home'); });
  $('wizPhotoInput').addEventListener('change', function () {
    var f = $('wizPhotoInput').files && $('wizPhotoInput').files[0];
    $('wizPhotoInput').value = '';
    if (f && wizOcrGo) wizOcrGo(f);
  });

  /* ---------- QR transfer: pantry to another phone (v1.4.1) ----------
     No cloud, no account, no upload: the sending phone turns its own
     backup JSON (v4 — pantry, products, locations, shopping list,
     shorthand mappings, tile order, theme) into QR codes on screen,
     and the receiving phone scans them with the same ML Kit scanner
     that reads barcodes (it already reads QR codes). The payload is
     the app's own backup format, so the import is exactly a backup
     restore: matching products overwrite in place, never duplicate.
     A QR code holds ~2,300 bytes at error level M; the backup is
     split into numbered 1,200-character chunks ("P1|2/4|...") so each
     code stays small and scannable, and codes can be scanned in any
     order. Nothing is imported until the user sees the preview and taps
     Confirm — never silent. */
  var TRANSFER_CHUNK = 1200;
  var receiveActive = false, receiveChunks = {}, receiveTotal = 0, receivePending = null;
  function makeTransferChunks(json) {
    var s = String(json || '');
    var n = Math.max(1, Math.ceil(s.length / TRANSFER_CHUNK));
    var out = [];
    for (var i = 0; i < n; i++) out.push('P1|' + (i + 1) + '/' + n + '|' + s.slice(i * TRANSFER_CHUNK, (i + 1) * TRANSFER_CHUNK));
    return out;
  }
  function parseTransferChunk(text) {
    var m = /^P1\|(\d+)\/(\d+)\|([\s\S]*)$/.exec(String(text || ''));
    if (!m) return null;
    return { index: parseInt(m[1], 10), total: parseInt(m[2], 10), chunk: m[3] };
  }
  function assembleTransferChunks(map, total) {
    var parts = [];
    for (var i = 1; i <= total; i++) { if (map[i] == null) return null; parts.push(map[i]); }
    return parts.join('');
  }
  function receiveStatus(m) { var el = $('receiveStatus'); if (el) el.textContent = m; }
  // --- sending side (Options) ---
  var shareChunks = [], shareIndex = 0;
  function renderShareCode() {
    var img = $('shareQrImg'), count = $('shareCount');
    if (!shareChunks.length) return;
    var chunk = shareChunks[shareIndex];
    try {
      var qr = qrcode(0, 'M');
      qr.addData(chunk);
      qr.make();
      if (img) img.src = qr.createDataURL(6, 8);
    } catch (e) {
      if (img) img.src = '';
      var st = $('shareStatus');
      if (st) st.textContent = 'Couldn\'t draw that code — try again.';
      return;
    }
    if (count) count.textContent = 'Code ' + (shareIndex + 1) + ' of ' + shareChunks.length + ' — scan them in any order on the other device.';
  }
  $('shareBtn').addEventListener('click', function () {
    var st = $('shareStatus');
    if (!window.qrcode) { if (st) st.textContent = 'The QR code library didn\'t load — reload the page and try again.'; return; }
    var json = JSON.stringify(buildBackup());
    shareChunks = makeTransferChunks(json);
    shareIndex = 0;
    var box = $('shareCodes');
    if (box) box.classList.remove('hidden');
    if (st) st.textContent = shareChunks.length === 1
      ? 'One code — point the other device\'s Pantry app or browser version (Scan → Receive) at it.'
      : 'This pantry is ' + shareChunks.length + ' codes — the other device scans them one at a time, in any order. Nothing is uploaded anywhere.';
    renderShareCode();
  });
  $('sharePrevBtn').addEventListener('click', function () {
    if (!shareChunks.length) return;
    shareIndex = (shareIndex - 1 + shareChunks.length) % shareChunks.length;
    renderShareCode();
  });
  $('shareNextBtn').addEventListener('click', function () {
    if (!shareChunks.length) return;
    shareIndex = (shareIndex + 1) % shareChunks.length;
    renderShareCode();
  });
  $('receiveGoBtn').addEventListener('click', function () { startReceiveScan(); });
  // --- receiving side (Scan → Receive) ---
  function startReceiveScan() {
    showTab('scan');
    showScanMode('receive');
    // Set AFTER showTab/showScanMode: showScanMode('hub') clears
    // receive mode, so setting it first would be undone.
    receiveActive = true;
    receiveStatus(receiveTotal
      ? ('Got ' + Object.keys(receiveChunks).length + ' of ' + receiveTotal + ' — tap "Scan a code" for the next one.')
      : 'Choose "Scan a code" and point the camera at the first QR code on the other device.');
    if (mlKitAvailable()) startMlKitScan();
    else startZxingCam();
  }
  $('receiveScanBtn').addEventListener('click', function () {
    receiveActive = true;
    if (mlKitAvailable()) startMlKitScan();
    else startZxingCam();
  });
  var receiveStopBtn = $('receiveStopBtn');
  if (receiveStopBtn) receiveStopBtn.addEventListener('click', function () {
    stopCam();
    receiveStatus('Camera is off. Choose “Scan a code” when you are ready.');
  });
  function resetReceive() {
    receiveActive = false; receiveChunks = {}; receiveTotal = 0; receivePending = null;
    var prev = $('receivePreview');
    if (prev) { prev.classList.add('hidden'); prev.innerHTML = ''; }
  }
  function handleTransferChunk(text) {
    var p = parseTransferChunk(text);
    if (!p) { receiveStatus('That is not a Pantry code — point the camera at one of the pantry QR codes.'); return; }
    if (receiveTotal && p.total !== receiveTotal) {
      receiveStatus('Those codes are from a different pantry — tap "Scan a code" and start over with one set.');
      return;
    }
    receiveTotal = p.total;
    if (receiveChunks[p.index]) { receiveStatus('Already got code ' + p.index + ' of ' + p.total + ' — scan a different one.'); return; }
    receiveChunks[p.index] = p.chunk;
    var got = Object.keys(receiveChunks).length;
    if (got < p.total) {
      receiveStatus('Got code ' + p.index + ' of ' + p.total + ' — ' + got + ' so far. Tap "Scan a code" for the next one.');
      return;
    }
    var json = assembleTransferChunks(receiveChunks, receiveTotal);
    var data = null;
    try { data = JSON.parse(json); } catch (e) { data = null; }
    if (!data || !Array.isArray(data.pantry) || typeof data.products !== 'object' || !data.products) {
      receiveStatus('The codes scanned but the data didn\'t come together — scan them again from the start.');
      receiveChunks = {}; receiveTotal = 0;
      return;
    }
    receivePending = json;
    var nProd = Object.keys(data.products).length;
    var nShop = Array.isArray(data.shopping) ? data.shopping.length : 0;
    var nLoc = Array.isArray(data.locations) ? data.locations.length : 0;
    receiveStatus('All ' + p.total + ' code(s) scanned — check the preview, then Confirm to import. Nothing is imported yet.');
    var prev = $('receivePreview');
    if (prev) {
      prev.classList.remove('hidden');
      prev.innerHTML = '<h3>Ready to import?</h3>' +
        '<p><b>' + data.pantry.length + '</b> pantry item(s), <b>' + nProd + '</b> remembered product(s)' +
        (nShop ? ', <b>' + nShop + '</b> shopping list item(s)' : '') +
        (nLoc ? ', <b>' + nLoc + '</b> custom place(s)' : '') + '.</p>' +
        '<p class="muted small">Importing works like a backup restore: items already here are kept unless the incoming version is newer, products update in place, nothing is duplicated.</p>' +
        '<div class="row"><button id="receiveConfirmBtn" class="btn primary">✓ Confirm — import it</button>' +
        '<button id="receiveCancelBtn" class="btn">Cancel</button></div>';
      $('receiveConfirmBtn').addEventListener('click', function () {
        var json2 = receivePending;
        resetReceive();
        importBackupText(json2);
        receiveStatus('Imported — check the Pantry tab.');
      });
      $('receiveCancelBtn').addEventListener('click', function () {
        resetReceive();
        receiveStatus('Cancelled — nothing was imported. Tap "Scan a code" to start over.');
      });
    }
  }
  // --- Options: tile order reset (v1.4.1) ---
  $('resetTilesBtn').addEventListener('click', function () {
    tileOrder = DEFAULT_TILE_ORDER.slice();
    sanitizeTileOrder();
    saveTileOrder();
    renderHome();
    var st = $('resetTilesStatus');
    if (st) st.textContent = 'Tiles are back to the default order.';
  });

  /* ---------- backup & restore (v1.3) ----------
     Export: one JSON file with the pantry + the product database.
     Download via a blob link (works in Chrome); the same JSON is also
     put in the text box below so it can be copied by hand if the
     download doesn't appear. Import: pick a backup file, or paste the
     text and tap import. Merge is safe: items already here are kept
     unless the backup has a newer/corrected version — the BACKUP WINS
     (v1.3.1 fix: importing a corrected backup used to do nothing for
     products that already existed, so typo'd names could never be
     fixed by re-importing). An import never deletes anything. */
  function buildBackup() {
    return { app: 'pantry', version: 4, exported: new Date().toISOString(), pantry: pantry, products: products, shopping: shopping, bbdBrand: bbdBrand, locations: customLocations, tileOrder: sanitizeTileOrder(), theme: currentTheme, shorthandMap: shorthandMap };
  }
  function importBackupText(text) {
    var statusEl = $('importStatus');
    var data;
    try { data = JSON.parse(text); } catch (e) {
      if (statusEl) statusEl.textContent = 'That doesn\'t look like a Pantry backup — check you copied the whole thing.';
      return;
    }
    if (!data || !Array.isArray(data.pantry) || typeof data.products !== 'object' || !data.products) {
      if (statusEl) statusEl.textContent = 'That file isn\'t a Pantry backup (no pantry list in it).';
      return;
    }
    var addedItems = 0, updatedItems = 0, addedProds = 0, updatedProds = 0;
    var pantryById = {};
    pantry.forEach(function (p, i) { pantryById[p.id] = i; });
    // v1.4.1: old backups have no units — a restored item is a
    // single unit (1 of 1) until the user says otherwise.
    function normItem(p) {
      if (!p) return p;
      p.qty = Math.max(1, parseInt(p.qty, 10) || 1);
      p.units = Math.max(1, parseInt(p.units, 10) || 1);
      var l = parseInt(p.unitsLeft, 10);
      p.unitsLeft = isNaN(l) ? p.units : Math.max(0, Math.min(p.units, l));
      return p;
    }
    data.pantry.forEach(function (p) {
      if (!p || !p.name) return;
      normItem(p);
      if (pantryById[p.id] == null) { pantry.push(p); pantryById[p.id] = pantry.length - 1; addedItems++; }
      else if (JSON.stringify(pantry[pantryById[p.id]]) !== JSON.stringify(p)) { pantry[pantryById[p.id]] = p; updatedItems++; }
    });
    Object.keys(data.products).forEach(function (code) {
      var incoming = data.products[code];
      if (!incoming || !incoming.name) return; // a backup entry with no name can't fix anything
      if (!products[code]) { products[code] = incoming; addedProds++; }
      else if (JSON.stringify(products[code]) !== JSON.stringify(incoming)) { products[code] = incoming; updatedProds++; }
    });
    var addedShop = 0;
    if (Array.isArray(data.shopping)) {
      data.shopping.forEach(function (s) {
        if (s && s.name && !shopping.some(function (x) { return String(x.name || '').toLowerCase() === String(s.name || '').toLowerCase(); })) { shopping.push(s); addedShop++; }
      });
      saveShopping();
    }
    if (data.bbdBrand && typeof data.bbdBrand === 'object') {
      Object.keys(data.bbdBrand).forEach(function (k) { if (!bbdBrand[k] || JSON.stringify(bbdBrand[k]) !== JSON.stringify(data.bbdBrand[k])) bbdBrand[k] = data.bbdBrand[k]; });
      saveBbdBrand();
    }
    // v1.3.2: custom locations + tile order. v2 backups have neither —
    // the built-ins and the default order stand, so v2 still imports.
    if (Array.isArray(data.locations)) {
      data.locations.forEach(function (l) {
        if (!l || !l.name || locByName(l.name)) return;
        customLocations.push({ name: String(l.name), icon: l.icon || '\uD83D\uDCE6', builtin: false });
      });
      saveLocations();
    }
    if (Array.isArray(data.tileOrder) && data.tileOrder.length) {
      tileOrder = data.tileOrder.slice();
      sanitizeTileOrder();
      saveTileOrder();
    }
    if (typeof data.theme === 'string' && THEMES[data.theme]) applyTheme(data.theme);
    // v1.4.1: learned shorthand mappings. v2/v3 backups have none —
    // the wizard just asks again, so they still import.
    if (data.shorthandMap && typeof data.shorthandMap === 'object') {
      Object.keys(data.shorthandMap).forEach(function (k) { if (data.shorthandMap[k]) shorthandMap[k] = data.shorthandMap[k]; });
      saveShorthand();
    }
    saveAll(); refreshLocationSelects(); renderPantry(); renderDb(); renderShopping(); renderHome();
    if (statusEl) statusEl.textContent = 'Restored ' + addedItems + ' pantry item(s)' + (updatedItems ? ' (' + updatedItems + ' updated)' : '') + ', ' + addedProds + ' remembered product(s)' + (updatedProds ? ' (' + updatedProds + ' updated)' : '') + (addedShop ? ' and ' + addedShop + ' shopping item(s)' : '') + '.';
  }
  $('exportBtn').addEventListener('click', function () {
    var json = JSON.stringify(buildBackup(), null, 2);
    $('backupText').value = json;
    var statusEl = $('exportStatus');
    try {
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'pantry-backup-' + todayStr() + '.json';
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
      if (statusEl) statusEl.textContent = 'Backup file downloading — check Downloads for pantry-backup-' + todayStr() + '.json. The same backup is in the box below too, in case the download didn\'t appear.';
    } catch (e) {
      if (statusEl) statusEl.textContent = 'Download didn\'t work in this browser — copy the backup text from the box below and save it in a note or an email to yourself.';
    }
  });
  $('importFileBtn').addEventListener('click', function () { $('importFileInput').click(); });
  $('importFileInput').addEventListener('change', function () {
    var f = $('importFileInput').files && $('importFileInput').files[0];
    $('importFileInput').value = '';
    if (!f) return;
    var r = new FileReader();
    r.onload = function () { importBackupText(String(r.result || '')); };
    r.onerror = function () { var s = $('importStatus'); if (s) s.textContent = 'Couldn\'t read that file — try again.'; };
    r.readAsText(f);
  });
  $('importTextBtn').addEventListener('click', function () {
    var t = ($('backupText').value || '').trim();
    if (!t) { var s = $('importStatus'); if (s) s.textContent = 'Paste your backup text into the box above first.'; return; }
    importBackupText(t);
  });

  /* ---------- deep link: pantry://scan (home-screen widget + app-icon shortcut) ----------
     The widget and the long-press "Scan" shortcut both fire a VIEW intent
     for pantry://scan. Capacitor's App plugin (injected by the native
     bridge on Android — no extra JS bundle needed) delivers it here:
     cold start via getLaunchUrl, warm start via appUrlOpen. Everything
     is guarded: if the plugin isn't there, the app just opens normally. */
  var CapApp = null;
  try { CapApp = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) || null; } catch (e) {}
  function handleDeepLink(url) {
    if (!url || url.indexOf('pantry://scan') !== 0) return;
    showTab('scan');
    showScanMode('barcode');
    setTimeout(function () { try { startCam(); } catch (e) {} }, 500);
  }
  try {
    if (CapApp && CapApp.getLaunchUrl) {
      CapApp.getLaunchUrl().then(function (r) { if (r && r.url) handleDeepLink(r.url); }).catch(function () {});
    }
    if (CapApp && CapApp.addListener) {
      CapApp.addListener('appUrlOpen', function (ev) { if (ev && ev.url) handleDeepLink(ev.url); });
    }
  } catch (e) {}

  // Test hook (harmless in the app): lets a Node harness check the
  // expiry engine without a phone. window.__pantryTest.expiryInfo(...)
  try { window.__pantryTest = { expiryInfo: expiryInfo, matchCategory: matchCategory, daysBetween: daysBetween, findPrintedDates: findPrintedDates, parseReceiptLines: parseReceiptLines, guessLocation: guessLocation, dateZoneFromWords: dateZoneFromWords, titleCase: titleCase, importBackupText: importBackupText, getProducts: function () { return products; }, getPantry: function () { return pantry; }, getLocations: function () { return allLocations(); }, getTheme: function () { return currentTheme; }, applyTheme: applyTheme, getTileOrder: function () { return sanitizeTileOrder(); }, moveTile: moveTile, addLocation: addLocation, deleteLocation: deleteLocation, renameLocation: renameLocation, locKind: locKind, sanitizeTileOrder: sanitizeTileOrder, buildBackup: buildBackup, tryDecodeCanvas: tryDecodeCanvas, photoCanvas: photoCanvas, decodePhotoImage: decodePhotoImage, cancelPhotoScan: cancelPhotoScan, THEMES: THEMES, DEFAULT_TILE_ORDER: DEFAULT_TILE_ORDER, tileArtFor: tileArtFor, showScanMode: showScanMode, takePhotoWithCamera: takePhotoWithCamera, showReceiptResult: showReceiptResult, cameraPhotoBlob: cameraPhotoBlob, runStandaloneDate: runStandaloneDate, isPhotoScanning: function () { return photoScanning; }, snapStillFrame: snapStillFrame, tryStillFrame: runStillRound, autoStillCheck: autoStillCheck, isStillBusy: function () { return stillBusy; }, setScanning: function (v) { scanning = v; }, setScanTimes: function (started, lastHit) { scanStartedAt = started; lastLiveHitAt = lastHit; }, expandUpcE: expandUpcE, isValidUpcE: isValidUpcE, codeVariants: codeVariants, normCode: normCode, extractBarcodeNumbers: extractBarcodeNumbers, showOcrNumConfirm: showOcrNumConfirm, hideOcrNumConfirm: hideOcrNumConfirm, ocrBarcodeNumbers: ocrBarcodeNumbers, mlKitAvailable: mlKitAvailable, handleBarcode: handleBarcode, lookupBarcode: lookupBarcode, startCam: startCam, startZxingCam: startZxingCam, startMlKitScan: startMlKitScan, guessUnits: guessUnits, unitsOf: unitsOf, unitsLeftOf: unitsLeftOf, useOneItem: useOneItem, expandReceiptShorthand: expandReceiptShorthand, recordShorthand: recordShorthand, getShorthandMap: function () { return shorthandMap; }, mlKitTextAvailable: mlKitTextAvailable, lookupProductCode: lookupProductCode, lookupReceiptBarcodes: lookupReceiptBarcodes, wizardItemFromReceipt: wizardItemFromReceipt, startWizard: startWizard, showTab: showTab, makeTransferChunks: makeTransferChunks, parseTransferChunk: parseTransferChunk, assembleTransferChunks: assembleTransferChunks, startReceiveScan: startReceiveScan, handleTransferChunk: handleTransferChunk, getReceiveState: function () { return { active: receiveActive, chunks: receiveChunks, total: receiveTotal, pending: receivePending }; }, getCart: function () { return cart; }, addToCart: addToCart, cartBreakdown: cartBreakdown, cartPricedSubtotal: cartPricedSubtotal, couponSavingsFor: couponSavingsFor, clipCoupon: clipCoupon, unclipCoupon: unclipCoupon, getClippedCoupons: function () { return clippedCoupons.slice(); }, MOCK_COUPONS: MOCK_COUPONS, APP_FEE_RATE: APP_FEE_RATE, mockPay: mockPay, getMockOrders: function () { return mockOrders; }, renderCart: renderCart, fmtMoney: fmtMoney, storeCompare: storeCompare, sampleBasePrice: sampleBasePrice, MOCK_STORES: MOCK_STORES, renderStoreCompare: renderStoreCompare }; } catch (e) {}

  // first paint
  applyTheme(currentTheme);
  renderHome(); renderPantry(); renderRecipes(); renderDb(); renderShopping(); renderCart();
})();
