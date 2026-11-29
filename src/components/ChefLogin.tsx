import React, { useState } from 'react';
import { ChefHat, Lock, User, AlertCircle, ArrowRight } from 'lucide-react';
import { chefLogin } from '../api/client';
import { ChefUser } from '../types/foody';

interface ChefLoginProps {
  onLoginSuccess: (chef: ChefUser) => void;
  onNavigateHome?: () => void;
}

export const ChefLogin: React.FC<ChefLoginProps> = ({ onLoginSuccess, onNavigateHome }) => {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameOrEmail.trim() || !password.trim()) {
      setErrorMsg('Please enter both username/email and password');
      return;
    }
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await chefLogin(usernameOrEmail.trim(), password);
      onLoginSuccess(res.chef);
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid chef credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900 flex flex-col justify-between selection:bg-amber-500 selection:text-stone-950 overflow-x-hidden w-full">
      {/* Top Bar - Clean Light Theme */}
      <header className="border-b border-stone-200/90 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 flex items-center justify-between w-full shadow-2xs">
        <div className="flex items-center space-x-3">
          <img
            src="/assets/restaurant/image_4d0e4080.png"
            alt="FOODY"
            className="w-9 h-9 object-contain"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-black text-amber-500 text-lg leading-none">
                FOODY
              </span>
              <span className="font-display font-black text-stone-900 text-lg leading-none">
                KITCHEN
              </span>
            </div>
            <p className="text-[10px] uppercase font-bold tracking-widest text-amber-600 mt-0.5">
              Kitchen Display System (KDS)
            </p>
          </div>
        </div>

        {onNavigateHome && (
          <button
            onClick={onNavigateHome}
            className="text-xs font-bold text-stone-700 hover:text-stone-950 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            ← Customer Menu
          </button>
        )}
      </header>

      {/* Center Card - Mobile-Optimized One-View Layout */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-6 w-full max-w-full">
        <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200/90 shadow-xl shadow-stone-200/60 p-5 sm:p-8 relative overflow-hidden">
          {/* Subtle warm accent glow */}
          <div className="absolute -top-16 -right-16 w-44 h-44 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-44 h-44 bg-orange-400/10 rounded-full blur-3xl pointer-events-none" />

          <div className="text-center mb-6 relative">
            <div className="flex items-center justify-center gap-2 mb-3">
              <img
                src="/assets/restaurant/image_4d0e4080.png"
                alt="FOODY"
                className="w-12 h-12 object-contain"
              />
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 text-stone-950 flex items-center justify-center shadow-md shadow-amber-500/25">
                <ChefHat className="w-6 h-6 text-stone-950 stroke-[2.2]" />
              </div>
            </div>
            <h2 className="text-2xl font-black text-stone-900 font-display tracking-tight">
              Chef Station Login
            </h2>
            <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto">
              Real-time synchronization with Customer orders & Admin station.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="flex items-center space-x-2 text-rose-800 bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                Chef Username or Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder="Enter chef username or email"
                  className="w-full pl-10 pr-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 placeholder-stone-400 focus:outline-hidden focus:border-amber-500 focus:bg-white focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter station password"
                  className="w-full pl-10 pr-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 placeholder-stone-400 focus:outline-hidden focus:border-amber-500 focus:bg-white focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-stone-950 font-black text-sm rounded-xl shadow-md shadow-amber-500/20 active:scale-98 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? 'Authenticating...' : 'Enter Kitchen Station'}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </form>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-4 text-xs text-stone-500 border-t border-stone-200 bg-white">
        FOODY Restaurant System • Kitchen Display Station • Real-Time Cloud Sync
      </footer>
    </div>
  );
};
