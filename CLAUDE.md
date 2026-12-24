# From The Stars

SPA + PWA mobile first, de uso personal (una sola persona). Interfaz en español rioplatense; código e identificadores en inglés.
Brief y decisiones: `docs/00_Brief.md`. Stack: `docs/01_Tecnologias.md`. Diseño: `docs/02_Diseno.md`. Funcionalidades: `docs/03_Funcionalidades.md`. Leerlos antes de cambiar stack, esquema o estética.

## Stack
- Frontend (raíz del repo): Vite + React + TypeScript strict, React Router, vite-plugin-pwa, Tailwind CSS v4, Motion, TanStack Query, Zustand, Dexie.
- Backend (`supabase/`): Postgres, Auth con una sola cuenta interna, RLS en todas las tablas, Edge Functions (Deno).
- IA: Claude Haiku 5.5 (`claude-haiku-5-5`) desde Edge Functions. Tope de US$5/mes; al superarlo, modo palabras clave.
- Hosting: Cloudflare Workers con archivos estáticos (`wrangler.jsonc`, `*.workers.dev`), sin dominio pago. CI con GitHub Actions.

## Comandos
- `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test`
- `npx supabase start` (requiere Docker Desktop) · `npx supabase db reset` (migraciones + seed) · `npx supabase functions serve`
- `npm run db:types` regenera `src/types/db.ts` después de cada migración

## Reglas del producto (no negociables)
- La respuesta a una carta es SOLO una cita existente en la DB más su firma: `— Personaje, Libro`, o `— Desde las Estrellas` si la cita es del narrador. La IA devuelve solo un `cita_id`; nunca genera texto visible.
- Las cartas son efímeras: su texto no se guarda en DB, logs, analytics, localStorage ni IndexedDB. No loguear el body en Edge Functions.
- Sin recursos de ayuda ni avisos de crisis en la respuesta.
- Login solo con PIN numérico (6+ dígitos). Sin email visible, sin registro. El hash del PIN y las credenciales de la cuenta interna son secrets del servidor.
- Categorías de una cita: si el usuario las especifica, la IA no interviene; si no, la IA las asigna en silencio.
- Puntuación: una sola por libro. Citas en el idioma en que se cargaron, nunca traducidas.
- Sin proveedores extra (sin embeddings ni servicios pagos). Bitácora independiente de Obsidian.

## Reglas técnicas
- `ANTHROPIC_API_KEY` y demás secrets solo en secrets de Supabase o `supabase/functions/.env` (ignorado por git). Nunca en el cliente ni en el repo.
- Esquema solo por migraciones en `supabase/migrations/`. Toda tabla lleva RLS.
- Mobile first: diseñar a 375 px. Áreas táctiles ≥ 44 px. Respetar `prefers-reduced-motion`.
- Colores y fuentes solo por tokens (`src/styles/tokens.css`), nunca hex sueltos en componentes.
- Antes de commitear: lint + typecheck + tests. `/security-review` si se toca auth, RLS, Edge Functions o secrets.
