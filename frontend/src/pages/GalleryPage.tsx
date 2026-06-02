import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Download, Filter, ImageIcon, Trash2, X } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { Spinner } from '../components/ui/Spinner';
import { useMediaDownload } from '../hooks/useMediaDownload';
import { useSubscription } from '../hooks/useSubscription';
import { usePrivateStorageUrl } from '../hooks/usePrivateStorageUrl';
import { useAuth } from '../lib/auth-context';
import { getInsforgeClient } from '../lib/insforge';

type GalleryImage = {
  id: string;
  original_url: string;
  original_key: string | null;
  restored_url: string | null;
  restored_key: string | null;
  model_used: string;
  status: string;
  created_at: string;
  additional_prompt: string | null;
  mode: 'restore' | 'creative' | null;
};

function PrivateGalleryImage({
  image,
  className,
  alt,
}: {
  image: GalleryImage;
  className: string;
  alt: string;
}) {
  const storageKey = image.restored_key || image.original_key;
  const { url, loading } = usePrivateStorageUrl(storageKey, image.restored_key ? 'restored' : 'originals');

  if (loading || !url) {
    return (
      <div className="flex w-full aspect-[4/3] items-center justify-center bg-slate-950/40 rounded-xl text-slate-600 animate-pulse min-h-[220px] border border-white/5">
        <ImageIcon className="h-8 w-8 text-slate-700" />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      className={className}
      loading="lazy"
    />
  );
}

export function GalleryPage() {
  const { viewer } = useAuth();
  const { refreshProfile } = useSubscription();
  const { downloadMedia, downloading, downloadError } = useMediaDownload(refreshProfile);
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'completed' | 'failed'>('all');
  const [selected, setSelected] = useState<GalleryImage | null>(null);

  const fetchImages = useCallback(async () => {
    if (!viewer.id) return;
    setLoading(true);
    try {
      const insforge = getInsforgeClient();
      const { data, error } = await insforge.database
        .from('images')
        .select('id, original_url, original_key, restored_url, restored_key, model_used, status, created_at, additional_prompt, mode')
        .eq('user_id', viewer.id);

      if (!error && data) {
        const sortedImages = [...(data as GalleryImage[])].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
        setImages(sortedImages);
      }
    } finally {
      setLoading(false);
    }
  }, [viewer.id]);

  useEffect(() => {
    void fetchImages();
  }, [fetchImages]);

  const filtered = images.filter((image) => filter === 'all' || image.status === filter);

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar esta imagen de tu galería?')) return;
    const insforge = getInsforgeClient();
    const { error } = await insforge.database.from('images').delete().eq('id', id);
    if (!error) {
      setImages((prev) => prev.filter((item) => item.id !== id));
      if (selected?.id === id) setSelected(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-white">
            Mi <span className="text-gradient">galería</span>
          </h1>
          <p className="text-slate-400 mt-2">Tus imágenes restauradas y editadas.</p>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          {(['all', 'completed', 'failed'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === item ? 'bg-cyan-300 text-slate-950' : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {item === 'all' ? 'Todas' : item === 'completed' ? 'Completadas' : 'Fallidas'}
            </button>
          ))}
        </div>
      </div>

      {downloadError && <div className="status-error border rounded-lg p-3 text-sm">{downloadError}</div>}

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" label="Cargando galería..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-panel rounded-xl border border-white/10 p-12 flex flex-col items-center gap-4 text-center">
          <ImageIcon className="w-12 h-12 text-slate-600" />
          <p className="text-slate-400">Aún no tienes imágenes procesadas.</p>
          <Link to="/dashboard" className="btn-primary">
            Procesar primera imagen
          </Link>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
          {filtered.map((image) => (
            <button
              key={image.id}
              type="button"
              className="break-inside-avoid glass-panel rounded-xl border border-white/10 overflow-hidden group cursor-pointer hover:border-cyan-300/50 transition-colors text-left w-full"
              onClick={() => setSelected(image)}
            >
              <div className="relative">
                <PrivateGalleryImage
                  image={image}
                  alt="Imagen procesada"
                  className="w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-slate-950/75 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-white text-xs font-medium flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(image.created_at).toLocaleDateString('es-CO')}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} wide title="Vista previa">
        {selected && (
          <div className="flex flex-col gap-4">
            <PrivateGalleryImage
              image={selected}
              alt="Vista ampliada"
              className="w-full rounded-xl max-h-[60vh] object-contain bg-slate-950"
            />
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-slate-500">Modelo</span>
                <p className="text-white">{selected.model_used}</p>
              </div>
              <div>
                <span className="text-slate-500">Modo</span>
                <p className="text-white">{selected.mode === 'creative' ? 'Creativo' : 'Fiel'}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {(selected.restored_key || selected.restored_url) && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void downloadMedia('image', selected.id)}
                  className="btn-secondary disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  {downloading ? 'Preparando...' : 'Descargar'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDelete(selected.id)}
                className="btn-secondary text-rose-300"
              >
                <Trash2 className="w-4 h-4" />
                Eliminar
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn-secondary ml-auto"
              >
                <X className="w-4 h-4" />
                Cerrar
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
