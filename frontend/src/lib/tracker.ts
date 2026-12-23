import { API_URL, getStoredToken } from './api';

export interface TrackEventPayload {
  eventName: string;
  path: string;
  metadata?: Record<string, unknown>;
}

/**
 * Sends a website analytics event to NestJS -> MongoDB.
 * Runs fire-and-forget so tracking never blocks or crashes the UI.
 */
export async function trackEvent(
  eventName: string,
  metadata: Record<string, unknown> = {},
  customPath?: string,
): Promise<boolean> {
  try {
    const path =
      customPath ||
      (typeof window !== 'undefined' ? window.location.pathname : '/');
    const token = getStoredToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const payload: TrackEventPayload = { eventName, path, metadata };

    const res = await fetch(`${API_URL}/events`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    return res.ok;
  } catch {
    return false;
  }
}
