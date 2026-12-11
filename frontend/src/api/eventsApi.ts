import type { EventFormInput, EventItem, EventSearchFilters } from '../types';
import { apiRequest } from './client';

const buildSearchQuery = (filters: EventSearchFilters): string => {
  const params = new URLSearchParams();
  if (filters.name?.trim()) params.set('name', filters.name.trim());
  if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
  if (filters.category?.trim()) params.set('category', filters.category.trim());
  if (filters.startDate) {
    const start = filters.startDate.includes('T')
      ? new Date(filters.startDate)
      : new Date(`${filters.startDate}T00:00:00.000Z`);
    params.set('startDate', start.toISOString());
  }
  if (filters.endDate) {
    const end = filters.endDate.includes('T')
      ? new Date(filters.endDate)
      : new Date(`${filters.endDate}T23:59:59.999Z`);
    params.set('endDate', end.toISOString());
  }
  if (filters.minPrice !== undefined && filters.minPrice !== '') {
    params.set('minPrice', filters.minPrice);
  }
  if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
    params.set('maxPrice', filters.maxPrice);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

export const eventsApi = {
  listUpcoming(): Promise<{ events: EventItem[] }> {
    return apiRequest<{ events: EventItem[] }>('/api/events');
  },

  search(filters: EventSearchFilters): Promise<{ events: EventItem[] }> {
    return apiRequest<{ events: EventItem[] }>(
      `/api/events/search${buildSearchQuery(filters)}`,
    );
  },

  create(payload: EventFormInput): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    id: string,
    payload: Partial<EventFormInput>,
  ): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/api/events/${id}`, {
      method: 'DELETE',
    });
  },

  addSeats(id: string, seats: number): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
  },
};
