import { useCallback, useState } from 'react';
import { getInsforgeClient } from '../lib/insforge';
import { bucketFromKey, type PrivateBucket } from './usePrivateStorageUrl';

type DownloadType = 'image' | 'video';

export function useMediaDownload(onDownloaded?: () => Promise<void> | void) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const downloadMedia = useCallback(
    async (type: DownloadType, id: string) => {
      setDownloading(true);
      setDownloadError(null);

      try {
        const insforge = getInsforgeClient();
        const { data, error } = await insforge.functions.invoke('download-media', {
          body: { type, id },
        });

        if (error || data?.error) {
          throw new Error(error?.message || data.error || 'No se pudo preparar la descarga.');
        }

        const key = typeof data.key === 'string' ? data.key : '';
        if (!key) throw new Error('La descarga no devolvió una llave de storage.');

        const bucket =
          typeof data.bucket === 'string' ? (data.bucket as PrivateBucket) : bucketFromKey(key, type === 'video' ? 'videos' : 'restored');
        const { data: blob, error: downloadBlobError } = await insforge.storage.from(bucket).download(key);
        if (downloadBlobError || !blob) {
          throw new Error(downloadBlobError?.message || 'No se pudo descargar el archivo privado.');
        }

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = data.filename || `utopia-${type}-${id}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

        await onDownloaded?.();
        return { success: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo descargar el archivo.';
        setDownloadError(message);
        return { success: false, error: message };
      } finally {
        setDownloading(false);
      }
    },
    [onDownloaded],
  );

  return { downloadMedia, downloading, downloadError };
}
