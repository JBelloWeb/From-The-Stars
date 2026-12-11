# Colección base de citas

`citas_base.json` es un array de citas que el usuario aporta más adelante (hoy está vacío).
Las carga `node scripts/seed-base.mjs [ruta.json]` con `origen = 'base'`: reutiliza sagas, libros y personajes base,
saltea duplicados (mismo `texto_hash`) y etiqueta con la Edge Function `asignar-categorias` las que no traen categorías.
En local toma las claves de `supabase status`; en la nube, de `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`.

```json
[
  {
    "texto": "Texto breve de la cita (hasta ~300 caracteres).",
    "libro": "Título del libro",
    "autor": "Autor",
    "saga": "Nombre de la saga (opcional)",
    "orden_en_saga": 1,
    "personaje": "Quién la dice (opcional; sin personaje = narrador)",
    "pagina": "p. 45 (opcional)",
    "categorias": ["tristeza", "consuelo"],
    "idioma": "es",
    "fuente": "Edición / traducción / Proyecto Gutenberg (opcional)"
  }
]
```

- `categorias`: claves de `public.categorias.clave` (ver `supabase/migrations/20261211130000_taxonomia.sql`). Si falta o está vacío, se etiqueta con IA (o palabras clave sin API key / con el tope superado).
- `personaje`: con `saga`, el personaje se crea a nivel saga (se reutiliza en sus libros); sin `saga`, a nivel libro.
- `fuente`: solo documental (no se guarda en la DB).
- `idioma`: código ISO (`es`, `en`, `pt-BR`…). Las citas nunca se traducen.
- Preferir dominio público y citas breves con atribución (ver `docs/01_Tecnologias.md` §5).
