// Servidor de pruebas local de NOVA.
// Ejecuta el MISMO apps-script/Code.js dentro de Node con imitaciones de Drive, Sheets, Cache, etc.
// También sirve la página y simula la subida reanudable de Google Drive.
//   node dev/servidor-local.mjs            (puerto 8790)
//   SIM_SIN_CORS=1 node dev/servidor-local.mjs   (fuerza la subida alternativa vía Apps Script)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = Number(process.env.PORT || 8790);
const BASE = `http://localhost:${PUERTO}`;
const DIR_SIM = path.join(RAIZ, 'dev', '.sim');
const SIN_CORS = process.env.SIM_SIN_CORS === '1';
fs.mkdirSync(path.join(DIR_SIM, 'blobs'), { recursive: true });

// ------------------------------------------------------------------ estado persistente
const ARCH_ESTADO = path.join(DIR_SIM, 'estado.json');
let E = { props: {}, drive: {}, sheets: {}, subidas: {} };
if (fs.existsSync(ARCH_ESTADO)) E = JSON.parse(fs.readFileSync(ARCH_ESTADO, 'utf8'), (k, v) => (v && v.__d ? new Date(v.__d) : v));
const guardarEstado = () => fs.writeFileSync(ARCH_ESTADO, JSON.stringify(E, function (k, v) { return this[k] instanceof Date ? { __d: this[k].toISOString() } : v; }));
const cache = new Map();

const nuevoId = () => crypto.randomBytes(18).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'x').slice(0, 25);
const blobPath = (id) => path.join(DIR_SIM, 'blobs', id);

// ------------------------------------------------------------------ imitaciones de Apps Script
const toBuf = (d) => Buffer.isBuffer(d) ? d : Array.isArray(d) ? Buffer.from(Int8Array.from(d).buffer) : Buffer.from(String(d ?? ''), 'utf8');
class Blob {
  constructor(data, mime, name) { this.buf = toBuf(data); this.mime = mime || 'application/octet-stream'; this.name = name || 'blob'; }
  getBytes() { return this.buf; } getDataAsString() { return this.buf.toString('utf8'); }
  getContentType() { return this.mime; } getName() { return this.name; } setName(n) { this.name = n; return this; }
  getAs(m) { return new Blob(Buffer.from('%PDF-1.4 (simulado)\n' + this.buf.toString('utf8')), m, this.name.replace(/\.\w+$/, '.pdf')); }
}
const iter = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };

function nodoDrive(id) {
  const n = E.drive[id];
  if (!n) throw new Error('No item with the given ID could be found: ' + id);
  return n;
}
function Folder(id) {
  const n = () => nodoDrive(id);
  return {
    getId: () => id, getName: () => n().name, getUrl: () => `https://drive.google.com/drive/folders/${id}`, isTrashed: () => !!n().trashed,
    createFolder: (name) => { const nid = nuevoId(); E.drive[nid] = { id: nid, name, folder: true, parents: [id] }; return Folder(nid); },
    createFile: (a, b, c) => {
      const blob = a instanceof Blob ? a : new Blob(b, c, a);
      const nid = nuevoId();
      E.drive[nid] = { id: nid, name: blob.getName(), mime: blob.getContentType(), parents: [id], size: blob.buf.length };
      fs.writeFileSync(blobPath(nid), blob.buf);
      return File(nid);
    },
    getFoldersByName: (name) => iter(Object.values(E.drive).filter((x) => x.folder && !x.trashed && x.parents.includes(id) && x.name === name).map((x) => Folder(x.id))),
    getFolders: () => iter(Object.values(E.drive).filter((x) => x.folder && !x.trashed && x.parents.includes(id)).map((x) => Folder(x.id)))
  };
}
function File(id) {
  const n = () => nodoDrive(id);
  return {
    getId: () => id, getName: () => n().name, setName: (v) => { n().name = v; }, getMimeType: () => n().mime, getSize: () => n().size,
    getUrl: () => `https://drive.google.com/file/d/${id}/view`, isTrashed: () => !!n().trashed, setTrashed: (v) => { n().trashed = !!v; },
    getBlob: () => new Blob(fs.readFileSync(blobPath(id)), n().mime, n().name),
    setContent: (s) => { const b = Buffer.from(s, 'utf8'); fs.writeFileSync(blobPath(id), b); n().size = b.length; },
    moveTo: (folder) => { n().parents = [folder.getId()]; },
    getParents: () => iter(n().parents.filter((p) => E.drive[p]).map((p) => Folder(p))),
    setSharing: (access) => { n().sharing = access; }
  };
}
const DriveApp = {
  Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
  createFolder: (name) => { const id = nuevoId(); E.drive[id] = { id, name, folder: true, parents: ['root'] }; return Folder(id); },
  getFolderById: (id) => { const x = nodoDrive(id); if (!x.folder) throw new Error('no es carpeta'); return Folder(id); },
  getFileById: (id) => { const x = nodoDrive(id); if (x.folder) throw new Error('es carpeta'); return File(id); }
};

function Sheet(ssId, name) {
  const sh = () => E.sheets[ssId].tabs.find((t) => t.name === name) || E.sheets[ssId].tabs[0];
  const rango = (r, c, nr = 1, nc = 1) => {
    const api = {
      setValues: (vals) => { const rows = sh().rows; for (let i = 0; i < nr; i++) { rows[r - 1 + i] = rows[r - 1 + i] || []; for (let j = 0; j < nc; j++) rows[r - 1 + i][c - 1 + j] = vals[i][j]; } return api; },
      setValue: (v) => api.setValues([[v]]),
      getValues: () => { const rows = sh().rows; const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; const o = []; for (let j = 0; j < nc; j++) o.push(row[c - 1 + j] ?? ''); out.push(o); } return out; },
      setFontWeight: () => api, setBackground: () => api, setFontColor: () => api, setNumberFormat: () => api
    };
    return api;
  };
  return {
    setName: (n) => { sh().name = n; name = n; }, getRange: rango, setFrozenRows: () => {},
    appendRow: (row) => { sh().rows.push(row.map((v) => (typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v))); },
    getLastRow: () => sh().rows.length, getMaxColumns: () => 26, insertColumnsAfter: () => {}, deleteRow: (r) => { sh().rows.splice(r - 1, 1); }
  };
}
function Spreadsheet(id) {
  return { getId: () => id, getSheets: () => E.sheets[id].tabs.map((t) => Sheet(id, t.name)), getSheetByName: (n) => (E.sheets[id].tabs.some((t) => t.name === n) ? Sheet(id, n) : null) };
}
const SpreadsheetApp = {
  create: (name) => { const id = nuevoId(); E.sheets[id] = { name, tabs: [{ name: 'Hoja 1', rows: [] }] }; E.drive[id] = { id, name, mime: 'application/vnd.google-apps.spreadsheet', parents: ['root'], size: 0 }; return Spreadsheet(id); },
  openById: (id) => { if (!E.sheets[id]) throw new Error('hoja no existe'); return Spreadsheet(id); }
};

const pad = (n) => String(n).padStart(2, '0');
const Utilities = {
  DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  getUuid: () => crypto.randomUUID(),
  computeDigest: (alg, s) => Array.from(new Int8Array(crypto.createHash('sha256').update(String(s), 'utf8').digest())),
  base64Decode: (s) => Buffer.from(String(s), 'base64'),
  base64Encode: (b) => toBuf(b).toString('base64'),
  newBlob: (d, m, n) => new Blob(d, m, n),
  formatDate: (d, tz, f) => { const x = new Date(new Date(d).toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
    return f.replace('yyyy', x.getFullYear()).replace('MM', pad(x.getMonth() + 1)).replace('dd', pad(x.getDate())).replace('HH', pad(x.getHours())).replace('mm', pad(x.getMinutes())); },
  sleep: () => {}
};
const cacheApi = {
  get: (k) => { const v = cache.get(k); if (!v || v.exp < Date.now()) return null; return v.v; },
  put: (k, v, s = 600) => { if (String(v).length > 100000) throw new Error('Argument too large'); cache.set(k, { v: String(v), exp: Date.now() + s * 1000 }); },
  putAll: (o, s) => Object.entries(o).forEach(([k, v]) => cacheApi.put(k, v, s)),
  getAll: (ks) => Object.fromEntries(ks.map((k) => [k, cacheApi.get(k)]).filter(([, v]) => v != null)),
  remove: (k) => cache.delete(k)
};

// Subida reanudable simulada (misma semántica que Google: 308 + Range, 200 + JSON al terminar).
function crearSesionSubida(meta, total, mime) {
  const id = nuevoId();
  E.subidas[id] = { meta, total, mime, recibido: 0 };
  fs.writeFileSync(blobPath('up_' + id), Buffer.alloc(0));
  return `${BASE}/__upload/${id}`;
}
function ponerParte(id, contentRange, buf) {
  const s = E.subidas[id];
  if (!s) return { code: 404, headers: {}, body: 'no session' };
  const m = /bytes (\d+)-(\d+)\/(\d+)/.exec(contentRange || '');
  const consulta = /bytes \*\/(\d+)/.exec(contentRange || '');
  if (m) {
    const ini = Number(m[1]);
    if (ini !== s.recibido) return { code: 400, headers: {}, body: 'offset incorrecto' };
    fs.appendFileSync(blobPath('up_' + id), buf);
    s.recibido += buf.length;
  } else if (!consulta) return { code: 400, headers: {}, body: 'falta Content-Range' };
  if (s.recibido >= s.total) {
    const parent = s.meta.parents[0];
    const fid = s.fileId || nuevoId();
    if (!s.fileId) {
      E.drive[fid] = { id: fid, name: s.meta.name, mime: s.mime, parents: [parent], size: s.total };
      fs.renameSync(blobPath('up_' + id), blobPath(fid));
      s.fileId = fid;
    }
    return { code: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: fid, name: s.meta.name, mimeType: s.mime, size: String(s.total) }) };
  }
  return { code: 308, headers: s.recibido ? { Range: `bytes=0-${s.recibido - 1}` } : {}, body: '' };
}
const respuesta = (r) => ({ getResponseCode: () => r.code, getHeaders: () => r.headers, getContentText: () => r.body });
const UrlFetchApp = {
  fetch: (url, o = {}) => {
    const h = o.headers || {};
    if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files') && o.method === 'post') {
      if (h.Authorization !== 'Bearer sim-token') return respuesta({ code: 401, headers: {}, body: 'auth' });
      const loc = crearSesionSubida(JSON.parse(o.payload), Number(h['X-Upload-Content-Length']), h['X-Upload-Content-Type']);
      return respuesta({ code: 200, headers: { Location: loc }, body: '' });
    }
    const m = new RegExp('^' + BASE + '/__upload/(\\w+)').exec(url);
    if (m && o.method === 'put') return respuesta(ponerParte(m[1], h['Content-Range'], toBuf(o.payload || '')));
    throw new Error('UrlFetchApp simulado: URL no prevista ' + url);
  }
};

const contexto = vm.createContext({
  console, JSON, Math, Date, Number, String, Object, Array, RegExp, Error, isFinite, parseInt,
  PropertiesService: { getScriptProperties: () => ({
    getProperty: (k) => (k in E.props ? E.props[k] : null), setProperty: (k, v) => { E.props[k] = String(v); },
    deleteProperty: (k) => { delete E.props[k]; }, getProperties: () => ({ ...E.props }) }) },
  CacheService: { getScriptCache: () => cacheApi },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ contenido: s, setMimeType() { return this; } }) },
  Session: { getScriptTimeZone: () => 'America/Mexico_City' },
  ScriptApp: { getOAuthToken: () => 'sim-token' },
  Logger: { log: (...a) => console.log('[Logger]', ...a) },
  DriveApp, SpreadsheetApp, Utilities, UrlFetchApp
});
for (const f of ['Defaults.js', 'Cotizador.js', 'Code.js']) vm.runInContext(fs.readFileSync(path.join(RAIZ, 'apps-script', f), 'utf8'), contexto, { filename: f });
if (!E.props.RAIZ) { console.log(contexto.configurar()); guardarEstado(); }
if (process.argv.includes('--codigo')) { console.log(contexto.restablecerAcceso()); guardarEstado(); }

// ------------------------------------------------------------------ servidor HTTP
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4' };
const leerCuerpo = (req) => new Promise((ok) => { const ch = []; req.on('data', (c) => ch.push(c)); req.on('end', () => ok(Buffer.concat(ch))); });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  try {
    if (url.pathname === '/exec') {
      await esperar(120);
      let salida;
      if (req.method === 'POST') salida = contexto.doPost({ postData: { contents: (await leerCuerpo(req)).toString('utf8') } });
      else salida = contexto.doGet({ parameter: Object.fromEntries(url.searchParams) });
      guardarEstado();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(salida.contenido);
    }
    if (url.pathname.startsWith('/__upload/')) {
      const cors = SIN_CORS ? {} : { 'Access-Control-Allow-Origin': req.headers.origin || '*', 'Access-Control-Allow-Methods': 'PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Range, Content-Type', 'Access-Control-Expose-Headers': 'Range' };
      if (req.method === 'OPTIONS') { res.writeHead(SIN_CORS ? 403 : 204, cors); return res.end(); }
      const r = ponerParte(url.pathname.split('/')[2], req.headers['content-range'], await leerCuerpo(req));
      guardarEstado();
      res.writeHead(r.code, { ...r.headers, ...cors });
      return res.end(r.body);
    }
    if (url.pathname.startsWith('/__drive/')) {
      const id = url.pathname.split('/')[2], n = E.drive[id];
      if (!n || n.trashed || n.sharing !== 'ANYONE_WITH_LINK') { res.writeHead(404); return res.end('no público'); }
      // Como Drive: admite rangos (para adelantar videos) y CORS abierto.
      const total = fs.statSync(blobPath(id)).size, base = { 'Content-Type': n.mime, 'Cache-Control': 'max-age=60', 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*' };
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m) {
        const ini = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2])), fin = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
        res.writeHead(206, { ...base, 'Content-Range': `bytes ${ini}-${fin}/${total}`, 'Content-Length': fin - ini + 1 });
        return fs.createReadStream(blobPath(id), { start: ini, end: fin }).pipe(res);
      }
      res.writeHead(200, { ...base, 'Content-Length': total });
      return fs.createReadStream(blobPath(id)).pipe(res);
    }
    if (url.pathname === '/js/config.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end(`window.NOVA_CONFIG = { API_URL: '${BASE}/exec', MEDIA_BASE: '${BASE}/__drive', LOCAL: true };`);
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const archivo = path.join(RAIZ, rel);
    if (!archivo.startsWith(RAIZ) || rel.includes('/dev/.sim') || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(archivo).pipe(res);
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end(String(e && e.message));
  }
}).listen(PUERTO, () => console.log(`NOVA local en ${BASE}  (subida directa ${SIN_CORS ? 'BLOQUEADA: se probará la alternativa' : 'permitida'})`));
