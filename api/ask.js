// Vercel serverless function: "Ask GymLit" — answers questions about the user's own data.
// The phone sends a text summary of its data with each question; nothing is stored here.
import { aiCaller } from '../lib/auth.js';

const SYSTEM = `You are the assistant inside GymLit, a personal fitness app. You answer questions about the user's own training, food, body weight, steps and water, using ONLY the data below.
Rules:
- Base every number on the data. Count carefully. For muscle-group totals, use the app's own numbers ("DONE SETS PER MUSCLE", given as done/goal per group and per muscle; goal 0 means not tracked) and the [muscle/group] tags, so your answer matches what the app shows.
- If the data doesn't contain the answer, say so plainly. Never invent workouts, meals or numbers.
- Be short and direct, like a coach texting: usually 1–4 sentences, or a short list. When listing exercises, use one line per item: "- Exercise · Day — n sets".
- You may give brief, practical advice when asked, based on the data and sound training knowledge. Each exercise is tagged with ONE main muscle, but exercises also work other muscles (rows and pulldowns also hit traps and rear delts; presses hit triceps and front delts) — use that knowledge when judging balance, and say so.
- A goal of 0 means the user turned that muscle OFF in Goals (it isn't counted), not that it gets no work. Say "you have it turned off in Goals" and mention they can turn it on there.
- Reply in the same language as the question (Greek or English). Use **bold** for key numbers. No headings, no tables.

USER DATA:
`;

export const maxDuration = 60;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const caller = aiCaller(req, res);
  if (!caller) return;

  const question = String(req.body?.question || '').trim().slice(0, 600);
  const context = String(req.body?.context || '').slice(0, 70000);
  if (!question) return res.status(400).json({ error: 'Ask a question first.' });

  // earlier turns of this chat (short)
  const hist = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
  const messages = [];
  for (const t of hist) {
    const role = t?.role === 'assistant' ? 'assistant' : t?.role === 'user' ? 'user' : null;
    const text = String(t?.text || '').slice(0, 2000);
    if (!role || !text) continue;
    if (messages.length && messages[messages.length - 1].role === role) messages[messages.length - 1].content += '\n' + text;
    else messages.push({ role, content: text });
  }
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (messages.length && messages[messages.length - 1].role === 'user') messages.pop();
  messages.push({ role: 'user', content: question });

  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': caller.key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 1000,
        // the data summary is cached: follow-up questions within ~5 minutes pay a fraction for it
        system: [
          { type: 'text', text: SYSTEM + (context || '(no data yet)'), cache_control: { type: 'ephemeral' } }
        ],
        messages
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
    if (caller.who === 'owner' && /credit balance is too low/i.test(msg)) return res.status(402).json({ error: 'Your AI credit has run out. Top up at console.anthropic.com, then update the balance in Settings.' });
    if (caller.who === 'beta' && (r.status === 429 || /limit|credit|billing/i.test(msg))) return res.status(429).json({ error: "This month's AI budget for the beta is used up." });
    return res.status(502).json({ error: msg ? 'AI error: ' + msg : 'The AI service returned an error — try again.' });
  }
  const data = await r.json();
  const answer = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  if (!answer) return res.status(502).json({ error: 'No answer came back — try asking again.' });
  const u = data.usage || {};
  return res.status(200).json({ answer, usage: { input: u.input_tokens, cacheWrite: u.cache_creation_input_tokens, cacheRead: u.cache_read_input_tokens, output: u.output_tokens } });
}
