/**
 * NOVA SOCIAL MEDIA — Cálculo de cotizaciones (una sola fuente para servidor, página y panel).
 * Este archivo se carga en Apps Script (clasp push) y en el navegador (<script>), así el total que ve
 * el cliente, el PDF, el mensaje de WhatsApp y lo que se guarda en la hoja salen del mismo cálculo.
 * ES5 a propósito (compatible con Apps Script y cualquier navegador).
 *
 * Reglas:
 *  - Máximo un paquete, siempre 1 mes.
 *  - Un servicio que el paquete ya incluye (paquete.bloquea) NUNCA se cobra: se reporta en «omitidos».
 *  - Servicios del mismo «grupo» son excluyentes (gestión 15 o 30): se queda el primero.
 *  - «requiere: base» (red social adicional) solo se cobra si hay paquete o servicio de gestión.
 *  - cobro 'mensual' se suma al pago mensual; cobro 'unico' es un servicio por proyecto.
 *  - La inversión publicitaria del cliente es informativa: nunca se suma a los honorarios de NOVA.
 */
function NOVA_CALCULAR(items, cat, opciones) {
  opciones = opciones || {};
  var lista = Object.prototype.toString.call(items) === '[object Array]' ? items.slice(0, 80) : [];
  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
  var red = function (n) { return Math.round(n * 100) / 100; };
  var cats = {}, servicios = {}, paquetes = {};
  (cat.categorias || []).forEach(function (c) { cats[c.id] = c; });
  (cat.servicios || []).forEach(function (s) { if (s.activo !== false && cats[s.categoria] && cats[s.categoria].activa !== false) servicios[s.id] = s; });
  (cat.paquetes || []).forEach(function (k) { if (k.activo !== false) paquetes[k.id] = k; });

  var paquete = null;
  lista.forEach(function (it) { if (!paquete && it && it.tipo === 'paquete' && paquetes[String(it.id)] && num(it.cantidad) >= 1) paquete = paquetes[String(it.id)]; });
  var bloquea = paquete ? (paquete.bloquea || []) : [];

  var salida = [], omitidos = [], vistos = {}, grupos = {}, pendientesBase = [];
  if (paquete) {
    salida.push({ tipo: 'paquete', id: paquete.id, nombre: paquete.nombre, categoria: 'Paquete mensual', unidad: 'mes', cantidad: 1,
      precio: num(paquete.precio), subtotal: red(num(paquete.precio)), cobro: 'mensual', desde: false });
  }
  lista.forEach(function (it) {
    if (!it || it.tipo === 'paquete') return;
    var id = String(it.id || ''), s = servicios[id];
    if (!s || vistos[id]) return;
    var cant = Math.floor(num(it.cantidad));
    if (cant < 1) return;
    vistos[id] = 1;
    if (bloquea.indexOf(id) >= 0) { omitidos.push({ id: id, nombre: s.nombre, motivo: 'Ya está incluido en ' + paquete.nombre }); return; }
    if (s.grupo) {
      if (grupos[s.grupo]) { omitidos.push({ id: id, nombre: s.nombre, motivo: 'Solo se puede elegir una opción de este servicio' }); return; }
      grupos[s.grupo] = id;
    }
    var fila = { tipo: 'servicio', id: id, nombre: s.nombre, categoria: (cats[s.categoria] || {}).nombre || '', unidad: s.unidad || 'unidad',
      cantidad: Math.min(cant, s.requiere === 'base' ? 10 : 999), precio: num(s.precio), cobro: s.cobro === 'mensual' ? 'mensual' : 'unico', desde: !!s.desde };
    fila.subtotal = red(fila.precio * fila.cantidad);
    if (s.requiere === 'base') pendientesBase.push(fila); else salida.push(fila);
  });
  // La red social adicional necesita algo que adaptar: un paquete (que la admita) o la gestión de contenido.
  var hayGestion = salida.some(function (f) { var s = servicios[f.id]; return f.tipo === 'servicio' && s && s.grupo === 'gestion'; });
  var hayBase = (paquete && paquete.redAdicional !== false) || hayGestion;
  pendientesBase.forEach(function (f) {
    if (hayBase) salida.push(f);
    else omitidos.push({ id: f.id, nombre: f.nombre, motivo: 'Necesita un paquete o la gestión de contenido' });
  });

  var mensual = 0, proyecto = 0;
  salida.forEach(function (f) { if (f.cobro === 'mensual') mensual += f.subtotal; else proyecto += f.subtotal; });
  mensual = red(mensual); proyecto = red(proyecto);
  var meses = paquete ? Math.max(0, Math.floor(num(paquete.compromisoMeses))) : 0;
  var tieneCampana = salida.some(function (f) { return f.id === 'campana'; }) || bloquea.indexOf('campana') >= 0;
  var inversion = Math.max(0, Math.min(10000000, num(opciones.inversionPublicitaria)));
  var adicionales = salida.length - (paquete ? 1 : 0);
  return {
    esquema: 2,
    items: salida,
    omitidos: omitidos,
    paquete: paquete ? { id: paquete.id, nombre: paquete.nombre, precio: num(paquete.precio), compromisoMeses: meses, sesionHoras: num(paquete.sesionHoras) } : null,
    modalidad: paquete ? 'paquete' : 'medida',
    modalidadNombre: paquete ? paquete.nombre + (adicionales ? ' + servicios adicionales' : '') : 'Cotización a la medida',
    mensual: mensual,
    proyecto: proyecto,
    compromisoMeses: meses,
    compromisoTotal: meses ? red(mensual * meses) : 0,
    tieneCampana: tieneCampana,
    inversionPublicitaria: tieneCampana ? inversion : 0,
    subtotal: red(mensual + proyecto),
    descuentoPct: 0,
    descuento: 0,
    total: red(mensual + proyecto)
  };
}
