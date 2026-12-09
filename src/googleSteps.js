import { useData, useUI } from './store';
import { todayKey, addDays } from './dates';

let inflight = null;

/** Pull the last 14 days of steps from Google Health (via /api/steps). */
export function syncSteps({ force = false } = {}) {
  const s = useData.getState();
  if (!s.googleRefresh || !s.aiKey || !navigator.onLine) return Promise.resolve({ ok: false });
  if (!force && s.stepsSyncedAt && Date.now() - s.stepsSyncedAt < 10 * 60 * 1000) return Promise.resolve({ ok: true, skipped: true });
  if (inflight) return inflight;
  const end = todayKey(), start = addDays(end, -13);
  inflight = (async () => {
    try {
      const r = await fetch('/api/steps', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-app-key': s.aiKey },
        body: JSON.stringify({ refresh_token: s.googleRefresh, start, end })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = d.error === 'reconnect' ? 'Google access expired — tap Connect again.' : r.status === 401 ? 'Wrong AI passcode.' : (d.error || 'Sync failed.');
        useData.getState().setSettings({ googleError: msg });
        return { ok: false, error: msg };
      }
      useData.setState(st => ({ steps: { ...st.steps, ...d.steps }, stepsSyncedAt: Date.now(), googleError: '' }));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not reach the server.' };
    } finally { inflight = null; }
  })();
  return inflight;
}

export function connectGoogle() {
  const k = useData.getState().aiKey;
  location.href = '/api/google/start?k=' + encodeURIComponent(k);
}

/** After Google sends us back, the token (or an error) arrives in the URL fragment. */
export function handleGoogleRedirect() {
  const h = location.hash;
  if (!h.startsWith('#gh=') && !h.startsWith('#gh_error=')) return;
  const val = decodeURIComponent(h.slice(h.indexOf('=') + 1));
  history.replaceState(null, '', location.pathname + location.search);
  if (h.startsWith('#gh=')) {
    useData.getState().setSettings({ googleRefresh: val, googleError: '', stepsSyncedAt: null });
    syncSteps({ force: true });
  } else {
    useData.getState().setSettings({ googleError: val });
  }
  history.pushState({ gl: 1 }, '');
  useUI.setState({ sheet: 'settings' });
}
