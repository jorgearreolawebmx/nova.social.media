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
const precio = (id) => pub.catalogo.servicios.find((s) => s.id === id).precio;
t('publico trae catálogo, sitio y portafolio', pub.ok && pub.sitio.hero && pub.portafolio.categorias.length === 9, Object.keys(pub));
t('exactamente 3 paquetes: DISEÑO 15 $1,500, DISEÑO 30 $3,000, PRO $5,500', JSON.stringify(pub.catalogo.paquetes.map((p) => [p.nombre, p.precio])) === JSON.stringify([['NOVA DISEÑO 15', 1500], ['NOVA DISEÑO 30', 3000], ['NOVA PRO', 5500]]), pub.catalogo.paquetes.map((p) => p.nombre));
t('NOVA PRO: 6 meses mínimo y sesión de 2 h', pub.catalogo.paquetes[2].compromisoMeses === 6 && pub.catalogo.paquetes[2].sesionHoras === 2);
t('precios de lanzamiento de servicios adicionales', precio('diseno-publicacion') === 150 && precio('adaptacion') === 50 && precio('reel-basico') === 350 && precio('reel-intermedio') === 550 && precio('reel-profesional') === 900 &&
  precio('cobertura-foto') === 1500 && precio('cobertura-video') === 1500 && precio('cobertura-combinada') === 3000 && precio('gestion-15') === 1000 && precio('gestion-30') === 1500 && precio('red-adicional') === 500 && precio('campana') === 1500);
t('orden del menú', pub.sitio.secciones.map((x) => x.nombre).join('|') === 'Inicio|Portafolio|Servicios|Paquetes|Personaliza tu paquete|Nosotros|Contacto');
t('WhatsApp y Facebook de NOVA', pub.sitio.contacto.whatsapp === '522283152714' && pub.sitio.contacto.facebook === 'https://www.facebook.com/profile.php?id=61587541642146');
t('publico NO expone cotizaciones ni enlaces internos', !JSON.stringify(pub).includes('spreadsheets') && !('cotizaciones' in pub));

console.log('Cotizaciones (cálculo en servidor)');
const cli = (n) => ({ nombre: n, telefono: '2281234567' });
const guardar = (items, extra) => post('guardarCotizacion', Object.assign({ cliente: cli('Cliente Prueba'), items, origen: 'guardar' }, extra || {}));
const malo = await post('guardarCotizacion', { cliente: { nombre: 'A', telefono: '12' }, items: [{ tipo: 'paquete', id: 'diseno-15', cantidad: 1 }] });
t('datos inválidos → rechazado', !malo.ok, malo);
const d15 = await guardar([{ tipo: 'paquete', id: 'diseno-15', cantidad: 1, precio: 1 }]);
t('NOVA DISEÑO 15 = $1,500 mensual (ignora el precio enviado por el cliente)', d15.ok && d15.cotizacion.mensual === 1500 && d15.cotizacion.proyecto === 0 && d15.cotizacion.total === 1500 && /^NOVA-\d{4}$/.test(d15.folio), d15);
const d30 = await guardar([{ tipo: 'paquete', id: 'diseno-30', cantidad: 1 }]);
t('NOVA DISEÑO 30 = $3,000 mensual', d30.ok && d30.cotizacion.total === 3000, d30.cotizacion);
const mix = await guardar([{ tipo: 'paquete', id: 'diseno-15', cantidad: 1 }, { tipo: 'servicio', id: 'red-adicional', cantidad: 1 }, { tipo: 'servicio', id: 'cobertura-foto', cantidad: 1 }]);
t('DISEÑO 15 + red adicional + cobertura: mensual $2,000, proyecto $1,500, primer mes $3,500', mix.ok && mix.cotizacion.mensual === 2000 && mix.cotizacion.proyecto === 1500 && mix.cotizacion.total === 3500, mix.cotizacion);
const dos = await guardar([{ tipo: 'paquete', id: 'diseno-15', cantidad: 1 }, { tipo: 'paquete', id: 'diseno-30', cantidad: 3 }]);
t('solo un paquete por cotización (y siempre 1 mes)', dos.ok && dos.cotizacion.items.length === 1 && dos.cotizacion.total === 1500, dos.cotizacion);
const proItems = [{ tipo: 'paquete', id: 'pro', cantidad: 1 }, { tipo: 'servicio', id: 'gestion-30', cantidad: 1 }, { tipo: 'servicio', id: 'campana', cantidad: 1 }, { tipo: 'servicio', id: 'reel-profesional', cantidad: 2 }];
const proSin = await guardar(proItems);
t('NOVA PRO sin aceptar los 6 meses → rechazado', !proSin.ok && /6 meses/.test(proSin.error), proSin);
const pro = await guardar(proItems, { aceptaCompromiso: true, cliente: Object.assign(cli('Cliente PRO'), { inversion: 5000, negocio: '=HYPERLINK("x")', email: 'cliente@ejemplo.com', observaciones: 'Prueba automática' }) });
t('NOVA PRO no cobra lo que ya incluye (gestión y campaña)', pro.ok && pro.cotizacion.mensual === 5500 && pro.cotizacion.omitidos.map((o) => o.id).sort().join() === 'campana,gestion-30', pro.cotizacion);
t('NOVA PRO: reels profesionales como servicio por proyecto y compromiso $33,000', pro.ok && pro.cotizacion.proyecto === 1800 && pro.cotizacion.total === 7300 && pro.cotizacion.compromisoTotal === 33000, pro.cotizacion);
t('inversión publicitaria informativa: nunca se suma', pro.ok && pro.cotizacion.inversionPublicitaria === 5000 && pro.cotizacion.total === 7300);
const cero = await guardar([{ tipo: 'servicio', id: 'red-adicional', cantidad: 2 }, { tipo: 'servicio', id: 'diseno-publicacion', cantidad: 4 }]);
t('desde cero: red adicional sin paquete ni gestión no se cobra', cero.ok && cero.cotizacion.total === 600 && cero.cotizacion.omitidos.some((o) => o.id === 'red-adicional'), cero.cotizacion);
const ges = await guardar([{ tipo: 'servicio', id: 'gestion-15', cantidad: 1 }, { tipo: 'servicio', id: 'gestion-30', cantidad: 1 }, { tipo: 'servicio', id: 'red-adicional', cantidad: 1 }]);
t('gestión 15 o 30 (excluyentes) + red adicional = $1,500 mensual', ges.ok && ges.cotizacion.mensual === 1500 && ges.cotizacion.items.length === 2, ges.cotizacion);
const camp = await guardar([{ tipo: 'servicio', id: 'campana', cantidad: 1 }], { cliente: Object.assign(cli('Cliente Ads'), { inversion: 2000 }) });
t('campaña: honorarios $1,500, presupuesto de anuncios aparte', camp.ok && camp.cotizacion.mensual === 1500 && camp.cotizacion.total === 1500 && camp.cotizacion.inversionPublicitaria === 2000, camp.cotizacion);
const lista = await post('listarCotizaciones', { token });
t('panel lista las cotizaciones', lista.ok && lista.cotizaciones.length >= 8 && lista.cotizaciones[0].folio === camp.folio, lista.cotizaciones && lista.cotizaciones.length);
const g1 = lista.cotizaciones.find((c) => c.folio === pro.folio);
t('se conservan todos los datos (mensual, proyecto, permanencia, inversión, observaciones)', g1 && g1.esquema === 2 && g1.mensual === 5500 && g1.proyecto === 1800 && g1.compromisoMeses === 6 && g1.inversionPublicitaria === 5000 && g1.observaciones === 'Prueba automática' && g1.email === 'cliente@ejemplo.com', g1);
t('texto peligroso no se guarda como fórmula', g1 && g1.negocio === '=HYPERLINK("x")');
const up = await post('actualizarCotizacion', { token, folio: mix.folio, estado: 'Aceptada', notas: 'Llamar el lunes', descuentoPct: 10 });
t('cambiar estado, notas y descuento', up.ok && up.cotizacion.estado === 'Aceptada' && up.cotizacion.total === 3150 && up.cotizacion.mensual === 2000 && up.cotizacion.historial.length >= 3, up);
t('estado inválido → rechazado', !(await post('actualizarCotizacion', { token, folio: mix.folio, estado: 'Pagada' })).ok);
const del = await post('eliminarCotizacion', { token, folio: dos.folio });
t('eliminar cotización', del.ok && !(await post('listarCotizaciones', { token })).cotizaciones.some((c) => c.folio === dos.folio));

console.log('Catálogo y precios históricos');
const adm = await post('obtenerAdmin', { token });
t('obtenerAdmin', adm.ok && adm.catalogo && adm.enlaces.hoja, adm);
const cat = adm.catalogo;
cat.servicios.find((s) => s.id === 'cobertura-foto').precio = 1800;
cat.paquetes.find((p) => p.id === 'pro').sesionHoras = 3;
const gc = await post('guardarCatalogo', { token, rev: cat.rev, datos: cat });
t('guardar catálogo (precio de cobertura y horas de sesión)', gc.ok && gc.datos.rev === cat.rev + 1 && gc.datos.paquetes.find((p) => p.id === 'pro').sesionHoras === 3, gc);
t('guardar con versión vieja → rechazado (no se pisan cambios)', !(await post('guardarCatalogo', { token, rev: cat.rev, datos: cat })).ok);
const c3 = await guardar([{ tipo: 'servicio', id: 'cobertura-foto', cantidad: 1 }]);
t('el cotizador usa el precio nuevo', c3.ok && c3.cotizacion.total === 1800, c3);
const pub2 = await (await fetch(API + '?accion=publico')).json();
t('la página pública recibe el precio nuevo', pub2.catalogo.servicios.find((s) => s.id === 'cobertura-foto').precio === 1800);
const viejo = (await post('listarCotizaciones', { token })).cotizaciones.find((c) => c.folio === mix.folio);
t('la cotización anterior conserva su precio histórico ($1,500)', viejo && viejo.items.find((i) => i.id === 'cobertura-foto').precio === 1500 && viejo.proyecto === 1500, viejo);
cat.rev = gc.datos.rev; cat.servicios.find((s) => s.id === 'cobertura-foto').precio = 1500; cat.paquetes.find((p) => p.id === 'pro').sesionHoras = 2;
t('restaurar precios de lanzamiento', (await post('guardarCatalogo', { token, rev: cat.rev, datos: cat })).ok);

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
