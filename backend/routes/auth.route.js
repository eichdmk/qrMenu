import { loginAdmin, verifyToken } from '../controllers/auth.controller.js';
import { rateLimit } from '../utils/rateLimit.js';

export default async function authRoutes(fastify, options) {
  // Логин администратора
  // Защита от перебора пароля: 5 попыток за 15 минут с одного IP
  fastify.post(
    '/login',
    { preHandler: rateLimit({ name: 'login', max: 5, windowMs: 15 * 60_000, message: 'Слишком много попыток входа. Подождите 15 минут.' }) },
    loginAdmin
  );
  
  // Проверка токена
  fastify.get('/verify', verifyToken);
}
