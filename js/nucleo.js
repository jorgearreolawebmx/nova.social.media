// NOVA · utilidades compartidas por la página pública y el panel.
window.NOVA = window.NOVA || {};
(function (N) {
  'use strict';
  const CFG = window.NOVA_CONFIG || {};
  N.API = (CFG.API_URL || '').trim();

  // ------------------------------------------------------------ servidor
  N.post = async function (accion, datos, opciones) {
    if (!N.API) throw new Error('El servidor de NOVA aún no está conectado.');
    let r;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), (opciones && opciones.timeout) || 60000);
    try {
      // text/plain evita la verificación previa (CORS) que Apps Script no admite.
      r = await fetch(N.API, { method: 'POST', redirect: 'follow', signal: ctrl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ accion }, datos || {})) });
    } catch (e) {
      throw new Error(e.name === 'AbortError' ? 'El servidor tardó demasiado en responder. Inténtalo de nuevo.' : 'Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
    } finally { clearTimeout(timer); }
    let j;
    try { j = await r.json(); } catch (e) { throw new Error('El servidor respondió algo inesperado. Inténtalo de nuevo.'); }
    if (!j || !j.ok) { const err = new Error((j && j.error) || 'No se pudo completar la operación.'); err.codigo = j && j.codigo; throw err; }
    return j;
  };
  N.getPublico = async function () {
    if (!N.API) throw new Error('sin servidor');
    const r = await fetch(N.API + (N.API.includes('?') ? '&' : '?') + 'accion=publico&_=' + Date.now(), { redirect: 'follow' });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'error');
    return j;
  };

  // ------------------------------------------------------------ formato
  N.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  N.dinero = (n) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return '$' + v.toLocaleString('es-MX', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };
  N.parrafos = (t) => String(t || '').split(/\n{2,}/).map((p) => '<p>' + N.esc(p).replace(/\n/g, '<br>') + '</p>').join('');
  N.fecha = (iso, conHora) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return String(iso);
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) + (conHora ? ' · ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '');
  };
  N.slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  N.telefonoWa = (n) => { let d = String(n || '').replace(/\D/g, ''); if (d.length === 10) d = '52' + d; return d; };
  N.waUrl = (numero, texto) => 'https://wa.me/' + N.telefonoWa(numero) + (texto ? '?text=' + encodeURIComponent(texto) : '');

  // ------------------------------------------------------------ imágenes de Drive y encuadre
  N.urlArchivo = (fileId, ancho) => CFG.MEDIA_BASE ? CFG.MEDIA_BASE + '/' + fileId : 'https://lh3.googleusercontent.com/d/' + fileId + '=w' + (ancho || 1600);
  N.urlMiniaturaVideo = (fileId, ancho) => CFG.MEDIA_BASE ? '' : 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w' + (ancho || 900);
  N.urlVideo = (fileId) => CFG.MEDIA_BASE ? CFG.MEDIA_BASE + '/' + fileId : 'https://drive.google.com/file/d/' + fileId + '/preview';
  N.videoNativo = !!CFG.MEDIA_BASE;
  /** Archivo original del video (máxima calidad) servido directo por Drive, con avance por rangos. */
  N.urlVideoDirecto = (fileId) => CFG.MEDIA_BASE ? CFG.MEDIA_BASE + '/' + fileId : 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(fileId) + '&export=download';
  N.urlPosterVideo = (m, ancho) => m.posterId ? N.urlArchivo(m.posterId, ancho) : N.urlMiniaturaVideo(m.fileId, ancho);
  /** Fuente de una referencia de imagen {src|fileId, x, y, zoom}. */
  N.srcRef = (ref, ancho) => !ref ? '' : ref.fileId ? N.urlArchivo(ref.fileId, ancho) : ref.src || '';
  /** Estilo que respeta el encuadre elegido en el panel: posición + zoom alrededor del punto focal. */
  N.estiloEncuadre = (e) => {
    e = e || {};
    const x = e.x == null ? 50 : e.x, y = e.y == null ? 50 : e.y, z = e.zoom || 1;
    return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%;transform:scale(${z})`;
  };
  N.ratioCss = (r) => ({ '1:1': '1/1', '4:5': '4/5', '3:4': '3/4', '16:9': '16/9', '9:16': '9/16', '3:2': '3/2' }[r] || '');
  /** <img> con encuadre para un medio de la biblioteca. */
  N.imgMedio = (m, ancho, extraClase) => {
    if (!m) return '';
    const src = m.tipo === 'video' ? (m.posterId ? N.urlArchivo(m.posterId, ancho) : N.urlMiniaturaVideo(m.fileId, ancho)) : N.urlArchivo(m.fileId, ancho);
    if (!src) return `<span class="sin-poster ${extraClase || ''}" aria-hidden="true">▶</span>`;
    return `<img class="${extraClase || ''}" src="${N.esc(src)}" alt="${N.esc(m.titulo || '')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" style="${N.estiloEncuadre(m.encuadre)}">`;
  };

  // ------------------------------------------------------------ cálculo de cotización
  // Usa NOVA_CALCULAR (apps-script/Cotizador.js), el mismo archivo que ejecuta el servidor.
  N.calcular = (carrito, cat, opciones) => window.NOVA_CALCULAR(carrito, cat, opciones);
  /** Texto de un paquete con su número de horas de sesión ({horas}). */
  N.textoPaquete = (t, p) => String(t || '').replace(/\{horas\}/g, (p && p.sesionHoras) || 2);

  /** Mensaje para WhatsApp: el cliente lo revisa y lo envía él mismo. */
  N.mensajeWhatsapp = function (folio, cliente, cot) {
    const l = ['Hola, NOVA Social Media. Quiero solicitar una cotización.', ''];
    if (folio) l.push('Folio: ' + folio);
    l.push('Nombre: ' + cliente.nombre);
    if (cliente.negocio) l.push('Negocio: ' + cliente.negocio);
    l.push('Paquete: ' + (cot.paquete ? cot.paquete.nombre + ' (' + N.dinero(cot.paquete.precio) + ' / mes)' : 'Ninguno, cotización a la medida'));
    const extraMens = cot.items.filter((i) => i.tipo !== 'paquete' && i.cobro === 'mensual');
    const proy = cot.items.filter((i) => i.cobro !== 'mensual');
    if (extraMens.length) { l.push('', 'Servicios adicionales mensuales:'); extraMens.forEach((i) => l.push('• ' + i.cantidad + ' × ' + i.nombre + ' — ' + N.dinero(i.subtotal))); }
    if (cot.mensual) l.push('Total mensual: ' + N.dinero(cot.mensual) + ' MXN');
    if (proy.length) { l.push('', 'Servicios por proyecto:'); proy.forEach((i) => l.push('• ' + i.cantidad + ' × ' + i.nombre + ' — ' + N.dinero(i.subtotal))); l.push('Total por proyecto: ' + N.dinero(cot.proyecto) + ' MXN'); }
    if (cot.mensual && cot.proyecto) l.push('', 'Total del primer mes: ' + N.dinero(cot.total) + ' MXN');
    if (cot.descuento) l.push('Descuento (' + cot.descuentoPct + '%): −' + N.dinero(cot.descuento));
    if (cot.compromisoMeses) l.push('', 'Contratación inicial mínima: ' + cot.compromisoMeses + ' meses (' + N.dinero(cot.compromisoTotal) + ' MXN en el periodo inicial).');
    if (cot.tieneCampana) l.push('', 'Presupuesto de anuncios: no incluido, se paga directo a la plataforma' + (cot.inversionPublicitaria ? ' (planeo invertir ' + N.dinero(cot.inversionPublicitaria) + ').' : '.'));
    if (cliente.observaciones) l.push('', 'Observaciones: ' + cliente.observaciones);
    l.push('', 'Quedo pendiente de su respuesta.');
    return l.join('\n');
  };

  // ------------------------------------------------------------ notificaciones
  N.toast = function (msg, tipo, accion) {
    let raiz = document.getElementById('toasts');
    if (!raiz) { raiz = document.createElement('div'); raiz.id = 'toasts'; raiz.setAttribute('role', 'status'); raiz.setAttribute('aria-live', 'polite'); document.body.appendChild(raiz); }
    const t = document.createElement('div');
    t.className = 'toast ' + (tipo || '');
    t.innerHTML = `<span class="toast-ico" aria-hidden="true">${tipo === 'error' ? '!' : '✓'}</span><span>${N.esc(msg)}</span>`;
    if (accion) { const b = document.createElement('button'); b.type = 'button'; b.textContent = accion.texto; b.onclick = () => { accion.fn(); t.remove(); }; t.appendChild(b); }
    raiz.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, tipo === 'error' ? 6500 : 3200);
  };

  /** Ventana emergente accesible. Devuelve {el, cerrar}. */
  N.modal = function (html, opciones) {
    opciones = opciones || {};
    const previo = document.activeElement;
    const fondo = document.createElement('div');
    fondo.className = 'modal-fondo ' + (opciones.clase || '');
    fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" ${opciones.titulo ? 'aria-label="' + N.esc(opciones.titulo) + '"' : ''}>
      <button class="modal-x" type="button" aria-label="Cerrar">×</button>${html}</div>`;
    document.body.appendChild(fondo);
    document.body.classList.add('con-modal');
    const cerrar = () => {
      fondo.classList.remove('in');
      document.removeEventListener('keydown', tecla);
      setTimeout(() => { fondo.remove(); if (!document.querySelector('.modal-fondo')) document.body.classList.remove('con-modal'); if (previo && previo.focus) previo.focus(); }, 260);
      if (opciones.alCerrar) opciones.alCerrar();
    };
    const tecla = (e) => { if (e.key === 'Escape' && fondo === [...document.querySelectorAll('.modal-fondo')].pop()) cerrar(); };
    document.addEventListener('keydown', tecla);
    fondo.addEventListener('click', (e) => { if (e.target === fondo && !opciones.fijo) cerrar(); });
    fondo.querySelector('.modal-x').onclick = cerrar;
    requestAnimationFrame(() => { fondo.classList.add('in'); const f = fondo.querySelector('[autofocus], input, button:not(.modal-x)'); if (f) f.focus({ preventScroll: true }); });
    return { el: fondo.querySelector('.modal'), cerrar };
  };
  N.confirmar = function (titulo, texto, botonOk, peligro) {
    return new Promise((ok) => {
      let resuelto = false;
      const m = N.modal(`<div class="confirmar"><h3>${N.esc(titulo)}</h3><div class="confirmar-txt">${texto}</div>
        <div class="acciones"><button class="btn btn-linea" data-no type="button">Cancelar</button><button class="btn ${peligro ? 'btn-peligro' : 'btn-lima'}" data-si type="button">${N.esc(botonOk || 'Aceptar')}</button></div></div>`,
        { clase: 'modal-chico', alCerrar: () => { if (!resuelto) ok(false); } });
      m.el.querySelector('[data-si]').onclick = () => { resuelto = true; ok(true); m.cerrar(); };
      m.el.querySelector('[data-no]').onclick = () => m.cerrar();
    });
  };

  N.reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
})(window.NOVA);
