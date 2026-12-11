// Modo palabras clave (sin IA): diccionario por `clave` de categoría y clasificación por coincidencias.
// Módulo puro (sin imports de Deno ni de npm) para poder testearlo con `node --test`.
// Se usa al etiquetar citas cuando no hay API key, se superó el tope de gasto o la IA falla,
// y como respaldo para clasificar cartas (docs/01_Tecnologias.md §3).
//
// Formato de cada entrada (ya normalizada: minúsculas, sin tildes):
//   'trist'     → raíz: coincide con cualquier palabra que empiece así (triste, tristeza, tristísimo…).
//   'paz$'      → palabra exacta (para raíces cortas que darían falsos positivos).
//   'te extraño'→ frase: coincide si aparece la secuencia de palabras completas.
// Hay algunas entradas en inglés porque la colección tiene citas en inglés.

export const PALABRAS_CLAVE: Readonly<Record<string, readonly string[]>> = {
  // ── Emociones difíciles ──
  tristeza: [
    'trist', 'llor', 'lagrim', 'pena$', 'penas$', 'apenad', 'melancol', 'desanim', 'abatid', 'vacio', 'vacia',
    'desdich', 'infeliz', 'pesadumbre', 'congoja', 'afligid', 'sollozo', 'gris$', 'oscuridad', 'dolor', 'doler',
    'duele', 'sad$', 'sadness', 'sorrow', 'tears', 'cry$', 'crying', 'weep', 'grief', 'unhappy', 'misery', 'gloom',
  ],
  soledad: [
    'soledad', 'solo$', 'sola$', 'solos$', 'solas$', 'aislad', 'aislamiento', 'abandonad', 'nadie', 'incomprendid',
    'lejos', 'solitari', 'desamparad', 'alone', 'lonel', 'lonely', 'solitude', 'isolat', 'nobody',
  ],
  miedo: [
    'miedo', 'temor', 'teme', 'temia', 'temer', 'asust', 'aterr', 'terror', 'panico', 'pavor', 'peligro', 'amenaz',
    'espant', 'horror', 'cobard', 'fear', 'afraid', 'scared', 'terrif', 'frighten', 'dread', 'danger',
  ],
  ansiedad: [
    'ansi', 'nervi', 'preocup', 'inquiet', 'angusti', 'agobi', 'estres', 'intranquil', 'desasosiego', 'insomnio',
    'zozobra', 'tension', 'worry', 'worri', 'anxi', 'nervous', 'restless', 'uneas', 'overwhelm', 'stress',
  ],
  enojo: [
    'enoj', 'enfad', 'ira$', 'iracund', 'furi', 'furios', 'rabia', 'bronca', 'colera', 'odio', 'odiar', 'indign',
    'injusticia', 'frustra', 'resentimiento', 'venganza', 'anger', 'angry', 'rage', 'fury', 'hate', 'hatred',
    'wrath', 'resent', 'revenge',
  ],
  culpa: [
    'culpa', 'culpable', 'arrepent', 'remordimiento', 'perdon', 'perdonar', 'perdoname', 'pecado', 'falle$', 'fallaste',
    'lo siento', 'mea culpa', 'guilt', 'regret', 'remorse', 'forgive', 'sorry', 'blame',
  ],
  verguenza: [
    'verguenza', 'avergonz', 'humill', 'ridicul', 'deshonr', 'bochorno', 'sonroj', 'indigno', 'indigna', 'pudor',
    'shame', 'ashamed', 'humiliat', 'embarrass', 'disgrace', 'unworthy',
  ],
  duelo_perdida: [
    'muerte', 'muert', 'morir', 'murio', 'muere', 'difunt', 'fallec', 'tumba', 'entierro', 'funeral', 'luto', 'duelo',
    'perdida', 'perdi$', 'adios', 'despedi', 'ausencia', 'ausente', 'partida', 'cementerio', 'death', 'dead$', 'die$',
    'died', 'dying', 'loss', 'lost$', 'grave$', 'mourn', 'farewell', 'goodbye', 'gone$', 'passed away',
  ],
  cansancio: [
    'cansad', 'cansancio', 'agot', 'exhaust', 'fatiga', 'rendid', 'no puedo mas', 'descans', 'sueno$', 'dormir',
    'harto', 'harta', 'abrumad', 'tired', 'weary', 'exhausted', 'fatigue', 'worn out', 'rest$', 'sleep',
  ],
  // ── Emociones luminosas ──
  alegria: [
    'alegr', 'feliz', 'felic', 'content', 'risa', 'reir', 'sonris', 'disfrut', 'goz', 'dicha', 'jubilo', 'celebr',
    'fiesta', 'happy', 'happiness', 'joy', 'glad', 'cheer', 'delight', 'laugh', 'smile',
  ],
  gratitud: [
    'gracias', 'agradec', 'gratitud', 'gratos', 'bendic', 'bendit', 'afortunad', 'suerte de', 'thank', 'grateful',
    'gratitude', 'bless', 'fortunate', 'appreciat',
  ],
  ternura: [
    'ternura', 'tierno', 'tierna', 'dulzura', 'dulce', 'caricia', 'acarici', 'abraz', 'mimo', 'carino', 'delicad',
    'suave', 'cuidar', 'cuidado', 'tender', 'gentle', 'sweet', 'caress', 'hug', 'embrace', 'cherish', 'fondness',
  ],
  calma: [
    'calma', 'calmo', 'tranquil', 'paz$', 'sereno', 'serena', 'serenidad', 'sosiego', 'quietud', 'quieto', 'silencio',
    'respira', 'aceptar', 'aceptacion', 'reposo', 'calm$', 'peace', 'serene', 'quiet', 'still', 'stillness', 'breathe',
  ],
  asombro: [
    'asombr', 'maravill', 'admir', 'estrella', 'cielo', 'universo', 'infinit', 'inmens', 'misterio', 'magia', 'magic',
    'prodigio', 'milagro', 'deslumbr', 'wonder', 'marvel', 'awe$', 'amaz', 'stars$', 'star$', 'sky$', 'universe',
    'infinite', 'miracle', 'mystery',
  ],
  euforia: [
    'eufori', 'entusias', 'exalt', 'extasis', 'invencible', 'vibrar', 'gritar', 'saltar', 'bailar', 'baile', 'emocion', 'locura',
    'electric', 'euphori', 'ecsta', 'thrill', 'excite', 'excited', 'invincible', 'alive', 'wild',
  ],
  // ── Vínculos ──
  amor_romantico: [
    'amor', 'amar', 'amo$', 'amaba', 'enamor', 'beso', 'besar', 'amante', 'pasion', 'deseo', 'corazon', 'querer',
    'te quiero', 'mi vida', 'pareja', 'novia', 'novio', 'love', 'lover', 'loved', 'kiss', 'passion', 'desire',
    'heart', 'beloved', 'darling',
  ],
  amistad: [
    'amig', 'amistad', 'compan', 'compinche', 'lealtad', 'leal$', 'hermand', 'camarad', 'aliado', 'friend',
    'friendship', 'companion', 'loyal', 'ally', 'comrade', 'together',
  ],
  familia: [
    'familia', 'madre', 'padre', 'mama', 'papa', 'hijo', 'hija', 'herman', 'abuel', 'nieto', 'nieta', 'tio$', 'tia$',
    'primo', 'prima', 'hogar', 'family', 'mother', 'father', 'mom$', 'dad$', 'daughter', 'brother', 'sister',
    'grandmother', 'grandfather', 'parents', 'child', 'children',
  ],
  pertenencia: [
    'pertenec', 'pertenencia', 'hogar', 'casa$', 'raices', 'tribu', 'manada', 'lugar en el mundo', 'mi gente', 'patria',
    'refugio', 'belong', 'home$', 'homeland', 'roots', 'tribe', 'pack$', 'our people', 'refuge',
  ],
  desamor: [
    'desamor', 'ruptura', 'romp', 'corazon roto', 'olvidarte', 'olvidame', 'ya no me', 'no me ama', 'dejo de amar',
    'traicion', 'infiel', 'desengan', 'abandon', 'separac', 'divorci', 'heartbreak', 'broken heart', 'unrequited',
    'betray', 'breakup', 'left me', 'leave me',
  ],
  nostalgia: [
    'nostalg', 'anor', 'extran', 'aquellos dias', 'infancia', 'ninez', 'volver', 'regres', 'pasado',
    'otros tiempos', 'ya no es', 'te extrano', 'nostalgia', 'longing', 'yearn', 'miss$', 'missed', 'childhood',
    'used to', 'back then', 'once upon',
  ],
  // ── Movimiento ──
  esperanza: [
    'esperanz', 'esperar', 'espero', 'manana', 'amanecer', 'luz$', 'luces', 'promesa', 'confia', 'confianza', 'fe$',
    'ilusion', 'futuro', 'algun dia', 'hope', 'hopeful', 'tomorrow', 'dawn', 'light$', 'faith', 'someday',
    'promise', 'future',
  ],
  coraje: [
    'coraje', 'valent', 'valor$', 'valiente', 'audaz', 'audacia', 'atrev', 'osad', 'heroe', 'heroic', 'enfrent',
    'luchar', 'lucha', 'pelear', 'batalla', 'courage', 'brave', 'bravery', 'bold', 'dare', 'hero', 'fight', 'battle',
    'face it',
  ],
  resiliencia: [
    'resilien', 'levant', 'seguir adelante', 'sobreviv', 'resist', 'aguant', 'soport', 'persever', 'insist', 'cicatri',
    'reconstru', 'recuper', 'otra vez', 'de nuevo', 'fortaleza', 'fuerza', 'survive', 'surviv', 'endure', 'persever',
    'rise', 'get up', 'scars', 'strength', 'strong', 'keep going', 'carry on',
  ],
  cambio_comienzos: [
    'cambi', 'comienz', 'comenz', 'empez', 'nuevo', 'nueva', 'renac', 'transform', 'etapa', 'principio', 'inicio',
    'primavera', 'camino', 'viaje', 'partir', 'change', 'begin', 'beginning', 'start', 'new$', 'anew', 'reborn',
    'transform', 'journey', 'spring',
  ],
  libertad: [
    'libertad', 'libre', 'liberar', 'libera', 'soltar', 'volar', 'alas', 'cadena', 'jaula', 'independ', 'escapar',
    'huir', 'horizonte', 'freedom', 'free$', 'fly$', 'wings', 'chains', 'cage', 'escape', 'independen', 'horizon',
  ],
  proposito: [
    'proposito', 'sentido', 'vocacion', 'mision', 'destino', 'razon de', 'meta$', 'sueno', 'suenos',
    'vale la pena', 'purpose', 'meaning', 'calling', 'destiny', 'mission', 'dream', 'dreams', 'worth',
    'reason to',
  ],
  // ── Mirada interior ──
  identidad: [
    'identidad', 'quien soy', 'quien eres', 'ser uno mismo', 'ser yo', 'mi voz', 'propia voz', 'alma',
    'esencia', 'mascara', 'espejo', 'quien sos', 'identity', 'who am i', 'who you are', 'myself', 'yourself', 'soul',
    'mask', 'mirror', 'name$',
  ],
  autoestima: [
    'autoestima', 'valer', 'vales', 'valgo', 'valioso', 'valiosa', 'suficiente', 'merec', 'quererse', 'quererte',
    'amor propio', 'orgullo', 'digno', 'digna', 'confianza en', 'worth', 'worthy', 'enough', 'deserve', 'self love',
    'pride', 'proud', 'confidence',
  ],
  dudas: [
    'duda', 'dudar', 'incertidumbre', 'incierto', 'no se$', 'decidir', 'decision', 'elegir', 'eleccion', 'quiza',
    'tal vez', 'acaso', 'encrucijada', 'confus', 'perdido', 'perdida en', 'doubt', 'uncertain', 'unsure', 'decide',
    'choice', 'choose', 'perhaps', 'maybe', 'crossroad', 'confus',
  ],
  sabiduria: [
    'sabiduria', 'sabio', 'sabia$', 'conocimiento', 'aprend', 'ensen', 'leccion', 'consejo', 'verdad',
    'entend', 'comprend', 'experiencia', 'wisdom', 'wise', 'knowledge', 'learn', 'lesson', 'truth', 'understand',
    'advice', 'teach',
  ],
  tiempo: [
    'tiempo', 'hora', 'reloj', 'anos$', 'siglo', 'eternidad', 'eterno', 'instante', 'momento', 'ahora', 'presente',
    'fugaz', 'efimer', 'finit', 'envejec', 'vejez', 'time$', 'hours', 'clock', 'years', 'eternity', 'forever', 'moment',
    'now$', 'present', 'fleeting', 'age$', 'aging',
  ],
  memoria: [
    'memoria', 'recuerd', 'record', 'olvid', 'evoc', 'reminisc', 'huella', 'rastro', 'nunca olvid', 'memory',
    'memories', 'remember', 'forget', 'forgot', 'recall', 'trace',
  ],
  // ── Tono ──
  humor: [
    'jaja', 'chiste', 'gracios', 'broma', 'bromear', 'humor', 'carcajad', 'ridicul', 'payas', 'diverti', 'tonto',
    'absurd', 'funny', 'joke', 'humor', 'laugh', 'silly', 'absurd', 'hilarious', 'ha ha',
  ],
  ironia: [
    'ironi', 'ironic', 'sarcas', 'paradoj', 'cinic', 'irony', 'ironic',
    'sarcas', 'paradox', 'cynic', 'of course',
  ],
  consuelo: [
    'consuel', 'alivi', 'acompan', 'no estas solo', 'no estas sola', 'todo va a estar bien', 'todo estara bien',
    'pasara', 'abrazo', 'apoyo', 'aqui estoy', 'contigo', 'tranquilo', 'tranquila', 'comfort', 'console', 'solace',
    'relief', 'it will be', 'be okay', 'be alright', 'here for you', 'with you', 'not alone',
  ],
  poesia_belleza: [
    'belleza', 'bello', 'bella', 'hermos', 'precios', 'luna', 'flor', 'flores', 'mar$', 'oceano', 'rosa$', 'rosas',
    'jardin', 'poes', 'poema', 'verso', 'canto', 'cancion', 'musica', 'brillo', 'resplandor', 'beauty', 'beautiful',
    'moon', 'flower', 'sea$', 'ocean', 'rose', 'garden', 'poem', 'poetry', 'song', 'music', 'shine',
  ],
};

/** Minúsculas, sin tildes ni diacríticos, sin puntuación; espacios colapsados. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

type Patron =
  | { tipo: 'raiz'; valor: string }
  | { tipo: 'exacta'; valor: string }
  | { tipo: 'frase'; valor: string };

function compilar(entrada: string): Patron {
  const exacta = entrada.endsWith('$');
  const valor = normalizar(exacta ? entrada.slice(0, -1) : entrada);
  if (valor.includes(' ')) return { tipo: 'frase', valor };
  return exacta ? { tipo: 'exacta', valor } : { tipo: 'raiz', valor };
}

const COMPILADO: ReadonlyArray<readonly [string, readonly Patron[]]> = Object.entries(PALABRAS_CLAVE).map(
  ([clave, entradas]) => [clave, entradas.map(compilar)] as const,
);

/** Puntaje por categoría: cuántas palabras (o frases) del texto coinciden con su lista. */
export function puntajes(texto: string): Map<string, number> {
  const norm = normalizar(texto);
  const resultado = new Map<string, number>();
  if (!norm) return resultado;
  const palabras = norm.split(' ');
  const conBordes = ` ${norm} `;

  for (const [clave, patrones] of COMPILADO) {
    let puntos = 0;
    // Cada palabra del texto suma como mucho una vez por categoría.
    for (const palabra of palabras) {
      if (patrones.some((p) => (p.tipo === 'raiz' ? palabra.startsWith(p.valor) : p.tipo === 'exacta' && palabra === p.valor))) {
        puntos++;
      }
    }
    for (const p of patrones) {
      if (p.tipo === 'frase' && conBordes.includes(` ${p.valor} `)) puntos++;
    }
    if (puntos > 0) resultado.set(clave, puntos);
  }
  return resultado;
}

/**
 * Devuelve hasta `max` claves de categoría ordenadas por cantidad de coincidencias (desc).
 * Empate: orden del diccionario. Sin coincidencias: array vacío.
 * `permitidas` (opcional) limita el resultado a las claves válidas en la DB (p. ej. sin las ocultas).
 */
export function categoriasPorPalabrasClave(
  texto: string,
  max = 3,
  permitidas?: ReadonlySet<string>,
): string[] {
  if (max <= 0) return [];
  const orden = new Map(COMPILADO.map(([clave], i) => [clave, i]));
  return [...puntajes(texto)]
    .filter(([clave]) => !permitidas || permitidas.has(clave))
    .sort((a, b) => b[1] - a[1] || (orden.get(a[0]) ?? 0) - (orden.get(b[0]) ?? 0))
    .slice(0, max)
    .map(([clave]) => clave);
}
