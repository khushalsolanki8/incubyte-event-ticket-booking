import { Router } from 'express';
import {
  bookTicketsSchema,
  bookingController,
} from '../controllers/bookingController';
import {
  addSeatsSchema,
  createEventSchema,
  eventController,
  eventIdParamSchema,
  updateEventSchema,
} from '../controllers/eventController';
import { authenticate, authorizeRole } from '../middlewares/authMiddleware';
import { validateBody, validateParams } from '../middlewares/validate';

export const eventRoutes = Router();

eventRoutes.get('/', eventController.listUpcoming);
eventRoutes.get('/search', eventController.search);

eventRoutes.post(
  '/',
  authenticate,
  authorizeRole('ADMIN'),
  validateBody(createEventSchema),
  eventController.create,
);

eventRoutes.put(
  '/:id',
  authenticate,
  authorizeRole('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(updateEventSchema),
  eventController.update,
);

eventRoutes.delete(
  '/:id',
  authenticate,
  authorizeRole('ADMIN'),
  validateParams(eventIdParamSchema),
  eventController.remove,
);

eventRoutes.post(
  '/:id/add-seats',
  authenticate,
  authorizeRole('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(addSeatsSchema),
  eventController.addSeats,
);

eventRoutes.post(
  '/:id/book',
  authenticate,
  validateParams(eventIdParamSchema),
  validateBody(bookTicketsSchema),
  bookingController.book,
);
