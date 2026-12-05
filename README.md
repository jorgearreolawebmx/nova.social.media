
## Servicio de videos (Cloudflare)

Drive no permite que otros sitios reproduzcan sus archivos directamente, así que los videos del portafolio pasan por
`https://nova-videos.pages.dev/<id del archivo>` (carpeta `cloudflare/`, Cloudflare Pages Functions). El servicio pide el
archivo original a Drive y lo entrega con avance por rangos: el video arranca solo y en su calidad original. Solo entrega
videos registrados en la biblioteca (lo confirma `?accion=esVideo&id=` en Apps Script); no guarda copias ni secretos.
Si algo falla, el visor usa el reproductor de Drive. Publicar cambios: `cd cloudflare && npx wrangler pages deploy --branch main`.
