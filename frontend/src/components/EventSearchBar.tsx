import { useState, type FormEvent } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type { EventSearchFilters } from '../types';

const EMPTY_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventSearchBar({
  onSearch,
  onReset,
  isLoading,
}: {
  onSearch: (filters: EventSearchFilters) => void;
  onReset: () => void;
  isLoading: boolean;
}) {
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_FILTERS);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const updateField = (key: keyof EventSearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(filters);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="text"
          value={filters.name ?? ''}
          onChange={(e) => updateField('name', e.target.value)}
          placeholder="Search event name..."
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <input
          type="text"
          value={filters.venue ?? ''}
          onChange={(e) => updateField('venue', e.target.value)}
          placeholder="Filter by venue..."
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <input
          type="text"
          value={filters.category ?? ''}
          onChange={(e) => updateField('category', e.target.value)}
          placeholder="Category (e.g. Music, Tech)..."
          className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isLoading}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            Search
          </button>
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            title="Date & Price Filters"
            className="flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2.5 text-slate-700 transition hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset Filters"
            className="flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2.5 text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showAdvanced ? (
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-500">
              From Date
            </label>
            <input
              type="date"
              value={filters.startDate ?? ''}
              onChange={(e) => updateField('startDate', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">
              To Date
            </label>
            <input
              type="date"
              value={filters.endDate ?? ''}
              onChange={(e) => updateField('endDate', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">
              Min Price (INR)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice ?? ''}
              onChange={(e) => updateField('minPrice', e.target.value)}
              placeholder="0"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">
              Max Price (INR)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice ?? ''}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              placeholder="5000"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      ) : null}
    </form>
  );
}
