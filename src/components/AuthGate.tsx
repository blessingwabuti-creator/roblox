import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from 'lucide-react';
import { MAP_LIST } from '../../shared/maps.ts';
import { SobloxLogo } from './SobloxLogo.tsx';
import type { AuthResult } from '../authApi.ts';

interface AuthGateProps {
  onRegister: (input: { username: string; passcode: string; displayName?: string }) => Promise<AuthResult>;
  onLogin: (input: { username: string; passcode: string }) => Promise<AuthResult>;
  externalError?: string | null;
}

export function AuthGate({ onRegister, onLogin, externalError }: AuthGateProps) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: 'signup' | 'login') => {
    setMode(next);
    setError(null);
    setConfirmPasscode('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedUser = username.trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanedUser)) {
      setError('Username must be 3 to 20 letters, numbers, or underscores (_).');
      return;
    }
    if (passcode.length < 4 || passcode.length > 32) {
      setError('Passcode must be 4 to 32 characters long.');
      return;
    }
    if (mode === 'signup' && passcode !== confirmPasscode) {
      setError('Your passcodes do not match. Please type them the same way.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await onRegister({
          username: cleanedUser,
          passcode,
          displayName: displayName.trim() || cleanedUser,
        });
      } else {
        await onLogin({ username: cleanedUser, passcode });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const shownError = error || externalError;
  const collageGames = [...MAP_LIST, ...MAP_LIST.slice(0, 3)];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0f172a] p-4 sm:p-6">
      {/* Mosaic backdrop of Blox worlds */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -inset-8 grid grid-cols-2 gap-3 opacity-35 sm:grid-cols-3 lg:grid-cols-4"
        style={{ transform: 'rotate(-6deg) scale(1.08)' }}
      >
        {collageGames.map((game, idx) => (
          <div
            key={`${game.id}-${idx}`}
            className="aspect-video overflow-hidden rounded-2xl bg-slate-800 shadow-lg"
          >
            <img
              src={game.thumbnail}
              alt=""
              className="h-full w-full object-cover"
              loading="eager"
            />
          </div>
        ))}
      </div>

      {/* High-contrast dark overlay */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-slate-950/65" />

      {/* Main Blox Sign Up / Log In Card */}
      <div className="relative my-auto w-full max-w-md rounded-3xl border border-white/15 bg-white p-6 text-[#191b1d] shadow-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2.5 text-[#191b1d]">
            <SobloxLogo size={36} className="text-[#191b1d]" />
            <span className="font-display text-4xl font-black tracking-tight uppercase">
              Blox
            </span>
          </div>
          <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight text-[#191b1d]">
            {mode === 'signup' ? 'Create Your Blox Account' : 'Log In to Blox'}
          </h1>
          <p className="mt-1.5 text-sm text-[#606162]">
            {mode === 'signup'
              ? 'Pick a username and secret passcode to protect your NBucks.'
              : 'Enter your username and passcode to unlock your account.'}
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-[#f2f4f5] p-1">
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`rounded-lg py-2 text-xs font-bold transition-colors ${
              mode === 'signup'
                ? 'bg-white text-[#191b1d] shadow-sm'
                : 'text-[#606162] hover:text-[#191b1d]'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-lg py-2 text-xs font-bold transition-colors ${
              mode === 'login'
                ? 'bg-white text-[#191b1d] shadow-sm'
                : 'text-[#606162] hover:text-[#191b1d]'
            }`}
          >
            Log In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" autoComplete="on">
          {/* Username */}
          <div>
            <label htmlFor="blox-username" className="mb-1 block text-xs font-bold text-[#393b3d]">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#606162]" />
              <input
                id="blox-username"
                name="username"
                type="text"
                autoComplete="username"
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                placeholder="CoolBuilder99"
                required
                className="w-full rounded-xl border border-[#d6d8db] bg-[#f8f9fa] py-2.5 pr-3 pl-9 text-sm font-semibold text-[#191b1d] outline-none placeholder:text-[#9ea0a3] focus:border-[#191b1d] focus:bg-white"
              />
            </div>
            {mode === 'signup' && (
              <p className="mt-1 text-[11px] text-[#606162]">
                3–20 letters, numbers, or _ {username ? `(shown as @${username})` : ''}
              </p>
            )}
          </div>

          {/* Display Name (optional on Sign Up) */}
          {mode === 'signup' && (
            <div>
              <label htmlFor="blox-display-name" className="mb-1 block text-xs font-bold text-[#393b3d]">
                Display Name <span className="font-normal text-[#606162]">(optional)</span>
              </label>
              <input
                id="blox-display-name"
                name="displayName"
                type="text"
                maxLength={18}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="What friends see in games"
                className="w-full rounded-xl border border-[#d6d8db] bg-[#f8f9fa] px-3 py-2.5 text-sm font-semibold text-[#191b1d] outline-none placeholder:text-[#9ea0a3] focus:border-[#191b1d] focus:bg-white"
              />
            </div>
          )}

          {/* Passcode */}
          <div>
            <label htmlFor="blox-passcode" className="mb-1 block text-xs font-bold text-[#393b3d]">
              Secret Passcode
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#606162]" />
              <input
                id="blox-passcode"
                name="password"
                type={showPasscode ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={4}
                maxLength={32}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={mode === 'signup' ? 'Make a secret passcode (4+ chars)' : 'Enter your passcode'}
                required
                className="w-full rounded-xl border border-[#d6d8db] bg-[#f8f9fa] py-2.5 pr-10 pl-9 text-sm font-semibold text-[#191b1d] outline-none placeholder:text-[#9ea0a3] focus:border-[#191b1d] focus:bg-white"
              />
              <button
                type="button"
                aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                onClick={() => setShowPasscode((v) => !v)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#606162] hover:text-[#191b1d]"
              >
                {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Confirm Passcode */}
          {mode === 'signup' && (
            <div>
              <label htmlFor="blox-confirm-passcode" className="mb-1 block text-xs font-bold text-[#393b3d]">
                Confirm Passcode
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#606162]" />
                <input
                  id="blox-confirm-passcode"
                  name="confirmPassword"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={4}
                  maxLength={32}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Type your passcode again"
                  required
                  className="w-full rounded-xl border border-[#d6d8db] bg-[#f8f9fa] py-2.5 pr-3 pl-9 text-sm font-semibold text-[#191b1d] outline-none placeholder:text-[#9ea0a3] focus:border-[#191b1d] focus:bg-white"
                />
              </div>
            </div>
          )}

          {shownError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
            >
              {shownError}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00b06f] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#009960] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{mode === 'signup' ? 'Creating account...' : 'Logging in...'}</span>
              </>
            ) : (
              <span>{mode === 'signup' ? 'Create Free Account' : 'Log In'}</span>
            )}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-[#606162]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00b06f]" />
          <span>Your passcode locks your NBucks so nobody else can take them.</span>
        </div>
      </div>
    </div>
  );
}
