import type { Request, Response } from 'express';
import { z } from 'zod';
import { bookingService } from '../services/bookingService';
import { AppError } from '../utils/AppError';

export const bookTicketsSchema = z.object({
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .positive('Quantity must be at least 1'),
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID'),
});

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError('Authentication required', 401);
  }
  return req.user.userId;
};

export const bookingController = {
  async book(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const { quantity } = req.body as { quantity: number };
    const booking = await bookingService.bookTickets(
      userId,
      req.params.id as string,
      quantity,
    );
    res.status(201).json({ booking });
  },

  async getMyBookings(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const bookings = await bookingService.getUserBookings(userId);
    res.status(200).json({ bookings });
  },

  async cancel(req: Request, res: Response): Promise<void> {
    const userId = requireUserId(req);
    const booking = await bookingService.cancelBooking(
      userId,
      req.params.id as string,
    );
    res.status(200).json({ booking });
  },
};
