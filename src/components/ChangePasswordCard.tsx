import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../AuthContext';

export default function ChangePasswordCard() {
  const { user, changePassword } = useAuth();
  const [oldPw, setOldPw] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (pw.length < 8) return setMsg({ ok: false, text: 'New password must be 8+ characters.' });
    if (pw !== pw2) return setMsg({ ok: false, text: 'New passwords do not match.' });
    const ok = await changePassword(user.email, oldPw, pw);
    setMsg(ok ? { ok: true, text: 'Password changed for this browser session.' } : { ok: false, text: 'Current password is incorrect.' });
    if (ok) { setOldPw(''); setPw(''); setPw2(''); }
  };

  return (
    <form onSubmit={submit} className="nt-card p-5 space-y-2.5">
      <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2"><KeyRound className="h-4 w-4 text-[var(--nt-sage)]" /> Change password</h2>
      <input aria-label="Current password" type="password" autoComplete="current-password" className="nt-input" placeholder="Current password" value={oldPw} onChange={e => setOldPw(e.target.value)} />
      <input aria-label="New password" type="password" autoComplete="new-password" className="nt-input" placeholder="New password (8+ characters)" value={pw} onChange={e => setPw(e.target.value)} />
      <input aria-label="Confirm new password" type="password" autoComplete="new-password" className="nt-input" placeholder="Confirm new password" value={pw2} onChange={e => setPw2(e.target.value)} />
      {msg && <p role="status" className={`text-xs font-semibold ${msg.ok ? 'text-[var(--nt-sage)]' : 'text-[var(--nt-error)]'}`}>{msg.text}</p>}
      <button type="submit" className="nt-btn-sage !text-xs">Update password</button>
      <p className="text-[11px] text-[var(--nt-clay)]">Demo auth: stored salted + hashed in this session only.</p>
    </form>
  );
}
