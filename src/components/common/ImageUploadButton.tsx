import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { isCloudinaryReady, uploadImage } from '../../services/cloudinary';

interface Props {
  /** Cloudinary tag for the photo, e.g. "menu" or "logo". */
  tag: string;
  label?: string;
  maxSide?: number;
  onUploaded: (url: string) => void;
}

/** "Upload photo" button: picks a photo, shrinks it, uploads it to Cloudinary, returns the link. */
export const ImageUploadButton: React.FC<Props> = ({ tag, label = 'Upload photo', maxSide, onUploaded }) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!isCloudinaryReady()) {
    return <p className="text-[11px] font-semibold text-rose-600">Photo upload is not set up (Cloudinary settings missing).</p>;
  }

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same photo can be chosen again
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onUploaded(await uploadImage(file, { tag, maxSide }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={pick} className="hidden" />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 disabled:opacity-60 text-amber-900 text-xs font-bold border border-amber-300 transition-colors"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
        {busy ? 'Uploading…' : label}
      </button>
      {error && <p className="text-[11px] font-semibold text-rose-600">{error}</p>}
    </div>
  );
};
