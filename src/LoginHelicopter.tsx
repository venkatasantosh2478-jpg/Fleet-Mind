import { AnimatePresence, motion, useAnimation, useReducedMotion } from 'framer-motion';
import { FormEvent, useEffect, useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Field, Wordmark } from './ui';

type Phase = 'truckIn' | 'opening' | 'ready' | 'heliIn' | 'latch' | 'lifting' | 'dropping' | 'heliOut' | 'welcome';

/** Crisp, realistic commercial transport helicopter SVG (white & blue, high-contrast rotors). */
function HelicopterSvg() {
  const uid = useId().replace(/:/g, '');
  const bodyG = `${uid}-bd`;
  const blueG = `${uid}-bl`;
  const glassG = `${uid}-gl`;
  const fuseClip = `${uid}-fc`;

  return (
    <svg
      viewBox="0 0 210 90"
      className="w-[172px] sm:w-[196px] h-auto block drop-shadow-[0_8px_16px_rgba(15,23,42,0.16)]"
      aria-hidden
    >
      <defs>
        <linearGradient id={bodyG} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={blueG} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={glassG} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <clipPath id={fuseClip}>
          <path d="M62 54 C66 32, 92 28, 122 28 C154 28, 174 38, 182 54 C178 68, 156 72, 122 72 C92 72, 68 68, 62 54 Z" />
        </clipPath>
      </defs>

      {/* Main top rotor motion-blur disc */}
      <ellipse cx="122" cy="14" rx="76" ry="4" fill="#475569" opacity="0.22" />
      {/* High-contrast solid main rotor blades */}
      <g className="rotor-main" style={{ transformOrigin: '122px 14px' }}>
        <rect x="46" y="11" width="152" height="5.5" rx="2.75" fill="#1E293B" />
        <rect x="52" y="12.5" width="58" height="1.5" rx="0.75" fill="#64748B" />
        <rect x="134" y="12.5" width="58" height="1.5" rx="0.75" fill="#64748B" />
      </g>
      {/* Solid rotor mast & hub */}
      <rect x="118" y="14" width="8" height="15" rx="2" fill="#334155" stroke="#0F172A" strokeWidth="1.2" />
      <rect x="114" y="19" width="16" height="4" rx="1.5" fill="#1E293B" />
      <ellipse cx="122" cy="14" rx="9" ry="3.8" fill="#0F172A" />
      <circle cx="122" cy="14" r="2.2" fill="#60A5FA" />

      {/* Proportionate tail boom & vertical fin */}
      <path
        d="M68 54 L18 42 L14 23 L23 23 L29 38 L72 44 Z"
        fill={`url(#${blueG})`}
        stroke="#0F172A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="30" y="42" width="14" height="3.5" rx="1.5" fill="#1E293B" />

      {/* Spinning tail rotor */}
      <circle cx="17" cy="31" r="10.5" fill="#E2E8F0" fillOpacity="0.5" stroke="#1E293B" strokeWidth="1.6" />
      <g transform="translate(17, 31)">
        <g className="rotor-tail">
          <rect x="-1.6" y="-9.5" width="3.2" height="19" rx="1.5" fill="#1E293B" />
          <rect x="-9.5" y="-1.6" width="19" height="3.2" rx="1.5" fill="#1E293B" />
          <circle r="2.4" fill="#2563EB" />
        </g>
      </g>

      {/* Landing skids with cross-struts */}
      <path
        d="M96 70 L90 83 M144 70 L150 83 M93 77 H147 M76 83 H166 Q173 83 176 77"
        stroke="#1E293B"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="76" cy="83" r="2.2" fill="#2563EB" />
      {/* Belly winch mount point directly at x=122, y=76 */}
      <rect x="115" y="71" width="14" height="7" rx="2" fill="#1E293B" />

      {/* Fuselage */}
      <g clipPath={`url(#${fuseClip})`}>
        <rect x="60" y="26" width="124" height="48" fill={`url(#${bodyG})`} />
        <rect x="60" y="55" width="124" height="19" fill={`url(#${blueG})`} />
        <rect x="60" y="52" width="124" height="3" fill="#60A5FA" />
      </g>
      <path
        d="M62 54 C66 32, 92 28, 122 28 C154 28, 174 38, 182 54 C178 68, 156 72, 122 72 C92 72, 68 68, 62 54 Z"
        fill="none"
        stroke="#334155"
        strokeWidth="1.8"
      />

      {/* Side cabin window & tinted cockpit canopy */}
      <rect x="92" y="37" width="24" height="13" rx="3.5" fill={`url(#${glassG})`} stroke="#1E3A8A" strokeWidth="1" />
      <polygon points="96,38 102,38 98,49 94,49" fill="#FFFFFF" opacity="0.38" />
      <path d="M126 35 C148 35, 168 41, 174 53 H126 Z" fill={`url(#${glassG})`} stroke="#1E3A8A" strokeWidth="1.2" />
      <polygon points="134,36 144,36.5 136,52 129,52" fill="#FFFFFF" opacity="0.45" />
    </svg>
  );
}

/** Wheel that spins smoothly around (0,0). */
function TruckWheel({ cx, cy, r = 14, spin = false }: { cx: number; cy: number; r?: number; spin?: boolean }) {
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
      <g className={spin ? 'roll' : ''}>
        <circle r={r} fill="#1E293B" stroke="#0F172A" strokeWidth="1.6" />
        <circle r={r * 0.56} fill={`url(#${rimId})`} stroke="#64748B" strokeWidth="1" />
        <line x1={-r * 0.48} y1="0" x2={r * 0.48} y2="0" stroke="#64748B" strokeWidth="1.3" />
        <line x1="0" y1={-r * 0.48} x2="0" y2={r * 0.48} stroke="#64748B" strokeWidth="1.3" />
        <circle r={r * 0.22} fill="#1E3A8A" />
      </g>
    </g>
  );
}

/**
 * White-and-blue flatbed cargo truck.
 * viewBox height is exactly 92.8 so the bottom edge of the SVG IS the exact bottom of the tires (cy=78, r=14, stroke=1.6 -> 92.8).
 * That guarantees flush pixel-exact contact with the top edge of the asphalt road at EVERY width!
 */
function FlatbedTruckSvg({ spin, carryClosedBox }: { spin: boolean; carryClosedBox: boolean }) {
  return (
    <svg viewBox="0 0 360 92.8" className="w-full h-auto block" aria-hidden>
      <defs>
        <linearGradient id="l3Cab" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="l3Blue" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="l3Glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="l3Box" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <clipPath id="l3CabClip">
          <path d="M264 74 V26 Q264 16 276 16 H308 Q326 16 336 38 L348 54 Q353 58 353 66 V74 Z" />
        </clipPath>
      </defs>

      {/* Closed cargo box seated neatly on rear flatbed deck ONLY */}
      {carryClosedBox && (
        <g>
          <rect x="20" y="10" width="228" height="46" rx="7" fill="url(#l3Box)" stroke="#475569" strokeWidth="1.6" />
          <rect x="20" y="10" width="228" height="9" rx="4" fill="url(#l3Blue)" />
          <rect x="20" y="47" width="228" height="9" rx="3" fill="url(#l3Blue)" />
          <text
            x="134"
            y="37"
            textAnchor="middle"
            fontSize="15"
            fontWeight="800"
            letterSpacing="-0.4"
            fill="#0F172A"
            fontFamily='"Plus Jakarta Sans", system-ui, sans-serif'
          >
            Fleet<tspan fill="#2563EB">Mind</tspan>
          </text>
          <circle cx="62" cy="10" r="2.8" fill="#CBD5E1" stroke="#334155" strokeWidth="1.1" />
          <circle cx="206" cy="10" r="2.8" fill="#CBD5E1" stroke="#334155" strokeWidth="1.1" />
        </g>
      )}

      {/* Flatbed deck & structural frame */}
      <rect x="10" y="56" width="248" height="10" rx="3" fill="url(#l3Blue)" stroke="#0F172A" strokeWidth="1.2" />
      <rect x="10" y="48" width="6" height="16" rx="2" fill="#1E3A8A" />
      <rect x="252" y="44" width="6" height="22" rx="2" fill="#1E3A8A" />
      <rect x="18" y="65" width="328" height="11" rx="3" fill="#334155" />
      <rect x="118" y="69" width="112" height="5" rx="2" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />

      {/* Sculpted tractor cab */}
      <g clipPath="url(#l3CabClip)">
        <rect x="262" y="14" width="94" height="62" fill="url(#l3Cab)" />
        <rect x="262" y="54" width="94" height="10" fill="url(#l3Blue)" />
      </g>
      <path
        d="M264 74 V26 Q264 16 276 16 H308 Q326 16 336 38 L348 54 Q353 58 353 66 V74 Z"
        fill="none"
        stroke="#475569"
        strokeWidth="1.8"
      />
      <path d="M294 24 H310 Q320 24 328 42 H294 Z" fill="url(#l3Glass)" stroke="#1E3A8A" strokeWidth="1.2" />
      <polygon points="300,25 308,25 302,41 296,41" fill="#FFFFFF" opacity="0.4" />
      <rect x="272" y="24" width="17" height="18" rx="3" fill="url(#l3Glass)" stroke="#1E3A8A" strokeWidth="1" />
      <rect x="342" y="58" width="9" height="6" rx="2" fill="#FEF08A" stroke="#64748B" strokeWidth="0.8" />
      <rect x="336" y="66" width="18" height="9" rx="2.5" fill="#1D4ED8" stroke="#0F172A" strokeWidth="1" />
      <rect x="10" y="58" width="5" height="6" rx="1" fill="#EF4444" />

      {/* Wheels seated EXACTLY flush on bottom edge y=92.8 */}
      <TruckWheel cx={56} cy={78} r={14} spin={spin} />
      <TruckWheel cx={94} cy={78} r={14} spin={spin} />
      <TruckWheel cx={292} cy={78} r={14} spin={spin} />
      <TruckWheel cx={326} cy={78} r={14} spin={spin} />
    </svg>
  );
}

/** Exact solid horizontal asphalt road bar (14px tall) with dashed lane markings. */
function AsphaltRoad() {
  return (
    <div
      aria-hidden
      className="w-full h-[14px] rounded-full shrink-0"
      style={{
        background:
          'repeating-linear-gradient(90deg, rgba(224,242,254,0.9) 0 18px, transparent 18px 34px) left 50% / 100% 2px no-repeat, linear-gradient(180deg, #334155 0%, #1e293b 100%)',
        boxShadow: '0 6px 14px -8px rgba(15, 23, 42, 0.45)',
      }}
    />
  );
}

export default function LoginHelicopter() {
  const { login } = useAuth();
  const nav = useNavigate();
  const still = useReducedMotion();

  const cardShake = useAnimation();
  const borderPulse = useAnimation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>(still ? 'ready' : 'truckIn');

  // Initial entrance: truck drives in along the road carrying the closed box (NO helicopter), then box opens.
  useEffect(() => {
    if (still) {
      setPhase('ready');
      return;
    }
    const t1 = setTimeout(() => setPhase(p => (p === 'truckIn' ? 'opening' : p)), 850);
    const t2 = setTimeout(() => setPhase(p => (p === 'opening' ? 'ready' : p)), 1300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [still]);

  const showHeli = !still && (phase === 'heliIn' || phase === 'latch' || phase === 'lifting' || phase === 'dropping' || phase === 'heliOut');
  const cablesAttached = phase === 'latch' || phase === 'lifting' || phase === 'dropping';
  const boxOpen = phase === 'opening' || phase === 'ready';
  const isLockedMoving = phase === 'lifting' || phase === 'dropping';
  const unitHidden = phase === 'welcome';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || phase === 'heliIn' || phase === 'latch' || phase === 'lifting' || phase === 'dropping' || phase === 'heliOut' || phase === 'welcome') return;

    setBusy(true);
    setError('');
    setAttempt(a => a + 1);
    setPhase('heliIn');

    // Step 1: Helicopter flies in centered directly above the Login box (~550ms)
    const [user] = await Promise.all([
      login(email, password),
      new Promise(resolve => setTimeout(resolve, still ? 200 : 560)),
    ]);

    if (still) {
      setBusy(false);
      if (user) {
        setPhase('welcome');
      } else {
        setPhase('ready');
        setError('Invalid email or password');
      }
      return;
    }

    // Step 2: Brief crisp latch beat (~250ms) while cables connect to the box top corners
    setPhase('latch');
    await new Promise(resolve => setTimeout(resolve, 260));

    if (user) {
      // Step 3 (Valid): Lift helicopter + cables + Login box together as ONE LOCKED UNIT!
      setPhase('lifting');
      setTimeout(() => {
        setBusy(false);
        setPhase('welcome');
      }, 950);
    } else {
      // Step 3 (Invalid): Lower locked unit back onto the truck, unhook cables, fly helicopter away, reopen with error
      setPhase('dropping');
      setTimeout(() => {
        setPhase('heliOut');
        setTimeout(() => {
          setBusy(false);
          setPhase('ready');
          setError('Invalid email or password');
          cardShake.start({ x: [0, -10, 9, -6, 3, 0], transition: { duration: 0.4 } });
          borderPulse.start({ opacity: [0, 1, 0, 1, 0], transition: { duration: 0.85 } });
        }, 480);
      }, 360);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden px-4 pb-6 pt-14 flex flex-col justify-end">
      {/* Top-left FleetMind wordmark */}
      <header className="fixed top-5 left-5 z-30">
        <Wordmark />
      </header>

      {/* Main scene centered above the fixed horizontal asphalt road */}
      <section className="relative w-full max-w-2xl mx-auto mt-auto mb-6 sm:mb-8 flex flex-col items-center">
        {/*
          LOCKED PICKUP UNIT:
          Helicopter, two steel cables, AND the Login box share THIS single motion.div wrapper!
          When lifting or lowering, they move strictly together as ONE mathematically locked unit.
        */}
        <motion.div
          className={`relative w-full max-w-sm z-20 mb-3 sm:mb-4 flex flex-col items-center ${
            unitHidden ? 'pointer-events-none' : ''
          }`}
          animate={
            still
              ? { opacity: unitHidden ? 0 : 1, x: 0, y: 0 }
              : phase === 'lifting'
                ? { x: 240, y: -420, opacity: 0 }
                : phase === 'dropping'
                  ? { x: 0, y: [ -28, 0 ], opacity: 1 }
                  : { x: 0, y: 0, opacity: unitHidden ? 0 : 1 }
          }
          transition={
            phase === 'lifting'
              ? { duration: 0.9, ease: [0.4, 0, 1, 1] }
              : phase === 'dropping'
                ? { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0.25 }
          }
        >
          {/* Helicopter + cables mounted directly above the Login card inside the same locked unit */}
          <div className="relative w-full flex flex-col items-center pointer-events-none -mb-[2px]" style={{ minHeight: showHeli ? 116 : 0 }}>
            <AnimatePresence>
              {showHeli && (
                <motion.div
                  key={`heli-${attempt}`}
                  className="flex flex-col items-center w-full"
                  initial={{ x: '45vw', y: -120, opacity: 0 }}
                  animate={
                    phase === 'heliOut'
                      ? { x: '45vw', y: -140, opacity: 0 }
                      : { x: 0, y: 0, opacity: 1 }
                  }
                  exit={{ opacity: 0 }}
                  transition={
                    phase === 'heliOut'
                      ? { duration: 0.45, ease: [0.4, 0, 1, 1] }
                      : { duration: 0.52, ease: [0.16, 1, 0.3, 1] }
                  }
                >
                  {/* Slightly nudge right so belly winch (x=122 in 210 viewBox) aligns dead-center over the card! */}
                  <div className="-ml-[16%]">
                    <HelicopterSvg />
                  </div>

                  {/* Two taut steel cargo cables connecting belly winch directly to the box top-left & top-right anchors */}
                  <motion.svg
                    viewBox="0 0 320 44"
                    preserveAspectRatio="none"
                    aria-hidden
                    className="w-full h-[44px] -mt-[14px] block"
                    initial={{ scaleY: 0, opacity: 0 }}
                    animate={{
                      scaleY: cablesAttached || phase === 'heliIn' ? 1 : 0,
                      opacity: cablesAttached || phase === 'heliIn' ? 1 : 0,
                    }}
                    style={{ transformOrigin: '50% 0%' }}
                    transition={{ duration: 0.22 }}
                  >
                    <line x1="160" y1="0" x2="26" y2="42" stroke="#334155" strokeWidth="2.2" />
                    <line x1="160" y1="0" x2="294" y2="42" stroke="#334155" strokeWidth="2.2" />
                    {/* Anchor hook clips seated directly on the card's top border */}
                    <circle cx="26" cy="41" r="3.8" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.5" />
                    <circle cx="294" cy="41" r="3.8" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.5" />
                  </motion.svg>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Login form box card (always mounted so email input is preserved on retry) */}
          <motion.div
            style={{ transformOrigin: '50% 100%' }}
            className="relative w-full"
            initial={still ? { opacity: 1, scale: 1 } : { opacity: 0, scaleY: 0.25, scaleX: 0.78, y: 28 }}
            animate={
              still
                ? { opacity: unitHidden ? 0 : 1, scale: 1, y: 0 }
                : boxOpen || isLockedMoving || phase === 'heliIn' || phase === 'latch' || phase === 'heliOut'
                  ? { opacity: 1, scaleY: 1, scaleX: 1, y: 0 }
                  : { opacity: 0, scaleY: 0.22, scaleX: 0.75, y: 36 }
            }
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.form
              onSubmit={submit}
              noValidate
              animate={cardShake}
              className="card relative !p-5 sm:!p-6"
            >
              {/* Crimson-rose alert border pulse on invalid login */}
              {!still && (
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#EF4444]"
                  initial={{ opacity: 0 }}
                  animate={borderPulse}
                />
              )}

              <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">Sign in</h1>
              <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 mb-4">Your fleet is waiting.</p>

              <Field
                label="Email"
                type="email"
                autoComplete="username"
                placeholder="demo@fleetmind.io"
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
              />

              <Field
                label="Password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                suffix={
                  <button
                    type="button"
                    aria-label={show ? 'Hide password' : 'Show password'}
                    onClick={() => setShow(v => !v)}
                    className="absolute right-2 inset-y-1.5 px-2.5 rounded-lg text-xs font-semibold text-[#475569] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                  >
                    {show ? 'Hide' : 'Show'}
                  </button>
                }
              />

              {error && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2 mb-3"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="btn mt-1.5"
                disabled={busy || showHeli}
              >
                {busy ? 'Dispatching...' : 'Sign In'}
              </button>

              <Link
                to="/forgot-password"
                className="block text-center text-xs sm:text-sm font-medium text-[#2563EB] mt-3 hover:underline underline-offset-4"
              >
                Forgot password?
              </Link>

              <Link
                to="/signup"
                className="block text-center text-xs sm:text-sm font-medium text-[#475569] mt-2.5 underline underline-offset-4 hover:text-[#2563EB] transition-colors"
              >
                Create an account
              </Link>
            </motion.form>
          </motion.div>
        </motion.div>

        {/* Truck & Road locked together: tires sit 100% flush on the exact top edge of the asphalt road */}
        <div className="w-full flex flex-col items-center">
          <motion.div
            className="w-[300px] sm:w-[370px] z-10 shrink-0"
            initial={still ? { opacity: 0 } : { x: '-110vw', opacity: 1 }}
            animate={still ? { opacity: unitHidden ? 0 : 1, x: 0 } : { x: 0, opacity: 1 }}
            transition={{ duration: still ? 0.3 : 0.85, ease: [0.16, 1, 0.3, 1] }}
          >
            <FlatbedTruckSvg spin={!still && phase === 'truckIn'} carryClosedBox={phase === 'truckIn'} />
          </motion.div>
          <AsphaltRoad />
        </div>
      </section>

      {/* Welcome back view centered cleanly after locked unit lifts off top-right */}
      {phase === 'welcome' && (
        <div className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none z-40">
          <motion.div
            className="w-full max-w-sm text-center pointer-events-auto card"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="text-3xl font-extrabold tracking-tight text-[#0F172A] mb-6">Welcome back</h2>
            <button autoFocus className="btn" onClick={() => nav('/home')}>
              Go to Home
            </button>
          </motion.div>
        </div>
      )}
    </main>
  );
}
