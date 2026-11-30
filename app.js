const express = require('express');
const cors = require('cors');
const { getDb, initDb } = require('./db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '12mb' }));

let initialized = false;
async function ensureReady(req, res, next) {
  try {
    if (!initialized) {
      await initDb();
      initialized = true;
    }
    next();
  } catch (err) {
    console.error('DB init error:', err);
    res.status(500).json({ error: 'Database connection failed: ' + err.message });
  }
}

app.use(ensureReady);

async function getAdminRole(pin) {
  if (!pin) return null;
  const db = getDb();
  const res = await db.execute('SELECT owner_pin, coadmin_pin FROM settings WHERE id = 1');
  const row = res.rows?.[0];
  if (!row) return null;
  if (pin === String(row.owner_pin)) return 'owner';
  if (pin === String(row.coadmin_pin)) return 'coadmin';
  return null;
}

async function verifyAdmin(req, res, next) {
  try {
    const pin = req.headers['x-admin-pin'] || '';
    const role = await getAdminRole(pin);
    if (!role) return res.status(401).json({ error: 'Unauthorized PIN' });
    req.adminRole = role;
    next();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, provider: 'Netlify + Turso' });
});

// Get store settings & products
app.get('/api/store', async (req, res) => {
  try {
    const db = getDb();
    const sRes = await db.execute('SELECT * FROM settings WHERE id = 1');
    const pRes = await db.execute('SELECT * FROM products ORDER BY id ASC');
    const rawSettings = sRes.rows?.[0] || {};
    const { owner_pin, coadmin_pin, ...publicSettings } = rawSettings;
    res.json({
      settings: publicSettings,
      products: pRes.rows || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin login
app.post('/api/admin/login', async (req, res) => {
  try {
    const { pin } = req.body || {};
    const role = await getAdminRole(String(pin || '').trim());
    if (!role) return res.status(401).json({ error: 'Incorrect PIN' });
    res.json({ role });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add product
app.post('/api/products', verifyAdmin, async (req, res) => {
  try {
    const db = getDb();
    const { cat, price, name, am, desc, amd, image } = req.body || {};
    const result = await db.execute({
      sql: 'INSERT INTO products (cat, image, price, name, am, desc, amd) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: [cat || 'liquid', image || '', Number(price) || 0, name, am, desc || '', amd || '']
    });
    res.json({ id: Number(result.lastInsertRowid), image: image || '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update product (price or photo)
app.put('/api/products/:id', verifyAdmin, async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    if (req.body && req.body.image !== undefined) {
      await db.execute({
        sql: 'UPDATE products SET image = ? WHERE id = ?',
        args: [req.body.image, id]
      });
      return res.json({ success: true, image: req.body.image });
    }
    if (req.body && req.body.price !== undefined) {
      const cleanPrice = Math.max(0, Number(req.body.price) || 0);
      await db.execute({
        sql: 'UPDATE products SET price = ? WHERE id = ?',
        args: [cleanPrice, id]
      });
      return res.json({ success: true, price: cleanPrice });
    }
    res.status(400).json({ error: 'Nothing to update' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete product (owner only)
app.delete('/api/products/:id', verifyAdmin, async (req, res) => {
  try {
    if (req.adminRole !== 'owner') return res.status(403).json({ error: 'Owner only' });
    const db = getDb();
    await db.execute({
      sql: 'DELETE FROM products WHERE id = ?',
      args: [req.params.id]
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update settings (owner only)
app.put('/api/settings', verifyAdmin, async (req, res) => {
  try {
    if (req.adminRole !== 'owner') return res.status(403).json({ error: 'Owner only' });
    const db = getDb();
    const s = req.body || {};
    await db.execute({
      sql: `UPDATE settings SET
        whatsapp = ?, telegram = ?, instagram = ?, youtube = ?, facebook = ?,
        email = ?, location = ?, payment_accounts = ?, delivery_info = ?,
        owner_pin = CASE WHEN ? != '' THEN ? ELSE owner_pin END,
        coadmin_pin = CASE WHEN ? != '' THEN ? ELSE coadmin_pin END
      WHERE id = 1`,
      args: [
        s.whatsapp || '', s.telegram || '', s.instagram || '', s.youtube || '', s.facebook || '',
        s.email || '', s.location || '', s.paymentAccounts || '', s.deliveryInfo || '',
        s.ownerPin || '', s.ownerPin || '',
        s.coAdminPin || '', s.coAdminPin || ''
      ]
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create order (public)
app.post('/api/orders', async (req, res) => {
  try {
    const db = getDb();
    const { customer, phone, itemsSummary, manualNotes, total, payment, paymentRef, paymentPhotoData, isPaid, address } = req.body || {};
    const result = await db.execute({
      sql: `INSERT INTO orders (
        customer_name, phone, items_summary, manual_notes, total_amount,
        payment_method, payment_ref, payment_photo_data, is_paid, delivery_address
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        customer || '',
        phone || '',
        itemsSummary || '',
        manualNotes || '',
        Number(total) || 0,
        payment || 'Not selected',
        paymentRef || '',
        paymentPhotoData || '',
        isPaid ? 1 : 0,
        address || ''
      ]
    });
    res.json({ success: true, orderId: Number(result.lastInsertRowid) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List orders (admin)
app.get('/api/orders', verifyAdmin, async (req, res) => {
  try {
    const db = getDb();
    const rows = await db.execute('SELECT * FROM orders ORDER BY id DESC');
    res.json(rows.rows || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update order status (admin)
app.put('/api/orders/:id/status', verifyAdmin, async (req, res) => {
  try {
    const db = getDb();
    const { status } = req.body || {};
    await db.execute({
      sql: 'UPDATE orders SET status = ? WHERE id = ?',
      args: [status || 'Confirmed', req.params.id]
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete order (owner only)
app.delete('/api/orders/:id', verifyAdmin, async (req, res) => {
  try {
    if (req.adminRole !== 'owner') return res.status(403).json({ error: 'Owner only' });
    const db = getDb();
    await db.execute({
      sql: 'DELETE FROM orders WHERE id = ?',
      args: [req.params.id]
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = app;
