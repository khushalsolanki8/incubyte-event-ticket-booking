import { Router } from 'express';
import {
  bookingController,
  bookingIdParamSchema,
} from '../controllers/bookingController';
import { authenticate } from '../middlewares/authMiddleware';
import { validateParams } from '../middlewares/validate';

export const bookingRoutes = Router();

bookingRoutes.get('/me', authenticate, bookingController.getMyBookings);

bookingRoutes.post(
  '/:id/cancel',
  authenticate,
  validateParams(bookingIdParamSchema),
  bookingController.cancel,
);
