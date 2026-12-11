import type { Booking, BookingStatus } from '@prisma/client';
import {
  bookingRepository,
  type BookingWithEvent,
} from '../repositories/bookingRepository';

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  quantity: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  updatedAt: string;
}

export interface BookingWithEventResponse extends BookingResponse {
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
  };
}

const toBookingResponse = (booking: Booking): BookingResponse => ({
  id: booking.id,
  userId: booking.userId,
  eventId: booking.eventId,
  quantity: booking.quantity,
  totalPrice: Number(booking.totalPrice),
  status: booking.status,
  bookedAt: booking.bookedAt.toISOString(),
  updatedAt: booking.updatedAt.toISOString(),
});

const toBookingWithEventResponse = (
  booking: BookingWithEvent,
): BookingWithEventResponse => ({
  ...toBookingResponse(booking),
  event: {
    id: booking.event.id,
    eventCode: booking.event.eventCode,
    name: booking.event.name,
    venue: booking.event.venue,
    category: booking.event.category,
    eventDate: booking.event.eventDate.toISOString(),
    ticketPrice: Number(booking.event.ticketPrice),
  },
});

export const bookingService = {
  async bookTickets(
    userId: string,
    eventId: string,
    quantity: number,
  ): Promise<BookingResponse> {
    const booking = await bookingRepository.bookTicketsAtomic(
      userId,
      eventId,
      quantity,
      new Date(),
    );
    return toBookingResponse(booking);
  },

  async getUserBookings(userId: string): Promise<BookingWithEventResponse[]> {
    const bookings = await bookingRepository.findByUserIdWithEvent(userId);
    return bookings.map(toBookingWithEventResponse);
  },

  async cancelBooking(
    userId: string,
    bookingId: string,
  ): Promise<BookingResponse> {
    const booking = await bookingRepository.cancelBookingAtomic(
      bookingId,
      userId,
      new Date(),
    );
    return toBookingResponse(booking);
  },
};
