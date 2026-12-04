# NOVA Social Media — Instalación y uso del panel

## 1. Activar el servidor (una sola vez)

El servidor es un proyecto de Google Apps Script **propio de NOVA** (no comparte nada con Mi Invitación Xalapa):

- Proyecto: <https://script.google.com/d/15f92UhPO3OfOPALXMPcq4if7u5CjRlRBWwSXUXT4y0Mnlf73Jhs4sFrU/edit>
- URL pública del servidor (ya puesta en `js/config.js`): termina en `.../exec`

Pasos:

1. Abre el proyecto. Arriba, en el selector de funciones, elige **configurar** y pulsa **Ejecutar**.
2. Google pedirá permisos: *Revisar permisos → tu cuenta → Configuración avanzada → Ir a NOVA Social Media · Backend → Permitir*.
   Permisos que pide: Drive (para la carpeta NOVA), Hojas de cálculo (cotizaciones) y conexión externa (subidas grandes de video).
3. Al terminar, abre **Registro de ejecución**: verás el **código de activación** (formato `NOVA-XXXX-XXXX`, vale 7 días y un solo uso).
   `configurar` crea en tu Drive:
   ```
   NOVA SOCIAL MEDIA/
     PORTAFOLIO/ (DISEÑO GRÁFICO, FOTOGRAFÍA, GASTRONOMÍA, PRODUCTOS, MARCAS, VIDEOS, REELS, SPOTS, CAMPAÑAS)
     COTIZACIONES/   ← hoja «NOVA · Cotizaciones» y los PDF por mes
     GALERÍAS/
     RECURSOS/       ← imágenes de la página y miniaturas
     CONFIGURACIÓN/  ← catálogo.json, sitio.json, portafolio.json (privados)
   ```
   Se puede ejecutar otra vez sin perder nada: nunca sobrescribe datos existentes.
4. **Implementar → Gestionar implementaciones → lápiz → Versión: Nueva versión → Implementar.** (No cambies la URL.)
5. Abre `https://jorgearreolawebmx.github.io/nova.social.media/admin.html`, pulsa **Activar con código**, escribe el código y crea tu contraseña (mínimo 8 caracteres).

¿Olvidaste la contraseña? Ejecuta la función **restablecerAcceso** en el editor y usa el nuevo código del registro. Eso también cierra todas las sesiones abiertas.

## 2. Uso diario del panel (`admin.html`)

| Sección | Qué haces ahí |
|---|---|
| Dashboard | Cotizaciones recibidas, nuevas, atendidas, aceptadas, rechazadas, total del mes y las más recientes. |
| Cotizaciones | Buscar por nombre/negocio/folio/teléfono, filtrar por estado y fechas, cambiar estado, abrir detalle (descuento, notas internas, historial), PDF, WhatsApp al cliente, exportar CSV, eliminar (con confirmación). |
| Servicios y precios | Cambiar precios directamente en la lista (se guardan al salir del campo), activar/ocultar, editar, duplicar, eliminar, crear servicios y categorías, foto por servicio. Arrastra para ordenar. |
| Paquetes mensuales | Crear, editar, duplicar, activar/desactivar, eliminar; servicios incluidos con cantidades, beneficios, imagen y «destacado». Arrastra para ordenar. |
| Portafolio | Categorías del portafolio (renombrar, ocultar, crear) y orden de las galerías en la página. |
| Fotografías / Videos | Arrastra archivos desde tu computadora (o clic para elegir varios). Ves la vista previa antes de subir. Luego: editar título, categoría, **encuadre** (mover, zoom, formato 1:1, 4:5, 16:9…), ocultar o eliminar. El original en Drive no se modifica. |
| Galerías | Crear galería, agregar piezas de la biblioteca o subir directo, marcar portada (★), arrastrar para ordenar, elegir diseño (mosaico, cuadrícula, carrusel, editorial) y publicar/privada. Se guarda solo. |
| Información de la página | Textos e imágenes de portada, secciones (orden, nombre, mostrar/ocultar), nosotros, valores, preguntas frecuentes, contacto, WhatsApp, Facebook, Instagram, TikTok, pie. Pulsa **Publicar cambios**. |
| Configuración | Descuentos por modalidad, vigencia y notas de la cotización, enlaces a Drive, cambiar contraseña, cerrar todas las sesiones. |

**Ocultar vs. eliminar un archivo:** *Ocultar* lo quita de la página pero lo deja en el panel y en Drive. *Eliminar de Drive* lo manda a la papelera de Drive (recuperable 30 días desde Drive).

**Videos grandes:** se suben en partes de 8 MB directo a Drive con barra de progreso y reintentos; si la conexión falla, se reanuda desde la última parte confirmada. Límite: 4 GB por video, 60 MB por foto.

## 3. Seguridad

- No hay contraseñas, llaves ni tokens en el código público. La contraseña se guarda como hash con sal en las propiedades privadas del script.
- Cada acción del panel se valida en el servidor con un token de sesión (12 h). 10 intentos fallidos bloquean el acceso 15 minutos.
- El público solo puede leer el catálogo/página/portafolio publicados y **crear** una cotización (el servidor recalcula los precios; el cliente no puede alterarlos). No puede leer cotizaciones de nadie.
- La hoja de cotizaciones, los PDF y los JSON de configuración son privados en tu Drive. Solo los archivos del portafolio se comparten «cualquiera con el enlace» para poder verse en la página.

## 4. Desarrollo local (opcional)

```
node dev/servidor-local.mjs --codigo     # http://localhost:8790  (simula Apps Script, Drive y Sheets)
node dev/prueba-api.mjs NOVA-XXXX-XXXX   # 40 pruebas del servidor contra el simulador
```

Para actualizar el servidor real: `cd apps-script && clasp push`, y después en el editor *Gestionar implementaciones → Nueva versión*.
