import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface CoverArtProps {
  src: string;
  alt: string;
  className?: string;
  cropScale?: number;
  titleFallback?: string;
}

export function CoverArt({
  src,
  alt,
  className = '',
  cropScale = 1,
  titleFallback,
}: CoverArtProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1b1216] via-[#0e0e12] to-[#08080b] text-white/60 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Disc3 className="h-1/3 w-1/3 max-h-14 max-w-14 text-[#E11D48]/60" strokeWidth={1.2} />
        {titleFallback ? (
          <span className="mt-2 max-w-[82%] truncate text-[11px] font-medium tracking-wide text-white/55">
            {titleFallback}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
      style={cropScale > 1 ? { transform: `scale(${cropScale})` } : undefined}
    />
  );
}
