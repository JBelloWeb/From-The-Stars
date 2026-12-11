-- Seed local (lo ejecuta `supabase db reset`; `supabase db push` NO lo aplica en la nube).
--
-- 1. Taxonomía inicial: categorías del sistema en 6 grupos (docs/03_Funcionalidades.md §2.4).
--    El doc dice "36", pero su tabla lista 37; se cargan las 37 de la tabla.
-- 2. PIN de DESARROLLO 123456, solo para el stack local. En la nube se define con
--    `node scripts/set-pin.mjs` usando SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del proyecto.
-- La colección base de citas vive en supabase/seed/citas_base.json y la carga un script aparte.

insert into public.categorias (clave, nombre, grupo, descripcion, es_sistema, user_id, afines) values
  -- Emociones difíciles
  ('tristeza',      'tristeza',        'emociones_dificiles', 'Pena, desánimo, ganas de llorar, sentirse abatido o vacío.', true, null, '{duelo_perdida,soledad,consuelo}'),
  ('soledad',       'soledad',         'emociones_dificiles', 'Sentirse solo, aislado, incomprendido o lejos de los demás.', true, null, '{tristeza,pertenencia,amistad}'),
  ('miedo',         'miedo',           'emociones_dificiles', 'Temor ante algo concreto, peligro, amenaza o lo desconocido.', true, null, '{ansiedad,coraje}'),
  ('ansiedad',      'ansiedad',        'emociones_dificiles', 'Inquietud, nervios, preocupación constante, sensación de que algo va a salir mal.', true, null, '{miedo,calma,dudas}'),
  ('enojo',         'enojo',           'emociones_dificiles', 'Bronca, ira, frustración, sensación de injusticia.', true, null, '{calma,resiliencia}'),
  ('culpa',         'culpa',           'emociones_dificiles', 'Arrepentimiento, sentir que uno hizo daño o falló a alguien.', true, null, '{verguenza,consuelo}'),
  ('verguenza',     'vergüenza',       'emociones_dificiles', 'Sentirse expuesto, indigno o ridículo ante los demás o ante uno mismo.', true, null, '{culpa,autoestima}'),
  ('duelo_perdida', 'duelo/pérdida',   'emociones_dificiles', 'La muerte o ausencia de alguien o algo querido; despedidas.', true, null, '{tristeza,nostalgia,memoria}'),
  ('cansancio',     'cansancio',       'emociones_dificiles', 'Agotamiento físico o emocional, no poder más, necesidad de descanso.', true, null, '{calma,resiliencia}'),
  -- Emociones luminosas
  ('alegria',       'alegría',         'emociones_luminosas', 'Felicidad, buen ánimo, disfrute del momento.', true, null, '{euforia,gratitud}'),
  ('gratitud',      'gratitud',        'emociones_luminosas', 'Agradecimiento por lo que se tiene o por alguien.', true, null, '{alegria,ternura}'),
  ('ternura',       'ternura',         'emociones_luminosas', 'Cariño suave, dulzura, cuidado hacia alguien.', true, null, '{amor_romantico,familia,amistad}'),
  ('calma',         'calma',           'emociones_luminosas', 'Paz, serenidad, quietud, aceptar lo que es.', true, null, '{ansiedad,sabiduria}'),
  ('asombro',       'asombro',         'emociones_luminosas', 'Maravilla, admiración ante el mundo, lo bello o lo inmenso.', true, null, '{poesia_belleza,alegria}'),
  ('euforia',       'euforia',         'emociones_luminosas', 'Entusiasmo desbordante, exaltación, sentirse invencible.', true, null, '{alegria,libertad}'),
  -- Vínculos
  ('amor_romantico','amor romántico',  'vinculos', 'Enamoramiento, deseo, pareja, el amor entre dos personas.', true, null, '{ternura,desamor}'),
  ('amistad',       'amistad',         'vinculos', 'Lealtad, compañía y cariño entre amigos.', true, null, '{pertenencia,soledad}'),
  ('familia',       'familia',         'vinculos', 'Padres, hijos, hermanos y la familia elegida.', true, null, '{pertenencia,ternura}'),
  ('pertenencia',   'pertenencia',     'vinculos', 'Sentirse parte de un lugar, un grupo o un hogar.', true, null, '{familia,amistad,soledad}'),
  ('desamor',       'desamor',         'vinculos', 'Ruptura, amor no correspondido, corazón roto.', true, null, '{amor_romantico,tristeza,duelo_perdida}'),
  ('nostalgia',     'nostalgia',       'vinculos', 'Añoranza del pasado, de personas o lugares que ya no están igual.', true, null, '{memoria,duelo_perdida,tiempo}'),
  -- Movimiento
  ('esperanza',     'esperanza',       'movimiento', 'Confianza en que algo mejor puede llegar.', true, null, '{resiliencia,cambio_comienzos}'),
  ('coraje',        'coraje',          'movimiento', 'Valentía para enfrentar el miedo o hacer lo correcto.', true, null, '{miedo,resiliencia}'),
  ('resiliencia',   'resiliencia',     'movimiento', 'Seguir adelante, levantarse después de caer, aguantar.', true, null, '{esperanza,coraje,cansancio}'),
  ('cambio_comienzos','cambio/comienzos','movimiento', 'Nuevas etapas, empezar de nuevo, transformaciones.', true, null, '{esperanza,libertad}'),
  ('libertad',      'libertad',        'movimiento', 'Soltar ataduras, elegir el propio camino, independencia.', true, null, '{cambio_comienzos,identidad}'),
  ('proposito',     'propósito',       'movimiento', 'Sentido, vocación, algo por lo que vale la pena vivir o luchar.', true, null, '{identidad,coraje}'),
  -- Mirada interior
  ('identidad',     'identidad',       'mirada_interior', 'Quién soy, aceptarse, encontrar la propia voz.', true, null, '{autoestima,proposito}'),
  ('autoestima',    'autoestima',      'mirada_interior', 'Valorarse, sentirse suficiente, quererse a uno mismo.', true, null, '{identidad,verguenza}'),
  ('dudas',         'dudas',           'mirada_interior', 'Incertidumbre, no saber qué hacer, decisiones difíciles.', true, null, '{ansiedad,sabiduria}'),
  ('sabiduria',     'sabiduría',       'mirada_interior', 'Enseñanzas de vida, consejos, verdades aprendidas.', true, null, '{tiempo,calma}'),
  ('tiempo',        'tiempo',          'mirada_interior', 'El paso del tiempo, la finitud, el ahora y el después.', true, null, '{memoria,nostalgia}'),
  ('memoria',       'memoria',         'mirada_interior', 'Recuerdos, lo que queda de lo vivido, no olvidar.', true, null, '{nostalgia,tiempo,duelo_perdida}'),
  -- Tono (transversal: se combina con las emociones)
  ('humor',         'humor',           'tono', 'Tono gracioso o ligero que alivia; reírse incluso de lo difícil.', true, null, '{ironia,alegria}'),
  ('ironia',        'ironía',          'tono', 'Tono irónico, mordaz o agridulce.', true, null, '{humor}'),
  ('consuelo',      'consuelo',        'tono', 'Palabras que abrazan, alivian o acompañan en el dolor.', true, null, '{tristeza,esperanza,ternura}'),
  ('poesia_belleza','poesía/belleza',  'tono', 'Lenguaje bello o poético; imágenes que conmueven por su forma.', true, null, '{asombro}');

-- PIN de DESARROLLO (solo local): 123456. Hash PBKDF2-SHA256, 210000 iteraciones.
insert into public.credencial_pin (id, hash)
values (true, 'pbkdf2$210000$OARy5a3LuEGzUKaZmJvshA==$RxZcE253CDC9+W6ZfhuJIc82YOhbE9vU3K849abFU7U=')
on conflict (id) do update set hash = excluded.hash;
