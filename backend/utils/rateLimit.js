/**
 * Простой in-memory rate limiter без внешних зависимостей
 * (@fastify/rate-limit v10 требует Fastify 5, а у нас Fastify 4).
 * Окно фиксированное; ключ — IP клиента (trustProxy включён, IP берём из X-Forwarded-For от nginx).
 */
const buckets = new Map();

// Чистим просроченные записи раз в минуту, чтобы Map не рос бесконечно
setInterval(() => {
  const now = Date.now();
  for (const [key, b] of buckets) {
    if (b.resetAt <= now) buckets.delete(key);
  }
}, 60_000).unref();

export const hit = (key, max, windowMs) => {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  return { limited: b.count > max, retryAfter: Math.ceil((b.resetAt - now) / 1000), remaining: Math.max(0, max - b.count) };
};

export const reset = (key) => buckets.delete(key);

/**
 * preHandler для конкретного роута.
 * rateLimit({ name: 'login', max: 5, windowMs: 15 * 60_000 })
 */
export const rateLimit = ({ name, max, windowMs, message }) =>
  async function rateLimitHandler(request, reply) {
    const { limited, retryAfter } = hit(`${name}:${request.ip}`, max, windowMs);
    if (limited) {
      reply.header('Retry-After', retryAfter);
      return reply.status(429).send({
        message: message || 'Слишком много запросов. Попробуйте чуть позже.',
      });
    }
  };
