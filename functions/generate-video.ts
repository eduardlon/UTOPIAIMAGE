import { createClient } from 'npm:@insforge/sdk';

const APP_BASE_URL = 'https://cjtr7mgb.us-east.insforge.app';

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

function safeName(input: string) {
  return input.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

async function blobToDataUrl(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${blob.type || 'image/png'};base64,${btoa(binary)}`;
}

async function responseToBlob(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No se pudo descargar el video generado (${response.status}).`);
  return await response.blob();
}

function pickFalVideoUrl(result: Record<string, unknown>) {
  const video = result.video as { url?: string } | undefined;
  const videos = result.videos as Array<{ url?: string }> | undefined;
  return video?.url || videos?.[0]?.url || (result.url as string | undefined);
}

async function runFalVideo(input: Record<string, unknown>) {
  const falKey = Deno.env.get('FAL_KEY');
  if (!falKey) throw new Error('FAL_KEY no está configurada en los secretos de InsForge.');

  const modelId = Deno.env.get('FAL_LTX_VIDEO_MODEL') || 'fal-ai/ltx-2.3/image-to-video';
  const start = await fetch(`https://queue.fal.run/${modelId}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${falKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  if (!start.ok) throw new Error(`fal.ai rechazó el video (${start.status}): ${await start.text()}`);

  const queued = await start.json();
  const requestId = queued.request_id || queued.requestId;
  if (!requestId) return queued;

  for (let attempt = 0; attempt < 45; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const status = await fetch(`https://queue.fal.run/${modelId}/requests/${requestId}/status`, {
      headers: { Authorization: `Key ${falKey}` },
    });
    if (!status.ok) continue;

    const statusBody = await status.json();
    const state = String(statusBody.status || '').toUpperCase();
    if (state === 'COMPLETED') {
      const result = await fetch(`https://queue.fal.run/${modelId}/requests/${requestId}`, {
        headers: { Authorization: `Key ${falKey}` },
      });
      if (!result.ok) throw new Error(`fal.ai no devolvió el video (${result.status}).`);
      return { ...(await result.json()), request_id: requestId };
    }
    if (state === 'FAILED') throw new Error(statusBody.error || 'fal.ai no pudo generar el video.');
  }

  throw new Error('La generación de video tardó demasiado. Intenta con una duración menor.');
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const client = createClient({ baseUrl: getBaseUrl(), edgeFunctionToken: getUserToken(req) });

  try {
    const { data: userData, error: userError } = await client.auth.getCurrentUser();
    if (userError || !userData?.user?.id) return json({ error: 'Debes iniciar sesión.' }, 401);

    const { data: profile, error: profileError } = await client.database
      .from('profiles')
      .select('subscription_tier')
      .eq('id', userData.user.id)
      .single();

    if (profileError || profile?.subscription_tier !== 'premium') {
      return json({ error: 'La generación de video está disponible solo en el plan Premium.' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const sourceImageKey = typeof body.sourceImageKey === 'string' ? body.sourceImageKey : '';
    const imageId = typeof body.imageId === 'string' ? body.imageId : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : 'Movimiento sutil, natural y cinematográfico.';
    const duration = Math.min(Math.max(Number(body.duration) || 5, 3), 20);
    const fps = Math.min(Math.max(Number(body.fps) || 25, 12), 30);
    const resolution = typeof body.resolution === 'string' ? body.resolution : '1080p';

    let key = sourceImageKey;
    let sourceUrl = typeof body.sourceImageUrl === 'string' ? body.sourceImageUrl : '';
    if (!key && imageId) {
      const { data: image, error: imageError } = await client.database
        .from('images')
        .select('restored_key, original_key, restored_url, original_url')
        .eq('id', imageId)
        .single();
      if (imageError || !image) throw imageError ?? new Error('Imagen no encontrada.');
      key = image.restored_key || image.original_key || '';
      sourceUrl = image.restored_url || image.original_url || '';
    }

    if (!key) return json({ error: 'Falta sourceImageKey o imageId.' }, 400);

    const bucket = key.includes('/restored/') ? 'restored' : 'originals';
    const { data: imageBlob, error: downloadError } = await client.storage.from(bucket).download(key);
    if (downloadError || !imageBlob) throw downloadError ?? new Error('No se pudo leer la imagen fuente.');

    const imageUrl = await blobToDataUrl(imageBlob);
    const falResult = await runFalVideo({
      image_url: imageUrl,
      prompt,
      duration,
      fps,
      resolution,
    });

    const videoUrl = pickFalVideoUrl(falResult);
    if (!videoUrl) throw new Error('fal.ai no devolvió un video.');

    const videoBlob = await responseToBlob(videoUrl);
    const videoKey = `users/${userData.user.id}/videos/${Date.now()}_${safeName(key.split('/').pop() || 'video')}.mp4`;
    const { data: stored, error: uploadError } = await client.storage.from('videos').upload(videoKey, videoBlob);
    if (uploadError || !stored?.url) throw uploadError ?? new Error('No se pudo guardar el video.');

    const { data: saved, error: dbError } = await client.database
      .from('videos')
      .insert([
        {
          user_id: userData.user.id,
          source_image_url: sourceUrl,
          source_image_key: key,
          video_url: stored.url,
          video_key: stored.key,
          prompt,
          duration,
          fps,
          resolution,
          status: 'completed',
          model_used: Deno.env.get('FAL_LTX_VIDEO_MODEL') || 'fal-ai/ltx-2.3/image-to-video',
          provider: 'fal',
          provider_request_id: String(falResult.request_id || ''),
        },
      ])
      .select()
      .single();

    if (dbError) throw dbError;

    return json({ success: true, video: saved, videoUrl: stored.url, videoKey: stored.key });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo generar el video.';
    return json({ error: message }, 500);
  }
}
