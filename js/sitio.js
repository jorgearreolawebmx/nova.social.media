// NOVA Social Media · página pública (navegación por secciones, portafolio, paquetes, servicios y cotizador)
(function (N) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = N.esc, $d = N.dinero;
  const vista = $('#vista');
  const CLAVE_CACHE = 'nova_publico_v2', CLAVE_COT = 'nova_cotizacion_v2';
  try { localStorage.removeItem('nova_publico_v1'); localStorage.removeItem('nova_cotizacion_v1'); } catch (e) { /* nada */ }

  // ------------------------------------------------------------ datos
  // modo del cotizador: 'paquete' (solo un paquete), 'agregar' (paquete + servicios) o 'cero' (a la medida)
  const S = { d: null, vivo: false, carrito: [], modo: null, acepta: false, cliente: {}, ultima: null };
  function desdeDefaults() {
    const D = window.NOVA_DEFAULTS, cat = D.catalogo, act = cat.categorias.filter((c) => c.activa !== false).map((c) => c.id);
    return { version: 'base', catalogo: { categorias: cat.categorias.filter((c) => c.activa !== false), servicios: cat.servicios.filter((s) => s.activo !== false && act.includes(s.categoria)), paquetes: cat.paquetes.filter((p) => p.activo !== false), config: cat.config },
      sitio: D.sitio, portafolio: { categorias: D.portafolio.categorias.filter((c) => c.activa !== false), galerias: [], medios: {}, sueltos: [] } };
  }
  try { const c = JSON.parse(localStorage.getItem(CLAVE_CACHE) || 'null'); if (c && c.catalogo && c.sitio && c.catalogo.config) S.d = c; } catch (e) { /* sin caché */ }
  if (!S.d) S.d = desdeDefaults();
  try { const g = JSON.parse(localStorage.getItem(CLAVE_COT) || 'null'); if (g) { S.carrito = g.carrito || []; S.modo = g.modo || null; S.cliente = g.cliente || {}; } } catch (e) { /* nada */ }
  const guardarCot = () => { try { localStorage.setItem(CLAVE_COT, JSON.stringify({ carrito: S.carrito, modo: S.modo, cliente: S.cliente })); } catch (e) { /* nada */ } };

  const cat = () => S.d.catalogo;
  const sitio = () => S.d.sitio;
  const port = () => S.d.portafolio;
  const contacto = () => sitio().contacto || {};
  const conf = () => cat().config || {};
  const visible = (id) => { const s = (sitio().secciones || []).find((x) => x.id === id); return !s || s.visible !== false; };
  const nombreSeccion = (id) => ((sitio().secciones || []).find((x) => x.id === id) || {}).nombre || id;
  const servicio = (id) => cat().servicios.find((s) => s.id === id);
  const paqueteDe = (id) => cat().paquetes.find((p) => p.id === id);
  const precioRed = () => (servicio('red-adicional') || {}).precio;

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
  const paqueteElegido = () => { const it = S.carrito.find((x) => x.tipo === 'paquete'); return it ? paqueteDe(it.id) : null; };
  const esRed = (id) => (servicio(id) || {}).requiere === 'base';
  /** Lo que realmente se cotiza según el modo elegido (lo oculto en otro modo se conserva, pero no se cobra). */
  function carritoEfectivo() {
    if (S.modo === 'paquete') return S.carrito.filter((x) => x.tipo === 'paquete' || esRed(x.id));
    if (S.modo === 'cero') return S.carrito.filter((x) => x.tipo !== 'paquete');
    return S.carrito.slice();
  }
  function fijarCantidad(tipo, id, n) {
    const s = tipo === 'servicio' ? servicio(id) : null;
    const max = tipo === 'paquete' ? 1 : (s && s.requiere === 'base' ? 10 : 999);
    n = Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
    if (tipo === 'paquete' && n > 0) S.carrito = S.carrito.filter((x) => x.tipo !== 'paquete'); // un solo paquete
    if (s && s.grupo && n > 0) S.carrito = S.carrito.filter((x) => x.tipo !== 'servicio' || x.id === id || (servicio(x.id) || {}).grupo !== s.grupo); // gestión 15 o 30
    const i = S.carrito.findIndex((x) => x.tipo === tipo && x.id === id);
    if (n === 0) { if (i >= 0) S.carrito.splice(i, 1); }
    else if (i >= 0) S.carrito[i].cantidad = n;
    else S.carrito.push({ tipo, id, cantidad: n });
    // Si se agrega algo que el modo actual ocultaría, el modo se ajusta para que se vea y se cobre.
    if (n > 0 && tipo === 'servicio' && !esRed(id) && (S.modo === 'paquete' || !S.modo)) S.modo = paqueteElegido() ? 'agregar' : 'cero';
    if (n > 0 && tipo === 'paquete' && (S.modo === 'cero' || !S.modo)) S.modo = S.carrito.some((x) => x.tipo === 'servicio' && !esRed(x.id)) ? 'agregar' : 'paquete';
    guardarCot();
    refrescarCarrito();
  }
  const calc = () => N.calcular(carritoEfectivo(), cat(), { inversionPublicitaria: S.cliente.inversion });

  function control(tipo, id) {
    const p = paqueteElegido();
    if (tipo === 'servicio' && p && (p.bloquea || []).includes(id) && S.modo !== 'cero') return `<span class="incluido">Incluido en ${esc(p.nombre)}</span>`;
    const n = cantidad(tipo, id);
    if (!n) return `<button class="btn btn-linea agregar" type="button" data-mas="${tipo}:${id}">Agregar <span aria-hidden="true">+</span></button>`;
    if (tipo === 'paquete' || (servicio(id) || {}).grupo) return `<button class="btn agregado" type="button" data-quitar="${tipo}:${id}" aria-label="Quitar">✓ Agregado</button>`;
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
      const fila = el.closest('.serv,.cot-fila,.ad-fila');
      if (fila) fila.classList.toggle('en-carrito', n > 0);
    });
    $$('[data-opc-paq]').forEach((el) => el.setAttribute('aria-checked', String(cantidad('paquete', el.dataset.opcPaq) > 0)));
    $$('[data-acc-cuenta]').forEach((el) => {
      const n = S.carrito.filter((x) => x.tipo === 'servicio' && (servicio(x.id) || {}).categoria === el.dataset.accCuenta).length;
      el.textContent = n || ''; el.hidden = !n;
    });
    pintarCotizador();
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
      const item = tipo === 'paquete' ? paqueteDe(id) : servicio(id);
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
  /** Accesos de contacto como íconos compactos (WhatsApp, Facebook, llamada, correo, Instagram, TikTok). */
  function canales() {
    const c = contacto(), r = [];
    if (c.whatsapp) r.push({ k: 'wa', et: 'WhatsApp', url: N.waUrl(c.whatsapp, c.mensajeWhatsapp), ext: true });
    if (c.facebook) r.push({ k: 'fb', et: 'Facebook', url: c.facebook, ext: true });
    if (c.telefono || c.whatsapp) r.push({ k: 'tel', et: 'Llamar', url: 'tel:+' + N.telefonoWa(c.whatsapp || c.telefono) });
    if (c.email) r.push({ k: 'mail', et: 'Correo', url: 'mailto:' + c.email });
    if (c.instagram) r.push({ k: 'ig', et: 'Instagram', url: c.instagram, ext: true });
    if (c.tiktok) r.push({ k: 'tt', et: 'TikTok', url: c.tiktok, ext: true });
    return r;
  }
  const iconosContacto = (clase) => `<div class="iconos ${clase || ''}">${canales().map((x) => `<a class="ic ic-${x.k}" href="${esc(x.url)}" ${x.ext ? 'target="_blank" rel="noopener"' : ''} aria-label="${esc(x.et)}" title="${esc(x.et)}"><span class="ico">${ICO[x.k]}</span><small>${esc(x.et)}</small></a>`).join('')}</div>`;
  function pintarMarco() {
    const s = sitio(), c = contacto(), secs = seccionesVisibles();
    $('#anuncio').innerHTML = esc(s.anuncio || '').replace(/·/g, '<b>·</b>');
    $('#nav').innerHTML = secs.map((x) => `<a href="${RUTA[x.id]}" data-sec="${x.id}">${esc(x.nombre)}</a>`).join('');
    $('.menu-movil-nav').innerHTML = secs.map((x, i) => `<a href="${RUTA[x.id]}" data-sec="${x.id}" style="transition-delay:${60 + i * 45}ms"><small>${String(i + 1).padStart(2, '0')}</small>${esc(x.nombre)}</a>`).join('');
    $('.menu-movil-pie').innerHTML = iconosContacto('claro');
    const wa = $('#waFlotante');
    wa.hidden = !c.whatsapp;
    wa.href = N.waUrl(c.whatsapp, c.mensajeWhatsapp);
    const f = s.footer || {};
    $('#pie').innerHTML = `<div class="cont">
      <div class="pie-grid">
        <div class="pie-marca"><a href="#/" aria-label="Inicio"><img src="assets/logo-nova.webp" alt="NOVA Social Media" loading="lazy"></a><p>${esc(f.texto || '')}</p></div>
        <div><h4>Navegación</h4><nav class="pie-nav">${secs.map((x) => `<a href="${RUTA[x.id]}">${esc(x.nombre)}</a>`).join('')}</nav></div>
        <div><h4>Pide información</h4>${iconosContacto('claro')}
          ${c.ubicacion ? `<p class="mono" style="margin-top:18px;color:var(--gris2)">${esc(c.ubicacion)}</p>` : ''}</div>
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
  const unidadTxt = (s) => s.cobro === 'mensual' ? 'Mensual' : 'Pago único';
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

  // ---------------- paquetes
  const compromisoTxt = (p) => p.compromisoMeses ? `Contratación mínima de ${p.compromisoMeses} meses · equivale a ${$d(p.precio * p.compromisoMeses)} MXN` : '';
  function tarjetaPaquete(p, i) {
    const lis = (p.incluye || []).map((x) => x.texto).filter(Boolean);
    const corta = lis.slice(0, p.destacado ? 6 : 5);
    const red = p.redAdicional !== false && precioRed();
    return `<article class="paq rv ${p.destacado ? 'dest' : ''}" style="--d:${i % 3}">
      <div class="paq-top"><span class="paq-etq">${esc(p.etiqueta || (p.destacado ? 'Destacado' : 'Paquete'))}</span><span class="paq-tipo">${esc(p.tipo || '')}</span></div>
      ${p.imagen ? `<div class="paq-img encuadre">${imgRef(p.imagen, 900, p.nombre)}</div>` : ''}
      <h3>${esc(p.nombre)}</h3><p class="paq-desc">${esc(p.descripcion)}</p>
      ${(p.pilares || []).length ? `<div class="pilares">${p.pilares.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
      <div class="paq-precio"><strong>${$d(p.precio)}</strong><span>MXN / ${esc(p.periodicidad === 'mensual' ? 'mes' : p.periodicidad || '')}</span></div>
      ${p.compromisoMeses ? `<p class="paq-compromiso">${esc(compromisoTxt(p))}</p>` : `<p class="paq-mes">Sin permanencia · mes a mes</p>`}
      <ul>${corta.map((l) => `<li>${esc(l)}</li>`).join('')}${lis.length > corta.length ? `<li class="mas">y ${lis.length - corta.length} más…</li>` : ''}</ul>
      ${red ? `<p class="paq-red">Red social adicional: +${$d(red)} / mes</p>` : ''}
      <div class="acciones"><button class="btn ${p.destacado ? 'btn-lima' : ''}" type="button" data-elegir="${esc(p.id)}">Elegir <span class="flecha">↗</span></button>
      <button class="btn btn-linea" type="button" data-detalle="${esc(p.id)}">Ver detalle</button></div></article>`;
  }
  function detallePaquete(p) {
    const red = p.redAdicional !== false && precioRed();
    return `<div class="paq-modal"><span class="eyebrow">${esc(p.tipo || 'Paquete')} · ${p.compromisoMeses ? 'contratación mínima ' + p.compromisoMeses + ' meses' : 'mes a mes'}</span><h3 style="margin-top:12px">${esc(p.nombre)}</h3>
      <p>${esc(p.descripcion)}</p><div class="paq-precio"><strong>${$d(p.precio)}</strong><span>MXN / ${p.periodicidad === 'mensual' ? 'mes' : esc(p.periodicidad)}</span></div>
      ${p.compromisoMeses ? `<div class="aviso-compromiso"><b>${esc(compromisoTxt(p))}</b><span>Mensualidad de ${$d(p.precio)} durante ${p.compromisoMeses} meses.</span></div>` : ''}
      <h4 style="margin-top:20px">Incluye</h4><ul class="si">${(p.incluye || []).map((x) => `<li>${esc(x.texto || x.cantidad + ' × ' + ((servicio(x.servicio) || {}).nombre || ''))}</li>`).join('')}</ul>
      ${(p.noIncluye || []).length ? `<h4>No incluye</h4><ul class="no">${p.noIncluye.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${p.condiciones ? `<h4>Condiciones</h4><p>${esc(N.textoPaquete(p.condiciones, p))}</p>` : ''}
      ${red ? `<p><b>Red social adicional: +${$d(red)} MXN al mes.</b> Adaptamos el mismo contenido a otra red; no son diseños originales nuevos.</p>` : ''}
      ${(p.bloquea || []).includes('campana') ? `<p style="font-size:13px">${esc(conf().notaPublicidad || '')}</p>` : ''}
      <p style="font-size:13px">${esc(conf().notaPaquetes || '')}</p>
      <div class="acciones" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-lima" type="button" data-elegir="${esc(p.id)}">Elegir este paquete <span class="flecha">↗</span></button><button class="btn btn-linea" type="button" data-agregar-a="${esc(p.id)}">Agregar servicios</button></div></div>`;
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-elegir],[data-agregar-a]');
    if (el) {
      const id = el.dataset.elegir || el.dataset.agregarA;
      fijarCantidad('paquete', id, 1);
      S.modo = el.dataset.agregarA ? 'agregar' : (S.carrito.some((x) => x.tipo === 'servicio' && !esRed(x.id)) ? 'agregar' : 'paquete');
      guardarCot();
      const modal = el.closest('.modal-fondo'); if (modal) { const x = modal.querySelector('.modal-x,[data-cerrar]'); if (x) x.click(); }
      if (location.hash.startsWith('#/cotizador')) router(true); else location.hash = '#/cotizador';
      N.toast((paqueteDe(id) || {}).nombre + ' agregado a tu cotización.');
    }
    const det = e.target.closest('[data-detalle]');
    if (det) {
      const p = paqueteDe(det.dataset.detalle); if (!p) return;
      N.modal(detallePaquete(p), { titulo: p.nombre });
    }
  });
  /** «¿Por qué trabajar durante seis meses?» (desplegable). */
  function bloqueSeisMeses(abierto) {
    const p = sitio().pro; if (!p || !(p.etapas || []).length) return '';
    return `<details class="seis rv" ${abierto ? 'open' : ''}><summary><span><small class="mono">NOVA PRO</small>${esc(p.titulo)}</span></summary>
      <div class="seis-cuerpo"><p class="seis-txt">${esc(p.texto)}</p>
      <ol class="etapas">${p.etapas.map((x, i) => `<li><b>${String(i + 1).padStart(2, '0')}</b><h4>${esc(x.titulo)}</h4><p>${esc(x.texto)}</p></li>`).join('')}</ol>
      ${p.nota ? `<p class="seis-nota">${esc(p.nota)}</p>` : ''}</div></details>`;
  }
  /** Servicios adicionales en desplegables por categoría. */
  function bloqueAdicionales(conControles) {
    const a = sitio().adicionales || {};
    return `<div class="adicionales"><div class="ad-cab"><h3>${esc(a.titulo || 'Servicios adicionales')}</h3>${a.texto ? `<p>${esc(a.texto)}</p>` : ''}</div>
      ${cat().categorias.map((c) => { const ss = cat().servicios.filter((s) => s.categoria === c.id); if (!ss.length) return '';
        return `<details class="acc"><summary><span class="acc-ico" aria-hidden="true">${esc(c.icono || '✳')}</span><span class="acc-nom">${esc(c.nombre)}<small>${ss.length} opci${ss.length === 1 ? 'ón' : 'ones'} · desde ${$d(minPrecioCat(c.id))}</small></span></summary>
        <div class="acc-cuerpo">${ss.map((s) => filaServicio(s, conControles)).join('')}${c.id === 'publicidad' ? `<p class="ad-nota">${esc(conf().notaPublicidad || '')}</p>` : ''}</div></details>`; }).join('')}</div>`;
  }
  function filaServicio(s, conControles) {
    return `<div class="ad-fila ${cantidad('servicio', s.id) ? 'en-carrito' : ''}"><div class="txt"><h4>${esc(s.nombre)}</h4><p>${esc(s.descripcion)}</p>
      ${(s.detalles || []).length ? `<ul class="det">${s.detalles.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div>
      <div class="pu">${s.desde ? '<small>DESDE</small>' : ''}${$d(s.precio)}<small>${esc((s.unidad || 'unidad').toUpperCase())} · ${unidadTxt(s).toUpperCase()}</small></div>
      ${conControles ? `<div class="control" data-ctl="servicio:${esc(s.id)}">${control('servicio', s.id)}</div>` : ''}</div>`;
  }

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
  // ---------------- portafolio: piezas por categoría
  function mediosDeCategoria(catId) {
    const P = port(), ids = [];
    P.galerias.filter((g) => g.categoria === catId).forEach((g) => { if (g.portada) ids.push(g.portada); g.items.forEach((x) => ids.push(x)); });
    (P.sueltos || []).forEach((id) => { if (P.medios[id] && P.medios[id].categoria === catId) ids.push(id); });
    return ids.filter((id, i, a) => a.indexOf(id) === i && P.medios[id]).map((id) => P.medios[id]);
  }
  function tarjetaPortafolio(c, i) {
    const ms = mediosDeCategoria(c.id), portada = ms.find((m) => m.tipo !== 'video') || ms[0];
    return `<a class="port-cat rv" style="--d:${i % 4}" href="#/portafolio/${esc(c.id)}">
      <div class="port-cat-img">${portada ? `<div class="encuadre">${N.imgMedio(portada, 700)}</div>` : `<span class="port-cat-n">${String(i + 1).padStart(2, '0')}</span>`}</div>
      <div class="port-cat-txt"><h3>${esc(c.nombre)}</h3><small>${ms.length ? ms.length + (ms.length === 1 ? ' pieza' : ' piezas') : 'Próximamente'} ↗</small></div></a>`;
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
        <div class="acciones rv" style="--d:4">${visible('portafolio') ? `<a class="btn btn-lima" href="#/portafolio">${esc(h.botonPrincipal || 'Ver nuestro trabajo')} <span class="flecha">↗</span></a>` : ''}
        ${visible('paquetes') ? `<a class="btn btn-blanco" href="#/paquetes">${esc(h.botonSecundario || 'Conocer paquetes')}</a>` : ''}</div>
        ${visible('cotizador') ? `<p class="hero-terciario rv" style="--d:5"><a class="enlace" href="#/cotizador">${esc(h.botonTerciario || 'Personalizar mi paquete')} →</a></p>` : ''}</div></div>
      ${N.srcRef(h.imagen) ? `<div class="cont hero-img rv"><div class="encuadre">${imgRef(h.imagen, 2000, 'NOVA Social Media').replace('loading="lazy"', 'fetchpriority="high"')}</div><span class="hero-etq"><span class="punto"></span>Ideas que se convierten en contenido</span></div>` : ''}</section>`;
    const tick = port().categorias.map((c) => esc(c.nombre.toUpperCase())).join(' <i>✳</i> ') + ' <i>✳</i> ';
    html += `<div class="ticker" aria-hidden="true"><div class="ticker-pista"><span>${tick}</span><span>${tick}</span></div></div>`;
    // Bloques en el orden configurado en el editor de página.
    seccionesVisibles().forEach((sec) => {
      if (sec.id === 'portafolio') {
        const P = port(), ids = P.galerias.flatMap((g) => g.items).concat(P.sueltos || []).filter((id, i, a) => a.indexOf(id) === i && P.medios[id]).slice(0, 12);
        S.listas = S.listas || {}; S.listas.home = ids.map((id) => P.medios[id]);
        html += `<section class="seccion oscuro"><div class="cont">${titular(sec.nombre, tituloAcento(s.portafolio && s.portafolio.titulo ? s.portafolio.titulo + '.' : 'Nuestro trabajo.'), s.portafolio && s.portafolio.texto)}
          ${carrusel('carrusel-port', P.categorias.map(tarjetaPortafolio).join(''))}
          ${ids.length ? `<h3 class="sub-oscuro rv">Trabajos recientes</h3>${carrusel('carrusel-home', ids.map((id, i) => pieza(P.medios[id], 'home', i, 800)).join(''))}` : ''}
          <p style="margin-top:26px"><a class="enlace" href="#/portafolio">Ver portafolio completo →</a></p></div></section>`;
      }
      if (sec.id === 'servicios') html += `<section class="seccion"><div class="cont">${titular(sec.nombre, tituloAcento(s.bienvenida && s.bienvenida.titulo || 'Todo lo que tu marca necesita.'), s.bienvenida && s.bienvenida.texto)}
        ${carrusel('carrusel-cats', cat().categorias.map(tarjetaCategoria).join(''))}</div></section>`;
      if (sec.id === 'paquetes' && cat().paquetes.length) html += `<section class="seccion papel"><div class="cont">${titular(sec.nombre, tituloAcento(s.paquetes && s.paquetes.titulo), s.paquetes && s.paquetes.texto)}
          <div class="paqs paqs-3">${cat().paquetes.map(tarjetaPaquete).join('')}</div>
          ${bloqueAdicionales(false)}
          <p style="margin-top:30px"><a class="enlace" href="#/paquetes">Ver paquetes y servicios a detalle →</a></p></div></section>`;
      if (sec.id === 'cotizador') html += `<section class="cta-final"><div class="cont"><div><span class="eyebrow claro rv">Cotizador NOVA</span><h2 class="rv" style="--d:1;margin-top:18px">${tituloAcento((s.cotizador && s.cotizador.titulo || 'Personaliza tu paquete') + '. A tu manera.')}</h2>
        <p class="rv" style="--d:2">${esc(s.cotizador && s.cotizador.texto)}</p></div><a class="btn btn-lima rv" style="--d:3" href="#/cotizador">${esc(h.botonTerciario || sec.nombre)} <span class="flecha">↗</span></a></div></section>
        ${visible('paquetes') && paqueteDe('pro') ? `<section class="seccion compacta"><div class="cont">${bloqueSeisMeses(false)}</div></section>` : ''}`;
      if (sec.id === 'nosotros' && s.nosotros) html += `<section class="seccion"><div class="cont nos-grid"><div class="nos-txt"><span class="eyebrow rv">${esc(sec.nombre)}</span><h2 class="rv" style="--d:1;font-size:clamp(36px,5vw,64px);margin-top:18px">${esc(s.nosotros.titulo)}</h2>
        <div class="rv" style="--d:2">${N.parrafos((s.nosotros.texto || '').split(/\n{2,}/)[0])}</div><p class="rv" style="--d:3;margin-top:26px"><a class="enlace" href="#/nosotros">Conócenos →</a></p></div>
        ${s.nosotros.imagen ? `<div class="nos-img rv"><div class="encuadre">${imgRef(s.nosotros.imagen, 1200, s.nosotros.titulo)}</div></div>` : `<div class="nos-logo rv"><img src="assets/logo-nova.webp" alt="" loading="lazy"></div>`}</div></section>`;
      if (sec.id === 'contacto') html += bloqueContacto(sec.nombre);
    });
    return html;
  };
  function bloqueContacto(nombre) {
    const c = contacto();
    return `<section class="seccion oscuro contacto-bloque"><div class="cont"><div class="contacto-compacto">
      <div><span class="eyebrow rv">${esc(nombre || 'Contacto')}</span><h2 class="rv" style="--d:1">${tituloAcento(c.titulo)}</h2>${c.texto ? `<p class="rv" style="--d:2">${esc(c.texto)}</p>` : ''}</div>
      <div class="rv" style="--d:2">${iconosContacto('claro grande')}
        ${c.ubicacion || c.horario ? `<p class="contacto-dato"><span class="ico">${ICO.pin}</span>${esc([c.ubicacion, c.horario].filter(Boolean).join(' · '))}</p>` : ''}</div></div></div></section>`;
  }
  const cabPagina = (migas, eyebrow, titulo, lead) => `<header class="cab-pagina"><div class="cont">${migas ? `<nav class="migas" aria-label="Ruta">${migas}</nav>` : ''}<span class="eyebrow claro rv">${esc(eyebrow)}</span><h1 class="rv" style="--d:1">${titulo}</h1>${lead ? `<p class="lead rv" style="--d:2">${esc(lead)}</p>` : ''}</div></header>`;

  V.servicios = function () {
    const s = sitio().servicios || {};
    return cabPagina('', nombreSeccion('servicios'), tituloAcento(s.titulo ? s.titulo + '.' : 'Lo que hacemos.'), s.texto) +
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
          <div class="serv-txt"><span class="cobro ${x.cobro === 'mensual' ? 'mensual' : ''}">${unidadTxt(x)}</span><h3>${esc(x.nombre)}</h3><p>${esc(x.descripcion)}</p>
            ${(x.detalles || []).length ? `<ul class="det">${x.detalles.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div>
          <div class="serv-precio"><strong>${x.desde ? '<small style="font-size:13px;font-weight:700">Desde </small>' : ''}${$d(x.precio)}</strong><span>POR ${esc((x.unidad || 'unidad').toUpperCase())}</span></div>
          <div class="control" data-ctl="servicio:${esc(x.id)}">${control('servicio', x.id)}</div></article>`).join('') || '<div class="vacio"><h3>Pronto</h3><p>Estamos preparando los servicios de esta categoría.</p></div>'}</div>
        ${id === 'publicidad' ? `<p class="nota">${esc(conf().notaPublicidad || '')}</p>` : ''}
        <div class="acciones" style="margin-top:28px"><a class="btn btn-lima" href="#/cotizador">Ver mi cotización <span class="flecha">↗</span></a><a class="btn btn-linea" href="#/servicios">← Todas las categorías</a></div>
        <nav class="nav-cats" aria-label="Otras categorías">${ant ? `<a href="#/servicios/${esc(ant.id)}"><small>← Anterior</small>${esc(ant.nombre)}</a>` : ''}${sig ? `<a class="sig" href="#/servicios/${esc(sig.id)}"><small>Siguiente →</small>${esc(sig.nombre)}</a>` : ''}</nav></div></section>`;
  };
  V.paquetes = function () {
    const s = sitio().paquetes || {};
    return cabPagina('', nombreSeccion('paquetes'), tituloAcento(s.titulo || 'Paquetes.'), s.texto) +
      `<section class="seccion compacta papel"><div class="cont">
        <div class="paqs paqs-3">${cat().paquetes.map(tarjetaPaquete).join('') || '<div class="vacio"><h3>Sin paquetes por ahora</h3></div>'}</div>
        <p class="nota">${esc(conf().notaPaquetes || '')}</p>
        ${paqueteDe('pro') ? `<div style="margin-top:34px">${bloqueSeisMeses(false)}</div>` : ''}
        ${bloqueAdicionales(true)}
        <p style="margin-top:26px"><a class="enlace" href="#/cotizador">¿Prefieres armarlo tú? Personaliza tu paquete →</a></p></div></section>` + bloqueFaq();
  };
  function bloqueFaq() {
    const f = sitio().faq || [];
    if (!f.length) return '';
    return `<section class="seccion"><div class="cont">${titular('Antes de contratar', tituloAcento('Resolvemos tus dudas.'), '')}<div class="faq">${f.map((q, i) => `<details class="rv" style="--d:${i % 4}"><summary>${esc(q.pregunta)}</summary><p>${esc(q.respuesta)}</p></details>`).join('')}</div></div></section>`;
  }
  const bloqueCta = () => visible('cotizador') ? `<section class="cta-final"><div class="cont"><div><span class="eyebrow claro">Cotizador</span><h2 style="margin-top:18px">${tituloAcento('¿Listo para empezar? Arma tu paquete.')}</h2></div><a class="btn btn-lima" href="#/cotizador">${esc(nombreSeccion('cotizador'))} <span class="flecha">↗</span></a></div></section>` : '';

  // ---------------- cotizador
  const MODOS = [
    { id: 'paquete', titulo: 'Elegir un paquete mensual', texto: 'NOVA DISEÑO 15, NOVA DISEÑO 30 o NOVA PRO.' },
    { id: 'agregar', titulo: 'Agregar servicios a un paquete', texto: 'Un paquete más reels, coberturas, gestión o publicidad.' },
    { id: 'cero', titulo: 'Crear una cotización desde cero', texto: 'Solo los servicios que necesitas, sin paquete.' }
  ];
  V.cotizador = function () {
    const s = sitio().cotizador || {};
    const cl = S.cliente;
    const campo = (id, et, tipo, extra, ancho) => `<div class="campo ${ancho ? 'ancho' : ''}" data-campo="${id}"><label for="c_${id}">${et}</label>
      ${tipo === 'textarea' ? `<textarea id="c_${id}" name="${id}" maxlength="1500" ${extra || ''}>${esc(cl[id] || '')}</textarea>` : `<input id="c_${id}" name="${id}" type="${tipo}" value="${esc(cl[id] || '')}" ${extra || ''}>`}<span class="err"></span></div>`;
    return cabPagina(`<a href="#/">Inicio</a> / <span>${esc(nombreSeccion('cotizador'))}</span>`, 'Cotizador NOVA', tituloAcento(s.titulo ? s.titulo + '.' : 'Personaliza tu paquete.'), s.texto) +
      `<section class="seccion compacta"><div class="cont cot-layout">
        <div class="cot-izq">
          <div class="paso"><span>01</span><div><h2>¿Qué necesitas para tu negocio?</h2><p>Elige cómo quieres armar tu cotización. Puedes cambiar de opción sin perder lo que ya elegiste.</p></div></div>
          <div class="modalidades" role="radiogroup" aria-label="Tipo de cotización">${MODOS.map((m) => `<button class="modalidad" type="button" role="radio" aria-checked="${S.modo === m.id}" data-modo="${m.id}"><b>${esc(m.titulo)}</b><small>${esc(m.texto)}</small></button>`).join('')}</div>
          <div id="cotPasos"></div>
          <div class="paso" id="pasoDatos"><span>·</span><div><h2>Tus datos</h2><p>Los usamos solo para darte seguimiento a esta cotización.</p></div></div>
          <form class="form-grid" id="cotForm" novalidate autocomplete="on">
            ${campo('nombre', 'Nombre completo', 'text', 'autocomplete="name" maxlength="80" required')}
            ${campo('negocio', 'Nombre del negocio <small>(opcional)</small>', 'text', 'autocomplete="organization" maxlength="100"')}
            ${campo('telefono', 'Teléfono / WhatsApp', 'tel', 'autocomplete="tel" inputmode="tel" maxlength="20" required')}
            ${campo('email', 'Correo electrónico <small>(opcional)</small>', 'email', 'autocomplete="email" maxlength="120"')}
            <div class="campo ancho" data-campo="inversion" id="campoInversion" hidden><label for="c_inversion">Inversión publicitaria mensual que tienes en mente <small>(opcional)</small></label>
              <input id="c_inversion" name="inversion" type="number" inputmode="decimal" min="0" step="100" value="${esc(cl.inversion || '')}" placeholder="Ej. 2000">
              <span class="ayuda">${esc(conf().notaPublicidad || '')} Este monto no se suma a tu cotización.</span><span class="err"></span></div>
            ${campo('observaciones', 'Observaciones <small>(opcional)</small>', 'textarea', 'placeholder="Cuéntanos sobre tu negocio, fechas o detalles importantes."', true)}
          </form>
        </div>
        <aside class="cot-resumen" id="cotResumen" aria-label="Resumen de tu cotización"></aside>
      </div></section>
      <div class="cot-barra" id="cotBarra"><div><small id="barraEt">TOTAL DEL PRIMER MES</small><strong id="barraTotal">$0</strong></div><button class="btn btn-lima" type="button" id="barraVer">Ver resumen <span class="flecha">↓</span></button></div>`;
  };
  /** Pasos que dependen del modo: paquete, red adicional y servicios adicionales. */
  function pasosHtml() {
    if (!S.modo) return '<p class="cot-pista">Elige una opción para empezar.</p>';
    let n = 2, html = '';
    const paso = (t, p) => `<div class="paso"><span>${String(n++).padStart(2, '0')}</span><div><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}</div></div>`;
    if (S.modo !== 'cero') {
      html += paso('Elige tu paquete', 'Un paquete por cotización. Toca «Ver detalle» para conocer el alcance completo.');
      html += `<div class="opc-paqs" role="radiogroup" aria-label="Paquete">${cat().paquetes.map((p) => `<div class="opc-paq ${p.destacado ? 'dest' : ''}" role="radio" tabindex="0" aria-checked="${cantidad('paquete', p.id) > 0}" data-opc-paq="${esc(p.id)}">
          <div class="opc-top"><b>${esc(p.nombre)}</b><span class="opc-precio">${$d(p.precio)}<small>/mes</small></span></div>
          <p>${esc((p.incluye || []).slice(0, 2).map((x) => x.texto).join(' · '))}</p>
          ${p.compromisoMeses ? `<span class="opc-comp">Mínimo ${p.compromisoMeses} meses · ${$d(p.precio * p.compromisoMeses)}</span>` : '<span class="opc-comp mes">Mes a mes</span>'}
          <button class="opc-det" type="button" data-detalle="${esc(p.id)}">Ver detalle</button></div>`).join('')}</div>`;
      const red = servicio('red-adicional'), p = paqueteElegido();
      if (red && p && p.redAdicional !== false) html += `<div class="cot-panel" style="margin-top:12px"><div class="cot-fila ${cantidad('servicio', red.id) ? 'en-carrito' : ''}"><div class="txt"><h4>${esc(red.nombre)}</h4><p>${esc(red.descripcion)} No son diseños originales nuevos.</p></div>
        <div class="pu">${$d(red.precio)}<small>${esc((red.unidad || '').toUpperCase())}</small></div><div class="control" data-ctl="servicio:${esc(red.id)}">${control('servicio', red.id)}</div></div></div>`;
    }
    if (S.modo !== 'paquete') {
      const p = paqueteElegido();
      html += paso(S.modo === 'cero' ? 'Elige tus servicios' : 'Agrega servicios', S.modo === 'cero' ? 'Abre cada categoría y agrega lo que necesites.' : (p ? 'Lo que ya incluye ' + esc(p.nombre) + ' aparece marcado y no se cobra dos veces.' : 'Primero elige un paquete arriba.'));
      html += `<div class="cot-acc">${cat().categorias.map((c, i) => {
        const ss = cat().servicios.filter((s) => s.categoria === c.id && !(S.modo === 'agregar' && esRed(s.id)));
        if (!ss.length) return '';
        return `<details class="acc" ${i === 0 ? 'open' : ''}><summary><span class="acc-ico" aria-hidden="true">${esc(c.icono || '✳')}</span><span class="acc-nom">${esc(c.nombre)}<small>${esc(c.descripcion)}</small></span><span class="num" data-acc-cuenta="${esc(c.id)}" hidden></span></summary>
          <div class="acc-cuerpo">${ss.map((s) => filaServicio(s, true)).join('')}${c.id === 'publicidad' ? `<p class="ad-nota">${esc(conf().notaPublicidad || '')}</p>` : ''}${S.modo === 'cero' && esRedCat(c.id) ? '<p class="ad-nota">La red social adicional se cobra solo junto con la gestión de contenido.</p>' : ''}</div></details>`;
      }).join('')}</div>`;
    }
    return html;
  }
  const esRedCat = (catId) => cat().servicios.some((s) => s.categoria === catId && s.requiere === 'base');
  function pintarCotizador() {
    const r = $('#cotResumen'); if (!r) return;
    const pasos = $('#cotPasos');
    // Redibuja los pasos solo si cambió su estructura (modo o paquete); conserva los desplegables abiertos.
    const firma = S.modo + '|' + ((paqueteElegido() || {}).id || '');
    if (pasos && pasos.dataset.firma !== firma) {
      const abiertos = $$('details.acc[open] [data-acc-cuenta]', pasos).map((x) => x.dataset.accCuenta);
      pasos.innerHTML = pasosHtml(); pasos.dataset.firma = firma;
      if (abiertos.length) $$('details.acc', pasos).forEach((d) => { const k = $('[data-acc-cuenta]', d); d.open = !!k && abiertos.includes(k.dataset.accCuenta); });
      $$('[data-acc-cuenta]', pasos).forEach((el) => { const n = S.carrito.filter((x) => x.tipo === 'servicio' && (servicio(x.id) || {}).categoria === el.dataset.accCuenta).length; el.textContent = n || ''; el.hidden = !n; });
    }
    $$('[data-modo]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.modo === S.modo)));
    const pd = $('#pasoDatos span'); if (pd) pd.textContent = S.modo ? String(S.modo === 'paquete' ? 3 : S.modo === 'cero' ? 3 : 4).padStart(2, '0') : '02';
    pintarResumen();
  }
  function pintarResumen() {
    const r = $('#cotResumen'); if (!r) return;
    const cot = calc(), vacio = !cot.items.length;
    const mens = cot.items.filter((i) => i.cobro === 'mensual'), proy = cot.items.filter((i) => i.cobro !== 'mensual');
    const fila = (i) => `<div class="res-item"><div class="nom">${esc(i.nombre)}<small>${esc(i.tipo === 'paquete' ? 'Paquete mensual' : i.categoria)}</small></div><div class="sub">${$d(i.subtotal)}</div>
      <div class="det">${i.tipo === 'paquete' || (servicio(i.id) || {}).grupo ? `<span>${i.tipo === 'paquete' ? '1 mes' : '1 × ' + $d(i.precio)}</span>` : `<span class="mini-cant"><button type="button" data-menos="${i.tipo}:${esc(i.id)}" aria-label="Quitar uno de ${esc(i.nombre)}">−</button><span>${i.cantidad}</span><button type="button" data-mas="${i.tipo}:${esc(i.id)}" aria-label="Agregar uno de ${esc(i.nombre)}">+</button></span><span>× ${i.desde ? 'desde ' : ''}${$d(i.precio)}</span>`}
      <button class="quitar" type="button" data-quitar="${i.tipo}:${esc(i.id)}" aria-label="Eliminar ${esc(i.nombre)}">×</button></div></div>`;
    const p = cot.paquete;
    r.innerHTML = `<div class="res-cab"><div><span class="mono">Tu propuesta</span><h2>Resumen</h2><div class="res-mod">${esc(cot.modalidadNombre)}</div></div><span class="mono">${cot.items.length} ${cot.items.length === 1 ? 'concepto' : 'conceptos'}</span></div>
      <div class="res-items">${vacio ? '<div class="res-vacio">Elige un paquete o agrega servicios para ver tu total.</div>' : ''}
        ${mens.length ? `<div class="res-grupo"><h3>Pago mensual</h3>${mens.map(fila).join('')}<div class="res-subt"><span>Total mensual</span><b>${$d(cot.mensual)}</b></div></div>` : ''}
        ${proy.length ? `<div class="res-grupo"><h3>Servicios por proyecto <small>pago único</small></h3>${proy.map(fila).join('')}<div class="res-subt"><span>Total del proyecto</span><b>${$d(cot.proyecto)}</b></div></div>` : ''}
        ${cot.omitidos.length ? `<div class="res-avisos">${cot.omitidos.map((o) => `<p><b>${esc(o.nombre)}:</b> ${esc(o.motivo)}. No se cobra.</p>`).join('')}</div>` : ''}
      </div>
      <div class="res-tot">
        ${mens.length && proy.length ? `<div><span>Total mensual</span><span>${$d(cot.mensual)}</span></div><div><span>Total del proyecto</span><span>${$d(cot.proyecto)}</span></div>` : ''}
        <div class="total"><span>${proy.length && !mens.length ? 'Total del proyecto' : 'Total del primer mes'}</span><strong>${$d(cot.total)} <small>MXN</small></strong></div>
        ${mens.length && proy.length ? '<p class="res-expl">Primer mes = pago mensual + servicios por proyecto. Después pagas solo el total mensual.</p>' : ''}
        ${p && p.compromisoMeses ? `<label class="res-compromiso" id="cajaCompromiso"><input type="checkbox" id="aceptaComp" ${S.acepta ? 'checked' : ''}><span><b>${esc(p.nombre)} requiere una contratación inicial mínima de ${p.compromisoMeses} meses.</b> Pago mensual de ${$d(cot.mensual)} × ${p.compromisoMeses} meses = ${$d(cot.compromisoTotal)} MXN. Lo leí y lo entiendo.</span></label>` : ''}
        ${cot.tieneCampana ? `<p class="res-pub">Inversión publicitaria del cliente: <b>${cot.inversionPublicitaria ? $d(cot.inversionPublicitaria) + ' / mes' : 'por definir'}</b>. No está incluida en el total: la pagas directo a la plataforma.</p>` : ''}
      </div>
      <div class="res-btns"><button class="btn btn-blanco" type="button" id="btnGuardar" ${vacio ? 'disabled' : ''}><span>Guardar cotización</span> <span class="flecha">↓</span></button>
        <button class="btn btn-lima" type="button" id="btnWhatsapp" ${vacio ? 'disabled' : ''}><span>Enviar por WhatsApp</span> ${ICO.wa.replace('<svg', '<svg width="18" height="18"')}</button></div>
      <div class="estado-precios" id="estadoPrecios"></div>
      ${S.carrito.length ? '<button class="limpiar" type="button" id="btnLimpiar">Limpiar cotización</button>' : ''}
      <p class="res-legal">${esc(conf().notaCotizacion || '')}</p>`;
    $('#btnGuardar').onclick = () => enviar('guardar');
    $('#btnWhatsapp').onclick = () => enviar('whatsapp');
    const ac = $('#aceptaComp'); if (ac) ac.onchange = () => { S.acepta = ac.checked; $('#cajaCompromiso').classList.remove('error'); };
    const l = $('#btnLimpiar'); if (l) l.onclick = async () => { if (await N.confirmar('¿Limpiar cotización?', 'Se quitarán el paquete y todos los servicios seleccionados.', 'Limpiar')) { S.carrito = []; S.acepta = false; guardarCot(); refrescarCarrito(); } };
    const bt = $('#barraTotal'); if (bt) bt.textContent = $d(cot.total);
    const be = $('#barraEt'); if (be) be.textContent = proy.length && !mens.length ? 'TOTAL DEL PROYECTO' : 'TOTAL DEL PRIMER MES';
    const ci = $('#campoInversion'); if (ci) ci.hidden = !cot.tieneCampana;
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
    if (!S.modo && S.carrito.length) S.modo = paqueteElegido() ? (S.carrito.some((x) => x.tipo === 'servicio' && !esRed(x.id)) ? 'agregar' : 'paquete') : 'cero';
    $$('[data-modo]').forEach((b) => b.onclick = () => {
      S.modo = b.dataset.modo; guardarCot(); refrescarCarrito();
      const pasos = $('#cotPasos'); if (pasos && pasos.firstElementChild) pasos.firstElementChild.scrollIntoView({ behavior: N.reducirMovimiento() ? 'auto' : 'smooth', block: 'start' });
    });
    const pasos = $('#cotPasos');
    pasos.addEventListener('click', (e) => {
      if (e.target.closest('[data-detalle],button,a')) return;
      const o = e.target.closest('[data-opc-paq]'); if (!o) return;
      const id = o.dataset.opcPaq;
      fijarCantidad('paquete', id, cantidad('paquete', id) ? 0 : 1);
    });
    pasos.addEventListener('keydown', (e) => {
      const o = e.target.closest('[data-opc-paq]'); if (!o || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault(); o.click();
    });
    $('#cotForm').addEventListener('input', (e) => {
      S.cliente[e.target.name] = e.target.value; guardarCot(); e.target.closest('.campo').classList.remove('error');
      if (e.target.name === 'inversion') pintarResumen();
    });
    $('#cotForm').addEventListener('submit', (e) => e.preventDefault());
    $('#barraVer').onclick = () => $('#cotResumen').scrollIntoView({ behavior: N.reducirMovimiento() ? 'auto' : 'smooth', block: 'start' });
    const barra = $('#cotBarra');
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => barra.classList.toggle('in', !e.isIntersecting && S.carrito.length > 0), { threshold: 0.05 }).observe($('#cotResumen'));
    refrescarCarrito();
  }
  function validar(cot) {
    const c = S.cliente, errores = [];
    const marca = (id, msg) => { const el = $(`[data-campo="${id}"]`); el.classList.add('error'); el.querySelector('.err').textContent = msg; errores.push(el); };
    $$('.campo').forEach((el) => el.classList.remove('error'));
    if (String(c.nombre || '').trim().length < 2) marca('nombre', 'Escribe tu nombre.');
    if (String(c.telefono || '').replace(/\D/g, '').length < 10) marca('telefono', 'Escribe un teléfono de 10 dígitos.');
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) marca('email', 'Revisa tu correo electrónico.');
    if (errores.length) { errores[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => errores[0].querySelector('input,textarea').focus({ preventScroll: true }), 350); N.toast('Completa tus datos para continuar.', 'error'); return false; }
    if (cot.compromisoMeses && !S.acepta) {
      const caja = $('#cajaCompromiso'); if (caja) { caja.classList.add('error'); caja.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      N.toast('Confirma que leíste la contratación mínima de ' + cot.compromisoMeses + ' meses.', 'error');
      return false;
    }
    return true;
  }
  async function enviar(modo) {
    const cot = calc();
    if (!cot.items.length) return N.toast('Elige un paquete o agrega al menos un servicio.', 'error');
    if (!validar(cot)) return;
    const inv = Number(S.cliente.inversion) || 0;
    const cliente = { nombre: S.cliente.nombre.trim(), negocio: (S.cliente.negocio || '').trim(), telefono: S.cliente.telefono.trim(), email: (S.cliente.email || '').trim(), observaciones: (S.cliente.observaciones || '').trim(), inversion: cot.tieneCampana && inv > 0 ? inv : '' };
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
      r = await N.post('guardarCotizacion', { cliente, items: carritoEfectivo(), aceptaCompromiso: !!(cot.compromisoMeses && S.acepta), origen: modo });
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
    const u = S.ultima, c = u.cot;
    const m = N.modal(`<div class="exito-ico" aria-hidden="true">✓</div>
      <h3>${modo === 'whatsapp' ? 'Cotización registrada' : 'Cotización guardada'}</h3>
      <div class="folio">${esc(u.folio)}</div>
      <p>${modo === 'whatsapp' ? (abrirManual ? 'Tu cotización quedó registrada. Toca el botón para abrir WhatsApp con el mensaje listo y envíalo.' : 'Abrimos WhatsApp con tu mensaje listo. Revísalo y presiona enviar.') : 'Guardamos tu cotización. Conserva tu folio: con él te daremos seguimiento.'}</p>
      <p style="color:var(--negro)">${c.mensual ? `Total mensual: <b>${$d(c.mensual)}</b><br>` : ''}${c.proyecto ? `Total del proyecto: <b>${$d(c.proyecto)}</b><br>` : ''}<b>Total del primer mes: ${$d(c.total)} MXN</b></p>
      <div class="acciones" style="display:flex;flex-wrap:wrap;gap:10px">
        <button class="btn" type="button" data-pdf><span>Descargar PDF</span> <span class="flecha">↓</span></button>
        <a class="btn btn-lima" href="${esc(url)}" target="_blank" rel="noopener">${modo === 'whatsapp' ? (abrirManual ? 'Abrir WhatsApp' : 'Abrir WhatsApp de nuevo') : 'Enviar por WhatsApp'}</a>
        <button class="btn btn-linea" type="button" data-nueva>Nueva cotización</button></div>`, { titulo: 'Cotización ' + u.folio });
    m.el.querySelector('[data-pdf]').onclick = async (e) => {
      const b = e.currentTarget; b.classList.add('cargando');
      try { N.descargar(await N.pdfCotizacion(datosPdf()), u.folio + '-NOVA-Social-Media.pdf'); } catch (err) { N.toast('No se pudo generar el PDF: ' + err.message, 'error'); }
      b.classList.remove('cargando');
    };
    m.el.querySelector('[data-nueva]').onclick = () => { S.carrito = []; S.modo = null; S.acepta = false; S.ultima = null; guardarCot(); m.cerrar(); router(true); scrollTo({ top: 0 }); };
  }
  function datosPdf() {
    const u = S.ultima, c = contacto();
    return { folio: u.folio, fecha: u.fecha, estado: 'Nueva', cliente: u.cliente, cot: u.cot, vigenciaDias: conf().vigenciaDias, nota: conf().notaCotizacion, notaPublicidad: conf().notaPublicidad,
      contacto: ['NOVA Social Media', c.telefono ? 'WhatsApp ' + c.telefono : '', c.email, c.facebook ? 'Facebook: NOVA Social Media' : ''].filter(Boolean).join('  ·  ') };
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
    if (catId && !P.categorias.some((c) => c.id === catId)) catId = '';
    const gals = P.galerias.filter((g) => !catId || g.categoria === catId);
    const sueltos = (P.sueltos || []).map((id) => P.medios[id]).filter((m) => m && (!catId || m.categoria === catId));
    S.listas = S.listas || {}; S.listas.sueltos = sueltos;
    const nomCat = (id) => (P.categorias.find((c) => c.id === id) || {}).nombre || '';
    const vacio = !gals.length && !sueltos.length;
    return cabPagina(catId ? `<a href="#/">Inicio</a> / <a href="#/portafolio">${esc(nombreSeccion('portafolio'))}</a> / <span>${esc(nomCat(catId))}</span>` : '', nombreSeccion('portafolio'), catId ? esc(nomCat(catId)) : tituloAcento(s.titulo ? s.titulo + '.' : 'Portafolio.'), s.texto) +
      `<section class="seccion compacta"><div class="cont">
        ${catId ? `<div class="port-chips" role="tablist" aria-label="Categorías del portafolio"><a class="chip" role="tab" aria-selected="false" href="#/portafolio" style="display:inline-flex;align-items:center">← Todas</a>${P.categorias.map((c) => `<a class="chip ${catId === c.id ? 'activo' : ''}" role="tab" aria-selected="${catId === c.id}" href="#/portafolio/${esc(c.id)}" style="display:inline-flex;align-items:center">${esc(c.nombre)}</a>`).join('')}</div>`
          : `<div class="port-cats">${P.categorias.map(tarjetaPortafolio).join('')}</div>`}
        ${vacio && catId ? `<div class="vacio"><h3>Próximamente</h3><p>Estamos preparando los proyectos de ${esc(nomCat(catId))}. Mientras tanto, cuéntanos qué necesitas.</p><p style="margin-top:20px"><a class="btn btn-lima" href="#/cotizador">Cotiza tu proyecto</a></p></div>` : ''}
        ${gals.length ? `<h2 class="rv" style="font-size:clamp(26px,3vw,36px);margin:${catId ? '0' : '64px'} 0 20px">Galerías</h2><div class="gals">${gals.map((g, i) => {
          const portada = P.medios[g.portada] || P.medios[g.items[0]];
          return `<a class="gal-card rv" style="--d:${i % 3}" href="#/galeria/${esc(g.id)}"><div class="encuadre">${N.imgMedio(portada, 900)}</div>
          <div class="gal-info"><small>${esc(nomCat(g.categoria))}</small><h3>${esc(g.nombre)}</h3><span>${g.items.length} ${g.items.length === 1 ? 'pieza' : 'piezas'} · Ver galería →</span></div></a>`; }).join('')}</div>` : ''}
        ${sueltos.length ? `<h2 class="rv" style="font-size:clamp(26px,3vw,36px);margin:${gals.length || !catId ? '64px' : '0'} 0 20px">Trabajos</h2><div class="muro">${sueltos.map((m, i) => pieza(m, 'sueltos', i, 900)).join('')}</div>` : ''}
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
      const medio = $('.visor-medio', v);
      medio.classList.remove('listo');
      if (m.tipo === 'video') {
        const r = m.ancho && m.alto ? m.ancho / m.alto : 9 / 16;
        // Caja grande con la proporción real del video (Drive elige mejor calidad cuanto más grande es el reproductor).
        const tam = `aspect-ratio:${r};width:min(100%,calc((100vh - 170px)*${r}))`;
        const drive = (act) => `<iframe class="visor-drive" src="${esc(N.urlVideo(act.fileId))}" style="${tam}" allow="autoplay; fullscreen" allowfullscreen title="${esc(act.titulo || 'Video')}"></iframe><span class="visor-carga" aria-hidden="true"></span>`;
        if (N.videoNativo) {
          // Servidor propio de medios: reproductor nativo con el archivo original (arranca solo y a máxima calidad).
          html = `<video class="visor-video" src="${esc(N.urlVideoDirecto(m.fileId))}" poster="${esc(N.urlPosterVideo(m, 1600))}" style="${tam}" controls autoplay playsinline preload="auto"></video><span class="visor-carga" aria-hidden="true"></span>`;
        } else html = drive(m); // Drive no entrega el archivo a otros sitios: se usa su reproductor
        medio.innerHTML = html;
        const listo = () => medio.classList.add('listo');
        const fr = $('iframe', medio); if (fr) fr.addEventListener('load', listo);
        const vid = $('video', medio);
        if (vid) {
          const act = m;
          vid.addEventListener('error', () => { if (lista[i] === act && vid.isConnected) { medio.innerHTML = drive(act); $('iframe', medio).addEventListener('load', listo); } });
          ['playing', 'canplay'].forEach((ev) => vid.addEventListener(ev, listo));
          const p = vid.play(); if (p && p.catch) p.catch(() => { vid.muted = true; vid.play().catch(() => {}); });
        }
      } else medio.innerHTML = `<img src="${esc(N.urlArchivo(m.fileId, 2400))}" alt="${esc(m.titulo || '')}" referrerpolicy="no-referrer">`;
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
      `<section class="seccion oscuro contacto-bloque" style="padding-top:0"><div class="cont">${iconosContacto('claro grande')}
        ${c.ubicacion || c.horario ? `<p class="contacto-dato"><span class="ico">${ICO.pin}</span>${esc([c.ubicacion, c.horario].filter(Boolean).join(' · '))}</p>` : ''}</div></section>` + bloqueCta();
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
