import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackEvent } from '@/lib/tracker';

describe('trackEvent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('sends POST /events with Bearer token and metadata', async () => {
    localStorage.setItem('taskflow_token', 'demo-jwt');
    const fetchSpy = vi
      .spyOn(global, 'fetch')
      .mockResolvedValue({ ok: true } as Response);

    const ok = await trackEvent('task_created', { taskId: 42 }, '/tasks');

    expect(ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:4000/api/events',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer demo-jwt',
        },
        body: JSON.stringify({
          eventName: 'task_created',
          path: '/tasks',
          metadata: { taskId: 42 },
        }),
      }),
    );
  });

  it('returns false without throwing if network fails', async () => {
    vi.spyOn(global, 'fetch').mockRejectedValue(new Error('Network down'));

    const ok = await trackEvent('page_view', {}, '/login');
    expect(ok).toBe(false);
  });
});
