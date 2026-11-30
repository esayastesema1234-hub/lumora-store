const { createClient } = require('@libsql/client');

let client = null;

function getDb() {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;

    if (!url) {
      throw new Error('Missing TURSO_DATABASE_URL environment variable');
    }

    client = createClient({
      url,
      authToken: authToken || undefined
    });
  }
  return client;
}

async function initDb() {
  const db = getDb();

  await db.execute(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      whatsapp TEXT DEFAULT '',
      telegram TEXT DEFAULT '@your_lumora_channel',
      instagram TEXT DEFAULT '@your_lumora_page',
      youtube TEXT DEFAULT '@your_lumora_channel',
      facebook TEXT DEFAULT 'LUMORA Official',
      email TEXT DEFAULT 'lumora.care@gmail.com',
      location TEXT DEFAULT 'Addis Ababa, Ethiopia',
      payment_accounts TEXT DEFAULT 'Telebirr / Bank: Set in Settings',
      delivery_info TEXT DEFAULT 'Same-day dispatch in Addis Ababa.',
      owner_pin TEXT DEFAULT '1234',
      coadmin_pin TEXT DEFAULT '5678'
    )
  `);

  await db.execute(`INSERT OR IGNORE INTO settings (id) VALUES (1)`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cat TEXT NOT NULL,
      icon TEXT DEFAULT '🧴',
      image TEXT DEFAULT '',
      price REAL NOT NULL,
      name TEXT NOT NULL,
      am TEXT NOT NULL,
      desc TEXT DEFAULT '',
      amd TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      items_summary TEXT NOT NULL,
      manual_notes TEXT DEFAULT '',
      total_amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      payment_ref TEXT DEFAULT '',
      payment_photo_data TEXT DEFAULT '',
      is_paid INTEGER DEFAULT 0,
      delivery_address TEXT DEFAULT '',
      status TEXT DEFAULT 'Pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const countRes = await db.execute('SELECT COUNT(*) as count FROM products');
  const count = Number(countRes.rows?.[0]?.count || 0);

  if (count === 0) {
    const defaults = [
      ['liquid', '🧴', 180, 'Liquid Cleaner', 'ፈሳሽ ማጽጃ', 'Everyday multi-surface liquid cleaning product.', 'ለዕለት ተዕለት የቤት ጽዳት የሚውል ፈሳሽ ማጽጃ።'],
      ['powder', '🥣', 220, 'Powder Detergent', 'የዱቄት ሳሙና', 'Deep-clean powder detergent for laundry.', 'ልብስን በጥልቀት የሚያጸዳ የዱቄት ሳሙና።'],
      ['soap', '🧼', 65, 'Bar Soap', 'ደረቅ ሳሙና', 'Gentle cleansing bar soap for everyday use.', 'ለዕለት ተዕለት ጥቅም የሚውል ደረቅ ሳሙና።'],
      ['lotion', '🫧', 250, 'Body Lotion', 'ሎሽን', 'Moisturizing personal care body lotion.', 'ቆዳን የሚያለሰልስ የግል እንክብካቤ ሎሽን።'],
      ['shampoo', '🧴', 290, 'Hair Shampoo', 'ሻምፖ', 'Nourishing hair care shampoo.', 'ፀጉርን የሚንከባከብ እና የሚያጸዳ ሻምፖ።'],
      ['bleach', '✨', 140, 'Household Bleach', 'በረኪና', 'Strong disinfecting household bleach.', 'ለቤት ጽዳት እና ንጽህና የሚውል በረኪና።']
    ];

    for (const item of defaults) {
      await db.execute({
        sql: 'INSERT INTO products (cat, icon, price, name, am, desc, amd) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: item
      });
    }
  }
}

module.exports = { getDb, initDb };
