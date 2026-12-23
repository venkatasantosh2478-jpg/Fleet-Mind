import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { NewAccount, useAuth } from './AuthContext';
import { ConvoyVan, Field, LeadLorry, Wordmark } from './ui';

type Data = NewAccount & { confirm: string };
type Key = keyof Data;

const STEPS: { title: string; badge: string; shortBadge: string; fields: [Key, string, string, string, string][] }[] = [
  {
    title: 'Van 1 · Your name',
    badge: 'Van 1 · Name',
    shortBadge: 'Name',
    fields: [
      ['first', 'First name', 'text', 'given-name', 'e.g. Maya'],
      ['last', 'Last name', 'text', 'family-name', 'e.g. Lin'],
    ],
  },
  {
    title: 'Van 2 · Your fleet',
    badge: 'Van 2 · Company',
    shortBadge: 'Company',
    fields: [['company', 'Company name', 'text', 'organization', 'e.g. Harbor Logistics']],
  },
  {
    title: 'Van 3 · Your login',
    badge: 'Van 3 · Account',
    shortBadge: 'Account',
    fields: [
      ['email', 'Email', 'email', 'email', 'name@company.com'],
      ['password', 'Password', 'password', 'new-password', 'At least 8 characters'],
      ['confirm', 'Confirm password', 'password', 'new-password', 'Re-enter password'],
    ],
  },
];

const FLEET_SIZES = ['1-5', '6-20', '21-50', '50+'];

/** Minimal vector SVG worker carrying a white-and-blue cargo box to load into a van. */
function LoadingWorkerSvg() {
  return (
    <svg viewBox="0 0 38 48" className="w-[30px] sm:w-[34px] h-auto block" aria-hidden>
      <circle cx="15" cy="8" r="5" fill="#1E293B" />
      <path d="M9.5 7.5 Q15 1.5 20.5 7.5 Z" fill="#2563EB" />
      <rect x="8.5" y="7" width="13" height="2" rx="1" fill="#1E3A8A" />
      <rect x="10.5" y="14" width="9" height="16" rx="3" fill="#2563EB" />
      <rect x="11" y="29" width="3.5" height="14" rx="1.5" fill="#0F172A" />
      <rect x="15.5" y="29" width="3.5" height="14" rx="1.5" fill="#334155" />
      <path d="M18 18 L27 21" stroke="#1E3A8A" strokeWidth="3" strokeLinecap="round" />
      <rect x="21" y="15" width="14" height="11" rx="2" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.5" />
      <line x1="21" y1="20" x2="35" y2="20" stroke="#2563EB" strokeWidth="1.5" />
    </svg>
  );
}

/** Fixed horizontal asphalt road bar with dashed ice-blue/white lane markings. */
function AsphaltRoad() {
  return (
    <div
      aria-hidden
      className="w-full h-[14px] rounded-full shrink-0"
      style={{
        background:
          'repeating-linear-gradient(90deg, rgba(224,242,254,0.92) 0 18px, transparent 18px 34px) left 50% / 100% 2px no-repeat, linear-gradient(180deg, #334155 0%, #1e293b 100%)',
        boxShadow: '0 6px 14px -8px rgba(15, 23, 42, 0.45)',
      }}
    />
  );
}

export default function SignupConvoy() {
  const auth = useAuth();
  const nav = useNavigate();
  const still = useReducedMotion();

  const [d, setD] = useState<Data>({ first: '', last: '', company: '', fleet: '', email: '', password: '', confirm: '' });
  const [step, setStep] = useState(0);
  const [done, setDone] = useState([false, false, false]);
  const [loadingVan, setLoadingVan] = useState<number | null>(null);
  const [exitingVan, setExitingVan] = useState<number | null>(null);
  const [enteringVan, setEnteringVan] = useState<number | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [state, setState] = useState<'form' | 'driving' | 'complete'>('form');
  const [showPw, setShowPw] = useState(false);

  const isCustomFleet = !!d.fleet && !FLEET_SIZES.includes(d.fleet);

  const check = async (i: number) => {
    const e: Partial<Record<Key, string>> = {};
    STEPS[i].fields.forEach(([k, label]) => {
      if (!d[k].trim()) e[k] = `Enter ${label.toLowerCase()}`;
    });
    if (i === 1) {
      const val = d.fleet.trim();
      if (!val) e.fleet = 'Choose a fleet size or enter a custom number';
      else if (!FLEET_SIZES.includes(val) && (!/^\d+$/.test(val) || Number(val) < 1)) {
        e.fleet = 'Enter a valid number (1 or more)';
      }
    }
    if (i === 2) {
      if (d.email && !/^\S+@\S+\.\S+$/.test(d.email.trim())) e.email = 'Enter a valid email';
      else if (d.email && (await auth.emailTaken(d.email))) e.email = 'That email already has an account';
      if (d.password && d.password.length < 8) e.password = 'Use at least 8 characters';
      if (d.confirm && d.confirm !== d.password) e.confirm = 'Passwords do not match';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  async function next(ev: FormEvent) {
    ev.preventDefault();
    if (loadingVan !== null || exitingVan !== null || state !== 'form') return;
    const ok = await check(step);
    if (!ok) {
      setDone(v => v.map((x, j) => (j === step ? false : x)));
      return;
    }

    const currentStep = step;
    const wasDone = done[currentStep];
    const nextDone = done.map((v, i) => (i === currentStep ? true : v));

    if (!wasDone && !still) {
      // 1. Worker loads box into van on lower road (~0.6 s)
      setLoadingVan(currentStep);
      await new Promise(resolve => setTimeout(resolve, 600));
      setLoadingVan(null);

      // 2. Van drives straight right along lower road off the right edge (~0.65 s, zero vertical movement)
      setExitingVan(currentStep);
      await new Promise(resolve => setTimeout(resolve, 650));
      setExitingVan(null);

      // 3. Van enters from far-left edge of upper road and rolls straight to park behind lead lorry/previous van
      setEnteringVan(currentStep);
      setDone(nextDone);
      setStep(nextDone.includes(false) ? nextDone.indexOf(false) : 3);
      setTimeout(() => setEnteringVan(e => (e === currentStep ? null : e)), 780);
    } else {
      setDone(nextDone);
      setStep(nextDone.includes(false) ? nextDone.indexOf(false) : 3);
    }
  }

  async function finish(ev: FormEvent) {
    ev.preventDefault();
    if (loadingVan !== null || exitingVan !== null || state !== 'form') return;
    for (let i = 0; i < 3; i++) {
      if (!(await check(i))) {
        setDone(v => v.map((x, j) => (j === i ? false : x)));
        setStep(i);
        return;
      }
    }
    await auth.signup(d);
    setTimeout(() => {
      setState('driving');
      setTimeout(() => setState('complete'), still ? 250 : 1400);
    }, still ? 100 : 350);
  }

  async function open(i: number) {
    if (state !== 'form' || loadingVan !== null || exitingVan !== null) return;
    if (step < 3 && done[step] && !(await check(step))) {
      setDone(v => v.map((x, j) => (j === step ? false : x)));
    }
    setErrors({});
    setStep(i);
  }

  const set = (k: Key, v: string) => {
    setD(prev => ({ ...prev, [k]: v }));
    setErrors(prev => ({ ...prev, [k]: undefined }));
  };

  const driving = state !== 'form';
  const loadedIndices = [0, 1, 2].filter(i => done[i]);
  const waitingCount = 3 - loadedIndices.length;
  const busy = loadingVan !== null || exitingVan !== null;

  return (
    <main className="min-h-screen px-4 py-4 sm:py-5 overflow-hidden flex flex-col justify-between">
      <header className="w-full max-w-4xl mx-auto shrink-0">
        <Link to="/login" aria-label="FleetMind Sign in">
          <Wordmark />
        </Link>
      </header>

      {/* ==================== UPPER ROAD: STRAIGHT HORIZONTAL ENTRY FROM LEFT ==================== */}
      <section aria-label="Upper ready convoy road" className="w-full max-w-xl mx-auto mt-2 shrink-0">
        <div className="flex items-center justify-between mb-1 px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
            Ready Convoy Lane
          </span>
          <span className="text-[10px] font-semibold text-[#64748B] tabular-nums">
            {loadedIndices.length} / 3 loaded
          </span>
        </div>

        <div className="relative flex flex-col">
          <motion.div
            className="flex flex-row-reverse items-end gap-2 sm:gap-3 h-[86px] sm:h-[96px] pt-6"
            animate={driving ? (still ? { opacity: 0 } : { x: '130vw' }) : { x: 0, opacity: 1 }}
            transition={{ duration: 1.4, ease: [0.35, 0, 0.9, 1] }}
          >
            {/* Lead FleetMind lorry */}
            <motion.div
              className="w-[33%] shrink-0"
              initial={still ? { opacity: 0 } : { x: '-110vw' }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: still ? 0.3 : 1.05, ease: [0.16, 1, 0.3, 1] }}
            >
              <LeadLorry roll={driving && !still} />
            </motion.div>

            {/* Loaded vans entering straight from off-screen left along the upper asphalt */}
            {loadedIndices.map(i => {
              const isEntering = enteringVan === i;
              return (
                <motion.button
                  key={`upper-${i}`}
                  type="button"
                  disabled={driving || busy}
                  onClick={() => open(i)}
                  aria-label={`Edit ${STEPS[i].title}`}
                  title={`Click to edit ${STEPS[i].title}`}
                  className={`group relative w-[19.5%] shrink-0 rounded-xl flex flex-col items-center transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                    step === i
                      ? 'ring-2 ring-[#2563EB] ring-offset-2 ring-offset-[#F8FAFC]'
                      : 'hover:ring-2 hover:ring-[#60A5FA]/80 hover:ring-offset-1 hover:ring-offset-[#F8FAFC]'
                  }`}
                  initial={still ? { opacity: 0 } : { x: '-105vw' }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: still ? 0.25 : 0.75, ease: [0.16, 1, 0.3, 1] }}
                >
                  <span
                    className={`absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold shadow-sm ${
                      step === i
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] text-[#2563EB] border border-[#BFDBFE] group-hover:bg-[#EFF6FF]'
                    }`}
                  >
                    <span className="sm:hidden">{STEPS[i].shortBadge}</span>
                    <span className="hidden sm:inline">{STEPS[i].badge}</span>
                  </span>
                  <ConvoyVan roll={(isEntering || driving) && !still} active={step === i} label={String(i + 1)} />
                </motion.button>
              );
            })}
          </motion.div>

          <AsphaltRoad />
        </div>
      </section>

      {/* ==================== MIDDLE FORM ZONE (STABLE MIN-HEIGHT) ==================== */}
      <div className="relative mx-auto w-full max-w-sm my-2 min-h-[368px] flex flex-col justify-center z-10 shrink-0">
        <AnimatePresence mode="wait" initial={false}>
          {state === 'form' && (
            <motion.form
              key={step}
              noValidate
              onSubmit={step < 3 ? next : finish}
              className="card !p-5"
              initial={{ opacity: 0, y: still ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: still ? 0 : -8 }}
              transition={{ duration: 0.22 }}
            >
              {step < 3 ? (
                <>
                  <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] mb-3.5">
                    {STEPS[step].title}
                  </h1>

                  {STEPS[step].fields.map(([k, label, type, autoComplete, placeholder]) => {
                    const isPw = type === 'password';
                    return (
                      <Field
                        key={k}
                        className="!mb-2.5"
                        label={label}
                        placeholder={placeholder}
                        type={isPw ? (showPw ? 'text' : 'password') : type}
                        autoComplete={autoComplete}
                        value={d[k]}
                        error={errors[k]}
                        onChange={e => set(k, e.target.value)}
                        suffix={
                          isPw ? (
                            <button
                              type="button"
                              aria-label={showPw ? 'Hide password' : 'Show password'}
                              onClick={() => setShowPw(v => !v)}
                              className="absolute right-2 inset-y-1.5 px-2.5 rounded-lg text-xs font-semibold text-[#475569] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                            >
                              {showPw ? 'Hide' : 'Show'}
                            </button>
                          ) : undefined
                        }
                      />
                    );
                  })}

                  {step === 1 && (
                    <fieldset className="mb-3 relative z-20">
                      <legend className="text-xs font-semibold tracking-tight text-[#475569] mb-1.5">
                        Fleet size
                      </legend>
                      <div className="grid grid-cols-4 gap-2 mb-2">
                        {FLEET_SIZES.map(v => {
                          const selected = d.fleet === v;
                          return (
                            <button
                              key={v}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => set('fleet', v)}
                              className={`relative z-10 pointer-events-auto cursor-pointer rounded-xl border py-2 text-center text-xs font-bold tabular-nums transition-all ${
                                selected
                                  ? 'bg-[#2563EB] text-[#FFFFFF] border-[#2563EB] shadow-[0_6px_14px_-6px_rgba(37,99,235,0.65)]'
                                  : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
                              }`}
                            >
                              {v}
                            </button>
                          );
                        })}
                      </div>

                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        aria-label="Custom fleet size"
                        placeholder="Or enter exact number (e.g. 12)"
                        value={isCustomFleet ? d.fleet : ''}
                        onChange={e => set('fleet', e.target.value)}
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm tabular-nums text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:outline-none ${
                          isCustomFleet
                            ? 'bg-[#FFFFFF] border-[#2563EB] ring-[3px] ring-[#2563EB]/[0.15]'
                            : 'bg-[#F8FAFC] border-[#CBD5E1] hover:border-[#94A3B8] focus:bg-[#FFFFFF] focus:border-[#2563EB] focus:ring-[3px] focus:ring-[#2563EB]/[0.18]'
                        }`}
                      />

                      {errors.fleet && (
                        <p role="alert" className="text-xs font-medium text-[#DC2626] mt-1">
                          {errors.fleet}
                        </p>
                      )}
                    </fieldset>
                  )}

                  <button
                    type="submit"
                    className="btn mt-2 !py-3 !text-sm !font-extrabold !bg-gradient-to-r !from-[#2563EB] !to-[#1D4ED8] !text-white ring-2 ring-[#2563EB]/30 shadow-[0_12px_28px_-8px_rgba(37,99,235,0.75)] hover:ring-[#2563EB]/55"
                    disabled={busy}
                  >
                    {loadingVan !== null
                      ? 'Loading van...'
                      : exitingVan !== null
                        ? 'Driving to convoy...'
                        : 'Load & send to convoy'}
                  </button>
                </>
              ) : (
                <>
                  <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] mb-2">
                    Convoy ready
                  </h1>
                  <p className="text-sm text-[#64748B] mb-5">
                    Click any van on the upper road to edit its details before departing.
                  </p>
                  <button
                    type="submit"
                    className="btn !py-3 !text-sm !font-extrabold !bg-gradient-to-r !from-[#2563EB] !to-[#1D4ED8] !text-white ring-2 ring-[#2563EB]/30 shadow-[0_12px_28px_-8px_rgba(37,99,235,0.75)] hover:ring-[#2563EB]/55"
                  >
                    Submit
                  </button>
                </>
              )}

              <Link
                to="/login"
                className="block text-center text-xs font-medium text-[#475569] mt-3 underline underline-offset-4 hover:text-[#2563EB] transition-colors"
              >
                Back to sign in
              </Link>
            </motion.form>
          )}
        </AnimatePresence>

        {state === 'complete' && (
          <motion.div
            className="text-center card py-8"
            initial={{ opacity: 0, y: still ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] mb-5">
              Registration Complete. Welcome to FleetMind
            </h1>
            <button autoFocus className="btn" onClick={() => nav('/home')}>
              Go to Home
            </button>
          </motion.div>
        )}
      </div>

      {/* ==================== LOWER ROAD: STRAIGHT HORIZONTAL EXIT TO RIGHT ==================== */}
      <section aria-label="Lower loading road" className="w-full max-w-xl mx-auto shrink-0">
        <div className="flex items-center justify-between mb-1 px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Loading &amp; Staging Lane
          </span>
          <span className="text-[10px] font-medium text-[#64748B] tabular-nums">
            {waitingCount === 0 ? 'All vans dispatched' : `${waitingCount} waiting`}
          </span>
        </div>

        <div className="relative flex flex-col">
          {/* Fixed 3-slot left-to-right grid: Van 3 (left), Van 2 (mid), Van 1 (right/front) */}
          <div className="grid grid-cols-3 place-items-end gap-2 sm:gap-4 h-[92px] sm:h-[96px] pt-7 px-2 sm:px-6">
            {[2, 1, 0].map(i => {
              const isWaiting = !done[i];
              const isActive = step === i && state === 'form';
              const isLoading = loadingVan === i;
              const isExiting = exitingVan === i;

              return (
                <div key={`slot-${i}`} className="w-full max-w-[104px] flex items-end justify-center relative">
                  {isWaiting && (
                    <motion.button
                      type="button"
                      disabled={busy || state !== 'form'}
                      onClick={() => open(i)}
                      aria-label={`Select ${STEPS[i].title}`}
                      animate={isExiting && !still ? { x: '110vw' } : { x: 0 }}
                      transition={{ duration: 0.62, ease: [0.35, 0, 0.9, 1] }}
                      className={`relative w-full rounded-xl flex items-end justify-center transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                        isActive
                          ? 'ring-2 ring-[#2563EB] ring-offset-2 ring-offset-[#F8FAFC]'
                          : 'opacity-85 hover:opacity-100 hover:ring-2 hover:ring-[#93C5FD]'
                      }`}
                    >
                      <span
                        className={`absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold shadow-sm ${
                          isActive
                            ? 'bg-[#2563EB] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#475569] border border-[#CBD5E1]'
                        }`}
                      >
                        <span className="sm:hidden">{STEPS[i].shortBadge}</span>
                        <span className="hidden sm:inline">{STEPS[i].badge}</span>
                      </span>

                      <AnimatePresence>
                        {isLoading && !still && (
                          <motion.div
                            className="pointer-events-none absolute -left-7 bottom-0 z-20"
                            initial={{ x: -20, opacity: 0 }}
                            animate={{ x: [-20, 4, 14], opacity: [0, 1, 1] }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.55, ease: 'easeOut' }}
                          >
                            <LoadingWorkerSvg />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <ConvoyVan roll={isExiting && !still} active={isActive} label={String(i + 1)} />
                    </motion.button>
                  )}
                </div>
              );
            })}
          </div>

          <AsphaltRoad />
        </div>
      </section>
    </main>
  );
}
