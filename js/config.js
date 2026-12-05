// Conexión de la página con el servidor de NOVA (Google Apps Script).
// La URL /exec es pública por diseño (los clientes envían cotizaciones a ella); no es una credencial.
// La administración está protegida en el servidor con contraseña y sesiones.
window.NOVA_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxDEWETdbAyl2s_CyzOYZABFrVQa4vaeToKfrGoPVgyncY-eKymAIyl1_eH9oODD7MA/exec',
  MEDIA_BASE: '',
  // Servicio de videos (Cloudflare, carpeta cloudflare/): entrega el archivo original de Drive para reproducirlo a máxima calidad.
  VIDEO_BASE: 'https://nova-videos.pages.dev'
};
