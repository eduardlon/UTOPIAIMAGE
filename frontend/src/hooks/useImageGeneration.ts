import { useCallback, useState } from 'react';
import { getInsforgeClient } from '../lib/insforge';
import { useAuth } from '../lib/auth-context';
import { SYSTEM_RESTORATION_PROMPT } from '../lib/constants';
import { createPrivateObjectUrl } from './usePrivateStorageUrl';

export type RestoreMode = 'restore' | 'creative';

type GenerationResult = {
  success: boolean;
  restoredUrl?: string;
  restoredKey?: string;
  imageId?: string;
  error?: string;
};

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

export function useImageGeneration(onSuccess?: () => void) {
  const { viewer } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restoreImage = useCallback(
    async (
      file: File,
      additionalPrompt: string,
      modelId: string,
      mode: RestoreMode,
    ): Promise<GenerationResult> => {
      if (!viewer.isAuthenticated || !viewer.id) {
        return { success: false, error: 'Inicia sesión para procesar imágenes.' };
      }

      setLoading(true);
      setError(null);

      try {
        const insforge = getInsforgeClient();
        const originalPath = `users/${viewer.id}/originals/${Date.now()}_${safeFileName(file.name)}`;
        const { data: uploadData, error: uploadError } = await insforge.storage
          .from('originals')
          .upload(originalPath, file);

        if (uploadError || !uploadData?.url || !uploadData.key) {
          throw new Error(uploadError?.message || 'No se pudo subir la imagen.');
        }

        const { data: imageRecord, error: recordError } = await insforge.database
          .from('images')
          .insert([
            {
              user_id: viewer.id,
              original_url: uploadData.url,
              original_key: uploadData.key,
              prompt: SYSTEM_RESTORATION_PROMPT,
              additional_prompt: additionalPrompt,
              model_used: modelId,
              mode,
              status: 'processing',
            },
          ])
          .select()
          .single();

        if (recordError || !imageRecord?.id) {
          throw new Error(recordError?.message || 'No se pudo crear el registro de la imagen.');
        }

        const { data, error: functionError } = await insforge.functions.invoke('process-image', {
          body: {
            imageId: imageRecord.id,
            imageKey: uploadData.key,
            originalUrl: uploadData.url,
            additionalPrompt,
            modelId,
            mode,
          },
        });

        if (functionError || data?.error) {
          throw new Error(functionError?.message || data?.error || 'No se pudo procesar la imagen.');
        }

        if (onSuccess) onSuccess();

        const restoredKey = typeof data.restoredKey === 'string' ? data.restoredKey : undefined;
        const restoredUrl = restoredKey
          ? await createPrivateObjectUrl(restoredKey, 'restored')
          : typeof data.restoredUrl === 'string'
            ? data.restoredUrl
            : undefined;

        return {
          success: true,
          imageId: data.image?.id ?? imageRecord.id,
          restoredUrl,
          restoredKey,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo procesar la imagen.';
        setError(message);
        return { success: false, error: message };
      } finally {
        setLoading(false);
      }
    },
    [onSuccess, viewer.id, viewer.isAuthenticated],
  );

  return { restoreImage, loading, error };
}
