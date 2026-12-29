import { useState } from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {!imgFailed ? (
        <img
          src="https://www.legendaryone.in/logo.png"
          alt="Legendary One logo"
          onError={() => setImgFailed(true)}
          className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 border shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        />
      ) : (
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-white text-xs shrink-0"
          style={{ background: 'linear-gradient(135deg, #4338ca 0%, #10b981 100%)' }}
          aria-hidden="true"
        >
          LX
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="text-sm font-extrabold tracking-tight truncate" style={{ color: 'var(--text-primary)' }}>
            LEO ProcureX
          </div>
          <div className="text-[10px] font-medium truncate" style={{ color: 'var(--mint)' }}>
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}
