# From The Stars: skills, MCP y configuración de Claude Code

Fecha: 2026-12-11. Basado en `00_Brief.md`. Comandos verificados contra la documentación pública a esa fecha. Antes de instalar, revisar de nuevo la página oficial de cada uno: cambian seguido.

## 0. Lo que ya hay instalado (sin tocar)

- **MCP conectados (claude.ai):** Figma, Canva, Claude Docs. También claude-artifacts.
- **Plugins:** solo está registrado el marketplace `claude-plugins-official`. Ofrece plugins útiles para este proyecto: `frontend-design`, `typescript-lsp`, `playwright`, `context7`, `github`, `security-guidance`, `pr-review-toolkit`, `commit-commands`, `hookify`, `feature-dev`, `code-simplifier`.
- **Hooks globales** (`~/.claude/settings.json`): todos los eventos mandan datos con curl a `localhost:8765` (cliente Logi). Los hooks del proyecto se suman a estos sin reemplazarlos.
- **Windows nativo:** los servidores MCP locales que se lanzan con `npx` necesitan el envoltorio `cmd /c` (`claude mcp add nombre -- cmd /c npx -y paquete`). Los servidores remotos (`--transport http`) no lo necesitan.

## 1. Servidores MCP recomendados

Leyenda de alcance: **proyecto** = `.mcp.json` en el repo, versionado (sin secretos). **usuario** = `~/.claude.json`, disponible en todos los proyectos. **local** = el valor por defecto: solo este proyecto y solo esta máquina.

| # | MCP | Para qué en este proyecto | Instalación | Alcance | Riesgos y permisos |
|---|-----|---------------------------|-------------|---------|--------------------|
| 1 | **Supabase** (oficial, remoto) | Ver el esquema, escribir migraciones (tablas `quotes`, `books`, `reading_log`), consultar datos, leer logs de edge functions, generar tipos TS | `claude mcp add --scope project --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<REF>&read_only=true"` y después `/mcp` → Authenticate (OAuth) | proyecto | Puede tocar la base real. Usarlo **siempre con `read_only=true` y `project_ref`**. Las migraciones se aplican con `supabase db push` desde la CLI y se revisan antes. No conectarlo a otros proyectos de la cuenta. |
| 2 | **Context7** | Documentación actualizada de Vite/React (o el framework elegido), Supabase JS, Workbox/vite-plugin-pwa y el SDK de Anthropic | `claude mcp add --scope user --transport http context7 https://mcp.context7.com/mcp` (OAuth o header `CONTEXT7_API_KEY`). Alternativa: el plugin `context7` del marketplace oficial | usuario | Bajo. Solo lee. Los nombres de librerías que se consultan salen hacia un servicio externo. |
| 3 | **Chrome DevTools** | Probar la PWA en mobile: emular viewport y red lenta u offline, revisar el service worker y el manifest, correr Lighthouse y trazas de rendimiento, leer la consola | `claude mcp add --scope user chrome-devtools -- cmd /c npx -y chrome-devtools-mcp@latest --isolated` | usuario | Controla un navegador. `--isolated` usa un perfil temporal para no exponer tus sesiones. Evitar `--autoConnect` al Chrome personal. |
| 4 | **Playwright** (opcional, alternativa al #3) | Recorridos E2E repetibles (escribir carta → recibir cita; cargar cita offline) con emulación `--device "iPhone 15"` | `claude mcp add playwright -- cmd /c npx -y @playwright/mcp@latest --device "iPhone 15"` o el plugin `playwright` | local | Igual que el #3. **No instalar los dos al mismo tiempo**: elegir DevTools para depurar la PWA. Playwright conviene si después se escriben tests E2E con `@playwright/test`. |
| 5 | **GitHub** (oficial, remoto) | Issues, PRs y revisar Actions (CI de lint, tests y deploy) | Más simple: `gh` CLI, que ya alcanza. Si se quiere el MCP: `claude mcp add --scope user --transport http github https://api.githubcopilot.com/mcp/ --header "Authorization: Bearer <PAT>"` | usuario | El PAT da acceso a los repos. Usar un **fine-grained PAT** limitado a este repo y nunca ponerlo en `.mcp.json`. Si `gh` alcanza, no instalarlo. |
| 6 | **Hosting: uno solo** | Deploy, logs de build, variables de entorno, dominios | **Vercel:** `claude mcp add --transport http vercel https://mcp.vercel.com` · **Netlify:** `claude mcp add --transport http netlify https://netlify-mcp.netlify.app/mcp` · **Cloudflare Pages:** `claude mcp add --transport http cloudflare-docs https://docs.mcp.cloudflare.com/mcp` (+ `builds`/`observability` si hace falta). Todos se autentican con `/mcp` (OAuth) | local | Puede cambiar variables de entorno y hacer deploys a producción. Instalar **solo el del hosting elegido**, y recién cuando el proyecto ya tenga deploy. |
| 7 | **Figma** (ya está) | Maquetar el "escritorio de fantasía", los papeles y las notas. Sacar tokens (colores, tipografías) y pasarlos a código con `get_design_context` | Ya conectado | — | Ya disponible. Usar sus skills `/figma-design-to-code` y `/figma-generate-design`. |
| — | Canva (ya está) | Íconos de la PWA, splash y texturas de papel o pergamino | Ya conectado | — | Opcional. |

**Embeddings:** no se usan en el MVP (decisión del usuario: sin proveedores extra). Las candidatas se eligen por categorías y Claude elige la cita.

## 2. Skills

### 2.1 Skills existentes y cuándo usarlas

| Fase | Skill / plugin | Uso |
|------|----------------|-----|
| Inicio | `init` | Generar el `CLAUDE.md` base cuando exista código. Después ajustarlo con la propuesta de la sección 3. |
| Diseño de UI | `frontend-design` (plugin oficial) + Figma | Estética de escritorio antiguo sin el aspecto "genérico de IA" |
| Edge function que elige la cita | `claude-api` | Elegir modelo (Haiku alcanza y es barato), escribir el prompt para que devuelva solo el id de la cita, usar caching y salida estructurada |
| Base de datos | `postgres-best-practices` (Supabase: `/plugin marketplace add supabase/agent-skills` → `/plugin install postgres-best-practices@supabase-agent-skills`) | Índices HNSW, políticas RLS, migraciones |
| Desarrollo diario | `run` | Levantar `vite dev` y verificar cambios en el navegador |
| | `claude-in-chrome` | Probar en tu Chrome real con sesión iniciada (login de Supabase) |
| Calidad | `simplify`, `code-review` (low/medium) | Antes de cada commit o PR |
| | `security-review` | **Obligatoria** al tocar auth, RLS, edge functions o el manejo de la API key de Anthropic |
| | `typescript-lsp` (plugin) | Diagnósticos de tipos en tiempo real |
| Configuración | `fewer-permission-prompts`, `update-config` | Después de unas sesiones, para armar la allowlist de `npm run *`, `supabase *` y similares |
| Mantenimiento | `schedule` / `loop` | Por ejemplo, un control semanal de `npm audit` o de las cuotas gratuitas |
| Métricas | `dataviz` | Si la bitácora tiene estadísticas (libros por año, puntuaciones) |
| Skills propias | `skill-creator` | Crear las de la sección 2.2 |

### 2.2 Skills a crear con `skill-creator` (en `.claude/skills/`)

1. **`cargar-citas`**: recibe texto libre o un lote (texto, libro, personaje, autor), normaliza los campos, asigna categorías de la taxonomía fija si no vienen especificadas, detecta duplicados por similitud e inserta los datos con un script (`scripts/import-quotes.ts`), sin INSERT a mano.
2. **`seed-coleccion-base`**: mantiene `supabase/seed/quotes_base.json` (las citas curadas). Valida el esquema, la longitud de las citas y la licencia o fuente, revisa las categorías y deja el seed idempotente (`supabase db reset` lo carga).
3. **`taxonomia-emociones`**: define y aplica las categorías y emociones de las citas. La comparten la carga de citas y el prompt del agente.
4. **`probar-oraculo`**: corre un set fijo de "cartas" de prueba (`tests/oracle/cases.json`) contra la edge function local. Comprueba que la respuesta sea **solo una cita de la base**, sin texto extra, y que no se registre ni guarde la carta, que es efímera. Reporta qué citas eligió.
5. **`estetica-escritorio`**: lista de control visual: paleta (pergamino, tinta, lacre), tipografías (UI legible y pluma solo en las notas), contraste AA, animación del papel que aparece y se desvanece (inspirada en Rhysand), `prefers-reduced-motion`, objetivos táctiles de 44 px. Saca capturas en 375 px y 768 px con Chrome DevTools.
6. **`pwa-check`**: revisa el manifest, los íconos, el service worker, la lectura y carga de citas offline (cola de sincronización) y que la carta muestre un estado claro sin conexión. Corre Lighthouse PWA.
7. **`deploy`**: lint → typecheck → tests → `supabase db push` (con confirmación) → `supabase functions deploy` → deploy del frontend → smoke test con la URL de producción. Configurar `disable-model-invocation: true` para que solo arranque si lo pedís.

## 3. Propuesta de `CLAUDE.md` del proyecto

```markdown
# From The Stars

SPA + PWA mobile first, uso personal (una sola usuario/o). Interfaz en español.
Brief: docs/00_Brief.md. Decisiones de arquitectura: docs/ (leer antes de cambiar stack).

## Stack
- Frontend: Vite + React + TypeScript, vite-plugin-pwa (Workbox). Estilos: CSS modules / Tailwind (definir).
- Backend: Supabase (Postgres, Auth con un único usuario, RLS en TODAS las tablas).
- IA: edge function `supabase/functions/oracle` llama a la API de Claude (Haiku) para elegir una cita.
- Hosting: <Vercel|Netlify|Cloudflare Pages> (capa gratuita).

## Comandos
- `npm run dev` | `npm run build` | `npm run lint` | `npm run typecheck` | `npm test`
- `supabase start` (local), `supabase db reset` (aplica migraciones + seed), `supabase functions serve`
- `supabase gen types typescript --local > src/types/db.ts` tras cada migración

## Reglas del producto (no negociables)
- La respuesta a una carta es SOLO una cita existente en la DB + firma "— Personaje, *Libro*" o "— Desde las Estrellas" si es del narrador. Nunca texto generado, explicaciones ni consejos.
- Las cartas son efímeras: no se guardan en DB, logs, analytics ni localStorage. No loguear el body en edge functions.
- La bitácora es independiente de Obsidian: no importar ni sincronizar.
- Offline: leer y cargar citas funciona sin conexión; las cartas requieren conexión y lo dicen con un mensaje en clave del universo.

## Reglas técnicas
- La API key de Anthropic vive solo en secrets de Supabase; nunca en el cliente ni en el repo.
- Esquema solo vía migraciones en `supabase/migrations/`; nunca editar la DB remota a mano. El MCP de Supabase es read-only.
- Toda tabla nueva lleva RLS + policy por `auth.uid()`.
- Mobile first: diseñar a 375 px, después ampliar. Objetivos táctiles ≥ 44 px. Respetar prefers-reduced-motion.
- Tipografía: UI con fuente legible; fuente de pluma solo en los papeles/notas.
- Textos de UI en español rioplatense neutro; código e identificadores en inglés.

## Flujo
- Antes de commitear: lint + typecheck + tests. Usar /simplify y /code-review en cambios grandes.
- /security-review obligatorio si se toca auth, RLS, edge functions o secrets.
- Antes de usar APIs de librerías, consultar Context7 (versiones cambian).
```

## 4. Hooks útiles (`.claude/settings.json` del proyecto)

Se suman a los hooks globales de Logi. Ejemplo:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "node scripts/hooks/format-edited.mjs", "timeout": 30 }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "node scripts/hooks/block-secrets.mjs", "timeout": 5 }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "npm run typecheck --silent && npm test --silent -- --run", "timeout": 180 }
        ]
      }
    ]
  }
}
```

- **PostToolUse (Edit/Write):** Prettier y ESLint sobre el archivo editado. El script `format-edited.mjs` lee el JSON de stdin, toma `tool_input.file_path` y corre `prettier --write` y `eslint --fix` sobre ese archivo. Un script en Node evita los problemas de comillas entre Windows y Git Bash.
- **PreToolUse (Edit/Write):** bloquear (exit 2) la escritura de `.env*`, de claves `sk-ant-` y de `service_role` fuera de `supabase/functions/`.
- **Stop:** typecheck y tests rápidos (Vitest) al cerrar el turno. Si se vuelve lento, pasarlo a un hook de pre-commit con `husky`/`lefthook`.
- `hookify` (plugin) sirve para crear reglas sencillas sin escribir JSON.

## 5. Subagentes personalizados (`.claude/agents/`)

Solo los que aportan contexto aislado:

- **`supabase-architect.md`**: migraciones, RLS, índices y funciones SQL de búsqueda de candidatas. Herramientas: Read, Grep, Glob, Bash (solo `supabase` CLI) y el MCP de Supabase en read-only.
- **`oracle-prompt-tuner.md`**: ajusta el prompt y el modelo de la edge function con los casos de `probar-oraculo`. Su objetivo es que siempre devuelva una sola cita válida al menor costo. Herramientas: Read, Edit (solo `supabase/functions/oracle/**`), Bash.
- **`pwa-mobile-qa.md`**: QA visual y funcional en mobile con Chrome DevTools MCP. Aplica las listas de `estetica-escritorio` y `pwa-check`, y reporta con capturas. No edita código.

No crear subagentes genéricos (de frontend o de tests) porque se pisan con los built-in y con los plugins `feature-dev` y `pr-review-toolkit`.

## 6. Orden de instalación recomendado

1. **Ya mismo (diseño):** Figma, que ya está. Plugin `frontend-design`. Context7 (usuario).
2. **Al crear el repo:** `init` y el `CLAUDE.md` de la sección 3. Plugin `typescript-lsp`. Hooks de la sección 4.
3. **Al crear el proyecto Supabase:** el MCP de Supabase (proyecto, read-only) y la skill `postgres-best-practices`. Crear `cargar-citas`, `taxonomia-emociones` y `seed-coleccion-base`.
4. **Al construir el oráculo:** la skill `claude-api`. Crear `probar-oraculo` y el subagente `oracle-prompt-tuner`.
5. **Al tener la UI navegable:** Chrome DevTools MCP. Crear `estetica-escritorio`, `pwa-check` y `pwa-mobile-qa`.
6. **Al primer deploy:** el MCP del hosting elegido (uno). Crear `deploy`. Después `fewer-permission-prompts`.
7. **Opcional:** GitHub MCP (si `gh` no alcanza) y Playwright (si se suman tests E2E).

## 7. Qué evitar

- **MCP redundantes:** Playwright y Chrome DevTools juntos; Context7 como MCP y también como plugin; GitHub MCP si alcanza con `gh`; más de un MCP de hosting; MCP de Postgres genéricos o de la comunidad cuando existe el oficial de Supabase.
- **Exceso de permisos:** Supabase sin `read_only` ni `project_ref`. Tokens o PATs en `.mcp.json` (usar `${VAR}` o el alcance local). PAT de GitHub "classic" con todos los repos. `--autoConnect` al Chrome personal. Allowlists amplias como `Bash(*)` o `Bash(supabase:*)`: permitir subcomandos concretos y dejar con confirmación `db push`, `functions deploy` y los deploys a producción.
- **MCP de terceros sin auditar** (directorios como mcp.so o Smithery): solo usar los oficiales de cada proveedor.
- **Demasiadas herramientas cargadas:** cada MCP suma definiciones al contexto. Desactivar con `/mcp` los que no se usen en la fase actual.

## Fuentes

- Supabase MCP: https://supabase.com/docs/guides/ai-tools/mcp
- Supabase agent skills: https://supabase.com/ui/docs/ai-editors-rules/skills
- Context7: https://context7.com/docs/resources/all-clients
- Chrome DevTools MCP: https://developer.chrome.com/docs/devtools/agents/get-started
- Playwright MCP: https://playwright.dev/mcp/clients/claude-code · https://playwright.dev/mcp/configuration/options
- GitHub MCP: https://raw.githubusercontent.com/github/github-mcp-server/main/docs/installation-guides/install-claude.md
- Vercel MCP: https://vercel.com/docs/mcp/vercel-mcp
- Netlify MCP: https://docs.netlify.com/welcome/build-with-ai/netlify-mcp-server
- Cloudflare MCP: https://developers.cloudflare.com/agents/model-context-protocol/mcp-servers-for-cloudflare · https://developers.cloudflare.com/agent-setup/claude-code/
