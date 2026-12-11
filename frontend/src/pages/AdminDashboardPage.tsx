import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { Alert } from '../components/Alert';
import { EventFormModal } from '../components/EventFormModal';
import { Spinner } from '../components/Spinner';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDateTime } from '../utils/format';

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadAllEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await eventsApi.search({});
      setEvents(res.events);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleDelete = async (event: EventItem) => {
    if (!window.confirm(`Delete event "${event.name}"?`)) {
      return;
    }

    setError(null);
    setSuccess(null);
    setDeletingId(event.id);
    try {
      await eventsApi.remove(event.id);
      setSuccess(`Deleted event "${event.name}".`);
      await loadAllEvents();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = async (message: string) => {
    setFormOpen(false);
    setEditingEvent(null);
    setSuccess(message);
    await loadAllEvents();
  };

  const handleSeatsAdded = async (message: string) => {
    setSeatsEvent(null);
    setSuccess(message);
    await loadAllEvents();
  };

  const totalSeats = events.reduce((sum, ev) => sum + ev.availableSeats, 0);
  const soldOutCount = events.filter((ev) => ev.availableSeats === 0).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, delete events, and manage seat inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Events
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Available Seats
          </p>
          <p className="mt-2 text-2xl font-bold text-indigo-600">{totalSeats}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Sold Out Events
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-600">{soldOutCount}</p>
        </div>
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
          <Spinner size="lg" label="Loading events..." />
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
          <p className="text-base font-semibold text-slate-800">
            No events created yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Click &quot;Create Event&quot; to publish your first event.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Venue & Date</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{event.eventCode}</span> •{' '}
                        {event.category}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <p>{event.venue}</p>
                      <p className="text-xs text-slate-400">
                        {formatEventDateTime(event.eventDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          event.availableSeats === 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {event.availableSeats}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(event);
                            setFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === event.id}
                          onClick={() => handleDelete(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingId === event.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen ? (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => {
            setFormOpen(false);
            setEditingEvent(null);
          }}
          onSaved={handleSaved}
        />
      ) : null}

      {seatsEvent ? (
        <AddSeatsModal
          event={seatsEvent}
          onClose={() => setSeatsEvent(null)}
          onSeatsAdded={handleSeatsAdded}
        />
      ) : null}
    </div>
  );
}
