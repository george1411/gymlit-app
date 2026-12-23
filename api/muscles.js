// Vercel serverless function: names the main muscle group for custom exercises.
// Uses the same env vars as parse-meal.js (ANTHROPIC_API_KEY, APP_PASSCODE, optional ANTHROPIC_MODEL).
import { aiCaller } from '../lib/auth.js';

const GROUPS = ['Chest', 'Upper chest', 'Lower chest', 'Shoulders', 'Side delts', 'Rear delts', 'Back', 'Lats', 'Traps',
  'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Full body', 'Cardio'];

const SYSTEM = 'You label gym exercises with the main muscle group they train. '
  + `Use exactly one label from this list: ${GROUPS.join(', ')}. `
  + 'Names may be in Greek or English, misspelled or abbreviated. '
  + 'Return ONLY a JSON object mapping each exercise name exactly as given to its label. No prose, no code fences.';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const caller = aiCaller(req, res);
  if (!caller) return;

  const names = (Array.isArray(req.body?.names) ? req.body.names : [])
    .map(n => String(n).trim().slice(0, 80)).filter(Boolean).slice(0, 40);
  if (!names.length) return res.status(400).json({ error: 'No exercise names' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': caller.key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 600,
        system: SYSTEM,
        messages: [{ role: 'user', content: JSON.stringify(names) }]
      })
    });
    if (!r.ok) { console.error('Anthropic error', r.status, await r.text()); return res.status(502).json({ error: 'AI unavailable' }); }
    const data = await r.json();
    const raw = (data.content || []).map(c => c.text || '').join('').replace(/```json|```/g, '').trim();
    const obj = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const muscles = {};
    for (const n of names) {
      const v = obj[n];
      if (typeof v === 'string') muscles[n] = GROUPS.find(g => g.toLowerCase() === v.trim().toLowerCase()) || v.trim().slice(0, 24);
    }
    const u = data.usage || {};
    return res.status(200).json({ muscles, usage: { input: u.input_tokens, output: u.output_tokens } });
  } catch (e) {
    console.error(e);
    return res.status(422).json({ error: 'Could not label exercises' });
  }
}
