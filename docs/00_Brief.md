# From The Stars: brief

Fuente: `README.md` del proyecto + decisiones del usuario (2026-12-11).

## Idea
SPA + PWA, mobile first. Un lugar para guardar citas de libros y "comunicarse con las estrellas": el usuario escribe una emoción, idea o pensamiento en un "pedazo de papel" y recibe otro papel con una cita de libro como respuesta. Solo la cita y su firma, sin justificaciones ni texto extra. Un agente de IA elige la cita desde la base de datos.

Referencia principal: las notas de Rhysand en *Una Corte de Niebla y Furia* (papel que aparece, se responde y se desvanece).

## Funcionalidades
1. **Cartas a las estrellas**: escribir en un papel → recibir un papel con una cita.
2. **Citas**: guardar citas con libro y personaje, categorizarlas para su uso futuro.
3. **Bitácora de lectura**: libros y sagas leídos; puntuación, reflexiones, período de lectura, veces leído.

## Decisiones tomadas
- **Uso personal, una sola persona.** Login con **PIN numérico**, sin email ni cuentas ni registro.
- **Bitácora independiente** de la bitácora de Obsidian del usuario. Sin importación ni sync.
- **Origen de las respuestas**: citas del usuario + una colección base precargada de citas curadas, para que funcione desde el primer día.
- **Cartas efímeras**: lo que el usuario escribe no se guarda; se envía, se responde y desaparece.
- **Firma de la respuesta**: `— Personaje, *Libro*`. Si la cita es una reflexión del narrador y no la dice un personaje: `— Desde las Estrellas`.
- **Sin recursos de ayuda** ni avisos de crisis en la respuesta.
- **Colección base**: las citas las aporta el usuario más adelante; por ahora solo se prepara la estructura del seed.
- **Anti-repetición**: se guarda solo el id y la fecha de cada cita mostrada.
- **Sin proveedores extra**: nada de embeddings ni servicios adicionales; las candidatas salen por categorías y Claude elige.
- **Idioma de las citas**: el de la carga, nunca se traducen.
- **Puntuación**: una sola por libro (no por relectura).
- **Tope de IA de US$5/mes**: al superarlo, las cartas se siguen respondiendo con un patrón de palabras clave, sin IA.
- **Hosting gratuito, sin dominio pago**: Cloudflare Pages con dirección `*.pages.dev`.

## Supuestos (no confirmados)
- Interfaz en español.
- PWA usable sin conexión al menos para leer y cargar citas; las cartas requieren conexión.

## UI/UX
Escritorio antiguo de una historia de fantasía. Fuentes claras para la interfaz; fuentes pulcras o de escritura con pluma para las notas.
