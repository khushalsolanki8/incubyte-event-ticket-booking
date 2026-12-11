import { CalendarDays, MapPin, Ticket, Users } from 'lucide-react';
import type { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  isEventStarted,
} from '../utils/format';

export function EventCard({
  event,
  onBookClick,
}: {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}) {
  const started = isEventStarted(event.eventDate);
  const soldOut = event.availableSeats <= 0;
  const isDisabled = started || soldOut;

  const availabilityBadge = started ? (
    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
      Event Started
    </span>
  ) : soldOut ? (
    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
      Sold Out
    </span>
  ) : event.availableSeats <= 10 ? (
    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
      Only {event.availableSeats} left
    </span>
  ) : (
    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
      {event.availableSeats} seats available
    </span>
  );

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">
            {event.eventCode}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h2>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDateTime(event.eventDate)}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            {availabilityBadge}
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-500">Ticket Price</p>
          <p className="text-lg font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBookClick(event)}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          <Ticket className="h-4 w-4" />
          {started ? 'Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
        </button>
      </div>
    </article>
  );
}
