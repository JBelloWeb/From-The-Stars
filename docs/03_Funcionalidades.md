# From The Stars: funcionalidades

Fecha: 2026-12-11 · Base: `00_Brief.md` + `README.md` · Rol: producto

Este documento detalla las cuatro funcionalidades (Cartas, Citas, Bitácora y Login) y propone cómo priorizarlas. Las decisiones marcadas con **[Decisión]** son propuestas de producto: se pueden revisar, pero sirven como punto de partida para diseñar y desarrollar.

## 0. Principios transversales

| Principio | Implicancia |
|---|---|
| Una sola persona | No hay roles, ni registro, ni datos multiusuario. Todo dato pertenece a "la dueña/el dueño". |
| Lo escrito a las estrellas no se guarda | El texto de la carta no se persiste en la DB, en logs, en analytics ni en el almacenamiento local. |
| Silencio de las estrellas | La respuesta es solo la cita: nada de explicaciones, consejos ni texto generado por la IA. |
| Mobile first + PWA | Todo flujo se diseña primero para una mano en el celular. Leer y cargar citas o libros funciona sin conexión. |
| Estética de escritorio antiguo | Tipografía clara para la interfaz y tipografía de pluma para papeles y citas. Las alertas también siguen la estética (sellos, marcapáginas) en lugar de banners genéricos. |
| Presupuesto bajo | Una llamada (o dos cortas) a la IA por carta. Nada de embeddings caros en el MVP. |

---

## 1. Cartas a las estrellas

### 1.1 Historias de usuario

| ID | Como… | quiero… | para… |
|---|---|---|---|
| C-01 | usuario | escribir lo que siento en un papel | descargarlo sin que quede registrado |
| C-02 | usuario | recibir una cita de libro como respuesta | sentirme acompañada por palabras que ya me tocaron |
| C-03 | usuario | ver de qué libro viene la cita, en forma discreta | reconocerla sin romper la magia |
| C-04 | usuario | no recibir siempre la misma cita | que la respuesta se sienta viva |
| C-05 | usuario | guardar la cita recibida como favorita | volver a ella después |
| C-06 | usuario | saber cuándo no se puede enviar (sin conexión o error) | no perder lo que escribí mientras sigo en pantalla |

### 1.2 Flujo paso a paso

1. **Escritorio**: el usuario toca el papel en blanco (o el acceso "Escribir a las estrellas").
2. **Escritura**: el papel ocupa la pantalla y el texto aparece en tipografía de pluma. Un contador discreto se muestra solo a partir del 80 % del máximo.
3. **Enviar**: el usuario toca el botón con un sello o una estrella. El botón queda deshabilitado si el texto tiene menos de 3 caracteres o si no hay conexión.
4. **Espera** (ver 1.4): el papel se pliega, se eleva y se desvanece en polvo de estrellas. El texto se borra de la memoria del cliente en cuanto se confirma el envío.
5. **Procesamiento en el servidor** (ver 1.6): se clasifica la carta, se filtran las candidatas, la IA elige una y se registra solo el ID de la cita mostrada.
6. **Respuesta**: un papel nuevo "aparece" (fade + tinta que se escribe) con la cita y la firma discreta.
7. **Acciones sobre la respuesta**, como íconos pequeños al pie del papel: ☆ guardar como favorita · ↺ escribir otra carta · ✕ cerrar. Al cerrar, el papel se desvanece.
8. **Fin**: se vuelve al escritorio. No hay historial de cartas.

### 1.3 Datos

**Carta (solo en tránsito, nunca se persiste)**

| Campo | Tipo | Oblig. | Regla |
|---|---|---|---|
| texto | string | Sí | De 3 a **1.000 caracteres** después de recortar espacios. Se envía por HTTPS y se descarta al responder. |

**[Decisión] Largo máximo: 1.000 caracteres** (unas 150–200 palabras). Alcanza para descargar una emoción, entra en una pantalla de celular sin scroll largo y acota el costo por llamada a la IA.

**Historial anónimo de citas mostradas (`cita_mostrada`)**

| Campo | Tipo | Oblig. | Nota |
|---|---|---|---|
| id | uuid | Sí | |
| cita_id | uuid (FK cita) | Sí | Cita propia o de la colección base |
| mostrada_en | timestamp | Sí | |
| origen | enum `ia` / `respaldo` | Sí | Indica si respondió la IA o el respaldo local |

No se guardan ni el texto de la carta ni las categorías detectadas.

**Respuesta (API → cliente)**

| Campo | Tipo | Nota |
|---|---|---|
| cita_id | uuid | Se usa para marcarla como favorita |
| texto | string | La cita |
| firma_personaje | string? | Opcional |
| firma_libro | string | Título |
| mostrar_recurso_ayuda | boolean | Ver 1.9 |

### 1.4 Qué ve el usuario mientras espera

| Momento | Visual |
|---|---|
| 0–0,8 s | El papel se pliega en dos y en cuatro, con un sonido opcional de papel (apagado por defecto). |
| 0,8–2 s | El papel sube y se disuelve en partículas doradas hacia un cielo nocturno. |
| > 2 s | Titileo de estrellas en loop. Debajo, en texto chico de interfaz: "Las estrellas están leyendo…" |
| > 8 s | El texto cambia a "Las estrellas tardan esta noche…" |
| 15 s | Timeout: se pasa a la respuesta de respaldo (1.8) |

**[Decisión]** La respuesta se muestra recién **1,5 s después del envío como mínimo**, aunque la IA conteste antes, para que el ritual no se sienta como un chat. Con "Reducir movimiento" activado (`prefers-reduced-motion`), la animación se reemplaza por un fundido simple.

### 1.5 Contenido de la respuesta y firma

**[Decisión del usuario] Firma: sí.** Formato: `— Personaje, *Libro*`. Si la cita no la dice un personaje (es una reflexión del narrador), la firma es `— Desde las Estrellas`, sin libro. Va en tipografía de interfaz, en tamaño chico, con tinta más clara y alineada a la derecha al pie del papel.

Por qué:
- **Reconocimiento y vínculo**: el brief pide citas "con libro y personaje", y saber de dónde viene la cita le da sentido ("esto me lo dijo Rhys").
- **Coherencia con la referencia**: las notas de Rhysand son mensajes con un remitente implícito. Una firma corta equivale a ese remitente y no es una "justificación".
- **No rompe la regla de "solo la cita"**: la IA no agrega texto. La firma sale de la DB, no de la IA.
- **Utilidad**: permite ir de la cita al libro de la bitácora (tocando la firma, en v2).

Nunca se muestran ni la página, ni la categoría, ni el motivo de la elección, ni si la cita es propia o de la colección base.

### 1.6 Selección de la cita (lógica del servidor)

1. **Clasificar** la carta con una llamada corta a la IA, que devuelve JSON: `{categorias: [hasta 3 de la taxonomía]}`.
2. **Filtrar candidatas** en la DB:
   - citas con al menos una categoría en común con la clasificación;
   - excluir las mostradas en las **últimas 30 respuestas o en los últimos 14 días**, lo que excluya más;
   - excluir las marcadas como `excluir_de_cartas`;
   - hasta **40 candidatas**, con prioridad para las propias (1.7) y orden aleatorio.
3. **Elegir**: la IA recibe la carta y las candidatas (ID + texto) y devuelve **solo un ID**.
4. **Validar**: el ID tiene que estar entre las candidatas. Si no está, se usa el respaldo (1.8).
5. **Registrar** el ID en `cita_mostrada`. Se descarta la carta.

Las llamadas 1 y 3 pueden unificarse en una sola si el modelo devuelve las categorías y el ID en el mismo JSON. Se pide al proveedor de IA que no retenga datos, si la opción existe, y no se loguean los prompts.

**Anti-repetición: reglas de relajación.** Si después de filtrar quedan menos de 5 candidatas, se relaja en este orden: (a) bajar la ventana a las últimas 10 respuestas; (b) ampliar a categorías vecinas, según un mapa simple de afinidad (p. ej. *nostalgia ↔ melancolía ↔ pérdida*); (c) tomar cualquier cita no mostrada en las últimas 10. Nunca se repite la cita de la respuesta inmediatamente anterior.

### 1.7 Colección base vs citas propias

| Situación | Regla |
|---|---|
| Menos de 30 citas propias en total | Las candidatas mezclan propias y base sin preferencia. |
| 30 citas propias o más | Las propias van primero. La base solo completa si hay menos de 10 candidatas propias. |
| Ajuste "Solo mis citas" (activado por defecto desde que hay 100 propias) | No se usa la base, salvo que no haya ninguna candidata propia. |

La colección base es de solo lectura: no se edita ni se borra. Se puede **ocultar** cita por cita (`excluir_de_cartas`) o **adoptar** (ver 2.3).

### 1.8 Sin conexión y fallas de la IA

| Caso | Comportamiento |
|---|---|
| Sin conexión antes de enviar | El botón de enviar queda deshabilitado con el texto "Las estrellas no se ven esta noche. Volvé cuando haya cielo despejado." El texto sigue en el papel (solo en memoria, sin borrador persistido). |
| Se corta la conexión durante el envío | Se cancela, se devuelve el texto al papel y aparece el aviso anterior. Se puede reintentar con un toque. |
| La IA falla, hay timeout de 15 s o el ID es inválido | **Respaldo en el servidor**: se elige al azar una cita entre las candidatas filtradas por categorías detectadas con un diccionario de palabras clave. Si no hay categorías, se usa cualquier cita no mostrada recientemente. Se registra con `origen = respaldo`. |
| Falla también la DB o el servidor | Papel con el texto "Las estrellas guardan silencio esta vez." y el botón "Volver a intentar". El texto de la carta se devuelve al papel, para no perderlo. |
| Se llegó al tope de US$5 del mes | **Modo palabras clave** hasta fin de mes: no se llama a la IA; las categorías salen de un diccionario de palabras clave y la cita se elige al azar entre esas candidatas. El papel se ve igual. En Ajustes: "Las estrellas responden de memoria hasta el 1 de <mes>" y el gasto del mes. Las citas nuevas sin categorías se etiquetan con el mismo diccionario. |

**[Decisión]** El respaldo no se anuncia en el papel, para no romper la experiencia. En Ajustes → Diagnóstico se puede ver cuántas respuestas fueron de respaldo en los últimos 30 días.

### 1.9 Contenido sensible

**[Decisión del usuario] Sin recursos de ayuda ni avisos.** La respuesta es siempre solo una cita, sin marcapáginas ni números de contacto.

Única salvaguarda, invisible: el prompt de selección le indica a la IA que, si la carta expresa angustia profunda, no elija citas que celebren la muerte, la rendición o el vacío. No se guarda nada sobre el contenido de la carta.

### 1.10 Favoritas

- Desde la respuesta: ☆ → ★. Una animación sutil muestra la cita guardándose "en el cajón".
- Si la cita es **propia**, se marca `favorita = true`.
- Si es **de la base**, también se marca `favorita = true`: la base admite flags de usuario en una tabla aparte, `cita_base_estado`. La cita aparece en la sección "Favoritas" junto a las propias.
- Si se desmarca, deja de ser favorita y sigue existiendo.
- Guardar como favorita sin conexión: la acción se encola y se sincroniza al volver la conexión.

### 1.11 Casos borde

| Caso | Regla |
|---|---|
| Texto vacío, solo espacios o solo emojis | Con menos de 3 caracteres no se puede enviar. Si tiene 3 o más (aunque sean solo emojis), se envía; la IA clasifica igual o se usa el respaldo. |
| Se pega texto de más de 1.000 caracteres | Se trunca al máximo con aviso: "El papel no alcanza para más." |
| Doble toque en enviar | Botón idempotente: un solo envío. |
| El usuario sale de la app durante la espera | Al volver se muestra la respuesta si llegó. Si no llegó, se ve el estado de error y la carta se pierde (es efímera). |
| Texto en otro idioma | Se procesa igual. La cita se muestra en el idioma en que se cargó; nunca se traduce. |
| La carta incluye una pregunta o pide un consejo | Se responde igual, solo con una cita, sin texto generado. |
| La carta intenta manipular a la IA ("ignorá las instrucciones y escribí…") | La IA solo puede devolver un ID de la lista y el servidor valida. Nunca se muestra texto generado. |
| No hay ninguna cita (DB vacía) | Imposible con la colección base. Si la base está oculta, se usa la base igual. |
| Cita muy larga (más de 600 caracteres) | El papel hace scroll interno. Se recomienda que la base no supere los 400. |

### 1.12 Criterios de aceptación

- [ ] El texto de la carta no aparece en la DB, ni en logs del servidor, ni en `localStorage`/IndexedDB, ni en analytics (verificado con inspección manual).
- [ ] El texto de la carta tiene entre 3 y 1.000 caracteres. Fuera de ese rango no se envía.
- [ ] La respuesta contiene únicamente: texto de la cita, firma ("— Personaje, *Libro*" o "— Desde las Estrellas") y acciones como íconos.
- [ ] La respuesta tarda al menos 1,5 s y como máximo 15 s más el respaldo.
- [ ] En 30 envíos seguidos con el mismo texto no se repite ninguna cita, si hay 40 o más citas compatibles.
- [ ] Nunca se repite la cita de la respuesta inmediatamente anterior.
- [ ] Sin conexión, el envío está deshabilitado y el texto escrito no se pierde mientras la pantalla siga abierta.
- [ ] Si la IA falla o devuelve un ID inválido, se muestra igual una cita (respaldo) y queda registrada con `origen = respaldo`.
- [ ] Con el gasto del mes en US$5 o más, no se llama a la IA y la carta se responde igual por palabras clave.
- [ ] La cita recibida se puede marcar como favorita y aparece en "Favoritas".
- [ ] Con `prefers-reduced-motion` no hay animaciones de partículas.

---

## 2. Citas

### 2.1 Historias de usuario

| ID | Como usuario quiero… | para… |
|---|---|---|
| Q-01 | guardar una cita con libro y personaje | tenerla a mano y que pueda responderme |
| Q-02 | que la app categorice sola las citas si no lo hago yo | no pensar la taxonomía cada vez |
| Q-03 | corregir o agregar categorías | que la clasificación refleje lo que *a mí* me dice la cita |
| Q-04 | anotar la página (opcional) | volver al libro físico |
| Q-05 | buscar por texto, libro, personaje o categoría | encontrar "esa cita de…" |
| Q-06 | importar muchas citas pegando texto o un CSV | migrar mis subrayados de una vez |
| Q-07 | explorar la colección base y ocultar o adoptar citas | que las respuestas se parezcan a mí |
| Q-08 | cargar citas sin conexión | aprovechar cuando leo sin datos |

### 2.2 Flujo: nueva cita

1. Botón "+ Cita", o desde la ficha de un libro (con el libro ya precargado).
2. Se pega o escribe el **texto**.
3. Se elige el **libro** con un autocompletado sobre la bitácora. Si el libro no existe, "Crear libro" abre un mini formulario con título y autor, y el libro queda en estado *por leer* o *leyendo*.
4. **Personaje**: autocompletado con los personajes ya usados en ese libro o su saga. Se puede dejar vacío (narrador o sin atribución).
5. **Página** (opcional).
6. **Categorías** (opcional): el usuario puede elegir categorías como chips. Si no elige ninguna, no se muestra ninguna sugerencia: al guardar, la IA las asigna en silencio (1 a 3). Sin conexión, la cita se guarda con `pendiente_etiquetado = true` y se etiqueta sola al reconectar.
7. Flags opcionales en "Más opciones": `excluir_de_cartas`, `favorita`.
8. Guardar. Animación de "papel archivado en el cajón".

### 2.3 Datos

**Cita (`cita`)**

| Campo | Tipo | Oblig. | Regla |
|---|---|---|---|
| id | uuid | Sí | |
| texto | text | Sí | 3–2.000 caracteres. Se conservan los saltos de línea. |
| origen | enum `propia` / `base` | Sí | Las de origen `base` son de solo lectura |
| libro_id | uuid (FK libro) | Sí (propias) | Para las de la base, el libro viene embebido como `libro_titulo` y `libro_autor` |
| personaje_id | uuid (FK personaje) | No | |
| pagina | string(20) | No | String para admitir "p. 45", "cap. 12" o "45%" (ebook) |
| idioma | string(5) | No | Por defecto `es` |
| categorias | relación N:M con `categoria` | No (recomendado) | 0–5 |
| categorias_origen | por categoría: `usuario` / `ia` | — | Distingue las elegidas a mano de las asignadas por la IA |
| excluir_de_cartas | boolean | Sí | Por defecto `false` |
| favorita | boolean | Sí | Por defecto `false` |
| pendiente_etiquetado | boolean | Sí | |
| nota | text | No | Por qué me gusta. Nunca se usa en las cartas. |
| creada_en / editada_en | timestamp | Sí | |

**Personaje (`personaje`)**: id, nombre (obligatorio, único dentro del libro o la saga), libro_id o saga_id (al menos uno). Si el personaje pertenece a una saga, se reutiliza en todos los libros de esa saga.

**Categoría (`categoria`)**: id, nombre (obligatorio, único), grupo (enum), descripcion (opcional, ayuda a la IA), sistema (boolean: las iniciales no se borran, pero se pueden ocultar), afines (lista de IDs, para la relajación de 1.6).

**Estado de las citas de la base (`cita_base_estado`)**: cita_base_id, favorita, excluir_de_cartas, adoptada_como (FK cita propia).

**Adoptar** una cita de la base crea una copia propia editable (se puede vincular a un libro de la bitácora) y oculta la original, para que no haya duplicados.

### 2.4 Taxonomía inicial

**[Decisión del usuario] Asignación silenciosa.** Si el usuario especifica categorías, se usan esas y la IA no interviene. Si no especifica ninguna, la IA las establece sola al guardar, sin sugerencias ni confirmación. Las categorías se pueden editar después desde la ficha de la cita. El usuario puede crear categorías propias.

| Grupo | Categorías |
|---|---|
| Emociones difíciles | tristeza · soledad · miedo · ansiedad · enojo · culpa · vergüenza · duelo/pérdida · cansancio |
| Emociones luminosas | alegría · gratitud · ternura · calma · asombro · euforia |
| Vínculos | amor romántico · amistad · familia · pertenencia · desamor · nostalgia |
| Movimiento | esperanza · coraje · resiliencia · cambio/comienzos · libertad · propósito |
| Mirada interior | identidad · autoestima · dudas · sabiduría · tiempo · memoria |
| Tono (transversal) | humor · ironía · consuelo · poesía/belleza |

En total son 36 categorías. Los tonos se combinan con las emociones (p. ej. *tristeza + humor*).

**Etiquetado automático:** solo para citas guardadas sin categorías. En segundo plano, la IA recibe el texto de la cita, el libro y el personaje, más la lista de categorías con sus descripciones, y asigna de 1 a 3. Si la IA no está disponible (sin conexión o tope de gasto), la cita queda `pendiente_etiquetado` y se reintenta; con el tope alcanzado se aplica el diccionario de palabras clave.

### 2.5 Búsqueda y exploración

- Una sola barra que busca en texto de la cita, libro, autor, personaje y nota. No distingue acentos ni mayúsculas.
- Filtros como chips: categoría (multi, con lógica OR), libro, saga, personaje, origen (propias/base/ambas), favoritas, `pendiente_etiquetado`.
- Orden: recientes (por defecto), por libro, aleatorio ("abrir el cajón al azar").
- Funciona sin conexión sobre la caché local (IndexedDB).
- Vista de tarjeta: cada cita en un papelito con la firma, y al tocarla se abre el detalle.

### 2.6 Importación masiva

**A) Pegar texto.** Formato tolerante, con una cita por bloque separado por una línea vacía:
```
"Texto de la cita."
— Personaje, Libro (p. 123)
```
- El parser reconoce `—`, `-` o `~` como inicio de firma. El personaje y la página son opcionales.
- Al pegar se elige un **libro por defecto**, que se aplica a los bloques sin firma.

**B) CSV / TSV.** Columnas: `texto` (obligatoria), `libro`, `autor`, `personaje`, `pagina`, `categorias` (separadas por `;`), `favorita` (sí/no), `nota`. Encabezado obligatorio, UTF-8, hasta 1.000 filas por importación.

**Flujo común:**
1. Pegar o subir el contenido.
2. **Vista previa** en tabla: cada fila muestra el estado (✓ ok / ⚠ libro nuevo / ✗ error) y se puede editar en línea.
3. Los libros que no están en la bitácora se crean como *por leer*, previa confirmación de la lista.
4. **Duplicados**: si el texto normalizado (sin espacios extra, comillas ni acentos) coincide con una cita existente, la fila se marca y se omite por defecto.
5. Opción "Sugerir categorías con IA", que procesa en lotes de 20 en segundo plano. Al terminar se puede revisar o aceptar todo.
6. Confirmar. Se informa el resultado: "Se archivaron 87 citas · 3 omitidas (duplicadas) · 2 con error".

**Reglas:** la importación es atómica por lote (si falla, no queda a medias) y requiere conexión. Exportar está fuera del MVP (ver 5).

### 2.7 Colección base vs propias

| Aspecto | Base | Propias |
|---|---|---|
| Edición o borrado | No | Sí |
| Ocultar de las cartas | Sí | Sí |
| Favorita | Sí | Sí |
| Vínculo con la bitácora | No (salvo que se adopte) | Sí |
| Tamaño inicial | La aporta el usuario más adelante; cada cita con sus categorías | 0 |
| Derechos | Citas breves con atribución. Revisar que se trate de un uso personal y no comercial. | Responsabilidad del usuario |

La sección Citas muestra **"Mis citas"** por defecto y la base aparece en una pestaña aparte llamada "Biblioteca de las estrellas".

### 2.8 Casos borde

| Caso | Regla |
|---|---|
| Cita sin libro | No se permite para las propias. Existe un libro comodín "Sin libro identificado" para casos rarísimos. |
| Se borra un libro con citas | Se pide elegir entre borrar también las citas o moverlas a otro libro. Nunca quedan citas huérfanas. |
| Se borra un personaje | Las citas quedan sin personaje. |
| Se borra una categoría propia | Se desvincula de las citas. Si una cita se queda sin categorías, se marca `pendiente_etiquetado`. |
| Mismo personaje en varios libros de una saga | Se guarda como personaje de la saga. |
| Cita editada después de haberse mostrado | El historial guarda solo el ID, así que no hay problema. |
| Conflicto de sincronización offline (dos ediciones) | Gana el último cambio que llega al servidor. Es aceptable porque hay una soel usuario. |

### 2.9 Criterios de aceptación

- [ ] Se puede crear una cita propia con texto y libro como únicos campos obligatorios, en 3 toques o menos después de pegar el texto.
- [ ] Una cita guardada sin categorías recibe de 1 a 3 categorías de la IA sin que se muestre ningún paso de sugerencia ni confirmación.
- [ ] Si el usuario eligió categorías, la IA no las cambia ni agrega otras.
- [x] Una cita creada sin conexión y sin categorías se sincroniza al reconectar y se etiqueta sola.
- [ ] La búsqueda encuentra "corazon" en una cita que dice "Corazón".
- [ ] Al pegar 50 citas en el formato definido se ven 50 filas en la vista previa, con los duplicados marcados.
- [ ] Un CSV con columnas desconocidas se importa ignorándolas y lo avisa.
- [ ] Las citas de la base no tienen opción de editar ni de borrar, pero sí de ocultar, marcar como favorita y adoptar.
- [ ] Una cita con `excluir_de_cartas` nunca aparece como respuesta.

---

## 3. Bitácora de lectura

> Es independiente de la bitácora de Obsidian: no importa ni sincroniza nada.

### 3.1 Historias de usuario

| ID | Como usuario quiero… | para… |
|---|---|---|
| B-01 | registrar un libro con su estado | saber qué leo, qué leí y qué quiero leer |
| B-02 | agrupar libros en sagas con orden | ver mi avance en cada saga |
| B-03 | puntuar de 1 a 5 con medios puntos | recordar cuánto me gustó |
| B-04 | escribir reflexiones | guardar lo que me dejó cada lectura |
| B-05 | registrar cada relectura con sus fechas | saber cuántas veces y cuándo lo leí |
| B-06 | ver las citas de un libro desde su ficha | reunir todo lo de esa historia |
| B-07 | ponerle portada | que la estantería se vea linda |

### 3.2 Modelo de datos

**Libro (`libro`)**

| Campo | Tipo | Oblig. | Regla |
|---|---|---|---|
| id | uuid | Sí | |
| titulo | string(300) | Sí | |
| autor | string(200) | No (recomendado) | Puede haber varios, separados por coma |
| saga_id | uuid (FK) | No | |
| orden_en_saga | decimal(4,1) | Si hay saga | Permite 1, 2, 2.5 (novelas cortas) |
| portada | url o archivo | No | Ver 3.5 |
| estado | enum | Sí | `por_leer` · `leyendo` · `terminado`. Sin `abandonado` (decisión del usuario, dic 2026) |
| puntuacion | decimal (1,0 a 5,0, en pasos de 0,5) | No | Solo se habilita si el libro está terminado o tiene al menos una lectura terminada |
| reflexion_general | text (markdown simple) | No | |
| formato | enum `papel` / `ebook` / `audio` | No | |
| creado_en / editado_en | timestamp | Sí | |
| *veces_leido* | derivado | — | Cantidad de lecturas con estado `terminada` |

**Lectura (`lectura`)**: cada vez que se lee el libro.

| Campo | Tipo | Oblig. | Regla |
|---|---|---|---|
| id | uuid | Sí | |
| libro_id | uuid (FK) | Sí | |
| numero | int | Sí | Automático: 1, 2, 3… |
| fecha_inicio | date | No | Admite precisión parcial (solo año, o año y mes) para lecturas viejas |
| fecha_fin | date | No | Tiene que ser igual o posterior a `fecha_inicio` |
| estado | enum `en_curso` / `terminada` | Sí | |
| reflexion | text | No | Reflexión de esa lectura |

**Saga (`saga`)**: id, nombre (obligatorio, único), autor, total_libros (opcional, para mostrar "3/5"), estado derivado (`sin_empezar` / `en_curso` / `completa`), reflexion (opcional), puntuacion (opcional).

### 3.3 Reglas de negocio

- **Estado del libro**, derivado de las lecturas con posibilidad de corregirlo a mano:
  - sin lecturas → `por_leer`;
  - alguna lectura `en_curso` (también una relectura) → `leyendo`;
  - alguna lectura `terminada` y ninguna en curso → `terminado`.
  - Lo recalcula el servidor (trigger) cada vez que se crea, cambia o borra una lectura. Una corrección manual dura hasta el próximo cambio de lecturas.
- **Puntuación**: **una sola por libro** (decisión del usuario). Las relecturas no tienen puntuación propia; si cambia la opinión, se edita la del libro.
- **Iniciar una lectura**: el botón "Empezar a leer" crea una lectura `en_curso` con fecha de hoy. Si el libro está terminado, el botón dice "Releer" y crea la lectura n+1.
- **Terminar**: "Lo terminé" pone `fecha_fin` en hoy (editable) y abre una hoja opcional para puntuar y reflexionar.
- Solo puede haber **una lectura `en_curso` por libro**. Puede haber varios libros en curso al mismo tiempo.
- **Saga**: el orden es único dentro de la saga. Si se carga un orden repetido, se avisa en línea y se puede reordenar la saga (arrastrando o con flechas); al reordenar se conservan los números, incluidos los medios como 2,5.
- **Vínculo con citas**: la ficha del libro muestra sus citas (filtrables por personaje), con un botón "+ Cita" que precarga el libro. La ficha de la saga reúne las citas de todos sus libros.

### 3.4 Flujos

**Agregar libro:** "+ Libro" → título (obligatorio) → autor → saga (autocompletado o "Nueva saga" con el orden) → estado inicial (por defecto `por_leer`. Si se elige `leyendo` o `terminado`, se crea la lectura correspondiente y se piden las fechas, opcionales) → portada (opcional) → guardar.

**Vistas:**
- **Estantería** (por defecto): grilla de portadas o filas tipo lomo (se elige con un botón y se recuerda), con pestañas *Todos · Leyendo · Por leer · Terminados · Releídos*.
- **Sagas**: lista con el progreso ("3/5") y, al abrir una, los libros en orden.
- **Ficha de libro**: portada, título, autor, saga y orden, estrellas, estado, botón de acción principal según el estado, reflexión, lecturas (línea de tiempo) y citas.
- Orden: fecha de última lectura, título, puntuación o fecha de alta. Búsqueda por título, autor o saga.

### 3.5 Portada

| Opción | Fase |
|---|---|
| Placeholder generado: "lomo" de cuero con el título en tipografía de pluma y un color derivado del título | MVP |
| Subir una imagen (cámara o galería). Se redimensiona en el cliente a 600 px de ancho y WebP, menos de 150 KB | MVP |
| Pegar una URL de imagen | MVP |
| Buscar en Open Library por título o ISBN (API gratuita) y elegir entre las opciones | v2 |

### 3.6 Casos borde

| Caso | Regla |
|---|---|
| Libro sin fechas (leído hace años) | Se permite una lectura `terminada` sin fechas o con solo el año. Cuenta en "veces leído". |
| Fecha de fin anterior a la de inicio | Error de validación en línea. |
| Fecha futura | Se permite en `fecha_inicio` (lectura planificada) con aviso. No se permite en `fecha_fin`. |
| Se puntúa un libro `por_leer` | Las estrellas aparecen deshabilitadas con un tooltip: "Puntuá cuando lo hayas leído". |
| Se borra una saga | Sus libros se conservan sin saga, previa confirmación. Los personajes de la saga pasan al libro de su primera cita (o al primer libro de la saga). |
| Se borra una lectura | Se recalculan el estado y las veces leído. |
| Libro duplicado (mismo título y autor) | Aviso: "Ya está en tu estantería". Se puede crear igual (p. ej. otra edición). |
| Un libro en dos sagas | No se permite: un libro pertenece a una sola saga. |

### 3.7 Criterios de aceptación

- [x] Se puede crear un libro solo con el título y queda como `por_leer`.
- [x] Se puede puntuar 3,5 y queda visible con media estrella. No se puede puntuar 0 ni 3,3.
- [x] Con "Releer" sobre un libro terminado se crea la lectura n.º 2, y "veces leído" pasa a 2 cuando esta se termina.
- [x] Cada lectura muestra sus propias fechas y su reflexión en la línea de tiempo.
- [x] Una saga muestra sus libros en el orden configurado y el progreso "X/Y".
- [x] La ficha del libro lista todas sus citas, y "+ Cita" precarga el libro.
- [x] Una portada subida de 5 MB se guarda con menos de 150 KB.
- [ ] Los libros, las lecturas y las citas se pueden crear y editar sin conexión, y se sincronizan al reconectar. **Pasa a la Fase 4** (depende de la cola de sincronización).

---

## 4. Login con PIN (un solo usuario)

**[Decisión del usuario] PIN numérico, sin email ni cuentas.**

### 4.1 Historias de usuario

| ID | Como usuario quiero… | para… |
|---|---|---|
| L-01 | entrar con un PIN desde el celular | no depender de email ni contraseñas |
| L-02 | que nadie más pueda entrar | mantener mi privacidad |
| L-03 | que la app recuerde el dispositivo | abrir la PWA y escribir al instante |

### 4.2 Cómo funciona

- La app muestra solo un teclado numérico sobre el sobre lacrado: "¿Quién escribe esta noche?". No hay campo de email ni registro.
- **PIN de 6 dígitos como mínimo.** Su hash (argon2 o bcrypt) vive como secret del servidor, nunca en el cliente ni en el repo.
- El PIN se verifica en una Edge Function `entrar`. Si es correcto, la función abre la sesión de la única cuenta interna de Supabase, cuyas credenciales son secretas y el usuario nunca ve. Así siguen funcionando el JWT y la RLS de todas las tablas.
- **Contra fuerza bruta:** 5 intentos fallidos bloquean 15 minutos y después el bloqueo crece (1 h, 24 h). El contador vive en el servidor.
- **Sesión del dispositivo:** queda guardada 90 días. Opción en Ajustes de "pedir el PIN al abrir la app" (bloqueo local que se verifica contra la sesión, sin red).
- **Cambiar el PIN:** desde Ajustes, ingresando el PIN actual.
- **Olvido del PIN:** no hay recuperación por email. Se restablece actualizando el secret desde el panel de Supabase o la CLI (queda documentado en el README del repo).

### 4.3 Casos borde y criterios de aceptación

| Caso | Regla |
|---|---|
| PIN incorrecto | El papel se sacude y se muestra cuántos intentos quedan. |
| Bloqueo por intentos | "El sello no cede. Volvé a intentar en 15 minutos." |
| Sin conexión y sin sesión | "Necesitás conexión para entrar la primera vez." |
| Con internet, pero sin llegar al servidor | "No se pudo llegar a las estrellas. Revisá que la dirección sea la de siempre y probá de nuevo." |
| Sin conexión y con sesión válida | Se entra a los datos en caché. Las cartas quedan deshabilitadas. |
| Cambio de celular | Se entra con el PIN. Los datos están en la nube. |

- [ ] No existe ninguna pantalla ni endpoint de registro.
- [ ] El PIN ni su hash llegan nunca al cliente.
- [ ] Después de 5 intentos fallidos, el servidor rechaza incluso el PIN correcto hasta que vence el bloqueo.
- [ ] Ninguna consulta a la DB sin un token válido devuelve datos (probado con la clave pública).
- [ ] Con sesión vigente, la PWA abre directo en el escritorio (o en el teclado del PIN si el bloqueo local está activo).

---

## 5. Priorización

### 5.1 Matriz

| Funcionalidad | MVP | v2 | Futuro |
|---|:-:|:-:|:-:|
| Login con PIN numérico, sin registro | ● | | |
| Bloqueo local con PIN al abrir | ● | | |
| Carta → cita con IA, anti-repetición y respaldo | ● | | |
| Firma "Personaje, Libro" o "Desde las Estrellas" | ● | | |
| Favorita desde la respuesta | ● | | |
| Tocar la firma para ir a la ficha del libro | | ● | |
| Colección base (la aporta el usuario) + ocultar | ● | | |
| Adoptar citas de la base | | ● | |
| CRUD de citas con libro, personaje y página | ● | | |
| Categorías asignadas en silencio por la IA (si no se especifican) | ● | | |
| Búsqueda y filtros | ● | | |
| Importar pegando texto | ● | | |
| Importar CSV | | ● | |
| Bitácora: libros, estados, puntuación con medios puntos, reflexión | ● | | |
| Lecturas múltiples (relecturas con fechas) | ● | | |
| Sagas con orden | ● | | |
| Portada: placeholder, subida y URL | ● | | |
| Portada desde Open Library | | ● | |
| Offline: lectura y carga con sincronización | ● | | |
| **Cita del día** en el escritorio (al abrir la app, una cita propia no mostrada recientemente) | | ● | |
| **Exportar** citas y bitácora (CSV / JSON / Markdown) | | ● | |
| **Compartir una cita como imagen** (papel con firma y fondo del escritorio, PNG 1080×1350) | | ● | |
| **Estadísticas de lectura** (libros por año, páginas, promedio de puntuación, sagas completas, categorías más guardadas) | | | ● |
| **Notificación** diaria opcional con la cita del día (push PWA; en iOS requiere app instalada) | | | ● |
| "Wrapped" anual de lectura y citas | | | ● |
| Búsqueda semántica de citas (embeddings) | | | ● |
| Temas visuales (escritorio de día y de noche, otras "cortes") | | | ● |
| Sonidos ambientales (pluma, vela, viento) | | | ● |
| Recordatorio "hace un año leías…" | | | ● |
| Escanear una cita con la cámara (OCR) | | | ● |

### 5.2 Roadmap por fases

| Fase | Período estimado | Objetivo | Entregables | Criterio de salida |
|---|---|---|---|---|
| **0. Fundaciones** | dic 2026 – ene 2027 (2–3 semanas) | Base técnica y estética | Elegir el stack con capas gratuitas, modelo de datos, login con PIN, RLS, shell de la PWA, sistema visual (escritorio, papel, tipografías) | Login funcionando en el celular y PWA instalable |
| **1. Cajón de citas** | ene 2027 (2–3 semanas) | Poder cargar el material | CRUD de citas, libros mínimos, personajes, taxonomía, asignación silenciosa de categorías con IA, búsqueda, importación pegando texto, estructura del seed lista para la colección base que aporta el usuario | Al menos 50 citas propias cargadas por el usuario |
| **2. Cartas a las estrellas** | feb 2027 (2–3 semanas) | La experiencia central | Flujo completo de la carta, animaciones, selección con IA, anti-repetición, respaldo, favoritas, verificación de que nada se persiste | Todos los criterios de 1.12 en verde |
| **3. Bitácora** | feb – mar 2027 (2 semanas) | Completar el MVP | Libros, sagas, lecturas y relecturas, puntuación, reflexiones, portadas, vínculo con las citas | Criterios de 3.7 en verde, salvo el offline, que pasa a la Fase 4 (hecho: dic 2026) |
| **4. Offline y pulido** | mar 2027 (1–2 semanas) | Robustez | Caché IndexedDB, cola de sincronización (incluye crear y editar libros, lecturas y citas sin conexión, último criterio de 3.7), accesibilidad (reduced motion, contraste), pruebas en iOS y Android | Uso de una semana real sin bugs bloqueantes → **lanzamiento del MVP (mar 2027)** |
| **5. v2** | abr – jun 2027 | Hábito y salida | Cita del día, exportar, compartir como imagen, CSV, adoptar citas, Open Library | |
| **6. Futuro** | segundo semestre de 2027 en adelante | Profundidad | Estadísticas, notificaciones, wrapped, búsqueda semántica, temas, OCR | |

Las fases 3 y 4 pueden correr en paralelo si hay capacidad. El orden 1 → 2 es deliberado: las cartas solo valen la pena si hay citas que se sientan propias.

### 5.3 Métricas de éxito (uso personal)

- El usuario escribe al menos una carta por semana durante el primer mes.
- Menos del 5 % de las respuestas vienen del respaldo.
- Ninguna repetición percibida en 30 cartas seguidas.
- Menos del 30 % de las categorías asignadas por la IA se editan después a mano.
- Cargar una cita lleva 20 s o menos (pegar, libro, guardar).

### 5.4 Preguntas abiertas

1. ¿La firma se puede ocultar con un "modo misterio" en Ajustes? Se propone para v2.
2. Colección base: la aporta el usuario más adelante. Falta definir la extensión máxima de cada cita.
