import React from 'react';

interface ExerciseIllustrationProps {
  type: string;
  className?: string;
}

export const ExerciseIllustration: React.FC<ExerciseIllustrationProps> = ({
  type,
  className = 'h-24 w-full',
}) => {
  const stroke = '#B7F34A';
  const secondary = '#75D6A0';
  const muted = '#252D38';

  return (
    <svg
      viewBox="0 0 200 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="200" height="100" rx="12" fill="#0D1117" stroke={muted} strokeWidth="1" />
      <line x1="18" y1="82" x2="182" y2="82" stroke={muted} strokeWidth="2" strokeLinecap="round" />

      {type === 'pushup' && (
        <>
          <circle cx="145" cy="44" r="7" stroke={stroke} strokeWidth="2.5" />
          <line x1="138" y1="49" x2="62" y2="70" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="132" y1="51" x2="138" y2="80" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
          <line x1="62" y1="70" x2="45" y2="80" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {type === 'pike' && (
        <>
          <circle cx="132" cy="64" r="7" stroke={stroke} strokeWidth="2.5" />
          <polyline points="52,80 96,26 128,58" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="128" y1="58" x2="146" y2="80" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {type === 'pullup' && (
        <>
          <line x1="40" y1="16" x2="160" y2="16" stroke="#87909D" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="100" cy="36" r="7" stroke={stroke} strokeWidth="2.5" />
          <line x1="82" y1="16" x2="90" y2="46" stroke={secondary} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="118" y1="16" x2="110" y2="46" stroke={secondary} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="100" y1="44" x2="100" y2="74" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="100" y1="74" x2="94" y2="90" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
          <line x1="100" y1="74" x2="106" y2="90" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {type === 'row' && (
        <>
          <line x1="70" y1="22" x2="130" y2="22" stroke="#87909D" strokeWidth="3" strokeLinecap="round" />
          <circle cx="132" cy="44" r="7" stroke={stroke} strokeWidth="2.5" />
          <line x1="125" y1="49" x2="55" y2="76" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="115" y1="53" x2="100" y2="22" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {type === 'plank' && (
        <>
          <circle cx="146" cy="54" r="7" stroke={stroke} strokeWidth="2.5" />
          <line x1="138" y1="58" x2="52" y2="66" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <polyline points="134,58 134,79 144,79" stroke={secondary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="52" y1="66" x2="46" y2="80" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {type === 'squat' && (
        <>
          <circle cx="106" cy="30" r="7" stroke={stroke} strokeWidth="2.5" />
          <polyline points="104,38 84,58 110,64 102,80" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="104" y1="42" x2="128" y2="48" stroke={secondary} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}

      {type === 'lunge' && (
        <>
          <circle cx="102" cy="24" r="7" stroke={stroke} strokeWidth="2.5" />
          <line x1="102" y1="32" x2="100" y2="56" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <polyline points="100,56 124,58 124,80" stroke={secondary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="100,56 76,68 62,80" stroke={secondary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {(type === 'core' || type === 'hold' || type === 'mobility') && (
        <>
          <circle cx="70" cy="58" r="7" stroke={stroke} strokeWidth="2.5" />
          <path d="M77 62 Q105 74 142 54" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="94" y1="68" x2="94" y2="80" stroke={secondary} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};
