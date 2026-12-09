// Step 1 of connecting Google Health: send the user to Google's sign-in page.
import { SCOPE, sameSecret, baseUrl, makeState, missingConfig } from '../../lib/google.js';

export default function handler(req, res) {
  const missing = missingConfig();
  if (missing.length) return res.redirect(302, '/#gh_error=' + encodeURIComponent('Server is missing ' + missing.join(', ')));
  if (!sameSecret(req.query.k, process.env.APP_PASSCODE)) return res.redirect(302, '/#gh_error=' + encodeURIComponent('Wrong passcode'));
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: baseUrl(req) + '/api/google/callback',
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state: makeState()
  });
  res.redirect(302, 'https://accounts.google.com/o/oauth2/v2/auth?' + params);
}
