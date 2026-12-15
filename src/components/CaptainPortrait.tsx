import React, { useEffect, useMemo, useState } from 'react';
import { resolveCaptainPortraitSrc } from '../data/portraitAssets';

interface CaptainPortraitProps {
  src?: string;
  captainName: string;
  className?: string;
}

export const CaptainPortrait: React.FC<CaptainPortraitProps> = ({
  src,
  captainName,
  className = 'w-full h-full',
}) => {
  const primarySrc = useMemo(() => resolveCaptainPortraitSrc(src), [src]);

  const candidates = useMemo(() => {
    const list = [primarySrc];
    const match = primarySrc.match(/^(\/images\/portraits\/.+)\.(png|jpg|jpeg|webp)$/i);
    if (match) {
      const base = match[1];
      for (const ext of ['png', 'jpg', 'webp', 'jpeg']) {
        const alt = `${base}.${ext}`;
        if (!list.includes(alt)) list.push(alt);
      }
    }
    return list;
  }, [primarySrc]);

  const [candidateIndex, setCandidateIndex] = useState(0);

  useEffect(() => {
    setCandidateIndex(0);
  }, [primarySrc]);

  const activeSrc = candidates[candidateIndex];
  const showFallback = !activeSrc;

  return (
    <div
      className={`relative overflow-hidden bg-[#070E18] flex items-center justify-center ${className}`}
    >
      {!showFallback ? (
        <img
          src={activeSrc}
          alt={captainName}
          referrerPolicy="no-referrer"
          onError={() => setCandidateIndex((idx) => idx + 1)}
          className="w-full h-full object-cover object-top select-none"
        />
      ) : (
        <svg
          viewBox="0 0 80 80"
          className="w-full h-full text-zinc-500"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="captainBustBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#161C26" />
              <stop offset="100%" stopColor="#0B0E14" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" fill="url(#captainBustBg)" />
          <circle cx="40" cy="29" r="13" fill="#273244" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="1.2" />
          <path
            d="M16 74c2-15 12-23 24-23s22 8 24 23"
            fill="#1E2736"
            stroke="#38BDF8"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
          <path
            d="M32 52l8 8 8-8"
            fill="none"
            stroke="#FBBF24"
            strokeOpacity="0.7"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
};
