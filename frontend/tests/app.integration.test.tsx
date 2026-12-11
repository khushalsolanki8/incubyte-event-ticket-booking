import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { TOKEN_STORAGE_KEY } from '../src/api/client';

const FUTURE_DATE = '2027-08-15T18:00:00.000Z';
const PAST_DATE = '2024-01-10T10:00:00.000Z';

const sampleUpcomingEvent = {
  id: '11111111-1111-4111-8111-111111111111',
  eventCode: 'EVT-101',
  name: 'Incubyte Live Summit',
  venue: 'Pune Arena',
  category: 'Technology',
  eventDate: FUTURE_DATE,
  ticketPrice: 500,
  availableSeats: 25,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const soldOutEvent = {
  ...sampleUpcomingEvent,
  id: '22222222-2222-4222-8222-222222222222',
  eventCode: 'EVT-SOLD',
  name: 'Sold Out Concert',
  availableSeats: 0,
};

const startedEvent = {
  ...sampleUpcomingEvent,
  id: '33333333-3333-4333-8333-333333333333',
  eventCode: 'EVT-PAST',
  name: 'Started Event',
  eventDate: PAST_DATE,
  availableSeats: 10,
};

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Frontend Integration Flows', () => {
  it('registers a user, stores JWT, and redirects to events page', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/register') && init?.method === 'POST') {
        return mockJsonResponse(
          {
            user: {
              id: 'user-1',
              name: 'Aarav',
              email: 'aarav@example.com',
              role: 'USER',
            },
            token: 'jwt-user-token',
          },
          201,
        );
      }
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({ events: [sampleUpcomingEvent] });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    window.history.pushState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/full name/i), 'Aarav');
    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^register$/i }));

    await waitFor(() => {
      expect(screen.getByText('Incubyte Live Summit')).toBeInTheDocument();
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-user-token');
    expect(screen.getByText('Aarav')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('logs in via LoginPage and shows error alert on invalid credentials', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { password: string };
        if (body.password === 'wrongpass') {
          return mockJsonResponse({ error: 'Invalid email or password' }, 401);
        }
        return mockJsonResponse({
          user: {
            id: 'user-1',
            name: 'Aarav',
            email: 'aarav@example.com',
            role: 'USER',
          },
          token: 'jwt-login-token',
        });
      }
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({ events: [sampleUpcomingEvent] });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    window.history.pushState({}, '', '/login');
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /^login$/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    });

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^login$/i }));

    await waitFor(() => {
      expect(screen.getByText('Incubyte Live Summit')).toBeInTheDocument();
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-login-token');
  });

  it('lists upcoming events, disables sold-out and started events, and searches via API', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({
          events: [sampleUpcomingEvent, soldOutEvent, startedEvent],
        });
      }
      if (url.includes('/api/events/search')) {
        return mockJsonResponse({ events: [sampleUpcomingEvent] });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Incubyte Live Summit')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^sold out$/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^started$/i })).toBeDisabled();

    await user.type(screen.getByPlaceholderText(/search event name/i), 'Incubyte');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(screen.queryByText('Sold Out Concert')).not.toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/events/search?name=Incubyte'),
      expect.any(Object),
    );
  });

  it('books tickets with Authorization header and cancels booking on My Bookings page', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-user-token');
    let bookingStatus: 'CONFIRMED' | 'CANCELLED' = 'CONFIRMED';
    let availableSeats = 25;

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const authHeader = new Headers(init?.headers).get('Authorization');

      if (url.endsWith('/api/auth/me')) {
        expect(authHeader).toBe('Bearer jwt-user-token');
        return mockJsonResponse({
          user: {
            id: 'user-1',
            name: 'Riya',
            email: 'riya@example.com',
            role: 'USER',
          },
        });
      }
      if (url.endsWith('/api/events')) {
        return mockJsonResponse({
          events: [{ ...sampleUpcomingEvent, availableSeats }],
        });
      }
      if (url.endsWith(`/api/events/${sampleUpcomingEvent.id}/book`)) {
        expect(authHeader).toBe('Bearer jwt-user-token');
        availableSeats -= 2;
        return mockJsonResponse(
          {
            booking: {
              id: 'booking-1',
              userId: 'user-1',
              eventId: sampleUpcomingEvent.id,
              quantity: 2,
              totalPrice: 1000,
              status: 'CONFIRMED',
              bookedAt: '2026-12-10T10:00:00.000Z',
              updatedAt: '2026-12-10T10:00:00.000Z',
            },
          },
          201,
        );
      }
      if (url.endsWith('/api/bookings/me')) {
        expect(authHeader).toBe('Bearer jwt-user-token');
        return mockJsonResponse({
          bookings: [
            {
              id: 'booking-1',
              userId: 'user-1',
              eventId: sampleUpcomingEvent.id,
              quantity: 2,
              totalPrice: 1000,
              status: bookingStatus,
              bookedAt: '2026-12-10T10:00:00.000Z',
              updatedAt: '2026-12-10T10:00:00.000Z',
              event: sampleUpcomingEvent,
            },
          ],
        });
      }
      if (url.endsWith('/api/bookings/booking-1/cancel')) {
        expect(authHeader).toBe('Bearer jwt-user-token');
        bookingStatus = 'CANCELLED';
        return mockJsonResponse({
          booking: {
            id: 'booking-1',
            userId: 'user-1',
            eventId: sampleUpcomingEvent.id,
            quantity: 2,
            totalPrice: 1000,
            status: 'CANCELLED',
            bookedAt: '2026-12-10T10:00:00.000Z',
            updatedAt: '2026-12-10T11:00:00.000Z',
          },
        });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Incubyte Live Summit')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    const qtyInput = screen.getByRole('spinbutton');
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/successfully booked 2 tickets/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('link', { name: /my bookings/i }));

    await waitFor(() => {
      expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    await waitFor(() => {
      expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/booking-1/cancel',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('blocks non-admin USERs from /admin', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-normal-user');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/api/auth/me')) {
        return mockJsonResponse({
          user: {
            id: 'user-1',
            name: 'Normal User',
            email: 'user@example.com',
            role: 'USER',
          },
        });
      }
      return mockJsonResponse({ events: [] });
    });

    window.history.pushState({}, '', '/admin');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Admin Access Only')).toBeInTheDocument();
    });
  });

  it('lets ADMIN create events and add seats on Admin Dashboard', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-admin-token');
    let events = [sampleUpcomingEvent];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return mockJsonResponse({
          user: {
            id: 'admin-1',
            name: 'Admin',
            email: 'admin@eventpass.com',
            role: 'ADMIN',
          },
        });
      }
      if (url.endsWith('/api/events/search')) {
        return mockJsonResponse({ events });
      }
      if (url.endsWith(`/api/events/${sampleUpcomingEvent.id}/add-seats`)) {
        const updated = { ...sampleUpcomingEvent, availableSeats: 35 };
        events = [updated];
        return mockJsonResponse({ event: updated });
      }
      if (url.endsWith('/api/events') && init?.method === 'POST') {
        const created = {
          ...sampleUpcomingEvent,
          id: '44444444-4444-4444-8444-444444444444',
          eventCode: 'EVT-NEW',
          name: 'Admin Created Event',
        };
        events = [...events, created];
        return mockJsonResponse({ event: created }, 201);
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    window.history.pushState({}, '', '/admin');
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Admin Dashboard' }),
      ).toBeInTheDocument();
    });

    const addSeatsRowBtn = await screen.findByRole('button', {
      name: /add seats/i,
    });
    await user.click(addSeatsRowBtn);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(screen.getByText(/added 10 seats/i)).toBeInTheDocument();
    });
  });

  it('lets ADMIN create, edit, and delete events on Admin Dashboard', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-admin-token');
    let events = [sampleUpcomingEvent];
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return mockJsonResponse({
          user: {
            id: 'admin-1',
            name: 'Admin',
            email: 'admin@eventpass.com',
            role: 'ADMIN',
          },
        });
      }
      if (url.endsWith('/api/events/search')) {
        return mockJsonResponse({ events });
      }
      if (url.endsWith('/api/events') && init?.method === 'POST') {
        const payload = JSON.parse(String(init.body)) as typeof sampleUpcomingEvent;
        const created = {
          ...sampleUpcomingEvent,
          id: '44444444-4444-4444-8444-444444444444',
          eventCode: payload.eventCode,
          name: payload.name,
          venue: payload.venue,
          category: payload.category,
          ticketPrice: payload.ticketPrice,
          availableSeats: payload.availableSeats,
        };
        events = [...events, created];
        return mockJsonResponse({ event: created }, 201);
      }
      if (url.endsWith(`/api/events/${sampleUpcomingEvent.id}`) && init?.method === 'PUT') {
        const updated = { ...sampleUpcomingEvent, name: 'Edited Summit' };
        events = events.map((e) => (e.id === updated.id ? updated : e));
        return mockJsonResponse({ event: updated });
      }
      if (url.endsWith(`/api/events/${sampleUpcomingEvent.id}`) && init?.method === 'DELETE') {
        events = events.filter((e) => e.id !== sampleUpcomingEvent.id);
        return mockJsonResponse({ message: 'Event deleted successfully' });
      }
      return mockJsonResponse({ error: 'Not found' }, 404);
    });

    window.history.pushState({}, '', '/admin');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('Incubyte Live Summit');

    // Create Event
    await user.click(screen.getByRole('button', { name: /create event/i }));
    const createDialog = screen.getByRole('dialog');
    await user.type(within(createDialog).getByPlaceholderText('EVT-2026-01'), 'EVT-NEW-1');
    await user.type(
      within(createDialog).getByPlaceholderText('Technology / Music'),
      'Music',
    );
    await user.type(
      within(createDialog).getByPlaceholderText('Incubyte Tech Conclave'),
      'Jazz Evening',
    );
    await user.type(
      within(createDialog).getByPlaceholderText('Pune Convention Center'),
      'Mumbai',
    );
    const dtInput = createDialog.querySelector('input[type="datetime-local"]')!;
    await user.type(dtInput, '2027-09-20T19:00');
    await user.type(within(createDialog).getByPlaceholderText('499.00'), '350');
    await user.type(within(createDialog).getByPlaceholderText('100'), '50');
    await user.click(
      within(createDialog).getByRole('button', { name: /create event/i }),
    );

    await screen.findByText(/created event "Jazz Evening"/i);

    // Edit first event
    const editButtons = screen.getAllByRole('button', { name: /^edit$/i });
    await user.click(editButtons[0]);
    const editDialog = screen.getByRole('dialog');
    const nameInput = within(editDialog).getByDisplayValue('Incubyte Live Summit');
    await user.clear(nameInput);
    await user.type(nameInput, 'Edited Summit');
    await user.click(
      within(editDialog).getByRole('button', { name: /update event/i }),
    );
    await screen.findByText(/updated event "Edited Summit"/i);

    // Delete first event
    const deleteButtons = screen.getAllByRole('button', { name: /^delete$/i });
    await user.click(deleteButtons[0]);
    await screen.findByText(/deleted event "Edited Summit"/i);
  });
});
