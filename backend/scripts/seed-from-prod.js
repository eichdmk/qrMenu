// Копирует категории и блюда с боевого сайта в ЛОКАЛЬНУЮ базу (для разработки).
// Фото не скачиваются: image_url указывает на боевой сервер.
// Запуск: docker compose -f docker-compose.dev.yml exec backend node scripts/seed-from-prod.js
import pool from '../db.js';

const SOURCE = process.env.SEED_SOURCE || 'https://key-bar.ru';

if (process.env.NODE_ENV === 'production') {
  console.error('Скрипт только для локального стенда (NODE_ENV=production).');
  process.exit(1);
}

const get = async (path) => {
  const res = await fetch(`${SOURCE}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
};

const absolute = (url) => (!url ? null : /^https?:\/\//.test(url) ? url : `${SOURCE}${url}`);

const [categories, items] = await Promise.all([get('/api/categories'), get('/api/menu')]);

const client = await pool.connect();
try {
  await client.query('BEGIN');
  for (const c of categories) {
    await client.query(
      `INSERT INTO categories (id, name) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [c.id, c.name]
    );
  }
  for (const m of items) {
    await client.query(
      `INSERT INTO menu_items (id, category_id, name, description, price, image_url, available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET category_id = EXCLUDED.category_id, name = EXCLUDED.name,
         description = EXCLUDED.description, price = EXCLUDED.price,
         image_url = EXCLUDED.image_url, available = EXCLUDED.available`,
      [m.id, m.category_id, m.name, m.description, m.price, absolute(m.image_url), m.available]
    );
  }
  // Чтобы новые записи не конфликтовали по id
  await client.query(`SELECT setval(pg_get_serial_sequence('categories','id'), COALESCE(MAX(id),1)) FROM categories`);
  await client.query(`SELECT setval(pg_get_serial_sequence('menu_items','id'), COALESCE(MAX(id),1)) FROM menu_items`);
  await client.query('COMMIT');
  console.log(`Готово: ${categories.length} категорий, ${items.length} блюд из ${SOURCE}`);
} catch (err) {
  await client.query('ROLLBACK');
  console.error('Ошибка импорта:', err.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
