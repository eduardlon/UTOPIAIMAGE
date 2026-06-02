import { createClient } from 'npm:@insforge/sdk';

const APP_BASE_URL = 'https://cjtr7mgb.us-east.insforge.app';

const PLAN_LIMITS: Record<string, { downloads: number }> = {
  free: { downloads: 1 },
  basic: { downloads: 10 },
  pro: { downloads: 999999 },
  premium: { downloads: 999999 },
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function getBaseUrl() {
  return Deno.env.get('INSFORGE_BASE_URL') || Deno.env.get('API_BASE_URL') || APP_BASE_URL;
}

function getUserToken(req: Request) {
  return req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
}

function todayBogota() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const client = createClient({ baseUrl: getBaseUrl(), edgeFunctionToken: getUserToken(req) });

  try {
    const { data: userData, error: userError } = await client.auth.getCurrentUser();
    if (userError || !userData?.user?.id) return json({ error: 'Debes iniciar sesión.' }, 401);

    const body = await req.json().catch(() => ({}));
    const type = body.type === 'video' ? 'video' : 'image';
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return json({ error: 'Falta el identificador del medio.' }, 400);

    const { data: profile, error: profileError } = await client.database
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .single();
    if (profileError || !profile) throw profileError ?? new Error('Perfil no encontrado.');

    const today = todayBogota();
    let downloadsUsed = Number(profile.daily_downloads_used || 0);
    if (profile.last_reset_date !== today) downloadsUsed = 0;

    const limit = PLAN_LIMITS[profile.subscription_tier || 'free']?.downloads ?? PLAN_LIMITS.free.downloads;
    if (downloadsUsed >= limit) return json({ error: 'Has alcanzado el límite diario de descargas.' }, 429);

    const table = type === 'video' ? 'videos' : 'images';
    const columns = type === 'video' ? 'id, video_url, video_key, status' : 'id, restored_url, restored_key, status';
    const { data: media, error: mediaError } = await client.database
      .from(table)
      .select(columns)
      .eq('id', id)
      .single();

    if (mediaError || !media) throw mediaError ?? new Error('Medio no encontrado.');
    const url = type === 'video' ? media.video_url : media.restored_url;
    const key = type === 'video' ? media.video_key : media.restored_key;
    const bucket = type === 'video' ? 'videos' : 'restored';
    if (!url || !key || media.status !== 'completed') {
      return json({ error: 'El medio aún no está listo para descargar.' }, 409);
    }

    await client.database
      .from('profiles')
      .update({
        daily_downloads_used: downloadsUsed + 1,
        last_reset_date: today,
      })
      .eq('id', userData.user.id);

    return json({
      success: true,
      url,
      key,
      bucket,
      filename: type === 'video' ? `utopia-video-${id}.mp4` : `utopia-image-${id}.jpg`,
      downloadsRemaining: Math.max(0, limit - downloadsUsed - 1),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo preparar la descarga.';
    return json({ error: message }, 500);
  }
}
