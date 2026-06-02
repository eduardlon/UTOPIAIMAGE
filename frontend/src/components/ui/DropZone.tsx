import { useCallback, useState } from 'react';
import { ImageIcon, Upload } from 'lucide-react';

type DropZoneProps = {
  onFileSelect: (file: File) => void;
  accept?: string;
  preview?: string | null;
  label?: string;
  hint?: string;
};

export function DropZone({
  onFileSelect,
  accept = 'image/*',
  preview,
  label = 'Arrastra tu imagen aquí',
  hint = 'PNG, JPG o WEBP, máximo 10 MB',
}: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File | undefined) => {
      if (file && file.type.startsWith('image/')) {
        onFileSelect(file);
      }
    },
    [onFileSelect],
  );

  return (
    <div
      className={`relative overflow-hidden rounded-xl border-2 border-dashed transition-all duration-200 ${
        isDragging
          ? 'border-cyan-300 bg-cyan-300/10'
          : 'border-white/10 bg-slate-950/50 hover:border-cyan-300/50'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFile(e.dataTransfer.files[0]);
      }}
    >
      {preview ? (
        <div className="relative aspect-video">
          <img src={preview} alt="Vista previa" className="h-full w-full object-cover" />
          <label className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/50 opacity-0 transition-opacity hover:opacity-100">
            <span className="rounded-lg border border-white/10 bg-zinc-950/80 px-4 py-2 text-sm font-medium text-white shadow-sm">
              Cambiar imagen
            </span>
            <input
              type="file"
              accept={accept}
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-4 p-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10">
            <Upload className="h-7 w-7 text-cyan-200" />
          </div>
          <div className="text-center">
            <p className="flex items-center justify-center gap-2 font-semibold text-white">
              <ImageIcon className="h-4 w-4 text-cyan-200" />
              {label}
            </p>
            <p className="mt-1 text-sm text-slate-400">{hint}</p>
          </div>
          <input
            type="file"
            accept={accept}
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>
      )}
    </div>
  );
}
