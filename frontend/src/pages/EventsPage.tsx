import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarX2 } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import { Alert } from '../components/Alert';
import { BookTicketModal } from '../components/BookTicketModal';
import { EventCard } from '../components/EventCard';
import { EventSearchBar } from '../components/EventSearchBar';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import type { EventItem, EventSearchFilters } from '../types';

export function EventsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadUpcoming = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await eventsApi.listUpcoming();
      setEvents(res.events);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (filters: EventSearchFilters) => {
    setIsLoading(true);
    setError(null);
    try {
      const hasAnyFilter = Object.values(filters).some((v) => Boolean(v?.trim()));
      const res = hasAnyFilter
        ? await eventsApi.search(filters)
        : await eventsApi.listUpcoming();
      setEvents(res.events);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBookClick = (event: EventItem) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    setSelectedEvent(event);
  };

  const handleBooked = async (message: string) => {
    setSelectedEvent(null);
    setSuccess(message);
    await loadUpcoming();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Upcoming Events
        </h1>
        <p className="text-sm text-slate-600">
          Discover live concerts, tech conferences, workshops, and reserve your seats instantly.
        </p>
      </div>

      <EventSearchBar
        onSearch={handleSearch}
        onReset={loadUpcoming}
        isLoading={isLoading}
      />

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
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <CalendarX2 className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-semibold text-slate-800">
            No events found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search filters or check back soon.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBookClick={handleBookClick}
            />
          ))}
        </div>
      )}

      {selectedEvent ? (
        <BookTicketModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      ) : null}
    </div>
  );
}
