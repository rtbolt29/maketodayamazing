// Renders today's poem as a real image (PNG) that Facebook can fetch and post.
// Uses @vercel/og, which is lightweight and built for exactly this.

import { ImageResponse } from '@vercel/og';
import { kv } from '@vercel/kv';

export const config = { runtime: 'edge' };

const CATEGORY_BASE = {
  'dark-warm': ['#0d1220', '#131b30', '#1c2b4a'],
  'warm-grounding': ['#2c2416', '#4d3c22', '#8a6a3a'],
  'airy-hopeful': ['#101426', '#212a4a', '#6c4a63', '#c97b5c'],
  'soft-calm': ['#cfa77a', '#d9bd93', '#a9c4c4', '#7fa6ab'],
};

const CATEGORY_TEXT = {
  'dark-warm': { poem: '#eef2fb', label: '#9fb4dd' },
  'warm-grounding': { poem: '#fff8ea', label: '#f0dcae' },
  'airy-hopeful': { poem: '#fff5ee', label: '#ffd9c2' },
  'soft-calm': { poem: '#26312f', label: '#2f4144' },
};

function buildGradient(category) {
  const stops = CATEGORY_BASE[category] || CATEGORY_BASE['dark-warm'];
  const step = 100 / (stops.length - 1);
  const gradientStops = stops.map((c, i) => `${c} ${Math.round(i * step)}%`).join(', ');
  return `linear-gradient(165deg, ${gradientStops})`;
}

export default async function handler(req) {
  const poem = await kv.get('poem:today');

  if (!poem) {
    return new Response('No poem generated yet today', { status: 404 });
  }

  const colors = CATEGORY_TEXT[poem.category] || CATEGORY_TEXT['dark-warm'];
  const background = buildGradient(poem.category);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1350px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background,
          padding: '140px',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 32,
            letterSpacing: 10,
            textTransform: 'uppercase',
            color: colors.label,
            marginBottom: 64,
          }}
        >
          {poem.title}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            fontSize: 62,
            lineHeight: 1.5,
            color: colors.poem,
            textAlign: 'center',
            fontFamily: 'serif',
          }}
        >
          {poem.lines.map((line, i) => (
            <div key={i} style={{ display: 'flex' }}>
              {line}
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1080, height: 1350 }
  );
}
