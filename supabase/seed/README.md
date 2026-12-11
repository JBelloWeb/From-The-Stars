# Colección base de citas

`citas_base.json` es un array de citas que el usuario aporta más adelante (hoy está vacío).
Las carga un script idempotente (upsert por `texto_hash`, pendiente para una fase posterior), con `origen = 'base'`.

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

- `categorias`: claves de `public.categorias.clave` (ver `supabase/seed.sql`). Si falta o está vacío, se etiqueta con IA.
- `idioma`: código ISO (`es`, `en`, `pt-BR`…). Las citas nunca se traducen.
- Preferir dominio público y citas breves con atribución (ver `docs/01_Tecnologias.md` §5).
