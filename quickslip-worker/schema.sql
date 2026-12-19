CREATE TABLE IF NOT EXISTS pending_orders (
  orderId TEXT PRIMARY KEY,
  ownerName TEXT NOT NULL,
  shopName TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS licenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  licenseKey TEXT NOT NULL UNIQUE,
  signature TEXT NOT NULL,
  ownerName TEXT NOT NULL,
  shopName TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  amountPaise INTEGER NOT NULL,
  razorpayOrderId TEXT NOT NULL,
  razorpayPaymentId TEXT NOT NULL UNIQUE,
  boundDeviceId TEXT DEFAULT NULL,
  boundShopCode TEXT DEFAULT NULL,
  boundShopName TEXT DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  createdAt TEXT NOT NULL,
  activatedAt TEXT DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_licenses_key ON licenses(licenseKey);
CREATE INDEX IF NOT EXISTS idx_licenses_payment ON licenses(razorpayPaymentId);
