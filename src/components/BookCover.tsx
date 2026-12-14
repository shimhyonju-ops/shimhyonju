import { useState } from 'react';

interface BookCoverProps {
  title: string;
  authorName: string;
  genreName: string;
  coverUrl?: string;
  palette?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const PALETTES: Record<
  string,
  { bg: string; border: string; accent: string; text: string; muted: string }
> = {
  espresso: { bg: '#2C211B', border: '#C69C4D', accent: '#C69C4D', text: '#F7F1E5', muted: '#CBBBA6' },
  parchment: { bg: '#ECE4D5', border: '#8C6239', accent: '#785A3C', text: '#231B15', muted: '#69584A' },
  sage: { bg: '#4E5848', border: '#D7BE82', accent: '#E3CFA0', text: '#F7F4EC', muted: '#CCD2C6' },
  umber: { bg: '#3A312C', border: '#B98756', accent: '#C99764', text: '#F5EFE6', muted: '#C3B6AA' },
  walnut: { bg: '#4A3326', border: '#D2A860', accent: '#D8B16D', text: '#FAF3E7', muted: '#D4C2B1' },
  amber: { bg: '#744C28', border: '#E4C07A', accent: '#E8C684', text: '#FCF7EE', muted: '#DFCCB6' },
  linen: { bg: '#E4DDD0', border: '#6B4423', accent: '#6B4423', text: '#241B15', muted: '#6A5B4E' },
  slate: { bg: '#313B42', border: '#C6A365', accent: '#D2B278', text: '#F5F4F0', muted: '#B8C2C7' },
  indigo: { bg: '#27303F', border: '#C9A45C', accent: '#D9B672', text: '#F4F2EC', muted: '#B4BDCC' },
  terracotta: { bg: '#7A4636', border: '#E3C388', accent: '#E7CA94', text: '#FCF6EE', muted: '#DFC4BA' },
  charcoal: { bg: '#211F1E', border: '#B38E52', accent: '#C49E62', text: '#F2ECE1', muted: '#ABA39B' },
  ochre: { bg: '#8B6834', border: '#F0D79E', accent: '#F2DCAA', text: '#FCF8F0', muted: '#E6D6BC' },
};

function CoverMotif({ paletteKey, accent }: { paletteKey: string; accent: string }) {
  switch (paletteKey) {
    case 'parchment':
    case 'indigo':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 opacity-85" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="44" stroke={accent} strokeWidth="1" />
          <circle cx="60" cy="60" r="30" stroke={accent} strokeWidth="0.75" strokeDasharray="3 3" />
          <ellipse cx="60" cy="60" rx="44" ry="18" stroke={accent} strokeWidth="0.8" transform="rotate(-24 60 60)" />
          <circle cx="60" cy="60" r="5" fill={accent} />
        </svg>
      );
    case 'sage':
    case 'linen':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 opacity-85" fill="none" aria-hidden="true">
          <path d="M60 96V24" stroke={accent} strokeWidth="1" />
          <path d="M60 76C42 74 34 60 36 46C50 48 58 60 60 76Z" stroke={accent} strokeWidth="1" />
          <path d="M60 62C78 60 86 46 84 32C70 34 62 46 60 62Z" stroke={accent} strokeWidth="1" />
          <circle cx="60" cy="24" r="3" fill={accent} />
        </svg>
      );
    case 'umber':
    case 'charcoal':
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 opacity-85" fill="none" aria-hidden="true">
          <polygon points="60,14 102,60 60,106 18,60" stroke={accent} strokeWidth="1" />
          <rect x="38" y="38" width="44" height="44" stroke={accent} strokeWidth="0.8" />
          <circle cx="60" cy="60" r="8" stroke={accent} strokeWidth="1" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-20 h-20 opacity-85" fill="none" aria-hidden="true">
          <path d="M32 96V52C32 36.5 44.5 24 60 24C75.5 24 88 36.5 88 52V96H32Z" stroke={accent} strokeWidth="1.1" />
          <path d="M40 96V54C40 42.9 48.9 34 60 34C71.1 34 80 42.9 80 54V96" stroke={accent} strokeWidth="0.8" />
          <line x1="60" y1="34" x2="60" y2="96" stroke={accent} strokeWidth="0.7" />
        </svg>
      );
  }
}

export function BookCover({
  title,
  authorName,
  genreName,
  coverUrl,
  palette = 'espresso',
  className = '',
  size = 'md',
}: BookCoverProps) {
  const [imgError, setImgError] = useState(false);
  const p = PALETTES[palette] || PALETTES.espresso;

  if (coverUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#EFEAE1] ${className}`}>
        <img
          src={coverUrl}
          alt={`Обложка книги «${title}» — ${authorName}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const titleSize =
    size === 'lg'
      ? 'text-2xl sm:text-3xl leading-tight'
      : size === 'sm'
        ? 'text-sm leading-snug'
        : 'text-lg leading-snug';

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden select-none ${
        size === 'sm' ? 'p-3' : 'p-5'
      } ${className}`}
      style={{
        backgroundColor: p.bg,
        color: p.text,
      }}
    >
      {/* Subtle spine shadow */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-3 opacity-25"
        style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.6), transparent)' }}
      />
      {/* Hairline gilt border */}
      <div
        className="pointer-events-none absolute inset-2.5 border opacity-45"
        style={{ borderColor: p.border }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2 pt-1 px-1">
        <span
          className="text-[10px] tracking-[0.16em] uppercase truncate"
          style={{ color: p.muted }}
        >
          {genreName}
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center my-auto py-2 px-1">
        {size !== 'sm' && <CoverMotif paletteKey={palette} accent={p.accent} />}
        <h4 className={`font-display font-semibold tracking-tight mt-2 line-clamp-3 ${titleSize}`}>
          {title}
        </h4>
      </div>

      <div className="relative z-10 text-center pb-1 px-1">
        <div
          className="mx-auto mb-1.5 h-px w-8 opacity-50"
          style={{ backgroundColor: p.accent }}
        />
        <p className="text-[11px] font-medium truncate" style={{ color: p.muted }}>
          {authorName}
        </p>
      </div>
    </div>
  );
}
