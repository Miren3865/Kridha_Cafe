import React, { useState } from 'react';
import { CafeLogo } from '../common/CafeLogo';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { Coffee, Key, Eye, EyeOff, ShieldAlert, Check, X, Lock, LogOut } from 'lucide-react';
import { auth, db } from '../../firebase';
import { updatePassword } from 'firebase/auth';
import { doc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { useCafe } from '../../context/CafeContext';

const hashPassword = async (password: string) => {
  const msgUint8 = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
};

const validatePassword = (pwd: string) => {
  const errors: string[] = [];
  if (pwd.length < 8) errors.push('at least 8 characters');
  if (!/[A-Z]/.test(pwd)) errors.push('one uppercase letter');
  if (!/[a-z]/.test(pwd)) errors.push('one lowercase letter');
  if (!/[0-9]/.test(pwd)) errors.push('one number');
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) errors.push('one special character');
  
  if (errors.length > 0) {
    return 'Password must contain ' + errors.join(', ') + '.';
  }
  return '';
};

const getPasswordStrength = (pwd: string) => {
  let score = 0;
  if (!pwd) return { label: '', color: 'bg-transparent', width: 'w-0' };
  
  if (pwd.length > 5) score += 1;
  if (pwd.length > 7) score += 1;
  if (/[A-Z]/.test(pwd)) score += 1;
  if (/[a-z]/.test(pwd)) score += 1;
  if (/[0-9]/.test(pwd)) score += 1;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) score += 1;
  
  if (score < 3) return { label: 'Weak (Easy to crack)', color: 'bg-rose-500', width: 'w-1/3' };
  if (score < 5) return { label: 'Medium', color: 'bg-amber-500', width: 'w-2/3' };
  return { label: 'Strong', color: 'bg-emerald-500', width: 'w-full' };
};

export const ForcePasswordChangeView: React.FC = () => {
  const { currentUser, clearPasswordChangeFlag, addToast, logout } = useCafe();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationError = validatePassword(newPassword);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (!auth.currentUser || !currentUser) throw new Error('Session expired.');

      const hashedPwd = await hashPassword(newPassword);

      // Check if any user has the same password
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('passwordHash', '==', hashedPwd));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        setError('This password is already in use by another user. Please choose a different password.');
        setLoading(false);
        return;
      }

      await updatePassword(auth.currentUser, newPassword);

      await updateDoc(doc(db, 'users', currentUser.id), {
        requiresPasswordChange: false,
        passwordHash: hashedPwd
      });

      clearPasswordChangeFlag();
      addToast('Password updated successfully!', 'success');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/requires-recent-login' || err.message?.includes('auth/requires-recent-login')) {
        setError('For security reasons, your login session has expired. Please log out and log in again to change your password.');
      } else {
        setError(err.message || 'Failed to update password. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Shown beside the form: the same rules validatePassword checks, ticked as they are met.
  const rules = [
    { label: '8 or more characters', ok: newPassword.length >= 8 },
    { label: 'An uppercase letter', ok: /[A-Z]/.test(newPassword) },
    { label: 'A lowercase letter', ok: /[a-z]/.test(newPassword) },
    { label: 'A number', ok: /[0-9]/.test(newPassword) },
    { label: 'A special character', ok: /[!@#$%^&*(),.?":{}|<>]/.test(newPassword) },
  ];
  const strength = getPasswordStrength(newPassword);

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
              One last step. Pick a password only you know to keep your account safe.
            </p>
            <ul className="mt-7 space-y-2.5">
              {rules.map((r) => (
                <li key={r.label} className="flex items-center gap-2.5 text-sm">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full ring-1 transition-colors ${
                      r.ok ? 'bg-amber-400 ring-amber-300 text-stone-900' : 'bg-white/[0.06] ring-white/15 text-transparent'
                    }`}
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span className={r.ok ? 'text-amber-100' : 'text-[#8fa79b]'}>{r.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#8fa79b]">
            <Coffee className="w-3.5 h-3.5 text-amber-300/80" />
            <span>Fresh every cup</span>
          </div>
        </div>

        {/* Form side */}
        <div className="bg-[#fbf8f1] p-7 sm:p-10 flex flex-col justify-center">
          <div className="md:hidden flex flex-col items-center text-center mb-6">
            <CafeLogo className="w-20 h-20" ring="ring-4 ring-amber-200/80" />
            <p className="mt-3 text-4xl font-display font-semibold text-stone-900">Kridha</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-amber-700 mt-1">Staff portal</p>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
            <Lock className="h-3.5 w-3.5" /> Action required
          </span>
          <h1 className="mt-3 text-3xl text-stone-900">Set a new password</h1>
          <p className="text-sm text-stone-500 mt-1 mb-6">
            Hi <span className="font-semibold text-stone-800">{currentUser?.name}</span>, your account has a temporary password. Choose a new one to continue.
          </p>

          {error && (
            <div className="mb-5 p-3 bg-rose-50 ring-1 ring-rose-200 rounded-xl text-rose-700 text-sm flex items-start space-x-2">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5">New password</label>
              <div className="relative">
                <Key className="w-4 h-4 text-amber-700/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full pl-10 pr-11 py-3 bg-white ring-1 ring-stone-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-stone-900 placeholder:text-stone-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 focus:outline-none"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {newPassword && (
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 bg-stone-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-300 ${strength.color} ${strength.width}`} />
                  </div>
                  <p className={`text-xs font-bold ${strength.color.replace('bg-', 'text-')}`}>{strength.label}</p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5">Confirm new password</label>
              <div className="relative">
                <Key className="w-4 h-4 text-amber-700/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm your new password"
                  className="w-full pl-10 pr-11 py-3 bg-white ring-1 ring-stone-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-stone-900 placeholder:text-stone-400"
                />
                {confirmPassword && (
                  <span className={`absolute right-3.5 top-1/2 -translate-y-1/2 ${confirmPassword === newPassword ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {confirmPassword === newPassword ? <Check className="w-4 h-4" strokeWidth={3} /> : <X className="w-4 h-4" strokeWidth={3} />}
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="kridha-gold btn-interactive w-full mt-3 py-3.5 px-4 font-extrabold rounded-2xl text-sm flex items-center justify-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading && <span className="animate-spin h-4 w-4 border-2 border-stone-900/30 border-t-stone-900 rounded-full" />}
              <Key className="w-4 h-4" />
              <span>{loading ? 'Updating...' : 'Set New Password & Continue'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => logout()}
            className="w-full mt-3 py-3 px-4 flex items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-stone-600 ring-1 ring-stone-200 hover:bg-white hover:text-stone-900 transition-all"
          >
            <LogOut className="w-4 h-4" /> Log out and try again
          </button>
        </div>
      </div>
    </div>
  );
};
