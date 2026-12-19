// ════════════════════════════════════════════
//  ValoreCasaTua.it — Google Places Autocomplete (Places API New)
// ════════════════════════════════════════════
const https = require('https');

// ── Sicurezza: solo chiamate dal sito ValoreCasaTua (dic 2026) ──
const ALLOWED_ORIGINS = [
  'https://valorecasatua.it',
  'https://www.valorecasatua.it',
  'https://subtle-capybara-40efee.netlify.app'
];
function isAllowedOrigin(o) {
  return ALLOWED_ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+--subtle-capybara-40efee\.netlify\.app$/.test(o);
}
function requestOrigin(event) {
  const h = event.headers || {};
  return h.origin || h.Origin || '';
}
// true se la richiesta arriva chiaramente da un altro sito
function isForeignRequest(event) {
  const h = event.headers || {};
  const origin = requestOrigin(event);
  if (origin) return !isAllowedOrigin(origin);
  const site = h['sec-fetch-site'] || h['Sec-Fetch-Site'] || '';
  return site === 'cross-site';
}
function corsOrigin(event) {
  const o = requestOrigin(event);
  return isAllowedOrigin(o) ? o : 'https://valorecasatua.it';
}


function httpsPostJson(hostname, path, extraHeaders, bodyObj) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(bodyObj);
    const req = https.request({
      hostname, path, method: 'POST',
      headers: Object.assign({
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }, extraHeaders)
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => { try { resolve({ status: res.statusCode, json: JSON.parse(data || '{}') }); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': corsOrigin(event), 'Vary': 'Origin', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' };
  if (isForeignRequest(event)) return { statusCode: 403, headers, body: JSON.stringify({ predictions: [], error: 'FORBIDDEN' }) };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers };

  const q = event.queryStringParameters || {};
  const input = String(q.input || '').trim();
  const rawTypes = q.types || 'address';
  if (!input || input.length < 2 || input.length > 100) {
    return { statusCode: 200, headers, body: JSON.stringify({ predictions: [] }) };
  }

  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) { console.error('MISSING_API_KEY'); return { statusCode: 500, headers, body: JSON.stringify({ predictions: [], error: 'SERVICE_UNAVAILABLE' }) }; }
  const reqBody = { input, includedRegionCodes: ['it'], languageCode: 'it' };
  if (rawTypes === '(cities)') {
    reqBody.includedPrimaryTypes = ['locality', 'administrative_area_level_3'];
  }

  try {
    const { status, json } = await httpsPostJson(
      'places.googleapis.com',
      '/v1/places:autocomplete',
      { 'X-Goog-Api-Key': key },
      reqBody
    );
    const predictions = (json.suggestions || [])
      .filter(s => s.placePrediction)
      .slice(0, 5)
      .map(s => {
        const p = s.placePrediction;
        const sf = p.structuredFormat || {};
        return {
          description: (p.text && p.text.text) || '',
          place_id: p.placeId || '',
          main_text: (sf.mainText && sf.mainText.text) || (p.text && p.text.text) || '',
          secondary_text: (sf.secondaryText && sf.secondaryText.text) || ''
        };
      });
    const out = { predictions };
    if (!predictions.length && (json.error || status >= 400)) {
      out.status = (json.error && json.error.status) || ('HTTP_' + status);
      console.error('Places API (New) error:', out.status, '|', (json.error && json.error.message) || '');
    }
    return { statusCode: 200, headers, body: JSON.stringify(out) };
  } catch (err) {
    console.error('Places fetch failed:', err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ predictions: [], error: 'SERVICE_UNAVAILABLE' }) };
  }
};
