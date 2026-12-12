// Vercel serverless function: turns a meal description into food items with calories + macros.
// Env vars (set in Vercel → Project → Settings → Environment Variables):
//   ANTHROPIC_API_KEY  – your Anthropic API key
//   APP_PASSCODE       – any secret phrase; type the same one into the app's Settings
//   ANTHROPIC_MODEL    – optional, defaults to claude-haiku-5-5
import { timingSafeEqual } from 'node:crypto';

const SYSTEM = 'You are a nutrition estimator. Log every food and drink in the user\'s meal with the log_foods tool, with realistic estimates of amount, calories and macros. '
  + 'The description may be in Greek or English; use short English food names. '
  + 'If a photo is given, identify every food and drink in it (including packaged items like bread rolls, cans, sauce packets) and estimate portions from the photo; use any text as extra detail. '
  + 'Plain water has 0 kcal — skip it. If there is no food at all, call the tool with an empty list.';

const TOOL = {
  name: 'log_foods',
  description: 'Log the foods in the meal.',
  input_schema: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Short food name' },
            qty: { type: 'string', description: 'Amount, e.g. "3 skewers", "1 can (330 ml)", "150 g"' },
            kcal: { type: 'number' }, protein: { type: 'number', description: 'grams' },
            carbs: { type: 'number', description: 'grams' }, fat: { type: 'number', description: 'grams' }
          },
          required: ['name', 'qty', 'kcal', 'protein', 'carbs', 'fat']
        }
      }
    },
    required: ['items']
  }
};

export const maxDuration = 60;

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

  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 2000,
        system: SYSTEM,
        tools: [TOOL],
        tool_choice: { type: 'tool', name: 'log_foods' },
        messages: [{ role: 'user', content }]
      })
    });
  } catch (e) {
    console.error('fetch failed', e);
    return res.status(502).json({ error: "Couldn't reach the AI service — try again." });
  }
  if (!r.ok) {
    const body = await r.text();
    console.error('Anthropic error', r.status, body);
    let msg = ''; try { msg = JSON.parse(body).error?.message || ''; } catch {}
    return res.status(502).json({ error: `AI error ${r.status}${msg ? ': ' + msg.slice(0, 140) : ''}` });
  }
  const data = await r.json().catch(() => ({}));
  const use = (data.content || []).find(c => c.type === 'tool_use');
  const items = (use?.input?.items || []).filter(it => it && it.name);
  if (!items.length) {
    console.error('No items', data.stop_reason, JSON.stringify(data.content || []).slice(0, 500));
    return res.status(422).json({ error: m ? "Couldn't spot any food in that photo — try a clearer one or describe it." : "Couldn't understand that meal — try rephrasing." });
  }
  return res.status(200).json({ items: items.slice(0, 20) });
}
