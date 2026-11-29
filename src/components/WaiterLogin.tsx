import React, { useState } from 'react';
import {
  UtensilsCrossed,
  KeyRound,
  User,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Home,
} from 'lucide-react';
import { waiterLogin } from '../api/client';
import { WaiterUser } from '../types/foody';

interface WaiterLoginProps {
  onLoginSuccess: (waiter: WaiterUser) => void;
  onNavigateHome: () => void;
}

export const WaiterLogin: React.FC<WaiterLoginProps> = ({
  onLoginSuccess,
  onNavigateHome,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorMessage('Please enter both username and password');
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await waiterLogin(username.trim(), password.trim());
      if (res.success && res.waiter) {
        onLoginSuccess(res.waiter);
      } else {
        setErrorMessage('Authentication failed');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid waiter credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-900 flex flex-col justify-between p-4 sm:p-6 text-stone-100">
      {/* Top Bar */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between">
        <button
          onClick={onNavigateHome}
          className="flex items-center gap-2 text-xs font-bold text-stone-400 hover:text-white transition-colors cursor-pointer py-2 px-3 rounded-xl bg-stone-800/80 hover:bg-stone-800 border border-stone-700/60"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Customer Menu</span>
        </button>

        <span className="text-[11px] font-mono tracking-wider uppercase px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">
          Waitstaff Station
        </span>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md mx-auto my-auto">
        <div className="bg-stone-850 rounded-3xl border border-stone-700/80 shadow-2xl p-6 sm:p-8 backdrop-blur-xl relative overflow-hidden">
          {/* Subtle Accent Glow */}
          <div className="absolute -top-16 -right-16 w-36 h-36 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black mx-auto mb-3 shadow-lg shadow-amber-500/20">
              <UtensilsCrossed className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-display font-black tracking-tight text-white">
              FOODY Waiter Station
            </h1>
            <p className="text-xs text-stone-400 mt-1">
              Table Delivery & Serving Management Terminal
            </p>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <p className="leading-tight font-medium">{errorMessage}</p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1.5">
                Waiter Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter waiter username"
                  required
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1.5">
                PIN / Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter waiter password"
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-4 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-hidden focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm tracking-wide transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                  <span>Logging into Station...</span>
                </>
              ) : (
                <>
                  <span>Sign In as Waiter</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Footer Info */}
      <div className="w-full max-w-md mx-auto text-center py-2 text-xs text-stone-500 flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
        <span>FOODY Commercial Staff Security Architecture</span>
      </div>
    </div>
  );
};
