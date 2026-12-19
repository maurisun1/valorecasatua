// ValoreCasaTua — "portineria" dei moduli: controlla la richiesta e la inoltra a Make.
// L'indirizzo Make è segreto: variabile Netlify MAKE_LEAD_WEBHOOK (solo funzioni).

const ALLOWED_ORIGINS = [
  'https://valorecasatua.it',
  'https://www.valorecasatua.it',
  'https://subtle-capybara-40efee.netlify.app'
];
function isAllowedOrigin(o) {
  return ALLOWED_ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+--subtle-capybara-40efee\.netlify\.app$/.test(o);
}
function hdr(h, k) { return h[k] || h[k.toLowerCase()] || ''; }

const MAX_BODY = 20000;      // 20 KB
const MAX_KEYS = 40;
const MAX_LEN = 1500;
const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;

function respond(statusCode, body, origin, extra) {
  return {
    statusCode,
    headers: Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Access-Control-Allow-Origin': origin,
      'Vary': 'Origin'
    }, extra || {}),
    body: JSON.stringify(body)
  };
}

function parseBody(event) {
  const ct = hdr(event.headers || {}, 'content-type');
  const raw = event.body || '';
  if (/application\/json/i.test(ct)) return { data: JSON.parse(raw || '{}'), form: false };
  // invio classico del modulo (senza JavaScript)
  const p = new URLSearchParams(raw);
  const d = {};
  for (const [k, v] of p) d[k] = v;
  return {
    form: true,
    data: {
      pagina: d.origine || d._subject || 'Modulo (senza JS)',
      situazione: d._subject || '',
      nome: d.nome || '', email: d.email || '', whatsapp: d.telefono || '',
      indirizzo: d.comune || d.zona || '', tipo: d.tipo || '', mq: d.mq || '',
      messaggio: d.messaggio || '', privacy: d.privacy ? 'sì' : '', hp: d.hp || '',
      _next: d._next || ''
    }
  };
}

exports.handler = async function (event) {
  const h = event.headers || {};
  const origin = hdr(h, 'origin');
  const corsOrigin = isAllowedOrigin(origin) ? origin : 'https://valorecasatua.it';

  if (event.httpMethod === 'OPTIONS') return respond(204, {}, corsOrigin);
  if (event.httpMethod !== 'POST') return respond(405, { ok: false }, corsOrigin);

  // 1) solo dal sito
  if (origin && !isAllowedOrigin(origin)) return respond(403, { ok: false }, corsOrigin);
  if (!origin && hdr(h, 'sec-fetch-site') === 'cross-site') return respond(403, { ok: false }, corsOrigin);

  // 2) dimensione
  if ((event.body || '').length > MAX_BODY) return respond(413, { ok: false }, corsOrigin);

  let parsed;
  try { parsed = parseBody(event); } catch (_) { return respond(400, { ok: false }, corsOrigin); }
  const src = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};

  // 3) pulizia campi: solo testo/numeri, lunghezza limitata
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(src)) {
    if (n >= MAX_KEYS) break;
    if (!/^[a-z0-9_]{1,40}$/i.test(k)) continue;
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') continue;
    out[k] = String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, MAX_LEN);
    n++;
  }

  const thanks = parsed.form
    ? { statusCode: 303, headers: { Location: /^\/grazie-checklist\/?$/.test(out._next || '') ? '/grazie-checklist/' : '/grazie/', 'Cache-Control': 'no-store' }, body: '' }
    : null;
  const okResp = () => thanks || respond(200, { ok: true }, corsOrigin);

  // 4) trappole anti-robot: rispondiamo "ok" ma non inoltriamo
  if (out.hp) return okResp();
  const t = Number(out._t || 0);
  if (t && t < 2500) return okResp();           // modulo compilato in meno di 2,5 secondi
  delete out._t; delete out._next;

  // 5) contenuto minimo e email credibile
  if (out.email && !EMAIL_RE.test(out.email)) return respond(400, { ok: false, error: 'EMAIL_NON_VALIDA' }, corsOrigin);
  if (!out.email && !out.whatsapp && !out.nome) return respond(400, { ok: false }, corsOrigin);

  const hook = process.env.MAKE_LEAD_WEBHOOK;
  if (!hook) { console.error('MAKE_LEAD_WEBHOOK mancante'); return respond(500, { ok: false }, corsOrigin); }

  try {
    const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(out) });
    if (!r.ok) { console.error('Make HTTP', r.status); return respond(502, { ok: false }, corsOrigin); }
  } catch (e) {
    console.error('Make non raggiungibile:', e.message);
    return respond(502, { ok: false }, corsOrigin);
  }
  return okResp();
};
