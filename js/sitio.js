// NOVA Social Media · página pública (navegación por secciones, catálogo, cotizador y portafolio)
(function (N) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = N.esc, $d = N.dinero;
  const vista = $('#vista');
  const CLAVE_CACHE = 'nova_publico_v1', CLAVE_COT = 'nova_cotizacion_v1';

  // ------------------------------------------------------------ datos
  const S = { d: null, vivo: false, carrito: [], modalidad: 'mensual', cliente: {}, tabCot: null, filtroPaq: 'todos', ultima: null };
  function desdeDefaults() {
    const D = window.NOVA_DEFAULTS, cat = D.catalogo, act = cat.categorias.filter((c) => c.activa !== false).map((c) => c.id);
    return { version: 'base', catalogo: { categorias: cat.categorias.filter((c) => c.activa !== false), servicios: cat.servicios.filter((s) => s.activo !== false && act.includes(s.categoria)), paquetes: cat.paquetes.filter((p) => p.activo !== false), config: cat.config },
      sitio: D.sitio, portafolio: { categorias: D.portafolio.categorias, galerias: [], medios: {}, sueltos: [] } };
  }
  try { const c = JSON.parse(localStorage.getItem(CLAVE_CACHE) || 'null'); if (c && c.catalogo && c.sitio) S.d = c; } catch (e) { /* sin caché */ }
  if (!S.d) S.d = desdeDefaults();
  try { const g = JSON.parse(localStorage.getItem(CLAVE_COT) || 'null'); if (g) { S.carrito = g.carrito || []; S.modalidad = g.modalidad || 'mensual'; S.cliente = g.cliente || {}; } } catch (e) { /* nada */ }
  const guardarCot = () => { try { localStorage.setItem(CLAVE_COT, JSON.stringify({ carrito: S.carrito, modalidad: S.modalidad, cliente: S.cliente })); } catch (e) { /* nada */ } };

  const cat = () => S.d.catalogo;
  const sitio = () => S.d.sitio;
  const port = () => S.d.portafolio;
  const contacto = () => sitio().contacto || {};
  const visible = (id) => { const s = (sitio().secciones || []).find((x) => x.id === id); return !s || s.visible !== false; };
  const nombreSeccion = (id) => ((sitio().secciones || []).find((x) => x.id === id) || {}).nombre || id;

  async function cargarVivo() {
    try {
      const j = await N.getPublico();
      delete j.ok;
      const cambio = j.version !== S.d.version || !S.vivo;
      S.d = j; S.vivo = true;
      try { localStorage.setItem(CLAVE_CACHE, JSON.stringify(j)); } catch (e) { /* lleno */ }
      // Quitar del carrito lo que ya no existe en el catálogo actualizado.
      S.carrito = S.carrito.filter((it) => (it.tipo === 'paquete' ? cat().paquetes : cat().servicios).some((x) => x.id === it.id));
      if (cambio) { pintarMarco(); router(true); }
      else actualizarEstadoPrecios();
    } catch (e) {
      S.errorVivo = true;
      actualizarEstadoPrecios();
    }
  }

  // ------------------------------------------------------------ carrito
  const cantidad = (tipo, id) => (S.carrito.find((x) => x.tipo === tipo && x.id === id) || {}).cantidad || 0;
  function fijarCantidad(tipo, id, n) {
    n = Math.max(0, Math.min(tipo === 'paquete' ? 24 : 9999, Math.floor(Number(n) || 0)));
    const i = S.carrito.findIndex((x) => x.tipo === tipo && x.id === id);
    if (n === 0) { if (i >= 0) S.carrito.splice(i, 1); }
    else if (i >= 0) S.carrito[i].cantidad = n;
    else S.carrito.push({ tipo, id, cantidad: n });
    guardarCot();
    refrescarCarrito();
  }
  const calc = () => N.calcular(S.carrito, S.modalidad, cat());
  const totalPiezas = () => S.carrito.reduce((a, b) => a + 1, 0);

  function control(tipo, id) {
    const n = cantidad(tipo, id);
    if (!n) return `<button class="btn btn-linea agregar" type="button" data-mas="${tipo}:${id}">Agregar <span aria-hidden="true">+</span></button>`;
    return `<div class="cant" role="group" aria-label="Cantidad">
      <button type="button" data-menos="${tipo}:${id}" aria-label="Quitar uno">−</button>
      <input type="number" inputmode="numeric" min="0" value="${n}" data-cant="${tipo}:${id}" aria-label="Cantidad">
      <button type="button" data-mas="${tipo}:${id}" aria-label="Agregar uno">+</button></div>`;
  }
  // Actualiza todos los controles visibles sin redibujar la vista.
  function refrescarCarrito() {
    $$('[data-ctl]').forEach((el) => {
      const [tipo, id] = el.dataset.ctl.split(':');
      const n = cantidad(tipo, id);
      const activo = el.querySelector('input[data-cant]');
      if (activo && document.activeElement === activo && n) { activo.value = n; }
      else el.innerHTML = control(tipo, id);
      const fila = el.closest('.serv,.cot-fila');
      if (fila) fila.classList.toggle('en-carrito', n > 0);
    });
    $$('[data-tabcuenta]').forEach((el) => {
      const id = el.dataset.tabcuenta;
      const n = id === '_paquetes' ? S.carrito.filter((x) => x.tipo === 'paquete').length : S.carrito.filter((x) => x.tipo === 'servicio' && (cat().servicios.find((s) => s.id === x.id) || {}).categoria === id).length;
      el.textContent = n || ''; el.hidden = !n;
    });
    pintarResumen();
  }
  document.addEventListener('click', (e) => {
    const mas = e.target.closest('[data-mas]'), menos = e.target.closest('[data-menos]'), quitar = e.target.closest('[data-quitar]');
    const t = (mas || menos || quitar);
    if (!t) return;
    const [tipo, id] = (t.dataset.mas || t.dataset.menos || t.dataset.quitar).split(':');
    const antes = cantidad(tipo, id);
    if (quitar) fijarCantidad(tipo, id, 0);
    else fijarCantidad(tipo, id, antes + (mas ? 1 : -1));
    if (mas && antes === 0 && !location.hash.startsWith('#/cotizador')) {
      const item = tipo === 'paquete' ? cat().paquetes.find((p) => p.id === id) : cat().servicios.find((s) => s.id === id);
      N.toast((item ? item.nombre : 'Servicio') + ' agregado a tu cotización', '', { texto: 'Ver cotización', fn: () => { location.hash = '#/cotizador'; } });
    }
  });
  document.addEventListener('change', (e) => {
    const i = e.target.closest('input[data-cant]');
    if (i) { const [tipo, id] = i.dataset.cant.split(':'); fijarCantidad(tipo, id, i.value); }
  });

  // ------------------------------------------------------------ marco (cabecera, menú, pie)
  const ICO = {
    fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1Z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.4A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3.1.8.8-3-.2-.3a8.2 8.2 0 1 1 7 3.9Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4Zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm4.9-8a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM21 8.1c-.1-1.5-.4-2.8-1.5-3.9S17 2.8 15.6 2.7c-1.5-.1-6-.1-7.5 0-1.5.1-2.8.4-3.9 1.5S2.8 6.6 2.7 8.1c-.1 1.5-.1 6 0 7.5.1 1.5.4 2.8 1.5 3.9s2.4 1.4 3.9 1.5c1.5.1 6 .1 7.5 0 1.5-.1 2.8-.4 3.9-1.5s1.4-2.4 1.5-3.9c.1-1.5.1-6 0-7.5Zm-2 9.1a3 3 0 0 1-1.7 1.7c-1.2.5-4 .4-5.3.4s-4.1.1-5.3-.4A3 3 0 0 1 5 17.2c-.5-1.2-.4-4-.4-5.3s-.1-4.1.4-5.3A3 3 0 0 1 6.7 5c1.2-.5 4-.4 5.3-.4s4.1-.1 5.3.4A3 3 0 0 1 19 6.7c.5 1.2.4 4 .4 5.3s.1 4.1-.4 5.2Z"/></svg>',
    tt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 5.8a4.3 4.3 0 0 1-1-2.8h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.3-1.6Z"/></svg>',
    tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 4H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/></svg>'
  };
  N.ICO = ICO;
  const RUTA = { inicio: '#/', servicios: '#/servicios', paquetes: '#/paquetes', cotizador: '#/cotizador', portafolio: '#/portafolio', nosotros: '#/nosotros', contacto: '#/contacto' };
  const seccionesVisibles = () => (sitio().secciones || []).filter((s) => s.visible !== false && RUTA[s.id]);
  function redesHtml(conTexto) {
    const c = contacto(), r = [];
    if (c.facebook) r.push(`<a class="red fb" href="${esc(c.facebook)}" target="_blank" rel="noopener"><span class="ico">${ICO.fb}</span>${conTexto ? 'Facebook' : ''}</a>`);
    if (c.whatsapp) r.push(`<a class="red wa" href="${esc(N.waUrl(c.whatsapp, c.mensajeWhatsapp))}" target="_blank" rel="noopener"><span class="ico">${ICO.wa}</span>${conTexto ? 'WhatsApp' : ''}</a>`);
    if (c.instagram) r.push(`<a class="red" href="${esc(c.instagram)}" target="_blank" rel="noopener"><span class="ico">${ICO.ig}</span>${conTexto ? 'Instagram' : ''}</a>`);
    if (c.tiktok) r.push(`<a class="red" href="${esc(c.tiktok)}" target="_blank" rel="noopener"><span class="ico">${ICO.tt}</span>${conTexto ? 'TikTok' : ''}</a>`);
    return r.join('');
  }
  function pintarMarco() {
    const s = sitio(), c = contacto(), secs = seccionesVisibles();
    $('#anuncio').innerHTML = esc(s.anuncio || '').replace(/·/g, '<b>·</b>');
    $('#nav').innerHTML = secs.map((x) => `<a href="${RUTA[x.id]}" data-sec="${x.id}">${esc(x.nombre)}</a>`).join('');
    $('.menu-movil-nav').innerHTML = secs.map((x, i) => `<a href="${RUTA[x.id]}" data-sec="${x.id}" style="transition-delay:${60 + i * 45}ms"><small>${String(i + 1).padStart(2, '0')}</small>${esc(x.nombre)}</a>`).join('');
    $('.menu-movil-pie').innerHTML = (c.whatsapp ? `<a class="btn btn-lima" href="${esc(N.waUrl(c.whatsapp, c.mensajeWhatsapp))}" target="_blank" rel="noopener">WhatsApp ${ICO.wa.replace('<svg', '<svg width="18" height="18"')}</a>` : '') +
      (c.facebook ? `<a class="btn btn-linea claro" href="${esc(c.facebook)}" target="_blank" rel="noopener">Facebook</a>` : '');
    const wa = $('#waFlotante');
    wa.hidden = !c.whatsapp;
    wa.href = N.waUrl(c.whatsapp, c.mensajeWhatsapp);
    const f = s.footer || {};
    $('#pie').innerHTML = `<div class="cont">
      <div class="pie-grid">
        <div class="pie-marca"><a href="#/" aria-label="Inicio"><img src="assets/logo-nova.webp" alt="NOVA Social Media" loading="lazy"></a><p>${esc(f.texto || '')}</p></div>
        <div><h4>Navegación</h4><nav class="pie-nav">${secs.map((x) => `<a href="${RUTA[x.id]}">${esc(x.nombre)}</a>`).join('')}</nav></div>
        <div><h4>Síguenos y escríbenos</h4><div class="redes">${redesHtml(true)}</div>
          ${c.telefono ? `<p class="mono" style="margin-top:22px;color:var(--gris2)">Tel. <a href="tel:${esc(N.telefonoWa(c.whatsapp || c.telefono))}">${esc(c.telefono)}</a></p>` : ''}
          ${c.ubicacion ? `<p class="mono" style="margin-top:8px;color:var(--gris2)">${esc(c.ubicacion)}</p>` : ''}</div>
      </div>
      <div class="pie-legal"><span class="pie-der"><a class="pie-admin" href="admin.html" aria-label="Panel administrativo" title="Panel administrativo"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></a><span>© ${new Date().getFullYear()} ${esc(f.legal || 'NOVA Social Media')}</span></span><a href="#/" data-arriba>Volver arriba ↑</a></div></div>`;
  }
  // menú móvil
  const menuBtn = $('#menuBtn'), menu = $('#menuMovil');
  function abrirMenu(abrir) {
    menuBtn.setAttribute('aria-expanded', String(abrir));
    menuBtn.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('menu-abierto', abrir);
    if (abrir) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('in')); }
    else { menu.classList.remove('in'); setTimeout(() => { if (menuBtn.getAttribute('aria-expanded') === 'false') menu.hidden = true; }, 350); }
  }
  menuBtn.onclick = () => abrirMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) abrirMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') abrirMenu(false); });
  window.addEventListener('scroll', () => $('#cabecera').classList.toggle('scroll', scrollY > 8), { passive: true });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-arriba]')) { e.preventDefault(); scrollTo({ top: 0, behavior: N.reducirMovimiento() ? 'auto' : 'smooth' }); } });

  // ------------------------------------------------------------ piezas reutilizables
  const titular = (eyebrow, titulo, texto, h = 'h2') => `<div class="titular"><div><span class="eyebrow rv">${esc(eyebrow)}</span><${h} class="rv" style="--d:1">${titulo}</${h}></div>${texto ? `<p class="rv" style="--d:2">${esc(texto)}</p>` : ''}</div>`;
  /** Divide un título en dos tonos: la última frase (tras el punto) en color de acento. */
  function tituloAcento(t) {
    const s = esc(t || ''); const m = s.match(/^(.*?[.!?])\s+(.+)$/);
    return m ? `${m[1]}<br><span class="acento">${m[2]}</span>` : s;
  }
  function imgRef(ref, ancho, alt) {
    const src = N.srcRef(ref, ancho);
    return src ? `<img src="${esc(src)}" alt="${esc(alt || '')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" style="${N.estiloEncuadre(ref)}">` : '';
  }
  const minPrecioCat = (id) => { const ps = cat().servicios.filter((s) => s.categoria === id).map((s) => s.precio); return ps.length ? Math.min(...ps) : 0; };
  function tarjetaCategoria(c, i) {
    const n = cat().servicios.filter((s) => s.categoria === c.id).length;
    return `<a class="cat-card rv" style="--d:${i % 4}" href="#/servicios/${esc(c.id)}">
      ${c.imagen ? `<div class="fondo encuadre">${imgRef(c.imagen, 900)}</div>` : `<span class="cat-art" data-n="${String(i + 1).padStart(2, '0')}"></span>`}
      <div class="cat-top"><span>${String(i + 1).padStart(2, '0')} / ${esc(c.nombre.toUpperCase())}</span></div>
      <span class="cat-ico" aria-hidden="true" style="margin-top:22px">${esc(c.icono || '✳')}</span>
      <h3>${esc(c.nombre)}</h3><p>${esc(c.descripcion)}</p>
      <div class="cat-pie"><span>${n} servicio${n === 1 ? '' : 's'}</span><span>Desde <b>${$d(minPrecioCat(c.id))}</b> ↗</span></div></a>`;
  }
  function tarjetaPaquete(p, i) {
    const lis = (p.incluye || []).map((x) => x.texto).filter(Boolean).concat(p.beneficios || []);
    return `<article class="paq rv ${p.destacado ? 'dest' : ''}" style="--d:${i % 3}">
      <div class="paq-top"><span class="paq-etq">${esc(p.etiqueta || (p.destacado ? 'Destacado' : 'Paquete'))}</span><span class="paq-tipo">${esc(p.tipo || '')}</span></div>
      ${p.imagen ? `<div class="paq-img encuadre">${imgRef(p.imagen, 900, p.nombre)}</div>` : ''}
      <h3>${esc(p.nombre)}</h3><p class="paq-desc">${esc(p.descripcion)}</p>
      <div class="paq-precio"><strong>${$d(p.precio)}</strong><span>MXN / ${esc(p.periodicidad === 'mensual' ? 'mes' : p.periodicidad || '')}</span></div>
      <ul>${lis.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
      <div class="acciones"><button class="btn ${p.destacado ? 'btn-lima' : ''}" type="button" data-elegir="${esc(p.id)}">Elegir ${esc(p.nombre)} <span class="flecha">↗</span></button>
      <button class="btn btn-linea" type="button" data-detalle="${esc(p.id)}">Detalle</button></div></article>`;
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-elegir]');
    if (el) {
      const id = el.dataset.elegir;
      if (!cantidad('paquete', id)) fijarCantidad('paquete', id, 1);
      S.modalidad = 'mensual'; S.tabCot = '_paquetes'; guardarCot();
      location.hash = '#/cotizador';
      N.toast('Paquete agregado. Puedes sumar servicios adicionales.');
    }
    const det = e.target.closest('[data-detalle]');
    if (det) {
      const p = cat().paquetes.find((x) => x.id === det.dataset.detalle); if (!p) return;
      const m = N.modal(`<div class="paq-modal"><span class="eyebrow">${esc(p.tipo || 'Paquete')} · ${esc(p.periodicidad || '')}</span><h3 style="margin-top:12px">${esc(p.nombre)}</h3>
        <p>${esc(p.descripcion)}</p><div class="paq-precio"><strong>${$d(p.precio)}</strong><span>MXN / ${p.periodicidad === 'mensual' ? 'mes' : esc(p.periodicidad)}</span></div>
        <h4 style="margin-top:20px">Incluye</h4><ul>${(p.incluye || []).map((x) => `<li>${esc(x.texto || x.cantidad + ' × ' + ((cat().servicios.find((s) => s.id === x.servicio) || {}).nombre || ''))}</li>`).join('')}</ul>
        ${(p.beneficios || []).length ? `<h4>Beneficios</h4><ul>${p.beneficios.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
        <p style="font-size:13px">${esc(cat().config.notaPaquetes || '')}</p>
        <div class="acciones" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-lima" type="button" data-elegir="${esc(p.id)}">Elegir este paquete <span class="flecha">↗</span></button></div></div>`, { titulo: p.nombre });
      m.el.querySelector('[data-elegir]').addEventListener('click', () => m.cerrar());
    }
  });
  function carrusel(clase, items) {
    return `<div class="carrusel ${clase}"><div class="car-pista">${items}</div>
      <div class="car-ctrl"><button class="car-btn" type="button" data-car="-1" aria-label="Anterior">←</button><button class="car-btn" type="button" data-car="1" aria-label="Siguiente">→</button></div></div>`;
  }
  function activarCarruseles(raiz) {
    $$('.carrusel', raiz).forEach((c) => {
      const pista = $('.car-pista', c);
      const act = () => { $$('[data-car]', c).forEach((b) => { b.disabled = b.dataset.car < 0 ? pista.scrollLeft < 4 : pista.scrollLeft + pista.clientWidth >= pista.scrollWidth - 4; }); };
      $$('[data-car]', c).forEach((b) => b.onclick = () => pista.scrollBy({ left: Number(b.dataset.car) * pista.clientWidth * 0.85 }));
      pista.addEventListener('scroll', act, { passive: true }); act();
      // arrastre con el mouse en escritorio
      let x0 = null, s0 = 0, movio = false;
      pista.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = pista.scrollLeft; movio = false; });
      window.addEventListener('pointermove', (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 5) { movio = true; pista.classList.add('arrastrando'); pista.scrollLeft = s0 - dx; } });
      window.addEventListener('pointerup', () => { if (x0 == null) return; x0 = null; setTimeout(() => pista.classList.remove('arrastrando'), 0); });
      pista.addEventListener('click', (e) => { if (movio) { e.preventDefault(); e.stopPropagation(); movio = false; } }, true);
    });
  }
  function pieza(m, lista, i, ancho) {
    const r = N.ratioCss(m.encuadre && m.encuadre.ratio);
    return `<button class="pieza" type="button" data-visor="${lista}" data-i="${i}" aria-label="Ampliar ${esc(m.titulo || (m.tipo === 'video' ? 'video' : 'fotografía'))}">
      <div class="encuadre" ${r ? `style="aspect-ratio:${r}"` : ''}>${N.imgMedio(m, ancho || 900)}</div>
      ${m.tipo === 'video' ? '<span class="play" aria-hidden="true">▶</span>' : ''}${m.titulo ? `<span class="tit">${esc(m.titulo)}</span>` : ''}</button>`;
  }

  // ------------------------------------------------------------ vistas
  const V = {};
  V.inicio = function () {
    const s = sitio(), h = s.hero || {};
    const palabras = (t, i0) => esc(t || '').split(/\s+/).filter(Boolean).map((w, i) => `<span class="pal"><span style="--i:${i0 + i}">${w}</span></span>`).join(' ');
    const nTit = (h.titulo || '').split(/\s+/).length;
    let html = `<section class="hero"><div class="cont hero-grid">
        <div><span class="eyebrow claro rv">${esc(h.etiqueta || '')}</span>
        <h1>${palabras(h.titulo, 0)} <span class="acento">${palabras(h.tituloAcento, nTit)}</span></h1></div>
        <div><p class="hero-lead rv" style="--d:3">${esc(h.subtitulo || '')}</p>
        <div class="acciones rv" style="--d:4">${visible('cotizador') ? `<a class="btn btn-lima" href="#/cotizador">${esc(h.botonPrincipal || 'Personaliza tu paquete')} <span class="flecha">↗</span></a>` : ''}
        ${visible('paquetes') ? `<a class="btn btn-linea claro" href="#/paquetes">${esc(h.botonSecundario || 'Ver paquetes')}</a>` : ''}</div></div></div>
      ${N.srcRef(h.imagen) ? `<div class="cont hero-img rv"><div class="encuadre">${imgRef(h.imagen, 2000, 'NOVA Social Media').replace('loading="lazy"', 'fetchpriority="high"')}</div><span class="hero-etq"><span class="punto"></span>Ideas que se convierten en contenido</span></div>` : ''}
      ${(h.datos || []).length ? `<div class="cont hero-datos">${h.datos.map((x) => `<div><strong>${esc(x.valor)}</strong><span>${esc(x.texto)}</span></div>`).join('')}</div>` : ''}</section>`;
    const tick = cat().categorias.map((c) => esc(c.nombre.toUpperCase())).join(' <i>✳</i> ') + ' <i>✳</i> ';
    html += `<div class="ticker" aria-hidden="true"><div class="ticker-pista"><span>${tick}</span><span>${tick}</span></div></div>`;
    // Bloques en el orden configurado en el editor de página.
    seccionesVisibles().forEach((sec) => {
      if (sec.id === 'servicios') html += `<section class="seccion"><div class="cont">${titular(sec.nombre, tituloAcento(s.bienvenida && s.bienvenida.titulo || 'Todo lo que tu marca necesita.'), s.bienvenida && s.bienvenida.texto)}
        ${carrusel('carrusel-cats', cat().categorias.map(tarjetaCategoria).join(''))}</div></section>`;
      if (sec.id === 'paquetes') {
        const dest = cat().paquetes.filter((p) => p.destacado).concat(cat().paquetes.filter((p) => !p.destacado)).slice(0, 3);
        if (dest.length) html += `<section class="seccion papel"><div class="cont">${titular('Paquetes mensuales', tituloAcento(s.paquetes && s.paquetes.titulo), s.paquetes && s.paquetes.texto)}
          <div class="paqs">${dest.map(tarjetaPaquete).join('')}</div><p style="margin-top:30px"><a class="enlace" href="#/paquetes">Ver todos los paquetes →</a></p></div></section>`;
      }
      if (sec.id === 'cotizador') html += `<section class="cta-final"><div class="cont"><div><span class="eyebrow claro rv">Cotizador NOVA</span><h2 class="rv" style="--d:1;margin-top:18px">${tituloAcento('Arma tu paquete. Hazlo a tu manera.')}</h2>
        <p class="rv" style="--d:2">${esc(s.cotizador && s.cotizador.texto)}</p></div><a class="btn btn-lima rv" style="--d:3" href="#/cotizador">${esc(sec.nombre)} <span class="flecha">↗</span></a></div></section>`;
      if (sec.id === 'portafolio') {
        const P = port(), ids = P.galerias.flatMap((g) => g.items).concat(P.sueltos || []).filter((id, i, a) => a.indexOf(id) === i && P.medios[id]).slice(0, 12);
        if (ids.length) html += `<section class="seccion oscuro"><div class="cont">${titular(sec.nombre, tituloAcento(s.portafolio && s.portafolio.titulo || 'Portafolio'), s.portafolio && s.portafolio.texto)}
          ${carrusel('carrusel-home', ids.map((id, i) => pieza(P.medios[id], 'home', i, 800)).join(''))}<p style="margin-top:26px"><a class="enlace" href="#/portafolio">Ver portafolio completo →</a></p></div></section>`;
        S.listas = S.listas || {}; S.listas.home = ids.map((id) => P.medios[id]);
      }
      if (sec.id === 'nosotros' && s.nosotros) html += `<section class="seccion"><div class="cont nos-grid"><div class="nos-txt"><span class="eyebrow rv">${esc(sec.nombre)}</span><h2 class="rv" style="--d:1;font-size:clamp(36px,5vw,64px);margin-top:18px">${esc(s.nosotros.titulo)}</h2>
        <div class="rv" style="--d:2">${N.parrafos((s.nosotros.texto || '').split(/\n{2,}/)[0])}</div><p class="rv" style="--d:3;margin-top:26px"><a class="enlace" href="#/nosotros">Conócenos →</a></p></div>
        ${s.nosotros.imagen ? `<div class="nos-img rv"><div class="encuadre">${imgRef(s.nosotros.imagen, 1200, s.nosotros.titulo)}</div></div>` : `<div class="nos-logo rv"><img src="assets/logo-nova.webp" alt="" loading="lazy"></div>`}</div></section>`;
      if (sec.id === 'contacto') html += bloqueContacto(sec.nombre);
    });
    return html;
  };
  function bloqueContacto(nombre) {
    const c = contacto();
    return `<section class="seccion oscuro"><div class="cont">${titular(nombre || 'Contacto', tituloAcento(c.titulo), c.texto)}<div class="contacto-grid">${tarjetasContacto()}</div></div></section>`;
  }
  function tarjetasContacto() {
    const c = contacto(), t = [];
    if (c.whatsapp) t.push(`<a class="c-card wa rv" href="${esc(N.waUrl(c.whatsapp, c.mensajeWhatsapp))}" target="_blank" rel="noopener"><span class="ico">${ICO.wa}</span><span class="ir">↗</span><small>WhatsApp</small><strong>${esc(c.telefono || c.whatsapp)}</strong></a>`);
    if (c.facebook) t.push(`<a class="c-card fb rv" style="--d:1" href="${esc(c.facebook)}" target="_blank" rel="noopener"><span class="ico">${ICO.fb}</span><span class="ir">↗</span><small>Facebook</small><strong>NOVA Social Media</strong></a>`);
    if (c.telefono) t.push(`<a class="c-card rv" style="--d:2" href="tel:+${esc(N.telefonoWa(c.whatsapp || c.telefono))}"><span class="ico">${ICO.tel}</span><span class="ir">↗</span><small>Llámanos</small><strong>${esc(c.telefono)}</strong></a>`);
    if (c.email) t.push(`<a class="c-card rv" href="mailto:${esc(c.email)}"><span class="ico">${ICO.mail}</span><span class="ir">↗</span><small>Correo</small><strong>${esc(c.email)}</strong></a>`);
    if (c.instagram) t.push(`<a class="c-card rv" href="${esc(c.instagram)}" target="_blank" rel="noopener"><span class="ico">${ICO.ig}</span><span class="ir">↗</span><small>Instagram</small><strong>Síguenos</strong></a>`);
    if (c.tiktok) t.push(`<a class="c-card rv" href="${esc(c.tiktok)}" target="_blank" rel="noopener"><span class="ico">${ICO.tt}</span><span class="ir">↗</span><small>TikTok</small><strong>Síguenos</strong></a>`);
    if (c.ubicacion || c.horario) t.push(`<div class="c-card dato rv"><span class="ico">${ICO.pin}</span><small>${esc(c.horario || 'Ubicación')}</small><strong>${esc(c.ubicacion || '')}</strong></div>`);
    return t.join('');
  }
  const cabPagina = (migas, eyebrow, titulo, lead) => `<header class="cab-pagina"><div class="cont">${migas ? `<nav class="migas" aria-label="Ruta">${migas}</nav>` : ''}<span class="eyebrow claro rv">${esc(eyebrow)}</span><h1 class="rv" style="--d:1">${titulo}</h1>${lead ? `<p class="lead rv" style="--d:2">${esc(lead)}</p>` : ''}</div></header>`;

  V.servicios = function () {
    const s = sitio().servicios || {};
    return cabPagina('', nombreSeccion('servicios'), tituloAcento(s.titulo || 'Lo que hacemos.'), s.texto) +
      `<section class="seccion compacta"><div class="cont"><div class="cats">${cat().categorias.map(tarjetaCategoria).join('')}</div></div></section>` + bloqueCta();
  };
  V.categoria = function (id) {
    const cats = cat().categorias, i = cats.findIndex((c) => c.id === id);
    if (i < 0) return null;
    const c = cats[i], servs = cat().servicios.filter((x) => x.categoria === id);
    const ant = cats[i - 1], sig = cats[i + 1];
    return cabPagina(`<a href="#/">Inicio</a> / <a href="#/servicios">${esc(nombreSeccion('servicios'))}</a> / <span>${esc(c.nombre)}</span>`, String(i + 1).padStart(2, '0') + ' / ' + c.nombre, esc(c.nombre), c.descripcion) +
      `<section class="seccion compacta"><div class="cont"><div class="serv-lista">${servs.map((x, k) => `
        <article class="serv rv ${cantidad('servicio', x.id) ? 'en-carrito' : ''}" style="--d:${k % 4}">
          ${x.imagen ? `<div class="serv-img encuadre">${imgRef(x.imagen, 1400, x.nombre)}</div>` : ''}
          <div class="serv-txt"><h3>${esc(x.nombre)}</h3><p>${esc(x.descripcion)}</p></div>
          <div class="serv-precio"><strong>${x.desde ? '<small style="font-size:13px;font-weight:700">Desde </small>' : ''}${$d(x.precio)}</strong><span>POR ${esc((x.unidad || 'unidad').toUpperCase())}</span></div>
          <div class="control" data-ctl="servicio:${esc(x.id)}">${control('servicio', x.id)}</div></article>`).join('') || '<div class="vacio"><h3>Pronto</h3><p>Estamos preparando los servicios de esta categoría.</p></div>'}</div>
        <div class="acciones" style="margin-top:28px"><a class="btn btn-lima" href="#/cotizador">Ver mi cotización <span class="flecha">↗</span></a><a class="btn btn-linea" href="#/servicios">← Todas las categorías</a></div>
        <nav class="nav-cats" aria-label="Otras categorías">${ant ? `<a href="#/servicios/${esc(ant.id)}"><small>← Anterior</small>${esc(ant.nombre)}</a>` : ''}${sig ? `<a class="sig" href="#/servicios/${esc(sig.id)}"><small>Siguiente →</small>${esc(sig.nombre)}</a>` : ''}</nav></div></section>`;
  };
  V.paquetes = function () {
    const s = sitio().paquetes || {}, tipos = [...new Set(cat().paquetes.map((p) => p.tipo).filter(Boolean))];
    const lista = cat().paquetes.filter((p) => S.filtroPaq === 'todos' || p.tipo === S.filtroPaq);
    return cabPagina('', nombreSeccion('paquetes'), tituloAcento(s.titulo || 'Paquetes.'), s.texto) +
      `<section class="seccion compacta papel"><div class="cont">
        ${tipos.length > 1 ? `<div class="paq-filtros" role="tablist" aria-label="Tipo de paquete"><button class="chip" role="tab" aria-selected="${S.filtroPaq === 'todos'}" data-fpaq="todos">Todos</button>${tipos.map((t) => `<button class="chip" role="tab" aria-selected="${S.filtroPaq === t}" data-fpaq="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
        <div class="paqs">${lista.map(tarjetaPaquete).join('') || '<div class="vacio"><h3>Sin paquetes por ahora</h3></div>'}</div>
        <p class="nota">${esc(cat().config.notaPaquetes || '')}</p>
        <p style="margin-top:26px"><a class="enlace" href="#/cotizador">¿Prefieres armarlo tú? Personaliza tu paquete →</a></p></div></section>` + bloqueFaq();
  };
  document.addEventListener('click', (e) => { const f = e.target.closest('[data-fpaq]'); if (f) { S.filtroPaq = f.dataset.fpaq; router(true); } });
  function bloqueFaq() {
    const f = sitio().faq || [];
    if (!f.length) return '';
    return `<section class="seccion"><div class="cont">${titular('Antes de contratar', tituloAcento('Resolvemos tus dudas.'), '')}<div class="faq">${f.map((q, i) => `<details class="rv" style="--d:${i % 4}"><summary>${esc(q.pregunta)}</summary><p>${esc(q.respuesta)}</p></details>`).join('')}</div></div></section>`;
  }
  const bloqueCta = () => visible('cotizador') ? `<section class="cta-final"><div class="cont"><div><span class="eyebrow claro">Cotizador</span><h2 style="margin-top:18px">${tituloAcento('¿Listo para empezar? Arma tu paquete.')}</h2></div><a class="btn btn-lima" href="#/cotizador">${esc(nombreSeccion('cotizador'))} <span class="flecha">↗</span></a></div></section>` : '';

  // ---------------- cotizador
  V.cotizador = function () {
    const s = sitio().cotizador || {}, cats = cat().categorias;
    if (!S.tabCot || (S.tabCot !== '_paquetes' && !cats.some((c) => c.id === S.tabCot))) S.tabCot = cats[0] ? cats[0].id : '_paquetes';
    const tabs = [{ id: '_paquetes', nombre: 'Paquetes mensuales' }].concat(cats).filter((t) => t.id !== '_paquetes' || cat().paquetes.length);
    const cl = S.cliente;
    const campo = (id, et, tipo, extra, ancho) => `<div class="campo ${ancho ? 'ancho' : ''}" data-campo="${id}"><label for="c_${id}">${et}</label>
      ${tipo === 'textarea' ? `<textarea id="c_${id}" name="${id}" maxlength="1500" ${extra || ''}>${esc(cl[id] || '')}</textarea>` : `<input id="c_${id}" name="${id}" type="${tipo}" value="${esc(cl[id] || '')}" ${extra || ''}>`}<span class="err"></span></div>`;
    return cabPagina(`<a href="#/">Inicio</a> / <span>${esc(nombreSeccion('cotizador'))}</span>`, 'Cotizador NOVA', tituloAcento(s.titulo ? s.titulo + '.' : 'Personaliza tu paquete.'), s.texto) +
      `<section class="seccion compacta"><div class="cont cot-layout">
        <div class="cot-izq">
          <div class="paso"><span>01</span><div><h2>¿Cómo quieres contratar?</h2><p>Elige la modalidad que mejor se adapte a tu proyecto.</p></div></div>
          <div class="modalidades" role="radiogroup" aria-label="Modalidad">${Object.entries(N.MODALIDADES).map(([k, v]) => `<button class="modalidad" type="button" role="radio" aria-checked="${S.modalidad === k}" data-mod="${k}"><b>${v}</b><small>${{ mensual: 'Contenido constante cada mes.', proyecto: 'Una campaña, lanzamiento o evento.', individual: 'Solo las piezas que necesitas.' }[k]}${pctMod(k)}</small></button>`).join('')}</div>
          <div class="paso"><span>02</span><div><h2>Elige tus servicios</h2><p>Agrega, cambia cantidades o quita servicios. Puedes moverte entre categorías sin perder tu selección.</p></div></div>
          <div class="cot-tabs" role="tablist" aria-label="Categorías">${tabs.map((t) => `<button class="chip" role="tab" type="button" aria-selected="${S.tabCot === t.id}" data-tab="${esc(t.id)}">${esc(t.nombre)} <span class="num" data-tabcuenta="${esc(t.id)}" hidden></span></button>`).join('')}</div>
          <div class="cot-panel" id="cotPanel" role="tabpanel">${panelCot()}</div>
          <div class="paso"><span>03</span><div><h2>Tus datos</h2><p>Los usamos solo para darte seguimiento a esta cotización.</p></div></div>
          <form class="form-grid" id="cotForm" novalidate autocomplete="on">
            ${campo('nombre', 'Nombre completo', 'text', 'autocomplete="name" maxlength="80" required')}
            ${campo('negocio', 'Nombre del negocio <small>(opcional)</small>', 'text', 'autocomplete="organization" maxlength="100"')}
            ${campo('telefono', 'Teléfono / WhatsApp', 'tel', 'autocomplete="tel" inputmode="tel" maxlength="20" required')}
            ${campo('email', 'Correo electrónico <small>(opcional)</small>', 'email', 'autocomplete="email" maxlength="120"')}
            ${campo('observaciones', 'Observaciones <small>(opcional)</small>', 'textarea', 'placeholder="Cuéntanos sobre tu negocio, fechas o detalles importantes."', true)}
          </form>
        </div>
        <aside class="cot-resumen" id="cotResumen" aria-label="Resumen de tu cotización"></aside>
      </div></section>
      <div class="cot-barra" id="cotBarra"><div><small>TOTAL ESTIMADO</small><strong id="barraTotal">$0</strong></div><button class="btn btn-lima" type="button" id="barraVer">Ver resumen <span class="flecha">↓</span></button></div>`;
  };
  const pctMod = (k) => { const p = Number(((cat().config || {}).descuentos || {})[k]) || 0; return p ? ` <b style="color:inherit">· ${p}% de descuento</b>` : ''; };
  function panelCot() {
    if (S.tabCot === '_paquetes') {
      return `<div class="cot-panel-cab"><h3>Paquetes mensuales</h3><p>Un punto de partida con precio preferencial. Puedes sumar servicios adicionales.</p></div>` +
        cat().paquetes.map((p) => `<div class="cot-fila ${cantidad('paquete', p.id) ? 'en-carrito' : ''}"><div class="txt"><h4>${esc(p.nombre)} ${p.destacado ? '<span class="paq-etq" style="margin-left:6px;background:var(--lima)">★</span>' : ''}</h4><p>${esc((p.incluye || []).map((x) => x.texto).filter(Boolean).join(' · ') || p.descripcion)}</p></div>
          <div class="pu">${$d(p.precio)}<small>POR ${p.periodicidad === 'mensual' ? 'MES' : esc((p.periodicidad || 'paquete').toUpperCase())}</small></div><div class="control" data-ctl="paquete:${esc(p.id)}">${control('paquete', p.id)}</div></div>`).join('');
    }
    const c = cat().categorias.find((x) => x.id === S.tabCot) || {};
    const servs = cat().servicios.filter((s) => s.categoria === S.tabCot);
    return `<div class="cot-panel-cab"><h3>${esc(c.nombre)}</h3><p>${esc(c.descripcion)}</p></div>` + servs.map((s) => `<div class="cot-fila ${cantidad('servicio', s.id) ? 'en-carrito' : ''}"><div class="txt"><h4>${esc(s.nombre)}</h4><p>${esc(s.descripcion)}</p></div>
      <div class="pu">${s.desde ? '<small>DESDE</small>' : ''}${$d(s.precio)}<small>POR ${esc((s.unidad || 'unidad').toUpperCase())}</small></div><div class="control" data-ctl="servicio:${esc(s.id)}">${control('servicio', s.id)}</div></div>`).join('');
  }
  function pintarResumen() {
    const r = $('#cotResumen'); if (!r) return;
    const cot = calc(), vacio = !cot.items.length;
    r.innerHTML = `<div class="res-cab"><div><span class="mono">Tu propuesta</span><h2>Resumen</h2><div class="res-mod">${esc(cot.modalidadNombre)}</div></div><span class="mono">${cot.items.length} ${cot.items.length === 1 ? 'servicio' : 'servicios'}</span></div>
      ${vacio ? '<div class="res-vacio">Agrega servicios o un paquete para ver tu total.</div>' : `<div class="res-cols"><span>Servicio · cantidad × precio unitario</span><span>Subtotal</span></div><div class="res-items">${cot.items.map((i) => `
        <div class="res-item"><div class="nom">${esc(i.nombre)}<small>${esc(i.categoria)}</small></div><div class="sub">${$d(i.subtotal)}</div>
        <div class="det"><span class="mini-cant"><button type="button" data-menos="${i.tipo}:${esc(i.id)}" aria-label="Quitar uno de ${esc(i.nombre)}">−</button><span>${i.cantidad}</span><button type="button" data-mas="${i.tipo}:${esc(i.id)}" aria-label="Agregar uno de ${esc(i.nombre)}">+</button></span>
        <span>× ${i.desde ? 'desde ' : ''}${$d(i.precio)}</span><button class="quitar" type="button" data-quitar="${i.tipo}:${esc(i.id)}" aria-label="Eliminar ${esc(i.nombre)}">×</button></div></div>`).join('')}</div>`}
      <div class="res-tot"><div><span>Subtotal</span><span>${$d(cot.subtotal)}</span></div>
        ${cot.descuento ? `<div><span>Descuento ${esc(cot.modalidadNombre.toLowerCase())} (${cot.descuentoPct}%)</span><span>−${$d(cot.descuento)}</span></div>` : ''}
        <div class="total"><span>Total estimado</span><strong>${$d(cot.total)} <small>MXN</small></strong></div></div>
      <div class="res-btns"><button class="btn btn-blanco" type="button" id="btnGuardar" ${vacio ? 'disabled' : ''}><span>Guardar cotización</span> <span class="flecha">↓</span></button>
        <button class="btn btn-lima" type="button" id="btnWhatsapp" ${vacio ? 'disabled' : ''}><span>Enviar por WhatsApp</span> ${ICO.wa.replace('<svg', '<svg width="18" height="18"')}</button></div>
      <div class="estado-precios" id="estadoPrecios"></div>
      ${vacio ? '' : '<button class="limpiar" type="button" id="btnLimpiar">Limpiar cotización</button>'}
      <p class="res-legal">${esc(cat().config.notaCotizacion || '')}</p>`;
    $('#btnGuardar').onclick = () => enviar('guardar');
    $('#btnWhatsapp').onclick = () => enviar('whatsapp');
    const l = $('#btnLimpiar'); if (l) l.onclick = async () => { if (await N.confirmar('¿Limpiar cotización?', 'Se quitarán todos los servicios seleccionados.', 'Limpiar')) { S.carrito = []; guardarCot(); refrescarCarrito(); } };
    const bt = $('#barraTotal'); if (bt) bt.textContent = $d(cot.total);
    actualizarEstadoPrecios();
  }
  function actualizarEstadoPrecios() {
    const e = $('#estadoPrecios'); if (!e) return;
    if (!N.API) { e.textContent = 'Modo de vista previa: el servidor aún no está conectado.'; e.className = 'estado-precios cargando'; return; }
    e.className = 'estado-precios' + (S.vivo ? '' : ' cargando');
    e.textContent = S.vivo ? 'Precios actualizados' : S.errorVivo ? 'No pudimos actualizar los precios. Revisa tu conexión.' : 'Actualizando precios…';
  }
  function iniciarCotizador() {
    document.body.classList.add('en-cotizador');
    $$('[data-mod]').forEach((b) => b.onclick = () => { S.modalidad = b.dataset.mod; guardarCot(); $$('[data-mod]').forEach((x) => x.setAttribute('aria-checked', String(x === b))); pintarResumen(); });
    $$('[data-tab]').forEach((b) => b.onclick = () => {
      S.tabCot = b.dataset.tab; $$('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      const p = $('#cotPanel'); p.innerHTML = panelCot(); p.animate && !N.reducirMovimiento() && p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
      b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    });
    const sel = $('[data-tab][aria-selected=true]'); if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' });
    $('#cotForm').addEventListener('input', (e) => { S.cliente[e.target.name] = e.target.value; guardarCot(); e.target.closest('.campo').classList.remove('error'); });
    $('#cotForm').addEventListener('submit', (e) => e.preventDefault());
    $('#barraVer').onclick = () => $('#cotResumen').scrollIntoView({ behavior: N.reducirMovimiento() ? 'auto' : 'smooth', block: 'start' });
    const barra = $('#cotBarra');
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => barra.classList.toggle('in', !e.isIntersecting && S.carrito.length > 0), { threshold: 0.05 }).observe($('#cotResumen'));
    refrescarCarrito();
  }
  function validar() {
    const c = S.cliente, errores = [];
    const marca = (id, msg) => { const el = $(`[data-campo="${id}"]`); el.classList.add('error'); el.querySelector('.err').textContent = msg; errores.push(el); };
    $$('.campo').forEach((el) => el.classList.remove('error'));
    if (String(c.nombre || '').trim().length < 2) marca('nombre', 'Escribe tu nombre.');
    if (String(c.telefono || '').replace(/\D/g, '').length < 10) marca('telefono', 'Escribe un teléfono de 10 dígitos.');
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) marca('email', 'Revisa tu correo electrónico.');
    if (errores.length) { errores[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => errores[0].querySelector('input,textarea').focus({ preventScroll: true }), 350); N.toast('Completa tus datos para continuar.', 'error'); }
    return !errores.length;
  }
  async function enviar(modo) {
    const cot = calc();
    if (!cot.items.length) return N.toast('Agrega al menos un servicio.', 'error');
    if (!validar()) return;
    const cliente = { nombre: S.cliente.nombre.trim(), negocio: (S.cliente.negocio || '').trim(), telefono: S.cliente.telefono.trim(), email: (S.cliente.email || '').trim(), observaciones: (S.cliente.observaciones || '').trim() };
    const numero = contacto().whatsapp;
    // Se abre la pestaña en el momento del clic (si se abre después, el navegador la bloquea).
    let ventana = null;
    if (modo === 'whatsapp') {
      try { ventana = window.open('', '_blank'); if (ventana) ventana.document.write('<!doctype html><meta name="viewport" content="width=device-width"><title>NOVA · WhatsApp</title><body style="font:16px system-ui;background:#0a0a0a;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><p>Registrando tu cotización y preparando WhatsApp…</p>'); } catch (e) { ventana = null; }
    }
    const btn = $(modo === 'whatsapp' ? '#btnWhatsapp' : '#btnGuardar');
    $$('#btnGuardar,#btnWhatsapp').forEach((b) => { b.disabled = true; });
    btn.classList.add('cargando');
    let r;
    try {
      r = await N.post('guardarCotizacion', { cliente, items: S.carrito, modalidad: S.modalidad, origen: modo });
    } catch (e) {
      if (ventana) ventana.close();
      btn.classList.remove('cargando'); $$('#btnGuardar,#btnWhatsapp').forEach((b) => { b.disabled = false; });
      return modalError(e, cliente, cot, numero, modo);
    }
    btn.classList.remove('cargando'); $$('#btnGuardar,#btnWhatsapp').forEach((b) => { b.disabled = false; });
    S.ultima = { folio: r.folio, fecha: r.fecha, cot: r.cotizacion, cliente };
    const url = N.waUrl(numero, N.mensajeWhatsapp(r.folio, cliente, r.cotizacion));
    if (modo === 'whatsapp' && ventana) { try { ventana.opener = null; ventana.location.href = url; } catch (e) { ventana = null; } }
    modalExito(modo, url, modo === 'whatsapp' && !ventana);
  }
  function modalExito(modo, url, abrirManual) {
    const u = S.ultima;
    const m = N.modal(`<div class="exito-ico" aria-hidden="true">✓</div>
      <h3>${modo === 'whatsapp' ? 'Cotización registrada' : 'Cotización guardada'}</h3>
      <div class="folio">${esc(u.folio)}</div>
      <p>${modo === 'whatsapp' ? (abrirManual ? 'Tu cotización quedó registrada. Toca el botón para abrir WhatsApp con el mensaje listo y envíalo.' : 'Abrimos WhatsApp con tu mensaje listo. Solo confirma y presiona enviar.') : 'Guardamos tu cotización. Conserva tu folio: con él te daremos seguimiento.'}</p>
      <p><b style="color:var(--negro)">Total estimado: ${$d(u.cot.total)} MXN</b></p>
      <div class="acciones" style="display:flex;flex-wrap:wrap;gap:10px">
        <button class="btn" type="button" data-pdf><span>Descargar PDF</span> <span class="flecha">↓</span></button>
        <a class="btn btn-lima" href="${esc(url)}" target="_blank" rel="noopener">${modo === 'whatsapp' ? (abrirManual ? 'Abrir WhatsApp' : 'Abrir WhatsApp de nuevo') : 'Enviar por WhatsApp'}</a>
        <button class="btn btn-linea" type="button" data-nueva>Nueva cotización</button></div>`, { titulo: 'Cotización ' + u.folio });
    m.el.querySelector('[data-pdf]').onclick = async (e) => {
      const b = e.currentTarget; b.classList.add('cargando');
      try { N.descargar(await N.pdfCotizacion(datosPdf()), u.folio + '-NOVA-Social-Media.pdf'); } catch (err) { N.toast('No se pudo generar el PDF: ' + err.message, 'error'); }
      b.classList.remove('cargando');
    };
    m.el.querySelector('[data-nueva]').onclick = () => { S.carrito = []; S.ultima = null; guardarCot(); m.cerrar(); refrescarCarrito(); scrollTo({ top: 0 }); };
  }
  function datosPdf() {
    const u = S.ultima, c = contacto();
    return { folio: u.folio, fecha: u.fecha, estado: 'Nueva', cliente: u.cliente, cot: u.cot, vigenciaDias: cat().config.vigenciaDias, nota: cat().config.notaCotizacion,
      contacto: ['NOVA Social Media', c.telefono ? 'WhatsApp ' + c.telefono : '', c.email, c.facebook ? 'facebook.com/NOVA Social Media' : ''].filter(Boolean).join('  ·  ') };
  }
  function modalError(e, cliente, cot, numero, modo) {
    const m = N.modal(`<div class="exito-ico mal" aria-hidden="true">!</div><h3>No pudimos registrar tu cotización</h3>
      <p>${esc(e.message)}</p><p><b style="color:var(--negro)">Tu cotización NO quedó guardada.</b> Tu selección sigue aquí: puedes intentarlo de nuevo en un momento.</p>
      <div class="acciones" style="display:flex;flex-wrap:wrap;gap:10px"><button class="btn btn-lima" type="button" data-re>Reintentar</button>
      ${numero ? `<a class="btn btn-linea" href="${esc(N.waUrl(numero, N.mensajeWhatsapp('', cliente, cot)))}" target="_blank" rel="noopener">Escribir por WhatsApp sin folio</a>` : ''}</div>`, { clase: 'modal-chico' });
    m.el.querySelector('[data-re]').onclick = () => { m.cerrar(); setTimeout(() => enviar(modo), 300); };
  }

  // ---------------- portafolio
  V.portafolio = function (catId) {
    const P = port(), s = sitio().portafolio || {};
    const conContenido = P.categorias.filter((c) => P.galerias.some((g) => g.categoria === c.id) || (P.sueltos || []).some((id) => P.medios[id] && P.medios[id].categoria === c.id));
    if (catId && !conContenido.some((c) => c.id === catId)) catId = '';
    const gals = P.galerias.filter((g) => !catId || g.categoria === catId);
    const sueltos = (P.sueltos || []).map((id) => P.medios[id]).filter((m) => m && (!catId || m.categoria === catId));
    S.listas = S.listas || {}; S.listas.sueltos = sueltos;
    const nomCat = (id) => (P.categorias.find((c) => c.id === id) || {}).nombre || '';
    const vacio = !gals.length && !sueltos.length;
    return cabPagina(catId ? `<a href="#/">Inicio</a> / <a href="#/portafolio">${esc(nombreSeccion('portafolio'))}</a> / <span>${esc(nomCat(catId))}</span>` : '', nombreSeccion('portafolio'), catId ? esc(nomCat(catId)) : tituloAcento(s.titulo ? s.titulo + '.' : 'Portafolio.'), s.texto) +
      `<section class="seccion compacta"><div class="cont">
        ${conContenido.length ? `<div class="port-chips" role="tablist" aria-label="Categorías del portafolio"><a class="chip ${!catId ? 'activo' : ''}" role="tab" aria-selected="${!catId}" href="#/portafolio" style="display:inline-flex;align-items:center">Todo</a>${conContenido.map((c) => `<a class="chip ${catId === c.id ? 'activo' : ''}" role="tab" aria-selected="${catId === c.id}" href="#/portafolio/${esc(c.id)}" style="display:inline-flex;align-items:center">${esc(c.nombre)}</a>`).join('')}</div>` : ''}
        ${vacio ? `<div class="vacio"><h3>Estamos preparando nuestro portafolio</h3><p>Muy pronto verás aquí nuestros proyectos de diseño, fotografía y video.</p><p style="margin-top:20px"><a class="btn btn-lima" href="#/cotizador">Cotiza tu proyecto</a></p></div>` : ''}
        ${gals.length ? `<h2 class="rv" style="font-size:clamp(26px,3vw,36px);margin-bottom:20px">Galerías</h2><div class="gals">${gals.map((g, i) => {
          const portada = P.medios[g.portada] || P.medios[g.items[0]];
          return `<a class="gal-card rv" style="--d:${i % 3}" href="#/galeria/${esc(g.id)}"><div class="encuadre">${N.imgMedio(portada, 900)}</div>
          <div class="gal-info"><small>${esc(nomCat(g.categoria))}</small><h3>${esc(g.nombre)}</h3><span>${g.items.length} ${g.items.length === 1 ? 'pieza' : 'piezas'} · Ver galería →</span></div></a>`; }).join('')}</div>` : ''}
        ${sueltos.length ? `<h2 class="rv" style="font-size:clamp(26px,3vw,36px);margin:${gals.length ? '64px' : '0'} 0 20px">Trabajos</h2><div class="muro">${sueltos.map((m, i) => pieza(m, 'sueltos', i, 900)).join('')}</div>` : ''}
      </div></section>` + bloqueCta();
  };
  V.galeria = function (id) {
    const P = port(), gi = P.galerias.findIndex((g) => g.id === id);
    if (gi < 0) return null;
    const g = P.galerias[gi], items = g.items.map((x) => P.medios[x]).filter(Boolean);
    S.listas = S.listas || {}; S.listas.galeria = items;
    const nomCat = (P.categorias.find((c) => c.id === g.categoria) || {}).nombre || '';
    const ant = P.galerias[gi - 1], sig = P.galerias[gi + 1];
    const portada = P.medios[g.portada] || items[0];
    let cuerpo;
    if (g.formato === 'carrusel') cuerpo = carrusel('carrusel-gal', items.map((m, i) => pieza(m, 'galeria', i, 1400)).join(''));
    else if (g.formato === 'cuadricula') cuerpo = `<div class="cuadricula">${items.map((m, i) => pieza(m, 'galeria', i, 900)).join('')}</div>`;
    else if (g.formato === 'editorial') cuerpo = `<div class="editorial">${items.map((m, i) => pieza(m, 'galeria', i, 1600)).join('')}</div>`;
    else cuerpo = `<div class="muro">${items.map((m, i) => pieza(m, 'galeria', i, 1000)).join('')}</div>`;
    return `<header class="cab-pagina"><div class="cont"><nav class="migas" aria-label="Ruta"><a href="#/portafolio">${esc(nombreSeccion('portafolio'))}</a> / <a href="#/portafolio/${esc(g.categoria)}">${esc(nomCat)}</a> / <span>${esc(g.nombre)}</span></nav>
      <div class="gal-cab"><div><span class="eyebrow claro rv">${esc(nomCat)}</span><h1 class="rv" style="--d:1">${esc(g.nombre)}</h1><p class="cuenta rv" style="--d:2">${items.length} ${items.length === 1 ? 'pieza' : 'piezas'}</p></div>
      ${g.descripcion ? `<div class="rv" style="--d:2;color:var(--gris2);font-size:17px">${N.parrafos(g.descripcion)}</div>` : ''}</div>
      ${portada && g.formato !== 'carrusel' ? `<div class="gal-portada rv" style="--d:3"><div class="encuadre">${N.imgMedio(portada, 2000)}</div></div>` : ''}</div></header>
      <section class="seccion compacta"><div class="cont">${cuerpo}
        <nav class="nav-cats" aria-label="Otras galerías">${ant ? `<a href="#/galeria/${esc(ant.id)}"><small>← Galería anterior</small>${esc(ant.nombre)}</a>` : `<a href="#/portafolio"><small>← Volver</small>${esc(nombreSeccion('portafolio'))}</a>`}${sig ? `<a class="sig" href="#/galeria/${esc(sig.id)}"><small>Siguiente galería →</small>${esc(sig.nombre)}</a>` : ''}</nav></div></section>` + bloqueCta();
  };

  // visor ampliado con deslizamiento, flechas y teclado
  document.addEventListener('click', (e) => { const p = e.target.closest('[data-visor]'); if (p) abrirVisor(S.listas[p.dataset.visor] || [], Number(p.dataset.i)); });
  function abrirVisor(lista, i) {
    if (!lista.length) return;
    const v = document.createElement('div');
    v.className = 'visor'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Visor del portafolio');
    v.innerHTML = `<div class="visor-cab"><span class="cuenta"></span><button class="visor-x" type="button" aria-label="Cerrar">×</button></div>
      <div class="visor-esc"><div class="visor-medio"></div>${lista.length > 1 ? '<button class="visor-nav visor-ant" type="button" aria-label="Anterior">←</button><button class="visor-nav visor-sig" type="button" aria-label="Siguiente">→</button>' : ''}</div><div class="visor-pie"></div>`;
    document.body.appendChild(v); document.body.classList.add('con-modal');
    const previo = document.activeElement;
    const mostrar = () => {
      const m = lista[i];
      $('.cuenta', v).textContent = String(i + 1).padStart(2, '0') + ' / ' + String(lista.length).padStart(2, '0');
      let html;
      if (m.tipo === 'video') html = N.videoNativo ? `<video src="${esc(N.urlVideo(m.fileId))}" controls autoplay playsinline></video>` : `<iframe class="${m.ancho > m.alto ? 'horizontal' : ''}" src="${esc(N.urlVideo(m.fileId))}" allow="autoplay; fullscreen" allowfullscreen title="${esc(m.titulo || 'Video')}"></iframe>`;
      else html = `<img src="${esc(N.urlArchivo(m.fileId, 2400))}" alt="${esc(m.titulo || '')}" referrerpolicy="no-referrer">`;
      $('.visor-medio', v).innerHTML = html;
      $('.visor-pie', v).innerHTML = (m.titulo ? `<h4>${esc(m.titulo)}</h4>` : '') + (m.descripcion ? `<p>${esc(m.descripcion)}</p>` : '');
      // precarga de la siguiente fotografía
      const sig = lista[(i + 1) % lista.length]; if (sig && sig.tipo !== 'video') { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = N.urlArchivo(sig.fileId, 2400); }
    };
    const ir = (d) => { i = (i + d + lista.length) % lista.length; mostrar(); };
    const cerrar = () => { v.classList.remove('in'); document.removeEventListener('keydown', tecla); setTimeout(() => { v.remove(); if (!document.querySelector('.modal-fondo,.visor')) document.body.classList.remove('con-modal'); if (previo) previo.focus(); }, 280); };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(); if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1); };
    document.addEventListener('keydown', tecla);
    $('.visor-x', v).onclick = cerrar;
    if (lista.length > 1) { $('.visor-ant', v).onclick = () => ir(-1); $('.visor-sig', v).onclick = () => ir(1); }
    let x0 = null;
    const esc2 = $('.visor-esc', v);
    esc2.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    esc2.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50 && lista.length > 1) ir(e.clientX < x0 ? 1 : -1); x0 = null; });
    esc2.addEventListener('click', (e) => { if (e.target === esc2) cerrar(); });
    mostrar();
    requestAnimationFrame(() => { v.classList.add('in'); $('.visor-x', v).focus(); });
  }

  // ---------------- nosotros y contacto
  V.nosotros = function () {
    const n = sitio().nosotros || {};
    return cabPagina('', nombreSeccion('nosotros'), esc(n.titulo || 'Nosotros'), '') +
      `<section class="seccion"><div class="cont nos-grid"><div class="nos-txt rv">${N.parrafos(n.texto)}<div class="acciones" style="margin-top:30px"><a class="btn btn-lima" href="#/cotizador">Trabajemos juntos <span class="flecha">↗</span></a><a class="btn btn-linea" href="#/contacto">Contacto</a></div></div>
        ${n.imagen ? `<div class="nos-img rv" style="--d:1"><div class="encuadre">${imgRef(n.imagen, 1200, n.titulo)}</div></div>` : `<div class="nos-logo rv" style="--d:1"><img src="assets/logo-nova.webp" alt="NOVA Social Media" loading="lazy"></div>`}</div></section>
      ${(n.valores || []).length ? `<section class="seccion oscuro"><div class="cont">${titular('Cómo trabajamos', tituloAcento('Lo que nos mueve. Cada proyecto.'), '')}<div class="valores">${n.valores.map((v, i) => `<div class="valor rv" style="--d:${i}"><b>${String(i + 1).padStart(2, '0')}</b><h3>${esc(v.titulo)}</h3><p>${esc(v.texto)}</p></div>`).join('')}</div></div></section>` : ''}` + bloqueFaq();
  };
  V.contacto = function () {
    const c = contacto();
    return cabPagina('', nombreSeccion('contacto'), tituloAcento(c.titulo), c.texto) +
      `<section class="seccion oscuro" style="padding-top:0"><div class="cont"><div class="contacto-grid">${tarjetasContacto()}</div></div></section>` + bloqueCta();
  };

  // ------------------------------------------------------------ navegación
  const RUTAS = [
    [/^\/?$/, () => V.inicio(), 'inicio'],
    [/^\/servicios\/?$/, () => V.servicios(), 'servicios'],
    [/^\/servicios\/([\w-]+)$/, (m) => V.categoria(m[1]), 'servicios'],
    [/^\/paquetes\/?$/, () => V.paquetes(), 'paquetes'],
    [/^\/cotizador\/?$/, () => V.cotizador(), 'cotizador'],
    [/^\/portafolio\/?$/, () => V.portafolio(''), 'portafolio'],
    [/^\/portafolio\/([\w-]+)$/, (m) => V.portafolio(m[1]), 'portafolio'],
    [/^\/galeria\/([\w-]+)$/, (m) => V.galeria(m[1]), 'portafolio'],
    [/^\/nosotros\/?$/, () => V.nosotros(), 'nosotros'],
    [/^\/contacto\/?$/, () => V.contacto(), 'contacto']
  ];
  let rutaActual = null;
  const TITULOS = { inicio: '', servicios: 'Servicios', paquetes: 'Paquetes', cotizador: 'Personaliza tu paquete', portafolio: 'Portafolio', nosotros: 'Nosotros', contacto: 'Contacto' };
  let observador = null;
  function router(conservarScroll) {
    const ruta = (location.hash || '#/').slice(1) || '/';
    let html = null, sec = 'inicio';
    for (const [re, fn, s] of RUTAS) { const m = ruta.match(re); if (m) { sec = s; if (s === 'inicio' || visible(s)) html = fn(m); break; } }
    if (html == null) { if (ruta !== '/') { location.replace('#/'); return; } html = V.inicio(); sec = 'inicio'; }
    const y = scrollY, mismo = rutaActual === ruta;
    document.body.classList.remove('en-cotizador');
    vista.innerHTML = `<div class="pagina">${html}</div>`;
    rutaActual = ruta;
    $$('[data-sec]').forEach((a) => a.classList.toggle('activo', a.dataset.sec === sec && sec !== 'inicio'));
    document.title = (TITULOS[sec] ? TITULOS[sec] + ' · ' : '') + 'NOVA Social Media' + (sec === 'inicio' ? ' | Diseño y contenido para marcas' : '');
    if (sec === 'cotizador') iniciarCotizador();
    activarCarruseles(vista);
    // aparición al desplazarse
    if (observador) observador.disconnect();
    const rvs = $$('.rv', vista);
    if ('IntersectionObserver' in window && !N.reducirMovimiento()) {
      observador = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); observador.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      rvs.forEach((el) => observador.observe(el));
    } else rvs.forEach((el) => el.classList.add('in'));
    if (conservarScroll && mismo) { scrollTo(0, y); rvs.forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }); }
    else { scrollTo(0, 0); if (!conservarScroll) vista.focus({ preventScroll: true }); }
  }
  window.addEventListener('hashchange', () => router(false));

  pintarMarco();
  router(true);
  if (N.API) cargarVivo();
  N.sitio = { S, router };
})(window.NOVA);
