import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthContext';

const input =
  'w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/20';

/** Demo reset flow. No email is sent: the code is shown on screen and labelled as such. */
export default function ForgotPassword() {
  const { requestReset, confirmReset } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState<string | undefined>();
  const [typed, setTyped] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await requestReset(email);
    setBusy(false);
    if (!res.ok) return setError('No account found with that email.');
    setCode(res.devCode);
    setStep(2);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!typed.trim()) return setError('Enter the 6-digit code.');
    if (pw.length < 8) return setError('Password must be 8+ characters.');
    if (pw !== pw2) return setError('Passwords do not match.');
    setBusy(true);
    const ok = await confirmReset(email, typed, pw);
    setBusy(false);
    if (!ok) return setError('That code is not correct or has expired.');
    setStep(3);
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <Link to="/login" className="mb-5 text-2xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">FleetMind</Link>
      <div className="card w-full max-w-sm !p-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">Reset password</h1>
        <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 mb-4">
          {step === 1 && 'Enter your account email.'}
          {step === 2 && 'Enter the code and choose a new password.'}
          {step === 3 && 'All done.'}
        </p>

        {step === 1 && (
          <form onSubmit={sendCode} noValidate className="space-y-3">
            <label className="block text-xs font-semibold text-[#334155]">Email
              <input className={`${input} mt-1`} type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="demo@fleetmind.io" />
            </label>
            {error && <p role="alert" className="text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">{error}</p>}
            <button type="submit" className="btn" disabled={busy || !email.trim()}>{busy ? 'Checking…' : 'Send reset code'}</button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={save} noValidate className="space-y-3">
            <p className="text-xs rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] px-3 py-2">
              {code ? (
                <><strong>Demo mode:</strong> no email provider is connected, so your code is shown here: <strong className="tabular-nums tracking-widest">{code}</strong>. It expires in 10 minutes.</>
              ) : (
                <>If the account exists, a code was sent to your email. It expires in 10 minutes.</>
              )}
            </p>
            <label className="block text-xs font-semibold text-[#334155]">6-digit code
              <input className={`${input} mt-1 tabular-nums`} inputMode="numeric" maxLength={6} value={typed} onChange={e => setTyped(e.target.value)} />
            </label>
            <label className="block text-xs font-semibold text-[#334155]">New password
              <input className={`${input} mt-1`} type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} />
            </label>
            <label className="block text-xs font-semibold text-[#334155]">Confirm new password
              <input className={`${input} mt-1`} type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} />
            </label>
            {error && <p role="alert" className="text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">{error}</p>}
            <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
          </form>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <p role="status" className="text-sm font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">Password updated. You can sign in now.</p>
            <Link to="/login" className="btn !flex items-center justify-center">Go to Sign in</Link>
          </div>
        )}

        <Link to="/login" className="block text-center text-xs sm:text-sm font-medium text-[#475569] mt-4 underline underline-offset-4 hover:text-[#2563EB]">Back to sign in</Link>
      </div>
    </main>
  );
}
