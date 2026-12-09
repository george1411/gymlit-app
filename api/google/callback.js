// Step 2: Google sends the user back here; swap the code for a long-lived refresh token
// and hand it to the app in the URL fragment (fragments are never sent to servers or logs).
import { baseUrl, checkState } from '../../lib/google.js';

export default async function handler(req, res) {
  const fail = msg => res.redirect(302, '/#gh_error=' + encodeURIComponent(msg));
  if (req.query.error) return fail(req.query.error === 'access_denied' ? 'You cancelled the Google sign-in' : String(req.query.error));
  if (!checkState(req.query.state)) return fail('Sign-in expired — try again');
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code || ''),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: baseUrl(req) + '/api/google/callback',
        grant_type: 'authorization_code'
      })
    });
    const data = await r.json();
    if (!r.ok || !data.refresh_token) { console.error('token exchange', r.status, data); return fail('Google did not return access — try again'); }
    return res.redirect(302, '/#gh=' + encodeURIComponent(data.refresh_token));
  } catch (e) {
    console.error(e);
    return fail('Could not reach Google');
  }
}
