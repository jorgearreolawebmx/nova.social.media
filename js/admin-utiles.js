// NOVA · herramientas del panel: ordenar arrastrando, subir a Drive por partes y editor de encuadre.
(function (N) {
  'use strict';
  const esc = N.esc;

  // ================================================================ ordenar arrastrando (mouse y táctil)
  /**
   * Hace que los hijos `item` de `cont` se puedan mover libremente arrastrándolos.
   * Mouse: se arrastra al moverse 6 px. Táctil: mantener presionado ~0.25 s y arrastrar (deslizar sin esperar hace scroll).
   * Al soltar llama alSoltar(listaDeIds) con el atributo data-id de cada elemento en su nuevo orden.
   */
  let arrastreActivo = false;
  document.addEventListener('touchmove', (e) => { if (arrastreActivo) e.preventDefault(); }, { passive: false });
  N.ordenable = function (cont, opciones) {
    const sel = opciones.item || '[data-id]';
    let estado = null;
    const ids = () => [...cont.querySelectorAll(':scope > ' + sel)].map((el) => el.dataset.id);
    cont.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const el = e.target.closest(sel);
      if (!el || el.parentElement !== cont || e.target.closest('button,input,select,textarea,a,[data-no-arrastre]')) return;
      const r = el.getBoundingClientRect();
      estado = { el, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId, tipo: e.pointerType, activo: false, timer: null };
      if (e.pointerType !== 'mouse') {
        estado.timer = setTimeout(() => { if (estado && !estado.activo) iniciar(e.clientX, e.clientY); }, 260);
        el.classList.add('presionando');
      }
    });
    const iniciar = (x, y) => {
      const s = estado, r = s.el.getBoundingClientRect();
      s.activo = true; arrastreActivo = true;
      s.el.classList.remove('presionando');
      s.hueco = document.createElement(s.el.tagName);
      s.hueco.className = 'hueco-orden';
      s.hueco.style.width = r.width + 'px'; s.hueco.style.height = r.height + 'px';
      s.clon = s.el.cloneNode(true);
      s.clon.classList.add('clon-orden');
      Object.assign(s.clon.style, { width: r.width + 'px', height: r.height + 'px', left: '0px', top: '0px' });
      document.body.appendChild(s.clon);
      s.el.after(s.hueco);
      s.el.style.display = 'none';
      document.body.classList.add('ordenando');
      if (navigator.vibrate && s.tipo === 'touch') navigator.vibrate(12);
      mover(x, y);
    };
    const mover = (x, y) => {
      const s = estado;
      s.clon.style.transform = `translate(${x - s.dx}px,${y - s.dy}px) rotate(1.5deg)`;
      s.ultimo = { x, y };
      const bajo = document.elementFromPoint(x, y);
      const obj = bajo && bajo.closest(sel);
      if (obj && obj.parentElement === cont && obj !== s.el) {
        const r = obj.getBoundingClientRect();
        const mismaFila = Math.abs(r.top - s.hueco.getBoundingClientRect().top) < r.height / 2;
        const despues = mismaFila && r.width < cont.clientWidth * 0.9 ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
        if (despues) { if (obj.nextElementSibling !== s.hueco) obj.after(s.hueco); }
        else if (obj.previousElementSibling !== s.hueco) obj.before(s.hueco);
      }
      // desplazamiento automático cerca de los bordes
      const margen = 70;
      s.auto = y < margen ? -1 : y > innerHeight - margen ? 1 : 0;
      if (s.auto && !s.rafAuto) {
        const paso = () => { if (!estado || !estado.auto) { if (estado) estado.rafAuto = null; return; } scrollBy(0, estado.auto * 14); estado.rafAuto = requestAnimationFrame(paso); };
        s.rafAuto = requestAnimationFrame(paso);
      }
    };
    window.addEventListener('pointermove', (e) => {
      if (!estado || e.pointerId !== estado.id) return;
      if (!estado.activo) {
        const d = Math.hypot(e.clientX - estado.x0, e.clientY - estado.y0);
        if (estado.tipo === 'mouse' && d > 6) iniciar(e.clientX, e.clientY);
        else if (estado.tipo !== 'mouse' && d > 10) { clearTimeout(estado.timer); estado.el.classList.remove('presionando'); estado = null; }
        return;
      }
      e.preventDefault();
      mover(e.clientX, e.clientY);
    });
    const fin = (e) => {
      if (!estado || (e && e.pointerId !== estado.id)) return;
      const s = estado; estado = null; arrastreActivo = false;
      clearTimeout(s.timer); s.el.classList.remove('presionando');
      if (!s.activo) return;
      s.hueco.replaceWith(s.el);
      s.el.style.display = '';
      s.clon.remove();
      document.body.classList.remove('ordenando');
      s.el.classList.add('recien-movido'); setTimeout(() => s.el.classList.remove('recien-movido'), 700);
      // evita que el clic final abra el elemento
      const cancelar = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      s.el.addEventListener('click', cancelar, { capture: true, once: true });
      setTimeout(() => s.el.removeEventListener('click', cancelar, { capture: true }), 50);
      opciones.alSoltar(ids());
    };
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
    // teclado: Alt + flechas mueve el elemento enfocado
    cont.addEventListener('keydown', (e) => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const el = e.target.closest(sel); if (!el || el.parentElement !== cont) return;
      e.preventDefault();
      if (['ArrowUp', 'ArrowLeft'].includes(e.key) && el.previousElementSibling) el.previousElementSibling.before(el);
      else if (['ArrowDown', 'ArrowRight'].includes(e.key) && el.nextElementSibling) el.nextElementSibling.after(el);
      el.focus(); opciones.alSoltar(ids());
    });
  };

  // ================================================================ subida a Google Drive por partes
  const EXT_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif',
    mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', mkv: 'video/x-matroska' };
  N.mimeDe = (f) => f.type || EXT_MIME[(f.name.split('.').pop() || '').toLowerCase()] || '';
  N.tipoDe = (f) => { const m = N.mimeDe(f); return m.startsWith('image/') ? 'imagen' : m.startsWith('video/') ? 'video' : ''; };
  N.tamano = (b) => b > 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  let sinDirecto = false; // si el navegador no puede hablar directo con Drive, se usa el reenvío por Apps Script
  const leerBase64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => mal(new Error('No se pudo leer el archivo.')); r.readAsDataURL(blob); });
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Sube un archivo y devuelve el fileId de Drive. opts: {token, categoria, destino, alProgreso(0..1), senal:{cancelado}} */
  N.subirADrive = async function (file, opts) {
    const mime = N.mimeDe(file);
    const ini = await N.post('iniciarSubida', { token: opts.token, nombre: file.name, mime, tamano: file.size, categoria: opts.categoria, destino: opts.destino, origin: location.origin });
    const total = file.size;
    let pos = 0, intentos = 0;
    const progreso = () => opts.alProgreso && opts.alProgreso(pos / total);
    const resincronizar = async () => {
      const e = await N.post('consultarSubida', { token: opts.token, subidaId: ini.subidaId });
      if (e.estado === 'completo') return e.fileId;
      pos = e.recibido; progreso(); return null;
    };
    while (true) {
      if (opts.senal && opts.senal.cancelado) throw new Error('Subida cancelada.');
      try {
        if (!sinDirecto) {
          const fin = Math.min(pos + ini.parte, total);
          let r;
          try {
            r = await fetch(ini.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${pos}-${fin - 1}/${total}` }, body: file.slice(pos, fin) });
          } catch (e) {
            // CORS o red: cambiamos a reenvío por Apps Script y preguntamos cuánto llegó.
            sinDirecto = true;
            const id = await resincronizar(); if (id) return id;
            continue;
          }
          if (r.status === 200 || r.status === 201) { const j = await r.json(); pos = total; progreso(); return j.id; }
          if (r.status === 308) {
            const rango = r.headers.get('Range');
            const m = rango && /bytes=0-(\d+)/.exec(rango);
            pos = m ? Number(m[1]) + 1 : fin;
            intentos = 0; progreso(); continue;
          }
          throw new Error('Drive respondió ' + r.status);
        } else {
          const fin = Math.min(pos + 4 * 1024 * 1024, total);
          const b64 = await leerBase64(file.slice(pos, fin));
          const e = await N.post('subirParte', { token: opts.token, subidaId: ini.subidaId, inicio: pos, base64: b64 }, { timeout: 180000 });
          if (e.estado === 'completo') { pos = total; progreso(); return e.fileId; }
          pos = e.recibido || fin; intentos = 0; progreso();
        }
      } catch (e) {
        if (e.codigo === 'SESION') throw e;
        if (++intentos > 5) throw new Error('La conexión falló varias veces: ' + e.message);
        await pausa(1000 * intentos * intentos);
        try { const id = await resincronizar(); if (id) return id; } catch (e2) { /* se reintenta */ }
      }
    }
  };

  /** Dimensiones, duración y (en videos) una miniatura JPEG. */
  N.analizarArchivo = function (file) {
    const tipo = N.tipoDe(file), url = URL.createObjectURL(file);
    return new Promise((ok) => {
      const listo = (d) => { URL.revokeObjectURL(url); ok(d); };
      if (tipo === 'imagen') {
        const i = new Image(); i.onload = () => listo({ ancho: i.naturalWidth, alto: i.naturalHeight }); i.onerror = () => listo({}); i.src = url;
        return;
      }
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      let hecho = false;
      const terminar = (poster) => { if (hecho) return; hecho = true; listo({ ancho: v.videoWidth, alto: v.videoHeight, duracion: Math.round(v.duration || 0), poster }); };
      v.onloadedmetadata = () => N.portadaAutomatica(v).then(terminar, () => terminar(''));
      v.onerror = () => terminar('');
      setTimeout(() => terminar(''), 20000);
      v.src = url;
    });
  };

  /** JPEG del fotograma actual del video (máx. 1280 px). */
  N.capturarFotograma = function (v) {
    const w = Math.min(1280, v.videoWidth || 1280), h = Math.round(w * (v.videoHeight || 720) / (v.videoWidth || 1280));
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.85);
  };
  /** Brillo promedio (0-255) del fotograma actual. */
  const brillo = (v) => {
    const c = document.createElement('canvas'); c.width = 24; c.height = 24;
    const x = c.getContext('2d'); x.drawImage(v, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data; let t = 0;
    for (let k = 0; k < d.length; k += 4) t += 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
    return t / (d.length / 4);
  };
  const irA = (v, t) => new Promise((ok, mal) => { const f = () => { v.removeEventListener('seeked', f); ok(); }; v.addEventListener('seeked', f); try { v.currentTime = t; } catch (e) { mal(e); } setTimeout(ok, 4000); });
  /** Portada automática: prueba varios momentos y descarta fotogramas negros o casi negros (fundidos de entrada). */
  N.portadaAutomatica = async function (v) {
    const d = v.duration || 2;
    const tiempos = [Math.min(2, d * 0.15), d * 0.3, d * 0.45, d * 0.6, d * 0.75].filter((t, k, a) => t < d && a.indexOf(t) === k);
    let mejor = null, mejorB = -1;
    for (const t of tiempos) {
      await irA(v, t);
      let b = 0; try { b = brillo(v); } catch (e) { b = 100; }
      if (b > mejorB) { mejorB = b; mejor = N.capturarFotograma(v); }
      if (b >= 40) break;
    }
    return mejor || '';
  };

  // ================================================================ editor de encuadre
  const RATIOS = { original: 'Original', '1:1': 'Cuadrado 1:1', '4:5': 'Vertical 4:5', '3:4': 'Vertical 3:4', '9:16': 'Historia 9:16', '16:9': 'Horizontal 16:9', '3:2': 'Horizontal 3:2' };
  /**
   * Abre el editor. src: URL de la imagen; e0: {x,y,zoom,ratio}; opciones: {ratioFijo:'2.65/1', titulo, sinRatio}
   * Devuelve una promesa con el nuevo encuadre o null si se cancela.
   */
  N.editarEncuadre = function (src, e0, opciones) {
    opciones = opciones || {};
    const e = Object.assign({ x: 50, y: 50, zoom: 1, ratio: 'original' }, e0 || {});
    return new Promise((resolver) => {
      let resuelto = false;
      const m = N.modal(`<div class="enc">
        <h3>${esc(opciones.titulo || 'Encuadre de la fotografía')}</h3>
        <p class="enc-ayuda">Arrastra la imagen para moverla. Usa el zoom para ampliar o reducir. El archivo original en Drive no se modifica.</p>
        <div class="enc-cuerpo">
          <div class="enc-escena-wrap"><div class="enc-escena encuadre" tabindex="0" aria-label="Arrastra para mover la imagen"><img alt="" draggable="false" referrerpolicy="no-referrer"><span class="enc-reticula" aria-hidden="true"></span></div></div>
          <div class="enc-controles">
            ${opciones.ratioFijo ? '' : `<div class="campo"><label for="encRatio">Formato de presentación</label><select id="encRatio">${Object.entries(RATIOS).map(([k, v]) => `<option value="${k}" ${e.ratio === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`}
            <div class="campo"><label for="encZoom">Zoom <output id="encZoomV"></output></label><div class="enc-fila"><button type="button" class="btn btn-linea enc-mini" data-z="-0.1" aria-label="Reducir">−</button><input id="encZoom" type="range" min="1" max="4" step="0.01"><button type="button" class="btn btn-linea enc-mini" data-z="0.1" aria-label="Ampliar">+</button></div></div>
            <div class="campo"><label for="encX">Posición horizontal <output id="encXV"></output></label><input id="encX" type="range" min="0" max="100" step="0.5"></div>
            <div class="campo"><label for="encY">Posición vertical <output id="encYV"></output></label><input id="encY" type="range" min="0" max="100" step="0.5"></div>
            <button class="btn btn-linea" type="button" data-centrar>Centrar y restablecer</button>
            ${opciones.sinVistas ? '' : `<div class="enc-vistas"><span class="mono">Así se verá en la página</span><div class="enc-mini-vistas">${['1:1', '4:5', '16:9'].map((r) => `<div class="enc-v"><div class="encuadre" style="aspect-ratio:${N.ratioCss(r)}"><img alt="" referrerpolicy="no-referrer"></div><small>${r}</small></div>`).join('')}</div></div>`}
          </div>
        </div>
        <div class="acciones" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-linea" type="button" data-cancelar>Cancelar</button><button class="btn btn-lima" type="button" data-ok>Guardar encuadre</button></div></div>`,
        { clase: 'modal-ancho', alCerrar: () => { if (!resuelto) resolver(null); } });
      const el = m.el, escena = el.querySelector('.enc-escena'), img = escena.querySelector('img');
      const imgs = [img, ...el.querySelectorAll('.enc-v img')];
      imgs.forEach((i) => { i.src = src; });
      const zoom = el.querySelector('#encZoom'), ex = el.querySelector('#encX'), ey = el.querySelector('#encY'), ratio = el.querySelector('#encRatio');
      const pintar = () => {
        const nat = img.naturalWidth && img.naturalHeight ? img.naturalWidth + '/' + img.naturalHeight : '4/3';
        escena.style.aspectRatio = opciones.ratioFijo || N.ratioCss(e.ratio) || nat;
        const st = N.estiloEncuadre(e);
        imgs.forEach((i) => i.setAttribute('style', st));
        zoom.value = e.zoom; ex.value = e.x; ey.value = e.y;
        el.querySelector('#encZoomV').textContent = Math.round(e.zoom * 100) + '%';
        el.querySelector('#encXV').textContent = Math.round(e.x) + '%';
        el.querySelector('#encYV').textContent = Math.round(e.y) + '%';
      };
      img.onload = pintar;
      zoom.oninput = () => { e.zoom = Number(zoom.value); pintar(); };
      ex.oninput = () => { e.x = Number(ex.value); pintar(); };
      ey.oninput = () => { e.y = Number(ey.value); pintar(); };
      if (ratio) ratio.onchange = () => { e.ratio = ratio.value; pintar(); };
      el.querySelectorAll('[data-z]').forEach((b) => b.onclick = () => { e.zoom = Math.max(1, Math.min(4, Math.round((e.zoom + Number(b.dataset.z)) * 100) / 100)); pintar(); });
      el.querySelector('[data-centrar]').onclick = () => { Object.assign(e, { x: 50, y: 50, zoom: 1 }); pintar(); };
      // arrastre: se calcula exactamente cuánto cambia el punto focal por cada píxel movido
      const derivada = (eje) => {
        const W = escena.clientWidth, H = escena.clientHeight, iw = img.naturalWidth || W, ih = img.naturalHeight || H;
        const s = Math.max(W / iw, H / ih), ox = iw * s - W, oy = ih * s - H, z = e.zoom;
        return eje === 'x' ? (W * (1 - z) - z * ox) / 100 : (H * (1 - z) - z * oy) / 100;
      };
      let p = null;
      escena.addEventListener('pointerdown', (ev) => { p = { x: ev.clientX, y: ev.clientY, ex: e.x, ey: e.y, dx: derivada('x'), dy: derivada('y') }; escena.setPointerCapture(ev.pointerId); escena.classList.add('moviendo'); });
      escena.addEventListener('pointermove', (ev) => {
        if (!p) return;
        if (p.dx) e.x = Math.max(0, Math.min(100, p.ex + (ev.clientX - p.x) / p.dx));
        if (p.dy) e.y = Math.max(0, Math.min(100, p.ey + (ev.clientY - p.y) / p.dy));
        pintar();
      });
      const soltar = () => { p = null; escena.classList.remove('moviendo'); };
      escena.addEventListener('pointerup', soltar); escena.addEventListener('pointercancel', soltar);
      escena.addEventListener('wheel', (ev) => { ev.preventDefault(); e.zoom = Math.max(1, Math.min(4, e.zoom - ev.deltaY * 0.002)); pintar(); }, { passive: false });
      escena.addEventListener('keydown', (ev) => {
        const d = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }[ev.key];
        if (d) { ev.preventDefault(); e[d[0]] = Math.max(0, Math.min(100, e[d[0]] + d[1] * 2)); pintar(); }
      });
      el.querySelector('[data-cancelar]').onclick = () => m.cerrar();
      el.querySelector('[data-ok]').onclick = () => { resuelto = true; resolver({ x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, zoom: Math.round(e.zoom * 100) / 100, ratio: e.ratio }); m.cerrar(); };
      pintar();
    });
  };
  N.RATIOS = RATIOS;
})(window.NOVA);
