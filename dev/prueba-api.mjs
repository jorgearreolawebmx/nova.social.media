// Pruebas de la API de NOVA contra el servidor local (node dev/prueba-api.mjs CODIGO_ACTIVACION)
// Verifica: seguridad, activación, login, cotizaciones (cálculo en servidor), catálogo, subida por partes, galerías.
const API = process.env.API || 'http://localhost:8790/exec';
const codigo = process.argv[2];
let ok = 0, fallos = 0;
const post = async (accion, d = {}) => (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion, ...d }) })).json();
const t = (nombre, cond, extra) => { if (cond) { ok++; console.log('  ✔', nombre); } else { fallos++; console.log('  ✘', nombre, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } };

console.log('Seguridad');
for (const a of ['listarCotizaciones', 'eliminarCotizacion', 'guardarCatalogo', 'obtenerAdmin', 'iniciarSubida', 'eliminarMedio']) {
  const r = await post(a, { token: 'falso' });
  t(`${a} sin sesión → rechazado`, !r.ok && r.codigo === 'SESION', r);
}
t('login sin activar → rechazado', !(await post('login', { password: 'x' })).ok);
t('activar con código falso → rechazado', !(await post('activar', { codigo: 'NOVA-XXXX-XXXX', password: '12345678' })).ok);
t('contraseña corta → rechazada', !(await post('activar', { codigo, password: '123' })).ok);

console.log('Activación y sesión');
const act = await post('activar', { codigo, password: 'NovaPrueba2026' });
t('activar con código real', act.ok && act.token, act);
t('el código ya no sirve una segunda vez', !(await post('activar', { codigo, password: 'Otra12345' })).ok);
t('contraseña incorrecta → rechazada', !(await post('login', { password: 'mala-clave' })).ok);
const lg = await post('login', { password: 'NovaPrueba2026' });
t('login correcto', lg.ok && lg.token);
const token = lg.token;

console.log('Contenido público');
const pub = await (await fetch(API + '?accion=publico')).json();
t('publico trae catálogo, sitio y portafolio', pub.ok && pub.catalogo.servicios.length > 20 && pub.sitio.hero && pub.portafolio.categorias.length === 9, Object.keys(pub));
t('publico NO expone cotizaciones ni enlaces internos', !JSON.stringify(pub).includes('spreadsheets') && !('cotizaciones' in pub));

console.log('Cotizaciones');
const items = [{ tipo: 'servicio', id: 'diseno-publicacion', cantidad: 15, precio: 1 }, { tipo: 'servicio', id: 'historia', cantidad: 4 }, { tipo: 'servicio', id: 'reel-basico', cantidad: 2 }, { tipo: 'paquete', id: 'activo', cantidad: 1 }, { tipo: 'servicio', id: 'no-existe', cantidad: 3 }];
const malo = await post('guardarCotizacion', { cliente: { nombre: 'A', telefono: '12' }, items });
t('datos inválidos → rechazado', !malo.ok, malo);
const c1 = await post('guardarCotizacion', { cliente: { nombre: 'Cliente Prueba', negocio: '=HYPERLINK("x")', telefono: '228 111 2233', email: 'cliente@ejemplo.com', observaciones: 'Prueba automática' }, items, modalidad: 'mensual', origen: 'guardar' });
t('cotización guardada con folio', c1.ok && /^NOVA-\d{4}$/.test(c1.folio), c1);
t('precio calculado en servidor (ignora precio del cliente y servicios inexistentes)', c1.cotizacion.total === 15 * 150 + 4 * 80 + 2 * 350 + 1500 && c1.cotizacion.items.length === 4, c1.cotizacion);
const c2 = await post('guardarCotizacion', { cliente: { nombre: 'Segundo Cliente', telefono: '2283152714' }, items: [{ tipo: 'servicio', id: 'carrusel', cantidad: 2 }], modalidad: 'proyecto', origen: 'whatsapp' });
t('segunda cotización con folio consecutivo', c2.ok && c2.folio !== c1.folio, c2);
const lista = await post('listarCotizaciones', { token });
t('panel lista las cotizaciones', lista.ok && lista.cotizaciones.length >= 2 && lista.cotizaciones[0].folio === c2.folio, lista);
const g1 = lista.cotizaciones.find((c) => c.folio === c1.folio);
t('se conservan todos los datos (items, totales, observaciones)', g1 && g1.items.length === 4 && g1.total === c1.cotizacion.total && g1.observaciones === 'Prueba automática' && g1.email === 'cliente@ejemplo.com', g1);
t('texto peligroso no se guarda como fórmula', g1 && g1.negocio === '=HYPERLINK("x")');
const up = await post('actualizarCotizacion', { token, folio: c1.folio, estado: 'Aceptada', notas: 'Llamar el lunes', descuentoPct: 10 });
t('cambiar estado, notas y descuento', up.ok && up.cotizacion.estado === 'Aceptada' && up.cotizacion.total === Math.round(c1.cotizacion.subtotal * 0.9 * 100) / 100 && up.cotizacion.historial.length >= 3, up);
t('estado inválido → rechazado', !(await post('actualizarCotizacion', { token, folio: c1.folio, estado: 'Pagada' })).ok);
const del = await post('eliminarCotizacion', { token, folio: c2.folio });
t('eliminar cotización', del.ok && !(await post('listarCotizaciones', { token })).cotizaciones.some((c) => c.folio === c2.folio));

console.log('Catálogo');
const adm = await post('obtenerAdmin', { token });
t('obtenerAdmin', adm.ok && adm.catalogo && adm.enlaces.hoja, adm);
const cat = adm.catalogo;
cat.servicios.find((s) => s.id === 'diseno-publicacion').precio = 175;
cat.paquetes.push({ ...cat.paquetes[0], id: '', nombre: 'NOVA Prueba', precio: 999 });
const gc = await post('guardarCatalogo', { token, rev: cat.rev, datos: cat });
t('guardar catálogo (precio y paquete nuevo)', gc.ok && gc.datos.rev === cat.rev + 1 && gc.datos.paquetes.some((p) => p.nombre === 'NOVA Prueba'), gc);
t('guardar con versión vieja → rechazado (no se pisan cambios)', !(await post('guardarCatalogo', { token, rev: cat.rev, datos: cat })).ok);
const c3 = await post('guardarCotizacion', { cliente: { nombre: 'Tercero', telefono: '2281234567' }, items: [{ tipo: 'servicio', id: 'diseno-publicacion', cantidad: 2 }] });
t('el cotizador usa el precio nuevo', c3.ok && c3.cotizacion.total === 350, c3);
const pub2 = await (await fetch(API + '?accion=publico')).json();
t('la página pública recibe el precio nuevo', pub2.catalogo.servicios.find((s) => s.id === 'diseno-publicacion').precio === 175);

console.log('Subida por partes (alternativa vía Apps Script) y galerías');
const datos = Buffer.alloc(9 * 1024 * 1024 + 123, 7);
const ini = await post('iniciarSubida', { token, nombre: 'video-prueba.mp4', mime: 'video/mp4', tamano: datos.length, categoria: 'reels', origin: 'http://localhost:8790' });
t('iniciar subida de video', ini.ok && ini.subidaId, ini);
const parte = 4 * 1024 * 1024; let r;
for (let i = 0; i < datos.length; i += parte) r = await post('subirParte', { token, subidaId: ini.subidaId, inicio: i, base64: datos.subarray(i, i + parte).toString('base64') });
t('video de 9 MB subido en 3 partes', r.ok && r.estado === 'completo' && r.fileId, r);
t('formato no admitido → rechazado', !(await post('iniciarSubida', { token, nombre: 'x.exe', mime: 'application/x-msdownload', tamano: 10 })).ok);
const reg = await post('registrarMedio', { token, fileId: r.fileId, titulo: 'Reel de prueba', categoria: 'reels', encuadre: { x: 30, y: 70, zoom: 1.5, ratio: '9:16' } });
t('registrar el video en la biblioteca', reg.ok && reg.medio.tipo === 'video' && reg.medio.encuadre.zoom === 1.5, reg);
t('archivo ajeno a NOVA → rechazado', !(await post('registrarMedio', { token, fileId: adm.enlaces.hoja.split('/d/')[1] })).ok);
const gal = await post('guardarGaleria', { token, galeria: { nombre: 'Campaña prueba', categoria: 'reels', items: [reg.medio.id], publicada: true, formato: 'carrusel' } });
t('crear galería publicada', gal.ok && gal.galeria.items.length === 1, gal);
const pub3 = await (await fetch(API + '?accion=publico')).json();
t('la galería aparece en la página pública', pub3.portafolio.galerias.some((g) => g.id === gal.galeria.id) && pub3.portafolio.medios[reg.medio.id]);
await post('eliminarMedio', { token, id: reg.medio.id, modo: 'ocultar' });
const pub4 = await (await fetch(API + '?accion=publico')).json();
t('ocultar: desaparece de la página pero sigue en la biblioteca', !pub4.portafolio.medios[reg.medio.id] && (await post('obtenerAdmin', { token })).portafolio.medios.some((m) => m.id === reg.medio.id));
await post('eliminarMedio', { token, id: reg.medio.id, modo: 'drive' });
const adm2 = await post('obtenerAdmin', { token });
t('eliminar de Drive: sale de biblioteca y galería', !adm2.portafolio.medios.some((m) => m.id === reg.medio.id) && adm2.portafolio.galerias[0].items.length === 0);

console.log('Sesión');
await post('logout', { token });
t('después de cerrar sesión el token ya no sirve', !(await post('listarCotizaciones', { token })).ok);

console.log(`\n${ok} correctas, ${fallos} con error`);
process.exit(fallos ? 1 : 0);
