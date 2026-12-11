import { useState, type FormEvent } from 'react';
import { Minus, Plus, Ticket } from 'lucide-react';
import { bookingsApi } from '../api/bookingsApi';
import { getErrorMessage } from '../api/client';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDateTime } from '../utils/format';
import { Alert } from './Alert';
import { Modal } from './Modal';

export function BookTicketModal({
  event,
  onClose,
  onBooked,
}: {
  event: EventItem;
  onClose: () => void;
  onBooked: (message: string) => void;
}) {
  const [quantityInput, setQuantityInput] = useState('1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedQty = Number(quantityInput);
  const isValidQuantity =
    Number.isInteger(parsedQty) &&
    parsedQty >= 1 &&
    parsedQty <= event.availableSeats;
  const effectiveQty = Number.isInteger(parsedQty) && parsedQty >= 1 ? parsedQty : 0;
  const totalPrice = event.ticketPrice * effectiveQty;

  const adjustQuantity = (delta: number) => {
    const base = effectiveQty || 1;
    const next = Math.min(event.availableSeats, Math.max(1, base + delta));
    setQuantityInput(String(next));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidQuantity) {
      setError(`Please select between 1 and ${event.availableSeats} tickets`);
      return;
    }

    setIsSubmitting(true);
    try {
      await bookingsApi.bookTickets(event.id, parsedQty);
      onBooked(
        `Successfully booked ${parsedQty} ticket${parsedQty > 1 ? 's' : ''} for "${event.name}"!`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      eyebrow="Confirm Booking"
      title={event.name}
      subtitle={`${event.venue} • ${formatEventDateTime(event.eventDate)}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {error ? (
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        ) : null}

        <div className="rounded-xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Available Seats</span>
            <span className="font-semibold text-slate-900">
              {event.availableSeats}
            </span>
          </div>
          <div className="mt-2 flex justify-between text-slate-600">
            <span>Price per Ticket</span>
            <span className="font-semibold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="booking-quantity"
            className="block text-sm font-medium text-slate-700"
          >
            Number of Tickets
          </label>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => adjustQuantity(-1)}
              disabled={effectiveQty <= 1}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              id="booking-quantity"
              type="number"
              min={1}
              max={event.availableSeats}
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              onBlur={() => {
                if (!quantityInput.trim() || effectiveQty < 1) {
                  setQuantityInput('1');
                } else if (effectiveQty > event.availableSeats) {
                  setQuantityInput(String(event.availableSeats));
                }
              }}
              className="h-10 w-20 rounded-xl border border-slate-300 text-center text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => adjustQuantity(1)}
              disabled={effectiveQty >= event.availableSeats}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <span className="text-sm font-medium text-slate-600">Total Amount</span>
          <span className="text-xl font-bold text-indigo-600">
            {formatCurrency(totalPrice)}
          </span>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !isValidQuantity}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Ticket className="h-4 w-4" />
            {isSubmitting ? 'Booking...' : 'Confirm Booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
