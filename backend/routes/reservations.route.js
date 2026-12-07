import { authenticateToken, isAdmin } from '../middleware/auth.js';
import { rateLimit } from '../utils/rateLimit.js';
import {
  getAllReservations,
  getReservationById,
  createReservation,
  updateReservation,
  updateReservationStatus,
  deleteReservation,
  getReservationPaymentStatus,
} from '../controllers/reservations.controller.js';

export default async function reservationsRoutes(fastify, options) {
  fastify.get('/payment/:paymentId', getReservationPaymentStatus);

  // Получить все брони  админ
  fastify.get('/', { preHandler: [authenticateToken, isAdmin] }, getAllReservations);

  // Получить бронь по ID  админ
  fastify.get('/:id', { preHandler: [authenticateToken, isAdmin] }, getReservationById);

  fastify.post(
    '/',
    { preHandler: rateLimit({ name: 'reservation', max: 10, windowMs: 10 * 60_000, message: 'Слишком много бронирований подряд. Попробуйте позже.' }) },
    createReservation
  );

  // Обновить бронь  админ
  fastify.put('/:id', { preHandler: [authenticateToken, isAdmin] }, updateReservation);

  // Обновить только статус брони  админ
  fastify.patch('/:id/status', { preHandler: [authenticateToken, isAdmin] }, updateReservationStatus);

  // Удалить бронь  админ
  fastify.delete('/:id', { preHandler: [authenticateToken, isAdmin] }, deleteReservation);
}
