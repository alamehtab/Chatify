import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';

export default function Lightbox({ image, onClose }) {
  useEffect(() => {
    if (!image) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [image, onClose]);

  if (!image) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex animate-fade-in flex-col bg-black/90" role="dialog" aria-modal="true" aria-label="Image preview">
      <div className="flex items-center justify-between p-4 text-white">
        <p className="truncate text-sm">{image.name}</p>
        <div className="flex gap-2">
          <a href={image.src} download={image.name} aria-label="Download image" className="rounded-xl p-2 hover:bg-white/10"><Download className="h-5 w-5" /></a>
          <button type="button" onClick={onClose} aria-label="Close preview" className="rounded-xl p-2 hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-4" onClick={onClose}>
        <img src={image.src} alt={image.name} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
      </div>
    </div>,
    document.body
  );
}
