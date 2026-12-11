import { useState, type FormEvent } from 'react';
import { PlusCircle } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import type { EventItem } from '../types';
import { Alert } from './Alert';
import { Modal } from './Modal';

export function AddSeatsModal({
  event,
  onClose,
  onSeatsAdded,
}: {
  event: EventItem;
  onClose: () => void;
  onSeatsAdded: (message: string) => void;
}) {
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedSeats = Number(seats);
  const isValid = Number.isInteger(parsedSeats) && parsedSeats >= 1;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValid) {
      setError('Seats to add must be an integer >= 1');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await eventsApi.addSeats(event.id, parsedSeats);
      onSeatsAdded(
        `Added ${parsedSeats} seats to "${event.name}". New capacity: ${res.event.availableSeats}.`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title="Add Seats"
      subtitle={event.name}
      maxWidthClass="max-w-sm"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {error ? (
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        ) : null}

        <div className="rounded-xl bg-slate-50 p-3.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Current Seats</span>
            <span className="font-semibold text-slate-900">
              {event.availableSeats}
            </span>
          </div>
          <div className="mt-1.5 flex justify-between text-slate-600">
            <span>After Adding</span>
            <span className="font-semibold text-indigo-600">
              {isValid ? event.availableSeats + parsedSeats : event.availableSeats}
            </span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Seats to Add
          </label>
          <input
            type="number"
            required
            min="1"
            step="1"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {isSubmitting ? 'Adding...' : 'Add Seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
