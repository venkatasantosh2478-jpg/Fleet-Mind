import { useAuth } from './AuthContext';
import { Wordmark } from './ui';

export default function HomePlaceholder() {
  const { user, logout } = useAuth();
  return (
    <main className="min-h-screen p-5 sm:p-8 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 w-full max-w-5xl mx-auto">
        <Wordmark />
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-[#475569]">{user?.name}</span>
          <button
            type="button"
            onClick={logout}
            className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-sm transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="card mx-auto max-w-md my-auto text-center !py-16">
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Dashboard coming next</h1>
      </div>
    </main>
  );
}
