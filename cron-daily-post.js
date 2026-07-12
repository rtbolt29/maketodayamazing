// This runs automatically once a day (see vercel.json for the schedule).
// It writes a new poem, stores it, and posts it to your Facebook Page.

import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  // Optional but recommended: protect this endpoint so only Vercel's own
  // cron scheduler can trigger it, not random visitors hitting the URL.
  const authHeader = req.headers['authorization'];
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const today = new Date().toISOString().slice(0, 10);

  try {
    let poem = await kv.get(`poem:date:${today}`);

    if (!poem) {
      const history = (await kv.get('poem:history')) || [];
      poem = await generatePoem(history.slice(-60));

      await kv.set(`poem:date:${today}`, poem);
      await kv.set('poem:today', poem); // read by api/poem-image.js
      history.push(poem.title);
      await kv.set('poem:history', history);
    }

    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const imageUrl = `https://${host}/api/poem-image`;
    const caption = `${poem.title}\n\n${poem.lines.join('\n')}`;

    const fbResponse = await fetch(
      `https://graph.facebook.com/v19.0/${process.env.FB_PAGE_ID}/photos`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: imageUrl,
          caption,
          access_token: process.env.FB_PAGE_ACCESS_TOKEN,
        }),
      }
    );

    const fbData = await fbResponse.json();

    if (!fbResponse.ok) {
      return res.status(502).json({ error: 'Facebook post failed', detail: fbData });
    }

    return res.status(200).json({ poem, facebook: fbData });
  } catch (err) {
    return res.status(500).json({ error: 'Daily post failed', detail: String(err) });
  }
}

async function generatePoem(historyTitles) {
  const usedTitles = historyTitles.join(', ') || 'none yet';

  const prompt = `You are a poet writing very short motivational and inspirational poems in a specific established style.

Rules:
- 3 to 5 short lines
- No rhyme required
- Never use em dashes, en dashes, or hyphens as punctuation
- No religious references
- Center each poem on one clear metaphor from nature or everyday life
- End on a quiet, resonant turn, not a cliche
- Tone: grounded, warm, a little wise. Not preachy, not greeting card sappy
- Do not repeat any of these previously used titles or their central images: ${usedTitles}

Respond with ONLY a JSON object, no markdown formatting, no code fences, no preamble, matching exactly this shape:
{"title": "one or two word title", "lines": ["line one", "line two", "line three"], "category": "dark-warm" | "warm-grounding" | "airy-hopeful" | "soft-calm"}

Pick category based on emotional register: dark-warm for courage/facing fear themes, warm-grounding for belonging/gratitude/growth themes, airy-hopeful for hope/renewal/new beginnings themes, soft-calm for letting go/stillness/patience themes.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  const data = await response.json();
  const text = data.content.map((b) => b.text || '').join('');
  const clean = text.replace(/```json|```/g, '').trim();
  return JSON.parse(clean);
}
