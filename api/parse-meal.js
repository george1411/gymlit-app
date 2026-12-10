// Vercel serverless function: turns a meal description into food items with calories + macros.
// Env vars (set in Vercel → Project → Settings → Environment Variables):
//   ANTHROPIC_API_KEY  – your Anthropic API key
//   APP_PASSCODE       – any secret phrase; type the same one into the app's Settings
//   ANTHROPIC_MODEL    – optional, defaults to claude-haiku-5-5
import { timingSafeEqual } from 'node:crypto';

const SYSTEM = 'You are a nutrition parser. Given a meal description, return ONLY a JSON array of food items, no prose, no code fences. '
  + 'Each item: {"name": string (short food name), "qty": string (e.g. "3 eggs", "1 slice", "200 g"), '
  + '"kcal": number, "protein": number (grams), "carbs": number (grams), "fat": number (grams)} — realistic estimates. '
  + 'The description may be in Greek or English; answer with English food names. '
  + 'If a photo is given, identify every food on the plate and estimate portion sizes from the photo; use any text as extra detail (e.g. amounts). '
  + 'If the photo shows no food, return [].';

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const pass = process.env.APP_PASSCODE;
  if (!pass || !process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'Server is missing APP_PASSCODE or ANTHROPIC_API_KEY.' });
  if (!same(req.headers['x-app-key'] || '', pass)) return res.status(401).json({ error: 'Wrong passcode' });

  const text = String(req.body?.text || '').trim().slice(0, 500);
  const image = String(req.body?.image || '');
  const m = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (image && (!m || m[2].length > 3_500_000)) return res.status(400).json({ error: 'That photo could not be read — try another.' });
  if (!text && !m) return res.status(400).json({ error: 'Describe a meal or add a photo first.' });
  const content = m
    ? [{ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }, { type: 'text', text: text ? 'Extra details: ' + text : 'Estimate the food in this photo.' }]
    : text;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 800,
        system: SYSTEM,
        messages: [{ role: 'user', content }]
      })
    });
    if (!r.ok) {
      console.error('Anthropic error', r.status, await r.text());
      return res.status(502).json({ error: 'The AI service is unavailable right now — try Manual.' });
    }
    const data = await r.json();
    const raw = (data.content || []).map(c => c.text || '').join('').replace(/```json|```/g, '').trim();
    const start = raw.indexOf('['), end = raw.lastIndexOf(']');
    const items = JSON.parse(raw.slice(start, end + 1));
    if (!Array.isArray(items) || !items.length) return res.status(422).json({ error: m ? "Couldn't spot any food in that photo — try a clearer one or describe it." : "Couldn't understand that meal — try rephrasing." });
    return res.status(200).json({ items: items.slice(0, 20) });
  } catch (e) {
    console.error(e);
    return res.status(422).json({ error: "Couldn't understand that meal — try rephrasing." });
  }
}
