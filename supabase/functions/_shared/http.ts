// CORS y respuestas JSON compartidas por las Edge Functions.
// Orígenes permitidos: FTS_ALLOWED_ORIGINS (lista separada por comas). Sin la variable, solo el dev server local.

const ORIGENES_POR_DEFECTO = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function origenesPermitidos(): string[] {
  const env = Deno.env.get('FTS_ALLOWED_ORIGINS');
  if (!env) return ORIGENES_POR_DEFECTO;
  return env.split(',').map((o) => o.trim()).filter(Boolean);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && origenesPermitidos().includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export function json(req: Request, status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });
}

/** Respuesta al preflight, o null si no es OPTIONS. */
export function preflight(req: Request): Response | null {
  if (req.method !== 'OPTIONS') return null;
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

/** Lee el body JSON como objeto. Nunca lo loguea. */
export async function leerJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body !== null && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function envObligatoria(nombre: string, ...alternativas: string[]): string {
  for (const n of [nombre, ...alternativas]) {
    const v = Deno.env.get(n);
    if (v) return v;
  }
  throw new Error(`Falta la variable de entorno ${nombre}`);
}
