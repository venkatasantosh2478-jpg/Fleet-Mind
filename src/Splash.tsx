import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

/**
 * Splash screen (~3.6 s total):
 * 0.0–1.7 s: semi-truck travels smoothly along a grounded horizontal asphalt road from left to center with spinning wheels.
 * 1.1–2.1 s: trailer reveals "FleetMind", outline turning solid.
 * 2.1–3.1 s: steady reading hold.
 * 3.1–3.6 s: smooth fade to Login.
 */
export default function Splash({ done }: { done: () => void }) {
  const still = useReducedMotion();
  const cb = useRef(done);
  cb.current = done;
  const [rolling, setRolling] = useState(!still);

  useEffect(() => {
    const brakeTimer = setTimeout(() => setRolling(false), still ? 0 : 1680);
    const doneTimer = setTimeout(() => cb.current(), still ? 1400 : 3600);
    return () => {
      clearTimeout(brakeTimer);
      clearTimeout(doneTimer);
    };
  }, [still]);

  return (
    <motion.main
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-4"
      style={{ background: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)' }}
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{ duration: still ? 1.4 : 3.6, times: [0, 0.86, 1], ease: 'easeInOut' }}
    >
      {/* Semi-truck & grounded horizontal road */}
      <div className="w-full max-w-2xl flex flex-col items-center">
        <motion.svg
          viewBox="0 0 440 122"
          className="w-[92vw] max-w-2xl block"
          role="img"
          aria-label="FleetMind"
          initial={still ? { opacity: 0 } : { x: '-100vw', opacity: 1 }}
          animate={still ? { opacity: 1 } : { x: 0, opacity: 1 }}
          transition={still ? { duration: 0.45 } : { duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <defs>
            <linearGradient id="splashSheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="45%" stopColor="#2563EB" />
              <stop offset="55%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="splashTrailer" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="62%" stopColor="#FFFFFF" />
              <stop offset="84%" stopColor="#DBEAFE" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <linearGradient id="splashCab" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
            <linearGradient id="splashStripe" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
            <linearGradient id="splashGlass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
            <linearGradient id="splashRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <clipPath id="splashTrailerClip">
              <path d="M14 102 V30 Q14 16 28 16 H296 Q308 16 308 28 V102 Z" />
            </clipPath>
            <clipPath id="splashCabClip">
              <path d="M320 102 V30 Q368 18 392 58 Q426 64 426 88 V102 Z" />
            </clipPath>
          </defs>

          {/* Glossy white-to-steel-blue trailer with navy-to-royal blue aerodynamic stripe */}
          <g clipPath="url(#splashTrailerClip)">
            <rect x="14" y="16" width="294" height="86" fill="url(#splashTrailer)" />
            <rect x="14" y="84" width="294" height="10" fill="url(#splashStripe)" />
          </g>

          {/* Sculpted white-to-silver cab with deep blue trim stripe */}
          <g clipPath="url(#splashCabClip)">
            <rect x="320" y="18" width="106" height="84" fill="url(#splashCab)" />
            <rect x="320" y="84" width="106" height="10" fill="url(#splashStripe)" />
          </g>

          {/* Crisp aerodynamic outline */}
          <path
            d="M14 102 V30 Q14 16 28 16 H296 Q308 16 308 28 V102 Z M320 102 V30 Q368 18 392 58 Q426 64 426 88 V102 Z"
            fill="none"
            stroke="#475569"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Sky-to-navy windshield with diagonal specular highlight */}
          <path d="M336 38 Q364 34 380 60 H336 Z" fill="url(#splashGlass)" stroke="#1E3A8A" strokeWidth="1.5" />
          <polygon points="344,37.5 356,37 346,59 338.5,59" fill="#FFFFFF" opacity="0.35" />

          {/* Spinning wheels seated flush at y=122 (cy=106, r=15, stroke=2 -> 122) */}
          {[56, 98, 342, 400].map(x => (
            <g key={x} transform={`translate(${x}, 106)`}>
              <g className={rolling && !still ? 'roll' : ''}>
                <circle r="15" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
                <circle r="8.4" fill="url(#splashRim)" stroke="#64748B" strokeWidth="1.2" />
                <line x1="-7" y1="0" x2="7" y2="0" stroke="#64748B" strokeWidth="1.4" />
                <line x1="0" y1="-7" x2="0" y2="7" stroke="#64748B" strokeWidth="1.4" />
                <circle r="3" fill="#1E3A8A" />
              </g>
            </g>
          ))}

          {/* Outline "FleetMind" appears smoothly */}
          <motion.text
            x="161"
            y="63"
            textAnchor="middle"
            fontSize="40"
            fontWeight="800"
            letterSpacing="-1"
            fill="none"
            stroke="#2563EB"
            strokeWidth="1.3"
            fontFamily='"Plus Jakarta Sans", system-ui, sans-serif'
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.2] }}
            transition={{ duration: 0.9, delay: still ? 0.1 : 1.1, times: [0, 0.45, 1] }}
          >
            FleetMind
          </motion.text>

          {/* Solid blue-to-ice-white metallic "FleetMind" holds clearly until fade */}
          <motion.text
            x="161"
            y="63"
            textAnchor="middle"
            fontSize="40"
            fontWeight="800"
            letterSpacing="-1"
            fill="url(#splashSheen)"
            fontFamily='"Plus Jakarta Sans", system-ui, sans-serif'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: still ? 0.25 : 1.45, duration: 0.65, ease: 'easeOut' }}
          >
            FleetMind
          </motion.text>
        </motion.svg>

        {/* Grounded horizontal asphalt road with dashed white/ice-blue lane markings */}
        <div
          aria-hidden
          className="w-[96vw] max-w-3xl h-[14px] rounded-full shrink-0"
          style={{
            background:
              'repeating-linear-gradient(90deg, rgba(224,242,254,0.92) 0 18px, transparent 18px 34px) left 50% / 100% 2px no-repeat, linear-gradient(180deg, #334155 0%, #1e293b 100%)',
            boxShadow: '0 8px 18px -8px rgba(15, 23, 42, 0.45)',
          }}
        />
      </div>

      <button
        type="button"
        onClick={done}
        className="fixed bottom-6 right-6 z-50 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-5 py-2 text-xs font-semibold text-[#0F172A] shadow-sm transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
      >
        Skip
      </button>
    </motion.main>
  );
}
