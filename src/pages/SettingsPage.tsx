import { useState } from 'react';
import { Download, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useFleet } from '../lib/fleetStore';
import ChangePasswordCard from '../components/ChangePasswordCard';

export default function SettingsPage() {
  const { user } = useAuth();
  const { data, resetSampleData } = useFleet();
  const [shareLocation, setShareLocation] = useState(false);
  const [sharePhone, setSharePhone] = useState(false);
  const [language, setLanguage] = useState('English');
  const [status, setStatus] = useState<string | null>(null);

  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fleetmind-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('JSON backup downloaded.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Settings &amp; Admin</h1>
        <p className="text-sm text-[var(--nt-clay)]">Profile, language, privacy consents, audit history, and backups.</p>
      </div>

      {status && (
        <div role="status" className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] px-4 py-2.5 text-sm font-medium text-[var(--nt-forest)]">
          {status}
        </div>
      )}

      <ChangePasswordCard />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="nt-card p-5 space-y-2.5">
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Profile &amp; Role</h2>
          <p className="text-sm text-[var(--nt-forest)]"><strong>Name:</strong> {user?.name}</p>
          <p className="text-sm text-[var(--nt-forest)]"><strong>Email:</strong> {user?.email}</p>
          <p className="text-sm text-[var(--nt-forest)]"><strong>Company:</strong> {user?.company || 'FleetMind Logistics'}</p>
          <div className="pt-2">
            <label className="text-xs font-semibold text-[var(--nt-clay)]">Preferred Language</label>
            <select className="nt-input mt-1" value={language} onChange={e => setLanguage(e.target.value)}>
              <option>English</option>
              <option>Telugu (తెలుగు)</option>
              <option>Hindi (हिन्दी)</option>
            </select>
          </div>
        </section>

        <section className="nt-card p-5 space-y-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
            Privacy &amp; Consent
          </h2>
          <label className="flex items-start gap-2.5 text-xs text-[var(--nt-forest)] cursor-pointer">
            <input type="checkbox" checked={sharePhone} onChange={e => setSharePhone(e.target.checked)} className="mt-0.5 accent-[#4F6F52]" />
            <span>Allow sharing contact numbers with confirmed buyers/shops after mutual consent.</span>
          </label>
          <label className="flex items-start gap-2.5 text-xs text-[var(--nt-forest)] cursor-pointer">
            <input type="checkbox" checked={shareLocation} onChange={e => setShareLocation(e.target.checked)} className="mt-0.5 accent-[#4F6F52]" />
            <span>Allow live driver location sharing during active shifts only.</span>
          </label>
          <p className="text-[11px] text-[var(--nt-clay)] pt-1">
            Auth status: Demo client-side salted SHA-256 hashes (no plain passwords saved).
          </p>
        </section>
      </div>

      <section className="nt-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[var(--nt-forest)]">Backup &amp; Sample Data</h2>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={downloadBackup} className="nt-btn-sage !text-xs">
            <Download className="h-4 w-4" /> Download JSON Backup
          </button>
          <button
            type="button"
            onClick={() => {
              resetSampleData();
              setStatus('Reset to fresh sample dataset.');
            }}
            className="nt-btn-cream !text-xs"
          >
            <RotateCcw className="h-4 w-4" /> Reset Sample Data
          </button>
        </div>
      </section>
    </div>
  );
}
