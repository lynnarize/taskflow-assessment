'use client';

import { useCallback, useEffect, useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { trackEvent } from '@/lib/tracker';
import { EventsResponse } from '@/lib/types';

export default function EventsPage() {
  const { user } = useAuth();

  const [eventsData, setEventsData] = useState<EventsResponse | null>(null);
  const [eventNameFilter, setEventNameFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [testSent, setTestSent] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: '1', limit: '30' });
      if (eventNameFilter) params.set('eventName', eventNameFilter);

      const res = await apiFetch<EventsResponse>(
        `/events?${params.toString()}`,
      );
      setEventsData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [eventNameFilter]);

  useEffect(() => {
    if (!user) return;
    void loadEvents();
  }, [user, loadEvents]);

  async function handleSendTestEvent() {
    setTestSent(false);
    const ok = await trackEvent('verification_ping', {
      source: 'events_dashboard',
      timestamp: new Date().toISOString(),
    });
    if (ok) {
      setTestSent(true);
      await loadEvents();
    }
  }

  return (
    <ProtectedRoute>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Website Event Tracking
            </h1>
            <p className="text-sm text-slate-500">
              Live MongoDB event log for verifying tracked actions. Scope:{' '}
              <span className="font-semibold text-slate-700">
                {eventsData?.scope === 'ALL_USERS'
                  ? 'All Users (ADMIN)'
                  : 'Your Own Events (MEMBER)'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSendTestEvent}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Send Test Event
            </button>
            <button
              onClick={() => loadEvents()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
        </div>

        {testSent && (
          <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            Test event (<code>verification_ping</code>) saved to MongoDB and
            loaded below.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Summary Cards */}
        {eventsData && (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs text-slate-500">Total Captured Events</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {eventsData.meta.total}
              </div>
            </div>
            {eventsData.summary.slice(0, 3).map((item) => (
              <div
                key={item.eventName}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="truncate text-xs text-slate-500">
                  {item.eventName}
                </div>
                <div className="mt-1 text-2xl font-bold text-indigo-600">
                  {item.count}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter Bar */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium text-slate-700">
            Filter by Event:
          </label>
          <select
            value={eventNameFilter}
            onChange={(e) => setEventNameFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Events</option>
            <option value="page_view">page_view</option>
            <option value="user_login">user_login</option>
            <option value="user_register">user_register</option>
            <option value="task_created">task_created</option>
            <option value="task_updated">task_updated</option>
            <option value="task_status_changed">task_status_changed</option>
            <option value="task_deleted">task_deleted</option>
            <option value="task_searched">task_searched</option>
            <option value="comment_added">comment_added</option>
            <option value="verification_ping">verification_ping</option>
          </select>
        </div>

        {/* Event Log Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading events...
            </div>
          ) : !eventsData || eventsData.data.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No events captured yet. Click &quot;Send Test Event&quot; or create
              a task to see events appear here.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Path</th>
                  <th className="px-4 py-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eventsData.data.map((evt) => (
                  <tr key={evt._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {new Date(evt.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-medium text-indigo-700">
                        {evt.eventName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {evt.userEmail ?? 'Anonymous'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {evt.path}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {JSON.stringify(evt.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
