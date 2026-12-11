import type { Booking, BookingWithEvent } from '../types';
import { apiRequest } from './client';

export const bookingsApi = {
  bookTickets(eventId: string, quantity: number): Promise<{ booking: Booking }> {
    return apiRequest<{ booking: Booking }>(`/api/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ quantity }),
    });
  },

  getMyBookings(): Promise<{ bookings: BookingWithEvent[] }> {
    return apiRequest<{ bookings: BookingWithEvent[] }>('/api/bookings/me');
  },

  cancelBooking(bookingId: string): Promise<{ booking: Booking }> {
    return apiRequest<{ booking: Booking }>(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
    });
  },
};
