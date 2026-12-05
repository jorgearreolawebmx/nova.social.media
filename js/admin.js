// NOVA Social Media · panel administrativo
(function (N) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = N.esc, $d = N.dinero;
  const CLAVE_TOKEN = 'nova_admin_sesion';
  const A = { token: null, cat: null, sitio: null, port: null, enlaces: {}, cots: null, sec: 'dashboard', filtros: { q: '', estado: '', desde: '', hasta: '' } };
  const ESTADOS = ['Nueva', 'En seguimiento', 'Enviada', 'Aceptada', 'Rechazada'];
  const SECCIONES = [
    ['dashboard', 'Dashboard', '◧'], ['cotizaciones', 'Cotizaciones', '₿'], ['servicios', 'Servicios y precios', '✳'], ['paquetes', 'Paquetes mensuales', '▦'],
    ['portafolio', 'Portafolio', '◎'], ['fotografias', 'Fotografías', '◫'], ['videos', 'Videos', '▶'], ['galerias', 'Galerías', '▤'],
    ['pagina', 'Información de la página', '✎'], ['configuracion', 'Configuración', '⚙']
  ];
  const contenido = $('#contenido');

  // ============================================================== sesión
  const api = async (accion, datos, opciones) => {
    try { return await N.post(accion, Object.assign({ token: A.token }, datos || {}), opciones); }
    catch (e) { if (e.codigo === 'SESION') { cerrarSesionLocal(); N.toast('Tu sesión terminó. Vuelve a entrar.', 'error'); } throw e; }
  };
  function guardarToken(t, horas) { A.token = t; try { localStorage.setItem(CLAVE_TOKEN, JSON.stringify({ t, vence: Date.now() + horas * 3600e3 })); } catch (e) { /* nada */ } }
  function cerrarSesionLocal() { A.token = null; try { localStorage.removeItem(CLAVE_TOKEN); } catch (e) { /* nada */ } mostrarAcceso(); }
  function mostrarAcceso(activar) {
    $('#app').hidden = true; $('#acceso').hidden = false; $('#cargandoPanel').hidden = true;
    $('#formLogin').hidden = !!activar; $('#formActivar').hidden = !activar;
    setTimeout(() => (activar ? $('#codigo') : $('#pw')).focus(), 50);
  }
  $('#irActivar').onclick = () => mostrarAcceso(true);
  $('#irLogin').onclick = () => mostrarAcceso(false);
  $('#formLogin').onsubmit = async (e) => {
    e.preventDefault();
    const b = e.target.querySelector('button[type=submit]'); b.classList.add('cargando'); $('#msgLogin').textContent = '';
    try { const r = await N.post('login', { password: $('#pw').value }); guardarToken(r.token, r.horas); $('#pw').value = ''; await entrar(); }
    catch (err) { $('#msgLogin').textContent = err.message; }
    b.classList.remove('cargando');
  };
  $('#formActivar').onsubmit = async (e) => {
    e.preventDefault();
    const msg = $('#msgActivar'); msg.textContent = '';
    if ($('#pw1').value !== $('#pw2').value) { msg.textContent = 'Las contraseñas no coinciden.'; return; }
    const b = e.target.querySelector('button[type=submit]'); b.classList.add('cargando');
    try { const r = await N.post('activar', { codigo: $('#codigo').value, password: $('#pw1').value }); guardarToken(r.token, r.horas); e.target.reset(); await entrar(); N.toast('Acceso activado. Guarda tu contraseña en un lugar seguro.'); }
    catch (err) { msg.textContent = err.message; }
    b.classList.remove('cargando');
  };
  $('#btnSalir').onclick = async () => { try { await api('logout'); } catch (e) { /* nada */ } cerrarSesionLocal(); };

  async function entrar() {
    $('#cargandoPanel').hidden = false;
    try {
      const r = await api('obtenerAdmin');
      A.cat = r.catalogo; A.sitio = r.sitio; A.port = r.portafolio; A.enlaces = r.enlaces;
      $('#acceso').hidden = true; $('#app').hidden = false;
      pintarLateral();
      irA(location.hash.slice(1) || 'dashboard');
      cargarCotizaciones();
    } catch (e) { if (e.codigo !== 'SESION') { mostrarAcceso(); $('#msgLogin').textContent = e.message; } }
    $('#cargandoPanel').hidden = true;
  }

  // ============================================================== estructura
  function pintarLateral() {
    $('#latNav').innerHTML = SECCIONES.map(([id, nom, ico]) => `<a href="#${id}" data-ir="${id}"><span class="ico" aria-hidden="true">${ico}</span><span>${nom}</span><span class="insignia" data-insignia="${id}" hidden></span></a>`).join('');
  }
  function insignias() {
    const n = (A.cots || []).filter((c) => c.estado === 'Nueva').length;
    $$('[data-insignia="cotizaciones"]').forEach((el) => { el.textContent = n; el.hidden = !n; });
  }
  const lat = $('#lateral');
  const abrirLateral = (si) => { lat.classList.toggle('abierto', si); $('#latFondo').classList.toggle('in', si); };
  $('#btnLateral').onclick = () => abrirLateral(!lat.classList.contains('abierto'));
  $('#latFondo').onclick = () => abrirLateral(false);
  window.addEventListener('hashchange', () => { if (A.token && !$('#app').hidden) irA(location.hash.slice(1)); });
  function irA(ruta) {
    const [sec, sub] = String(ruta || 'dashboard').split('/');
    const def = SECCIONES.find((s) => s[0] === sec) || SECCIONES[0];
    A.sec = def[0]; A.sub = sub || '';
    $$('[data-ir]').forEach((a) => a.classList.toggle('activo', a.dataset.ir === A.sec));
    $('#barraTitulo').textContent = def[1];
    $('#barraSec').textContent = String(SECCIONES.indexOf(def) + 1).padStart(2, '0') + ' / NOVA';
    document.title = def[1] + ' · Panel NOVA';
    abrirLateral(false);
    pintar();
    contenido.scrollTop = 0; scrollTo(0, 0);
  }
  function pintar() {
    const f = VISTAS[A.sec];
    contenido.innerHTML = `<div class="adm-pagina">${f.html()}</div>`;
    if (f.listo) f.listo();
    insignias();
  }
  let tGuardado;
  function indicador(estado, texto) {
    const g = $('#guardado'); clearTimeout(tGuardado);
    g.className = 'guardado ' + estado; g.textContent = texto;
    if (estado === 'ok') tGuardado = setTimeout(() => { g.textContent = ''; g.className = 'guardado'; }, 2500);
  }
  const titulo = (t, sub, acciones) => `<div class="adm-cab"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${acciones ? `<div class="adm-acc">${acciones}</div>` : ''}</div>`;
  const interruptor = (attrs, on, etq) => `<label class="sw" ${etq ? '' : 'aria-label="Activar"'}><input type="checkbox" ${attrs} ${on ? 'checked' : ''}><span class="sw-p" aria-hidden="true"></span>${etq ? `<span>${etq}</span>` : ''}</label>`;
  const thumbMedio = (m, ancho) => m ? N.imgMedio(m, ancho || 500) : '<span class="sin-poster">—</span>';
  const medio = (id) => A.port.medios.find((m) => m.id === id);
  const nomCatPort = (id) => (A.port.categorias.find((c) => c.id === id) || {}).nombre || 'Sin categoría';

  // ============================================================== guardado del catálogo (cola para no pisar versiones)
  let colaCat = Promise.resolve();
  function guardarCatalogo(msg) {
    indicador('pend', 'Guardando…');
    colaCat = colaCat.then(async () => {
      try {
        const r = await api('guardarCatalogo', { rev: A.cat.rev, datos: A.cat });
        A.cat = r.datos; indicador('ok', '✓ ' + (msg || 'Cambios guardados'));
      } catch (e) { indicador('err', 'No se guardó'); N.toast(e.message, 'error'); if (/otra ventana/.test(e.message)) recargarTodo(); }
    });
    return colaCat;
  }
  async function recargarTodo() { const r = await api('obtenerAdmin'); A.cat = r.catalogo; A.sitio = r.sitio; A.port = r.portafolio; A.enlaces = r.enlaces; pintar(); }
  const accionPort = async (accion, datos, msg) => {
    indicador('pend', 'Guardando…');
    try { const r = await api(accion, datos); if (r.portafolio) A.port = r.portafolio; indicador('ok', '✓ ' + (msg || 'Guardado')); return r; }
    catch (e) { indicador('err', 'No se guardó'); N.toast(e.message, 'error'); throw e; }
  };

  // ============================================================== cotizaciones (datos)
  async function cargarCotizaciones(silencioso) {
    try {
      const r = await api('listarCotizaciones');
      A.cots = r.cotizaciones; A.enlaces.hoja = r.hoja || A.enlaces.hoja;
      insignias();
      if (['dashboard', 'cotizaciones'].includes(A.sec)) pintar();
      if (!silencioso) indicador('ok', '✓ Cotizaciones actualizadas');
    } catch (e) { if (e.codigo !== 'SESION') N.toast('No se pudieron cargar las cotizaciones: ' + e.message, 'error'); }
  }
  setInterval(() => { if (A.token && !document.hidden && ['dashboard', 'cotizaciones'].includes(A.sec) && !document.querySelector('.modal-fondo')) cargarCotizaciones(true); }, 90000);
  const pillEstado = (e) => `<span class="pill est-${N.slug(e)}">${esc(e)}</span>`;
  const enMes = (iso) => { const d = new Date(iso), h = new Date(); return d.getMonth() === h.getMonth() && d.getFullYear() === h.getFullYear(); };

  const VISTAS = {};
  // ============================================================== 1. dashboard
  VISTAS.dashboard = {
    html() {
      if (!A.cots) return titulo('Dashboard', 'Resumen de NOVA Social Media') + '<div class="cargando-bloque"><span class="spin"></span> Cargando cotizaciones…</div>';
      const c = A.cots, cuenta = (e) => c.filter((x) => x.estado === e).length;
      const mes = c.filter((x) => enMes(x.fecha));
      const kpis = [
        ['Cotizaciones recibidas', c.length, 'Total histórico'], ['Nuevas', cuenta('Nueva'), 'Por atender', 'lima'],
        ['Atendidas', cuenta('En seguimiento') + cuenta('Enviada'), 'En seguimiento o enviadas'], ['Aceptadas', cuenta('Aceptada'), $d(c.filter((x) => x.estado === 'Aceptada').reduce((a, b) => a + b.total, 0)) + ' MXN'],
        ['Rechazadas', cuenta('Rechazada'), ''], ['Este mes', mes.length, $d(mes.reduce((a, b) => a + b.total, 0)) + ' MXN cotizados', 'negro']
      ];
      return titulo('Dashboard', 'Resumen de tus cotizaciones y contenido', `<button class="btn btn-linea" data-recargar>↻ Actualizar</button><a class="btn btn-lima" href="./#/cotizador" target="_blank" rel="noopener">Abrir cotizador ↗</a>`) +
        `<div class="kpis">${kpis.map(([t, n, s, cl]) => `<div class="kpi ${cl || ''}"><span>${t}</span><strong>${n}</strong><small>${esc(s)}</small></div>`).join('')}</div>
        <div class="adm-grid2">
          <div class="tarjeta"><div class="tarjeta-cab"><h3>Cotizaciones recientes</h3><a class="enlace" href="#cotizaciones">Ver todas →</a></div>
            ${c.length ? `<div class="tabla-wrap"><table class="tabla tabla-dash"><thead><tr><th>Folio</th><th>Cliente</th><th>Total</th><th>Estado</th></tr></thead><tbody>${c.slice(0, 7).map((x) => `<tr data-abrir="${esc(x.folio)}" tabindex="0"><td class="mono">${esc(x.folio)}<small>${N.fecha(x.fecha)}</small></td><td><b>${esc(x.cliente)}</b><small>${esc(x.negocio)}</small></td><td><b>${$d(x.total)}</b></td><td>${pillEstado(x.estado)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="vacio-adm">Aún no hay cotizaciones. Cuando un cliente guarde o envíe una desde la página, aparecerá aquí.</div>'}</div>
          <div class="tarjeta"><div class="tarjeta-cab"><h3>Tu contenido</h3></div>
            <ul class="resumen-lista">
              <li><a href="#servicios"><span>Servicios activos</span><b>${A.cat.servicios.filter((s) => s.activo !== false).length}</b></a></li>
              <li><a href="#paquetes"><span>Paquetes activos</span><b>${A.cat.paquetes.filter((s) => s.activo !== false).length}</b></a></li>
              <li><a href="#fotografias"><span>Fotografías</span><b>${A.port.medios.filter((m) => m.tipo === 'imagen').length}</b></a></li>
              <li><a href="#videos"><span>Videos</span><b>${A.port.medios.filter((m) => m.tipo === 'video').length}</b></a></li>
              <li><a href="#galerias"><span>Galerías publicadas</span><b>${A.port.galerias.filter((g) => g.publicada).length} / ${A.port.galerias.length}</b></a></li>
            </ul>
            <div class="acciones" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px"><a class="btn btn-linea" href="${esc(A.enlaces.carpeta)}" target="_blank" rel="noopener">Carpeta en Drive ↗</a><a class="btn btn-linea" href="${esc(A.enlaces.hoja)}" target="_blank" rel="noopener">Hoja de cotizaciones ↗</a></div></div>
        </div>`;
    },
    listo() { const b = $('[data-recargar]'); if (b) b.onclick = () => cargarCotizaciones(); }
  };
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-abrir]'); if (t && !e.target.closest('button,a,select')) abrirCotizacion(t.dataset.abrir); });
  document.addEventListener('keydown', (e) => { const t = e.target.closest && e.target.closest('[data-abrir]'); if (t && e.key === 'Enter') abrirCotizacion(t.dataset.abrir); });

  // ============================================================== 2. cotizaciones
  function filtradas() {
    const f = A.filtros, q = N.slug(f.q).replace(/-/g, ' ');
    return (A.cots || []).filter((c) => {
      if (f.estado && c.estado !== f.estado) return false;
      const d = (c.fecha || '').slice(0, 10);
      const dl = c.fecha ? new Date(c.fecha).toLocaleDateString('en-CA') : d;
      if (f.desde && dl < f.desde) return false;
      if (f.hasta && dl > f.hasta) return false;
      if (q) { const h = N.slug([c.folio, c.cliente, c.negocio, c.telefono, c.email].join(' ')).replace(/-/g, ' '); if (!h.includes(q)) return false; }
      return true;
    });
  }
  VISTAS.cotizaciones = {
    html() {
      const f = A.filtros;
      return titulo('Cotizaciones', 'Todas las cotizaciones guardadas desde la página. Se conservan en tu hoja de Google y nunca se borran solas.',
        `<button class="btn btn-linea" data-recargar>↻ Actualizar</button><button class="btn btn-linea" data-csv>Exportar CSV ↓</button><a class="btn btn-linea" href="${esc(A.enlaces.hoja)}" target="_blank" rel="noopener">Abrir hoja ↗</a>`) +
        `<div class="filtros tarjeta">
          <div class="campo"><label for="fq">Buscar</label><input id="fq" type="search" placeholder="Nombre, negocio, folio o teléfono" value="${esc(f.q)}"></div>
          <div class="campo"><label for="fe">Estado</label><select id="fe"><option value="">Todos</option>${ESTADOS.map((e) => `<option ${f.estado === e ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
          <div class="campo"><label for="fd">Desde</label><input id="fd" type="date" value="${esc(f.desde)}"></div>
          <div class="campo"><label for="fh">Hasta</label><input id="fh" type="date" value="${esc(f.hasta)}"></div>
          <button class="btn btn-linea" type="button" data-limpiar-f>Limpiar filtros</button>
        </div><div id="listaCots"></div>`;
    },
    listo() {
      const f = A.filtros;
      const re = () => { $('#listaCots').innerHTML = listaCots(); };
      $('#fq').oninput = (e) => { f.q = e.target.value; re(); };
      $('#fe').onchange = (e) => { f.estado = e.target.value; re(); };
      $('#fd').onchange = (e) => { f.desde = e.target.value; re(); };
      $('#fh').onchange = (e) => { f.hasta = e.target.value; re(); };
      $('[data-limpiar-f]').onclick = () => { A.filtros = { q: '', estado: '', desde: '', hasta: '' }; pintar(); };
      $('[data-recargar]').onclick = () => cargarCotizaciones();
      $('[data-csv]').onclick = exportarCsv;
      re();
    }
  };
  function listaCots() {
    if (!A.cots) return '<div class="cargando-bloque"><span class="spin"></span> Cargando…</div>';
    const l = filtradas();
    if (!l.length) return `<div class="vacio-adm">${A.cots.length ? 'Ninguna cotización coincide con los filtros.' : 'Aún no hay cotizaciones.'}</div>`;
    return `<p class="conteo">${l.length} de ${A.cots.length} cotizaciones · ${$d(l.reduce((a, b) => a + b.total, 0))} MXN</p>
      <div class="tabla-wrap tarjeta sin-pad"><table class="tabla tabla-cots"><thead><tr><th>Folio / fecha</th><th>Cliente</th><th>Servicios</th><th>Modalidad</th><th class="der">Total</th><th>Estado</th><th></th></tr></thead><tbody>
      ${l.map((c) => `<tr data-abrir="${esc(c.folio)}" tabindex="0">
        <td data-et="Folio"><b class="mono">${esc(c.folio)}</b><small>${N.fecha(c.fecha, true)}</small></td>
        <td data-et="Cliente"><b>${esc(c.cliente)}</b><small>${esc(c.negocio || c.telefono)}</small></td>
        <td data-et="Servicios">${c.items.length} <small>${esc(c.items.slice(0, 2).map((i) => i.cantidad + '× ' + i.nombre).join(', '))}${c.items.length > 2 ? '…' : ''}</small></td>
        <td data-et="Modalidad"><small style="margin:0">${esc(c.modalidad)}</small><small>${c.origen === 'WhatsApp' ? 'Vía WhatsApp' : 'Guardada'}</small></td>
        <td data-et="Total" class="der"><b>${$d(c.total)}</b></td>
        <td data-et="Estado"><select class="sel-estado est-${N.slug(c.estado)}" data-estado="${esc(c.folio)}" aria-label="Estado de ${esc(c.folio)}">${ESTADOS.map((e) => `<option ${e === c.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></td>
        <td class="acc-fila"><button class="ico-btn" type="button" data-pdfcot="${esc(c.folio)}" title="Descargar PDF" aria-label="PDF de ${esc(c.folio)}">⤓</button><button class="ico-btn peligro" type="button" data-borrar="${esc(c.folio)}" title="Eliminar" aria-label="Eliminar ${esc(c.folio)}">🗑</button></td></tr>`).join('')}
      </tbody></table></div>`;
  }
  document.addEventListener('change', async (e) => {
    const s = e.target.closest('[data-estado]');
    if (!s) return;
    const folio = s.dataset.estado;
    indicador('pend', 'Guardando…');
    try { const r = await api('actualizarCotizacion', { folio, estado: s.value }); reemplazarCot(r.cotizacion); indicador('ok', '✓ ' + folio + ': ' + s.value); s.className = 'sel-estado est-' + N.slug(s.value); insignias(); }
    catch (err) { indicador('err', 'No se guardó'); N.toast(err.message, 'error'); }
  });
  document.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-pdfcot]'); if (p) { e.stopPropagation(); descargarPdf(A.cots.find((c) => c.folio === p.dataset.pdfcot), p); }
    const b = e.target.closest('[data-borrar]'); if (b) { e.stopPropagation(); borrarCot(b.dataset.borrar); }
  });
  const reemplazarCot = (c) => { const i = A.cots.findIndex((x) => x.folio === c.folio); if (i >= 0) A.cots[i] = c; };
  async function borrarCot(folio, alTerminar) {
    const c = A.cots.find((x) => x.folio === folio);
    if (!await N.confirmar('¿Eliminar la cotización ' + folio + '?', `Se borrará de la hoja de cotizaciones la solicitud de <b>${esc(c ? c.cliente : '')}</b> por <b>${$d(c ? c.total : 0)}</b>, y su PDF irá a la papelera de Drive. <br><br>Esta acción no se puede deshacer desde el panel.`, 'Eliminar', true)) return;
    indicador('pend', 'Eliminando…');
    try { await api('eliminarCotizacion', { folio }); A.cots = A.cots.filter((x) => x.folio !== folio); indicador('ok', '✓ ' + folio + ' eliminada'); if (alTerminar) alTerminar(); pintar(); }
    catch (err) { indicador('err', 'No se eliminó'); N.toast(err.message, 'error'); }
  }
  async function descargarPdf(c, boton) {
    if (!c) return;
    if (boton) boton.classList.add('cargando');
    try {
      const k = A.sitio.contacto || {};
      const blob = await N.pdfCotizacion({ folio: c.folio, fecha: c.fecha, estado: c.estado, cliente: { nombre: c.cliente, negocio: c.negocio, telefono: c.telefono, email: c.email, observaciones: c.observaciones },
        cot: { esquema: c.esquema, items: c.items, modalidadNombre: c.modalidad, subtotal: c.subtotal, descuento: c.descuento, descuentoPct: c.descuentoPct, total: c.total,
          mensual: c.mensual, proyecto: c.proyecto, paquete: c.paquete, compromisoMeses: c.compromisoMeses, compromisoTotal: c.compromisoTotal, omitidos: c.omitidos || [], tieneCampana: c.tieneCampana, inversionPublicitaria: c.inversionPublicitaria },
        vigenciaDias: A.cat.config.vigenciaDias, nota: A.cat.config.notaCotizacion, notaPublicidad: A.cat.config.notaPublicidad, contacto: ['NOVA Social Media', k.telefono ? 'WhatsApp ' + k.telefono : '', k.email].filter(Boolean).join('  ·  ') });
      N.descargar(blob, c.folio + '-' + N.slug(c.cliente) + '.pdf');
    } catch (e) { N.toast('No se pudo crear el PDF: ' + e.message, 'error'); }
    if (boton) boton.classList.remove('cargando');
  }
  function exportarCsv() {
    const l = filtradas();
    const cols = [['Folio', 'folio'], ['Fecha', (c) => new Date(c.fecha).toLocaleString('es-MX')], ['Estado', 'estado'], ['Cliente', 'cliente'], ['Negocio', 'negocio'], ['Teléfono', 'telefono'], ['Correo', 'email'], ['Modalidad', 'modalidad'],
      ['Servicios', (c) => c.items.map((i) => `${i.cantidad} x ${i.nombre} (${i.precio}) = ${i.subtotal}`).join(' | ')], ['Total mensual', (c) => c.esquema === 2 ? c.mensual : ''], ['Servicios por proyecto', (c) => c.esquema === 2 ? c.proyecto : ''], ['Permanencia (meses)', (c) => c.compromisoMeses || ''], ['Inversión publicitaria del cliente (no incluida)', (c) => c.inversionPublicitaria || ''], ['Subtotal', 'subtotal'], ['Descuento %', 'descuentoPct'], ['Descuento', 'descuento'], ['Total', 'total'], ['Observaciones', 'observaciones'], ['Origen', 'origen'], ['Notas internas', 'notas']];
    const celda = (v) => { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const csv = '﻿' + [cols.map((c) => celda(c[0])).join(',')].concat(l.map((c) => cols.map(([, k]) => celda(typeof k === 'function' ? k(c) : c[k])).join(','))).join('\r\n');
    N.descargar(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'cotizaciones-nova-' + new Date().toISOString().slice(0, 10) + '.csv');
    N.toast(l.length + ' cotizaciones exportadas.');
  }
  /** Tabla de conceptos: en cotizaciones v2 separa el pago mensual de los servicios por proyecto. */
  function tablaItems(c) {
    const filas = (items) => items.map((i) => `<tr><td><b>${esc(i.nombre)}</b><small>${esc(i.tipo === 'paquete' ? 'Paquete mensual' : i.categoria)} · por ${esc(i.unidad)}</small></td><td class="der">${i.cantidad}</td><td class="der">${i.desde ? 'Desde ' : ''}${$d(i.precio)}</td><td class="der"><b>${$d(i.subtotal)}</b></td></tr>`).join('');
    const cab = '<thead><tr><th>Servicio</th><th class="der">Cant.</th><th class="der">P. unitario</th><th class="der">Subtotal</th></tr></thead>';
    if (c.esquema !== 2) return `<div class="tabla-wrap"><table class="tabla">${cab}<tbody>${filas(c.items)}</tbody></table></div>`;
    const mens = c.items.filter((i) => i.cobro === 'mensual'), proy = c.items.filter((i) => i.cobro !== 'mensual');
    return (mens.length ? `<h4 class="sub-tabla">Pago mensual</h4><div class="tabla-wrap"><table class="tabla">${cab}<tbody>${filas(mens)}</tbody></table></div>` : '') +
      (proy.length ? `<h4 class="sub-tabla">Servicios por proyecto (pago único)</h4><div class="tabla-wrap"><table class="tabla">${cab}<tbody>${filas(proy)}</tbody></table></div>` : '');
  }
  function abrirCotizacion(folio) {
    const c = (A.cots || []).find((x) => x.folio === folio); if (!c) return;
    const wa = N.waUrl(c.telefono, `Hola ${c.cliente}, te escribimos de NOVA Social Media sobre tu cotización ${c.folio}.`);
    const m = N.modal(`<div class="cot-det">
      <div class="cot-det-cab"><div><span class="mono">${N.fecha(c.fecha, true)} · ${esc(c.origen)}</span><h3>${esc(c.folio)}</h3></div>${pillEstado(c.estado)}</div>
      <div class="cot-det-grid">
        <div><span class="et">Cliente</span><b>${esc(c.cliente)}</b></div><div><span class="et">Negocio</span><b>${esc(c.negocio || '—')}</b></div>
        <div><span class="et">Teléfono</span><b><a href="tel:${esc(c.telefono)}">${esc(c.telefono)}</a></b></div><div><span class="et">Correo</span><b>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '—'}</b></div>
        <div><span class="et">Modalidad</span><b>${esc(c.modalidad)}</b></div><div><span class="et">Actualizada</span><b>${N.fecha(c.actualizado, true)}</b></div>
      </div>
      ${tablaItems(c)}
      ${c.esquema === 2 && (c.omitidos || []).length ? `<p class="ayuda">Sin costo adicional: ${esc(c.omitidos.map((o) => o.nombre + ' (' + o.motivo + ')').join('; '))}.</p>` : ''}
      ${c.compromisoMeses ? `<p class="aviso-adm">Permanencia mínima aceptada por el cliente: <b>${c.compromisoMeses} meses</b> · ${$d(c.mensual)} × ${c.compromisoMeses} = <b>${$d(c.compromisoTotal)}</b></p>` : ''}
      ${c.tieneCampana ? `<p class="ayuda">Inversión publicitaria del cliente (no incluida en el total): <b>${c.inversionPublicitaria ? $d(c.inversionPublicitaria) + ' / mes' : 'por definir'}</b></p>` : ''}
      <div class="cot-det-tot">${c.esquema === 2 ? `<div><span>Total mensual</span><b>${$d(c.mensual)}</b></div><div><span>Servicios por proyecto</span><b>${$d(c.proyecto)}</b></div>` : ''}<div><span>${c.esquema === 2 ? 'Primer mes (antes de descuento)' : 'Subtotal'}</span><b>${$d(c.subtotal)}</b></div>
        <div><label for="dPct">Descuento %</label><input id="dPct" type="number" min="0" max="100" step="0.5" value="${c.descuentoPct || 0}"> <b id="dMonto">−${$d(c.descuento)}</b></div>
        <div class="grande"><span>${c.esquema === 2 ? 'Total del primer mes' : 'Total'}</span><b id="dTotal">${$d(c.total)} MXN</b></div></div>
      ${c.observaciones ? `<div class="obs"><span class="et">Observaciones del cliente</span><p>${esc(c.observaciones).replace(/\n/g, '<br>')}</p></div>` : ''}
      <div class="form-grid" style="margin-top:18px"><div class="campo"><label for="dEstado">Estado</label><select id="dEstado">${ESTADOS.map((e) => `<option ${e === c.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
        <div class="campo ancho"><label for="dNotas">Notas internas <small>(solo las ves tú)</small></label><textarea id="dNotas" maxlength="3000">${esc(c.notas)}</textarea></div></div>
      <details class="historial"><summary>Historial (${c.historial.length})</summary><ul>${c.historial.slice().reverse().map((h) => `<li><span class="mono">${N.fecha(h.fecha, true)}</span> ${esc(h.texto)}</li>`).join('')}</ul></details>
      <div class="acciones cot-det-acc"><button class="btn btn-lima" type="button" data-g>Guardar cambios</button><button class="btn" type="button" data-p>Descargar PDF ⤓</button>
        <a class="btn btn-linea" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp al cliente ↗</a>
        ${c.pdfId ? `<a class="btn btn-linea" href="https://drive.google.com/file/d/${esc(c.pdfId)}/view" target="_blank" rel="noopener">PDF en Drive ↗</a>` : ''}
        <button class="btn btn-peligro" type="button" data-x>Eliminar</button></div></div>`, { clase: 'modal-ancho', titulo: 'Cotización ' + c.folio });
    const pct = $('#dPct', m.el);
    pct.oninput = () => { const p = Math.max(0, Math.min(100, Number(pct.value) || 0)), d = Math.round(c.subtotal * p) / 100; $('#dMonto', m.el).textContent = '−' + $d(d); $('#dTotal', m.el).textContent = $d(c.subtotal - d) + ' MXN'; };
    $('[data-g]', m.el).onclick = async (e) => {
      const b = e.currentTarget; b.classList.add('cargando');
      try { const r = await api('actualizarCotizacion', { folio: c.folio, estado: $('#dEstado', m.el).value, notas: $('#dNotas', m.el).value, descuentoPct: Number(pct.value) || 0 }); reemplazarCot(r.cotizacion); N.toast('Cotización ' + c.folio + ' actualizada.'); m.cerrar(); pintar(); }
      catch (err) { N.toast(err.message, 'error'); }
      b.classList.remove('cargando');
    };
    $('[data-p]', m.el).onclick = (e) => descargarPdf(A.cots.find((x) => x.folio === c.folio), e.currentTarget);
    $('[data-x]', m.el).onclick = () => borrarCot(c.folio, () => m.cerrar());
  }

  // ============================================================== 3. servicios y precios
  VISTAS.servicios = {
    html() {
      const cats = A.cat.categorias;
      if (!A.sub || !cats.some((c) => c.id === A.sub)) A.sub = cats[0] ? cats[0].id : '';
      const c = cats.find((x) => x.id === A.sub);
      const servs = A.cat.servicios.filter((s) => s.categoria === A.sub);
      return titulo('Servicios y precios', 'Los cambios se guardan al momento y el cotizador de la página usa los precios nuevos de inmediato. Arrastra para cambiar el orden.', `<button class="btn btn-lima" data-nuevo-serv ${c ? '' : 'disabled'}>+ Nuevo servicio</button>`) +
        `<div class="cat-layout">
          <div class="tarjeta"><div class="tarjeta-cab"><h3>Categorías</h3><button class="btn btn-linea btn-chico" data-nueva-cat>+ Categoría</button></div>
            <ul class="lista-orden" id="ordCats">${cats.map((x) => `<li data-id="${esc(x.id)}" class="${x.id === A.sub ? 'activo' : ''} ${x.activa === false ? 'apagado' : ''}" tabindex="0"><span class="asa" aria-hidden="true">⋮⋮</span>
              <button class="lista-btn" type="button" data-vercat="${esc(x.id)}"><span class="ico-cat">${esc(x.icono || '✳')}</span>${esc(x.nombre)}<small>${A.cat.servicios.filter((s) => s.categoria === x.id).length}</small></button></li>`).join('')}</ul></div>
          <div>${c ? `<div class="tarjeta cat-info"><div><span class="mono">Categoría</span><h3>${esc(c.icono || '')} ${esc(c.nombre)}</h3><p>${esc(c.descripcion)}</p></div>
              <div class="adm-acc">${interruptor(`data-cat-activa="${esc(c.id)}"`, c.activa !== false, c.activa !== false ? 'Visible' : 'Oculta')}<button class="btn btn-linea btn-chico" data-editar-cat="${esc(c.id)}">Editar</button><button class="btn btn-linea btn-chico peligro-t" data-borrar-cat="${esc(c.id)}">Eliminar</button></div></div>
            <div class="tarjeta sin-pad"><ul class="servs-adm" id="ordServs">${servs.map((s) => `<li data-id="${esc(s.id)}" class="${s.activo === false ? 'apagado' : ''}" tabindex="0">
                <span class="asa" aria-hidden="true">⋮⋮</span>
                <div class="sa-txt"><b>${esc(s.nombre)}</b><small>${s.cobro === 'mensual' ? '<em class="cobro-m">Mensual</em> ' : '<em class="cobro-u">Pago único</em> '}${esc(s.descripcion)}</small></div>
                <label class="sa-precio"><span class="sr">Precio de ${esc(s.nombre)}</span>${s.desde ? '<em>desde</em>' : ''}<span>$</span><input type="number" min="0" step="1" inputmode="decimal" value="${s.precio}" data-precio="${esc(s.id)}"><small>/ ${esc(s.unidad)}</small></label>
                ${interruptor(`data-serv-activo="${esc(s.id)}"`, s.activo !== false)}
                <div class="sa-acc"><button class="ico-btn" type="button" data-editar-serv="${esc(s.id)}" aria-label="Editar ${esc(s.nombre)}" title="Editar">✎</button><button class="ico-btn" type="button" data-dup-serv="${esc(s.id)}" aria-label="Duplicar" title="Duplicar">⧉</button><button class="ico-btn peligro" type="button" data-borrar-serv="${esc(s.id)}" aria-label="Eliminar ${esc(s.nombre)}" title="Eliminar">🗑</button></div></li>`).join('') || '<li class="vacio-adm">Esta categoría no tiene servicios todavía.</li>'}</ul></div>` : '<div class="vacio-adm">Crea tu primera categoría.</div>'}</div>
        </div>`;
    },
    listo() {
      N.ordenable($('#ordCats'), { item: 'li', alSoltar: (ids) => { A.cat.categorias.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); guardarCatalogo('Orden de categorías guardado'); } });
      const os = $('#ordServs');
      if (os) N.ordenable(os, { item: 'li[data-id]', alSoltar: (ids) => {
        const otros = A.cat.servicios.filter((s) => s.categoria !== A.sub), estos = A.cat.servicios.filter((s) => s.categoria === A.sub).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        A.cat.servicios = otros.concat(estos); guardarCatalogo('Orden de servicios guardado');
      } });
      $$('[data-vercat]').forEach((b) => b.onclick = () => { location.hash = 'servicios/' + b.dataset.vercat; });
      $$('[data-precio]').forEach((i) => i.onchange = () => { const s = A.cat.servicios.find((x) => x.id === i.dataset.precio); s.precio = Math.max(0, Number(i.value) || 0); guardarCatalogo('Precio de ' + s.nombre + ': ' + $d(s.precio)); });
      $$('[data-serv-activo]').forEach((i) => i.onchange = () => { const s = A.cat.servicios.find((x) => x.id === i.dataset.servActivo); s.activo = i.checked; i.closest('li').classList.toggle('apagado', !i.checked); guardarCatalogo(s.nombre + (i.checked ? ' activado' : ' desactivado')); });
      $$('[data-cat-activa]').forEach((i) => i.onchange = () => { const c = A.cat.categorias.find((x) => x.id === i.dataset.catActiva); c.activa = i.checked; guardarCatalogo(c.nombre + (i.checked ? ' visible' : ' oculta')).then(pintar); });
      $$('[data-editar-serv]').forEach((b) => b.onclick = () => editarServicio(A.cat.servicios.find((s) => s.id === b.dataset.editarServ)));
      $$('[data-dup-serv]').forEach((b) => b.onclick = () => { const s = A.cat.servicios.find((x) => x.id === b.dataset.dupServ); const i = A.cat.servicios.indexOf(s); A.cat.servicios.splice(i + 1, 0, Object.assign({}, s, { id: '', nombre: s.nombre + ' (copia)' })); guardarCatalogo('Servicio duplicado').then(pintar); });
      $$('[data-borrar-serv]').forEach((b) => b.onclick = async () => {
        const s = A.cat.servicios.find((x) => x.id === b.dataset.borrarServ);
        const usado = A.cat.paquetes.filter((p) => (p.incluye || []).some((i) => i.servicio === s.id)).map((p) => p.nombre);
        if (!await N.confirmar('¿Eliminar «' + s.nombre + '»?', 'Dejará de aparecer en la página y en el cotizador.' + (usado.length ? '<br><br>Está incluido en: <b>' + esc(usado.join(', ')) + '</b> (el texto del paquete se conserva).' : '') + '<br><br>Si solo quieres ocultarlo temporalmente, usa el interruptor.', 'Eliminar', true)) return;
        A.cat.servicios = A.cat.servicios.filter((x) => x !== s); guardarCatalogo('Servicio eliminado').then(pintar);
      });
      const nv = $('[data-nuevo-serv]'); if (nv) nv.onclick = () => editarServicio(null);
      $('[data-nueva-cat]').onclick = () => editarCategoria(null);
      $$('[data-editar-cat]').forEach((b) => b.onclick = () => editarCategoria(A.cat.categorias.find((c) => c.id === b.dataset.editarCat)));
      $$('[data-borrar-cat]').forEach((b) => b.onclick = async () => {
        const c = A.cat.categorias.find((x) => x.id === b.dataset.borrarCat), n = A.cat.servicios.filter((s) => s.categoria === c.id).length;
        if (n) return N.toast('Primero mueve o elimina los ' + n + ' servicios de «' + c.nombre + '».', 'error');
        if (!await N.confirmar('¿Eliminar la categoría «' + c.nombre + '»?', 'Está vacía. Esta acción no se puede deshacer.', 'Eliminar', true)) return;
        A.cat.categorias = A.cat.categorias.filter((x) => x !== c); A.sub = ''; guardarCatalogo('Categoría eliminada').then(pintar);
      });
    }
  };
  function campoImagen(id, ref, etiqueta, ratio) {
    return `<div class="campo campo-img" data-img-campo="${id}" data-ratio="${esc(ratio || '')}"><label>${etiqueta}</label><div class="ci-fila"><div class="ci-prev encuadre" style="aspect-ratio:${ratio || '16/9'}">${ref && N.srcRef(ref) ? `<img src="${esc(N.srcRef(ref, 600))}" alt="" referrerpolicy="no-referrer" style="${N.estiloEncuadre(ref)}">` : '<span class="sin-poster">Sin imagen</span>'}</div>
      <div class="ci-acc"><button class="btn btn-linea btn-chico" type="button" data-img-elegir>Elegir o subir</button>${ref && N.srcRef(ref) ? '<button class="btn btn-linea btn-chico" type="button" data-img-encuadre>Encuadre</button><button class="btn btn-linea btn-chico peligro-t" type="button" data-img-quitar>Quitar</button>' : ''}</div></div></div>`;
  }
  /** Activa los campos de imagen dentro de `raiz`. refs: objeto donde se guarda {id: ref}. */
  function activarCamposImagen(raiz, refs, alCambiar) {
    $$('[data-img-campo]', raiz).forEach((cmp) => {
      const id = cmp.dataset.imgCampo, ratio = cmp.dataset.ratio;
      const repintar = () => { const nuevo = document.createElement('div'); nuevo.innerHTML = campoImagen(id, refs[id], cmp.querySelector('label').innerHTML, ratio); cmp.replaceWith(nuevo.firstElementChild); activarCamposImagen(raiz, refs, alCambiar); if (alCambiar) alCambiar(id); };
      const el = $('[data-img-elegir]', cmp); if (el && !el.onclick) el.onclick = async () => {
        const m = await elegirMedio({ tipo: 'imagen', titulo: 'Elegir imagen', destino: 'recursos' }); if (!m) return;
        const e = await N.editarEncuadre(N.urlArchivo(m.fileId, 1600), { x: 50, y: 50, zoom: 1, ratio: 'original' }, { ratioFijo: ratio, sinVistas: true, titulo: 'Encuadre para esta sección' });
        refs[id] = Object.assign({ fileId: m.fileId }, e ? { x: e.x, y: e.y, zoom: e.zoom } : { x: 50, y: 50, zoom: 1 }); repintar();
      };
      const en = $('[data-img-encuadre]', cmp); if (en) en.onclick = async () => {
        const r = refs[id]; const e = await N.editarEncuadre(N.srcRef(r, 1600), r, { ratioFijo: ratio, sinVistas: true, titulo: 'Encuadre para esta sección' }); if (!e) return;
        refs[id] = Object.assign({}, r, { x: e.x, y: e.y, zoom: e.zoom }); repintar();
      };
      const q = $('[data-img-quitar]', cmp); if (q) q.onclick = () => { refs[id] = null; repintar(); };
    });
  }
  function editarCategoria(c) {
    const nueva = !c; c = c || { id: '', nombre: '', descripcion: '', icono: '✳', activa: true, imagen: null };
    const refs = { imagen: c.imagen };
    const m = N.modal(`<h3>${nueva ? 'Nueva categoría' : 'Editar categoría'}</h3><form class="form-grid" style="margin-top:18px">
      <div class="campo"><label for="cN">Nombre</label><input id="cN" required maxlength="80" value="${esc(c.nombre)}"></div>
      <div class="campo"><label for="cI">Ícono <small>(un símbolo)</small></label><input id="cI" maxlength="4" value="${esc(c.icono || '')}"></div>
      <div class="campo ancho"><label for="cD">Descripción</label><textarea id="cD" maxlength="600">${esc(c.descripcion)}</textarea></div>
      <div class="ancho">${campoImagen('imagen', refs.imagen, 'Imagen de la tarjeta <small>(opcional)</small>', '3/4')}</div>
      <div class="acciones ancho" style="display:flex;gap:10px"><button class="btn btn-lima" type="submit">Guardar</button></div></form>`, { clase: 'modal-ancho' });
    activarCamposImagen(m.el, refs);
    $('form', m.el).onsubmit = (e) => {
      e.preventDefault();
      Object.assign(c, { nombre: $('#cN', m.el).value.trim(), icono: $('#cI', m.el).value.trim(), descripcion: $('#cD', m.el).value.trim(), imagen: refs.imagen });
      if (!c.nombre) return N.toast('Escribe un nombre.', 'error');
      if (nueva) { c.id = N.slug(c.nombre); A.cat.categorias.push(c); A.sub = c.id; }
      m.cerrar(); guardarCatalogo(nueva ? 'Categoría creada' : 'Categoría actualizada').then(() => { if (nueva) location.hash = 'servicios/' + (A.cat.categorias[A.cat.categorias.length - 1].id); pintar(); });
    };
  }
  function editarServicio(s) {
    const nuevo = !s; s = s || { id: '', categoria: A.sub, nombre: '', descripcion: '', precio: 0, unidad: 'pieza', cobro: 'unico', grupo: '', requiere: '', detalles: [], desde: false, activo: true, imagen: null };
    const refs = { imagen: s.imagen };
    const m = N.modal(`<h3>${nuevo ? 'Nuevo servicio' : 'Editar servicio'}</h3><form class="form-grid" style="margin-top:18px">
      <div class="campo ancho"><label for="sN">Nombre</label><input id="sN" required maxlength="120" value="${esc(s.nombre)}"></div>
      <div class="campo ancho"><label for="sD">Descripción</label><textarea id="sD" maxlength="600">${esc(s.descripcion)}</textarea></div>
      <div class="campo"><label for="sP">Precio (MXN)</label><input id="sP" type="number" min="0" step="1" value="${s.precio}"></div>
      <div class="campo"><label for="sU">Unidad <small>(diseño, video, hora, sesión…)</small></label><input id="sU" maxlength="30" value="${esc(s.unidad)}"></div>
      <div class="campo"><label for="sC">Categoría</label><select id="sC">${A.cat.categorias.map((c) => `<option value="${esc(c.id)}" ${c.id === s.categoria ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
      <div class="campo"><span class="label-falso">Opciones</span>${interruptor('id="sDe"', s.desde, 'Precio «desde»')}${interruptor('id="sA"', s.activo !== false, 'Activo en la página')}</div>
      <div class="campo"><label for="sCo">Tipo de cobro</label><select id="sCo"><option value="unico" ${s.cobro !== 'mensual' ? 'selected' : ''}>Pago único (por proyecto)</option><option value="mensual" ${s.cobro === 'mensual' ? 'selected' : ''}>Mensual (se suma al pago mensual)</option></select></div>
      <div class="campo"><label for="sG">Grupo excluyente <small>(opcional: solo se elige uno del mismo grupo)</small></label><input id="sG" maxlength="30" value="${esc(s.grupo || '')}" placeholder="ej. gestion"></div>
      <div class="campo ancho"><span class="label-falso">Regla</span>${interruptor('id="sRq"', s.requiere === 'base', 'Solo se cobra junto con un paquete o la gestión de contenido (ej. red social adicional)')}</div>
      <div class="campo ancho"><label for="sDt">Detalles que verá el cliente <small>(uno por línea)</small></label><textarea id="sDt" maxlength="2000" rows="4">${esc((s.detalles || []).join('\n'))}</textarea></div>
      <div class="ancho">${campoImagen('imagen', refs.imagen, 'Fotografía del servicio <small>(opcional)</small>', '21/9')}</div>
      <div class="acciones ancho" style="display:flex;gap:10px"><button class="btn btn-lima" type="submit">Guardar servicio</button></div></form>`, { clase: 'modal-ancho' });
    activarCamposImagen(m.el, refs);
    $('form', m.el).onsubmit = (e) => {
      e.preventDefault();
      Object.assign(s, { nombre: $('#sN', m.el).value.trim(), descripcion: $('#sD', m.el).value.trim(), precio: Math.max(0, Number($('#sP', m.el).value) || 0), unidad: $('#sU', m.el).value.trim() || 'pieza', categoria: $('#sC', m.el).value, desde: $('#sDe', m.el).checked, activo: $('#sA', m.el).checked, imagen: refs.imagen,
        cobro: $('#sCo', m.el).value, grupo: N.slug($('#sG', m.el).value.trim()), requiere: $('#sRq', m.el).checked ? 'base' : '', detalles: $('#sDt', m.el).value.split('\n').map((x) => x.trim()).filter(Boolean) });
      if (!s.nombre) return N.toast('Escribe un nombre.', 'error');
      if (nuevo) A.cat.servicios.push(s);
      m.cerrar(); guardarCatalogo(nuevo ? 'Servicio creado' : 'Servicio actualizado').then(pintar);
    };
  }

  // ============================================================== 4. paquetes
  VISTAS.paquetes = {
    html() {
      return titulo('Paquetes mensuales', 'Crea, edita, duplica, activa o desactiva paquetes. Arrastra las tarjetas para cambiar el orden en la página.', '<button class="btn btn-lima" data-nuevo-paq>+ Nuevo paquete</button>') +
        `<div class="paqs-adm" id="ordPaqs">${A.cat.paquetes.map((p) => `<article class="paq-adm ${p.activo === false ? 'apagado' : ''} ${p.destacado ? 'dest' : ''}" data-id="${esc(p.id)}" tabindex="0">
          <div class="pa-top"><span class="asa" aria-hidden="true">⋮⋮</span><span class="mono">${esc(p.tipo || 'Paquete')}</span>${p.destacado ? '<span class="pill est-nueva">★ Destacado</span>' : ''}</div>
          ${p.imagen ? `<div class="encuadre pa-img">${`<img src="${esc(N.srcRef(p.imagen, 600))}" alt="" referrerpolicy="no-referrer" style="${N.estiloEncuadre(p.imagen)}">`}</div>` : ''}
          <h3>${esc(p.nombre)}</h3><div class="pa-precio">${$d(p.precio)} <small>MXN / ${esc(p.periodicidad)}</small></div>
          <p class="pa-comp">${p.compromisoMeses ? 'Permanencia mínima: ' + p.compromisoMeses + ' meses (' + $d(p.precio * p.compromisoMeses) + ')' : 'Mes a mes'}${p.sesionHoras ? ' · sesión mensual de ' + p.sesionHoras + ' h' : ''}${(p.bloquea || []).length ? ' · incluye: ' + esc(p.bloquea.map((id) => (A.cat.servicios.find((x) => x.id === id) || {}).nombre || id).join(', ')) : ''}</p>
          <ul>${(p.incluye || []).map((i) => `<li>${esc(i.texto || i.cantidad + ' × ' + i.servicio)}</li>`).join('')}</ul>
          <div class="pa-pie">${interruptor(`data-paq-activo="${esc(p.id)}"`, p.activo !== false, p.activo !== false ? 'Activo' : 'Inactivo')}
            <div class="sa-acc"><button class="ico-btn" type="button" data-editar-paq="${esc(p.id)}" title="Editar" aria-label="Editar ${esc(p.nombre)}">✎</button><button class="ico-btn" type="button" data-dup-paq="${esc(p.id)}" title="Duplicar" aria-label="Duplicar">⧉</button><button class="ico-btn peligro" type="button" data-borrar-paq="${esc(p.id)}" title="Eliminar" aria-label="Eliminar ${esc(p.nombre)}">🗑</button></div></div></article>`).join('') || '<div class="vacio-adm">No hay paquetes.</div>'}</div>`;
    },
    listo() {
      N.ordenable($('#ordPaqs'), { item: '.paq-adm', alSoltar: (ids) => { A.cat.paquetes.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); guardarCatalogo('Orden de paquetes guardado'); } });
      $('[data-nuevo-paq]').onclick = () => editarPaquete(null);
      $$('[data-editar-paq]').forEach((b) => b.onclick = () => editarPaquete(A.cat.paquetes.find((p) => p.id === b.dataset.editarPaq)));
      $$('[data-dup-paq]').forEach((b) => b.onclick = () => { const p = A.cat.paquetes.find((x) => x.id === b.dataset.dupPaq); A.cat.paquetes.splice(A.cat.paquetes.indexOf(p) + 1, 0, JSON.parse(JSON.stringify(Object.assign({}, p, { id: '', nombre: p.nombre + ' (copia)', activo: false })))); guardarCatalogo('Paquete duplicado (inactivo)').then(pintar); });
      $$('[data-paq-activo]').forEach((i) => i.onchange = () => { const p = A.cat.paquetes.find((x) => x.id === i.dataset.paqActivo); p.activo = i.checked; guardarCatalogo(p.nombre + (i.checked ? ' activado' : ' desactivado')).then(pintar); });
      $$('[data-borrar-paq]').forEach((b) => b.onclick = async () => {
        const p = A.cat.paquetes.find((x) => x.id === b.dataset.borrarPaq);
        if (!await N.confirmar('¿Eliminar «' + p.nombre + '»?', 'Dejará de mostrarse en la página. Las cotizaciones ya guardadas lo conservan. Para ocultarlo sin borrarlo usa el interruptor.', 'Eliminar', true)) return;
        A.cat.paquetes = A.cat.paquetes.filter((x) => x !== p); guardarCatalogo('Paquete eliminado').then(pintar);
      });
    }
  };
  function editarPaquete(p) {
    const nuevo = !p;
    p = p ? JSON.parse(JSON.stringify(p)) : { id: '', nombre: '', tipo: 'Diseño', etiqueta: '', descripcion: '', precio: 0, periodicidad: 'mensual', compromisoMeses: 0, sesionHoras: 0, redAdicional: true, incluye: [], noIncluye: [], condiciones: '', beneficios: [], bloquea: [], pilares: [], imagen: null, destacado: false, activo: true };
    p.noIncluye = p.noIncluye || []; p.bloquea = p.bloquea || []; p.pilares = p.pilares || []; p.beneficios = p.beneficios || [];
    const refs = { imagen: p.imagen };
    const opServ = (sel) => '<option value="">— Texto libre —</option>' + A.cat.categorias.map((c) => `<optgroup label="${esc(c.nombre)}">${A.cat.servicios.filter((s) => s.categoria === c.id).map((s) => `<option value="${esc(s.id)}" ${s.id === sel ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</optgroup>`).join('');
    const filaInc = (i) => `<li class="inc-fila" data-id="x"><span class="asa">⋮⋮</span><select data-is aria-label="Servicio">${opServ(i.servicio)}</select><input data-ic type="number" min="0" value="${i.cantidad || 0}" aria-label="Cantidad"><input data-it maxlength="160" value="${esc(i.texto)}" placeholder="Texto que verá el cliente" aria-label="Texto"><button type="button" class="ico-btn peligro" data-q aria-label="Quitar">×</button></li>`;
    const filaBen = (b) => `<li class="inc-fila ben" data-id="x"><span class="asa">⋮⋮</span><input data-b maxlength="160" value="${esc(b)}" aria-label="Beneficio"><button type="button" class="ico-btn peligro" data-q aria-label="Quitar">×</button></li>`;
    const m = N.modal(`<h3>${nuevo ? 'Nuevo paquete' : 'Editar ' + esc(p.nombre)}</h3><form class="form-grid" style="margin-top:18px">
      <div class="campo"><label for="pN">Nombre</label><input id="pN" required maxlength="80" value="${esc(p.nombre)}"></div>
      <div class="campo"><label for="pP">Precio (MXN)</label><input id="pP" type="number" min="0" step="1" value="${p.precio}"></div>
      <div class="campo"><label for="pT">Tipo <small>(agrupa los paquetes en la página)</small></label><input id="pT" maxlength="40" value="${esc(p.tipo)}" list="tiposPaq"><datalist id="tiposPaq">${[...new Set(A.cat.paquetes.map((x) => x.tipo))].map((t) => `<option value="${esc(t)}">`).join('')}</datalist></div>
      <div class="campo"><label for="pR">Periodicidad</label><select id="pR">${['mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'único'].map((r) => `<option ${p.periodicidad === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
      <div class="campo"><label for="pE">Etiqueta <small>(ej. «Más elegido»)</small></label><input id="pE" maxlength="40" value="${esc(p.etiqueta)}"></div>
      <div class="campo"><span class="label-falso">Opciones</span>${interruptor('id="pDest"', p.destacado, '★ Paquete destacado')}${interruptor('id="pAct"', p.activo !== false, 'Activo en la página')}</div>
      <div class="campo ancho"><label for="pD">Descripción</label><textarea id="pD" maxlength="600">${esc(p.descripcion)}</textarea></div>
      <div class="campo"><label for="pCM">Permanencia mínima (meses) <small>(0 = mes a mes)</small></label><input id="pCM" type="number" min="0" max="36" step="1" value="${p.compromisoMeses || 0}"></div>
      <div class="campo"><label for="pSH">Horas de la sesión mensual incluida <small>(0 = sin sesión)</small></label><input id="pSH" type="number" min="0" max="12" step="0.5" value="${p.sesionHoras || 0}"></div>
      <div class="campo ancho"><span class="label-falso">Red social adicional</span>${interruptor('id="pRA"', p.redAdicional !== false, 'Permite sumar redes sociales adicionales (precio en Servicios › Red social adicional)')}</div>
      <div class="campo ancho"><span class="label-falso">Servicios que este paquete ya incluye <small>(no se cobran otra vez en el cotizador)</small></span><div class="checks">${A.cat.servicios.map((sv) => `<label class="check"><input type="checkbox" data-bloq value="${esc(sv.id)}" ${p.bloquea.includes(sv.id) ? 'checked' : ''}> ${esc(sv.nombre)}</label>`).join('')}</div></div>
      <div class="campo ancho"><label for="pPi">Pilares <small>(separados por coma; se muestran en la tarjeta)</small></label><input id="pPi" maxlength="200" value="${esc(p.pilares.join(', '))}"></div>
      <div class="campo ancho"><span class="label-falso">Servicios incluidos y cantidades</span><ul class="inc-lista" id="incLista">${p.incluye.map(filaInc).join('')}</ul><button class="btn btn-linea btn-chico" type="button" data-add-inc>+ Agregar servicio incluido</button></div>
      <div class="campo ancho"><label for="pNo">No incluye <small>(uno por línea)</small></label><textarea id="pNo" maxlength="3000" rows="5">${esc(p.noIncluye.join('\n'))}</textarea></div>
      <div class="campo ancho"><label for="pCo">Condiciones <small>(usa {horas} para mostrar las horas de la sesión)</small></label><textarea id="pCo" maxlength="2000" rows="4">${esc(p.condiciones || '')}</textarea></div>
      <div class="campo ancho"><span class="label-falso">Beneficios</span><ul class="inc-lista" id="benLista">${p.beneficios.map(filaBen).join('')}</ul><button class="btn btn-linea btn-chico" type="button" data-add-ben>+ Agregar beneficio</button></div>
      <div class="ancho">${campoImagen('imagen', refs.imagen, 'Imagen de presentación <small>(opcional)</small>', '16/9')}</div>
      <div class="acciones ancho" style="display:flex;gap:10px"><button class="btn btn-lima" type="submit">Guardar paquete</button></div></form>`, { clase: 'modal-ancho' });
    activarCamposImagen(m.el, refs);
    const inc = $('#incLista', m.el), ben = $('#benLista', m.el);
    N.ordenable(inc, { item: 'li', alSoltar: () => {} }); N.ordenable(ben, { item: 'li', alSoltar: () => {} });
    m.el.addEventListener('click', (e) => { const q = e.target.closest('[data-q]'); if (q) q.closest('li').remove(); });
    m.el.addEventListener('change', (e) => {
      const s = e.target.closest('[data-is]'); if (!s) return;
      const li = s.closest('li'), t = $('[data-it]', li), c = $('[data-ic]', li), sv = A.cat.servicios.find((x) => x.id === s.value);
      if (sv && !t.value) { if (!Number(c.value)) c.value = 1; t.value = c.value + ' × ' + sv.nombre; }
    });
    $('[data-add-inc]', m.el).onclick = () => { inc.insertAdjacentHTML('beforeend', filaInc({ servicio: '', cantidad: 1, texto: '' })); };
    $('[data-add-ben]', m.el).onclick = () => { ben.insertAdjacentHTML('beforeend', filaBen('')); $('li:last-child input', ben).focus(); };
    $('form', m.el).onsubmit = (e) => {
      e.preventDefault();
      Object.assign(p, { nombre: $('#pN', m.el).value.trim(), precio: Math.max(0, Number($('#pP', m.el).value) || 0), tipo: $('#pT', m.el).value.trim(), periodicidad: $('#pR', m.el).value,
        etiqueta: $('#pE', m.el).value.trim(), destacado: $('#pDest', m.el).checked, activo: $('#pAct', m.el).checked, descripcion: $('#pD', m.el).value.trim(), imagen: refs.imagen,
        incluye: $$('li', inc).map((li) => ({ servicio: $('[data-is]', li).value, cantidad: Number($('[data-ic]', li).value) || 0, texto: $('[data-it]', li).value.trim() })).filter((i) => i.texto || i.servicio),
        beneficios: $$('[data-b]', ben).map((i) => i.value.trim()).filter(Boolean),
        compromisoMeses: Math.max(0, Math.min(36, Math.floor(Number($('#pCM', m.el).value) || 0))), sesionHoras: Math.max(0, Number($('#pSH', m.el).value) || 0), redAdicional: $('#pRA', m.el).checked,
        bloquea: $$('[data-bloq]:checked', m.el).map((i) => i.value), pilares: $('#pPi', m.el).value.split(',').map((x) => x.trim()).filter(Boolean),
        noIncluye: $('#pNo', m.el).value.split('\n').map((x) => x.trim()).filter(Boolean), condiciones: $('#pCo', m.el).value.trim() });
      if (!p.nombre) return N.toast('Escribe un nombre.', 'error');
      if (nuevo) A.cat.paquetes.push(p); else { const i = A.cat.paquetes.findIndex((x) => x.id === p.id); A.cat.paquetes[i] = p; }
      m.cerrar(); guardarCatalogo(nuevo ? 'Paquete creado' : 'Paquete actualizado').then(pintar);
    };
  }

  // ============================================================== 5. portafolio (categorías y orden de galerías)
  VISTAS.portafolio = {
    html() {
      const P = A.port;
      return titulo('Portafolio', 'Categorías del portafolio y orden de las galerías en la página. Arrastra para reordenar.', `<a class="btn btn-linea" href="./#/portafolio" target="_blank" rel="noopener">Ver en la página ↗</a><a class="btn btn-linea" href="${esc(A.enlaces.portafolio)}" target="_blank" rel="noopener">Carpeta en Drive ↗</a>`) +
        `<div class="adm-grid2">
          <div class="tarjeta"><div class="tarjeta-cab"><h3>Categorías</h3><button class="btn btn-linea btn-chico" data-nueva-pcat>+ Categoría</button></div>
            <p class="ayuda">Cada categoría tiene su carpeta en Drive (NOVA SOCIAL MEDIA / PORTAFOLIO). Las fotos y videos se guardan en la carpeta de su categoría.</p>
            <ul class="lista-orden" id="ordPcats">${P.categorias.map((c) => {
              const n = P.medios.filter((m) => m.categoria === c.id).length, g = P.galerias.filter((x) => x.categoria === c.id).length;
              return `<li data-id="${esc(c.id)}" class="${c.activa === false ? 'apagado' : ''}" tabindex="0"><span class="asa">⋮⋮</span><input class="in-linea" data-pcat-nom="${esc(c.id)}" value="${esc(c.nombre)}" maxlength="60" aria-label="Nombre de la categoría"><small>${n} archivos · ${g} galerías</small>
                ${interruptor(`data-pcat-act="${esc(c.id)}"`, c.activa !== false)}<button class="ico-btn peligro" type="button" data-pcat-borrar="${esc(c.id)}" aria-label="Eliminar ${esc(c.nombre)}">🗑</button></li>`; }).join('')}</ul></div>
          <div class="tarjeta"><div class="tarjeta-cab"><h3>Orden de las galerías</h3><a class="btn btn-linea btn-chico" href="#galerias">Administrar galerías</a></div>
            ${P.galerias.length ? `<ul class="lista-orden gal-orden" id="ordGals">${P.galerias.map((g) => `<li data-id="${esc(g.id)}" tabindex="0"><span class="asa">⋮⋮</span><span class="go-thumb encuadre">${thumbMedio(medio(g.portada), 200)}</span><span class="go-txt"><b>${esc(g.nombre)}</b><small>${esc(nomCatPort(g.categoria))} · ${g.items.length} piezas</small></span>${g.publicada ? '<span class="pill est-aceptada">Publicada</span>' : '<span class="pill">Privada</span>'}</li>`).join('')}</ul>` : '<div class="vacio-adm">Aún no hay galerías. <a class="enlace" href="#galerias">Crear la primera →</a></div>'}</div>
        </div>`;
    },
    listo() {
      const P = A.port;
      const guardarCats = (msg) => accionPort('guardarCategoriasPortafolio', { categorias: P.categorias }, msg).then(pintar).catch(() => {});
      N.ordenable($('#ordPcats'), { item: 'li', alSoltar: (ids) => { P.categorias.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); guardarCats('Orden de categorías guardado'); } });
      const og = $('#ordGals'); if (og) N.ordenable(og, { item: 'li', alSoltar: (ids) => accionPort('ordenarGalerias', { orden: ids }, 'Orden de galerías guardado').catch(() => {}) });
      $$('[data-pcat-nom]').forEach((i) => i.onchange = () => { const c = P.categorias.find((x) => x.id === i.dataset.pcatNom); c.nombre = i.value.trim() || c.nombre; guardarCats('Categoría renombrada'); });
      $$('[data-pcat-act]').forEach((i) => i.onchange = () => { const c = P.categorias.find((x) => x.id === i.dataset.pcatAct); c.activa = i.checked; guardarCats(c.nombre + (i.checked ? ' visible' : ' oculta')); });
      $$('[data-pcat-borrar]').forEach((b) => b.onclick = async () => {
        const c = P.categorias.find((x) => x.id === b.dataset.pcatBorrar), destino = P.categorias.find((x) => x !== c);
        if (!destino) return N.toast('Debe existir al menos una categoría.', 'error');
        if (!await N.confirmar('¿Eliminar «' + c.nombre + '»?', 'Sus archivos y galerías pasarán a «' + esc(destino.nombre) + '». Ningún archivo se borra de Drive.', 'Eliminar', true)) return;
        P.categorias = P.categorias.filter((x) => x !== c); guardarCats('Categoría eliminada');
      });
      $('[data-nueva-pcat]').onclick = async () => {
        const m = N.modal(`<h3>Nueva categoría del portafolio</h3><form style="margin-top:16px"><div class="campo"><label for="npc">Nombre</label><input id="npc" required maxlength="60" placeholder="Ej. Eventos"></div><div class="acciones" style="display:flex"><button class="btn btn-lima" type="submit">Crear</button></div></form>`, { clase: 'modal-chico' });
        $('form', m.el).onsubmit = (e) => { e.preventDefault(); const n = $('#npc', m.el).value.trim(); if (!n) return; P.categorias.push({ id: N.slug(n), nombre: n, activa: true }); m.cerrar(); guardarCats('Categoría creada (con su carpeta en Drive)'); };
      };
    }
  };

  // ============================================================== 6 y 7. fotografías y videos (biblioteca + subida)
  const vistaBiblioteca = (tipo) => ({
    html() {
      const P = A.port, f = A['f_' + tipo] = A['f_' + tipo] || { cat: '', vis: '' };
      const lista = P.medios.filter((m) => m.tipo === tipo && (!f.cat || m.categoria === f.cat) && (!f.vis || (f.vis === 'visible' ? m.visible !== false : m.visible === false)));
      const es = tipo === 'imagen';
      return titulo(es ? 'Fotografías' : 'Videos', es ? 'Sube fotografías arrastrándolas desde tu computadora. Ajusta su encuadre y arrástralas para ordenarlas.' : 'Los videos se suben a Drive por partes, con progreso y reintento automático, sin importar su tamaño (hasta 4 GB).', '') +
        zonaSubida(tipo) +
        `<div class="tarjeta"><div class="tarjeta-cab"><h3>Biblioteca · ${lista.length}</h3>
          <div class="filtros-mini"><select data-fcat aria-label="Filtrar categoría"><option value="">Todas las categorías</option>${P.categorias.map((c) => `<option value="${esc(c.id)}" ${f.cat === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
          <select data-fvis aria-label="Filtrar visibilidad"><option value="">Visibles y ocultas</option><option value="visible" ${f.vis === 'visible' ? 'selected' : ''}>Solo visibles</option><option value="oculta" ${f.vis === 'oculta' ? 'selected' : ''}>Solo ocultas</option></select></div></div>
          <p class="ayuda">El orden de esta biblioteca es el orden de «Trabajos» en el portafolio de la página. Arrastra para reordenar (en celular: mantén presionado y arrastra).</p>
          ${lista.length ? `<ul class="biblio" id="ordBiblio">${lista.map((m) => tarjetaMedio(m)).join('')}</ul>` : `<div class="vacio-adm">${P.medios.some((m) => m.tipo === tipo) ? 'Nada coincide con el filtro.' : 'Todavía no hay ' + (es ? 'fotografías' : 'videos') + '. Arrástralos al recuadro de arriba.'}</div>`}</div>`;
    },
    listo() {
      const f = A['f_' + tipo];
      $('[data-fcat]').onchange = (e) => { f.cat = e.target.value; pintar(); };
      $('[data-fvis]').onchange = (e) => { f.vis = e.target.value; pintar(); };
      activarSubida(tipo);
      const ob = $('#ordBiblio');
      if (ob) N.ordenable(ob, { item: 'li', alSoltar: (ids) => accionPort('ordenarMedios', { orden: ids }, 'Orden guardado').catch(() => {}) });
      activarTarjetasMedio(contenido);
    }
  });
  function tarjetaMedio(m, extra) {
    return `<li class="medio ${m.visible === false ? 'oculto' : ''}" data-id="${esc(m.id)}" tabindex="0">
      <div class="medio-img encuadre" style="aspect-ratio:${N.ratioCss(m.encuadre && m.encuadre.ratio) || '1/1'}">${thumbMedio(m, 500)}${m.tipo === 'video' ? '<span class="play chico">▶</span>' : ''}</div>
      <div class="medio-info"><b>${esc(m.titulo || m.nombre)}</b><small>${esc(nomCatPort(m.categoria))}${m.visible === false ? ' · <em>Oculta</em>' : ''}${m.enPortafolio === false ? ' · Solo galerías' : ''}</small></div>
      <div class="medio-acc">${extra || ''}<button class="ico-btn" type="button" data-editar-medio="${esc(m.id)}" title="Editar y encuadrar" aria-label="Editar ${esc(m.titulo || m.nombre)}">✎</button>
        <button class="ico-btn" type="button" data-vis-medio="${esc(m.id)}" title="${m.visible === false ? 'Mostrar en la página' : 'Ocultar de la página'}" aria-label="${m.visible === false ? 'Mostrar' : 'Ocultar'}">${m.visible === false ? '◌' : '◉'}</button>
        <button class="ico-btn peligro" type="button" data-borrar-medio="${esc(m.id)}" title="Eliminar" aria-label="Eliminar">🗑</button></div></li>`;
  }
  function activarTarjetasMedio(raiz, alCambiar) {
    const re = alCambiar || pintar;
    $$('[data-editar-medio]', raiz).forEach((b) => b.onclick = () => editarMedio(medio(b.dataset.editarMedio), re));
    $$('[data-vis-medio]', raiz).forEach((b) => b.onclick = () => { const m = medio(b.dataset.visMedio); accionPort('actualizarMedio', { id: m.id, cambios: { visible: m.visible === false } }, m.visible === false ? 'Visible en la página' : 'Oculto de la página').then(re).catch(() => {}); });
    $$('[data-borrar-medio]', raiz).forEach((b) => b.onclick = () => borrarMedio(medio(b.dataset.borrarMedio), re));
  }
  function borrarMedio(m, re) {
    const enGal = A.port.galerias.filter((g) => g.items.includes(m.id)).map((g) => g.nombre);
    const md = N.modal(`<h3>¿Qué quieres hacer con «${esc(m.titulo || m.nombre)}»?</h3>
      <div class="opciones-borrar">
        <button class="opcion" type="button" data-o="ocultar"><b>Ocultar de la página</b><span>Deja de mostrarse, pero sigue en la biblioteca y en tu Drive. Puedes volver a mostrarla cuando quieras.</span></button>
        <button class="opcion peligro" type="button" data-o="drive"><b>Eliminar definitivamente</b><span>Se quita del sistema${enGal.length ? ' y de las galerías: ' + esc(enGal.join(', ')) : ''}, y el archivo se envía a la papelera de Google Drive (recuperable 30 días desde Drive).</span></button>
      </div>`, { clase: 'modal-chico' });
    $$('[data-o]', md.el).forEach((b) => b.onclick = async () => {
      if (b.dataset.o === 'drive' && !await N.confirmar('Confirmar eliminación', 'El archivo <b>' + esc(m.nombre) + '</b> irá a la papelera de Drive y se quitará de la página y de todas las galerías.', 'Eliminar archivo', true)) return;
      md.cerrar();
      accionPort('eliminarMedio', { id: m.id, modo: b.dataset.o }, b.dataset.o === 'drive' ? 'Archivo eliminado y enviado a la papelera de Drive' : 'Oculto de la página').then(re).catch(() => {});
    });
  }
  function editarMedio(m, re) {
    const e = Object.assign({ x: 50, y: 50, zoom: 1, ratio: 'original' }, m.encuadre);
    const src = m.tipo === 'video' ? (m.posterId ? N.urlArchivo(m.posterId, 1600) : N.urlMiniaturaVideo(m.fileId, 1600)) : N.urlArchivo(m.fileId, 1600);
    const md = N.modal(`<h3>Editar ${m.tipo === 'video' ? 'video' : 'fotografía'}</h3>
      <div class="med-edit"><div class="med-prev encuadre" style="aspect-ratio:${N.ratioCss(e.ratio) || '4/3'}">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" style="${N.estiloEncuadre(e)}">` : '<span class="sin-poster">▶</span>'}</div>
      <form class="form-grid">
        <div class="campo ancho"><label for="mT">Título</label><input id="mT" maxlength="120" value="${esc(m.titulo)}"></div>
        <div class="campo ancho"><label for="mD">Descripción</label><textarea id="mD" maxlength="800">${esc(m.descripcion)}</textarea></div>
        <div class="campo"><label for="mC">Categoría</label><select id="mC">${A.port.categorias.map((c) => `<option value="${esc(c.id)}" ${c.id === m.categoria ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        <div class="campo"><span class="label-falso">Visibilidad</span>${interruptor('id="mV"', m.visible !== false, 'Visible en la página')}${interruptor('id="mP"', m.enPortafolio !== false, 'Mostrar en «Trabajos» del portafolio')}</div>
        ${src ? '<div class="ancho"><button class="btn btn-linea" type="button" data-enc>Encuadre, recorte y formato…</button></div>' : ''}
        ${m.tipo === 'video' ? `<div class="ancho portada-video"><span class="label-falso">Portada del video <small>(la imagen que se ve antes de reproducir)</small></span>
          <div class="pv-fila"><video data-pv crossorigin="anonymous" src="${esc(N.urlVideoDirecto(m.fileId))}" muted playsinline preload="auto"></video>
          <div class="pv-ctrl"><label for="pvT">Mueve la barra hasta el momento que quieras</label><input id="pvT" type="range" min="0" max="1000" value="400" data-pv-t>
            <div class="pv-btns"><button class="btn btn-chico" type="button" data-pv-usar>Usar este fotograma</button><button class="btn btn-linea btn-chico" type="button" data-pv-auto>Elegir automáticamente</button><button class="btn btn-linea btn-chico" type="button" data-pv-drive>Usar miniatura de Drive</button></div>
            <p class="ayuda" data-pv-estado>Cargando el video…</p></div></div></div>` : ''}
        <p class="ancho ayuda">Archivo en Drive: <a class="enlace" href="https://drive.google.com/file/d/${esc(m.fileId)}/view" target="_blank" rel="noopener">${esc(m.nombre)} ↗</a> · ${N.tamano(m.tamano || 0)}${m.ancho ? ' · ' + m.ancho + '×' + m.alto + ' px' : ''}</p>
        <div class="acciones ancho" style="display:flex;gap:10px"><button class="btn btn-lima" type="submit">Guardar cambios</button></div></form></div>`, { clase: 'modal-ancho' });
    let portada = null, srcActual = src; // portada: {poster: dataURL} o {portadaDrive: true}
    const vp = $('[data-pv]', md.el);
    if (vp) {
      const est = $('[data-pv-estado]', md.el), barra = $('[data-pv-t]', md.el);
      const mostrar = (url, texto) => {
        srcActual = url; est.textContent = texto;
        const pv = $('.med-prev', md.el); let im = $('img', pv);
        if (!url) return;
        if (!im) { pv.innerHTML = `<img alt="" referrerpolicy="no-referrer" style="${N.estiloEncuadre(e)}">`; im = $('img', pv); }
        im.src = url;
        if (!enc0) { enc0 = true; const f = $('.portada-video', md.el); if (f && !$('[data-enc]', md.el)) f.insertAdjacentHTML('beforebegin', '<div class="ancho"><button class="btn btn-linea" type="button" data-enc>Encuadre, recorte y formato…</button></div>'); activarEnc(); }
      };
      vp.onloadedmetadata = () => { est.textContent = 'Listo. Elige un momento del video.'; try { vp.currentTime = (vp.duration || 1) * 0.4; } catch (err) { /* nada */ } };
      vp.onerror = () => { est.textContent = 'No se pudo cargar el video aquí (puede ser muy pesado). Puedes usar la miniatura de Drive.'; $('[data-pv-usar]', md.el).disabled = true; $('[data-pv-auto]', md.el).disabled = true; };
      barra.oninput = () => { if (vp.duration) vp.currentTime = vp.duration * barra.value / 1000; };
      $('[data-pv-usar]', md.el).onclick = () => {
        try { const d = N.capturarFotograma(vp); portada = { poster: d }; mostrar(d, 'Nueva portada lista. Presiona «Guardar cambios».'); }
        catch (err) { est.textContent = 'No se pudo capturar el fotograma: ' + err.message; }
      };
      $('[data-pv-auto]', md.el).onclick = async (ev) => {
        const b = ev.currentTarget; b.classList.add('cargando');
        try { const d = await N.portadaAutomatica(vp); if (d) { portada = { poster: d }; mostrar(d, 'Portada elegida automáticamente (sin fotogramas negros). Presiona «Guardar cambios».'); } }
        catch (err) { est.textContent = 'No se pudo elegir: ' + err.message; }
        b.classList.remove('cargando');
      };
      $('[data-pv-drive]', md.el).onclick = () => { portada = { portadaDrive: true }; mostrar(N.urlMiniaturaVideo(m.fileId, 1600), 'Se usará la miniatura de Drive. Presiona «Guardar cambios».'); };
    }
    let enc0 = !!src;
    function activarEnc() {
    const enc = $('[data-enc]', md.el);
    if (enc) enc.onclick = async () => {
      const r = await N.editarEncuadre(srcActual, e, { titulo: 'Encuadre: ' + (m.titulo || m.nombre) }); if (!r) return;
      Object.assign(e, r); const pv = $('.med-prev', md.el); pv.style.aspectRatio = N.ratioCss(e.ratio) || '4/3'; $('img', pv).setAttribute('style', N.estiloEncuadre(e));
    };
    }
    activarEnc();
    $('form', md.el).onsubmit = (ev) => {
      ev.preventDefault(); md.cerrar();
      accionPort('actualizarMedio', { id: m.id, cambios: { titulo: $('#mT', md.el).value, descripcion: $('#mD', md.el).value, categoria: $('#mC', md.el).value, visible: $('#mV', md.el).checked, enPortafolio: $('#mP', md.el).checked, encuadre: e, ...(portada || {}) } }, portada ? 'Cambios y portada guardados' : 'Cambios guardados').then(re).catch(() => {});
    };
  }
  function zonaSubida(tipo, galeria) {
    const es = tipo === 'imagen', P = A.port;
    return `<div class="tarjeta subida" data-subida="${tipo}">
      <label class="zona" data-zona tabindex="0"><input type="file" multiple accept="${es ? 'image/*,.heic,.heif' : 'video/*,.mov,.mp4,.m4v,.webm'}${galeria ? ',image/*,video/*' : ''}" hidden data-archivos>
        <span class="zona-ico" aria-hidden="true">${es ? '◫' : '▶'}</span><b>Arrastra aquí ${galeria ? 'fotografías o videos' : es ? 'tus fotografías' : 'tus videos'}</b><span>o haz clic para seleccionarlos (puedes elegir varios a la vez)</span></label>
      <div class="sub-opc" ${galeria ? 'hidden' : ''}><div class="campo"><label>Categoría</label><select data-sub-cat>${P.categorias.map((c) => `<option value="${esc(c.id)}"${!es && c.id === 'videos' ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        ${interruptor('data-sub-vis', true, 'Publicar al subir')}</div>
      <ul class="cola" data-cola></ul>
      <div class="cola-acc" data-cola-acc hidden><button class="btn btn-lima" type="button" data-subir-todo>Subir y publicar</button><button class="btn btn-linea" type="button" data-vaciar>Quitar de la lista</button><span class="mono" data-cola-total></span></div></div>`;
  }
  /** Lógica de la zona de subida: vista previa, validación, cola con progreso y registro. */
  function activarSubida(tipo, opciones) {
    opciones = opciones || {};
    const raiz = $(`[data-subida="${tipo}"]`); if (!raiz) return;
    const cola = [], ul = $('[data-cola]', raiz), input = $('[data-archivos]', raiz), zona = $('[data-zona]', raiz);
    const agregar = (files) => {
      [...files].forEach((f) => {
        const t = N.tipoDe(f);
        const err = !t ? 'Formato no admitido' : (!opciones.mixto && t !== tipo) ? (tipo === 'imagen' ? 'Es un video: súbelo en «Videos»' : 'Es una fotografía: súbela en «Fotografías»') : (t === 'imagen' && f.size > 60 * 1048576) ? 'Supera 60 MB' : (t === 'video' && f.size > 4 * 1073741824) ? 'Supera 4 GB' : '';
        const it = { f, tipo: t, id: Math.random().toString(36).slice(2), estado: err ? 'error' : 'lista', error: err, progreso: 0, titulo: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), url: t ? URL.createObjectURL(f) : '' };
        cola.push(it);
      });
      pintarCola();
    };
    const pintarCola = () => {
      ul.innerHTML = cola.map((it) => `<li class="cola-it est-${it.estado}" data-it="${it.id}">
        <div class="cola-prev">${it.tipo === 'imagen' ? `<img src="${it.url}" alt="">` : it.tipo === 'video' ? `<video src="${it.url}" muted preload="metadata"></video>` : '<span>?</span>'}</div>
        <div class="cola-txt"><input value="${esc(it.titulo)}" data-tit="${it.id}" aria-label="Título" ${it.estado === 'lista' ? '' : 'disabled'} maxlength="120"><small>${esc(it.f.name)} · ${N.tamano(it.f.size)}</small>
          <div class="barra-prog"><span style="width:${Math.round(it.progreso * 100)}%"></span></div>
          <small class="cola-est">${{ lista: 'Lista para subir', subiendo: 'Subiendo… ' + Math.round(it.progreso * 100) + '%', registrando: 'Guardando en la biblioteca…', hecho: '✓ Subida a Drive y publicada', error: '⚠ ' + esc(it.error) }[it.estado]}</small></div>
        <div class="cola-acc-it">${it.estado === 'error' && it.tipo ? `<button class="ico-btn" type="button" data-reint="${it.id}" aria-label="Reintentar">↻</button>` : ''}${['lista', 'error', 'hecho'].includes(it.estado) ? `<button class="ico-btn" type="button" data-quitar-it="${it.id}" aria-label="Quitar de la lista">×</button>` : ''}${it.estado === 'subiendo' ? `<button class="ico-btn" type="button" data-cancel="${it.id}" aria-label="Cancelar">■</button>` : ''}</div></li>`).join('');
      const pend = cola.filter((x) => x.estado === 'lista');
      $('[data-cola-acc]', raiz).hidden = !cola.length;
      $('[data-subir-todo]', raiz).disabled = !pend.length || cola.some((x) => ['subiendo', 'registrando'].includes(x.estado));
      $('[data-subir-todo]', raiz).textContent = pend.length ? `Subir y publicar (${pend.length})` : 'Subir y publicar';
      $('[data-cola-total]', raiz).textContent = pend.length ? N.tamano(pend.reduce((a, b) => a + b.f.size, 0)) + ' en total' : '';
    };
    const actualizarIt = (it) => {
      const li = $(`[data-it="${it.id}"]`, ul); if (!li) return;
      $('.barra-prog span', li).style.width = Math.round(it.progreso * 100) + '%';
      $('.cola-est', li).textContent = it.estado === 'subiendo' ? 'Subiendo… ' + Math.round(it.progreso * 100) + '%' : $('.cola-est', li).textContent;
    };
    ul.addEventListener('input', (e) => { const t = e.target.closest('[data-tit]'); if (t) cola.find((x) => x.id === t.dataset.tit).titulo = t.value; });
    ul.addEventListener('click', (e) => {
      const q = e.target.closest('[data-quitar-it]'); if (q) { const i = cola.findIndex((x) => x.id === q.dataset.quitarIt); if (cola[i].url) URL.revokeObjectURL(cola[i].url); cola.splice(i, 1); pintarCola(); }
      const r = e.target.closest('[data-reint]'); if (r) { const it = cola.find((x) => x.id === r.dataset.reint); it.estado = 'lista'; it.error = ''; it.progreso = 0; pintarCola(); }
      const c = e.target.closest('[data-cancel]'); if (c) { const it = cola.find((x) => x.id === c.dataset.cancel); it.senal.cancelado = true; }
    });
    input.onchange = () => { agregar(input.files); input.value = ''; };
    zona.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    ['dragenter', 'dragover'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add('encima'); }));
    ['dragleave', 'drop'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.remove('encima'); }));
    zona.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files.length) agregar(e.dataTransfer.files); });
    $('[data-vaciar]', raiz).onclick = () => { for (let i = cola.length - 1; i >= 0; i--) if (!['subiendo', 'registrando'].includes(cola[i].estado)) cola.splice(i, 1); pintarCola(); };
    $('[data-subir-todo]', raiz).onclick = async () => {
      const cat = opciones.categoria ? opciones.categoria() : $('[data-sub-cat]', raiz).value;
      const vis = opciones.galeriaId ? true : $('[data-sub-vis]', raiz).checked;
      const pendientes = cola.filter((x) => x.estado === 'lista');
      let activos = 0, i = 0, hechos = 0;
      await new Promise((terminar) => {
        const siguiente = () => {
          if (i >= pendientes.length && activos === 0) return terminar();
          while (activos < 2 && i < pendientes.length) {
            const it = pendientes[i++]; activos++;
            subirUno(it, cat, vis).then((ok) => { if (ok) hechos++; }).finally(() => { activos--; siguiente(); });
          }
        };
        siguiente();
      });
      if (hechos) { N.toast(hechos + (hechos === 1 ? ' archivo subido' : ' archivos subidos') + ' a Google Drive.'); if (opciones.alTerminar) opciones.alTerminar(); else setTimeout(pintar, 900); }
    };
    const subirUno = async (it, cat, vis) => {
      it.estado = 'subiendo'; it.senal = { cancelado: false }; pintarCola();
      try {
        const [fileId, info] = await Promise.all([
          N.subirADrive(it.f, { token: A.token, categoria: cat, destino: opciones.destino || 'portafolio', senal: it.senal, alProgreso: (p) => { it.progreso = p; actualizarIt(it); } }),
          N.analizarArchivo(it.f)
        ]);
        it.estado = 'registrando'; pintarCola();
        const r = await api('registrarMedio', { fileId, titulo: it.titulo, categoria: cat, visible: vis, destino: opciones.destino, enPortafolio: opciones.destino !== 'recursos', galeriaId: opciones.galeriaId || '', ancho: info.ancho, alto: info.alto, duracion: info.duracion, poster: info.poster || '' });
        A.port = r.portafolio;
        it.estado = 'hecho'; it.progreso = 1; it.medio = r.medio; pintarCola();
        if (opciones.alSubir) opciones.alSubir(r.medio);
        return true;
      } catch (e) {
        it.estado = 'error'; it.error = e.message; pintarCola();
        return false;
      }
    };
  }
  VISTAS.fotografias = vistaBiblioteca('imagen');
  VISTAS.videos = vistaBiblioteca('video');

  /** Selector de la biblioteca (con opción de subir). Devuelve el medio elegido o, con multiple, una lista. */
  function elegirMedio(o) {
    return new Promise((ok) => {
      let resuelto = false, sel = new Set();
      const lista = () => A.port.medios.filter((m) => (!o.tipo || m.tipo === o.tipo) && !(o.excluir || []).includes(m.id));
      const m = N.modal(`<h3>${esc(o.titulo || 'Biblioteca')}</h3>
        <div class="selector-cab"><input type="search" placeholder="Buscar por título" data-buscar aria-label="Buscar"><label class="btn btn-linea btn-chico">Subir nueva<input type="file" hidden ${o.multiple ? 'multiple' : ''} accept="${o.tipo === 'video' ? 'video/*' : o.tipo === 'imagen' ? 'image/*' : 'image/*,video/*'}" data-subir-sel></label><span class="mono" data-sub-est></span></div>
        <ul class="biblio selector" data-sel-lista></ul>
        ${o.multiple ? '<div class="acciones" style="display:flex;gap:10px"><button class="btn btn-lima" type="button" data-sel-ok disabled>Agregar seleccionados</button></div>' : ''}`,
        { clase: 'modal-ancho', alCerrar: () => { if (!resuelto) ok(null); } });
      const pintarSel = (q) => {
        const l = lista().filter((x) => !q || N.slug(x.titulo + ' ' + x.nombre).includes(N.slug(q)));
        $('[data-sel-lista]', m.el).innerHTML = l.map((x) => `<li class="medio ${sel.has(x.id) ? 'sel' : ''}" data-elegir-medio="${esc(x.id)}" tabindex="0" role="button" aria-pressed="${sel.has(x.id)}"><div class="medio-img encuadre" style="aspect-ratio:1">${thumbMedio(x, 400)}${x.tipo === 'video' ? '<span class="play chico">▶</span>' : ''}</div><div class="medio-info"><b>${esc(x.titulo || x.nombre)}</b><small>${esc(nomCatPort(x.categoria) || 'Recursos')}</small></div></li>`).join('') || '<li class="vacio-adm">No hay archivos. Usa «Subir nueva».</li>';
      };
      pintarSel('');
      $('[data-buscar]', m.el).oninput = (e) => pintarSel(e.target.value);
      $('[data-sel-lista]', m.el).addEventListener('click', (e) => {
        const li = e.target.closest('[data-elegir-medio]'); if (!li) return;
        const id = li.dataset.elegirMedio;
        if (!o.multiple) { resuelto = true; ok(medio(id)); m.cerrar(); return; }
        sel.has(id) ? sel.delete(id) : sel.add(id);
        li.classList.toggle('sel'); li.setAttribute('aria-pressed', sel.has(id));
        const b = $('[data-sel-ok]', m.el); b.disabled = !sel.size; b.textContent = sel.size ? `Agregar ${sel.size} seleccionados` : 'Agregar seleccionados';
      });
      const okb = $('[data-sel-ok]', m.el); if (okb) okb.onclick = () => { resuelto = true; ok([...sel].map(medio)); m.cerrar(); };
      $('[data-subir-sel]', m.el).onchange = async (e) => {
        const files = [...e.target.files]; const est = $('[data-sub-est]', m.el);
        for (const [k, f] of files.entries()) {
          try {
            est.textContent = `Subiendo ${k + 1}/${files.length}…`;
            const [fileId, info] = await Promise.all([N.subirADrive(f, { token: A.token, categoria: o.categoria || A.port.categorias[0].id, destino: o.destino || 'portafolio', alProgreso: (p) => { est.textContent = `Subiendo ${k + 1}/${files.length}… ${Math.round(p * 100)}%`; } }), N.analizarArchivo(f)]);
            const r = await api('registrarMedio', { fileId, titulo: f.name.replace(/\.[^.]+$/, ''), categoria: o.categoria, destino: o.destino, enPortafolio: o.destino !== 'recursos', visible: true, ancho: info.ancho, alto: info.alto, duracion: info.duracion, poster: info.poster || '' });
            A.port = r.portafolio; sel.add(r.medio.id);
            if (!o.multiple) { resuelto = true; ok(r.medio); m.cerrar(); return; }
          } catch (err) { N.toast(f.name + ': ' + err.message, 'error'); }
        }
        est.textContent = 'Listo'; pintarSel(''); const b = $('[data-sel-ok]', m.el); if (b) { b.disabled = !sel.size; b.textContent = `Agregar ${sel.size} seleccionados`; }
      };
    });
  }

  // ============================================================== 8. galerías
  VISTAS.galerias = {
    html() {
      const P = A.port;
      const g = A.sub && P.galerias.find((x) => x.id === A.sub);
      if (g) return editorGaleria(g);
      return titulo('Galerías', 'Galerías publicitarias con portada, fotos, videos y orden propio. Arrastra las tarjetas para cambiar el orden en la página.', '<button class="btn btn-lima" data-nueva-gal>+ Nueva galería</button>') +
        (P.galerias.length ? `<ul class="gals-adm" id="ordGals2">${P.galerias.map((x) => `<li class="gal-adm" data-id="${esc(x.id)}" tabindex="0">
          <a class="ga-img encuadre" href="#galerias/${esc(x.id)}">${thumbMedio(medio(x.portada) || medio(x.items[0]), 600)}</a>
          <div class="ga-info"><b>${esc(x.nombre)}</b><small>${esc(nomCatPort(x.categoria))} · ${x.items.length} piezas · ${esc(x.formato)}</small></div>
          <div class="ga-pie">${interruptor(`data-pub-gal="${esc(x.id)}"`, x.publicada, x.publicada ? 'Publicada' : 'Privada')}<a class="btn btn-linea btn-chico" href="#galerias/${esc(x.id)}">Abrir</a></div></li>`).join('')}</ul>`
          : '<div class="vacio-adm tarjeta">Aún no tienes galerías. Crea una, ponle nombre y arrastra tus fotografías y videos.</div>');
    },
    listo() {
      const P = A.port;
      if (A.sub && P.galerias.some((x) => x.id === A.sub)) return listoEditorGaleria(P.galerias.find((x) => x.id === A.sub));
      $('[data-nueva-gal]').onclick = async () => {
        const r = await accionPort('guardarGaleria', { galeria: { nombre: 'Nueva galería', categoria: P.categorias[0].id, items: [], publicada: false, formato: 'mosaico' } }, 'Galería creada').catch(() => null);
        if (r) location.hash = 'galerias/' + r.galeria.id;
      };
      const og = $('#ordGals2'); if (og) N.ordenable(og, { item: 'li', alSoltar: (ids) => accionPort('ordenarGalerias', { orden: ids }, 'Orden de galerías guardado').catch(() => {}) });
      $$('[data-pub-gal]').forEach((i) => i.onchange = () => { const g = P.galerias.find((x) => x.id === i.dataset.pubGal); accionPort('guardarGaleria', { galeria: Object.assign({}, g, { publicada: i.checked }) }, i.checked ? 'Galería publicada' : 'Galería privada').then(pintar).catch(() => {}); });
    }
  };
  function editorGaleria(g) {
    const P = A.port;
    return `<div class="adm-cab"><div><a class="enlace" href="#galerias">← Todas las galerías</a><h2 style="margin-top:12px">${esc(g.nombre)}</h2><p>Los cambios se guardan automáticamente.</p></div>
      <div class="adm-acc">${interruptor('data-g-pub', g.publicada, g.publicada ? 'Publicada' : 'Privada')}${g.publicada ? `<a class="btn btn-linea" href="./#/galeria/${esc(g.id)}" target="_blank" rel="noopener">Ver en la página ↗</a>` : ''}<button class="btn btn-linea peligro-t" type="button" data-g-borrar>Eliminar galería</button></div></div>
      <div class="gal-edit">
        <div class="tarjeta"><form class="form-grid" data-g-form>
          <div class="campo ancho"><label for="gN">Nombre</label><input id="gN" maxlength="100" value="${esc(g.nombre)}"></div>
          <div class="campo ancho"><label for="gD">Descripción</label><textarea id="gD" maxlength="1200">${esc(g.descripcion)}</textarea></div>
          <div class="campo"><label for="gC">Categoría</label><select id="gC">${P.categorias.map((c) => `<option value="${esc(c.id)}" ${c.id === g.categoria ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
          <div class="campo"><label for="gF">Diseño en la página</label><select id="gF">${[['mosaico', 'Mosaico (respeta formatos)'], ['cuadricula', 'Cuadrícula uniforme'], ['carrusel', 'Carrusel deslizable'], ['editorial', 'Editorial (grande + pares)']].map(([k, v]) => `<option value="${k}" ${g.formato === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        </form>
        <div class="g-portada"><span class="label-falso">Portada</span><div class="encuadre">${thumbMedio(medio(g.portada), 600)}</div><p class="ayuda">Marca cualquier pieza con ★ para usarla como portada.</p></div></div>
        <div class="tarjeta"><div class="tarjeta-cab"><h3>Piezas · ${g.items.length}</h3><button class="btn btn-linea btn-chico" type="button" data-g-agregar>+ Agregar desde la biblioteca</button></div>
          <p class="ayuda">Arrastra para ordenar (en celular: mantén presionado y arrastra). El orden se guarda solo y es el mismo que verá el cliente.</p>
          ${g.items.length ? `<ul class="biblio" id="ordItems">${g.items.map((id) => medio(id)).filter(Boolean).map((m) => tarjetaMedio(m, `<button class="ico-btn ${g.portada === m.id ? 'activo' : ''}" type="button" data-portada="${esc(m.id)}" title="Usar como portada" aria-label="Usar como portada">★</button><button class="ico-btn" type="button" data-sacar="${esc(m.id)}" title="Quitar de la galería (no borra el archivo)" aria-label="Quitar de la galería">⊖</button>`)).join('')}</ul>` : '<div class="vacio-adm">Agrega piezas desde la biblioteca o súbelas aquí abajo.</div>'}
        </div>
        ${zonaSubida('galeria', true)}
      </div>`;
  }
  function listoEditorGaleria(g) {
    const guardar = (msg) => accionPort('guardarGaleria', { galeria: g }, msg).then((r) => { Object.assign(g, r.galeria); return r; });
    let tTexto;
    const form = $('[data-g-form]');
    form.addEventListener('input', () => { clearTimeout(tTexto); indicador('pend', 'Cambios sin guardar…'); tTexto = setTimeout(() => { g.nombre = $('#gN').value; g.descripcion = $('#gD').value; guardar('Galería guardada').then(() => { $('.adm-cab h2').textContent = g.nombre; }).catch(() => {}); }, 900); });
    form.addEventListener('change', (e) => { if (e.target.matches('select')) { g.categoria = $('#gC').value; g.formato = $('#gF').value; guardar('Galería guardada').catch(() => {}); } });
    $('[data-g-pub]').onchange = (e) => { g.publicada = e.target.checked; guardar(g.publicada ? 'Galería publicada en la página' : 'Galería privada').then(pintar).catch(() => {}); };
    $('[data-g-borrar]').onclick = async () => {
      if (!await N.confirmar('¿Eliminar la galería «' + g.nombre + '»?', 'Solo se elimina la galería. Las fotografías y videos se conservan en la biblioteca y en Drive.', 'Eliminar galería', true)) return;
      await accionPort('eliminarGaleria', { id: g.id }, 'Galería eliminada').catch(() => {}); location.hash = 'galerias';
    };
    const oi = $('#ordItems');
    if (oi) N.ordenable(oi, { item: 'li', alSoltar: (ids) => { g.items = ids; guardar('Orden guardado').catch(() => {}); } });
    $$('[data-portada]').forEach((b) => b.onclick = () => { g.portada = b.dataset.portada; guardar('Portada actualizada').then(pintar).catch(() => {}); });
    $$('[data-sacar]').forEach((b) => b.onclick = () => { g.items = g.items.filter((x) => x !== b.dataset.sacar); guardar('Pieza quitada de la galería').then(pintar).catch(() => {}); });
    $('[data-g-agregar]').onclick = async () => {
      const l = await elegirMedio({ multiple: true, titulo: 'Agregar a «' + g.nombre + '»', excluir: g.items, categoria: g.categoria });
      if (!l || !l.length) return;
      g.items = g.items.concat(l.filter(Boolean).map((m) => m.id)); if (!g.portada) g.portada = g.items[0];
      guardar(l.length + ' piezas agregadas').then(pintar).catch(() => {});
    };
    activarTarjetasMedio(contenido);
    activarSubida('galeria', { mixto: true, galeriaId: g.id, categoria: () => g.categoria, alTerminar: () => setTimeout(pintar, 700) });
  }

  // ============================================================== 9. información de la página
  let borradorSitio = null;
  VISTAS.pagina = {
    html() {
      const s = borradorSitio || (borradorSitio = JSON.parse(JSON.stringify(A.sitio)));
      const h = s.hero = s.hero || {}, n = s.nosotros = s.nosotros || {}, c = s.contacto = s.contacto || {}, f = s.footer = s.footer || {};
      const inp = (ruta, et, val, extra) => `<div class="campo ${extra && extra.ancho ? 'ancho' : ''}"><label>${et}</label>${extra && extra.area ? `<textarea data-r="${ruta}" maxlength="5000" rows="${extra.filas || 4}">${esc(val)}</textarea>` : `<input data-r="${ruta}" value="${esc(val)}" maxlength="${(extra && extra.max) || 300}" ${extra && extra.tipo ? 'type="' + extra.tipo + '"' : ''}>`}</div>`;
      const bloque = (id, t, cuerpo, abierto) => `<details class="tarjeta bloque-ed" ${abierto ? 'open' : ''} id="b-${id}"><summary><h3>${t}</h3></summary><div class="bloque-cuerpo">${cuerpo}</div></details>`;
      return titulo('Información de la página', 'Edita textos, imágenes, secciones y datos de contacto. Presiona «Publicar cambios» para que se vean en la página.', `<a class="btn btn-linea" href="./" target="_blank" rel="noopener">Ver página ↗</a>`) +
        `<div class="editor-pagina">
        ${bloque('secciones', 'Secciones del menú · orden y visibilidad', `<p class="ayuda">Arrastra para cambiar el orden del menú y de los bloques en Inicio. Cambia el nombre que aparece en el menú o apaga las secciones que no quieras mostrar.</p>
          <ul class="lista-orden" id="ordSecs">${s.secciones.map((x, i) => `<li data-id="${esc(x.id)}" tabindex="0"><span class="asa">⋮⋮</span><input class="in-linea" data-sec-nom="${esc(x.id)}" value="${esc(x.nombre)}" maxlength="40" aria-label="Nombre en el menú"><small>#/${esc(x.id)}</small>${x.id === 'inicio' ? '<small>siempre visible</small>' : interruptor(`data-sec-vis="${esc(x.id)}"`, x.visible !== false)}</li>`).join('')}</ul>`, true)}
        ${bloque('hero', 'Portada (Inicio)', `<div class="form-grid">${inp('anuncio', 'Barra superior (anuncio)', s.anuncio, { ancho: true })}${inp('hero.etiqueta', 'Texto pequeño sobre el título', h.etiqueta)}${inp('hero.titulo', 'Título principal', h.titulo)}${inp('hero.tituloAcento', 'Final del título (en color de acento)', h.tituloAcento)}
          ${inp('hero.subtitulo', 'Subtítulo / texto de bienvenida', h.subtitulo, { ancho: true, area: true, filas: 3 })}${inp('hero.botonPrincipal', 'Botón principal (lleva al portafolio)', h.botonPrincipal)}${inp('hero.botonSecundario', 'Botón secundario (lleva a paquetes)', h.botonSecundario)}${inp('hero.botonTerciario', 'Enlace al cotizador', h.botonTerciario)}
          <div class="ancho">${campoImagen('hero', h.imagen, 'Fotografía de portada', '2.65/1')}</div>
</div>`)}
        ${bloque('textos', 'Textos de secciones', `<div class="form-grid">${inp('bienvenida.titulo', 'Inicio · título de servicios', (s.bienvenida || {}).titulo)}${inp('bienvenida.texto', 'Inicio · texto', (s.bienvenida || {}).texto, { area: true, filas: 3 })}
          ${inp('servicios.titulo', 'Servicios · título', (s.servicios || {}).titulo)}${inp('servicios.texto', 'Servicios · texto', (s.servicios || {}).texto, { area: true, filas: 3 })}
          ${inp('paquetes.titulo', 'Paquetes · título', (s.paquetes || {}).titulo)}${inp('paquetes.texto', 'Paquetes · texto', (s.paquetes || {}).texto, { area: true, filas: 3 })}
          ${inp('cotizador.titulo', 'Cotizador · título', (s.cotizador || {}).titulo)}${inp('cotizador.texto', 'Cotizador · texto', (s.cotizador || {}).texto, { area: true, filas: 3 })}
          ${inp('portafolio.titulo', 'Portafolio · título', (s.portafolio || {}).titulo)}${inp('portafolio.texto', 'Portafolio · texto', (s.portafolio || {}).texto, { area: true, filas: 3 })}
          ${inp('adicionales.titulo', 'Servicios adicionales · título', (s.adicionales || {}).titulo)}${inp('adicionales.texto', 'Servicios adicionales · texto', (s.adicionales || {}).texto, { area: true, filas: 3 })}</div>
          <p class="ayuda">Los precios, servicios y paquetes se editan en <a class="enlace" href="#servicios">Servicios y precios</a> y <a class="enlace" href="#paquetes">Paquetes</a>.</p>`)}
        ${bloque('pro', 'NOVA PRO · ¿Por qué trabajar durante seis meses?', `<div class="form-grid">${inp('pro.titulo', 'Título del desplegable', (s.pro || {}).titulo, { ancho: true })}${inp('pro.texto', 'Texto', (s.pro || {}).texto, { ancho: true, area: true, filas: 3 })}
          ${((s.pro || {}).etapas || []).map((x, i) => inp(`pro.etapas.${i}.titulo`, `Etapa ${i + 1} · título`, x.titulo) + inp(`pro.etapas.${i}.texto`, `Etapa ${i + 1} · texto`, x.texto, { area: true, filas: 2 })).join('')}
          ${inp('pro.nota', 'Nota final (sin promesas de resultados)', (s.pro || {}).nota, { ancho: true, area: true, filas: 2 })}</div>`)}
        ${bloque('nosotros', 'Nosotros', `<div class="form-grid">${inp('nosotros.titulo', 'Título', n.titulo, { ancho: true })}${inp('nosotros.texto', 'Texto (deja una línea en blanco entre párrafos)', n.texto, { ancho: true, area: true, filas: 7 })}
          <div class="ancho">${campoImagen('nosotros', n.imagen, 'Fotografía de la sección', '4/5')}</div></div>
          <span class="label-falso">Valores</span><ul class="inc-lista" id="valLista">${(n.valores || []).map((v) => `<li class="inc-fila val" data-id="x"><span class="asa">⋮⋮</span><input data-vt value="${esc(v.titulo)}" maxlength="60" aria-label="Título"><input data-vx value="${esc(v.texto)}" maxlength="200" aria-label="Texto"><button type="button" class="ico-btn peligro" data-q aria-label="Quitar">×</button></li>`).join('')}</ul><button class="btn btn-linea btn-chico" type="button" data-add-val>+ Agregar valor</button>`)}
        ${bloque('faq', 'Preguntas frecuentes', `<ul class="inc-lista" id="faqLista">${(s.faq || []).map((q) => `<li class="inc-fila faq-f" data-id="x"><span class="asa">⋮⋮</span><div><input data-fp value="${esc(q.pregunta)}" maxlength="200" placeholder="Pregunta" aria-label="Pregunta"><textarea data-fr maxlength="1200" placeholder="Respuesta" aria-label="Respuesta">${esc(q.respuesta)}</textarea></div><button type="button" class="ico-btn peligro" data-q aria-label="Quitar">×</button></li>`).join('')}</ul><button class="btn btn-linea btn-chico" type="button" data-add-faq>+ Agregar pregunta</button>`)}
        ${bloque('contacto', 'Contacto y redes sociales', `<div class="form-grid">${inp('contacto.titulo', 'Título', c.titulo, { ancho: true })}${inp('contacto.texto', 'Texto', c.texto, { ancho: true, area: true, filas: 2 })}
          ${inp('contacto.whatsapp', 'Número de WhatsApp (10 dígitos o con 52)', c.whatsapp, { tipo: 'tel' })}${inp('contacto.telefono', 'Teléfono como se muestra', c.telefono)}
          ${inp('contacto.mensajeWhatsapp', 'Mensaje inicial del botón de WhatsApp', c.mensajeWhatsapp, { ancho: true })}
          ${inp('contacto.email', 'Correo electrónico', c.email, { tipo: 'email' })}${inp('contacto.facebook', 'Facebook (enlace completo)', c.facebook, { tipo: 'url' })}
          ${inp('contacto.instagram', 'Instagram (enlace completo)', c.instagram, { tipo: 'url' })}${inp('contacto.tiktok', 'TikTok (enlace completo)', c.tiktok, { tipo: 'url' })}
          ${inp('contacto.ubicacion', 'Ubicación', c.ubicacion)}${inp('contacto.horario', 'Horario', c.horario)}</div>`)}
        ${bloque('pie', 'Pie de página', `<div class="form-grid">${inp('footer.texto', 'Texto del pie', f.texto, { ancho: true })}${inp('footer.legal', 'Texto legal (después de © año)', f.legal, { ancho: true })}</div>`)}
        </div>
        <div class="barra-publicar" id="barraPub" hidden><span>Tienes cambios sin publicar</span><button class="btn btn-linea claro" type="button" data-descartar>Descartar</button><button class="btn btn-lima" type="button" data-publicar>Publicar cambios</button></div>`;
    },
    listo() {
      const s = borradorSitio, barra = $('#barraPub');
      const sucio = () => { barra.hidden = false; };
      const fijar = (ruta, v) => { const p = ruta.split('.'); let o = s; p.slice(0, -1).forEach((k) => { if (o[k] == null) o[k] = /^\d+$/.test(k) ? [] : {}; o = o[k]; }); o[p[p.length - 1]] = v; };
      const pag = $('.adm-pagina');
      pag.addEventListener('input', (e) => { const t = e.target.closest('[data-r]'); if (t) { fijar(t.dataset.r, t.value); sucio(); } });
      N.ordenable($('#ordSecs'), { item: 'li', alSoltar: (ids) => { s.secciones.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); sucio(); } });
      $$('[data-sec-nom]').forEach((i) => i.oninput = () => { s.secciones.find((x) => x.id === i.dataset.secNom).nombre = i.value; sucio(); });
      $$('[data-sec-vis]').forEach((i) => i.onchange = () => { s.secciones.find((x) => x.id === i.dataset.secVis).visible = i.checked; sucio(); });
      const refs = { hero: s.hero.imagen, nosotros: s.nosotros.imagen };
      activarCamposImagen(contenido, refs, () => { s.hero.imagen = refs.hero; s.nosotros.imagen = refs.nosotros; sucio(); });
      const val = $('#valLista'), faq = $('#faqLista');
      N.ordenable(val, { item: 'li', alSoltar: sucio }); N.ordenable(faq, { item: 'li', alSoltar: sucio });
      pag.addEventListener('click', (e) => { const q = e.target.closest('.editor-pagina [data-q]'); if (q) { q.closest('li').remove(); sucio(); } });
      $('[data-add-val]').onclick = () => { val.insertAdjacentHTML('beforeend', '<li class="inc-fila val" data-id="x"><span class="asa">⋮⋮</span><input data-vt maxlength="60" placeholder="Título" aria-label="Título"><input data-vx maxlength="200" placeholder="Texto" aria-label="Texto"><button type="button" class="ico-btn peligro" data-q aria-label="Quitar">×</button></li>'); sucio(); };
      $('[data-add-faq]').onclick = () => { faq.insertAdjacentHTML('beforeend', '<li class="inc-fila faq-f" data-id="x"><span class="asa">⋮⋮</span><div><input data-fp maxlength="200" placeholder="Pregunta" aria-label="Pregunta"><textarea data-fr maxlength="1200" placeholder="Respuesta" aria-label="Respuesta"></textarea></div><button type="button" class="ico-btn peligro" data-q aria-label="Quitar">×</button></li>'); $('li:last-child input', faq).focus(); sucio(); };
      [val, faq].forEach((l) => l.addEventListener('input', sucio));
      $('[data-descartar]').onclick = () => { borradorSitio = null; pintar(); };
      $('[data-publicar]').onclick = async (e) => {
        s.nosotros.valores = $$('li', val).map((li) => ({ titulo: $('[data-vt]', li).value.trim(), texto: $('[data-vx]', li).value.trim() })).filter((v) => v.titulo);
        s.faq = $$('li', faq).map((li) => ({ pregunta: $('[data-fp]', li).value.trim(), respuesta: $('[data-fr]', li).value.trim() })).filter((q) => q.pregunta);
        const b = e.currentTarget; b.classList.add('cargando'); indicador('pend', 'Publicando…');
        try { const r = await api('guardarSitio', { rev: A.sitio.rev, datos: s }); A.sitio = r.datos; borradorSitio = null; indicador('ok', '✓ Página actualizada'); N.toast('Cambios publicados. Ya se ven en la página.'); pintar(); }
        catch (err) { indicador('err', 'No se publicó'); N.toast(err.message, 'error'); b.classList.remove('cargando'); }
      };
    }
  };
  window.addEventListener('beforeunload', (e) => { const b = $('#barraPub'); if (b && !b.hidden) { e.preventDefault(); e.returnValue = ''; } });

  // ============================================================== 10. configuración
  const COMERCIAL = [
    ['red-adicional', 'Red social adicional (por red, al mes)'], ['diseno-publicacion', 'Diseño individual de publicación'], ['adaptacion', 'Adaptación a otro formato'],
    ['reel-basico', 'Reel básico'], ['reel-intermedio', 'Reel intermedio'], ['reel-profesional', 'Reel profesional'],
    ['cobertura-foto', 'Cobertura fotográfica (5 h)'], ['cobertura-video', 'Cobertura de video (5 h)'], ['cobertura-combinada', 'Cobertura combinada (5 h)'],
    ['gestion-15', 'Gestión y programación · hasta 15 publicaciones'], ['gestion-30', 'Gestión y programación · hasta 30 publicaciones'], ['campana', 'Gestión de campaña publicitaria']
  ];
  VISTAS.configuracion = {
    html() {
      const cf = A.cat.config, pro = A.cat.paquetes.find((p) => p.id === 'pro');
      const precios = COMERCIAL.map(([id, et]) => { const sv = A.cat.servicios.find((x) => x.id === id); return sv ? `<div class="campo"><label for="cp_${id}">${esc(et)}</label><input id="cp_${id}" data-cp="${esc(id)}" type="number" min="0" step="1" value="${sv.precio}"></div>` : ''; }).join('');
      return titulo('Configuración', 'Precios comerciales, ajustes del cotizador, acceso y conexiones con Google Drive.') +
        `<div class="adm-grid2">
          <div><div class="tarjeta"><div class="tarjeta-cab"><h3>Configuración comercial</h3></div>
            <p class="ayuda">Estos son los mismos precios de «Servicios y precios» y «Paquetes»: cambiarlos aquí o allá es lo mismo (una sola fuente). Las cotizaciones ya guardadas conservan sus precios.</p>
            <form class="form-grid" data-com>${precios}
              ${pro ? `<div class="campo"><label for="cpH">NOVA PRO · horas de la sesión mensual</label><input id="cpH" type="number" min="0" max="12" step="0.5" value="${pro.sesionHoras || 0}"></div>
              <div class="campo"><label for="cpM">NOVA PRO · permanencia mínima (meses)</label><input id="cpM" type="number" min="0" max="36" step="1" value="${pro.compromisoMeses || 0}"></div>` : ''}
              <div class="campo ancho"><label for="nPu">Aviso de publicidad pagada (presupuesto de anuncios no incluido)</label><textarea id="nPu" maxlength="1200">${esc(cf.notaPublicidad || '')}</textarea></div>
              <div class="acciones ancho" style="display:flex"><button class="btn btn-lima" type="submit">Guardar precios y reglas</button></div></form></div>
          <div class="tarjeta"><div class="tarjeta-cab"><h3>Cotizador</h3></div><form class="form-grid" data-cf>
            <div class="campo"><label for="vD">Vigencia de la cotización (días)</label><input id="vD" type="number" min="1" max="365" value="${cf.vigenciaDias || 15}"></div>
            <div class="campo ancho"><label for="nC">Nota legal de la cotización (aparece en el PDF)</label><textarea id="nC" maxlength="1200">${esc(cf.notaCotizacion)}</textarea></div>
            <div class="campo ancho"><label for="nP">Nota de los paquetes</label><textarea id="nP" maxlength="1200">${esc(cf.notaPaquetes)}</textarea></div>
            <div class="acciones ancho" style="display:flex"><button class="btn btn-lima" type="submit">Guardar ajustes</button></div></form></div></div>
          <div>
            <div class="tarjeta"><div class="tarjeta-cab"><h3>Google Drive</h3></div>
              <p class="ayuda">Todo se guarda en tu Drive, en la carpeta <b>NOVA SOCIAL MEDIA</b>. Las cotizaciones y la configuración son privadas; solo los archivos del portafolio se comparten «con el enlace» para mostrarse en la página.</p>
              <div class="enlaces-drive"><a class="btn btn-linea" href="${esc(A.enlaces.carpeta)}" target="_blank" rel="noopener">Carpeta NOVA ↗</a><a class="btn btn-linea" href="${esc(A.enlaces.hoja)}" target="_blank" rel="noopener">Hoja de cotizaciones ↗</a><a class="btn btn-linea" href="${esc(A.enlaces.portafolio)}" target="_blank" rel="noopener">Portafolio ↗</a><a class="btn btn-linea" href="${esc(A.enlaces.cotizaciones)}" target="_blank" rel="noopener">PDF de cotizaciones ↗</a></div></div>
            <div class="tarjeta"><div class="tarjeta-cab"><h3>Contraseña</h3></div><form class="form-grid" data-pw autocomplete="off">
              <div class="campo ancho"><label for="pA">Contraseña actual</label><input id="pA" type="password" autocomplete="current-password" required></div>
              <div class="campo"><label for="pN1">Nueva contraseña</label><input id="pN1" type="password" autocomplete="new-password" minlength="8" required></div>
              <div class="campo"><label for="pN2">Repite la nueva</label><input id="pN2" type="password" autocomplete="new-password" minlength="8" required></div>
              <div class="acciones ancho" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Cambiar contraseña</button><button class="btn btn-linea" type="button" data-cerrar-todas>Cerrar sesión en todos los dispositivos</button></div></form>
              <p class="ayuda">¿Olvidaste tu contraseña? En Apps Script ejecuta la función <b>restablecerAcceso</b> y usa el código en «Activar con código».</p></div>
          </div></div>`;
    },
    listo() {
      $('[data-cf]').onsubmit = (e) => {
        e.preventDefault();
        Object.assign(A.cat.config, { vigenciaDias: Number($('#vD').value) || 15, notaCotizacion: $('#nC').value.trim(), notaPaquetes: $('#nP').value.trim() });
        guardarCatalogo('Ajustes del cotizador guardados');
      };
      $('[data-com]').onsubmit = (e) => {
        e.preventDefault();
        $$('[data-cp]').forEach((i) => { const sv = A.cat.servicios.find((x) => x.id === i.dataset.cp); if (sv) sv.precio = Math.max(0, Number(i.value) || 0); });
        const pro = A.cat.paquetes.find((p) => p.id === 'pro');
        if (pro && $('#cpH')) { pro.sesionHoras = Math.max(0, Number($('#cpH').value) || 0); pro.compromisoMeses = Math.max(0, Math.min(36, Math.floor(Number($('#cpM').value) || 0))); }
        A.cat.config.notaPublicidad = $('#nPu').value.trim();
        guardarCatalogo('Precios y reglas comerciales guardados');
      };
      $('[data-pw]').onsubmit = async (e) => {
        e.preventDefault();
        if ($('#pN1').value !== $('#pN2').value) return N.toast('Las contraseñas nuevas no coinciden.', 'error');
        try { const r = await api('cambiarPassword', { actual: $('#pA').value, nueva: $('#pN1').value }); guardarToken(r.token, r.horas); e.target.reset(); N.toast('Contraseña cambiada. Las demás sesiones se cerraron.'); }
        catch (err) { N.toast(err.message, 'error'); }
      };
      $('[data-cerrar-todas]').onclick = async () => {
        if (!await N.confirmar('¿Cerrar todas las sesiones?', 'Tendrás que volver a entrar en este y en cualquier otro dispositivo.', 'Cerrar sesiones')) return;
        try { await api('cerrarSesiones'); } catch (e) { /* nada */ } cerrarSesionLocal();
      };
    }
  };

  // ============================================================== arranque
  (async function () {
    if (!N.API) { mostrarAcceso(); $('#msgLogin').textContent = 'El panel aún no está conectado con el servidor (falta API_URL en js/config.js).'; return; }
    try { const g = JSON.parse(localStorage.getItem(CLAVE_TOKEN) || 'null'); if (g && g.vence > Date.now()) A.token = g.t; } catch (e) { /* nada */ }
    if (A.token) return entrar();
    $('#cargandoPanel').hidden = false;
    try { const r = await N.post('estadoAcceso'); mostrarAcceso(!r.activado); }
    catch (e) { mostrarAcceso(); $('#msgLogin').textContent = e.message; }
  })();
})(window.NOVA);
