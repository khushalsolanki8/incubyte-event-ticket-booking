import { Prisma, type Event } from '@prisma/client';
import {
  eventRepository,
  type CreateEventData,
  type EventSearchFilters,
  type UpdateEventData,
} from '../repositories/eventRepository';
import { AppError } from '../utils/AppError';

export interface EventResponse {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

const toEventResponse = (event: Event): EventResponse => ({
  id: event.id,
  eventCode: event.eventCode,
  name: event.name,
  venue: event.venue,
  category: event.category,
  eventDate: event.eventDate.toISOString(),
  ticketPrice: Number(event.ticketPrice),
  availableSeats: event.availableSeats,
  createdAt: event.createdAt.toISOString(),
  updatedAt: event.updatedAt.toISOString(),
});

const assertFutureDate = (date: Date): void => {
  if (date.getTime() <= Date.now()) {
    throw new AppError('Event date must be in the future', 400);
  }
};

const getEventOrThrow = async (id: string): Promise<Event> => {
  const event = await eventRepository.findById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  return event;
};

const assertUniqueEventCode = async (eventCode: string): Promise<void> => {
  const existing = await eventRepository.findByEventCode(eventCode);
  if (existing) {
    throw new AppError('Event code already exists', 409);
  }
};

export const eventService = {
  async createEvent(input: CreateEventData): Promise<EventResponse> {
    assertFutureDate(input.eventDate);
    await assertUniqueEventCode(input.eventCode);

    const event = await eventRepository.create(input);
    return toEventResponse(event);
  },

  async listUpcomingEvents(): Promise<EventResponse[]> {
    const events = await eventRepository.findUpcoming(new Date());
    return events.map(toEventResponse);
  },

  async searchEvents(filters: EventSearchFilters): Promise<EventResponse[]> {
    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate.getTime() > filters.endDate.getTime()
    ) {
      throw new AppError('startDate cannot be after endDate', 400);
    }

    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new AppError('minPrice cannot be greater than maxPrice', 400);
    }

    const events = await eventRepository.search(filters);
    return events.map(toEventResponse);
  },

  async updateEvent(id: string, input: UpdateEventData): Promise<EventResponse> {
    const existing = await getEventOrThrow(id);

    if (input.eventDate) {
      assertFutureDate(input.eventDate);
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      await assertUniqueEventCode(input.eventCode);
    }

    const updated = await eventRepository.updateById(id, input);
    return toEventResponse(updated);
  },

  async deleteEvent(id: string): Promise<void> {
    await getEventOrThrow(id);

    const bookingCount = await eventRepository.countBookings(id);
    if (bookingCount > 0) {
      throw new AppError('Cannot delete event with existing bookings', 409);
    }

    try {
      await eventRepository.deleteById(id);
    } catch (error) {
      if (
        (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2003') ||
        (error instanceof Prisma.PrismaClientUnknownRequestError &&
          error.message.includes('23001'))
      ) {
        throw new AppError('Cannot delete event with existing bookings', 409);
      }
      throw error;
    }
  },

  async addSeats(id: string, seats: number): Promise<EventResponse> {
    await getEventOrThrow(id);
    const updated = await eventRepository.addSeats(id, seats);
    return toEventResponse(updated);
  },
};
