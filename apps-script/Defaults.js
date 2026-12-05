/**
 * NOVA SOCIAL MEDIA — Contenido inicial (esquema 2: tres paquetes y tarifas de lanzamiento).
 * Se usa (1) en Apps Script para crear catalogo.json, sitio.json y portafolio.json la primera vez,
 * (2) en Apps Script para migrar una sola vez el catálogo anterior (seis paquetes) a este esquema, y
 * (3) en la página pública como respaldo mientras carga la información administrable.
 * Después de la instalación, todo se edita desde el panel (admin.html): precios, paquetes y textos.
 *
 * Campos importantes del catálogo:
 *   servicio.cobro      'mensual' (se suma al pago de cada mes) o 'unico' (servicio por proyecto, pago único)
 *   servicio.grupo      servicios del mismo grupo son excluyentes (p. ej. gestión 15 o 30)
 *   servicio.requiere   'base': solo se cobra si hay un paquete o un servicio de gestión (red social adicional)
 *   paquete.bloquea     servicios que el paquete ya incluye y que el cotizador nunca vuelve a cobrar
 *   paquete.compromisoMeses / sesionHoras / redAdicional   condiciones comerciales editables
 */
var NOVA_DEFAULTS = {
  catalogo: {
    rev: 1,
    esquema: 2,
    categorias: [
      { id: 'diseno', nombre: 'Diseño', descripcion: 'Publicaciones originales y adaptaciones con una imagen consistente para tu marca.', icono: '✳', activa: true },
      { id: 'gestion', nombre: 'Gestión de contenido', descripcion: 'Organizamos, redactamos, calendarizamos y publicamos tu contenido en tus redes.', icono: '↗', activa: true },
      { id: 'edicion', nombre: 'Edición de video', descripcion: 'Reels editados con tu material en tres niveles de edición.', icono: '▶', activa: true },
      { id: 'produccion', nombre: 'Fotografía y video', descripcion: 'Producciones especiales de 5 horas para fotografía, video o ambos.', icono: '◉', activa: true },
      { id: 'publicidad', nombre: 'Publicidad', descripcion: 'Gestión de campañas en Meta Ads, Google Ads y TikTok Ads. El presupuesto de anuncios lo pagas directo a la plataforma.', icono: '◎', activa: true }
    ],
    servicios: [
      { id: 'diseno-publicacion', categoria: 'diseno', nombre: 'Diseño individual de publicación', descripcion: 'Un diseño original para tu red social.', precio: 150, unidad: 'diseño', cobro: 'unico', desde: false, activo: true,
        detalles: ['Diseño original de la publicación', 'Una ronda de ajustes', 'Archivo listo para publicar'] },
      { id: 'adaptacion', categoria: 'diseno', nombre: 'Adaptación a otro formato', descripcion: 'Ajuste de una pieza existente a otra medida (historia, portada, banner).', precio: 50, unidad: 'adaptación', cobro: 'unico', desde: false, activo: true, detalles: [] },

      { id: 'gestion-15', categoria: 'gestion', nombre: 'Gestión y programación · hasta 15 publicaciones', descripcion: 'Publicamos y organizamos el contenido que tú o NOVA diseñan.', precio: 1000, unidad: 'mes', cobro: 'mensual', grupo: 'gestion', desde: false, activo: true,
        detalles: ['Organización del contenido', 'Redacción de textos sencillos para las publicaciones', 'Carga del material proporcionado', 'Calendarización', 'Programación y publicación en una red social', 'No incluye diseños, fotografía, grabación, campañas ni atención de mensajes privados'] },
      { id: 'gestion-30', categoria: 'gestion', nombre: 'Gestión y programación · hasta 30 publicaciones', descripcion: 'El mismo servicio de gestión para un calendario más intenso.', precio: 1500, unidad: 'mes', cobro: 'mensual', grupo: 'gestion', desde: false, activo: true,
        detalles: ['Organización del contenido', 'Redacción de textos sencillos para las publicaciones', 'Carga del material proporcionado', 'Calendarización', 'Programación y publicación en una red social', 'No incluye diseños, fotografía, grabación, campañas ni atención de mensajes privados'] },
      { id: 'red-adicional', categoria: 'gestion', nombre: 'Red social adicional', descripcion: 'Adaptación del mismo contenido y su programación en otra plataforma.', precio: 500, unidad: 'red / mes', cobro: 'mensual', requiere: 'base', desde: false, activo: true,
        detalles: ['Se suma a un paquete o a la gestión de contenido', 'No son diseños originales nuevos: es el mismo contenido adaptado'] },

      { id: 'reel-basico', categoria: 'edicion', nombre: 'Reel básico', descripcion: 'Edición limpia con tu material.', precio: 350, unidad: 'reel', cobro: 'unico', desde: false, activo: true,
        detalles: ['Hasta 30 segundos', 'Cortes sencillos', 'Música', 'Textos básicos', 'Edición limpia'] },
      { id: 'reel-intermedio', categoria: 'edicion', nombre: 'Reel intermedio', descripcion: 'Ritmo dinámico, subtítulos y color.', precio: 550, unidad: 'reel', cobro: 'unico', desde: false, activo: true,
        detalles: ['Hasta 45 segundos', 'Subtítulos', 'Transiciones', 'Ritmo dinámico', 'Corrección de color', 'Edición de audio'] },
      { id: 'reel-profesional', categoria: 'edicion', nombre: 'Reel profesional', descripcion: 'Narrativa audiovisual y edición avanzada.', precio: 900, unidad: 'reel', cobro: 'unico', desde: false, activo: true,
        detalles: ['Hasta 60 segundos', 'Narrativa audiovisual', 'Motion graphics', 'Textos animados', 'Efectos visuales', 'Diseño de sonido', 'Edición avanzada'] },

      { id: 'cobertura-foto', categoria: 'produccion', nombre: 'Cobertura fotográfica', descripcion: 'Producción especial de fotografía.', precio: 1500, unidad: 'cobertura', cobro: 'unico', desde: false, activo: true,
        detalles: ['5 horas de producción', 'Producción especial, distinta de la sesión mensual de NOVA PRO'] },
      { id: 'cobertura-video', categoria: 'produccion', nombre: 'Cobertura de video', descripcion: 'Producción especial de video.', precio: 1500, unidad: 'cobertura', cobro: 'unico', desde: false, activo: true,
        detalles: ['5 horas de producción', 'Producción especial, distinta de la sesión mensual de NOVA PRO'] },
      { id: 'cobertura-combinada', categoria: 'produccion', nombre: 'Cobertura combinada de fotografía y video', descripcion: 'Fotografía y video en la misma producción.', precio: 3000, unidad: 'cobertura', cobro: 'unico', desde: false, activo: true,
        detalles: ['5 horas de producción', 'Fotografía y video', 'Producción especial, distinta de la sesión mensual de NOVA PRO'] },

      { id: 'campana', categoria: 'publicidad', nombre: 'Gestión de campaña publicitaria', descripcion: 'Una campaña en Meta Ads (Facebook e Instagram), Google Ads o TikTok Ads.', precio: 1500, unidad: 'campaña / mes', cobro: 'mensual', desde: false, activo: true,
        detalles: ['Configuración y seguimiento de la campaña', 'Honorarios de NOVA por la gestión', 'El presupuesto de anuncios NO está incluido: lo decides tú y lo pagas directo a la plataforma', 'Para una campaña adicional o una segunda plataforma, solicita una cotización'] }
    ],
    paquetes: [
      { id: 'diseno-15', nombre: 'NOVA DISEÑO 15', tipo: 'Diseño', etiqueta: 'Mes a mes', descripcion: 'Para negocios que necesitan mantener una presencia visual profesional en redes sociales.',
        precio: 1500, periodicidad: 'mensual', compromisoMeses: 0, sesionHoras: 0, redAdicional: true,
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 15, texto: '15 diseños originales de publicaciones al mes' }, { servicio: '', cantidad: 0, texto: 'Una red social' },
          { servicio: '', cantidad: 0, texto: 'Diseño gráfico de las publicaciones' }, { servicio: '', cantidad: 0, texto: 'Una ronda de ajustes por diseño' }, { servicio: '', cantidad: 0, texto: 'Entrega de archivos listos para publicar' }],
        noIncluye: ['Administración y programación', 'Fotografía y grabación', 'Edición de video'],
        condiciones: 'El cliente proporciona fotografías, información, promociones y materiales necesarios. Red social adicional: adaptamos el mismo contenido a otra red; no son 15 diseños originales nuevos.',
        beneficios: [], bloquea: [], pilares: [], imagen: null, destacado: false, activo: true },
      { id: 'diseno-30', nombre: 'NOVA DISEÑO 30', tipo: 'Diseño', etiqueta: 'Mes a mes', descripcion: 'Para negocios que necesitan una mayor cantidad de contenido gráfico durante el mes.',
        precio: 3000, periodicidad: 'mensual', compromisoMeses: 0, sesionHoras: 0, redAdicional: true,
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 30, texto: '30 diseños originales de publicaciones al mes' }, { servicio: '', cantidad: 0, texto: 'Una red social' },
          { servicio: '', cantidad: 0, texto: 'Diseño gráfico' }, { servicio: '', cantidad: 0, texto: 'Una ronda de ajustes por diseño' }, { servicio: '', cantidad: 0, texto: 'Archivos listos para publicar' }],
        noIncluye: ['Administración y programación', 'Fotografía y grabación', 'Edición de video'],
        condiciones: 'El cliente proporciona fotografías, información, promociones y materiales necesarios. Red social adicional: adaptamos el mismo contenido a otra red; no son 30 diseños originales nuevos.',
        beneficios: [], bloquea: [], pilares: [], imagen: null, destacado: false, activo: true },
      { id: 'pro', nombre: 'NOVA PRO', tipo: 'Gestión integral', etiqueta: 'Servicio integral', descripcion: 'Nuestro paquete integral de gestión de redes sociales: diseño, contenido, producción, administración y publicidad.',
        precio: 5500, periodicidad: 'mensual', compromisoMeses: 6, sesionHoras: 2, redAdicional: true,
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 30, texto: '30 diseños originales de publicaciones al mes' }, { servicio: 'reel-intermedio', cantidad: 6, texto: '6 reels editados al mes' },
          { servicio: '', cantidad: 0, texto: 'Redacción de textos para las publicaciones' }, { servicio: '', cantidad: 0, texto: 'Planeación mensual de contenido' }, { servicio: '', cantidad: 0, texto: 'Calendario de publicaciones' },
          { servicio: 'gestion-30', cantidad: 1, texto: 'Programación y publicación del contenido' }, { servicio: '', cantidad: 0, texto: 'Administración de una red social' },
          { servicio: 'campana', cantidad: 1, texto: 'Gestión de una campaña publicitaria al mes' }, { servicio: '', cantidad: 0, texto: 'Una sesión mensual de levantamiento de material fotográfico y audiovisual' }],
        noIncluye: ['Presupuesto publicitario', 'Atención ilimitada de mensajes privados', 'Atención de ventas por chat', 'Producciones extraordinarias', 'Coberturas adicionales', 'Modelos, actores o renta de locación', 'Desplazamientos extraordinarios', 'Edición avanzada especial fuera del alcance de los seis reels incluidos'],
        condiciones: 'La sesión mensual incluida es de hasta {horas} horas en una sola locación dentro de Xalapa y sirve para generar fotografías y videos originales para el contenido del mes. Los seis reels utilizan principalmente ese material y tienen edición estándar o intermedia. No es una cobertura de 5 horas.',
        beneficios: [], bloquea: ['gestion-15', 'gestion-30', 'campana'], pilares: ['Diseño', 'Contenido', 'Producción', 'Administración', 'Publicidad'], imagen: null, destacado: true, activo: true }
    ],
    config: {
      vigenciaDias: 15,
      notaCotizacion: 'Tarifas iniciales de NOVA Social Media, en pesos mexicanos. Cotización preliminar: el precio final puede variar según los requerimientos del proyecto. Traslados fuera de Xalapa, modelos, props y renta de locación se cotizan aparte.',
      notaPaquetes: 'Los diseños no se acumulan para el siguiente mes. El cliente proporciona la información y el material necesarios.',
      notaPublicidad: 'El presupuesto para anuncios no está incluido en nuestros honorarios. Tú decides cuánto invertir y lo pagas directamente a Meta, Google o TikTok. No prometemos resultados garantizados.'
    }
  },

  sitio: {
    rev: 1,
    esquema: 2,
    anuncio: 'Diseño, contenido y estrategia · Xalapa, Veracruz',
    secciones: [
      { id: 'inicio', nombre: 'Inicio', visible: true },
      { id: 'portafolio', nombre: 'Portafolio', visible: true },
      { id: 'servicios', nombre: 'Servicios', visible: true },
      { id: 'paquetes', nombre: 'Paquetes', visible: true },
      { id: 'cotizador', nombre: 'Personaliza tu paquete', visible: true },
      { id: 'nosotros', nombre: 'Nosotros', visible: true },
      { id: 'contacto', nombre: 'Contacto', visible: true }
    ],
    hero: {
      etiqueta: 'NOVA Social Media',
      titulo: 'Diseño, contenido y estrategia para marcas que quieren',
      tituloAcento: 'destacar.',
      subtitulo: 'Somos un estudio creativo en Xalapa. Creamos diseño, fotografía, video y gestión de redes para que tu negocio se vea tan bien como lo que ofrece.',
      imagen: { src: 'assets/portada-nova.webp', x: 50, y: 50, zoom: 1 },
      botonPrincipal: 'Ver nuestro trabajo',
      botonSecundario: 'Conocer paquetes',
      botonTerciario: 'Personalizar mi paquete',
      datos: []
    },
    bienvenida: {
      titulo: 'Lo que hacemos. Todo en un mismo equipo.',
      texto: 'Diseño, gestión de contenido, edición de video, producción y publicidad. Elige una categoría para conocer cada servicio.'
    },
    servicios: {
      titulo: 'Lo que hacemos',
      texto: 'Conoce cada servicio y su alcance. Puedes sumarlos a un paquete o armar tu cotización desde cero.',
      imagenes: {}
    },
    paquetes: {
      titulo: 'Tres paquetes. Una opción para cada etapa.',
      texto: 'Dos paquetes de diseño mes a mes y un servicio integral para quien quiere que nos encarguemos de todo.'
    },
    adicionales: {
      titulo: 'Servicios adicionales',
      texto: 'Súmalos a tu paquete o contrátalos por separado. Abre cada categoría para ver sus opciones.'
    },
    cotizador: {
      titulo: 'Personaliza tu paquete',
      texto: 'Elige un paquete, agrégale lo que necesites o arma tu cotización desde cero. Verás tu pago mensual y tus servicios por proyecto por separado.'
    },
    portafolio: {
      titulo: 'Nuestro trabajo',
      texto: 'Diseño, fotografía y video creados para marcas que quieren verse diferente. Elige una categoría para explorar.'
    },
    pro: {
      titulo: '¿Por qué trabajar durante seis meses?',
      texto: 'Las redes sociales necesitan constancia, tiempo de observación, pruebas y ajustes. Seis meses nos dan información suficiente para construir una estrategia con fundamentos, no con suposiciones.',
      etapas: [
        { titulo: 'Mes 1 · Conocer la marca', texto: 'Analizamos el negocio, su público, competencia, comunicación y objetivos.' },
        { titulo: 'Meses 2 y 3 · Construir presencia', texto: 'Publicamos contenido constante, probamos formatos y comenzamos a identificar los temas y publicaciones con mejores respuestas.' },
        { titulo: 'Meses 4 y 5 · Optimizar', texto: 'Revisamos el desempeño de las publicaciones y campañas y ajustamos la estrategia.' },
        { titulo: 'Mes 6 · Evaluar y proyectar', texto: 'Analizamos el avance, identificamos oportunidades y proponemos nuevas acciones.' }
      ],
      nota: 'No prometemos ventas, seguidores ni resultados garantizados: prometemos trabajo constante, medición y ajustes. La permanencia mínima aplica solo a NOVA PRO; los paquetes de diseño se contratan mes a mes.'
    },
    nosotros: {
      titulo: 'Somos NOVA Social Media',
      texto: 'Somos un estudio creativo en Xalapa, Veracruz. Creamos diseño gráfico, fotografía, video y contenido para redes sociales con una idea clara: que tu marca se vea tan bien como lo que ofrece.\n\nTrabajamos contigo de forma cercana, con precios claros y entregas organizadas, para que tengas contenido constante sin complicaciones.',
      imagen: null,
      valores: [
        { titulo: 'Estrategia', texto: 'Cada pieza tiene un propósito dentro de tu comunicación.' },
        { titulo: 'Diseño', texto: 'Una identidad visual cuidada y consistente.' },
        { titulo: 'Producción', texto: 'Fotografía y video en locación cuando tu marca lo necesita.' },
        { titulo: 'Constancia', texto: 'Contenido organizado para que tus redes se mantengan activas.' }
      ]
    },
    faq: [
      { pregunta: '¿Los paquetes de diseño incluyen fotografía o administración?', respuesta: 'No. NOVA DISEÑO 15 y 30 incluyen diseño gráfico para una red social con el material que nos proporcionas. La gestión, la fotografía y el video se pueden sumar como servicios adicionales o con NOVA PRO.' },
      { pregunta: '¿Qué es una red social adicional?', respuesta: 'Adaptamos el mismo contenido y, si contratas gestión, lo programamos en otra plataforma. Cuesta $500 mensuales por red; no son diseños originales nuevos.' },
      { pregunta: '¿Por qué NOVA PRO pide seis meses?', respuesta: 'Porque la gestión integral necesita tiempo para conocer la marca, publicar con constancia, medir y ajustar. Los paquetes de diseño se contratan mes a mes, sin permanencia.' },
      { pregunta: '¿La publicidad pagada está incluida?', respuesta: 'Nuestros honorarios de gestión sí; el presupuesto de anuncios no. Tú decides cuánto invertir y lo pagas directamente a Meta, Google o TikTok.' },
      { pregunta: '¿Trabajan fuera de Xalapa?', respuesta: 'Sí. Los traslados fuera de Xalapa y, cuando corresponda, viáticos se cotizan según la ubicación.' }
    ],
    contacto: {
      titulo: 'Hagamos que tu marca se vea diferente.',
      texto: 'Escríbenos por el medio que prefieras y te enviamos información sin compromiso.',
      whatsapp: '522283152714',
      telefono: '228 315 2714',
      email: '',
      facebook: 'https://www.facebook.com/profile.php?id=61587541642146',
      instagram: '',
      tiktok: '',
      ubicacion: 'Xalapa, Veracruz, México',
      horario: 'Lunes a viernes · 9:00 a 18:00',
      mensajeWhatsapp: 'Hola, NOVA Social Media. Me gustaría información sobre sus servicios.'
    },
    footer: {
      texto: 'Diseño, contenido y estrategia para marcas que quieren destacar.',
      legal: 'NOVA Social Media. Todos los derechos reservados.'
    }
  },

  portafolio: {
    rev: 1,
    categorias: [
      { id: 'diseno-grafico', nombre: 'Diseño gráfico', carpeta: 'DISEÑO GRÁFICO', activa: true },
      { id: 'fotografia', nombre: 'Fotografía', carpeta: 'FOTOGRAFÍA', activa: true },
      { id: 'productos', nombre: 'Productos', carpeta: 'PRODUCTOS', activa: true },
      { id: 'gastronomia', nombre: 'Gastronomía', carpeta: 'GASTRONOMÍA', activa: true },
      { id: 'marcas', nombre: 'Marcas', carpeta: 'MARCAS', activa: true },
      { id: 'videos', nombre: 'Videos', carpeta: 'VIDEOS', activa: true },
      { id: 'reels', nombre: 'Reels', carpeta: 'REELS', activa: true },
      { id: 'spots', nombre: 'Spots publicitarios', carpeta: 'SPOTS', activa: true },
      { id: 'campanas', nombre: 'Campañas', carpeta: 'CAMPAÑAS', activa: true }
    ],
    galerias: [],
    medios: []
  }
};
