// This runs on Vercel's servers, never in the visitor's browser.
// Your API key stays here, hidden, and is never sent to anyone viewing the page.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { usedTitles } = req.body || {};

  const prompt = `You are a poet writing very short motivational and inspirational poems in a specific established style.

Rules:
- 3 to 5 short lines
- No rhyme required
- Never use em dashes, en dashes, or hyphens as punctuation
- No religious references
- Center each poem on one clear metaphor from nature or everyday life
- End on a quiet, resonant turn, not a cliche
- Tone: grounded, warm, a little wise. Not preachy, not greeting card sappy
- Do not repeat any of these previously used titles or their central images: ${usedTitles || "none yet"}

Respond with ONLY a JSON object, no markdown formatting, no code fences, no preamble, matching exactly this shape:
{"title": "one or two word title", "lines": ["line one", "line two", "line three"], "category": "dark-warm" | "warm-grounding" | "airy-hopeful" | "soft-calm", "motif": "crack-light" | "roots" | "stars" | "water-sand" | "branches" | "path"}

Pick category based on emotional register: dark-warm for courage/facing fear themes, warm-grounding for belonging/gratitude/growth themes, airy-hopeful for hope/renewal/new beginnings themes, soft-calm for letting go/stillness/patience themes. Pick motif to visually echo the poem's central image.`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: "Anthropic API error", detail: errText });
    }

    const data = await response.json();
    const text = data.content.map((b) => b.text || "").join("");
    const clean = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: "Failed to generate poem", detail: String(err) });
  }
}
