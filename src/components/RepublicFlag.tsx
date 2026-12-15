import React, { useState } from 'react';

interface RepublicFlagProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'auto' | 'flag' | 'emblem';
  className?: string;
  title?: string;
}

const FLAG_SIZE_CLASSES: Record<NonNullable<RepublicFlagProps['size']>, string> = {
  xs: 'w-4 h-[22px] rounded-[2px]',
  sm: 'w-[26px] h-9 rounded-[4px]',
  md: 'w-9 h-[50px] rounded-[6px]',
  lg: 'w-12 h-[66px] rounded-[8px]',
};

const EMBLEM_SIZE_CLASSES: Record<NonNullable<RepublicFlagProps['size']>, string> = {
  xs: 'w-[18px] h-[18px] rounded-full',
  sm: 'w-7 h-7 rounded-full',
  md: 'w-10 h-10 rounded-full',
  lg: 'w-12 h-12 rounded-full',
};

export const RepublicFlag: React.FC<RepublicFlagProps> = ({
  size = 'sm',
  variant = 'auto',
  className = '',
  title = 'Unified Galactic Republic Standard',
}) => {
  const [broken, setBroken] = useState(false);

  const useEmblem = variant === 'emblem' || (variant === 'auto' && size === 'xs');
  const assetSrc = useEmblem
    ? '/assets/aistudio/republic_emblem_303378d9.png'
    : '/assets/aistudio/republic_flag_c52c914b.png';
  const sizeClass = useEmblem ? EMBLEM_SIZE_CLASSES[size] : FLAG_SIZE_CLASSES[size];

  return (
    <div
      title={title}
      className={`relative shrink-0 overflow-hidden bg-[#061326] border border-cyan-400/45 shadow-[0_0_10px_rgba(34,211,238,0.16)] ${sizeClass} ${className}`}
    >
      {!broken ? (
        <img
          src={assetSrc}
          alt={useEmblem ? 'Galactic Republic Emblem' : 'Unified Galactic Republic Flag'}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className={`w-full h-full select-none pointer-events-none ${
            useEmblem ? 'object-contain' : 'object-cover object-center'
          }`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[#061326]">
          {!useEmblem && (
            <div className="w-1 h-full bg-slate-200/85 absolute left-0 top-0" />
          )}
          <div className="w-2.5 h-2.5 rounded-full border border-cyan-200/80" />
        </div>
      )}
    </div>
  );
};
