import type { Booking, Event } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';

export type BookingWithEvent = Booking & { event: Event };

export const bookingRepository = {
  findByUserIdWithEvent(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  },

  bookTicketsAtomic(
    userId: string,
    eventId: string,
    quantity: number,
    now: Date,
  ): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new AppError('Event not found', 404);
      }

      if (event.eventDate.getTime() <= now.getTime()) {
        throw new AppError('Cannot book tickets for past events', 400);
      }

      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          availableSeats: { gte: quantity },
          eventDate: { gt: now },
        },
        data: {
          availableSeats: { decrement: quantity },
        },
      });

      if (updated.count === 0) {
        throw new AppError('Not enough available seats', 409);
      }

      const totalPrice = event.ticketPrice.mul(quantity);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          quantity,
          totalPrice,
          status: 'CONFIRMED',
        },
      });
    });
  },

  cancelBookingAtomic(
    bookingId: string,
    userId: string,
    now: Date,
  ): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (booking.userId !== userId) {
        throw new AppError('Forbidden: you can only cancel your own bookings', 403);
      }

      if (booking.status === 'CANCELLED') {
        throw new AppError('Booking is already cancelled', 409);
      }

      if (booking.event.eventDate.getTime() <= now.getTime()) {
        throw new AppError('Cannot cancel booking after event has started', 400);
      }

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          status: 'CONFIRMED',
        },
        data: {
          status: 'CANCELLED',
        },
      });

      if (updated.count === 0) {
        throw new AppError('Booking is already cancelled', 409);
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          availableSeats: { increment: booking.quantity },
        },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
    });
  },
};
