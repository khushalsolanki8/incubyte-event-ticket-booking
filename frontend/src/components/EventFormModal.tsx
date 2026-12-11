import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import type { EventFormInput, EventItem } from '../types';
import { Alert } from './Alert';
import { Modal } from './Modal';

const toLocalDateTimeInput = (isoDate: string): string => {
  const date = new Date(isoDate);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

export function EventFormModal({
  initialEvent,
  onClose,
  onSaved,
}: {
  initialEvent: EventItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEditing = Boolean(initialEvent);

  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? '');
  const [eventDate, setEventDate] = useState(
    initialEvent ? toLocalDateTimeInput(initialEvent.eventDate) : '',
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent ? String(initialEvent.ticketPrice) : '',
  );
  const [availableSeats, setAvailableSeats] = useState(
    initialEvent ? String(initialEvent.availableSeats) : '',
  );

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(availableSeats);

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Ticket price must be 0 or greater');
      return;
    }

    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setError('Available seats must be a non-negative integer');
      return;
    }

    if (!eventDate || Number.isNaN(Date.parse(eventDate))) {
      setError('Please enter a valid event date and time');
      return;
    }

    const isoDate = new Date(eventDate).toISOString();

    const payload: EventFormInput = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      eventDate: isoDate,
      ticketPrice: parsedPrice,
      availableSeats: parsedSeats,
    };

    setIsSubmitting(true);
    try {
      if (initialEvent) {
        await eventsApi.update(initialEvent.id, payload);
        onSaved(`Updated event "${payload.name}" successfully.`);
      } else {
        await eventsApi.create(payload);
        onSaved(`Created event "${payload.name}" successfully.`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEditing ? 'Edit Event' : 'Create New Event'}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {error ? (
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Event Code
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="EVT-2026-01"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Technology / Music"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Event Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Incubyte Tech Conclave"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            type="text"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Pune Convention Center"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label className="block text-sm font-medium text-slate-700">
              Date & Time
            </label>
            <input
              type="datetime-local"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Ticket Price (INR)
            </label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              placeholder="499.00"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Available Seats
            </label>
            <input
              type="number"
              required
              min="0"
              step="1"
              value={availableSeats}
              onChange={(e) => setAvailableSeats(e.target.value)}
              placeholder="100"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSubmitting
              ? 'Saving...'
              : isEditing
                ? 'Update Event'
                : 'Create Event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
