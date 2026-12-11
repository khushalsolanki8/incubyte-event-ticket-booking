import type { Request, Response } from 'express';
import { z } from 'zod';
import { eventService } from '../services/eventService';

const dateStringSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format')
  .transform((val) => new Date(val));

const nonNegativePriceSchema = z
  .number()
  .finite('Ticket price must be a finite number')
  .nonnegative('Ticket price cannot be negative');

const nonNegativeSeatsSchema = z
  .number()
  .int('Available seats must be an integer')
  .nonnegative('Available seats cannot be negative');

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  eventDate: dateStringSchema,
  ticketPrice: nonNegativePriceSchema,
  availableSeats: nonNegativeSeatsSchema,
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number()
    .int('Seats must be an integer')
    .positive('Seats must be greater than 0'),
});

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID'),
});

const optionalQueryNumber = z.preprocess(
  (val) => (val === '' || val === undefined ? undefined : Number(val)),
  z
    .number()
    .finite('Price filter must be a valid number')
    .nonnegative('Price filter cannot be negative')
    .optional(),
);

const searchQuerySchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
  minPrice: optionalQueryNumber,
  maxPrice: optionalQueryNumber,
});

export const eventController = {
  async create(req: Request, res: Response): Promise<void> {
    const event = await eventService.createEvent(req.body);
    res.status(201).json({ event });
  },

  async listUpcoming(_req: Request, res: Response): Promise<void> {
    const events = await eventService.listUpcomingEvents();
    res.status(200).json({ events });
  },

  async search(req: Request, res: Response): Promise<void> {
    const filters = searchQuerySchema.parse(req.query);
    const events = await eventService.searchEvents(filters);
    res.status(200).json({ events });
  },

  async update(req: Request, res: Response): Promise<void> {
    const event = await eventService.updateEvent(req.params.id as string, req.body);
    res.status(200).json({ event });
  },

  async remove(req: Request, res: Response): Promise<void> {
    await eventService.deleteEvent(req.params.id as string);
    res.status(200).json({ message: 'Event deleted successfully' });
  },

  async addSeats(req: Request, res: Response): Promise<void> {
    const { seats } = req.body as { seats: number };
    const event = await eventService.addSeats(req.params.id as string, seats);
    res.status(200).json({ event });
  },
};
