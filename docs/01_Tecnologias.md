# From The Stars: tecnologías

Fuente: `00_Brief.md` + `README.md`. Fecha: 2026-12-11.
Criterios: uso personal de una sola persona, presupuesto casi cero, PWA mobile first, offline para citas y bitácora, IA que **elige** una cita y nunca escribe texto.

## Resumen del stack

| Capa | Elección |
|---|---|
| Frontend | Vite + React + TypeScript |
| Routing | React Router (modo SPA) |
| PWA | `vite-plugin-pwa` (Workbox) |
| Estado | TanStack Query (servidor) + Zustand (UI) + Dexie (IndexedDB, offline) |
| Estilos y animación | Tailwind CSS v4 + Motion (ex Framer Motion) + filtros SVG |
| Backend | Supabase (Postgres + Auth + Edge Functions) |
| Búsqueda de candidatas | Categorías + búsqueda de texto de Postgres. Sin embeddings ni proveedores extra |
| LLM | Claude Haiku 5.5 (`claude-haiku-5-5`); Sonnet 5.5 (`claude-sonnet-5-5`) como respaldo |
| Hosting | Cloudflare Pages + Supabase free tier |
| CI | GitHub Actions |
| Calidad | ESLint + Prettier, Vitest + Testing Library, Playwright, TypeScript `strict` |

## 1. Frontend (SPA + PWA)

- **Build:** Vite + React + TypeScript. Ecosistema más grande para PWA, animaciones y offline.
  - *Alternativa descartada:* SvelteKit. Más liviano, pero el ecosistema de animación (Motion) y offline (Dexie con hooks) está más maduro en React, y no hace falta SSR.
- **Routing:** React Router en modo SPA (rutas: `/carta`, `/citas`, `/citas/:id`, `/bitacora`, `/libros/:id`, `/login`).
- **PWA:** `vite-plugin-pwa` con `registerType: 'autoUpdate'`, precache del app shell y las fuentes, `manifest` con iconos y `display: standalone`.
- **Estado:**
  - Dexie (IndexedDB) como fuente local para citas, libros y bitácora (ver §4).
  - TanStack Query para llamadas en línea (la carta, la sincronización).
  - Zustand para el estado de UI (animación del papel, borradores).
- **Estilos/animaciones (efecto "nota de Rhysand"):**
  - Tailwind v4 para el layout; variables CSS para la paleta del "escritorio antiguo".
  - Motion para la secuencia: el papel se pliega o se va, aparece el papel de respuesta y la tinta se escribe sola.
  - Filtros SVG (`feTurbulence` + `feDisplacementMap`) animados para que el papel se desvanezca o se queme como si fuera humo. Textura de papel con imagen o ruido SVG.
  - Tinta "escribiéndose": `clip-path`/máscara que avanza, o `stroke-dashoffset` si se usa una fuente vectorizada.
  - Respetar `prefers-reduced-motion` (fundido simple).
  - Fuentes autoalojadas (precacheadas): UI clara (p. ej. Inter o Source Sans 3); notas con pluma (p. ej. IM Fell English, Cormorant Garamond, o una caligráfica tipo Pinyon Script solo para la firma).

## 2. Backend / BaaS y base de datos

**Recomendación: Supabase.**

| Opción | Búsqueda semántica | Auth simple | Funciones server | Veredicto |
|---|---|---|---|---|
| **Supabase** | pgvector nativo | Sí; el login con PIN se arma con una Edge Function sobre una cuenta interna | Edge Functions (Deno) | **Elegido** |
| Firebase | Vector search en Firestore, más limitada; NoSQL incómodo para relaciones libro/saga/personaje | Sí | Cloud Functions (piden plan Blaze con tarjeta) | Descartado |
| PocketBase | Sin vectores nativos | Sí | Hay que hostearlo uno mismo | Descartado |
| Cloudflare D1 + Vectorize + Workers | Sí (Vectorize aparte) | Hay que armarla | Workers | Más piezas para un solo usuario |

- **Auth:** login con PIN (ver "Login con PIN"), **registro deshabilitado** y una única cuenta interna creada a mano. Row Level Security en todas las tablas (`user_id = auth.uid()`). Sesión persistente en la PWA.
- **Búsqueda:** índice por categorías y `tsvector` con configuración `simple` (sirve para citas en cualquier idioma) para el respaldo por palabras clave. Sin `pgvector` en el MVP.
- **Aviso del free tier:** los proyectos gratuitos de Supabase se pausan tras unos días sin actividad. Se mitiga con un cron de GitHub Actions que hace un ping semanal (§6).

## 3. IA: cómo el agente elige la cita

La IA **nunca genera texto visible**: solo devuelve un `cita_id` que se valida contra las candidatas.

**Pipeline (Edge Function `carta`, en Supabase), sin embeddings:**

1. El cliente manda `{ texto }` con el JWT del usuario. Requiere conexión.
2. La función verifica el JWT y pide a Claude Haiku 5.5 que clasifique la carta en hasta 3 categorías de la taxonomía (structured output).
3. Trae de la DB hasta **40 candidatas** con alguna de esas categorías, excluyendo las de `respuestas_recientes` (últimas 30 respuestas o 14 días) y las marcadas `excluir_de_cartas`, con prioridad para las propias y orden aleatorio.
4. Llama a Haiku con la carta y las candidatas (`id | texto | libro | personaje`). **Structured output** con JSON schema `{ cita_id: enum[ids candidatos] }` y `effort: "low"`. Los pasos 2 y 4 se pueden unificar en una sola llamada si las candidatas se traen por todas las categorías.
5. Valida que `cita_id` pertenezca a las candidatas. Si falla (error, timeout o id inválido), usa el respaldo: categorías por palabras clave + búsqueda de texto de Postgres + elección al azar. Si Haiku rinde mal en pruebas, se pasa a Sonnet 5.5 cambiando solo el modelo.
6. Registra el `cita_id` en `respuestas_recientes` y devuelve `{ texto, libro, personaje }`. **No se guarda ni se loguea el texto de la carta** (sin `console.log` del body, sin tabla).

- **Idiomas:** las citas se muestran tal como se cargaron, sin traducir. Claude entiende la carta en español y elige entre citas en cualquier idioma; las categorías no dependen del idioma.
- **Clave:** solo `ANTHROPIC_API_KEY`, como secret de Supabase. Nunca llega al cliente.
- **Categorías de cada cita:** si el usuario no las especifica, Haiku las asigna en silencio al guardar (Edge Function `asignar-categorias`, en segundo plano, sin confirmación). Si las especifica, la IA no interviene. Las citas cargadas sin conexión se etiquetan al sincronizar.
- **Embeddings, para más adelante:** si con miles de citas el filtro por categorías se queda corto, se puede sumar `pgvector` con el modelo `gte-small` integrado en Supabase (gratis, sin cuenta extra), sabiendo que rinde mejor en inglés.

**Costo mensual estimado (uso personal, ~10 cartas/día, ~300/mes):**

| Concepto | Tokens por carta | Costo por carta | Mes |
|---|---|---|---|
| Haiku 5.5 ($0,10 / $0,50 por MTok) | ~1.500 entrada + ~300 salida | ~US$0,0003 | **~US$0,10** |
| Sonnet 5.5 ($2 / $10 por MTok), si se usara siempre | igual | ~US$0,006 | ~US$1,80 |

Con Haiku el costo total es **menos de US$1/mes**.

### Tope de gasto: US$5/mes (decisión del usuario)

Dos capas, para que las cartas nunca dejen de responderse:

1. **Tope propio de la app (el que manda):** tabla `uso_ia` con `mes` (AAAA-MM), `tokens_entrada`, `tokens_salida` y `costo_usd`. Cada Edge Function suma el `usage` que devuelve la API después de cada llamada. Antes de llamar, si `costo_usd` del mes llega a **US$5**, no se llama a la IA y se pasa directo al modo palabras clave. El contador se reinicia solo al cambiar de mes.
2. **Límite en la consola de Anthropic:** límite de gasto mensual de US$5 en el workspace de la clave, como red de seguridad por si falla el contador. Si la API lo rechaza por límite o cuota (error 429 o 400 de facturación), la función también pasa al modo palabras clave.

**Modo palabras clave (sin IA):**
- Diccionario versionado en el repo (`supabase/functions/_shared/palabras_clave.ts`, módulo puro): cada categoría de la taxonomía con sus palabras y raíces en español (p. ej. *tristeza*: triste, llor, vacío, pena, extraño…).
- La carta se normaliza (minúsculas, sin tildes) y se cuentan coincidencias por categoría. Ganan las 1 a 3 categorías con más coincidencias.
- Se traen las candidatas de esas categorías con las mismas reglas de siempre (anti-repetición, `excluir_de_cartas`, prioridad de propias) y se elige una al azar, ponderando por cantidad de coincidencias. Sin coincidencias, cualquier cita no mostrada recientemente.
- La respuesta se ve igual que siempre: el usuario no nota el cambio en el papel. En Ajustes aparece "Las estrellas responden de memoria hasta el 1 de <mes>" y el gasto del mes.
- **Categorías al cargar citas:** mientras dure el tope, las citas sin categorías se etiquetan en silencio con el mismo diccionario de palabras clave aplicado al texto de la cita.

Se prueba con `node --test` sobre los módulos puros de `supabase/functions/_shared/` (`presupuesto.ts`, `palabras_clave.ts`): contador en US$4,99 → llama a la IA; en US$5,00 → no llama y responde por palabras clave; API devolviendo 429 → responde por palabras clave.

## 4. Offline y sincronización

| Funcionalidad | Sin conexión |
|---|---|
| Ver, buscar (texto) y crear/editar citas | Sí |
| Bitácora: libros, sagas, lecturas, puntuaciones, reflexiones | Sí |
| Carta a las estrellas | **No**. Se muestra un mensaje dentro de la estética, p. ej. "las estrellas no se ven esta noche". La carta no se encola, porque es efímera. |
| Login con PIN | Solo el primero, que se verifica en el servidor. Después la sesión queda persistida y el bloqueo local con PIN funciona sin conexión. |

**Estrategia de sync (simple, un solo usuario):**

- **Lectura:** lo ya visto queda en la caché de consultas (TanStack Query persistida en Dexie). Libros, sagas, personajes y categorías se guardan al abrir la app, para poder elegirlos sin conexión.
- **Escritura (citas; la bitácora se suma después):** todo cambio va primero a la cola `outbox` de Dexie (`src/features/citas/cola.ts`) y después sube, en orden y de a uno. Con conexión, la pantalla espera hasta 8 segundos; si no llega, el cambio queda pendiente.
- Se sube al abrir la app, al volver la conexión (`online`), al volver a la pantalla y cada minuto mientras quede algo.
- Los `id` se generan en el cliente: repetir una subida cortada no duplica nada.
- Lo pendiente se muestra encima de los datos del servidor, con su marca. Si el servidor rechaza una cita (por ejemplo, duplicada), se avisa, se puede corregir y no traba a las demás.
- Importar citas por texto requiere conexión.
- Cerrar sesión borra lo guardado para leer, pero no los cambios sin subir: suben al volver a entrar.
- Conflictos: gana el último cambio que llega al servidor. Con un solo usuario son prácticamente inexistentes.
- *Alternativa descartada:* PowerSync o ElectricSQL (sync automático Postgres-SQLite). Son robustos, pero suman un servicio y una complejidad que un solo usuario no justifica.

## 5. Colección base de citas (seed)

- **Formato:** `supabase/seed/citas_base.json` en el repo, versionado. Cada entrada lleva `texto`, `libro`, `autor`, `saga?`, `personaje?`, `categorias[]`, `idioma`, `origen: "base"`, `fuente`.
- **Carga:** `scripts/seed-base.mjs` (`npm run seed:base`) inserta libros, personajes y citas, asigna categorías con Haiku a las que no las traigan y es idempotente (upsert por hash del texto).
- **Contenido:** lo aporta el usuario más adelante. Conviene que cubra todas las categorías emocionales (consuelo, valor, amor, duelo, humor, esperanza, ira, soledad…) para que el top-20 siempre tenga variedad.
- **Derechos:**
  - Citas **breves** (hasta ~2 o 3 frases, por debajo de ~300 caracteres), con atribución de libro y autor, en una app privada y no comercial. Es el escenario más defendible del derecho de cita, aunque no garantiza nada.
  - Priorizar **dominio público** (Proyecto Gutenberg, clásicos traducidos con traducción también libre) para el grueso del seed.
  - Las citas de libros contemporáneos (p. ej. ACOTAR) solo como pocas citas cortas, o que las cargue el usuario.
  - No copiar en bloque colecciones de terceros (Wikiquote es CC BY-SA y obliga a atribuir y compartir igual; Goodreads prohíbe el scraping).
  - Si algún día la app se hace pública, revisar todo esto de nuevo.

## 6. Hosting, deploy, dominio y CI

- **Frontend:** Cloudflare Workers con archivos estáticos (gratis, HTTPS), conectado a GitHub. La configuración y el fallback SPA a `index.html` están en `wrangler.jsonc`. Reemplaza a Cloudflare Pages desde el 2026-12-24: la dirección es `*.workers.dev`. Donde el resto de los docs dice Pages o `*.pages.dev`, vale esto.
  - *Alternativa descartada:* Vercel Hobby. Funciona igual de bien, pero Cloudflare tiene límites más holgados y permite agregar un dominio propio sin costo extra.
- **Backend:** Supabase free (DB, Auth y Edge Functions).
- **Dominio:** `from-the-stars.pages.dev` (o el nombre libre más parecido). Sin dominio pago (decisión del usuario).
- **CI (GitHub Actions):**
  - En cada PR: `lint`, `typecheck`, `test` y `build`.
  - En `main`: Cloudflare Pages despliega solo (integración con Git), y un job aplica las migraciones y las Edge Functions con `supabase db push` y `supabase functions deploy`.
  - Un cron semanal hace ping a Supabase para evitar la pausa del free tier.

## 7. Testing, lint, TypeScript

- **TypeScript** con `strict: true`. Los tipos de la DB se generan con `supabase gen types typescript`. Zod valida formularios y las respuestas de la Edge Function.
- **Lint/formato:** ESLint (flat config) + `typescript-eslint` + `eslint-plugin-react-hooks` + Prettier.
  - *Alternativa descartada:* Biome. Es más rápido, pero su cobertura de reglas de React hooks es menor.
- **Unit/componentes:** Vitest + Testing Library + `fake-indexeddb` (para la lógica de sync).
- **E2E:** Playwright en viewport móvil. Casos: login, cargar una cita offline y verla sincronizada al volver la conexión, y la carta con la Edge Function mockeada.
- **Edge Functions:** tests con `deno test`, con el SDK de Anthropic mockeado. Además se valida que la respuesta sea siempre un id de las candidatas.

## 8. Modelo de datos inicial

Todas las tablas llevan `id uuid`, `user_id uuid` (RLS), `created_at`, `updated_at` y `deleted_at`. **No existe tabla de cartas.**

| Tabla | Campos principales |
|---|---|
| `sagas` | `nombre`, `autor`, `total_libros?`, `reflexion?`, `puntuacion?` |
| `libros` | `titulo`, `autor`, `saga_id?`, `orden_en_saga?`, `anio?`, `portada_url?`, `idioma`, `puntuacion?` (1 a 5, admite medias; **una sola por libro**) |
| `personajes` | `nombre`, `libro_id?`, `saga_id?` (un personaje puede cruzar toda una saga) |
| `categorias` | `nombre`, `color?`, `descripcion?` (emociones/temas) |
| `citas` | `texto`, `libro_id`, `personaje_id?`, `pagina?`, `nota_personal?`, `origen` (`base` \| `usuario`), `favorita`, `idioma` (el de la carga, nunca se traduce), `texto_hash` |
| `cita_categorias` | `cita_id`, `categoria_id` (N a N) |
| `lecturas` | `libro_id`, `fecha_inicio?`, `fecha_fin?`, `estado` (`en_curso` \| `terminada`), `reflexion?` |
| `respuestas_recientes` | `cita_id`, `respondida_at`. Guarda solo qué cita salió, nunca el texto de la carta. Sirve para no repetir. |

- "Veces leído" = `count(lecturas terminadas)` por libro. Cada relectura tiene su propio período y reflexión.
- **Puntuación: una sola por libro** (decisión del usuario), en `libros.puntuacion`.
- El seed comparte las tablas, distinguido por `origen = 'base'`.

## Login con PIN (decisión del usuario)

- Una sola cuenta interna de Supabase Auth, creada a mano, con registro público deshabilitado. Su email y contraseña son secrets de la Edge Function; el usuario nunca los ve.
- Edge Function `entrar`: recibe el PIN, lo compara con un hash argon2/bcrypt guardado como secret, aplica rate limit (5 intentos y bloqueo creciente, con el contador en una tabla sin acceso público) y, si es correcto, abre la sesión de la cuenta interna y devuelve los tokens.
- El cliente usa esa sesión como cualquier sesión de Supabase: JWT, RLS y refresh token de 90 días.
- Cambiar el PIN: Edge Function `cambiar-pin` que pide el PIN actual. Si se olvida, se reemplaza el secret con la CLI (`supabase secrets set`).

## Firma de la respuesta (decisión del usuario)

`— Personaje, *Libro*`. Si la cita no tiene personaje (reflexión del narrador), `— Desde las Estrellas`. La firma se arma en el cliente con los datos de la DB; la IA solo devuelve el `cita_id`.

## Decisiones tomadas (2026-12-11)

- **Anti-repetición:** sí, con `respuestas_recientes` (solo id y fecha).
- **Sin proveedores extra:** sin Voyage ni embeddings en el MVP; categorías + Haiku.
- **Idioma de las citas:** el de la carga, sin traducir.
- **Puntuación:** una sola por libro.
- **Tope de IA:** US$5/mes; al llegar, las cartas se responden por palabras clave (ver §3).
- **Hosting y dominio:** solo capas gratuitas; dirección `*.pages.dev` de Cloudflare Pages, sin dominio pago.

## Decisiones abiertas

1. **Supuestos del brief a confirmar:** interfaz en español, offline solo para citas y bitácora.
