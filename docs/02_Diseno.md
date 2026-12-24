# From The Stars: diseño de interfaz

Fecha: 2026-12-11. Basado en `00_Brief.md` y `README.md`. Alcance: concepto visual, tokens, tipografía, elementos gráficos, pantallas mobile, motion, accesibilidad y componentes base. No incluye código de la app.

---

## 0. Rediseño Velaris (2026-12-15, `Correcciones.md` + `Mood Board.canvas`)

Prevalece sobre lo que contradiga en las secciones siguientes.

- **Dirección:** Velaris, la ciudad de luz estelar. Noche índigo y violeta, luz estelar plateada, ámbar de vela y vino. Fantasía pintada, interfaz limpia y sin mensajes de sistema.
- **Paleta:** `noche-*` pasa a índigo (`#0a0919`, `#110f2a`, `#1b1840`, `#3b3570`, `#7a76ad`); `madera-*` y `cuero-700` a ciruela oscuro; `lacre-*` a vino (`#7a1f33`, `#561526`); nuevos `vino-400 #a3354f` y `violeta-400 #9a7bd8`; `bruma-300 #b0abcf`. Lomos en tonos joya (vino, índigo, esmeralda, violeta, azul noche, ciruela).
- **Cursiva:** Dancing Script siempre (`font-display: block`, sin Segoe Script ni Apple Chancery de respaldo). La diferencia entre pantallas era el respaldo del sistema, no la resolución.
- **Monograma:** una C de serifa alta (es por una persona) con terminal en gota y la cola rematada en una estrella de cuatro puntas. SVG propio en `Logo.tsx` (`Monograma`); favicon e íconos PWA salen de `scripts/generar-iconos.mjs`.
- **Escritorio = escena ilustrada** (reemplaza §5.2 y la textura de madera de §4.1): una ilustración pintada vertical (celular) y otra horizontal (pantalla ancha) de una ventana al cielo sobre Velaris y un escritorio. Ocupa todo el ancho, se apoya abajo y, si sobra alto, arriba sigue el cielo. Fuentes en `design-src/escena/` (generadas con IA en Figma), WebP en `src/assets/escena/` (≈ 200 KB cada una, en el precache).
- **Navegación por la escena** (reemplaza la barra inferior de §8): carta con lacre → escribir; frasco de estrellas → citas; pila de libros → bitácora; vela → ajustes. Cada objeto es un enlace con nombre accesible; al llegar, un brillo recorre los objetos una vez; al pasar o enfocar vuelve el brillo y aparece su nombre en Cinzel. Las demás pantallas vuelven al escritorio con "← Escritorio" (ver segunda ronda). Zonas en `src/lib/escena.ts`.
- **Libro en curso:** la portada (o lomo generado) del libro en estado "leyendo" se apoya en el escritorio; si hay varios, uno al azar por visita. Lleva a su ficha.
- **Carta:** sin placeholder ni renglones; la etiqueta y el aviso "no se guardará" quedan solo para lector de pantalla.
- **Bitácora:** la vista principal es un estante: lomos de cuero parados sobre tablas de madera, título en vertical, ancho y alto derivados del id, el libro en curso asoma. La lista queda como vista alternativa.
- **Mensajes:** las confirmaciones (guardado, borrado) solo se anuncian al lector de pantalla; se ven los errores y los avisos con acción.

**Segunda ronda (Correcciones 12–20):**

- **Sin vela dibujada:** se quitó el SVG de la vela de la carta y de la entrada (la vela pintada de la escena sigue siendo Ajustes).
- **Cielo en todas las vistas** (`Cielo.tsx`, fijo detrás de todo): degradé índigo, nebulosas violeta, azul y vino, estrellas, el resplandor desenfocado de la ciudad tomado de la escena y dos capas de niebla lavanda que se desplazan muy lento (quietas con movimiento reducido). El `body` no tiene fondo propio.
- **iPhone a pantalla completa:** barra de estado translúcida (`apple-mobile-web-app-status-bar-style: black-translucent`), escritorio `fixed inset-0`; en vertical la escena se agranda hasta recortar ≤ 10 % de los costados (más el izquierdo) y lo que sobra arriba queda tras la barra de estado, en cielo. Los generadores solo entregan 9:16, por eso el encuadre y no una imagen 1:2.
- **Controles "vidrio de noche"** (`@utility vidrio`): píldoras translúcidas con filo de luz. Pestañas en Cinzel con una estrella bajo la elegida (`Pestanas`), buscador en píldora (`CampoBusqueda`), acciones de cabecera en círculos de vidrio (`BotonIcono`), chips que se encienden en violeta con una estrella (sobre papel: punteados que se sellan en lacre), botón primario dorado con halo, hojas y ajustes en vidrio.
- **Cabeceras:** "← Escritorio" (o "← Bitácora", "← Citas") escrito en Cinzel; título centrado en Cinzel con `Ornamento` (filete y estrella de cuatro puntas). Formularios: "× Cancelar" y el sello dorado "Guardar" (`CabeceraFormulario`).
- **Formularios menos rígidos:** etiquetas en Cinzel versalitas, renglón punteado que al enfocar se vuelve trazo de lacre (sin cajas ni contorno azul), elecciones como fichas con ícono que quedan selladas en lacre (`Eleccion`), casillas como sellos, sin "(opcional)" ni asteriscos (lo obligatorio va con `aria-required`), aclaraciones como placeholder o solo para lector de pantalla, contador de la cita recién cerca del tope.
- **Carta → niebla estrellada:** al final del ritual el sobre sube apenas, se desenfoca y se deshace en ~200 motas de polvo estelar con destellos y bocanadas de niebla violeta (`nieblaEstrellada` en `ritual.ts`).
- **Escenas del escritorio** (`src/lib/escena.ts`): "Velaris" (la original, saturada, predeterminada) y "Noche serena" (desaturada: luna, índigo pizarra, lavanda y plata, niebla en el valle). Se elige en Ajustes → Apariencia → Escena del escritorio y se recuerda en el dispositivo; el resplandor del cielo de las demás vistas toma la escena elegida.
- **Escena "Vitral"** (Correcciones §20): ventana gótica de vitral índigo y violeta, con estrella de cuatro puntas en el arco y montañas facetadas a los lados (inspirada en la referencia del vitral de Velaris, sin copiarla), y el paisaje de referencia de la montaña nevada y la ciudad iluminada visto a través. En horizontal, dos vitrales angostos acompañan a la ventana central. Se compone con `design-src/escena/vitral-*-frente.png` (abertura en verde, recortada) sobre `paisaje-velaris.png`. El paisaje es una ilustración de terceros: sirve para uso personal, pero si la app se publica hay que revisar sus derechos o reemplazarlo.

---

## 1. Concepto visual

**"Un escritorio junto a la ventana, de noche."** La app es el escritorio de alguien que escribe a las estrellas: madera oscura gastada, una vela encendida, un tintero, papeles sueltos con bordes irregulares y, del otro lado de la ventana, un cielo profundo con constelaciones. Cuando una carta se envía, se dobla, se desprende del escritorio y se disuelve en polvo de estrellas. La respuesta llega igual de silenciosa: un papel que aparece y se escribe solo, con tinta que todavía se está secando.

La inspiración es la *atmósfera* de las notas que aparecen y se desvanecen en *Una Corte de Niebla y Furia* (intimidad, nocturnidad, magia discreta). No se usan arte oficial, nombres de personajes, escudos, tipografías de portada ni ningún elemento de marca del libro o la editorial.

### Moodboard en palabras
- **Cielo**: azul medianoche casi negro, con un degradé apenas violáceo hacia arriba. Estrellas pequeñas y desparejas, algunas titilan muy lento. Una constelación tenue que se dibuja al recibir respuesta.
- **Escritorio**: nogal oscuro, veta sutil, sin brillo. Bordes con un leve desgaste más claro. Nunca madera "cartoon".
- **Papel**: pergamino crema cálido, fibra visible solo de cerca, bordes deckle (barbados), sombra suave como si flotara 1 mm sobre la madera.
- **Tinta**: índigo muy oscuro, no negro puro. Al escribirse, el trazo tiene más carga al inicio y se aclara apenas.
- **Vela**: la única fuente de calor. Un halo ámbar en una esquina de la pantalla que respira lento. Ilumina el papel desde un lado (degradé radial cálido).
- **Latón**: detalles finos (filetes, bordes de botones primarios, íconos activos, sellos). Brillo mate, nunca dorado "lujo" saturado.
- **Lacre**: rojo vino para el sello de la carta. Se usa muy poco: es un acento ceremonial, no un color de UI.
- **Cuero**: lomos de la bitácora (la barra de navegación inferior se quitó en §0); marrón rojizo oscuro con costura punteada.

### Principios
1. **Ceremonia en las cartas, eficiencia en el resto.** La pantalla de carta es lenta, inmersiva y sin distracciones. Citas, bitácora y ajustes son rápidas, densas y legibles.
2. **El papel es el contenido.** Todo lo que el usuario lee o escribe con intención (cartas, citas, reseñas) vive sobre papel claro. La chrome (navegación, filtros, listas) vive sobre la noche/madera.
3. **Pocos ornamentos, bien hechos.** Un filete de latón vale más que diez florituras.
4. **Liviano.** Ninguna textura en bitmap pesado; todo SVG, CSS o ruido procedural.

### ¿Modo claro?
- **Modo nocturno = modo principal y único en el MVP.** Es la identidad del producto y el contenido ya se lee sobre papel claro, así que la legibilidad está cubierta.
- **Modo "Pergamino de día" como opción en v1.1**, no en el MVP. Motivo real: lectura al sol en exteriores, donde los fondos oscuros pierden. Los tokens semánticos ya están preparados (sección 2.4) para que agregarlo sea solo cambiar variables. No seguir `prefers-color-scheme` automáticamente: el usuario lo elige en Ajustes (default nocturno).

---

## 2. Paleta

Contraste calculado con la fórmula de luminancia relativa WCAG 2.x. Requisitos: AA texto normal 4.5:1, texto grande (≥24 px o ≥18,66 px bold) y componentes UI 3:1.

### 2.1 Tokens base (primitivos)

| Token | Hex | Uso |
|---|---|---|
| `noche-950` | `#090B14` | Fondo más profundo (cielo superior, splash) |
| `noche-900` | `#0E1220` | Fondo de app |
| `noche-800` | `#171C30` | Superficies sobre la noche (hojas inferiores, menús) |
| `noche-600` | `#3A4160` | Separadores decorativos (no funcionales) |
| `noche-400` | `#6E7596` | Bordes de inputs/controles sobre noche |
| `madera-800` | `#24180F` | Superficie del escritorio |
| `madera-700` | `#2E2015` | Veta / variaciones del escritorio |
| `madera-500` | `#5A3F2A` | Bordes gastados, resaltes de madera |
| `cuero-700` | `#3A1F2E` (antes `#4A2E24`, §0) | Lomos de libros |
| `papel-50` | `#F7F0E1` | Papel claro (modo día, fondos de lectura largos) |
| `papel-100` | `#EFE4CC` | Papel principal (cartas, tarjetas de cita) |
| `papel-200` | `#E3D3B0` | Papel envejecido, estado presionado, zonas de papel secundarias |
| `papel-300` | `#CDB98F` | Bordes deckle, filetes sobre papel |
| `tinta-900` | `#1F1A2E` | Texto principal sobre papel |
| `tinta-700` | `#3D3554` | Texto secundario sobre papel |
| `sepia-700` | `#6A4A2C` | Metadatos sobre papel (libro, personaje, fecha), placeholders |
| `sepia-500` | `#8C7550` | Bordes de inputs sobre papel |
| `marfil-100` | `#EDE6D6` | Texto principal sobre noche/madera |
| `bruma-300` | `#A9A3B8` | Texto secundario sobre noche/madera |
| `laton-300` | `#E0C27F` | Brillo de latón (hover, highlights de estrellas) |
| `laton-400` | `#C9A45C` | Acento principal: botón primario, ícono activo, filetes |
| `laton-600` | `#7A5A1E` | Latón para usar sobre papel (texto/íconos) |
| `estelar-300` | `#A9BCFF` | Brillo estelar, anillo de foco sobre noche |
| `estelar-600` | `#2B4C9B` | Anillo de foco y links sobre papel |
| `vela-400` | `#F4B860` | Halo de vela (solo decorativo, con opacidad) |
| `lacre-600` | `#8E2A2A` | Sello de lacre, acción destructiva sólida |
| `error-noche` | `#F28B82` | Error sobre noche |
| `error-papel` | `#9B2C22` | Error sobre papel |
| `exito-noche` | `#8FD19E` | Éxito sobre noche |
| `exito-papel` | `#2F6B3F` | Éxito sobre papel |

### 2.2 Contrastes verificados

| Texto / elemento | Fondo | Ratio | AA |
|---|---|---|---|
| `marfil-100` | `noche-900` | 15.00:1 | Sí |
| `marfil-100` | `noche-800` | 13.56:1 | Sí |
| `marfil-100` | `madera-800` | 13.93:1 | Sí |
| `marfil-100` | `cuero-700` | 9.89:1 | Sí |
| `bruma-300` | `noche-900` | 7.65:1 | Sí |
| `bruma-300` | `noche-800` | 6.92:1 | Sí |
| `bruma-300` | `madera-800` | 7.11:1 | Sí |
| `bruma-300` | `cuero-700` | 5.05:1 | Sí |
| `laton-400` | `noche-900` | 7.95:1 | Sí |
| `laton-400` | `noche-800` | 7.19:1 | Sí |
| `laton-400` | `madera-800` | 7.38:1 | Sí |
| `laton-400` (ícono activo nav) | `cuero-700` | 5.24:1 | Sí |
| `estelar-300` | `noche-900` | 10.06:1 | Sí |
| `tinta-900` | `papel-100` | 13.36:1 | Sí |
| `tinta-900` | `papel-200` | 11.41:1 | Sí |
| `tinta-900` | `papel-50` | 14.86:1 | Sí |
| `tinta-700` | `papel-100` | 9.06:1 | Sí |
| `sepia-700` | `papel-100` | 6.33:1 | Sí |
| `sepia-700` | `papel-200` | 5.41:1 | Sí |
| `laton-600` | `papel-100` | 5.03:1 | Sí |
| `laton-600` | `papel-50` | 5.59:1 | Sí |
| `estelar-600` (link/foco) | `papel-100` | 6.38:1 | Sí |
| `estelar-600` | `papel-200` | 5.45:1 | Sí |
| `error-papel` | `papel-100` | 5.99:1 | Sí |
| `exito-papel` | `papel-100` | 5.05:1 | Sí |
| `error-noche` | `noche-800` | 7.06:1 | Sí |
| `exito-noche` | `noche-800` | 9.46:1 | Sí |
| `noche-900` (texto botón primario) | `laton-400` | 7.95:1 | Sí |
| `papel-100` (texto botón destructivo) | `lacre-600` | 6.62:1 | Sí |
| Borde input `noche-400` | `noche-800` | 3.73:1 | Sí (UI 3:1) |
| Borde input `sepia-500` | `papel-100` | 3.48:1 | Sí (UI 3:1) |

**No aptos para texto ni bordes funcionales** (solo decoración): `noche-600` sobre `noche-800` (1.69:1), `estelar-300` sobre papel (1.47:1), `vela-400` y `papel-300` como texto sobre papel. `#7C6447` como placeholder daba 4.41:1 (falla), por eso el placeholder usa `sepia-700` en itálica.

### 2.3 Tokens semánticos (modo nocturno)

| Semántico | Valor |
|---|---|
| `bg/app` | `noche-900` + campo de estrellas |
| `bg/desk` | `madera-800` + veta |
| `bg/surface` | `noche-800` |
| `bg/nav` | `cuero-700` |
| `paper/bg` | `papel-100` |
| `paper/bg-pressed` | `papel-200` |
| `paper/edge` | `papel-300` |
| `text/primary` | `marfil-100` |
| `text/secondary` | `bruma-300` |
| `text/on-paper` | `tinta-900` |
| `text/on-paper-muted` | `sepia-700` |
| `accent` | `laton-400` |
| `accent/on-paper` | `laton-600` |
| `focus/on-dark` | `estelar-300` |
| `focus/on-paper` | `estelar-600` |
| `border/control-dark` | `noche-400` |
| `border/control-paper` | `sepia-500` |
| `danger` | `error-noche` / `error-papel` según fondo; botón sólido `lacre-600` |
| `success` | `exito-noche` / `exito-papel` |

### 2.4 Modo "Pergamino de día" (v1.1, preparado)
`bg/app` → `papel-50`; `bg/surface` → `papel-100`; `bg/desk` → `papel-200` con veta muy tenue; `text/primary` → `tinta-900` (14.86:1); `text/secondary` → `#5B536B` (6.39:1 sobre `papel-50`); `accent` → `laton-600` (5.59:1); `bg/nav` sigue `cuero-700`. El cielo se reemplaza por un degradé crema sin estrellas; la pantalla de carta conserva la noche siempre (es la "ventana").

---

## 3. Tipografía

Todas con licencia SIL Open Font License (OFL 1.1), disponibles en Google Fonts y como paquetes `@fontsource` para self-hosting.

| Rol | Familia | Pesos | Por qué |
|---|---|---|---|
| **UI** | **Alegreya Sans** | 400, 500, 700 (+ 400 italic) | Sans humanista con trazo caligráfico: clara en tamaños chicos y con "alma" de libro, combina con el mundo antiguo sin sacrificar legibilidad. |
| **Citas y textos largos** | **EB Garamond** | 400, 400 italic, 600 | Garalda pulcra, excelente en pantalla a ≥17 px, con ligaduras e itálica elegante. Ideal para citas, reseñas y títulos de libros. |
| **Cartas manuscritas** | **Dancing Script** (variable, 400–700) | 500 en cuerpo, 600 en firma | Script de pluma con x-height generosa y letras conectadas pero distinguibles; legible en mobile a ≥22 px. |
| **Rótulos / logotipo** (opcional, muy acotado) | **Cinzel** | 500 | Versalitas romanas talladas. Solo para el logotipo "From The Stars" y rótulos de sección cortos en mayúsculas. Nunca en párrafos. |

Alternativa manuscrita si en pruebas reales Dancing Script resulta poco legible: **Caveat** (OFL, más informal y muy legible). Además, en Ajustes existe **"Cartas en letra de imprenta"**: reemplaza la script por EB Garamond itálica (accesibilidad/dislexia).

### 3.1 Fallbacks
- UI: `"Alegreya Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- Citas: `"EB Garamond", Garamond, "Iowan Old Style", "Palatino Linotype", Georgia, serif`
- Manuscrita: `"Dancing Script", "Segoe Script", "Apple Chancery", cursive`
- Rótulos: `"Cinzel", "Trajan Pro", Georgia, serif`
- Usar `size-adjust` / `ascent-override` en un `@font-face` de fallback métrico para la UI y las citas (evita saltos de layout, CLS ≈ 0).

### 3.2 Escala tipográfica mobile first
Base 16 px, razón ~1.2 (minor third), en `rem`. En ≥768 px los tamaños display suben un paso.

| Token | Mobile | ≥768 px | Familia / peso | Interlineado | Uso |
|---|---|---|---|---|---|
| `t-caption` | 13 px | 13 px | Alegreya Sans 500, tracking +0.02em | 1.35 | Chips, metadatos, labels de nav |
| `t-body-sm` | 15 px | 15 px | Alegreya Sans 400 | 1.45 | Texto secundario, ayudas |
| `t-body` | 17 px | 17 px | Alegreya Sans 400 | 1.5 | Texto de UI, inputs de formularios |
| `t-label` | 15 px | 15 px | Alegreya Sans 700 | 1.3 | Botones, labels de campos |
| `t-title` | 20 px | 24 px | Alegreya Sans 700 | 1.25 | Títulos de pantalla |
| `t-display` | 28 px | 34 px | Cinzel 500, tracking +0.04em | 1.15 | Logo, cabecera del escritorio |
| `q-body` | 19 px | 21 px | EB Garamond 400 | 1.55 | Cita en tarjeta de archivo |
| `q-feature` | 22 px | 26 px | EB Garamond 400 italic | 1.5 | Cita de respuesta y detalle de cita |
| `q-source` | 15 px | 15 px | EB Garamond 600 small-caps (`font-variant-caps: all-small-caps`) | 1.3 | Firma: libro / personaje |
| `h-letter` | 22 px | 24 px | Dancing Script 500 | 1.6 | Texto que escribe el usuario en la carta |
| `h-sign` | 26 px | 28 px | Dancing Script 600 | 1.3 | Saludos y firmas decorativas ("A las estrellas,") |

Reglas: mínimo 13 px para cualquier texto; script nunca debajo de 22 px; medida de línea 30–60 caracteres en papel (padding horizontal del papel 24 px en mobile); comillas tipográficas «» o “” y raya — correctas (EB Garamond las tiene). Respetar el tamaño de fuente del sistema: todo en `rem`, probar a 200 %.

### 3.3 Estrategia de carga
- **Self-hosting** (vía `@fontsource` o archivos propios) en `woff2`, sin dependencia de `fonts.googleapis.com` en runtime: más privacidad, funciona offline y queda en el precache del service worker.
- **Subset `latin`** (cubre español: á é í ó ú ü ñ ¿ ¡ « » — –) con `unicode-range`. Descartar latin-ext, griego, cirílico.
- **Presupuesto**: ≈ 140 KB total de fuentes. Precargar (`<link rel="preload" as="font" crossorigin>`) solo Alegreya Sans 400 y 700. El resto bajo demanda.
- **`font-display`**: UI y citas `swap` (con fallback métrico ajustado). Dancing Script `optional` en la primera visita y en cache desde ahí (si no llegó a tiempo, la carta se muestra en EB Garamond itálica, que ya es elegante). Cinzel `swap`, solo se usa en el logo; alternativa: convertir el logotipo a SVG y no cargar Cinzel.
- Precachear las cuatro familias en el service worker tras el primer render (estrategia cache-first).

---

## 4. Elementos gráficos

### 4.1 Texturas (livianas, sin bitmaps)
| Textura | Técnica | Peso aprox. |
|---|---|---|
| **Papel** | Color `papel-100` + filtro SVG `feTurbulence` (fractalNoise, baseFrequency ≈ 0.9, 3 octavas) mezclado con `multiply` al 6–8 % de opacidad + degradé radial muy suave (bordes 4 % más oscuros). Bordes deckle: `clip-path` o máscara SVG con un path irregular generado una vez (3–4 variantes). Sombra: `0 1px 2px rgb(0 0 0 / .35), 0 8px 24px rgb(0 0 0 / .35)`. | < 2 KB |
| **Madera** | Degradé lineal `madera-800`→`madera-700` + `repeating-linear-gradient` de líneas finas de 1 px casi transparentes con ligera ondulación vía `feTurbulence` estirado (baseFrequency 0.02 0.6). Nunca detrás de texto pequeño sin superficie. | < 2 KB |
| **Cuero** | `cuero-700` + ruido fino al 5 % + costura: borde superior `dashed` 1 px `laton-400` al 40 % a 6 px del borde. | < 1 KB |
| **Cielo** | Degradé `noche-950` (arriba) → `noche-900` + 2 capas de estrellas generadas con `radial-gradient` repetidos (o un SVG de ~60 puntos), una capa titilando. | < 3 KB |
| **Halo de vela** | `radial-gradient(circle at 85% 8%, rgb(244 184 96 / .18), transparent 45%)` con animación de opacidad 0.14↔0.20. | 0 KB |

Generar las texturas SVG como `data:` URIs en CSS o un único sprite inline; nunca rasterizar. Rendimiento: aplicar `feTurbulence` a una capa estática (pseudo-elemento) y no a elementos que animan.

### 4.2 Iconografía
- **Set**: **Phosphor Icons** (MIT), peso **Light** para estado normal y **Regular/Fill** para activo. Trazo fino coherente con el grabado/tinta, y cubre la metáfora: `Feather`, `PenNib`, `Scroll`, `Quotes`, `BookOpen`, `Books`, `BookmarkSimple`, `Star`, `Sparkle`, `MoonStars`, `Envelope`, `Tag`, `FunnelSimple`, `MagnifyingGlass`, `Gear`, `Hourglass`, `Fire`, `Trash`, `PencilSimple`, `Plus`, `X`, `Check`, `WifiSlash`, `LockKey`.
- Importar íconos individuales como SVG (tree-shaking), no la fuente de íconos.
- Tamaños: 24 px estándar, 20 px en chips, 28 px en nav inferior. Área táctil siempre ≥ 44×44 px.
- Color: `currentColor`; `bruma-300` inactivo, `laton-400` activo sobre noche/cuero; `tinta-700` sobre papel.
- Íconos que no están en el set (vela, sello de lacre, tintero, estrella de 8 puntas, ornamentos de marco): **ilustración propia en SVG**, trazo 1.5 px, extremos redondeados, misma rejilla 24 px, para que conviva con Phosphor Light.

### 4.3 Piezas ilustradas (SVG propio, monocromo + 1 acento)
- **Sello de lacre**: círculo irregular (path con 10–12 "gotas" en el borde), `lacre-600` con degradé radial a `#6E1F1F`, relieve interior: una estrella de 8 puntas (motivo propio de la marca) en bajorrelieve con `feSpecularLighting` mínimo o dos trazos (luz/sombra). Tamaño 56 px. Usos: botón "Enviar a las estrellas", favorito de cita ("sellada"), splash.
- **Pluma**: silueta de pluma de ave con raquis curvo, `laton-300` a `marfil-100`. Aparece como cursor decorativo junto al texto que se escribe en la respuesta y como ícono de "Escribir".
- **Vela**: vela corta en palmatoria de latón, llama con 2 capas (`vela-400` y `laton-300`) que oscila con `transform: scale/skew` sutil. En la esquina superior del escritorio, 40×64 px. Es decorativa (`aria-hidden`).
- **Estrellas**: tres tamaños (2, 3, 5 px) + estrella de 8 puntas para hitos (marca de favorito, logo). Constelaciones: líneas `laton-400` al 30 %, 1 px.
- **Marcos y filetes**: filete doble de latón (1 px + 0.5 px separados 3 px) para cabeceras; esquineros con una pequeña voluta en las tarjetas destacadas (solo en la tarjeta de respuesta y la ficha de libro, nunca en listas). Divisor de texto: `—✦—` en `laton-600` sobre papel.
- **Logotipo**: "FROM THE STARS" en Cinzel con la "A" de STARS reemplazada por una estrella de 8 puntas pequeña sobre la letra; en SVG.

---

## 5. Pantallas clave (mobile, 360–430 px de ancho)

> **[Reemplazado por §0]** Ya no hay navegación inferior: se navega tocando los objetos de la escena del escritorio y cada pantalla vuelve con "← Escritorio". Se conserva el diseño original como referencia.

Navegación inferior en todas las pantallas autenticadas salvo durante la ceremonia de carta. Cinco destinos:

```
┌───────────────────────────────────────────┐
│  ✒ Escritorio  ❝ Citas  ✦ Escribir  ▤ Bitácora  ⚙ Ajustes │
└───────────────────────────────────────────┘
```
"Escribir" va al centro como botón elevado (sello de lacre 56 px que sobresale 12 px de la barra de cuero).

### 5.1 Login
Una sola persona: sin registro, sin email ni cuentas. Ingreso con un **PIN numérico de 6 dígitos**. La sesión del dispositivo dura 90 días; en Ajustes se puede pedir el PIN al abrir la app.

```
┌──────────────────────────────┐
│ · ˙  ✦   ·    ˙  ·   ✦  ·  ˙ │  cielo con estrellas
│        FROM THE STARS        │  t-display, Cinzel, laton-400
│      ───── ✦ ─────           │
│                              │
│   ┌────────────────────────┐ │
│   │ ~ papel ~              │ │  tarjeta de papel deckle
│   │ Quien escribe a las    │ │  h-sign, Dancing Script
│   │ estrellas…             │ │
│   │                        │ │
│   │   ○ ○ ○ ○ ○ ○          │ │  6 sellos vacíos que se llenan
│   │                        │ │  de lacre con cada dígito
│   │   1   2   3            │ │  teclado numérico propio,
│   │   4   5   6            │ │  botones de 56 px, EB Garamond
│   │   7   8   9            │ │  (inputmode="numeric" como
│   │   ⌫   0   ✓            │ │  respaldo accesible)
│   └────────────────────────┘ │
│                              │
│  🕯  (vela, esquina inferior) │
└──────────────────────────────┘
```
- Error: texto `error-papel` bajo el input con ícono, "El sello no reconoce ese PIN. Quedan N intentos." El papel tiembla 2 px (ver motion). Tras 5 fallos: "El sello no cede. Volvé a intentar en 15 minutos."
- Sin conexión: banner sobre la noche "Sin conexión. Si ya ingresaste en este dispositivo, podés seguir leyendo tus citas."

### 5.2 Escritorio (inicio)
El hub. Arriba la ventana al cielo, abajo la madera con papeles.

```
┌──────────────────────────────┐
│ FROM THE STARS          🕯   │  cabecera sobre cielo, vela anima
│  ˙ ✦ ·  ˙   · ✦  ˙  ·    ˙   │  ventana (35% alto)
│ ─────────────────────────────│  marco de ventana (madera-500)
│ ░░░░░░░░ madera ░░░░░░░░░░░░ │
│ ┌──────────────────────────┐ │
│ │ ✒  Escribir a las        │ │  tarjeta-papel grande, CTA principal
│ │    estrellas             │ │  h-sign + t-body-sm "Lo que escribas
│ │  Lo que escribas no se   │ │  no se guarda."
│ │  guarda.                 │ │
│ └──────────────────────────┘ │
│  Una cita para hoy           │  t-caption, bruma-300, versalitas
│ ┌──────────────────────────┐ │
│ │ “Cita aleatoria de tu    │ │  tarjeta de cita (q-body)
│ │  archivo…”               │ │
│ │        — LIBRO · Person. │ │  q-source, sepia-700
│ └──────────────────────────┘ │
│ ┌───────────┐ ┌───────────┐  │
│ │ ❝ 128     │ │ ▤ 14      │  │  dos mini-tarjetas sobre noche-800:
│ │ citas     │ │ leyendo/  │  │  contadores, llevan a cada sección
│ └───────────┘ └───────────┘  │
│  Leyendo ahora: Título →     │  fila con progreso de período
├──────────────────────────────┤
│ ✒   ❝   (✦)   ▤   ⚙          │  nav cuero
└──────────────────────────────┘
```

### 5.3 Escribir carta
Pantalla inmersiva: se oculta la nav, queda solo el papel sobre el escritorio y la ventana arriba.

```
┌──────────────────────────────┐
│ ←                        🕯  │  volver (confirmación si hay texto)
│  ˙  ✦   ·  ˙   ✦   ·   ˙     │
│ ┌──────────────────────────┐ │
│ │ A las estrellas,         │ │  h-sign, decorativo, no editable
│ │                          │ │
│ │ |hoy me siento…          │ │  textarea, h-letter (Dancing Script),
│ │ ________________________ │ │  renglones tenues (papel-300, 1px
│ │ ________________________ │ │  cada 35px) alineados al baseline
│ │ ________________________ │ │
│ │                          │ │
│ │                   312/600│ │  contador t-caption sepia-700
│ └──────────────────────────┘ │
│  Esta carta no se guardará.  │  t-body-sm, bruma-300
│                              │
│          ( ✦ sello )         │  botón sello de lacre 64px +
│     Enviar a las estrellas   │  label t-label marfil-100
└──────────────────────────────┘
```
- El papel crece con el contenido; al abrir el teclado, el papel se ancla arriba y el sello queda flotando sobre el teclado (`env(keyboard-inset-height)`/visualViewport).
- Sello deshabilitado (opacidad 40 %, `aria-disabled`) si está vacío. Límite sugerido 600 caracteres.
- Sin conexión: el sello se reemplaza por "Las estrellas no se ven sin conexión" con ícono `WifiSlash`; el texto se conserva en memoria (no en disco) mientras la pantalla esté abierta.

### 5.4 Recibir respuesta
Tras la animación de envío, el cielo ocupa más pantalla y aparece un papel nuevo.

```
┌──────────────────────────────┐
│  ˙  ✦───✦   ·   ˙  ✦         │  constelación se dibuja
│        ╲ ✦                   │
│ ┌──────────────────────────┐ │
│ │                          │ │  papel-100, esquineros de latón
│ │  “Texto de la cita que   │ │  q-feature (EB Garamond italic),
│ │   se escribe sola con    │ │  revelado con tinta
│ │   tinta…”                │ │
│ │                          │ │
│ │            —✦—           │ │
│ │   — Personaje, Libro     │ │  q-source, versalitas, sepia-700
│ │                          │ │  sin personaje (narrador):
│ │                          │ │  "— Desde las Estrellas"
│ └──────────────────────────┘ │
│                              │
│ [ ❝ Ver en el archivo ] [✒ Escribir otra] │  secundarios (si la cita es
│                              │  del archivo propio; si es de la
│     Dejar que se desvanezca  │  colección base: "Guardar en mi archivo")
└──────────────────────────────┘  link terciario: cierra y vuelve
```
- Sin texto explicativo, según el brief. Las acciones aparecen recién cuando termina de escribirse la cita (con fade 200 ms).
- "Dejar que se desvanezca" (o tocar fuera del papel / volver) desvanece la respuesta y vuelve al escritorio. Nada se persiste.
- Estado de carga: si la IA tarda > 1,2 s tras terminar la animación de envío, el cielo titila más (estrellas pulsan) y aparece "Las estrellas están leyendo…" en `bruma-300`. Error: papel pequeño "Las estrellas no respondieron esta vez. [Reintentar]" (el texto de la carta sigue en memoria para reintentar).

### 5.5 Archivo de citas (lista + filtros)
Pantalla densa y funcional sobre la noche; las citas son tarjetas de papel.

```
┌──────────────────────────────┐
│ Citas                    ＋  │  t-title; ＋ = alta de cita
│ [🔍 Buscar en tus citas    ] │  input sobre noche
│ (Todas)(Consuelo)(Amor)(Risa)│  chips de categoría, scroll horizontal
│ Libro: Todos ▾    Orden: Recientes ▾ │  selects compactos t-body-sm
│ 128 citas                    │  t-caption bruma-300
│ ┌──────────────────────────┐ │
│ │ “Primeras líneas de la   │ │  tarjeta de cita: q-body, 4 líneas
│ │  cita, truncada a cuatro │ │  máx con fundido
│ │  líneas…”                │ │
│ │ LIBRO · Personaje     ✦  │ │  ✦ = sellada (favorita)
│ │ (consuelo)(esperanza)    │ │  chips mini
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ …                        │ │
│ └──────────────────────────┘ │
├──────────────────────────────┤
│ ✒   ❝   (✦)   ▤   ⚙          │
└──────────────────────────────┘
```
- Filtro por libro: abre hoja inferior (bottom sheet, `noche-800`) con búsqueda y lista de libros con conteo. Filtro por categoría: chips multi-selección; chip activo = fondo `laton-400`, texto `noche-900`.
- Pestaña/segmento opcional "Mías / Colección base" encima de los chips.
- Tocar una tarjeta abre el detalle: cita en `q-feature`, metadatos, categorías, acciones Editar / Sellar / Eliminar.
- Vacío: papel con pluma: "Todavía no guardaste citas. Las estrellas usarán su colección mientras tanto." + botón "Guardar mi primera cita".
- Offline: totalmente usable (lectura y alta); las citas con cambios sin subir muestran un punto `bruma-300` y "Pendiente de sincronizar"; si el servidor las rechaza, "No se pudo subir" y el motivo en `error-papel`.

### 5.6 Alta / edición de cita
```
┌──────────────────────────────┐
│ ✕  Nueva cita        Guardar │  Guardar = texto latón, activo si
│ ┌──────────────────────────┐ │  hay cita + libro
│ │ Cita *                   │ │  todo el formulario es un papel
│ │ [ textarea EB Garamond   │ │  textarea en q-body
│ │   19px, crece          ] │ │
│ │                          │ │
│ │ Libro *                  │ │
│ │ [ Buscar o crear libro ▾]│ │  combobox enlazado a la bitácora
│ │ Personaje                │ │
│ │ [__________________]     │ │  autocompletado por libro
│ │ Página / capítulo        │ │
│ │ [______]                 │ │
│ │ Categorías               │ │
│ │ (consuelo ✕)(amor ✕)(＋) │ │  chips editables + crear nueva
│ │ Nota personal            │ │
│ │ [__________________]     │ │  opcional, no se usa en respuestas
│ │ ☐ Sellar como favorita   │ │
│ └──────────────────────────┘ │
│ [ Eliminar cita ]            │  solo en edición, lacre-600
└──────────────────────────────┘
```
- Validación al salir del campo y al guardar; error en `error-papel` con ícono bajo el campo y `aria-describedby`.
- Libro inexistente: "Crear «Título» en la bitácora" como opción del combobox (crea ficha mínima).
- Eliminar: diálogo de confirmación sobre papel "¿Quemar esta cita? No se puede deshacer." [Cancelar] [Quemar].

### 5.7 Bitácora (libros, sagas, ficha)
**Lista**: estantería. Segmento "Libros | Sagas", pestañas "Todos / Leyendo / Por leer / Terminados / Releídos", orden y búsqueda. Dos vistas con un botón: grilla de portadas (3 columnas; sin portada, un lomo de cuero con el título en `font-hand` y un tono `lomo-0…5` derivado del título) y filas tipo lomo (abajo). Sin estado "abandonado".

```
┌──────────────────────────────┐
│ Bitácora                 ＋  │
│ [ Libros | Sagas ]           │  segmented control
│ (Todos)(Leyendo)(Leídos)     │
│ ┌──────────────────────────┐ │
│ │▌Título del libro         │ │  fila tipo lomo: franja cuero 6px
│ │▌Autor · Saga #2          │ │  a la izquierda; título EB Garamond
│ │▌★★★★☆  · leído 2 veces   │ │  600 17px; meta t-body-sm
│ │▌mar–abr 2026             │ │
│ └──────────────────────────┘ │
│ …                            │
└──────────────────────────────┘
```
**Saga**: cabecera con nombre de saga, progreso "3 de 5 leídos" (barra fina latón), lista ordenada por número.

**Ficha de libro**:
```
┌──────────────────────────────┐
│ ←  Ficha               ✎     │
│ ┌──────────────────────────┐ │  papel con esquineros
│ │ TÍTULO DEL LIBRO         │ │  EB Garamond 600 26px
│ │ Autor · Saga, #2         │ │  sepia-700
│ │ ★★★★½                    │ │  estrellas 8 puntas, laton-600,
│ │ —✦—                      │ │  admite medios; aria-label "4,5 de 5"
│ │ Lecturas                 │ │
│ │ • 1.ª: 03/03 – 12/04/2026│ │  lista de períodos (veces leído
│ │ • 2.ª: 01/10 – en curso  │ │  = cantidad de períodos)
│ │ [＋ Agregar lectura]      │ │
│ │ Reflexiones              │ │
│ │ Texto en EB Garamond     │ │  q-body, expandible
│ │ 19px…                    │ │
│ │ Citas de este libro (12) │ │
│ │ “…” “…”  → Ver todas     │ │  carrusel horizontal de mini-citas
│ └──────────────────────────┘ │
└──────────────────────────────┘
```
- Puntuación: control de 5 estrellas con medios (toque en mitad izquierda), también operable con teclado (flechas) y lector de pantalla (`role="slider"`, valor 0–5 paso 0,5).

### 5.8 Ajustes
Lista agrupada sobre `noche-800`, sin papel (es "chrome").

> **[Actualizado en §0]** La lista es de vidrio de noche con títulos de grupo en Cinzel. En Apariencia se suma **Escena del escritorio**: Velaris / Noche serena / Vitral. En el grupo **En el celular**, "Agregar a la pantalla de inicio": en Android abre el diálogo del navegador; en iPhone, que no lo permite, muestra los pasos. Con la app ya instalada dice "Ya está entre tus apps".

```
┌──────────────────────────────┐
│ Ajustes                      │
│ APARIENCIA                   │  t-caption versalitas bruma-300
│ Tema            Nocturno ▸   │  (Pergamino de día en v1.1)
│ Cartas en letra de imprenta ⊙│  toggle
│ Tamaño de texto de citas  A A│  stepper 90–130 %
│ Reducir animaciones    Auto ▸│  Auto / Siempre / Nunca
│ Cielo animado            ⊙   │  apaga titileo y vela
│ RESPUESTAS                   │
│ Usar colección base      ⊙   │
│ Solo mis citas selladas  ○   │
│ DATOS                        │
│ Exportar citas y bitácora ▸  │  JSON/CSV
│ Categorías ▸                 │  renombrar, unir, borrar
│ CUENTA                       │
│ Cambiar contraseña ▸         │
│ Cerrar sesión                │  error-noche
│ Versión 1.0 · Créditos ▸     │  licencias OFL/MIT
└──────────────────────────────┘
```

---

## 6. Microinteracciones y animaciones

### 6.1 Tokens de motion
| Token | Valor |
|---|---|
| `dur-xs` | 120 ms (presión de botón, toggle) |
| `dur-s` | 200 ms (hover/foco, chips, fades) |
| `dur-m` | 320 ms (hojas inferiores, navegación entre pantallas) |
| `dur-l` | 600 ms (entrada de papel) |
| `ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` |
| `ease-enter` | `cubic-bezier(0.05, 0.7, 0.1, 1)` |
| `ease-exit` | `cubic-bezier(0.3, 0, 0.8, 0.15)` |
| `ease-paper` | `cubic-bezier(0.45, 0.05, 0.25, 1)` (pliegues, suave en ambos extremos) |

Solo animar `transform`, `opacity`, `clip-path` y `filter` en capas pequeñas; nada de `width/height/top`. Usar Web Animations API o CSS; sin librerías pesadas.

### 6.2 Enviar carta: "se dobla, se sella y se vuelve estrellas" (total ≈ 2,4 s)

> **[Actualizado en §0]** El paso 4 es ahora "niebla estrellada": el sobre sube apenas (−10vh), se desenfoca y se deshace en ~200 motas con destellos y bocanadas violeta en un canvas (`nieblaEstrellada`, `ritual.ts`).
1. **Presión del sello** (0–240 ms): el sello baja `scale(0.92)` y vuelve, `ease-standard`; vibración háptica corta (`navigator.vibrate(10)` si está disponible). El teclado se cierra.
2. **Pliegue** (240–900 ms): el papel se dobla en tres: mitad inferior `rotateX(180deg)` hacia arriba (330 ms, `ease-paper`, perspectiva 800 px), luego tercio superior hacia abajo (330 ms). El texto se oculta al pasar los 90°. Alternativa liviana: `scaleY` escalonado + sombra que se intensifica.
3. **Lacre** (900–1200 ms): un sello pequeño aparece sobre el sobre con `scale(1.3→1)` y `opacity 0→1`, `ease-enter`.
4. **Ascenso y disolución** (1200–2400 ms): el sobre sube `translateY(-40vh)` y se achica a `scale(0.4)` con `ease-exit`; a partir del 50 % se disuelve: `opacity→0` + máscara de ruido SVG animada (o 24–40 partículas `div` de 2–3 px en `laton-300`/`estelar-300` que se dispersan hacia arriba y se apagan en 800 ms). Una estrella del cielo brilla (`scale 1→1.8→1`, 600 ms) donde desaparece.
- **Variante "arde"** (opción en Ajustes, por default "estrellas"): el borde inferior se ennegrece con un degradé `tinta-900`→transparente que sube mientras una máscara irregular come el papel; brasas `vela-400` como partículas. Misma duración.
- Mientras tanto se dispara la petición a la IA en paralelo; la animación no espera la respuesta.

### 6.3 Recibir respuesta: "la tinta escribe sola" (≈ 1,5–4 s según largo)
1. **Llegada del papel** (600 ms): aparece desde el cielo, `translateY(-24px)→0`, `opacity 0→1`, leve `rotate(-1.5deg→0.5deg)`, `ease-enter`. Constelación: líneas se trazan con `stroke-dashoffset` (800 ms) en paralelo.
2. **Escritura con tinta**: la cita se revela palabra por palabra (no letra por letra, más legible y barato). Cada palabra: `opacity 0→1` + `filter: blur(2px)→0` en 280 ms, escalonado 45–60 ms por palabra; color inicial `#2C2547` (tinta húmeda) que se asienta a `tinta-900` 400 ms después. Una pluma SVG pequeña acompaña la posición de la última palabra.
   - Tope: si la cita tiene > 60 palabras, el escalonado se comprime para que el total no supere 4 s.
   - Tocar el papel durante la escritura la completa de inmediato.
3. **Firma** (300 ms): `—✦—` y la fuente aparecen con fade; luego las acciones (200 ms).
4. **Desvanecer** (al cerrar, 900 ms): el papel pierde opacidad de abajo hacia arriba con una máscara de degradé animada + `translateY(-12px)`, `ease-exit`; el texto se vuelve polvo como en el envío (versión más corta).

### 6.4 Otras microinteracciones
- **Botones**: presión `scale(0.97)` 120 ms; primario: brillo de latón que recorre el borde una vez al hover/foco (desktop).
- **Papel al tocar (tarjetas)**: `translateY(-2px)` + sombra mayor 200 ms; presionado `papel-200`.
- **Sellar cita como favorita**: el ícono de estrella se estampa (`scale 1.4→1`, 240 ms, `ease-enter`) con 6 chispas.
- **Eliminar ("quemar")**: la tarjeta se contrae `scaleY→0` + fade 320 ms; snackbar "Cita eliminada · Deshacer" 5 s (deshacer recomendado pese al copy dramático del diálogo; si hay deshacer, el diálogo puede eliminarse).
- **Guardar**: toast sobre la noche con ✓ `exito-noche` "Cita guardada", 2,5 s, `aria-live="polite"`.
- **Error de login**: el papel se sacude ±4 px horizontal, 3 ciclos en 300 ms.
- **Vela**: llama `scaleY 0.96↔1.04` y `skewX ±2deg` irregular (keyframes con 5 pasos, 3,2 s, infinita); halo de opacidad 0.14↔0.20, 4 s.
- **Estrellas**: 10–15 % titilan con `opacity 0.4↔1`, duraciones aleatorias 3–7 s. Pausar animaciones cuando la pestaña no está visible (`document.visibilityState`).

### 6.5 `prefers-reduced-motion: reduce` (y ajuste "Reducir animaciones: Siempre")
- Envío: sin pliegue ni partículas; el papel hace fade-out 200 ms y aparece "Enviada." 1 s.
- Respuesta: el papel aparece con fade 200 ms y el texto completo, sin escritura progresiva ni pluma.
- Sin titileo de estrellas, sin vela animada (llama estática), sin shake de error (solo mensaje), sin parallax.
- Transiciones de pantalla: fade 120 ms; hojas inferiores sin desplazamiento.
- Duraciones restantes ≤ 200 ms. Nada parpadea más de 3 veces por segundo en ningún modo.

---

## 7. Accesibilidad

- **Contraste**: todos los pares de texto de la sección 2.2 cumplen AA (la mayoría AAA). Texto de UI nunca directamente sobre la textura de madera con ruido sin superficie: siempre sobre `madera-800` plano o una tarjeta.
- **Foco visible**: anillo de 2 px + 2 px de separación, `estelar-300` sobre noche/madera/cuero y `estelar-600` sobre papel (≥3:1 contra ambos fondos adyacentes). Nunca `outline: none` sin reemplazo. Usar `:focus-visible`.
- **Objetivos táctiles**: mínimo 44×44 px; 8 px entre objetivos adyacentes.
- **Semántica**: la escena del escritorio es `<nav aria-label="Escritorio">` con un enlace con nombre por objeto; chips como `button` con `aria-pressed`; hojas inferiores como `dialog` con foco atrapado y `Esc`/gesto para cerrar; textarea de carta con `<label>` visible "Tu carta" (el "A las estrellas," es decorativo).
- **Lectores de pantalla**: la animación de respuesta no debe leerse palabra por palabra: el contenedor tiene la cita completa en el DOM con `aria-live="polite"` anunciada una sola vez al terminar (o de inmediato si reduced motion); las palabras animadas son `aria-hidden`. Estados: "Enviando carta", "Las estrellas están leyendo", "Respuesta recibida".
- **Decorativos** (vela, estrellas, partículas, marcos, renglones): `aria-hidden="true"`.
- **Texto**: soportar zoom 200 % y tamaños de fuente del sistema; la script nunca es obligatoria (ajuste "letra de imprenta"); idioma `lang="es"`, citas en otro idioma marcadas con `lang` si el usuario lo indica.
- **Color no como única señal**: errores con ícono + texto; chips activos con check además del color; estrellas de puntuación con valor numérico accesible.
- **Formularios**: labels visibles (no solo placeholder), errores asociados con `aria-describedby` y `aria-invalid`, en el PIN, `inputmode="numeric"`, `autocomplete="off"` y cada dígito anunciado como "dígito N de 6", sin leer el valor.
- **Tiempo**: ninguna acción caduca; la respuesta no se desvanece sola, solo cuando el usuario decide.

---

## 8. Componentes base

### Botones
| Variante | Fondo | Texto | Borde | Uso |
|---|---|---|---|---|
| Primario | `laton-400` (degradé sutil a `laton-300` arriba) | `noche-900`, `t-label` | 1 px `laton-300` interior | Acción principal por pantalla |
| Secundario (noche) | transparente | `laton-400` | 1 px `laton-400` | Acciones alternativas |
| Secundario (papel) | transparente | `laton-600` | 1 px `sepia-500` | Dentro de papeles |
| Terciario / link | — | `marfil-100` subrayado / `estelar-600` sobre papel | — | "Dejar que se desvanezca" |
| Destructivo | `lacre-600` | `papel-100` | — | Eliminar |
| Sello (especial) | SVG lacre 56–64 px | ícono estrella 8 puntas en relieve | — | Enviar carta, botón central de nav |
Altura 48 px (44 px mínimo en compactos), radio 6 px (papel) / 999 px solo para chips. Deshabilitado: opacidad 40 % + `aria-disabled`, sin cambio de forma.

### Inputs tipo papel
- Sobre papel: fondo transparente, **línea base** de 1 px `sepia-500` (no caja completa), label `t-label` `tinta-700` arriba, texto `t-body` `tinta-900` (o `q-body` para textos de cita, `h-letter` en la carta). Foco: la línea pasa a 2 px `estelar-600` + anillo de foco. Error: línea `error-papel` + mensaje.
- Sobre noche (búsqueda, ajustes): caja `noche-800`, borde 1 px `noche-400`, radio 8 px, texto `marfil-100`, placeholder `bruma-300`.
- Textareas crecen con el contenido hasta 60 % del viewport, luego scroll interno.

### Tarjeta de cita
Papel `papel-100` con borde deckle sutil, padding 20 px, sombra de papel, rotación aleatoria fija por id entre −0,6° y 0,6° (0° con reduced motion para no marear). Contenido: cita `q-body` en `tinta-900` con comilla de apertura decorativa grande (`laton-600`, 40 px, EB Garamond) colgando a la izquierda; firma `q-source` `sepia-700`; chips mini; indicador "sellada" (estrella de 8 puntas `lacre-600`). Truncado a 4 líneas con fundido a `papel-100`.

### Chips de categoría
> **[Actualizado en §0]** De noche: vidrio, y al elegirse borde violeta con brillo y una estrella de cuatro puntas en lugar del `Check`. Sobre papel: punteados que se sellan en lacre vino.

Altura 32 px (área táctil 44 px con margen), padding 12 px, radio pill, `t-caption`. Inactivo: borde 1 px `noche-400`, texto `marfil-100`. Activo: fondo `laton-400`, texto `noche-900`, ícono `Check` 16 px. Sobre papel (en tarjetas): fondo `papel-200`, texto `tinta-700`, sin borde. Scroll horizontal con fundido en el borde derecho para indicar más.

### Navegación inferior
> **[Quitada en §0]** Reemplazada por la escena navegable.

Barra de cuero `cuero-700` con costura punteada superior, altura 64 px + `env(safe-area-inset-bottom)`. 5 ítems: ícono 28 px + label `t-caption` (labels siempre visibles). Inactivo `bruma-300` (5.05:1), activo `laton-400` (5.24:1) con ícono Fill y una pequeña estrella encima. Botón central "Escribir" = sello de lacre que sobresale. Se oculta en la pantalla de carta/respuesta y al hacer scroll hacia abajo en listas largas (reaparece al subir).

### Otros
- **Hoja inferior (bottom sheet)**: `noche-800`, radio superior 16 px, asa 36×4 px `noche-400`, entrada `dur-m` `ease-enter`.
- **Toast/snackbar**: `noche-800` con borde izquierdo 3 px de estado, texto `marfil-100`, encima de la nav.
- **Estado vacío**: papel pequeño con ilustración lineal (pluma, tintero o estantería) y una frase breve + CTA.
- **Skeleton**: tarjetas de papel con barras `papel-200` que pulsan opacidad 0.6↔1 (estáticas con reduced motion).
- **Banner offline**: franja `noche-800` con ícono `WifiSlash` y texto `bruma-300`, fija bajo la cabecera.

### Espaciado y forma
Escala de 4 px: 4, 8, 12, 16, 20, 24, 32, 48. Márgenes laterales de pantalla 16 px (mobile), contenido máx. 640 px centrado en tablet/desktop (el escritorio se extiende alrededor como madera). Radios: papel 2–4 px (con deckle), controles 6–8 px, chips pill. Elevación solo con sombras cálidas (`rgb(0 0 0 / .35)`), nunca sombras grises frías.

---

## 9. Pendientes / a validar
- Probar Dancing Script vs. Caveat con citas reales en un teléfono de gama baja (legibilidad y peso).
- Medir el costo de `feTurbulence` en Android de gama baja; si hay jank, rasterizar el ruido una sola vez a un PNG de 128×128 (≈ 4 KB) en mosaico.
- Firma ya definida: "— Personaje, *Libro*", o "— Desde las Estrellas" si la cita es del narrador. Login ya definido: PIN numérico.
