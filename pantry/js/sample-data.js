/* First-load sample data for the browser demo.
   Seeds only when this browser has no Pantry app data yet. Existing
   pantry/products/shopping/cart/location data is never overwritten. */
(function () {
  'use strict';
  var SEED_KEY = 'pantry.webDemoSeed.v1';
  var DATA_KEYS = ['pantry.v1', 'products.v1', 'shopping.v1', 'cart.v1', 'mockCoupons.v1', 'mockOrders.v1', 'locations.v1'];
  try {
    if (localStorage.getItem(SEED_KEY)) return;
    for (var i = 0; i < DATA_KEYS.length; i++) {
      if (localStorage.getItem(DATA_KEYS[i]) !== null) {
        localStorage.setItem(SEED_KEY, 'existing-data');
        return;
      }
    }
    function day(offset) {
      var d = new Date();
      d.setDate(d.getDate() + offset);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    var today = day(0);
    var pantry = [
      { id: 'sample-eggs', barcode: '999000000001', name: 'SAMPLE Eggs', size: '12 count', qty: 1, units: 12, unitsLeft: 9, loc: 'Fridge', exp: day(2), noExp: false, added: today },
      { id: 'sample-milk', barcode: '999000000002', name: 'SAMPLE Whole milk', size: '1 gallon', qty: 1, units: 1, unitsLeft: 1, loc: 'Fridge', exp: day(5), noExp: false, added: today },
      { id: 'sample-cheese', barcode: '999000000003', name: 'SAMPLE Cheddar cheese', size: '8 oz', qty: 1, units: 1, unitsLeft: 1, loc: 'Fridge', exp: day(21), noExp: false, added: today },
      { id: 'sample-butter', barcode: '999000000004', name: 'SAMPLE Butter', size: '8 oz', qty: 1, units: 1, unitsLeft: 1, loc: 'Fridge', exp: day(30), noExp: false, added: today },
      { id: 'sample-chicken', barcode: '999000000005', name: 'SAMPLE Chicken breast', size: '2 lb', qty: 1, units: 1, unitsLeft: 1, loc: 'Freezer', exp: day(60), noExp: false, added: today },
      { id: 'sample-veg', barcode: '999000000006', name: 'SAMPLE Mixed vegetables', size: '16 oz bag', qty: 1, units: 1, unitsLeft: 1, loc: 'Freezer', exp: day(90), noExp: false, added: today },
      { id: 'sample-pasta', barcode: '999000000007', name: 'SAMPLE Pasta', size: '16 oz', qty: 2, units: 1, unitsLeft: 1, loc: 'Pantry', exp: '', noExp: true, added: today },
      { id: 'sample-rice', barcode: '999000000008', name: 'SAMPLE Rice', size: '2 lb', qty: 1, units: 1, unitsLeft: 1, loc: 'Pantry', exp: '', noExp: true, added: today },
      { id: 'sample-tuna', barcode: '999000000009', name: 'SAMPLE Tuna', size: '5 oz can', qty: 4, units: 1, unitsLeft: 1, loc: 'Pantry', exp: '', noExp: true, added: today },
      { id: 'sample-soup', barcode: '999000000010', name: 'SAMPLE Tomato soup', size: '10.75 oz can', qty: 2, units: 1, unitsLeft: 1, loc: 'Pantry', exp: '', noExp: true, added: today },
      { id: 'sample-water', barcode: '999000000011', name: 'SAMPLE Bottled water', size: '12 pack', qty: 1, units: 12, unitsLeft: 8, loc: 'Garage', exp: '', noExp: true, added: today }
    ];
    var products = {};
    pantry.forEach(function (item) {
      products[item.barcode] = { name: item.name, size: item.size, shelf: item.loc, units: item.units };
    });
    products['999000000012'] = { name: 'SAMPLE Bread', size: 'loaf', shelf: 'Pantry', units: 1 };
    var shopping = [
      { id: 'sample-shop-bananas', name: 'SAMPLE Bananas', size: '', qty: 6 },
      { id: 'sample-shop-bread', name: 'SAMPLE Bread', size: 'loaf', qty: 1 },
      { id: 'sample-shop-coffee', name: 'SAMPLE Coffee', size: '12 oz', qty: 1 }
    ];
    var cart = [
      { id: 'sample-cart-tuna', barcode: '999000000009', name: 'SAMPLE Tuna', size: '5 oz can', qty: 2, units: 1, unitsLeft: 1, loc: 'Pantry', exp: '', noExp: true, price: 1.29, added: today },
      { id: 'sample-cart-milk', barcode: '999000000002', name: 'SAMPLE Whole milk', size: '1 gallon', qty: 1, units: 1, unitsLeft: 1, loc: 'Fridge', exp: day(7), noExp: false, price: 3.49, added: today },
      { id: 'sample-cart-bread', barcode: '999000000012', name: 'SAMPLE Bread', size: 'loaf', qty: 1, units: 1, unitsLeft: 1, loc: 'Pantry', exp: day(5), noExp: false, price: 2.49, added: today },
      { id: 'sample-cart-eggs', barcode: '999000000001', name: 'SAMPLE Eggs', size: '12 count', qty: 1, units: 12, unitsLeft: 12, loc: 'Fridge', exp: day(14), noExp: false, price: 2.99, added: today }
    ];
    localStorage.setItem('pantry.v1', JSON.stringify(pantry));
    localStorage.setItem('products.v1', JSON.stringify(products));
    localStorage.setItem('shopping.v1', JSON.stringify(shopping));
    localStorage.setItem('cart.v1', JSON.stringify(cart));
    localStorage.setItem('mockCoupons.v1', JSON.stringify(['MOCK10', 'MOCK-TUNA-1']));
    localStorage.setItem('locations.v1', JSON.stringify([{ name: 'Garage', icon: '📦' }]));
    localStorage.setItem(SEED_KEY, 'seeded-sample');
  } catch (e) {
    /* If browser storage is unavailable, the app still loads empty. */
  }
})();
