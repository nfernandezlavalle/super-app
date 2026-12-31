# Belugos - Super App

Lista de supermercado y stock del hogar que se instala en el celular como una app. Calcula cuánto dura cada producto y sugiere qué reponer.

## Instalar

1. Abrí https://nfernandezlavalle.github.io/super-app/ en el teléfono.
2. **iPhone:** en Safari, Compartir → Agregar a inicio. **Android:** en Chrome, menú → Instalar app.

Después funciona sin internet, salvo el reconocimiento de fotos.

## Qué hace

- **Lista:** agregar por texto o voz, cambiar cantidades, y sugerencias según la duración promedio de cada producto.
- **Stock:** cuánto queda y para cuántos días.
- **Escanear:** reconocimiento desde fotos o video, con Gemini para quien entra con la cuenta de la casa o con una clave propia de la API de Claude. Sin ninguna de las dos, conteo a mano.
- **Compras:** importa las boletas PDF de Jumbo Chile, o el texto de cualquier otro pedido.

## Privacidad

Los datos quedan en el teléfono de cada persona y este repositorio no contiene datos de nadie. Hay tres excepciones, todas opcionales: la cuenta de la casa guarda los datos en Firebase (Google) para compartirlos; las fotos y los textos que se analizan van a Google (Gemini) o, con clave propia, a Anthropic; y el dictado puede usar el servicio de voz del navegador.

Sin la cuenta, los teléfonos no se sincronizan entre sí. Para pasar los datos a otro, usá Ajustes → Copia de seguridad.

## Límites

- Los avisos con la app cerrada solo funcionan en Android con Chrome y la app instalada. En iPhone, las sugerencias se ven al abrirla.
- Las boletas se eligen a mano. En Android también se pueden compartir desde el correo a la app.

## Cuenta de la casa

Los teléfonos que entran con el mismo mail en Ajustes comparten los datos. La cuenta se crea en la consola de Firebase, no desde la app. La configuración en `nube.js` es pública por diseño: el acceso lo limitan la clave y las reglas de Firestore, que admiten un único usuario. Para otra casa, copiá el repositorio, creá tu proyecto de Firebase y cambiá `CONFIG`.

## Publicar

Settings → Pages → Deploy from a branch → `main`, carpeta `/ (root)`. No necesita compilación.

Al cambiar archivos, subí el número de versión `V` en `sw.js`.

## Componentes de terceros

[PDF.js](https://github.com/mozilla/pdf.js) y [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) (Apache 2.0) y las tipografías Asap y Quicksand (SIL OFL 1.1), en `vendor/`.
