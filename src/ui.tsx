import { InputHTMLAttributes, ReactNode, useId } from 'react';

/** FleetMind wordmark with blue-to-ice-white metallic sheen. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`sheen inline-block text-2xl font-extrabold tracking-tight select-none ${className}`}>
      FleetMind
    </span>
  );
}

/** Labelled white-and-blue input with crisp focus ring and accessible errors. */
export function Field({
  label,
  error,
  suffix,
  className = '',
  ...p
}: {
  label: string;
  error?: string;
  suffix?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const errId = `${id}-error`;
  return (
    <div className={`mb-3 ${className}`}>
      <label htmlFor={id} className="block text-xs font-semibold tracking-tight text-[#475569] mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none ${
            error
              ? 'bg-[#FFFFFF] border-[#EF4444] focus:border-[#EF4444] focus:ring-[3px] focus:ring-[#EF4444]/15'
              : 'bg-[#F8FAFC] border-[#CBD5E1] hover:border-[#94A3B8] focus:bg-[#FFFFFF] focus:border-[#2563EB] focus:ring-[3px] focus:ring-[#2563EB]/[0.18]'
          } ${suffix ? 'pr-16' : ''}`}
          {...p}
        />
        {suffix}
      </div>
      {error && (
        <p id={errId} role="alert" className="text-xs font-medium text-[#DC2626] mt-1">
          {error}
        </p>
      )}
    </div>
  );
}

function Wheel({ cx, cy, r = 8.5, roll = false }: { cx: number; cy: number; r?: number; roll?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const rimId = `${uid}-rim`;
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <defs>
        <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <g className={roll ? 'roll' : ''}>
        <circle r={r} fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
        <circle r={r * 0.56} fill={`url(#${rimId})`} stroke="#64748B" strokeWidth="0.9" />
        <line x1={-r * 0.48} y1="0" x2={r * 0.48} y2="0" stroke="#64748B" strokeWidth="1" />
        <line x1="0" y1={-r * 0.48} x2="0" y2={r * 0.48} stroke="#64748B" strokeWidth="1" />
        <circle r={r * 0.2} fill="#1E3A8A" />
      </g>
    </g>
  );
}

/** Smooth aerodynamic lead lorry with white-and-blue SVG gradients and FleetMind cargo branding. */
export function LeadLorry({ roll = false }: { roll?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const trailerGrad = `${uid}-tr`;
  const cabGrad = `${uid}-cab`;
  const stripeGrad = `${uid}-str`;
  const glassGrad = `${uid}-gl`;
  const trailerClip = `${uid}-trc`;
  const cabClip = `${uid}-cbc`;

  return (
    <svg viewBox="0 0 170 68" className="w-full h-auto block" aria-hidden>
      <defs>
        <linearGradient id={trailerGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#FFFFFF" />
          <stop offset="82%" stopColor="#DBEAFE" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={cabGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={stripeGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={glassGrad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <clipPath id={trailerClip}>
          <path d="M6 52 V20 Q6 10 18 10 H102 Q112 10 112 20 V52 Z" />
        </clipPath>
        <clipPath id={cabClip}>
          <path d="M116 52 V18 Q138 12 152 30 Q162 34 163 45 V52 Z" />
        </clipPath>
      </defs>

      {/* Aerodynamic trailer */}
      <g clipPath={`url(#${trailerClip})`}>
        <rect x="6" y="10" width="106" height="42" fill={`url(#${trailerGrad})`} />
        {/* Deep navy-to-royal blue aerodynamic accent stripe */}
        <rect x="6" y="38" width="106" height="6" fill={`url(#${stripeGrad})`} />
        <line x1="12" y1="16" x2="106" y2="16" stroke="#E2E8F0" strokeWidth="1" />
        {/* Crisp FleetMind wordmark aligned inside the cargo panel */}
        <text
          x="59"
          y="30"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="800"
          letterSpacing="-0.4"
          fill="#0F172A"
          fontFamily='"Plus Jakarta Sans", system-ui, sans-serif'
        >
          Fleet<tspan fill="#2563EB">Mind</tspan>
        </text>
      </g>
      <path
        d="M6 52 V20 Q6 10 18 10 H102 Q112 10 112 20 V52 Z"
        fill="none"
        stroke="#475569"
        strokeWidth="1.5"
      />

      {/* Chassis rail */}
      <rect x="8" y="49" width="148" height="4.5" rx="2" fill="#334155" />

      {/* Aerodynamic cab */}
      <g clipPath={`url(#${cabClip})`}>
        <rect x="116" y="12" width="48" height="40" fill={`url(#${cabGrad})`} />
        {/* Blue trim stripe aligned with trailer */}
        <rect x="116" y="38" width="48" height="6" fill={`url(#${stripeGrad})`} />
      </g>
      <path
        d="M116 52 V18 Q138 12 152 30 Q162 34 163 45 V52 Z"
        fill="none"
        stroke="#475569"
        strokeWidth="1.5"
      />

      {/* Curved windshield with subtle diagonal specular highlight */}
      <path d="M124 22 Q139 21 147 33 H124 Z" fill={`url(#${glassGrad})`} stroke="#1E3A8A" strokeWidth="0.9" />
      <polygon points="129,22.5 135,22.5 130,32.5 125.5,32.5" fill="#FFFFFF" opacity="0.38" />

      {/* Headlight */}
      <rect x="157" y="43" width="4.5" height="3.2" rx="1.5" fill="#FEF08A" stroke="#CBD5E1" strokeWidth="0.6" />

      {/* Wheels resting flush at road */}
      <Wheel cx={28} cy={53} r={8} roll={roll} />
      <Wheel cx={50} cy={53} r={8} roll={roll} />
      <Wheel cx={126} cy={53} r={8} roll={roll} />
      <Wheel cx={149} cy={53} r={8} roll={roll} />
    </svg>
  );
}

/** Smooth aerodynamic delivery van with crisp white body & royal blue skirt. */
export function ConvoyVan({ roll = false, active = false, label }: { roll?: boolean; active?: boolean; label?: string }) {
  const uid = useId().replace(/:/g, '');
  const bodyGrad = `${uid}-bd`;
  const skirtGrad = `${uid}-sk`;
  const glassGrad = `${uid}-gl`;
  const bodyClip = `${uid}-bc`;

  return (
    <svg viewBox="0 0 96 60" className="w-full h-auto block" aria-hidden>
      <defs>
        <linearGradient id={bodyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F1F5F9" />
        </linearGradient>
        <linearGradient id={skirtGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={glassGrad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <clipPath id={bodyClip}>
          <path d="M5 49 V24 Q5 12 19 12 H55 Q69 12 78 27 Q90 30 91 41 V49 Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${bodyClip})`}>
        <rect x="5" y="12" width="86" height="37" fill={`url(#${bodyGrad})`} />
        {/* Royal blue lower skirt / racing stripe */}
        <rect x="5" y="38" width="86" height="11" fill={`url(#${skirtGrad})`} />
      </g>

      <path
        d="M5 49 V24 Q5 12 19 12 H55 Q69 12 78 27 Q90 30 91 41 V49 Z"
        fill="none"
        stroke={active ? '#2563EB' : '#475569'}
        strokeWidth={active ? '2.2' : '1.5'}
      />

      {/* Curved windshield with specular highlight */}
      <path d="M56 18 Q65 19 72 29 H56 Z" fill={`url(#${glassGrad})`} stroke="#1E3A8A" strokeWidth="0.9" />
      <polygon points="59,18.5 63.5,18.5 60,28.5 56.8,28.5" fill="#FFFFFF" opacity="0.38" />

      {/* Cab door seam */}
      <line x1="51" y1="14" x2="51" y2="47" stroke="#CBD5E1" strokeWidth="1.2" />

      {/* Step number inside cargo panel */}
      {label && (
        <text
          x="29"
          y="31"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill={active ? '#2563EB' : '#0F172A'}
          style={{ fontVariantNumeric: 'tabular-nums' }}
          fontFamily='"Plus Jakarta Sans", system-ui, sans-serif'
        >
          {label}
        </text>
      )}

      {/* Headlight */}
      <rect x="85" y="40" width="4" height="3" rx="1.5" fill="#FEF08A" stroke="#CBD5E1" strokeWidth="0.5" />
      <Wheel cx={24} cy={50} r={7.5} roll={roll} />
      <Wheel cx={73} cy={50} r={7.5} roll={roll} />
    </svg>
  );
}
