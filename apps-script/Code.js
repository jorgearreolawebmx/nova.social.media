/**
 * NOVA SOCIAL MEDIA — Servidor (Google Apps Script)
 * ------------------------------------------------------------------
 * Proyecto independiente de Mi Invitación Xalapa: carpeta, hoja, claves y datos propios.
 *
 * INSTALACIÓN (una sola vez, ver docs/INSTALACION.md):
 *   1. En el editor elige la función «configurar» y pulsa «Ejecutar». Acepta los permisos.
 *      Crea en tu Drive la carpeta «NOVA SOCIAL MEDIA», la hoja de cotizaciones y la configuración.
 *      En el registro de ejecución aparece un CÓDIGO DE ACTIVACIÓN.
 *   2. Implementar → Gestionar implementaciones → editar (lápiz) → Versión: Nueva versión → Implementar.
 *   3. Abre admin.html, escribe el código de activación y crea tu contraseña.
 *
 * Seguridad:
 *   - La contraseña nunca está en el código: se guarda como hash con sal en las propiedades del script.
 *   - Cada acción administrativa exige un token de sesión válido (12 h) verificado aquí, en el servidor.
 *   - Las cotizaciones, la hoja y la configuración son privadas. Solo los archivos del portafolio
 *     se comparten «cualquiera con el enlace» para poder mostrarse en la página.
 *   - ¿Olvidaste la contraseña? Ejecuta «restablecerAcceso» y usa el nuevo código en admin.html.
 */

var NOVA = {
  VERSION: '2.0.0',
  CARPETA_RAIZ: 'NOVA SOCIAL MEDIA',
  SESION_HORAS: 12,
  ORIGENES: [/^https:\/\/jorgearreolawebmx\.github\.io$/, /^https:\/\/nova\.jorge-arreola-fotografia\.com$/,/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/],
  MAX_IMAGEN: 60 * 1024 * 1024,
  MAX_VIDEO: 4 * 1024 * 1024 * 1024
};
var ESTADOS = ['Nueva', 'En seguimiento', 'Enviada', 'Aceptada', 'Rechazada'];
var COLUMNAS = ['folio', 'fecha', 'estado', 'cliente', 'negocio', 'telefono', 'email', 'modalidad', 'resumen', 'subtotal', 'descuentoPct', 'descuento', 'total', 'observaciones', 'origen', 'notas', 'actualizado', 'pdfId', 'datos', 'mensual', 'proyecto', 'inversion'];
var TITULOS = ['Folio', 'Fecha', 'Estado', 'Cliente', 'Negocio', 'Teléfono', 'Correo', 'Modalidad', 'Servicios', 'Subtotal', 'Descuento %', 'Descuento', 'Total', 'Observaciones', 'Origen', 'Notas internas', 'Actualizado', 'PDF (Drive)', 'Datos (no editar)', 'Total mensual', 'Servicios por proyecto', 'Inversión publicitaria del cliente (no incluida)'];
var SUBCARPETAS = ['PORTAFOLIO', 'COTIZACIONES', 'GALERÍAS', 'RECURSOS', 'CONFIGURACIÓN'];
var DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

// ================================================================== instalación
function configurar() {
  var props = PropertiesService.getScriptProperties();
  var raiz = carpetaPorId_(props.getProperty('RAIZ'));
  if (!raiz) { raiz = DriveApp.createFolder(NOVA.CARPETA_RAIZ); props.setProperty('RAIZ', raiz.getId()); }
  var mapa = {};
  SUBCARPETAS.forEach(function (n) { mapa[n] = subcarpeta_(raiz, n).getId(); });
  props.setProperty('CARPETAS', JSON.stringify(mapa));

  // Documentos de configuración (solo si no existen: nunca se sobrescribe lo que ya editaste).
  var conf = DriveApp.getFolderById(mapa['CONFIGURACIÓN']);
  ['catalogo', 'sitio', 'portafolio'].forEach(function (k) {
    if (!archivoPorId_(props.getProperty('DOC_' + k))) {
      var f = conf.createFile(k + '.json', JSON.stringify(NOVA_DEFAULTS[k], null, 1), 'application/json');
      props.setProperty('DOC_' + k, f.getId());
    }
  });
  // Carpetas de cada categoría del portafolio.
  var port = leerDoc_('portafolio');
  port.categorias.forEach(function (c) { carpetaCategoria_(c.id, port); });
  subcarpeta_(DriveApp.getFolderById(mapa['RECURSOS']), '_miniaturas');

  // Hoja de cotizaciones.
  if (!archivoPorId_(props.getProperty('SHEET_ID'))) {
    var ss = SpreadsheetApp.create('NOVA · Cotizaciones');
    DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(mapa['COTIZACIONES']));
    var sh = ss.getSheets()[0];
    sh.setName('Cotizaciones');
    sh.getRange(1, 1, 1, TITULOS.length).setValues([TITULOS]).setFontWeight('bold').setBackground('#090909').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    props.setProperty('SHEET_ID', ss.getId());
  }
  if (!props.getProperty('FOLIO_N')) props.setProperty('FOLIO_N', '0');

  var msg = 'NOVA listo.\nCarpeta: ' + raiz.getUrl() + '\nHoja de cotizaciones: https://docs.google.com/spreadsheets/d/' + props.getProperty('SHEET_ID');
  if (!props.getProperty('PASS_HASH')) msg += '\n\n' + nuevoCodigo_();
  else msg += '\n\nLa contraseña del panel ya existe. Si la olvidaste, ejecuta «restablecerAcceso».';
  invalidarPublico_();
  Logger.log(msg);
  return msg;
}

/** Genera un nuevo código de activación para crear una contraseña nueva en admin.html. */
function restablecerAcceso() {
  var msg = nuevoCodigo_();
  Logger.log(msg);
  return msg;
}

function nuevoCodigo_() {
  var codigo = ('NOVA-' + aleatorio_(4) + '-' + aleatorio_(4)).toUpperCase();
  var props = PropertiesService.getScriptProperties();
  props.setProperty('ACT_HASH', hash_(codigo));
  props.setProperty('ACT_EXP', String(Date.now() + 7 * 864e5));
  return 'CÓDIGO DE ACTIVACIÓN DEL PANEL: ' + codigo + '\nÁbrelo en admin.html → «Activar acceso» y crea tu contraseña. Vence en 7 días y solo funciona una vez.';
}

// ================================================================== entrada web
function doGet(e) {
  try {
    var accion = e && e.parameter && e.parameter.accion;
    if (accion === 'publico') return salida_(Object.assign({ ok: true }, publico_()));
    if (accion === 'esVideo') return salida_({ ok: true, video: esVideoNova_(e.parameter.id) });
    return salida_({ ok: true, servicio: 'NOVA Social Media', version: NOVA.VERSION, configurado: !!prop_('RAIZ') });
  } catch (err) {
    return salida_(errorSalida_(err));
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) throw publicoErr_('Solicitud vacía.');
    if (e.postData.contents.length > 12 * 1024 * 1024) throw publicoErr_('La solicitud es demasiado grande.');
    var p = JSON.parse(e.postData.contents);
    var r = rutear_(String(p.accion || ''), p) || {};
    r.ok = true;
    return salida_(r);
  } catch (err) {
    return salida_(errorSalida_(err));
  }
}

/** ¿El archivo es un video de la biblioteca de NOVA? Lo usa el servicio de videos (Cloudflare) para no reenviar nada ajeno. */
function esVideoNova_(id) {
  id = String(id || '');
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(id) || !prop_('RAIZ')) return false;
  var cache = CacheService.getScriptCache(), clave = 'esVideo_' + id, c = cache.get(clave);
  if (c) return c === '1';
  var si = leerDoc_('portafolio').medios.some(function (m) { return m.tipo === 'video' && m.fileId === id; });
  cache.put(clave, si ? '1' : '0', si ? 3600 : 120);
  return si;
}

function errorSalida_(err) {
  var publico = err && err.publico;
  if (!publico) console.error(err && err.stack || err);
  return { ok: false, error: publico ? err.message : 'Ocurrió un problema en el servidor. Inténtalo de nuevo en un momento.', codigo: (err && err.codigo) || '' };
}

function rutear_(accion, p) {
  if (!prop_('RAIZ')) throw publicoErr_('El sistema aún no está instalado: ejecuta «configurar» en Apps Script.');
  switch (accion) {
    // ---------- público
    case 'publico': return publico_();
    case 'guardarCotizacion': return guardarCotizacion_(p);
    case 'estadoAcceso': return { activado: !!prop_('PASS_HASH') };
    case 'activar': return activar_(p);
    case 'login': return login_(p);
  }
  // ---------- administración: todo lo demás exige sesión válida
  sesion_(p);
  switch (accion) {
    case 'verificar': return { valido: true };
    case 'logout': cerrarSesion_(p); return {};
    case 'cerrarSesiones': cerrarTodas_(); return {};
    case 'cambiarPassword': return cambiarPassword_(p);
    case 'listarCotizaciones': return listarCotizaciones_();
    case 'actualizarCotizacion': return actualizarCotizacion_(p);
    case 'eliminarCotizacion': return eliminarCotizacion_(p);
    case 'pdfCotizacion': return pdfCotizacion_(p);
    case 'obtenerAdmin': return obtenerAdmin_();
    case 'guardarCatalogo': return guardarDocumento_('catalogo', p, limpiarCatalogo_);
    case 'guardarSitio': return guardarDocumento_('sitio', p, limpiarSitio_);
    case 'guardarCategoriasPortafolio': return guardarCategoriasPortafolio_(p);
    case 'iniciarSubida': return iniciarSubida_(p);
    case 'subirParte': return subirParte_(p);
    case 'consultarSubida': return consultarSubida_(p);
    case 'registrarMedio': return registrarMedio_(p);
    case 'actualizarMedio': return actualizarMedio_(p);
    case 'ordenarMedios': return ordenarMedios_(p);
    case 'eliminarMedio': return eliminarMedio_(p);
    case 'guardarGaleria': return guardarGaleria_(p);
    case 'eliminarGaleria': return eliminarGaleria_(p);
    case 'ordenarGalerias': return ordenarGalerias_(p);
  }
  throw publicoErr_('Acción no reconocida.');
}

// ================================================================== acceso
function activar_(p) {
  var codigo = String(p.codigo || '').trim().toUpperCase();
  var h = prop_('ACT_HASH'), vence = Number(prop_('ACT_EXP') || 0);
  frenarIntentos_();
  if (!h || !codigo || hash_(codigo) !== h || vence < Date.now()) { fallo_(); throw publicoErr_('El código de activación no es válido o ya venció. Ejecuta «restablecerAcceso» en Apps Script para obtener uno nuevo.'); }
  validarPassword_(p.password);
  var props = PropertiesService.getScriptProperties();
  guardarPassword_(String(p.password));
  props.deleteProperty('ACT_HASH'); props.deleteProperty('ACT_EXP');
  cerrarTodas_();
  return { token: crearSesion_(), horas: NOVA.SESION_HORAS };
}

function login_(p) {
  frenarIntentos_();
  var sal = prop_('PASS_SALT'), h = prop_('PASS_HASH');
  if (!h) throw publicoErr_('El panel aún no está activado. Usa «Activar acceso» con tu código.');
  if (hashPassword_(String(p.password || ''), sal) !== h) { fallo_(); Utilities.sleep(700); throw publicoErr_('Contraseña incorrecta.'); }
  return { token: crearSesion_(), horas: NOVA.SESION_HORAS };
}

function cambiarPassword_(p) {
  if (hashPassword_(String(p.actual || ''), prop_('PASS_SALT')) !== prop_('PASS_HASH')) { Utilities.sleep(700); throw publicoErr_('La contraseña actual no es correcta.'); }
  validarPassword_(p.nueva);
  guardarPassword_(String(p.nueva));
  cerrarTodas_();
  return { token: crearSesion_(), horas: NOVA.SESION_HORAS };
}

function validarPassword_(pw) {
  pw = String(pw || '');
  if (pw.length < 8) throw publicoErr_('La contraseña debe tener al menos 8 caracteres.');
  if (pw.length > 128) throw publicoErr_('La contraseña es demasiado larga.');
}
function guardarPassword_(pw) {
  var sal = aleatorio_(24), props = PropertiesService.getScriptProperties();
  props.setProperty('PASS_SALT', sal);
  props.setProperty('PASS_HASH', hashPassword_(pw, sal));
}
function hashPassword_(pw, sal) {
  var h = String(sal) + '|' + pw;
  for (var i = 0; i < 600; i++) h = hash_(h + '|' + sal);
  return h;
}
function frenarIntentos_() {
  var n = Number(CacheService.getScriptCache().get('fallos') || 0);
  if (n >= 10) throw publicoErr_('Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo.');
}
function fallo_() {
  var c = CacheService.getScriptCache();
  c.put('fallos', String(Number(c.get('fallos') || 0) + 1), 900);
}
function crearSesion_() {
  var t = aleatorio_(48);
  PropertiesService.getScriptProperties().setProperty('S_' + hash_(t), String(Date.now() + NOVA.SESION_HORAS * 3600e3));
  limpiarSesiones_();
  return t;
}
function sesion_(p) {
  var t = String(p.token || '');
  var k = 'S_' + hash_(t), vence = Number(prop_(k) || 0);
  if (!t || !vence || vence < Date.now()) {
    if (vence) PropertiesService.getScriptProperties().deleteProperty(k);
    var e = publicoErr_('Tu sesión terminó. Inicia sesión de nuevo.'); e.codigo = 'SESION'; throw e;
  }
}
function cerrarSesion_(p) { PropertiesService.getScriptProperties().deleteProperty('S_' + hash_(String(p.token || ''))); }
function cerrarTodas_() {
  var props = PropertiesService.getScriptProperties(), all = props.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('S_') === 0) props.deleteProperty(k); });
}
function limpiarSesiones_() {
  var props = PropertiesService.getScriptProperties(), all = props.getProperties(), ahora = Date.now();
  Object.keys(all).forEach(function (k) { if (k.indexOf('S_') === 0 && Number(all[k]) < ahora) props.deleteProperty(k); });
}

// ================================================================== contenido público
// ================================================================== migración de esquema (una sola vez)
/**
 * Pasa el catálogo anterior (seis paquetes) y los textos de la página al esquema 2 (tres paquetes).
 * Antes de cambiar nada guarda una copia de los JSON actuales en CONFIGURACIÓN/RESPALDOS.
 * No toca el portafolio (fotos, videos, galerías) ni las cotizaciones guardadas.
 */
function migrarEsquema_() {
  if (prop_('ESQUEMA') === '2') return false;
  var cat = leerDoc_('catalogo'), sitio = leerDoc_('sitio');
  if (cat.esquema === 2 && sitio.esquema === 2) { PropertiesService.getScriptProperties().setProperty('ESQUEMA', '2'); invalidarPublico_(); return false; }
  var lock = bloquear_();
  try {
    cat = leerDoc_('catalogo'); sitio = leerDoc_('sitio');
    if (cat.esquema === 2 && sitio.esquema === 2) { PropertiesService.getScriptProperties().setProperty('ESQUEMA', '2'); return false; }
    var resp = subcarpeta_(carpeta_('CONFIGURACIÓN'), 'RESPALDOS');
    var sello = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HHmm');
    var D = JSON.parse(JSON.stringify(NOVA_DEFAULTS));
    if (cat.esquema !== 2) {
      resp.createFile('catalogo-antes-de-esquema2_' + sello + '.json', JSON.stringify(cat, null, 1), 'application/json');
      var nc = D.catalogo;
      nc.config.vigenciaDias = (cat.config && cat.config.vigenciaDias) || nc.config.vigenciaDias;
      nc.rev = cat.rev + 1;
      escribirDoc_('catalogo', nc);
    }
    if (sitio.esquema !== 2) {
      resp.createFile('sitio-antes-de-esquema2_' + sello + '.json', JSON.stringify(sitio, null, 1), 'application/json');
      var ns = D.sitio;
      if (sitio.rev > 1) {
        // Se conservan los textos que ya editaste y que no cambian con la nueva oferta.
        ['contacto', 'nosotros', 'footer'].forEach(function (k) { if (sitio[k]) ns[k] = sitio[k]; });
        if (sitio.hero && sitio.hero.imagen) ns.hero.imagen = sitio.hero.imagen;
      }
      ns.rev = sitio.rev + 1;
      escribirDoc_('sitio', ns);
    }
    PropertiesService.getScriptProperties().setProperty('ESQUEMA', '2');
    invalidarPublico_();
    console.log('Migración al esquema 2 completada (respaldo ' + sello + ').');
    return true;
  } finally { lock.releaseLock(); }
}

function publico_() {
  migrarEsquema_();
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get('pub3:n') || 0);
  if (n) {
    var keys = []; for (var i = 0; i < n; i++) keys.push('pub3:' + i);
    var parts = cache.getAll(keys), s = '';
    for (var j = 0; j < n; j++) { if (parts['pub3:' + j] == null) { s = null; break; } s += parts['pub3:' + j]; }
    if (s) return JSON.parse(s);
  }
  var cat = leerDoc_('catalogo'), sitio = leerDoc_('sitio'), port = leerDoc_('portafolio');
  var catsActivas = cat.categorias.filter(function (c) { return c.activa !== false; });
  var idsCat = catsActivas.map(function (c) { return c.id; });
  var medios = {};
  port.medios.forEach(function (m) { if (m.visible !== false) medios[m.id] = medioPublico_(m); });
  var pcats = port.categorias.filter(function (c) { return c.activa !== false; });
  var pcIds = pcats.map(function (c) { return c.id; });
  var out = {
    version: [cat.rev, sitio.rev, port.rev].join('.'),
    catalogo: {
      categorias: catsActivas,
      servicios: cat.servicios.filter(function (s) { return s.activo !== false && idsCat.indexOf(s.categoria) >= 0; }),
      paquetes: cat.paquetes.filter(function (k) { return k.activo !== false; }),
      config: cat.config
    },
    sitio: sitio,
    portafolio: {
      categorias: pcats.map(function (c) { return { id: c.id, nombre: c.nombre }; }),
      galerias: port.galerias.filter(function (g) { return g.publicada && pcIds.indexOf(g.categoria) >= 0; }).map(function (g) {
        return { id: g.id, nombre: g.nombre, descripcion: g.descripcion, categoria: g.categoria, formato: g.formato, portada: g.portada,
          items: g.items.filter(function (id) { return medios[id]; }) };
      }).filter(function (g) { return g.items.length; }),
      medios: medios,
      sueltos: port.medios.filter(function (m) { return m.visible !== false && m.enPortafolio !== false && pcIds.indexOf(m.categoria) >= 0; }).map(function (m) { return m.id; })
    }
  };
  var txt = JSON.stringify(out), trozos = {}, k = 0;
  for (var a = 0; a < txt.length; a += 90000) trozos['pub3:' + (k++)] = txt.substr(a, 90000);
  trozos['pub3:n'] = String(k);
  try { cache.putAll(trozos, 21600); } catch (e) { /* sin caché: se lee de Drive */ }
  return out;
}
/** Normaliza un nombre para compararlo: sin extensión, minúsculas y sin separadores. */
function nombreLimpio_(t) { return String(t || '').replace(/\.[a-z0-9]{2,5}$/i, '').toLowerCase().replace(/[\s_\-.]+/g, ' ').trim(); }
/** El título solo se publica si alguien lo escribió: si es el nombre del archivo, no sale en la página. */
function tituloPublico_(m) {
  var t = String(m.titulo || '').trim();
  return t && nombreLimpio_(t) !== nombreLimpio_(m.nombre) ? t : '';
}
function medioPublico_(m) {
  return { id: m.id, fileId: m.fileId, tipo: m.tipo, titulo: tituloPublico_(m), descripcion: m.descripcion || '', categoria: m.categoria,
    encuadre: m.encuadre || { x: 50, y: 50, zoom: 1, ratio: 'original' }, ancho: m.ancho || 0, alto: m.alto || 0, posterId: m.posterId || '' };
}
function invalidarPublico_() { try { CacheService.getScriptCache().remove('pub3:n'); } catch (e) { /* nada */ } }

// ================================================================== cotizaciones
function guardarCotizacion_(p) {
  // Freno sencillo contra envíos automáticos masivos.
  var cache = CacheService.getScriptCache(), minuto = 'cot:' + Math.floor(Date.now() / 60000);
  var n = Number(cache.get(minuto) || 0);
  if (n >= 40) throw publicoErr_('Estamos recibiendo muchas solicitudes. Inténtalo de nuevo en un minuto.');
  cache.put(minuto, String(n + 1), 120);

  var c = p.cliente || {};
  var nombre = texto_(c.nombre, 80), negocio = texto_(c.negocio, 100), email = texto_(c.email, 120).toLowerCase();
  var telefono = String(c.telefono || '').replace(/\D/g, '').slice(0, 15);
  var observaciones = texto_(c.observaciones, 1500);
  if (nombre.length < 2) throw publicoErr_('Escribe tu nombre.');
  if (telefono.length < 10) throw publicoErr_('Escribe un teléfono de 10 dígitos.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw publicoErr_('El correo electrónico no es válido.');
  var cat = leerDoc_('catalogo');
  var cot = NOVA_CALCULAR(p.items, cat, { inversionPublicitaria: c.inversion });
  if (!cot.items.length) throw publicoErr_('Agrega al menos un servicio o paquete a tu cotización.');
  if (cot.compromisoMeses && p.aceptaCompromiso !== true) throw publicoErr_(cot.paquete.nombre + ' requiere una contratación inicial mínima de ' + cot.compromisoMeses + ' meses. Confirma que lo leíste para continuar.');
  var origen = p.origen === 'whatsapp' ? 'WhatsApp' : 'Guardada en la página';
  var ahora = new Date();

  var lock = bloquear_(), folio, fila;
  try {
    var props = PropertiesService.getScriptProperties();
    var num = Number(props.getProperty('FOLIO_N') || 0) + 1;
    props.setProperty('FOLIO_N', String(num));
    folio = 'NOVA-' + ('0000' + num).slice(-4);
    var sh = hoja_();
    var reg = {
      folio: folio, fecha: ahora, estado: 'Nueva', cliente: nombre, negocio: negocio, telefono: telefono, email: email,
      modalidad: cot.modalidadNombre, resumen: resumenItems_(cot.items), subtotal: cot.subtotal, descuentoPct: cot.descuentoPct,
      descuento: cot.descuento, total: cot.total, observaciones: observaciones, origen: origen, notas: '', actualizado: ahora, pdfId: '',
      mensual: cot.mensual, proyecto: cot.proyecto, inversion: cot.inversionPublicitaria || '',
      datos: JSON.stringify(datosExtra_(cot, [{ fecha: ahora.toISOString(), texto: 'Cotización recibida (' + origen + ')' + (cot.compromisoMeses ? ' · aceptó la permanencia mínima de ' + cot.compromisoMeses + ' meses' : '') }]))
    };
    sh.appendRow(COLUMNAS.map(function (k) { return celda_(reg[k]); }));
    fila = sh.getLastRow();
  } finally { lock.releaseLock(); }

  // Copia en PDF dentro de Drive / COTIZACIONES (si falla, la cotización ya quedó guardada).
  try {
    var pdf = crearPdfDrive_(folio, ahora, { nombre: nombre, negocio: negocio, telefono: telefono, email: email, observaciones: observaciones }, cot, cat);
    hoja_().getRange(fila, COLUMNAS.indexOf('pdfId') + 1).setValue(pdf.getId());
  } catch (e) { console.error('PDF ' + folio + ': ' + (e && e.message)); }

  return { folio: folio, fecha: ahora.toISOString(), cotizacion: cot };
}

/** Datos de la cotización que se guardan en la columna «Datos» (precios históricos: no se recalculan). */
function datosExtra_(cot, historial) {
  return { esquema: 2, items: cot.items, modalidad: cot.modalidad, historial: historial, mensual: cot.mensual, proyecto: cot.proyecto,
    paquete: cot.paquete, compromisoMeses: cot.compromisoMeses, compromisoTotal: cot.compromisoTotal, omitidos: cot.omitidos,
    tieneCampana: cot.tieneCampana, inversionPublicitaria: cot.inversionPublicitaria };
}

function listarCotizaciones_() {
  var sh = hoja_(), n = sh.getLastRow();
  if (n < 2) return { cotizaciones: [] };
  var vals = sh.getRange(2, 1, n - 1, COLUMNAS.length).getValues();
  return { cotizaciones: vals.map(filaObjeto_).filter(function (c) { return c.folio; }).reverse(), hoja: 'https://docs.google.com/spreadsheets/d/' + prop_('SHEET_ID') };
}

function actualizarCotizacion_(p) {
  var lock = bloquear_();
  try {
    var x = buscarFila_(String(p.folio || '')), c = x.obj, cambios = [];
    if (p.estado != null) {
      if (ESTADOS.indexOf(p.estado) < 0) throw publicoErr_('Estado no válido.');
      if (p.estado !== c.estado) { cambios.push('Estado: ' + c.estado + ' → ' + p.estado); c.estado = p.estado; }
    }
    if (p.notas != null) { var nt = texto_(p.notas, 3000); if (nt !== c.notas) { c.notas = nt; cambios.push('Notas internas actualizadas'); } }
    if (p.descuentoPct != null) {
      var pct = Math.max(0, Math.min(100, num_(p.descuentoPct)));
      if (pct !== num_(c.descuentoPct)) {
        c.descuentoPct = pct; c.descuento = redondear_(num_(c.subtotal) * pct / 100); c.total = redondear_(num_(c.subtotal) - c.descuento);
        cambios.push('Descuento: ' + pct + '%');
      }
    }
    if (!cambios.length) return { cotizacion: c };
    c.actualizado = new Date().toISOString();
    c.historial = (c.historial || []).concat(cambios.map(function (t) { return { fecha: c.actualizado, texto: t }; })).slice(-60);
    escribirFila_(x.fila, c);
    return { cotizacion: c };
  } finally { lock.releaseLock(); }
}

function eliminarCotizacion_(p) {
  var lock = bloquear_();
  try {
    var x = buscarFila_(String(p.folio || ''));
    if (x.obj.pdfId) { try { DriveApp.getFileById(x.obj.pdfId).setTrashed(true); } catch (e) { /* ya no existía */ } }
    hoja_().deleteRow(x.fila);
    return { eliminado: x.obj.folio };
  } finally { lock.releaseLock(); }
}

function pdfCotizacion_(p) {
  var x = buscarFila_(String(p.folio || ''));
  return { url: x.obj.pdfId ? 'https://drive.google.com/file/d/' + x.obj.pdfId + '/view' : '' };
}

function hoja_() {
  var ss = SpreadsheetApp.openById(prop_('SHEET_ID'));
  var sh = ss.getSheetByName('Cotizaciones') || ss.getSheets()[0];
  if (prop_('HOJA_COLS') !== String(COLUMNAS.length)) {
    if (sh.getMaxColumns() < COLUMNAS.length) sh.insertColumnsAfter(sh.getMaxColumns(), COLUMNAS.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, TITULOS.length).setValues([TITULOS]).setFontWeight('bold').setBackground('#090909').setFontColor('#ffffff');
    PropertiesService.getScriptProperties().setProperty('HOJA_COLS', String(COLUMNAS.length));
  }
  return sh;
}
function celda_(v) {
  if (v instanceof Date || typeof v === 'number') return v;
  v = v == null ? '' : String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v; // evita fórmulas inyectadas en la hoja
}
function filaObjeto_(row) {
  var o = {};
  COLUMNAS.forEach(function (k, i) {
    var v = row[i];
    if (v instanceof Date) v = v.toISOString();
    o[k] = v;
  });
  ['folio', 'estado', 'cliente', 'negocio', 'email', 'modalidad', 'resumen', 'observaciones', 'origen', 'notas', 'pdfId'].forEach(function (k) { o[k] = o[k] == null ? '' : String(o[k]); });
  o.telefono = String(o.telefono || '');
  ['subtotal', 'descuentoPct', 'descuento', 'total'].forEach(function (k) { o[k] = num_(o[k]); });
  var d = {}; try { d = JSON.parse(o.datos || '{}'); } catch (e) { d = {}; }
  delete o.datos;
  o.items = d.items || []; o.modalidadId = d.modalidad || ''; o.historial = d.historial || [];
  o.esquema = d.esquema || 1;
  if (o.esquema === 2) {
    o.mensual = num_(d.mensual); o.proyecto = num_(d.proyecto); o.paquete = d.paquete || null; o.compromisoMeses = num_(d.compromisoMeses);
    o.compromisoTotal = num_(d.compromisoTotal); o.omitidos = d.omitidos || []; o.tieneCampana = !!d.tieneCampana; o.inversionPublicitaria = num_(d.inversionPublicitaria);
  }
  delete o.inversion;
  return o;
}
function escribirFila_(fila, c) {
  var reg = {};
  COLUMNAS.forEach(function (k) { reg[k] = c[k]; });
  reg.fecha = c.fecha ? new Date(c.fecha) : new Date();
  reg.actualizado = new Date(c.actualizado);
  if (c.esquema === 2) {
    reg.datos = JSON.stringify(datosExtra_({ items: c.items, modalidad: c.modalidadId, mensual: c.mensual, proyecto: c.proyecto, paquete: c.paquete, compromisoMeses: c.compromisoMeses,
      compromisoTotal: c.compromisoTotal, omitidos: c.omitidos, tieneCampana: c.tieneCampana, inversionPublicitaria: c.inversionPublicitaria }, c.historial));
    reg.inversion = c.inversionPublicitaria || '';
  } else {
    reg.datos = JSON.stringify({ items: c.items, modalidad: c.modalidadId, historial: c.historial });
    reg.mensual = ''; reg.proyecto = ''; reg.inversion = '';
  }
  hoja_().getRange(fila, 1, 1, COLUMNAS.length).setValues([COLUMNAS.map(function (k) { return celda_(reg[k]); })]);
}
function buscarFila_(folio) {
  var sh = hoja_(), n = sh.getLastRow();
  if (folio && n >= 2) {
    var col = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < col.length; i++) {
      if (String(col[i][0]) === folio) return { fila: i + 2, obj: filaObjeto_(sh.getRange(i + 2, 1, 1, COLUMNAS.length).getValues()[0]) };
    }
  }
  throw publicoErr_('No se encontró la cotización ' + folio + '.');
}
function resumenItems_(items) {
  return items.map(function (i) { return i.cantidad + ' × ' + i.nombre + ' (' + dinero_(i.precio) + ') = ' + dinero_(i.subtotal); }).join('\n');
}

function crearPdfDrive_(folio, fecha, c, cot, cat) {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
  var tz = Session.getScriptTimeZone();
  var tabla = function (titulo, filas, etiquetaTotal, total) {
    if (!filas.length) return '';
    return '<h3>' + esc(titulo) + '</h3><table><tr><th>Servicio</th><th class="n">Cantidad</th><th class="n">Precio unitario</th><th class="n">Subtotal</th></tr>' +
      filas.map(function (i) { return '<tr><td>' + esc(i.nombre) + '<br><small>' + esc(i.categoria) + '</small></td><td class="n">' + i.cantidad + '</td><td class="n">' + (i.desde ? 'Desde ' : '') + dinero_(i.precio) + '</td><td class="n">' + dinero_(i.subtotal) + '</td></tr>'; }).join('') +
      '<tr class="st"><td colspan="3" class="n">' + esc(etiquetaTotal) + '</td><td class="n">' + dinero_(total) + '</td></tr></table>';
  };
  var mens = cot.items.filter(function (i) { return i.cobro === 'mensual'; }), proy = cot.items.filter(function (i) { return i.cobro !== 'mensual'; });
  var html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;color:#111;font-size:11px;margin:28px}h1{font-size:22px;margin:0}h3{font-size:13px;margin:18px 0 0}' +
    '.top{background:#090909;color:#fff;padding:18px 22px}.top small{color:#d8ff42;letter-spacing:2px}table{width:100%;border-collapse:collapse;margin-top:8px}' +
    'th{background:#111;color:#fff;text-align:left;padding:7px}td{border-bottom:1px solid #ddd;padding:7px;vertical-align:top}.n{text-align:right;white-space:nowrap}' +
    '.st td{font-weight:bold;border:0}.tot td{border:0;padding:4px 7px}.big{font-size:16px;font-weight:bold}small{color:#666}.caja{border:1px solid #111;padding:10px;margin-top:14px}</style></head><body>' +
    '<div class="top"><small>NOVA SOCIAL MEDIA · COTIZACIÓN</small><h1>' + esc(folio) + '</h1>' + Utilities.formatDate(fecha, tz, 'dd/MM/yyyy HH:mm') + '</div>' +
    '<p><b>Cliente:</b> ' + esc(c.nombre) + (c.negocio ? ' · <b>Negocio:</b> ' + esc(c.negocio) : '') + '<br><b>Teléfono:</b> ' + esc(c.telefono) +
    (c.email ? ' · <b>Correo:</b> ' + esc(c.email) : '') + '<br><b>Propuesta:</b> ' + esc(cot.modalidadNombre) + '</p>' +
    tabla('Contratación mensual', mens, 'Total mensual', cot.mensual) + tabla('Servicios por proyecto (pago único)', proy, 'Total del proyecto', cot.proyecto) +
    '<table class="tot">' + (cot.mensual && cot.proyecto ? '<tr><td class="n">Pago mensual recurrente</td><td class="n" style="width:120px">' + dinero_(cot.mensual) + '</td></tr>' : '') +
    '<tr><td class="n big">' + (cot.mensual && cot.proyecto ? 'Total del primer mes' : cot.mensual ? 'Total mensual' : 'Total del proyecto') + '</td><td class="n big">' + dinero_(cot.total) + ' MXN</td></tr></table>' +
    (cot.compromisoMeses ? '<div class="caja"><b>Contratación inicial mínima de ' + cot.compromisoMeses + ' meses.</b> Equivale a ' + dinero_(cot.compromisoTotal) + ' MXN durante el periodo inicial (' + dinero_(cot.mensual) + ' × ' + cot.compromisoMeses + ').</div>' : '') +
    (cot.tieneCampana ? '<div class="caja"><b>Publicidad:</b> los honorarios de gestión de NOVA están incluidos arriba. El presupuesto de anuncios no está incluido y se paga directamente a la plataforma' +
      (cot.inversionPublicitaria ? ' (inversión estimada por el cliente: ' + dinero_(cot.inversionPublicitaria) + ' MXN, no incluida en el total).' : '.') + '</div>' : '') +
    (c.observaciones ? '<p><b>Observaciones:</b><br>' + esc(c.observaciones).replace(/\n/g, '<br>') + '</p>' : '') +
    '<p><small>' + esc((cat.config || {}).notaCotizacion || '') + '</small></p></body></html>';
  var blob = Utilities.newBlob(html, 'text/html', folio + '.html').getAs('application/pdf').setName(folio + '.pdf');
  var mes = Utilities.formatDate(fecha, tz, 'yyyy-MM');
  return subcarpeta_(carpeta_('COTIZACIONES'), mes).createFile(blob);
}

// ================================================================== administración de contenido
function obtenerAdmin_() {
  migrarEsquema_();
  var mapa = JSON.parse(prop_('CARPETAS') || '{}');
  return {
    catalogo: leerDoc_('catalogo'), sitio: leerDoc_('sitio'), portafolio: leerDoc_('portafolio'),
    enlaces: { carpeta: 'https://drive.google.com/drive/folders/' + prop_('RAIZ'), hoja: 'https://docs.google.com/spreadsheets/d/' + prop_('SHEET_ID'),
      portafolio: 'https://drive.google.com/drive/folders/' + mapa['PORTAFOLIO'], cotizaciones: 'https://drive.google.com/drive/folders/' + mapa['COTIZACIONES'] },
    version: NOVA.VERSION
  };
}

function guardarDocumento_(clave, p, limpiar) {
  var lock = bloquear_();
  try {
    var actual = leerDoc_(clave);
    if (Number(p.rev) !== Number(actual.rev)) throw publicoErr_('Esta información se modificó en otra ventana. Recarga el panel para ver la versión más reciente.');
    var nuevo = limpiar(p.datos || {});
    nuevo.rev = Number(actual.rev || 0) + 1;
    escribirDoc_(clave, nuevo);
    return { datos: nuevo };
  } finally { lock.releaseLock(); }
}

function limpiarCatalogo_(d) {
  var ids = {};
  var cats = arr_(d.categorias, 40).map(function (c) {
    var id = slug_(c.id || c.nombre);
    if (!id || ids['c' + id]) id = id + '-' + aleatorio_(3);
    ids['c' + id] = 1;
    return { id: id, nombre: texto_(c.nombre, 80) || 'Categoría', descripcion: texto_(c.descripcion, 600), icono: texto_(c.icono, 4), imagen: imagenRef_(c.imagen), activa: c.activa !== false };
  });
  var catIds = cats.map(function (c) { return c.id; });
  var servicios = arr_(d.servicios, 400).map(function (s) {
    var id = slug_(s.id || s.nombre);
    if (!id || ids['s' + id]) id = id + '-' + aleatorio_(3);
    ids['s' + id] = 1;
    return { id: id, categoria: catIds.indexOf(s.categoria) >= 0 ? s.categoria : (catIds[0] || ''), nombre: texto_(s.nombre, 120) || 'Servicio',
      descripcion: texto_(s.descripcion, 600), precio: Math.max(0, num_(s.precio)), unidad: texto_(s.unidad, 30) || 'unidad', desde: !!s.desde,
      cobro: s.cobro === 'mensual' ? 'mensual' : 'unico', grupo: slug_(s.grupo || ''), requiere: s.requiere === 'base' ? 'base' : '',
      detalles: arr_(s.detalles, 20).map(function (b) { return texto_(b, 200); }).filter(String),
      imagen: imagenRef_(s.imagen), activo: s.activo !== false };
  });
  var servIds = servicios.map(function (s) { return s.id; });
  var paquetes = arr_(d.paquetes, 60).map(function (k) {
    var id = slug_(k.id || k.nombre);
    if (!id || ids['p' + id]) id = id + '-' + aleatorio_(3);
    ids['p' + id] = 1;
    return { id: id, nombre: texto_(k.nombre, 80) || 'Paquete', tipo: texto_(k.tipo, 40), etiqueta: texto_(k.etiqueta, 40), descripcion: texto_(k.descripcion, 600),
      precio: Math.max(0, num_(k.precio)), periodicidad: texto_(k.periodicidad, 30) || 'mensual',
      incluye: arr_(k.incluye, 30).map(function (i) { return { servicio: servIds.indexOf(i.servicio) >= 0 ? i.servicio : '', cantidad: Math.max(0, Math.floor(num_(i.cantidad))), texto: texto_(i.texto, 160) }; }),
      beneficios: arr_(k.beneficios, 20).map(function (b) { return texto_(b, 160); }).filter(String), imagen: imagenRef_(k.imagen), destacado: !!k.destacado, activo: k.activo !== false,
      compromisoMeses: Math.max(0, Math.min(36, Math.floor(num_(k.compromisoMeses)))), sesionHoras: Math.max(0, Math.min(24, num_(k.sesionHoras))), redAdicional: k.redAdicional !== false,
      noIncluye: arr_(k.noIncluye, 20).map(function (b) { return texto_(b, 200); }).filter(String), condiciones: texto_(k.condiciones, 1500),
      pilares: arr_(k.pilares, 8).map(function (b) { return texto_(b, 40); }).filter(String),
      bloquea: arr_(k.bloquea, 40).filter(function (id) { return servIds.indexOf(id) >= 0; }) };
  });
  var cf = d.config || {};
  return { esquema: 2, categorias: cats, servicios: servicios, paquetes: paquetes, config: {
    vigenciaDias: Math.max(1, Math.min(365, Math.floor(num_(cf.vigenciaDias) || 15))),
    notaCotizacion: texto_(cf.notaCotizacion, 1200), notaPaquetes: texto_(cf.notaPaquetes, 1200), notaPublicidad: texto_(cf.notaPublicidad, 1200) } };
}

function limpiarSitio_(d) {
  // Estructura libre pero acotada: solo textos, números, booleanos y referencias de imagen.
  var limpio = limpiarValor_(d, 0);
  if (JSON.stringify(limpio).length > 300000) throw publicoErr_('El contenido de la página es demasiado grande.');
  var c = limpio.contacto || {};
  ['facebook', 'instagram', 'tiktok'].forEach(function (k) { if (c[k] && !/^https:\/\//i.test(c[k])) c[k] = ''; });
  if (c.whatsapp) c.whatsapp = String(c.whatsapp).replace(/\D/g, '').slice(0, 15);
  if (c.whatsapp && c.whatsapp.length === 10) c.whatsapp = '52' + c.whatsapp;
  var validas = ['inicio', 'servicios', 'paquetes', 'cotizador', 'portafolio', 'nosotros', 'contacto'];
  limpio.secciones = arr_(limpio.secciones, 20).filter(function (s) { return s && validas.indexOf(s.id) >= 0; });
  validas.forEach(function (id) { if (!limpio.secciones.some(function (s) { return s.id === id; })) limpio.secciones.push({ id: id, nombre: id, visible: true }); });
  limpio.secciones.forEach(function (s) { if (s.id === 'inicio') s.visible = true; });
  limpio.esquema = 2;
  return limpio;
}
function limpiarValor_(v, prof) {
  if (prof > 6) return null;
  if (v == null) return null;
  if (typeof v === 'string') return v.slice(0, 5000);
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.slice(0, 100).map(function (x) { return limpiarValor_(x, prof + 1); });
  if (typeof v === 'object') {
    var o = {};
    Object.keys(v).slice(0, 80).forEach(function (k) { if (/^[a-zA-Z0-9_-]{1,40}$/.test(k)) o[k] = limpiarValor_(v[k], prof + 1); });
    return o;
  }
  return null;
}
function imagenRef_(r) {
  if (!r || typeof r !== 'object') return null;
  var o = { x: lim_(r.x, 0, 100, 50), y: lim_(r.y, 0, 100, 50), zoom: lim_(r.zoom, 1, 4, 1) };
  if (r.fileId && /^[a-zA-Z0-9_-]{10,}$/.test(r.fileId)) o.fileId = r.fileId;
  else if (r.src && /^assets\/[a-zA-Z0-9_./-]+$/.test(r.src)) o.src = r.src;
  else return null;
  return o;
}

// ---------------------------------------------------------------- portafolio
function guardarCategoriasPortafolio_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio'), vistos = {};
    var cats = arr_(p.categorias, 40).map(function (c) {
      var id = slug_(c.id || c.nombre); if (!id || vistos[id]) id = (id || 'categoria') + '-' + aleatorio_(3); vistos[id] = 1;
      var previa = port.categorias.filter(function (x) { return x.id === id; })[0];
      var nombre = texto_(c.nombre, 60) || 'Categoría';
      return { id: id, nombre: nombre, carpeta: previa ? previa.carpeta : nombre.toUpperCase().replace(/[\\\/:*?"<>|]/g, ''), activa: c.activa !== false };
    });
    if (!cats.length) throw publicoErr_('Debe existir al menos una categoría.');
    var ids = cats.map(function (c) { return c.id; });
    port.medios.forEach(function (m) { if (ids.indexOf(m.categoria) < 0) m.categoria = ids[0]; });
    port.galerias.forEach(function (g) { if (ids.indexOf(g.categoria) < 0) g.categoria = ids[0]; });
    port.categorias = cats;
    cats.forEach(function (c) { carpetaCategoria_(c.id, port); });
    port.rev++;
    escribirDoc_('portafolio', port);
    return { portafolio: port };
  } finally { lock.releaseLock(); }
}

/** 1) Crea una sesión de subida reanudable de Drive. El navegador sube el archivo por partes. */
function iniciarSubida_(p) {
  var mime = String(p.mime || '').toLowerCase();
  var tipo = /^image\/(jpeg|png|webp|gif|heic|heif|avif)$/.test(mime) ? 'imagen' : /^video\/(mp4|quicktime|webm|x-m4v|3gpp|x-matroska)$/.test(mime) ? 'video' : '';
  if (!tipo) throw publicoErr_('Formato no admitido (' + (mime || 'desconocido') + '). Usa JPG, PNG, WEBP, HEIC, GIF, MP4, MOV o WEBM.');
  var tamano = Math.floor(num_(p.tamano));
  if (tamano < 1) throw publicoErr_('El archivo está vacío.');
  if (tipo === 'imagen' && tamano > NOVA.MAX_IMAGEN) throw publicoErr_('La fotografía supera 60 MB.');
  if (tipo === 'video' && tamano > NOVA.MAX_VIDEO) throw publicoErr_('El video supera 4 GB.');
  var carpeta = p.destino === 'recursos' ? carpeta_('RECURSOS') : carpetaCategoria_(String(p.categoria || ''));
  var origin = String(p.origin || '');
  var headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(tamano) };
  if (NOVA.ORIGENES.some(function (re) { return re.test(origin); })) headers.Origin = origin;
  var nombre = String(p.nombre || 'archivo').replace(/[\\\/:*?"<>|]+/g, '_').slice(0, 150);
  var r = UrlFetchApp.fetch(DRIVE_UPLOAD + '?uploadType=resumable&fields=id,name,mimeType,size', {
    method: 'post', contentType: 'application/json; charset=UTF-8', headers: headers, muteHttpExceptions: true,
    payload: JSON.stringify({ name: nombre, parents: [carpeta.getId()], mimeType: mime, description: 'NOVA Social Media · subido desde el panel' })
  });
  if (r.getResponseCode() !== 200) { console.error('iniciarSubida ' + r.getResponseCode() + ' ' + r.getContentText()); throw publicoErr_('Google Drive no aceptó iniciar la subida. Inténtalo de nuevo.'); }
  var h = r.getHeaders(), uri = h.Location || h.location;
  if (!uri) throw publicoErr_('Google Drive no devolvió la dirección de subida.');
  var id = aleatorio_(16);
  CacheService.getScriptCache().put('up:' + id, JSON.stringify({ uri: uri, tamano: tamano, mime: mime, carpeta: carpeta.getId() }), 21600);
  return { subidaId: id, uploadUrl: uri, tipo: tipo, parte: 8 * 1024 * 1024 };
}

/** 2b) Alternativa: el navegador manda cada parte aquí (base64) y el servidor la reenvía a Drive. */
function subirParte_(p) {
  var up = subida_(p.subidaId);
  var bytes = Utilities.base64Decode(String(p.base64 || ''));
  var inicio = Math.floor(num_(p.inicio));
  if (!bytes.length) throw publicoErr_('La parte llegó vacía.');
  var fin = inicio + bytes.length - 1;
  if (fin >= up.tamano) throw publicoErr_('La parte excede el tamaño del archivo.');
  var r = UrlFetchApp.fetch(up.uri, { method: 'put', contentType: up.mime, payload: bytes, muteHttpExceptions: true, followRedirects: false,
    headers: { 'Content-Range': 'bytes ' + inicio + '-' + fin + '/' + up.tamano } });
  return estadoSubida_(r);
}
/** Consulta cuántos bytes ya recibió Drive (para reanudar después de un corte). */
function consultarSubida_(p) {
  var up = subida_(p.subidaId);
  var r = UrlFetchApp.fetch(up.uri, { method: 'put', payload: '', muteHttpExceptions: true, followRedirects: false, headers: { 'Content-Range': 'bytes */' + up.tamano } });
  return estadoSubida_(r);
}
function subida_(id) {
  var s = CacheService.getScriptCache().get('up:' + String(id || ''));
  if (!s) throw publicoErr_('La subida expiró. Vuelve a intentarlo.');
  return JSON.parse(s);
}
function estadoSubida_(r) {
  var code = r.getResponseCode();
  if (code === 200 || code === 201) { var j = JSON.parse(r.getContentText()); return { estado: 'completo', fileId: j.id }; }
  if (code === 308) {
    var h = r.getHeaders(), rango = h.Range || h.range || '';
    var m = /bytes=0-(\d+)/.exec(rango);
    return { estado: 'incompleto', recibido: m ? Number(m[1]) + 1 : 0 };
  }
  if (code === 404 || code === 410) throw publicoErr_('La sesión de subida de Drive expiró. Vuelve a subir el archivo.');
  console.error('subida ' + code + ' ' + r.getContentText());
  throw publicoErr_('Google Drive rechazó una parte del archivo (código ' + code + '). Reintenta.');
}

/** 3) Registra el archivo ya subido: lo valida, lo comparte para la página y guarda sus datos. */
function registrarMedio_(p) {
  var fileId = String(p.fileId || '');
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) throw publicoErr_('Archivo no válido.');
  var file;
  try { file = DriveApp.getFileById(fileId); } catch (e) { throw publicoErr_('No se encontró el archivo en Drive.'); }
  if (!dentroDeNova_(file)) throw publicoErr_('El archivo no pertenece a las carpetas de NOVA.');
  var mime = file.getMimeType(), tipo = mime.indexOf('video/') === 0 ? 'video' : mime.indexOf('image/') === 0 ? 'imagen' : '';
  if (!tipo) throw publicoErr_('El archivo no es una fotografía ni un video.');
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var posterId = tipo === 'video' ? crearPoster_(p.poster, file.getName()) : '';
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio');
    var ya = port.medios.filter(function (m) { return m.fileId === fileId; })[0];
    if (ya) return { medio: ya, portafolio: port };
    var cats = port.categorias.map(function (c) { return c.id; });
    var m = {
      id: 'm' + aleatorio_(10), fileId: fileId, tipo: tipo, nombre: file.getName(), mime: mime, tamano: file.getSize(),
      titulo: texto_(p.titulo, 120), descripcion: texto_(p.descripcion, 800),
      categoria: cats.indexOf(p.categoria) >= 0 ? p.categoria : (p.destino === 'recursos' ? '' : cats[0]),
      destino: p.destino === 'recursos' ? 'recursos' : 'portafolio', enPortafolio: p.destino !== 'recursos' && p.enPortafolio !== false,
      visible: p.visible !== false, ancho: Math.floor(num_(p.ancho)), alto: Math.floor(num_(p.alto)), duracion: num_(p.duracion),
      encuadre: encuadre_(p.encuadre), posterId: posterId, creado: new Date().toISOString()
    };
    port.medios.unshift(m);
    if (p.galeriaId) {
      var g = port.galerias.filter(function (x) { return x.id === p.galeriaId; })[0];
      if (g) { g.items.push(m.id); if (!g.portada) g.portada = m.id; g.actualizado = m.creado; }
    }
    port.rev++;
    escribirDoc_('portafolio', port);
    return { medio: m, portafolio: port };
  } finally { lock.releaseLock(); }
}

/** Guarda la portada (JPEG en base64) de un video en RECURSOS/_miniaturas y devuelve su id ('' si no hay o falla). */
function crearPoster_(dataUrl, nombre) {
  if (!dataUrl || String(dataUrl).length >= 900000) return '';
  try {
    var b = Utilities.newBlob(Utilities.base64Decode(String(dataUrl).replace(/^data:image\/\w+;base64,/, '')), 'image/jpeg', nombre + '.jpg');
    var pf = subcarpeta_(carpeta_('RECURSOS'), '_miniaturas').createFile(b);
    pf.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return pf.getId();
  } catch (e) { console.error('poster ' + (e && e.message)); return ''; }
}

function actualizarMedio_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio'), m = medioPorId_(port, p.id), c = p.cambios || {};
    if (c.titulo != null) m.titulo = texto_(c.titulo, 120);
    if (c.descripcion != null) m.descripcion = texto_(c.descripcion, 800);
    if (c.visible != null) m.visible = !!c.visible;
    if (c.enPortafolio != null) m.enPortafolio = !!c.enPortafolio;
    if (c.encuadre != null) m.encuadre = encuadre_(c.encuadre);
    if (m.tipo === 'video' && (c.poster || c.portadaDrive)) {
      var nuevo = c.poster ? crearPoster_(c.poster, m.nombre) : '';
      if (c.poster && !nuevo) throw publicoErr_('No se pudo guardar la portada. Intenta de nuevo.');
      if (m.posterId) { try { DriveApp.getFileById(m.posterId).setTrashed(true); } catch (e) { /* ya no existía */ } }
      m.posterId = nuevo; // vacío = usar la miniatura que genera Drive
    }
    if (c.categoria != null && port.categorias.some(function (x) { return x.id === c.categoria; }) && c.categoria !== m.categoria) {
      m.categoria = c.categoria;
      try { DriveApp.getFileById(m.fileId).moveTo(carpetaCategoria_(c.categoria, port)); } catch (e) { console.error('mover ' + (e && e.message)); }
    }
    if (c.titulo != null && c.renombrarArchivo) { try { DriveApp.getFileById(m.fileId).setName(texto_(c.titulo, 120) || m.nombre); } catch (e) { /* nada */ } }
    port.rev++;
    escribirDoc_('portafolio', port);
    return { medio: m, portafolio: port };
  } finally { lock.releaseLock(); }
}

function ordenarMedios_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio'), orden = arr_(p.orden, 5000).map(String), pos = {};
    orden.forEach(function (id, i) { pos[id] = i; });
    // Solo se reordenan los elementos indicados; los demás conservan su lugar relativo.
    var indicados = port.medios.filter(function (m) { return pos[m.id] != null; }).sort(function (a, b) { return pos[a.id] - pos[b.id]; });
    var k = 0;
    port.medios = port.medios.map(function (m) { return pos[m.id] != null ? indicados[k++] : m; });
    port.rev++;
    escribirDoc_('portafolio', port);
    return { portafolio: port };
  } finally { lock.releaseLock(); }
}

/** modo «ocultar»: deja de mostrarse en la página (el archivo sigue en Drive).
 *  modo «drive»: se quita del sistema y el archivo se envía a la papelera de Drive (recuperable 30 días). */
function eliminarMedio_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio'), m = medioPorId_(port, p.id);
    if (p.modo === 'drive') {
      [m.fileId, m.posterId].forEach(function (id) { if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* ya no existía */ } } });
      port.medios = port.medios.filter(function (x) { return x.id !== m.id; });
      port.galerias.forEach(function (g) { g.items = g.items.filter(function (id) { return id !== m.id; }); if (g.portada === m.id) g.portada = g.items[0] || ''; });
    } else {
      m.visible = false;
    }
    port.rev++;
    escribirDoc_('portafolio', port);
    return { portafolio: port };
  } finally { lock.releaseLock(); }
}

function guardarGaleria_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio'), d = p.galeria || {};
    var existentes = {}; port.medios.forEach(function (m) { existentes[m.id] = 1; });
    var items = arr_(d.items, 1000).map(String).filter(function (id, i, a) { return existentes[id] && a.indexOf(id) === i; });
    var g = port.galerias.filter(function (x) { return x.id === d.id; })[0];
    var nuevo = !g;
    if (!g) { g = { id: 'g' + aleatorio_(8), creado: new Date().toISOString() }; port.galerias.unshift(g); }
    g.nombre = texto_(d.nombre, 100) || 'Galería sin nombre';
    g.descripcion = texto_(d.descripcion, 1200);
    g.categoria = port.categorias.some(function (c) { return c.id === d.categoria; }) ? d.categoria : port.categorias[0].id;
    g.formato = ['mosaico', 'cuadricula', 'carrusel', 'editorial'].indexOf(d.formato) >= 0 ? d.formato : 'mosaico';
    g.publicada = !!d.publicada;
    g.items = items;
    g.portada = items.indexOf(d.portada) >= 0 ? d.portada : (items[0] || '');
    g.actualizado = new Date().toISOString();
    port.rev++;
    escribirDoc_('portafolio', port);
    return { galeria: g, nueva: nuevo, portafolio: port };
  } finally { lock.releaseLock(); }
}

function eliminarGaleria_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio');
    port.galerias = port.galerias.filter(function (g) { return g.id !== p.id; }); // las fotos siguen en la biblioteca
    port.rev++;
    escribirDoc_('portafolio', port);
    return { portafolio: port };
  } finally { lock.releaseLock(); }
}

function ordenarGalerias_(p) {
  var lock = bloquear_();
  try {
    var port = leerDoc_('portafolio'), orden = arr_(p.orden, 1000).map(String);
    port.galerias.sort(function (a, b) {
      var ia = orden.indexOf(a.id), ib = orden.indexOf(b.id);
      return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib);
    });
    port.rev++;
    escribirDoc_('portafolio', port);
    return { portafolio: port };
  } finally { lock.releaseLock(); }
}

function medioPorId_(port, id) {
  var m = port.medios.filter(function (x) { return x.id === id; })[0];
  if (!m) throw publicoErr_('No se encontró el archivo en la biblioteca.');
  return m;
}
function encuadre_(e) {
  e = e || {};
  var ratios = ['original', '1:1', '4:5', '3:4', '16:9', '9:16', '3:2'];
  return { x: lim_(e.x, 0, 100, 50), y: lim_(e.y, 0, 100, 50), zoom: lim_(e.zoom, 1, 4, 1), ratio: ratios.indexOf(e.ratio) >= 0 ? e.ratio : 'original' };
}
function dentroDeNova_(file) {
  var mapa = JSON.parse(prop_('CARPETAS') || '{}'), permitidas = {};
  permitidas[mapa['RECURSOS']] = 1;
  var port = DriveApp.getFolderById(mapa['PORTAFOLIO']);
  var it = port.getFolders(); while (it.hasNext()) permitidas[it.next().getId()] = 1;
  var ps = file.getParents();
  while (ps.hasNext()) if (permitidas[ps.next().getId()]) return true;
  return false;
}

// ================================================================== Drive y documentos
function leerDoc_(clave) {
  var f = DriveApp.getFileById(prop_('DOC_' + clave));
  var d = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
  if (clave === 'portafolio') { d.categorias = d.categorias || []; d.galerias = d.galerias || []; d.medios = d.medios || []; }
  if (clave === 'catalogo') { d.categorias = d.categorias || []; d.servicios = d.servicios || []; d.paquetes = d.paquetes || []; d.config = d.config || {}; }
  d.rev = Number(d.rev || 1);
  return d;
}
function escribirDoc_(clave, datos) {
  DriveApp.getFileById(prop_('DOC_' + clave)).setContent(JSON.stringify(datos));
  invalidarPublico_();
}
function carpeta_(nombre) {
  var mapa = JSON.parse(prop_('CARPETAS') || '{}');
  return DriveApp.getFolderById(mapa[nombre]);
}
function carpetaCategoria_(catId, port) {
  port = port || leerDoc_('portafolio');
  var c = port.categorias.filter(function (x) { return x.id === catId; })[0] || port.categorias[0];
  if (!c) throw publicoErr_('Crea primero una categoría del portafolio.');
  return subcarpeta_(carpeta_('PORTAFOLIO'), c.carpeta || c.nombre.toUpperCase());
}
function subcarpeta_(padre, nombre) {
  var it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}
function carpetaPorId_(id) {
  if (!id) return null;
  try { var f = DriveApp.getFolderById(id); return f.isTrashed() ? null : f; } catch (e) { return null; }
}
function archivoPorId_(id) {
  if (!id) return null;
  try { var f = DriveApp.getFileById(id); return f.isTrashed() ? null : f; } catch (e) { return null; }
}

// ================================================================== utilidades
function publicoErr_(msg) { var e = new Error(msg); e.publico = true; return e; }
function salida_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function bloquear_() { var l = LockService.getScriptLock(); if (!l.tryLock(28000)) throw publicoErr_('El sistema está ocupado. Inténtalo de nuevo en unos segundos.'); return l; }
function aleatorio_(n) {
  var abc = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
  while (s.length < n) {
    var u = Utilities.getUuid().replace(/-/g, '');
    for (var i = 0; i + 1 < u.length && s.length < n; i += 2) {
      var b = parseInt(u.substr(i, 2), 16);
      if (b < 248) s += abc[b % abc.length]; // 248 = 31*8: sin sesgo
    }
  }
  return s;
}
function hash_(s) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  return d.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function texto_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function pct_(v) { return Math.max(0, Math.min(90, num_(v))); }
function lim_(v, a, b, def) { var n = Number(v); if (!isFinite(n)) return def; return Math.max(a, Math.min(b, Math.round(n * 100) / 100)); }
function redondear_(n) { return Math.round(n * 100) / 100; }
function arr_(v, max) { return Array.isArray(v) ? v.slice(0, max) : []; }
function slug_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}
function dinero_(n) {
  var v = redondear_(num_(n)), ent = Math.floor(Math.abs(v)), dec = Math.round((Math.abs(v) - ent) * 100);
  return (v < 0 ? '-' : '') + '$' + String(ent).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dec ? '.' + ('0' + dec).slice(-2) : '');
}
