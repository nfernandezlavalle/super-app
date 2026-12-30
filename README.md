# Qué falta en casa

Lista de supermercado y stock del hogar que se instala en el celular como una app. Calcula cuánto dura cada producto y sugiere qué reponer.

## Instalar

1. Abrí https://nfernandezlavalle.github.io/super-app/ en el teléfono.
2. **iPhone:** en Safari, Compartir → Agregar a inicio. **Android:** en Chrome, menú → Instalar app.

Después funciona sin internet, salvo el reconocimiento de fotos.

## Qué hace

- **Lista:** agregar por texto o voz, cambiar cantidades, y sugerencias según la duración promedio de cada producto.
- **Stock:** cuánto queda y para cuántos días.
- **Escanear:** conteo a mano o, con una clave propia de la API de Claude, reconocimiento desde fotos o video.
- **Compras:** importa las boletas PDF de Jumbo Chile, o el texto de cualquier otro pedido.

## Privacidad

No hay servidor ni cuentas. Los datos quedan en el teléfono de cada persona y este repositorio no contiene datos de nadie. Hay dos excepciones, ambas opcionales: las fotos y los textos que se analizan con la clave propia van a la API de Anthropic, y el dictado puede usar el servicio de voz del navegador.

Los teléfonos no se sincronizan entre sí. Para pasar los datos a otro, usá Ajustes → Copia de seguridad.

## Límites

- Los avisos con la app cerrada solo funcionan en Android con Chrome y la app instalada. En iPhone, las sugerencias se ven al abrirla.
- Las boletas se eligen a mano. En Android también se pueden compartir desde el correo a la app.

## Publicar

Settings → Pages → Deploy from a branch → `main`, carpeta `/ (root)`. No necesita compilación.

Al cambiar archivos, subí el número de versión `V` en `sw.js`.

## Componentes de terceros

[PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0) y la tipografía Tinos (SIL OFL 1.1), en `vendor/`.
