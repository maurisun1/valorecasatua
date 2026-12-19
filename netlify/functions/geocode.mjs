import core from '../lib/geocode-core.cjs';

// Adattatore: formato moderno Netlify (Request/Response) sopra la logica esistente
async function run(handler, req) {
  const url = new URL(req.url);
  const event = {
    httpMethod: req.method,
    headers: Object.fromEntries(req.headers),
    queryStringParameters: Object.fromEntries(url.searchParams),
    body: (req.method === 'GET' || req.method === 'HEAD') ? null : await req.text()
  };
  const r = await handler(event);
  return new Response(r.body ?? '', { status: r.statusCode, headers: r.headers || {} });
}

export default (req) => run(core.handler, req);

// Limite: 20 richieste al minuto per visitatore (oltre: errore 429)
export const config = {
  path: '/api/geocode',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 20 }
};
