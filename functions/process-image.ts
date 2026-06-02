import { createClient } from 'npm:@insforge/sdk';

const APP_BASE_URL = 'https://cjtr7mgb.us-east.insforge.app';
const RESTORE_PROMPT = `Restaura la imagen con una mejora visible y profesional. Conserva identidad, estructura facial, expresión, pose, ropa, accesorios, fondo, encuadre y composición. No cambies ni inventes rasgos. Aumenta notablemente nitidez, definición facial, detalle de ojos, cabello, textura natural de piel, bordes, contraste local, rango dinámico e iluminación cinematográfica. Reduce ruido, compresión, desenfoque y artefactos. El resultado debe verse como una restauración fotográfica premium, más clara y detallada que la fuente, sin perder fidelidad.`;
const CREATIVE_PROMPT = `Mejora la imagen respetando la identidad principal, la pose y la composición base. Aplica las instrucciones creativas del usuario solo donde no contradigan seguridad, coherencia visual ni realismo fotográfico.`;

const PLAN_LIMITS: Record<string, { generations: number }> = {
  free: { generations: 3 },
  basic: { generations: 30 },
  pro: { generations: 999999 },
  premium: { generations: 999999 },
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Profile = {
  id: string;
  display_name: string | null;
  subscription_tier: 'free' | 'basic' | 'pro' | 'premium';
  daily_generations_used: number;
  daily_downloads_used: number;
  last_reset_date: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function todayBogota() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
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

function mimeFromKey(key: string) {
  const normalized = key.toLowerCase();
  if (normalized.endsWith('.jpg') || normalized.endsWith('.jpeg')) return 'image/jpeg';
  if (normalized.endsWith('.png')) return 'image/png';
  if (normalized.endsWith('.webp')) return 'image/webp';
  if (normalized.endsWith('.gif')) return 'image/gif';
  return 'image/png';
}

async function blobToDataUrl(blob: Blob, key: string) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const mime = blob.type && blob.type !== 'binary/octet-stream' ? blob.type : mimeFromKey(key);
  return `data:${mime};base64,${btoa(binary)}`;
}

async function responseToBlob(url: string) {
  if (url.startsWith('data:')) {
    const [header, data] = url.split(',', 2);
    const mime = header.match(/data:(.*?);base64/)?.[1] || 'image/png';
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se pudo descargar el resultado generado (${response.status}).`);
  }
  return await response.blob();
}

async function ensureProfile(client: ReturnType<typeof createClient>, user: { id: string; email?: string | null; profile?: Record<string, unknown> | null }) {
  const today = todayBogota();
  const { data, error } = await client.database.from('profiles').select('*').eq('id', user.id).single();

  if (error || !data) {
    const displayName =
      typeof user.profile?.name === 'string'
        ? user.profile.name
        : user.email?.split('@')[0] || 'Usuario';
    const { data: created, error: insertError } = await client.database
      .from('profiles')
      .insert([
        {
          id: user.id,
          display_name: displayName,
          subscription_tier: 'free',
          daily_generations_used: 0,
          daily_downloads_used: 0,
          last_reset_date: today,
        },
      ])
      .select()
      .single();

    if (insertError || !created) throw insertError ?? new Error('No se pudo crear el perfil.');
    return created as Profile;
  }

  const profile = data as Profile;
  if (profile.last_reset_date !== today) {
    const { data: reset, error: resetError } = await client.database
      .from('profiles')
      .update({
        daily_generations_used: 0,
        daily_downloads_used: 0,
        last_reset_date: today,
      })
      .eq('id', user.id)
      .select()
      .single();

    if (!resetError && reset) return reset as Profile;
  }

  return profile;
}

async function runFal(modelId: string, input: Record<string, unknown>) {
  const falKey = Deno.env.get('FAL_KEY');
  if (!falKey) {
    throw new Error('FAL_KEY no está configurada en los secretos de InsForge.');
  }

  const start = await fetch(`https://queue.fal.run/${modelId}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${falKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  if (!start.ok) {
    throw new Error(`fal.ai rechazó la solicitud (${start.status}): ${await start.text()}`);
  }

  const queued = await start.json();
  const requestId = queued.request_id || queued.requestId;
  if (!requestId) return queued;

  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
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
      if (!result.ok) throw new Error(`fal.ai no devolvió el resultado (${result.status}).`);
      return { ...(await result.json()), request_id: requestId };
    }
    if (state === 'FAILED') {
      throw new Error(statusBody.error || 'fal.ai no pudo procesar la imagen.');
    }
  }

  throw new Error('La restauración tardó demasiado. Intenta con una imagen más liviana.');
}

async function runOpenRouter(modelId: string, dataUrl: string, prompt: string) {
  const apiKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY no está configurada en los secretos de InsForge.');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://utopia.insforge.app',
      'X-Title': 'Utopia',
    },
    body: JSON.stringify({
      model: modelId || 'google/gemini-2.5-flash-image',
      modalities: ['image', 'text'],
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter rechazó la solicitud (${response.status}): ${await response.text()}`);
  }

  const result = await response.json();
  const imageUrl =
    result.choices?.[0]?.message?.images?.[0]?.image_url?.url ||
    result.choices?.[0]?.message?.images?.[0]?.url;

  if (!imageUrl) throw new Error('OpenRouter no devolvió una imagen.');
  return { imageUrl, requestId: result.id };
}

function pickFalImageUrl(result: Record<string, unknown>) {
  const image = result.image as { url?: string } | undefined;
  const images = result.images as Array<{ url?: string }> | undefined;
  return image?.url || images?.[0]?.url || (result.url as string | undefined);
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const token = getUserToken(req);
  const client = createClient({ baseUrl: getBaseUrl(), edgeFunctionToken: token });

  try {
    const { data: userData, error: userError } = await client.auth.getCurrentUser();
    if (userError || !userData?.user?.id) return json({ error: 'Debes iniciar sesión.' }, 401);

    const body = await req.json().catch(() => ({}));
    const imageKey = typeof body.imageKey === 'string' ? body.imageKey : '';
    const originalUrl = typeof body.originalUrl === 'string' ? body.originalUrl : '';
    const additionalPrompt = typeof body.additionalPrompt === 'string' ? body.additionalPrompt.trim() : '';
    const mode = body.mode === 'creative' ? 'creative' : 'restore';
    const modelId = typeof body.modelId === 'string' ? body.modelId : 'google/gemini-3-pro-image-preview';
    const imageId = typeof body.imageId === 'string' ? body.imageId : '';

    if (!imageKey) return json({ error: 'Falta imageKey.' }, 400);

    const profile = await ensureProfile(client, userData.user);
    const limit = PLAN_LIMITS[profile.subscription_tier]?.generations ?? PLAN_LIMITS.free.generations;
    if (profile.daily_generations_used >= limit) {
      return json({ error: 'Has alcanzado el límite diario de generaciones.' }, 429);
    }

    const { data: originalBlob, error: downloadError } = await client.storage.from('originals').download(imageKey);
    if (downloadError || !originalBlob) {
      throw downloadError ?? new Error('No se pudo leer la imagen original.');
    }

    const dataUrl = await blobToDataUrl(originalBlob, imageKey);
    const prompt = `${mode === 'creative' ? CREATIVE_PROMPT : RESTORE_PROMPT}\n\nInstrucciones del usuario: ${additionalPrompt || 'Ninguna.'}`;

    let outputUrl = '';
    let provider = 'fal';
    let providerRequestId = '';

    if (modelId.startsWith('fal-ai/')) {
      const falModel = Deno.env.get('FAL_PHOTO_RESTORE_MODEL') || modelId;
      provider = 'fal';
      const result = await runFal(falModel, {
        image_url: dataUrl,
        prompt,
      });
      outputUrl = pickFalImageUrl(result);
      providerRequestId = String(result.request_id || '');
    } else {
      provider = 'openrouter';
      const result = await runOpenRouter(modelId, dataUrl, prompt);
      outputUrl = result.imageUrl;
      providerRequestId = result.requestId || '';
    }

    if (!outputUrl) throw new Error('El proveedor no devolvió una imagen restaurada.');

    const resultBlob = await responseToBlob(outputUrl);
    const extension = resultBlob.type.includes('png') ? 'png' : 'jpg';
    const restoredKey = `users/${userData.user.id}/restored/${Date.now()}_${safeName(imageKey.split('/').pop() || 'image')}.${extension}`;
    const { data: stored, error: uploadError } = await client.storage.from('restored').upload(restoredKey, resultBlob);
    if (uploadError || !stored?.url) {
      throw uploadError ?? new Error('No se pudo guardar la imagen restaurada.');
    }

    const payload = {
      user_id: userData.user.id,
      original_url: originalUrl,
      original_key: imageKey,
      restored_url: stored.url,
      restored_key: stored.key,
      prompt,
      additional_prompt: additionalPrompt,
      model_used: modelId,
      provider,
      provider_request_id: providerRequestId,
      mode,
      status: 'completed',
      error_message: null,
    };

    let saved;
    if (imageId) {
      const { data, error } = await client.database
        .from('images')
        .update(payload)
        .eq('id', imageId)
        .select()
        .single();
      if (error) throw error;
      saved = data;
    } else {
      const { data, error } = await client.database.from('images').insert([payload]).select().single();
      if (error) throw error;
      saved = data;
    }

    await client.database
      .from('profiles')
      .update({ daily_generations_used: profile.daily_generations_used + 1 })
      .eq('id', userData.user.id);

    return json({
      success: true,
      image: saved,
      restoredUrl: stored.url,
      restoredKey: stored.key,
      provider,
      modelId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo procesar la imagen.';
    console.error('process-image failed', message, error);
    return json({ success: false, error: message }, 200);
  }
}
