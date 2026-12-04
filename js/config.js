// Conexión de la página con el servidor de NOVA (Google Apps Script).
// La URL /exec es pública por diseño (los clientes envían cotizaciones a ella); no es una credencial.
// La administración está protegida en el servidor con contraseña y sesiones.
window.NOVA_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxDEWETdbAyl2s_CyzOYZABFrVQa4vaeToKfrGoPVgyncY-eKymAIyl1_eH9oODD7MA/exec',
  MEDIA_BASE: ''
};
