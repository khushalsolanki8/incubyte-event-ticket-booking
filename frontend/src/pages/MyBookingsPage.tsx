import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Ticket, XCircle } from 'lucide-react';
import { bookingsApi } from '../api/bookingsApi';
import { getErrorMessage } from '../api/client';
import { Alert } from '../components/Alert';
import { Spinner } from '../components/Spinner';
import type { BookingWithEvent } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  isEventStarted,
} from '../utils/format';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await bookingsApi.getMyBookings();
      setBookings(res.bookings);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking: BookingWithEvent) => {
    setError(null);
    setSuccess(null);
    setCancellingId(booking.id);

    try {
      const res = await bookingsApi.cancelBooking(booking.id);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id
            ? { ...item, status: res.booking.status, updatedAt: res.booking.updatedAt }
            : item,
        ),
      );
      setSuccess(
        `Cancelled ${booking.quantity} ticket${booking.quantity > 1 ? 's' : ''} for "${booking.event.name}". Seats returned to pool.`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          My Bookings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          View your ticket history and cancel upcoming confirmed bookings.
        </p>
      </div>

      {error ? (
        <Alert variant="error" message={error} onClose={() => setError(null)} />
      ) : null}
      {success ? (
        <Alert
          variant="success"
          message={success}
          onClose={() => setSuccess(null)}
        />
      ) : null}

      {isLoading ? (
        <div className="py-16">
          <Spinner size="lg" label="Loading your bookings..." />
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-semibold text-slate-800">
            No bookings yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Explore upcoming events and book your first ticket!
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const started = isEventStarted(booking.event.eventDate);
            const isCancelled = booking.status === 'CANCELLED';
            const canCancel = !isCancelled && !started;

            return (
              <div
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isCancelled
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      {booking.event.category}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {booking.event.eventCode}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event.name}
                  </h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {booking.event.venue}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 text-slate-400" />
                      {formatEventDateTime(booking.event.eventDate)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    Booked on {formatEventDateTime(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-5 border-t border-slate-100 pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <p className="text-sm font-medium text-slate-600">
                      {booking.quantity} ticket{booking.quantity > 1 ? 's' : ''}
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel ? (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === booking.id
                        ? 'Cancelling...'
                        : 'Cancel Booking'}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">
                      {isCancelled ? 'Already cancelled' : 'Event already started'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
