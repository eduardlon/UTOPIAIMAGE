import React, { useState, useRef, useEffect } from 'react';

type ImageComparisonProps = {
  original: string;
  restored: string;
  className?: string;
};

export function ImageComparison({ original, restored, className = '' }: ImageComparisonProps) {
  const [sliderPosition, setSliderPosition] = useState(50); // percentage (0-100)
  const [isDragging, setIsDragging] = useState(false);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    if (e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  };

  const handleMouseDown = () => setIsDragging(true);
  const handleTouchStart = () => setIsDragging(true);

  useEffect(() => {
    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchend', handleMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.getBoundingClientRect().width);
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={`comparison-slider-container relative w-full aspect-video select-none shadow-lg overflow-hidden group cursor-ew-resize ${className}`}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
    >
      {/* Restored image (background) */}
      <img
        src={restored}
        alt="Restaurada"
        className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
      />

      {/* Label for Restored */}
      <div className="glass-panel pointer-events-none absolute bottom-4 right-4 z-20 rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white shadow-md">
        Mejorada
      </div>

      {/* Original image (foreground, clipped) */}
      <div
        className="absolute inset-y-0 left-0 overflow-hidden select-none pointer-events-none z-10"
        style={{ width: `${sliderPosition}%` }}
      >
        <img
          src={original}
          alt="Original"
          className="absolute inset-0 w-full h-full object-cover max-w-none select-none pointer-events-none"
          style={{ width: containerWidth ?? '100%' }}
        />
        {/* Label for Original */}
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg bg-slate-900/85 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-300 shadow-md">
          Original
        </div>
      </div>

      {/* Dragging slider bar */}
      <div
        className="comparison-slider-handle absolute inset-y-0 w-0.5 bg-white z-20 shadow-glow pointer-events-none"
        style={{ left: `${sliderPosition}%` }}
      >
        {/* Handle circle */}
        <div className="comparison-slider-button absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-110">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-slate-600 dark:text-slate-300"
          >
            <path d="m18 8 4 4-4 4" />
            <path d="m6 8-4 4 4 4" />
          </svg>
        </div>
      </div>
    </div>
  );
}
