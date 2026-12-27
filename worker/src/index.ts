export interface Env {
  GEMINI_API_KEY: string;
}

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:4173',
  'https://aheiner2001.github.io',
  'https://sandbox-ed1e2.web.app',
  'https://sandbox-ed1e2.firebaseapp.com',
];

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o)) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
    }
    if (origin && !ALLOWED_ORIGINS.some((o) => origin.startsWith(o))) {
      return new Response(JSON.stringify({ error: 'Origin not allowed' }), { status: 403, headers });
    }

    try {
      const body = (await request.json()) as { text?: string; imageBase64?: string; mimeType?: string };
      if (!body.text?.trim() && !body.imageBase64) {
        return new Response(JSON.stringify({ error: 'Provide recipe text or an image.' }), { status: 400, headers });
      }

      const parts: Array<Record<string, unknown>> = [
        {
          text: `Extract the recipe from the provided text or image and return ONLY valid JSON with these fields:
{
  "title": "Recipe Name",
  "subtitle": "Short 1-sentence description",
  "category": "Dinners",
  "prepTime": "15 mins",
  "cookTime": "30 mins",
  "servings": "4",
  "storyNote": "",
  "ingredients": ["1 cup flour"],
  "instructions": ["Preheat oven to 350F."]
}
Valid categories: "Dinners", "Baking & Desserts", "Soups & Salads", "Breakfast", "Family Favorites", "Other".`,
        },
      ];

      if (body.text?.trim()) {
        parts.push({ text: `Recipe notes:\n${body.text.trim()}` });
      }
      if (body.imageBase64) {
        parts.push({
          inline_data: {
            mime_type: body.mimeType || 'image/jpeg',
            data: body.imageBase64,
          },
        });
      }

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );

      if (!geminiRes.ok) {
        if (geminiRes.status === 429) {
          return new Response(
            JSON.stringify({
              code: 'QUOTA_EXCEEDED',
              error: 'Free AI limit reached for right now. Please wait a minute or use the manual Copy Prompt option below.',
            }),
            { status: 429, headers: { ...headers, 'Content-Type': 'application/json' } }
          );
        }
        const errText = await geminiRes.text();
        return new Response(
          JSON.stringify({ error: `AI service is temporarily unavailable (${geminiRes.status}).`, details: errText }),
          { status: geminiRes.status, headers: { ...headers, 'Content-Type': 'application/json' } }
        );
      }

      const geminiJson = (await geminiRes.json()) as any;
      const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) {
        return new Response(
          JSON.stringify({ error: 'Could not find a recipe in that photo or text. Try a clearer photo or paste the text.' }),
          { status: 422, headers: { ...headers, 'Content-Type': 'application/json' } }
        );
      }
      const parsed = JSON.parse(rawText);
      if (!parsed?.title && (!Array.isArray(parsed?.ingredients) || parsed.ingredients.length === 0)) {
        return new Response(
          JSON.stringify({ error: 'Could not find a recipe in that photo or text. Try a clearer photo or paste the text.' }),
          { status: 422, headers: { ...headers, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(JSON.stringify({ recipe: parsed }), {
        status: 200,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    } catch (err: any) {
      return new Response(JSON.stringify({ error: err?.message || 'Failed to extract recipe' }), {
        status: 500,
        headers,
      });
    }
  },
};
