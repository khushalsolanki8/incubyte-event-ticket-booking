import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: number;
  availableSeats: number;
}

export type UpdateEventData = Partial<CreateEventData>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export const eventRepository = {
  findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  },

  findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  },

  create(data: CreateEventData): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: data.eventCode,
        name: data.name,
        venue: data.venue,
        category: data.category,
        eventDate: data.eventDate,
        ticketPrice: new Prisma.Decimal(data.ticketPrice.toFixed(2)),
        availableSeats: data.availableSeats,
      },
    });
  },

  findUpcoming(fromDate: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        eventDate: { gte: fromDate },
      },
      orderBy: { eventDate: 'asc' },
    });
  },

  search(filters: EventSearchFilters): Promise<Event[]> {
    const where: Prisma.EventWhereInput = {};

    if (filters.name) {
      where.name = { contains: filters.name, mode: 'insensitive' };
    }
    if (filters.venue) {
      where.venue = { contains: filters.venue, mode: 'insensitive' };
    }
    if (filters.category) {
      where.category = { contains: filters.category, mode: 'insensitive' };
    }

    if (filters.startDate || filters.endDate) {
      where.eventDate = {
        ...(filters.startDate ? { gte: filters.startDate } : {}),
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      };
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(filters.minPrice !== undefined
          ? { gte: new Prisma.Decimal(filters.minPrice.toFixed(2)) }
          : {}),
        ...(filters.maxPrice !== undefined
          ? { lte: new Prisma.Decimal(filters.maxPrice.toFixed(2)) }
          : {}),
      };
    }

    return prisma.event.findMany({
      where,
      orderBy: { eventDate: 'asc' },
    });
  },

  updateById(id: string, data: UpdateEventData): Promise<Event> {
    const updateData: Prisma.EventUpdateInput = {
      ...(data.eventCode !== undefined ? { eventCode: data.eventCode } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.venue !== undefined ? { venue: data.venue } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.eventDate !== undefined ? { eventDate: data.eventDate } : {}),
      ...(data.ticketPrice !== undefined
        ? { ticketPrice: new Prisma.Decimal(data.ticketPrice.toFixed(2)) }
        : {}),
      ...(data.availableSeats !== undefined
        ? { availableSeats: data.availableSeats }
        : {}),
    };

    return prisma.event.update({
      where: { id },
      data: updateData,
    });
  },

  deleteById(id: string): Promise<Event> {
    return prisma.event.delete({ where: { id } });
  },

  countBookings(id: string): Promise<number> {
    return prisma.booking.count({ where: { eventId: id } });
  },

  addSeats(id: string, seats: number): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        availableSeats: { increment: seats },
      },
    });
  },
};
