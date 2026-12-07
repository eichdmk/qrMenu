import Fastify from 'fastify';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import fastifyRawBody from 'fastify-raw-body';
import { createDefaultAdmin } from './utils/initAdmin.js';
import { cleanupOldOrders } from './utils/cleanupOrders.js';
// Роуты
import menuRoutes from './routes/menu.route.js';
import ordersRoutes from './routes/orders.route.js';
import tablesRoutes from './routes/tables.route.js';
import reservationsRoutes from './routes/reservations.route.js';
import uploadRoutes from './routes/uploads.route.js';
import categoriesRoutes from './routes/categories.route.js';
import authRoutes from './routes/auth.route.js'; 
import paymentsRoutes from './routes/payments.route.js';
import { hit } from './utils/rateLimit.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fastify = Fastify({
  logger: false,
  // За nginx: берём реальный IP клиента из X-Forwarded-For
  trustProxy: true,
  bodyLimit: 1024 * 1024,
});

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.warn('[Security] JWT_SECRET не задан или короче 32 символов — задайте длинный случайный секрет в backend/.env');
}

// Глобальный лимит: 300 запросов в минуту с одного IP на API
fastify.addHook('onRequest', async (request, reply) => {
  if (!request.url.startsWith('/api/')) return;
  if (request.url.startsWith('/api/orders/stream')) return;
  const { limited, retryAfter } = hit(`global:${request.ip}`, 300, 60_000);
  if (limited) {
    reply.header('Retry-After', retryAfter);
    return reply.status(429).send({ message: 'Слишком много запросов. Попробуйте чуть позже.' });
  }
});

// Базовые защитные заголовки для ответов API
fastify.addHook('onSend', async (request, reply, payload) => {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'SAMEORIGIN');
  reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  return payload;
});

await fastify.register(fastifyRawBody, {
  field: 'rawBody',
  global: false,
  encoding: 'utf8',
  runFirst: true,
});

// CORS: только наш сайт (+ localhost для разработки). Список можно расширить через CORS_ORIGINS=a,b
const allowedOrigins = [
  process.env.APP_BASE_URL,
  ...(process.env.CORS_ORIGINS || '').split(','),
]
  .map((o) => (o || '').trim().replace(/\/$/, ''))
  .filter(Boolean);

await fastify.register(import('@fastify/cors'), {
  origin: (origin, cb) => {
    // Запросы без Origin (тот же сайт через nginx, curl, вебхуки) пропускаем
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return cb(null, true);
    }
    if (!allowedOrigins.length) return cb(null, true); // APP_BASE_URL не задан — не ломаем сайт
    return cb(null, false);
  },
});

await fastify.register(import('@fastify/static'), {
  root: path.join(__dirname, 'uploads'),
  prefix: '/uploads/'
});

await fastify.register(import('@fastify/multipart'), {
  limits: {
    fileSize: 10 * 1024 * 1024 
  }
});

await fastify.register(authRoutes, { prefix: '/api/auth' });
await fastify.register(menuRoutes, { prefix: '/api/menu' });
await fastify.register(ordersRoutes, { prefix: '/api/orders' });
await fastify.register(tablesRoutes, { prefix: '/api/tables' });
await fastify.register(reservationsRoutes, { prefix: '/api/reservations' });
await fastify.register(uploadRoutes, { prefix: '/api/upload' });
await fastify.register(categoriesRoutes, { prefix: '/api/categories' });
await fastify.register(paymentsRoutes, { prefix: '/api/payments' });

// Главная страница
fastify.get('/', async (request, reply) => {
  return { message: 'QR-Меню сервер работает!' };
});

// Обработчик 404
fastify.setNotFoundHandler((request, reply) => {
  reply.status(404).send({ message: 'Эндпоинт не найден' });
});

// Создаем админа по умолчанию
try {
  await createDefaultAdmin();
} catch (err) {
  console.warn('[Startup] Пропускаем создание администратора:', err?.message || err);
}

// Запускается каждый день в 3:00 ночи и проверяет заказы старше 7 дней
cron.schedule('0 3 * * *', async () => {
  console.log('[Cron] Запуск автоматической очистки старых заказов...');
  try {
    const result = await cleanupOldOrders(7);
    console.log(`[Cron] Очистка завершена: удалено ${result.deletedOrders} заказов`);
  } catch (error) {
    console.error('[Cron] Ошибка при автоматической очистке:', error);
  }
}, {
  scheduled: true,
  timezone: "Europe/Moscow"
});

console.log('[Server] Автоматическая очистка заказов настроена (каждый день в 3:00, удаляет заказы старше 7 дней)');

// Запусксервер
const start = async () => {
  try {
    const PORT = process.env.PORT || 3000;
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`Server running on port ${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
