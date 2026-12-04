/**
 * NOVA SOCIAL MEDIA — Contenido inicial.
 * Se usa (1) en Apps Script para crear catalogo.json, sitio.json y portafolio.json la primera vez
 * y (2) en la página pública como respaldo mientras carga la información administrable.
 * Después de la instalación, todo se edita desde el panel (admin.html); este archivo ya no se toca.
 */
var NOVA_DEFAULTS = {
  catalogo: {
    rev: 1,
    categorias: [
      { id: 'diseno', nombre: 'Diseño gráfico', descripcion: 'Publicaciones, historias, carruseles y piezas publicitarias con una imagen consistente para tu marca.', icono: '✳', activa: true },
      { id: 'fotografia', nombre: 'Fotografía', descripcion: 'Producto, gastronomía, espacios y sesiones de marca para mostrar lo mejor de tu negocio.', icono: '◉', activa: true },
      { id: 'video', nombre: 'Producción audiovisual', descripcion: 'Grabación de contenido, videos comerciales y spots publicitarios en locación.', icono: '▶', activa: true },
      { id: 'edicion', nombre: 'Edición', descripcion: 'Tu material, listo para publicar: reels, subtítulos, color, spots y animación.', icono: '◐', activa: true },
      { id: 'gestion', nombre: 'Gestión de redes sociales', descripcion: 'Planeación, programación, textos y campañas para mantener tu marca activa.', icono: '↗', activa: true }
    ],
    servicios: [
      { id: 'diseno-publicacion', categoria: 'diseno', nombre: 'Diseño de publicación', descripcion: 'Una pieza estática para Facebook o Instagram.', precio: 150, unidad: 'diseño', desde: false, activo: true },
      { id: 'historia', categoria: 'diseno', nombre: 'Historia', descripcion: 'Diseño en formato vertical para historias.', precio: 80, unidad: 'historia', desde: false, activo: true },
      { id: 'carrusel', categoria: 'diseno', nombre: 'Carrusel', descripcion: 'Publicación deslizable de hasta 5 láminas.', precio: 300, unidad: 'carrusel', desde: false, activo: true },
      { id: 'lamina-extra', categoria: 'diseno', nombre: 'Lámina adicional de carrusel', descripcion: 'Por cada lámina extra.', precio: 40, unidad: 'lámina', desde: false, activo: true },
      { id: 'adaptacion', categoria: 'diseno', nombre: 'Adaptación a otro formato', descripcion: 'Ajuste de una pieza existente a otra medida.', precio: 50, unidad: 'adaptación', desde: false, activo: true },
      { id: 'diseno-publicitario', categoria: 'diseno', nombre: 'Diseño publicitario especial', descripcion: 'Composición de mayor complejidad para campañas y promociones.', precio: 250, unidad: 'diseño', desde: true, activo: true },
      { id: 'infografia', categoria: 'diseno', nombre: 'Infografía', descripcion: 'Información organizada de forma visual y clara.', precio: 400, unidad: 'infografía', desde: true, activo: true },

      { id: 'foto-producto', categoria: 'fotografia', nombre: 'Fotografía de producto', descripcion: 'Fotografía editada de producto sobre fondo o ambientada.', precio: 150, unidad: 'fotografía', desde: false, activo: true },
      { id: 'foto-gastronomica', categoria: 'fotografia', nombre: 'Fotografía gastronómica', descripcion: 'Platillos y bebidas con estilo editorial.', precio: 180, unidad: 'fotografía', desde: false, activo: true },
      { id: 'foto-comercial', categoria: 'fotografia', nombre: 'Fotografía comercial · sesión básica', descripcion: '1 hora · hasta 10 fotografías editadas.', precio: 1500, unidad: 'sesión', desde: true, activo: true },
      { id: 'sesion-comercial', categoria: 'fotografia', nombre: 'Sesión fotográfica comercial', descripcion: '2 horas · hasta 20 fotografías editadas.', precio: 2500, unidad: 'sesión', desde: true, activo: true },
      { id: 'foto-marca', categoria: 'fotografia', nombre: 'Fotografía de marca', descripcion: 'Sesión en locación para crear la biblioteca visual de tu marca.', precio: 3000, unidad: 'sesión', desde: true, activo: true },

      { id: 'grabacion-contenido', categoria: 'video', nombre: 'Grabación de contenido', descripcion: 'Grabación en locación · clips seleccionados.', precio: 1500, unidad: 'hora', desde: true, activo: true },
      { id: 'grabacion-comercial', categoria: 'video', nombre: 'Grabación comercial', descripcion: 'Producción de medio día para campañas y anuncios.', precio: 4500, unidad: 'jornada', desde: true, activo: true },
      { id: 'produccion-mixta', categoria: 'video', nombre: 'Producción de video', descripcion: 'Fotografía y video en una misma jornada (hasta 2 horas).', precio: 3000, unidad: 'producción', desde: true, activo: true },
      { id: 'spot-produccion', categoria: 'video', nombre: 'Spot publicitario', descripcion: 'Guion, grabación y edición de un spot completo.', precio: 6000, unidad: 'spot', desde: true, activo: true },

      { id: 'reel-basico', categoria: 'edicion', nombre: 'Edición básica de reel', descripcion: 'Con material proporcionado por el cliente.', precio: 350, unidad: 'video', desde: false, activo: true },
      { id: 'reel-avanzado', categoria: 'edicion', nombre: 'Edición avanzada de reel', descripcion: 'Ritmo, efectos, transiciones y recursos de edición.', precio: 800, unidad: 'video', desde: false, activo: true },
      { id: 'subtitulos', categoria: 'edicion', nombre: 'Subtítulos', descripcion: 'Subtítulos dinámicos para un video.', precio: 150, unidad: 'video', desde: false, activo: true },
      { id: 'correccion-color', categoria: 'edicion', nombre: 'Corrección de color', descripcion: 'Ajuste y estilo de color por video.', precio: 250, unidad: 'video', desde: false, activo: true },
      { id: 'spot-corto', categoria: 'edicion', nombre: 'Edición de spot · 15 a 30 s', descripcion: 'Edición con material proporcionado.', precio: 900, unidad: 'spot', desde: false, activo: true },
      { id: 'spot-largo', categoria: 'edicion', nombre: 'Edición de spot · 30 a 60 s', descripcion: 'Edición con material proporcionado.', precio: 1500, unidad: 'spot', desde: false, activo: true },
      { id: 'animacion', categoria: 'edicion', nombre: 'Animación y efectos', descripcion: 'Textos animados, motion graphics y efectos.', precio: 1200, unidad: 'video', desde: true, activo: true },

      { id: 'planeacion', categoria: 'gestion', nombre: 'Planeación de contenido', descripcion: 'Calendario mensual de publicaciones por cuenta.', precio: 800, unidad: 'cuenta / mes', desde: false, activo: true },
      { id: 'programacion', categoria: 'gestion', nombre: 'Programación de publicaciones', descripcion: 'Publicación programada en una red social.', precio: 500, unidad: 'cuenta / mes', desde: false, activo: true },
      { id: 'administracion', categoria: 'gestion', nombre: 'Administración de redes', descripcion: 'Seguimiento y organización de la cuenta (no incluye atención de mensajes).', precio: 1200, unidad: 'cuenta / mes', desde: false, activo: true },
      { id: 'redaccion', categoria: 'gestion', nombre: 'Redacción publicitaria', descripcion: 'Texto para publicación o anuncio.', precio: 60, unidad: 'texto', desde: false, activo: true },
      { id: 'campana', categoria: 'gestion', nombre: 'Campaña publicitaria', descripcion: 'Configuración y seguimiento. La inversión en anuncios se paga aparte.', precio: 1500, unidad: 'campaña', desde: true, activo: true }
    ],
    paquetes: [
      { id: 'mini', nombre: 'NOVA Mini', tipo: 'Diseño', etiqueta: 'Para empezar', descripcion: 'Una presencia visual cuidada, sin complicaciones.', precio: 900, periodicidad: 'mensual',
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 8, texto: '8 diseños estáticos para redes' }],
        beneficios: ['Formato para Facebook o Instagram', 'Diseño con fotografías y material del cliente', '1 ronda de ajustes por diseño'], imagen: null, destacado: false, activo: true },
      { id: 'activo', nombre: 'NOVA Activo', tipo: 'Diseño', etiqueta: 'Más elegido', descripcion: 'Para mantener tus redes frescas durante todo el mes.', precio: 1500, periodicidad: 'mensual',
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 15, texto: '15 diseños estáticos para redes' }],
        beneficios: ['Formato para Facebook o Instagram', 'Diseño con fotografías y material del cliente', '1 ronda de ajustes por diseño'], imagen: null, destacado: true, activo: true },
      { id: 'volumen', nombre: 'NOVA Volumen', tipo: 'Diseño', etiqueta: 'Mayor volumen', descripcion: 'Más contenido, mejor ritmo y un precio por diseño menor.', precio: 2800, periodicidad: 'mensual',
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 30, texto: '30 diseños estáticos para redes' }],
        beneficios: ['Formato para Facebook o Instagram', 'Diseño con fotografías y material del cliente', '1 ronda de ajustes por diseño'], imagen: null, destacado: false, activo: true },
      { id: 'presencia', nombre: 'NOVA Presencia', tipo: 'Gestión', etiqueta: 'Presencia', descripcion: 'Diseño, textos y programación para una red social.', precio: 1499, periodicidad: 'mensual',
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 8, texto: '8 diseños para publicaciones' }, { servicio: 'redaccion', cantidad: 8, texto: '8 textos para publicaciones' }, { servicio: 'planeacion', cantidad: 1, texto: 'Calendario mensual de contenido' }, { servicio: 'programacion', cantidad: 1, texto: 'Programación en 1 red social' }],
        beneficios: ['Diseño digital y programación incluidos'], imagen: null, destacado: false, activo: true },
      { id: 'activa', nombre: 'NOVA Activa', tipo: 'Gestión', etiqueta: 'Actividad', descripcion: 'Más publicaciones e historias en dos redes.', precio: 2499, periodicidad: 'mensual',
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 12, texto: '12 diseños para publicaciones' }, { servicio: 'historia', cantidad: 4, texto: '4 historias diseñadas' }, { servicio: 'redaccion', cantidad: 12, texto: '12 textos para publicaciones' }, { servicio: 'programacion', cantidad: 2, texto: 'Calendario y programación en 2 redes' }],
        beneficios: ['Diseño digital y programación incluidos'], imagen: null, destacado: false, activo: true },
      { id: 'crecimiento', nombre: 'NOVA Crecimiento', tipo: 'Gestión', etiqueta: 'Crecimiento', descripcion: 'Gestión completa con reels editados y reporte básico.', precio: 3499, periodicidad: 'mensual',
        incluye: [{ servicio: 'diseno-publicacion', cantidad: 12, texto: '12 diseños para publicaciones' }, { servicio: 'historia', cantidad: 8, texto: '8 historias diseñadas' }, { servicio: 'reel-basico', cantidad: 4, texto: '4 reels editados con material del cliente' }, { servicio: 'programacion', cantidad: 2, texto: 'Calendario, programación en 2 redes y reporte básico' }],
        beneficios: ['Diseño digital y programación incluidos', 'Reporte básico mensual'], imagen: null, destacado: true, activo: true }
    ],
    config: {
      descuentos: { mensual: 0, proyecto: 0, individual: 0 },
      vigenciaDias: 15,
      notaCotizacion: 'Cotización preliminar. El precio final puede variar según los requerimientos, traslados y complejidad del proyecto. Fotografía y grabación presenciales fuera de Xalapa, modelos, props y renta de locación se cotizan aparte.',
      notaPaquetes: 'Los planes de administración incluyen diseño digital y programación. No incluyen fotografía, grabación, atención de mensajes ni inversión en publicidad. Los diseños no se acumulan para el siguiente mes.'
    }
  },

  sitio: {
    rev: 1,
    anuncio: 'Diseño y contenido para marcas que quieren crecer · Xalapa, Veracruz',
    secciones: [
      { id: 'inicio', nombre: 'Inicio', visible: true },
      { id: 'servicios', nombre: 'Servicios', visible: true },
      { id: 'paquetes', nombre: 'Paquetes', visible: true },
      { id: 'cotizador', nombre: 'Personalizar paquete', visible: true },
      { id: 'portafolio', nombre: 'Portafolio', visible: true },
      { id: 'nosotros', nombre: 'Nosotros', visible: true },
      { id: 'contacto', nombre: 'Contacto', visible: true }
    ],
    hero: {
      etiqueta: 'Estudio creativo · Social media',
      titulo: 'Tu marca merece',
      tituloAcento: 'destacar.',
      subtitulo: 'Creamos diseños, fotografías y videos que hacen que tu negocio se vea tan bien como lo que ofrece.',
      imagen: { src: 'assets/portada-nova.webp', x: 50, y: 50, zoom: 1 },
      botonPrincipal: 'Personaliza tu paquete',
      botonSecundario: 'Ver paquetes',
      datos: [
        { valor: '$150', texto: 'por diseño individual' },
        { valor: '$900', texto: 'paquetes desde / mes' },
        { valor: 'A tu medida', texto: 'foto y video en locación' }
      ]
    },
    bienvenida: {
      titulo: 'Todo lo que tu marca necesita para comunicar.',
      texto: 'Contrata solamente lo que necesitas o combina diferentes servicios. Tú decides cuánto contenido crear y cuándo llevar tu marca al siguiente nivel.'
    },
    servicios: {
      titulo: 'Lo que hacemos',
      texto: 'Elige una categoría para conocer cada servicio, su precio por unidad y agregarlo directamente a tu cotización.',
      imagenes: {}
    },
    paquetes: {
      titulo: 'Crece a tu ritmo. Invierte a tu manera.',
      texto: 'Empieza con lo esencial. Puedes contratar servicios por separado o elegir un paquete mensual con precio preferencial.'
    },
    cotizador: {
      titulo: 'Personaliza tu paquete',
      texto: 'Construye tu paquete desde cero: agrega servicios, ajusta cantidades y conoce tu total al momento.'
    },
    portafolio: {
      titulo: 'Portafolio',
      texto: 'Una selección de diseños, fotografías y videos creados para marcas que quieren verse diferente.'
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
      { pregunta: '¿Los paquetes incluyen fotografía o grabación?', respuesta: 'No. Los paquetes de diseño y administración utilizan fotografías, videos y material que proporciona el cliente. Las sesiones fotográficas y grabaciones presenciales se contratan por separado.' },
      { pregunta: '¿Puedo contratar solamente un diseño?', respuesta: 'Sí. Puedes contratar diseños individuales desde $150 o elegir uno de los paquetes mensuales para obtener un precio promedio menor.' },
      { pregunta: '¿Qué pasa si necesito cambios?', respuesta: 'Los paquetes de diseño incluyen una ronda de ajustes por pieza. Cambios de concepto, textos nuevos o modificaciones adicionales pueden cotizarse por separado.' },
      { pregunta: '¿La publicidad pagada está incluida?', respuesta: 'No. La inversión en anuncios de Meta, TikTok u otras plataformas se paga directamente a cada plataforma y no está incluida en nuestros servicios.' },
      { pregunta: '¿Trabajan fuera de Xalapa?', respuesta: 'Sí. Podemos cotizar proyectos en otras ciudades. Los gastos de traslado y, cuando corresponda, viáticos se calculan según la ubicación.' }
    ],
    contacto: {
      titulo: 'Hagamos que tu marca se vea diferente.',
      texto: 'Cuéntanos qué necesitas. Creamos una propuesta a la medida de tu negocio.',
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
      texto: 'Diseño, contenido y creatividad para marcas en movimiento.',
      legal: 'NOVA Social Media. Todos los derechos reservados.'
    }
  },

  portafolio: {
    rev: 1,
    categorias: [
      { id: 'diseno-grafico', nombre: 'Diseño gráfico', carpeta: 'DISEÑO GRÁFICO', activa: true },
      { id: 'fotografia', nombre: 'Fotografía', carpeta: 'FOTOGRAFÍA', activa: true },
      { id: 'gastronomia', nombre: 'Gastronomía', carpeta: 'GASTRONOMÍA', activa: true },
      { id: 'productos', nombre: 'Productos', carpeta: 'PRODUCTOS', activa: true },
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
