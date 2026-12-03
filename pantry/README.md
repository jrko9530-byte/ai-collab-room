# Pantry (working title) — browser demo

Static browser version of the Pantry v1.5.0 app UI. “Pantry” is a working title and the name is subject to change.

- First visit seeds clearly labeled sample groceries, products, shopping-list items, cart items, clipped sample coupons, and a sample Garage place. Existing browser data is not overwritten.
- Data saves in the browser's local storage only. Checkout is a mock: $0 charged, no real payment.
- Barcode/QR scanning uses the browser camera and bundled ZXing. Manual barcode entry and barcode-photo upload are also available.
- Receipt/date OCR uses bundled Tesseract.js 6.0.1 loader code, with the worker, core, and English language data loaded from version-pinned jsDelivr CDN paths on first OCR use. Photos are processed in the browser and are not uploaded by this site.
- Product barcode lookups may query public product databases, as in the Android app.

Serve this folder with any static host, including GitHub Pages.
