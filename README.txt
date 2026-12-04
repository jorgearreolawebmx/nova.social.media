NOVA SOCIAL MEDIA — SITIO WEB

CONTENIDO
- index.html: página principal.
- styles.css: estilos y adaptación móvil.
- script.js: cotizador, selección de paquetes y WhatsApp.
- assets/portada-nova.webp: portada proporcionada.
- assets/logo-nova.webp: logotipo proporcionado, recortado a su área visible.

CÓMO PROBAR
1. Descomprime la carpeta.
2. Abre index.html en un navegador.

CÓMO PUBLICAR
El sitio es estático y puede publicarse en GitHub Pages, Netlify o cualquier hosting que permita alojar HTML, CSS, JavaScript e imágenes. Sube todos los archivos conservando la estructura de carpetas.

CONFIGURAR WHATSAPP
Abre script.js y localiza al inicio:

const NOVA_CONFIG = {
  whatsappNumber: '',
  currency: 'MXN'
};

Escribe el número oficial en formato internacional, solo números y sin +, espacios ni guiones. Ejemplo ilustrativo para México: 5212281234567.
Si se deja vacío, los botones abrirán WhatsApp con el mensaje preparado y permitirán elegir el contacto.

EDITAR PRECIOS
En script.js:
- El objeto `plans` contiene los paquetes y sus precios.
- El arreglo `services` contiene los servicios individuales y sus precios.
En index.html también deben actualizarse los precios visibles en las tarjetas y tablas para que coincidan con script.js.

NOTAS COMERCIALES
- Los paquetes de diseño usan material proporcionado por el cliente.
- Fotografía y grabación presenciales son adicionales.
- Los traslados fuera de Xalapa y requerimientos especiales se cotizan aparte.
- Los precios son una propuesta comercial inicial y pueden editarse.
