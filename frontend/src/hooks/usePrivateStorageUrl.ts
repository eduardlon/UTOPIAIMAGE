import { useEffect, useState } from 'react';
import { getInsforgeClient } from '../lib/insforge';

export type PrivateBucket = 'originals' | 'restored' | 'videos' | 'avatars';

export function bucketFromKey(key: string, fallback: PrivateBucket = 'originals'): PrivateBucket {
  if (key.includes('/restored/')) return 'restored';
  if (key.includes('/videos/')) return 'videos';
  if (key.includes('/avatars/')) return 'avatars';
  if (key.includes('/originals/')) return 'originals';
  return fallback;
}

export async function createPrivateObjectUrl(key: string, bucket = bucketFromKey(key)) {
  const insforge = getInsforgeClient();
  const { data, error } = await insforge.storage.from(bucket).download(key);

  if (error || !data) {
    throw new Error(error?.message || 'No se pudo cargar el archivo privado.');
  }

  return URL.createObjectURL(data);
}

export function usePrivateStorageUrl(key?: string | null, bucket?: PrivateBucket) {
  const [state, setState] = useState<{
    key: string | null;
    url: string | null;
    loading: boolean;
    error: string | null;
  }>({ key: null, url: null, loading: false, error: null });

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (!key) {
      return () => undefined;
    }

    queueMicrotask(() => {
      if (active) setState({ key, url: null, loading: true, error: null });
    });

    void createPrivateObjectUrl(key, bucket ?? bucketFromKey(key))
      .then((nextUrl) => {
        objectUrl = nextUrl;
        if (active) setState({ key, url: nextUrl, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            key,
            url: null,
            loading: false,
            error: err instanceof Error ? err.message : 'No se pudo cargar el archivo privado.',
          });
        }
      })
      .finally(() => {
        if (active) {
          setState((current) => (current.key === key ? { ...current, loading: false } : current));
        }
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bucket, key]);

  if (!key || state.key !== key) {
    return { url: null, loading: Boolean(key), error: null };
  }

  return { url: state.url, loading: state.loading, error: state.error };
}
