import React, { useState } from 'react';
import { CafeLogo } from '../common/CafeLogo';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { Coffee, LogIn, Key, Mail, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../firebase';
import { readStaffRecord } from '../../services/auth';
import { useCafe } from '../../context/CafeContext';

export const LoginView: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { addToast } = useCafe();

  const getFriendlyError = (code: string) => {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        return 'Invalid email or password. Please try again.';
      case 'auth/too-many-requests':
        return 'Too many failed attempts. Please try again later.';
      case 'auth/user-disabled':
      case 'custom/user-inactive':
        return 'Your account has been disabled. Contact admin.';
      case 'custom/cook-disabled':
        return 'Cook / Kitchen login has been disabled. Please contact admin.';
      case 'auth/network-request-failed':
        return 'No internet. Please connect and try again.';
      default:
        return 'An unexpected error occurred during login.';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Sign in directly with Firebase
      const cred = await signInWithEmailAndPassword(auth, email, password);
      
      // Immediately check Firestore status
      // (no answer is not a failed login: CafeContext keeps asking and then opens the app)
      const userData = await readStaffRecord(cred.user).catch(() => null);

      if (userData) {
        if (userData.status === 'inactive' || (userData.role as string) === 'cook') {
          const { signOut } = await import('firebase/auth');
          await signOut(auth);
          throw { code: (userData.role as string) === 'cook' ? 'custom/cook-disabled' : 'custom/user-inactive' };
        }
      }

      // If active, CafeContext's onAuthStateChanged will handle the rest
      addToast('Successfully logged in!', 'success');
    } catch (err: any) {
      console.error(err);
      setError(getFriendlyError(err.code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen kridha-night relative overflow-hidden flex items-center justify-center p-4 sm:p-8 text-stone-800">
      <LanguageSwitch className="!absolute right-4 top-4 z-10" />
      {/* soft gold and green lights behind the card */}
      <span className="pointer-events-none absolute -top-32 -right-24 w-96 h-96 rounded-full bg-amber-400/20 blur-3xl" />
      <span className="pointer-events-none absolute -bottom-40 -left-24 w-[28rem] h-[28rem] rounded-full bg-emerald-500/15 blur-3xl" />

      <div className="relative w-full max-w-4xl grid md:grid-cols-[1.05fr_1fr] rounded-[2rem] overflow-hidden shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] ring-1 ring-white/10 animate-modal-spring">
        {/* Brand side */}
        <div className="relative hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-[#1d3a2b] via-[#14251f] to-[#0e1c15] text-white overflow-hidden">
          <span className="pointer-events-none absolute -right-20 -top-20 w-72 h-72 rounded-full border border-amber-300/15" />
          <span className="pointer-events-none absolute -right-8 -top-8 w-48 h-48 rounded-full border border-amber-300/20" />
          <div className="flex items-center gap-3">
            <CafeLogo className="w-12 h-12" ring="ring-2 ring-amber-300/60" />
            <span className="text-[10px] font-bold uppercase tracking-[0.35em] text-amber-200/80">Staff portal</span>
          </div>
          <div className="relative">
            <p className="kridha-wordmark text-6xl leading-none">Kridha</p>
            <p className="mt-3 text-sm text-[#b9c9bf] leading-relaxed max-w-xs">
              Orders, tables, kitchen and the counter, all in one place for the Kridha team.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {['Shakes', 'Coffee', 'Snacks'].map((t) => (
                <span key={t} className="px-3 py-1 rounded-full bg-white/[0.07] ring-1 ring-white/10 text-[11px] font-bold tracking-wide text-amber-100/90">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#8fa79b]">
            <Coffee className="w-3.5 h-3.5 text-amber-300/80" />
            <span>Fresh every cup</span>
          </div>
        </div>

        {/* Sign-in side */}
        <div className="bg-[#fbf8f1] p-7 sm:p-10 flex flex-col justify-center">
          <div className="md:hidden flex flex-col items-center text-center mb-7">
            <CafeLogo className="w-20 h-20" ring="ring-4 ring-amber-200/80" />
            <p className="mt-3 text-4xl font-display font-semibold text-stone-900">Kridha</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-amber-700 mt-1">Staff portal</p>
          </div>

          <h1 className="hidden md:block text-3xl text-stone-900">Welcome back</h1>
          <p className="hidden md:block text-sm text-stone-500 mt-1 mb-7">Sign in to start your shift.</p>

          {error && (
            <div role="alert" className="mb-5 p-3 bg-rose-50 ring-1 ring-rose-200 rounded-xl text-rose-700 text-sm flex items-start space-x-2">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-amber-700/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full pl-10 pr-3 py-3.5 bg-white ring-1 ring-stone-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-stone-900 placeholder:text-stone-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5">Password</label>
              <div className="relative">
                <Key className="w-4 h-4 text-amber-700/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-12 py-3.5 bg-white ring-1 ring-stone-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-stone-900 placeholder:text-stone-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-stone-500 hover:text-stone-800"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="kridha-gold btn-interactive w-full mt-3 py-3.5 px-4 font-extrabold rounded-2xl text-sm flex items-center justify-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading && <span className="animate-spin h-4 w-4 border-2 border-stone-900/30 border-t-stone-900 rounded-full" />}
              {!loading && <LogIn className="w-4 h-4" />}
              <span>{loading ? 'Authenticating...' : 'Log In to Café System'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
