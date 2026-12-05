/**
 * NOVA — servicio de videos (Cloudflare Pages Function: responde en /<id del video>).
 * Drive rechaza (403) que otros sitios reproduzcan sus archivos, así que este servicio los pide a Drive
 * desde el servidor y se los entrega a la página con avance por rangos: el navegador reproduce el
 * archivo ORIGINAL (máxima calidad), arranca solo y la portada se puede capturar en el panel.
 * Seguridad: solo entrega videos registrados en la biblioteca de NOVA (lo confirma el servidor de
 * Apps Script); cualquier otro archivo de Drive responde 404. No guarda copias ni credenciales.
 */
const API = 'https://script.google.com/macros/s/AKfycbxDEWETdbAyl2s_CyzOYZABFrVQa4vaeToKfrGoPVgyncY-eKymAIyl1_eH9oODD7MA/exec';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type'
};
const permitidos = new Map(); // id → { ok, vence } (memoria del servicio)

async function permitido(id) {
  const c = permitidos.get(id);
  if (c && c.vence > Date.now()) return c.ok;
  let ok = false;
  try {
    const r = await fetch(API + '?accion=esVideo&id=' + encodeURIComponent(id), { redirect: 'follow' });
    const j = await r.json();
    ok = !!(j && j.ok && j.video);
  } catch (e) { return c ? c.ok : false; }
  if (permitidos.size > 500) permitidos.clear();
  permitidos.set(id, { ok, vence: Date.now() + (ok ? 3600e3 : 120e3) });
  return ok;
}

async function pedirADrive(id, range) {
  const base = 'https://drive.usercontent.google.com/download?id=' + id + '&export=download';
  const h = range ? { Range: range } : {};
  let r = await fetch(base, { headers: h });
  if ((r.headers.get('content-type') || '').includes('text/html')) {
    // Archivos grandes: Drive pide confirmar que no se pudo revisar por virus.
    const html = await r.text();
    const uuid = (html.match(/name="uuid" value="([^"]+)"/) || [])[1];
    if (!uuid) return null;
    r = await fetch(base + '&confirm=t&uuid=' + encodeURIComponent(uuid), { headers: h });
    if ((r.headers.get('content-type') || '').includes('text/html')) return null;
  }
  return r.ok ? r : null;
}

export async function onRequest({ request: req }) {
  {
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Max-Age': '86400' } });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Método no permitido', { status: 405, headers: CORS });
    const id = new URL(req.url).pathname.slice(1);
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(id) || !(await permitido(id))) return new Response('No encontrado', { status: 404, headers: CORS });

    const r = await pedirADrive(id, req.headers.get('Range'));
    if (!r) return new Response('Video no disponible', { status: 502, headers: CORS });
    const h = new Headers(CORS);
    for (const k of ['Content-Type', 'Content-Length', 'Content-Range', 'Last-Modified', 'ETag']) { const v = r.headers.get(k); if (v) h.set(k, v); }
    h.set('Accept-Ranges', 'bytes');
    h.set('Cache-Control', 'public, max-age=86400');
    h.set('X-Content-Type-Options', 'nosniff');
    return new Response(req.method === 'HEAD' ? null : r.body, { status: r.status, headers: h });
  }
}
