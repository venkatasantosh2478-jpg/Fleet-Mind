import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertOctagon, Bolt, Moon, Mic, MicOff, Phone, Route, Truck, Volume2, VolumeX, Wrench, X } from 'lucide-react';
import { AppRole, DEMO_ACCOUNTS, useAuth } from '../AuthContext';
import { useFleet } from '../lib/fleetStore';
import { formatMinutes } from '../lib/checker';
import { ROLE_HOME, canOpen } from '../roles';

type Lang = 'en' | 'te' | 'hi';
const REC_LANG: Record<Lang, string> = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };
const OPENING: Record<Lang, string> = { en: 'Opening', te: 'తెరుస్తున్నాను', hi: 'खोल रहा हूँ' };

const PAGES: { path: string; name: string; keys: string[]; auth: boolean }[] = [
  { path: '/agency', name: 'Agency Console', keys: ['agency', 'expenses', 'expense', 'petrol', 'bills'], auth: true },
  { path: '/sos', name: 'Driver SOS', keys: ['sos', 'emergency', 'help me', 'मदद', 'सहायता', 'సహాయం', 'ఎస్ఓఎస్', 'एसओएस'], auth: true },
  { path: '/mechanics', name: 'Mechanics', keys: ['mechanic', 'repair', 'breakdown', 'garage', 'मैकेनिक', 'మెకానిక్'], auth: true },
  { path: '/home', name: 'Owner Home', keys: ['home', 'dashboard', 'होम', 'హోమ్'], auth: true },
  { path: '/orders', name: 'Orders and Fleet', keys: ['order', 'fleet', 'ऑर्डर', 'ఆర్డర్'], auth: true },
  { path: '/planner', name: 'Route Planner', keys: ['planner', 'route planner', 'checker'], auth: true },
  { path: '/map', name: 'Map and Compare', keys: ['map', 'compare', 'नक्शा', 'మ్యాప్'], auth: true },
  { path: '/driver', name: 'Driver Sheets', keys: ['driver sheet', 'driver home', 'sheets', 'ड्राइवर', 'డ్రైవర్'], auth: true },
  { path: '/disruptions', name: 'Re-Plan', keys: ['re-plan', 'replan', 'disruption'], auth: true },
  { path: '/reports', name: 'Savings and Reports', keys: ['report', 'savings', 'fuel'], auth: true },
  { path: '/market', name: 'Bulk Market', keys: ['market', 'bulk'], auth: true },
  { path: '/community', name: 'Ops and Settlement', keys: ['settlement', 'ops', 'shops', 'shop contact'], auth: true },
  { path: '/hub', name: 'Community Hub', keys: ['community', 'spare part', 'hub'], auth: true },
  { path: '/slots', name: 'Depot Slots', keys: ['slot', 'loading bay'], auth: true },
  { path: '/drivers', name: 'Driver On Demand', keys: ['hire driver', 'driver on demand', 'find driver'], auth: true },
  { path: '/lease', name: 'Truck Lease', keys: ['lease', 'rent truck'], auth: true },
  { path: '/files', name: 'Files', keys: ['files', 'batch', 'vrp'], auth: true },
  { path: '/settings', name: 'Settings', keys: ['setting', 'profile', 'change password'], auth: true },
];

const HELP =
  'Try: "open SOS", "nearest mechanic", "plan today", "read my route", "dark mode", "switch to driver", "call dispatch", "forgot password", "logout".';

export default function VoiceAgent() {
  const nav = useNavigate();
  const loc = useLocation();
  const { user, logout, switchRole } = useAuth();
  const { data, planToday } = useFleet();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>('en');
  const [listening, setListening] = useState(false);
  const [speakOn, setSpeakOn] = useState(true);
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('Tap the mic and speak, or use the quick buttons.');
  const [typed, setTyped] = useState('');
  const recRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const SR = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null; // eslint-disable-line @typescript-eslint/no-explicit-any
  const supported = Boolean(SR);

  useEffect(() => () => { try { recRef.current?.abort(); window.speechSynthesis?.cancel(); } catch { /* ignore */ } }, []);
  useEffect(() => { setOpen(false); }, [loc.pathname]);

  const say = (text: string) => {
    setReply(text);
    if (!speakOn || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = REC_LANG[lang];
      window.speechSynthesis.speak(u);
    } catch { /* ignore */ }
  };

  const go = (path: string, name: string, auth: boolean) => {
    if (auth && !user) { nav('/login'); return say('Please sign in first.'); }
    if (auth && !canOpen(user?.role, path)) return say(`${name} is not available for your role.`);
    nav(path);
    say(`${OPENING[lang]} ${name}`);
  };

  const handle = (raw: string) => {
    const t = raw.toLowerCase().trim();
    if (!t) return;
    setHeard(raw);

    if (/(forgot|reset).*(password)|पासवर्ड भूल|పాస్‌వర్డ్ మర్చిపో/.test(t)) return go('/forgot-password', 'Reset password', false);
    if (/log ?out|sign out/.test(t)) { logout(); nav('/login'); return say('You are logged out.'); }
    if (/create account|sign ?up|register/.test(t)) return go('/signup', 'Create account', false);
    if (/(sign in|log ?in)/.test(t)) return user ? say('You are already signed in.') : go('/login', 'Sign in', false);
    const role = t.match(/(?:switch|change)(?: role)?(?: to)? (dealer|owner|driver|user|admin|agency)/);
    if (role) {
      if (!user) return say('Please sign in first.');
      const map: Record<string, AppRole> = { dealer: 'owner', owner: 'owner', driver: 'driver', user: 'shop', admin: 'admin', agency: 'agency' };
      const r = map[role[1]];
      void switchRole(r).then(() => nav(ROLE_HOME[r]));
      return say(`Switched to ${DEMO_ACCOUNTS[r].label}.`);
    }
    if (/plan (today|my day|routes)/.test(t)) {
      if (!user) return say('Please sign in first.');
      const res = planToday();
      nav('/planner');
      return say(`Planned ${res.routes} routes. Checker ${res.passed ? 'passed' : 'failed'}.`);
    }
    if (/dark|forest/.test(t)) { window.dispatchEvent(new CustomEvent('fm-theme', { detail: 'dark' })); return say('Dark mode on.'); }
    if (/light mode|natural light|bright/.test(t)) { window.dispatchEvent(new CustomEvent('fm-theme', { detail: 'light' })); return say('Light mode on.'); }
    if (/call (dispatch|control|office)/.test(t)) { say('Calling dispatch.'); window.location.href = 'tel:+919848000112'; return; }
    if (/(my route|next stop|read (my )?route)/.test(t)) {
      const r = data.latestPlan?.routes[0];
      if (!r) return say('No route is planned yet. Say plan today first.');
      const stops = r.stops.slice(0, 3).map((s, i) => `${i + 1}, ${s.shopName} at ${formatMinutes(s.arrivalMinutes)}`).join('. ');
      return say(`Van ${r.vanCode}, ${r.stops.length} stops. ${stops}.`);
    }
    if (/help|commands|what can you do/.test(t) && !/help me/.test(t)) return say(HELP);

    const hit = PAGES.find(p => p.keys.some(k => t.includes(k)));
    if (hit) {
      if (hit.path === '/sos') { go(hit.path, hit.name, hit.auth); setTimeout(() => say('SOS opened. Pick the type and tap send to confirm. I will not send an alert by voice.'), 900); return; }
      return go(hit.path, hit.name, hit.auth);
    }
    say(`Sorry, I did not understand "${raw}". ${HELP}`);
  };

  const listen = () => {
    if (!supported) return say('Voice is not supported in this browser. Type a command instead.');
    if (listening) { recRef.current?.stop(); return; }
    try {
      const rec = new SR();
      rec.lang = REC_LANG[lang];
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        const r = e.results[e.results.length - 1];
        setHeard(r[0].transcript);
        if (r.isFinal) handle(r[0].transcript);
      };
      rec.onerror = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        setListening(false);
        say(e.error === 'not-allowed' ? 'Microphone permission is blocked. Allow it in the browser, or type a command.' : e.error === 'no-speech' ? 'I did not hear anything. Try again.' : `Voice error: ${e.error}`);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      window.speechSynthesis?.cancel();
      rec.start();
      setListening(true);
      setHeard('');
    } catch {
      setListening(false);
      say('Could not start the microphone.');
    }
  };

  const quick: { label: string; icon: typeof Mic; cls: string; run: () => void }[] = [
    { label: 'SOS', icon: AlertOctagon, cls: 'bg-[#dc2626] text-white', run: () => handle('open sos') },
    { label: 'Mechanic', icon: Wrench, cls: 'bg-[#E88D55] text-[#2b1606]', run: () => handle('nearest mechanic') },
    { label: 'Call dispatch', icon: Phone, cls: 'bg-[#16a34a] text-white', run: () => handle('call dispatch') },
    { label: 'Plan today', icon: Route, cls: 'bg-[#2F3E2F] text-white', run: () => handle('plan today') },
    { label: 'My route', icon: Truck, cls: 'bg-[#4F6F52] text-white', run: () => handle('read my route') },
    { label: 'Dark mode', icon: Moon, cls: 'bg-[#334155] text-white', run: () => handle('dark mode') },
  ];

  return (
    <>
      {open && (
        <section role="dialog" aria-label="Voice assistant and quick actions" className="fixed z-[60] left-3 right-3 sm:left-auto sm:w-96 bottom-40 lg:bottom-24 rounded-2xl border border-white/60 bg-white/95 text-slate-900 shadow-2xl backdrop-blur-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-extrabold text-sm flex items-center gap-1.5"><Bolt className="h-4 w-4 text-[#E88D55]" /> Voice &amp; Quick Actions</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="p-1 rounded-lg hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={listen} aria-pressed={listening} className={`flex-1 rounded-xl py-3 font-bold text-sm flex items-center justify-center gap-2 ${listening ? 'bg-[#dc2626] text-white animate-pulse' : 'bg-[#E88D55] text-[#2b1606]'}`}>
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? 'Listening… tap to stop' : 'Tap & speak'}
            </button>
            <select aria-label="Voice language" value={lang} onChange={e => setLang(e.target.value as Lang)} className="rounded-xl border border-slate-300 bg-white px-2 py-3 text-xs font-semibold">
              <option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option>
            </select>
            <button type="button" onClick={() => { setSpeakOn(v => !v); window.speechSynthesis?.cancel(); }} aria-label={speakOn ? 'Mute voice replies' : 'Unmute voice replies'} className="rounded-xl border border-slate-300 p-3">
              {speakOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>

          {!supported && <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">This browser has no speech recognition (try Chrome or Edge). Typing and buttons still work.</p>}
          {heard && <p className="text-xs text-slate-500">Heard: “{heard}”</p>}
          <p role="status" aria-live="polite" className="text-sm font-semibold rounded-xl bg-slate-100 px-3 py-2">{reply}</p>

          <form onSubmit={e => { e.preventDefault(); handle(typed); setTyped(''); }} className="flex gap-2">
            <input aria-label="Type a command" value={typed} onChange={e => setTyped(e.target.value)} placeholder='Type e.g. "open planner"' className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <button type="submit" className="rounded-xl bg-[#2F3E2F] text-white text-xs font-bold px-3">Go</button>
          </form>

          <div className="grid grid-cols-3 gap-2">
            {quick.map(({ label, icon: Icon, cls, run }) => (
              <button key={label} type="button" onClick={run} className={`rounded-xl py-2.5 px-1 text-[11px] font-bold flex flex-col items-center gap-1 ${cls}`}>
                <Icon className="h-4 w-4" />{label}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500">Telugu and Hindi support a smaller set of keywords. Voice never sends an SOS by itself.</p>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-label="Open voice assistant and quick actions"
        aria-expanded={open}
        className="fixed z-[60] right-4 bottom-24 lg:bottom-6 h-14 w-14 rounded-full bg-gradient-to-br from-[#F4A261] to-[#E88D55] text-[#2b1606] shadow-[0_10px_28px_-6px_rgba(232,141,85,0.8)] flex items-center justify-center hover:scale-105 transition-transform focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
      >
        <Mic className="h-6 w-6" />
      </button>
    </>
  );
}
