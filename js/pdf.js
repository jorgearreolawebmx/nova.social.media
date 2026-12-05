// NOVA · Cotización en PDF (tamaño carta), dibujada en el navegador sin librerías externas.
window.NOVA = window.NOVA || {};
(function (N) {
  'use strict';
  const W = 816, H = 1056, K = 2, M = 56;
  const SANS = "'Manrope', Arial, sans-serif", MONO = "'DM Mono', monospace";
  const C = { tinta: '#0a0a0a', gris: '#6f716b', linea: '#e3e3dc', lima: '#d8ff42', papel: '#ffffff', suave: '#f4f4ef' };

  let logo = null;
  const cargarLogo = () => logo ? Promise.resolve(logo) : new Promise((ok) => {
    const i = new Image(); i.onload = () => { logo = i; ok(i); }; i.onerror = () => ok(null); i.src = 'assets/logo-nova.webp';
  });
  const fuentes = async () => { try { await Promise.all([`800 30px ${SANS}`, `500 14px ${SANS}`, `400 12px ${MONO}`].map((f) => document.fonts.load(f))); } catch (e) { /* tipografía del sistema */ } };
  const envolver = (ctx, texto, ancho) => {
    const out = [];
    String(texto || '').split('\n').forEach((par) => {
      let linea = '';
      par.split(/\s+/).forEach((p) => { const prueba = linea ? linea + ' ' + p : p; if (ctx.measureText(prueba).width > ancho && linea) { out.push(linea); linea = p; } else linea = prueba; });
      out.push(linea);
    });
    return out;
  };

  async function paginas(d) {
    await fuentes(); const lg = await cargarLogo();
    const lista = []; let ctx, y;
    const nueva = (primera) => {
      const cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K;
      ctx = cv.getContext('2d'); ctx.scale(K, K);
      ctx.fillStyle = C.papel; ctx.fillRect(0, 0, W, H);
      lista.push(cv);
      if (primera) {
        ctx.fillStyle = C.tinta; ctx.fillRect(0, 0, W, 168);
        if (lg) { const h = 64, w = h * lg.width / lg.height; ctx.drawImage(lg, M, 40, w, h); }
        ctx.fillStyle = C.lima; ctx.font = `500 11px ${MONO}`; ctx.textAlign = 'right';
        ctx.fillText('COTIZACIÓN', W - M, 52);
        ctx.fillStyle = '#fff'; ctx.font = `800 30px ${SANS}`; ctx.fillText(d.folio || 'Sin folio', W - M, 88);
        ctx.font = `500 12px ${SANS}`; ctx.fillStyle = '#c9c9c3';
        ctx.fillText('Emitida: ' + d.emision, W - M, 112);
        ctx.fillText('Vigencia: ' + d.vigencia, W - M, 130);
        ctx.textAlign = 'left';
        y = 204;
      } else {
        ctx.fillStyle = C.tinta; ctx.font = `800 14px ${SANS}`; ctx.fillText('NOVA Social Media · ' + (d.folio || 'Cotización'), M, 50);
        ctx.fillStyle = C.linea; ctx.fillRect(M, 62, W - 2 * M, 1);
        y = 92;
      }
    };
    const pie = () => {
      lista.forEach((cv, i) => {
        const c = cv.getContext('2d');
        c.fillStyle = C.linea; c.fillRect(M, H - 62, W - 2 * M, 1);
        c.fillStyle = C.gris; c.font = `400 10px ${MONO}`; c.textAlign = 'left';
        c.fillText(d.contacto, M, H - 40);
        c.textAlign = 'right'; c.fillText('Página ' + (i + 1) + ' de ' + lista.length, W - M, H - 40); c.textAlign = 'left';
      });
    };
    const espacio = (h) => { if (y + h > H - 84) nueva(false); };
    nueva(true);

    // Datos del cliente
    const etiqueta = (t, x, yy) => { ctx.fillStyle = C.gris; ctx.font = `500 10px ${MONO}`; ctx.fillText(t.toUpperCase(), x, yy); };
    const valor = (t, x, yy, max) => { ctx.fillStyle = C.tinta; ctx.font = `700 14px ${SANS}`; envolver(ctx, t || '—', max).slice(0, 2).forEach((l, i) => ctx.fillText(l, x, yy + i * 18)); };
    const col = (W - 2 * M) / 3;
    etiqueta('Cliente', M, y); etiqueta('Negocio', M + col, y); etiqueta('Propuesta', M + 2 * col, y);
    valor(d.cliente.nombre, M, y + 22, col - 16); valor(d.cliente.negocio, M + col, y + 22, col - 16); valor(d.cot.modalidadNombre, M + 2 * col, y + 22, col - 16);
    y += 66;
    etiqueta('Teléfono', M, y); etiqueta('Correo', M + col, y); etiqueta('Estado', M + 2 * col, y);
    valor(d.cliente.telefono, M, y + 22, col - 16); valor(d.cliente.email, M + col, y + 22, col - 16); valor(d.estado || 'Nueva', M + 2 * col, y + 22, col - 16);
    y += 64;

    // Tabla(s): en cotizaciones v2 se separan el pago mensual y los servicios por proyecto.
    const cot = d.cot, v2 = cot.esquema === 2;
    const cx = { serv: M + 14, cant: M + 410, pu: M + 530, sub: W - M - 14 };
    const cabecera = () => {
      ctx.fillStyle = C.tinta; ctx.fillRect(M, y, W - 2 * M, 34);
      ctx.fillStyle = '#fff'; ctx.font = `500 10px ${MONO}`;
      ctx.fillText('SERVICIO', cx.serv, y + 21);
      ctx.textAlign = 'right'; ctx.fillText('CANT.', cx.cant + 30, y + 21); ctx.fillText('P. UNITARIO', cx.pu + 60, y + 21); ctx.fillText('SUBTOTAL', cx.sub, y + 21); ctx.textAlign = 'left';
      y += 34;
    };
    const titulo = (t) => { espacio(90); ctx.fillStyle = C.tinta; ctx.font = `800 16px ${SANS}`; ctx.fillText(t, M, y + 4); y += 18; };
    const tabla = (items) => {
      cabecera();
      items.forEach((it, i) => {
        ctx.font = `700 13px ${SANS}`;
        const lineas = envolver(ctx, it.nombre, 360);
        const alto = 22 + lineas.length * 17 + 14;
        if (y + alto > H - 84) { nueva(false); cabecera(); }
        if (i % 2) { ctx.fillStyle = C.suave; ctx.fillRect(M, y, W - 2 * M, alto); }
        ctx.fillStyle = C.tinta; ctx.font = `700 13px ${SANS}`;
        lineas.forEach((l, k) => ctx.fillText(l, cx.serv, y + 22 + k * 17));
        ctx.fillStyle = C.gris; ctx.font = `500 11px ${SANS}`;
        ctx.fillText((it.tipo === 'paquete' ? 'Paquete mensual' : (it.categoria || '')) + (it.unidad ? ' · por ' + it.unidad : ''), cx.serv, y + 22 + lineas.length * 17);
        ctx.fillStyle = C.tinta; ctx.font = `600 13px ${SANS}`; ctx.textAlign = 'right';
        ctx.fillText(String(it.cantidad), cx.cant + 30, y + 22);
        ctx.fillText((it.desde ? 'Desde ' : '') + N.dinero(it.precio), cx.pu + 60, y + 22);
        ctx.font = `800 13px ${SANS}`; ctx.fillText(N.dinero(it.subtotal), cx.sub, y + 22);
        ctx.textAlign = 'left';
        y += alto;
        ctx.fillStyle = C.linea; ctx.fillRect(M, y, W - 2 * M, 1);
      });
    };
    const fila = (t, v, fuerte) => {
      ctx.textAlign = 'right';
      ctx.fillStyle = fuerte ? C.tinta : C.gris; ctx.font = fuerte ? `800 15px ${SANS}` : `600 13px ${SANS}`;
      if (fuerte) { ctx.textAlign = 'left'; ctx.fillText(t, fuerte, y); ctx.textAlign = 'right'; } else ctx.fillText(t, cx.pu + 60, y);
      ctx.fillStyle = C.tinta; ctx.font = fuerte ? `800 22px ${SANS}` : `700 13px ${SANS}`;
      ctx.fillText(v, cx.sub, y);
      ctx.textAlign = 'left'; y += fuerte ? 34 : 24;
    };
    const caja = (texto, fondo) => {
      ctx.font = `600 12px ${SANS}`;
      const ls = envolver(ctx, texto, W - 2 * M - 28);
      espacio(ls.length * 16 + 30);
      ctx.fillStyle = fondo; ctx.fillRect(M, y, W - 2 * M, ls.length * 16 + 20);
      ctx.fillStyle = C.tinta; ls.forEach((l, i) => ctx.fillText(l, M + 14, y + 22 + i * 16));
      y += ls.length * 16 + 32;
    };
    if (v2) {
      const mens = cot.items.filter((i) => i.cobro === 'mensual'), proy = cot.items.filter((i) => i.cobro !== 'mensual');
      if (mens.length) { titulo('Contratación mensual'); tabla(mens); y += 22; fila('Total mensual', N.dinero(cot.mensual)); y += 10; }
      if (proy.length) { titulo('Servicios por proyecto (pago único)'); tabla(proy); y += 22; fila('Total del proyecto', N.dinero(cot.proyecto)); y += 10; }
      espacio(120);
      if (cot.descuento) fila('Descuento (' + cot.descuentoPct + '%)', '−' + N.dinero(cot.descuento));
      y += 8; ctx.fillStyle = C.lima; ctx.fillRect(cx.pu - 160, y - 24, cx.sub - cx.pu + 174, 44); y += 4;
      fila(proy.length && !mens.length ? 'Total del proyecto' : 'Total del primer mes', N.dinero(cot.total) + ' MXN', cx.pu - 146);
      if (mens.length && proy.length) { ctx.fillStyle = C.gris; ctx.font = `500 11px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText('Primer mes = pago mensual + servicios por proyecto. Después: ' + N.dinero(cot.mensual) + ' al mes.', cx.sub, y + 4); ctx.textAlign = 'left'; y += 22; }
      if ((cot.omitidos || []).length) caja('Sin costo adicional: ' + cot.omitidos.map((o) => o.nombre + ' (' + o.motivo + ')').join('; ') + '.', C.suave);
      if (cot.compromisoMeses) caja((cot.paquete ? cot.paquete.nombre : 'El paquete') + ' requiere una contratación inicial mínima de ' + cot.compromisoMeses + ' meses: ' + N.dinero(cot.mensual) + ' × ' + cot.compromisoMeses + ' = ' + N.dinero(cot.compromisoTotal) + ' MXN en el periodo inicial.', C.lima);
      if (cot.tieneCampana) caja('Presupuesto de anuncios NO incluido en esta cotización' + (cot.inversionPublicitaria ? ' (el cliente planea invertir ' + N.dinero(cot.inversionPublicitaria) + ' al mes)' : '') + '. ' + (d.notaPublicidad || 'Se paga directamente a la plataforma.'), C.suave);
    } else {
      tabla(cot.items);
      espacio(140);
      y += 24;
      fila('Subtotal', N.dinero(cot.subtotal));
      if (cot.descuento) fila('Descuento (' + cot.descuentoPct + '%)', '−' + N.dinero(cot.descuento));
      y += 8; ctx.fillStyle = C.lima; ctx.fillRect(cx.pu - 120, y - 22, cx.sub - cx.pu + 134, 40); y += 4;
      fila('Total estimado', N.dinero(cot.total) + ' MXN', cx.pu - 106);
    }

    if (d.cliente.observaciones) {
      ctx.font = `500 12px ${SANS}`;
      const ls = envolver(ctx, d.cliente.observaciones, W - 2 * M);
      espacio(40 + ls.length * 17); y += 12;
      etiqueta('Observaciones del cliente', M, y); y += 20;
      ctx.fillStyle = C.tinta; ctx.font = `500 12px ${SANS}`;
      ls.forEach((l) => { ctx.fillText(l, M, y); y += 17; });
    }
    if (d.nota) {
      ctx.font = `500 11px ${SANS}`;
      const ls = envolver(ctx, d.nota, W - 2 * M);
      espacio(30 + ls.length * 15); y += 16;
      ctx.fillStyle = C.gris; ls.forEach((l) => { ctx.fillText(l, M, y); y += 15; });
    }
    pie();
    return lista;
  }

  // PDF mínimo con una imagen JPEG por página.
  function armarPdf(jpegs) {
    const enc = new TextEncoder(), partes = [], offsets = [];
    let largo = 0;
    const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); largo += b.length; };
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const n = jpegs.length, objPag = (i) => 3 + i * 3;
    const obj = (id, cuerpo) => { offsets[id] = largo; add(id + ' 0 obj\n'); cuerpo(); add('\nendobj\n'); };
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add('<< /Type /Pages /Count ' + n + ' /Kids [' + jpegs.map((_, i) => objPag(i) + ' 0 R').join(' ') + '] >>'));
    jpegs.forEach((j, i) => {
      const p = objPag(i), img = p + 1, cont = p + 2, flujo = 'q 612 0 0 792 0 0 cm /Im' + i + ' Do Q';
      obj(p, () => add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im' + i + ' ' + img + ' 0 R >> >> /Contents ' + cont + ' 0 R >>'));
      obj(img, () => { add('<< /Type /XObject /Subtype /Image /Width ' + j.w + ' /Height ' + j.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.bytes.length + ' >>\nstream\n'); add(j.bytes); add('\nendstream'); });
      obj(cont, () => add('<< /Length ' + flujo.length + ' >>\nstream\n' + flujo + '\nendstream'));
    });
    const total = 3 + n * 3, xref = largo;
    let t = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (let i = 1; i < total; i++) t += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    add(t + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(partes, { type: 'application/pdf' });
  }

  /** datos: {folio, fecha(ISO), estado, cliente:{nombre,negocio,telefono,email,observaciones}, cot, vigenciaDias, nota, contacto} */
  N.pdfCotizacion = async function (datos) {
    const f = datos.fecha ? new Date(datos.fecha) : new Date();
    const vig = new Date(f.getTime() + (datos.vigenciaDias || 15) * 864e5);
    const opt = { day: '2-digit', month: 'long', year: 'numeric' };
    const d = Object.assign({}, datos, { emision: f.toLocaleDateString('es-MX', opt), vigencia: vig.toLocaleDateString('es-MX', opt) });
    const cvs = await paginas(d);
    const jpegs = cvs.map((cv) => {
      const b64 = cv.toDataURL('image/jpeg', 0.9).split(',')[1], bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { w: cv.width, h: cv.height, bytes };
    });
    return armarPdf(jpegs);
  };
  N.descargar = function (blob, nombre) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
})(window.NOVA);
