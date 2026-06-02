import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, Sparkles, Upload, ImageIcon, Wand2, Zap, Crown } from 'lucide-react';
import { Spinner } from '../components/ui/Spinner';
import { ImageComparison } from '../components/ui/image-comparison';
import { useImageGeneration, type RestoreMode } from '../hooks/useImageGeneration';
import { useMediaDownload } from '../hooks/useMediaDownload';
import { useSubscription } from '../hooks/useSubscription';
import { AVAILABLE_MODELS } from '../lib/constants';

const IMAGE_MODELS = AVAILABLE_MODELS.filter((m) => m.type === 'image');

export function RestorePage() {
  const { canGenerate, activePlan, refreshProfile, profile } = useSubscription();
  const { restoreImage, loading, error } = useImageGeneration();
  const { downloadMedia, downloading, downloadError } = useMediaDownload(refreshProfile);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [restoredUrl, setRestoredUrl] = useState<string | null>(null);
  const [restoredImageId, setRestoredImageId] = useState<string | null>(null);
  const [additionalPrompt, setAdditionalPrompt] = useState('');
  const [mode, setMode] = useState<RestoreMode>('restore');
  const [modelId, setModelId] = useState<string>(
    IMAGE_MODELS.find((m) => m.isDefault)?.id ?? IMAGE_MODELS[0]?.id ?? '',
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    return () => {
      if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  useEffect(() => {
    return () => {
      if (restoredUrl?.startsWith('blob:')) URL.revokeObjectURL(restoredUrl);
    };
  }, [restoredUrl]);

  const handleFileSelect = (selected: File) => {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setRestoredUrl(null);
    setRestoredImageId(null);
    setStatusMsg(null);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && dropped.type.startsWith('image/')) {
      handleFileSelect(dropped);
    }
  };

  const handleRestore = async () => {
    if (!file) return;
    if (!canGenerate()) {
      setStatusMsg('Has alcanzado el límite diario de generaciones.');
      return;
    }

    const result = await restoreImage(file, additionalPrompt, modelId, mode);
    if (result.success && result.restoredUrl) {
      setRestoredUrl(result.restoredUrl);
      setRestoredImageId(result.imageId ?? null);
      await refreshProfile();
      setStatusMsg('¡Imagen procesada correctamente!');
    }
  };

  const handleDownload = async () => {
    if (!restoredImageId) return;
    await downloadMedia('image', restoredImageId);
  };

  const selectedModel = IMAGE_MODELS.find((m) => m.id === modelId);

  /* ── usage counters ── */
  const maxGen = activePlan.limits.generations;
  const usedGen = profile?.daily_generations_used ?? 0;

  return (
    <div className="restore-page">
      {/* ─── LEFT PANEL: Controls ─── */}
      <div className="restore-controls">
        {/* Header */}
        <div className="restore-header">
          <h1 className="restore-title">
            <Wand2 className="restore-title-icon" />
            Restaurar imagen
          </h1>
          <div className="restore-usage-pill">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{usedGen} / {maxGen >= 999999 ? '∞' : maxGen}</span>
          </div>
        </div>

        {/* Model Toggle */}
        <div className="restore-model-toggle">
          {IMAGE_MODELS.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => setModelId(model.id)}
              className={`restore-model-btn ${modelId === model.id ? 'restore-model-btn--active' : ''}`}
            >
              {model.isDefault ? <Crown className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
              <span className="restore-model-btn-name">{model.name}</span>
            </button>
          ))}
        </div>

        {/* Mode Toggle */}
        <div className="restore-mode-toggle">
          <button
            type="button"
            onClick={() => setMode('restore')}
            className={`restore-mode-btn ${mode === 'restore' ? 'restore-mode-btn--active' : ''}`}
          >
            Restauración fiel
          </button>
          <button
            type="button"
            onClick={() => setMode('creative')}
            className={`restore-mode-btn ${mode === 'creative' ? 'restore-mode-btn--active' : ''}`}
          >
            Edición creativa
          </button>
        </div>

        {/* Image Upload Area */}
        <div
          className={`restore-upload ${preview ? 'restore-upload--has-image' : ''} ${isDragging ? 'restore-upload--dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleFileDrop}
        >
          {preview ? (
            <div className="restore-upload-preview">
              <img src={preview} alt="Vista previa" className="restore-upload-img" />
              <label className="restore-upload-change">
                <span>Cambiar</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileSelect(f);
                  }}
                />
              </label>
            </div>
          ) : (
            <label className="restore-upload-empty">
              <div className="restore-upload-icon-wrap">
                <Upload className="w-6 h-6" />
              </div>
              <div className="restore-upload-text">
                <span className="restore-upload-label">
                  <ImageIcon className="w-4 h-4" />
                  Arrastra o selecciona tu imagen
                </span>
                <span className="restore-upload-hint">PNG, JPG o WEBP · máx 10 MB</span>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelect(f);
                }}
              />
            </label>
          )}
        </div>

        {/* Additional Instructions */}
        <textarea
          value={additionalPrompt}
          onChange={(e) => setAdditionalPrompt(e.target.value)}
          placeholder={
            mode === 'restore'
              ? 'Instrucciones adicionales (opcional): ej. conservar tono antiguo, mejorar nitidez...'
              : 'Instrucciones adicionales (opcional): ej. cambiar fondo a playa al atardecer...'
          }
          rows={2}
          className="restore-additional-input"
        />

        {/* Process Button */}
        <button
          type="button"
          disabled={!file || loading}
          onClick={() => void handleRestore()}
          className="restore-submit-btn"
        >
          {loading ? (
            <>
              <Spinner size="sm" />
              Procesando...
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              Procesar imagen
            </>
          )}
        </button>

        {/* Status / Error Messages */}
        {(error || downloadError || statusMsg) && (
          <div className={`restore-status ${error || downloadError ? 'status-error' : 'status-success'}`}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error || downloadError || statusMsg}</span>
          </div>
        )}

        {/* Quick links */}
        <div className="restore-links">
          <Link to="/gallery" className="restore-link">Galería</Link>
          <span className="restore-link-sep">·</span>
          <Link to="/pricing" className="restore-link">Planes</Link>
        </div>
      </div>

      {/* ─── RIGHT PANEL: Result ─── */}
      <div className="restore-result">
        {loading ? (
          <div className="restore-result-loading">
            <div className="restore-result-spinner-wrap">
              <Spinner size="lg" />
              <p className="restore-result-loading-text">
                Procesando con <strong>{selectedModel?.name ?? 'modelo'}</strong>
              </p>
              <p className="restore-result-loading-sub">Esto puede tomar unos segundos...</p>
            </div>
          </div>
        ) : preview && restoredUrl ? (
          <div className="restore-result-comparison">
            <div className="restore-result-header">
              <h2 className="restore-result-title">Antes y después</h2>
              <button
                type="button"
                disabled={downloading || !restoredImageId}
                onClick={() => void handleDownload()}
                className="btn-secondary restore-download-btn"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Preparando...' : 'Descargar'}
              </button>
            </div>
            <ImageComparison original={preview} restored={restoredUrl} className="restore-comparison-viewer" />
          </div>
        ) : (
          <div className="restore-result-empty">
            <div className="restore-result-empty-inner">
              <div className="restore-result-empty-icon">
                <Sparkles className="w-8 h-8" />
              </div>
              <h2 className="restore-result-empty-title">Tu resultado aparecerá aquí</h2>
              <p className="restore-result-empty-sub">
                Sube una imagen y presiona <strong>Procesar imagen</strong> para ver la magia
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
