import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepository } from '../context/RepositoryContext';
import { Mail, Sparkles, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

export const Auth: React.FC = () => {
  const navigate = useNavigate();
  const {
    isSupabaseAvailable,
    signInWithEmail,
    signInWithGoogle,
    switchToDemoMode,
  } = useRepository();

  const [email, setEmail] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [magicLinkSent, setMagicLinkSent] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const { error } = await signInWithEmail(email.trim());
    setIsSubmitting(false);

    if (error) {
      setErrorMessage(error.message);
    } else {
      setMagicLinkSent(true);
    }
  };

  const handleGoogleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    const { error } = await signInWithGoogle();
    setIsSubmitting(false);
    if (error) {
      setErrorMessage(error.message);
    }
  };

  const handleTryDemo = () => {
    switchToDemoMode();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
        {/* App Logo & Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 mx-auto flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg shadow-emerald-500/20">
            ₹
          </div>
          <h1 className="text-xl font-extrabold text-white">Sign In to PocketProof</h1>
          <p className="text-xs text-slate-400">
            Student runway tracking, zero costs, and private split accounting.
          </p>
        </div>

        {/* Demo Mode Instant Access Banner */}
        <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-4 text-center space-y-2.5">
          <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-400">
            <Sparkles size={14} className="animate-pulse" />
            <span>Instant Demo Mode Available</span>
          </div>
          <p className="text-[11px] text-emerald-200/80 leading-relaxed">
            Test the entire app out-of-the-box with pre-seeded student expenses and runway data. No account or network required!
          </p>
          <button
            type="button"
            onClick={handleTryDemo}
            className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-emerald-500/10"
          >
            <span>Explore in Demo Mode</span>
            <ArrowRight size={14} />
          </button>
        </div>

        {/* Error / Success Alerts */}
        {errorMessage && (
          <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {magicLinkSent ? (
          <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 text-center space-y-2">
            <CheckCircle2 size={32} className="text-emerald-400 mx-auto" />
            <h3 className="text-sm font-bold text-white">Magic Link Dispatched!</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              We sent a secure magic sign-in link to <strong className="text-white">{email}</strong>. Check your inbox and click the link to log in.
            </p>
          </div>
        ) : (
          <>
            {isSupabaseAvailable ? (
              <div className="space-y-4">
                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input
                        type="email"
                        placeholder="you@college.edu"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 bg-slate-100 hover:bg-white text-slate-950 text-xs font-bold rounded-xl transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? 'Sending Link...' : 'Send Magic Link'}
                  </button>
                </form>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-slate-800 w-full" />
                  <span className="bg-slate-900 px-2 text-[10px] text-slate-500 uppercase font-semibold">
                    Or
                  </span>
                  <div className="border-t border-slate-800 w-full" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSubmit}
                  disabled={isSubmitting}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.3 9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15.2s.7 5.5 1.9 7.9l3.7-2.9z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23.5c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.3-6.4-5.2L1.9 16.5C3.7 20.2 7.5 23.5 12 23.5z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </div>
            ) : (
              <div className="bg-slate-800/60 border border-slate-800 rounded-2xl p-4 text-center space-y-2">
                <span className="text-xs font-bold text-slate-300 block">Supabase Not Yet Configured</span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  To sync data across devices, add your free Supabase URL and anon key to <code className="text-emerald-400">.env.local</code>. Meanwhile, enjoy the full app in Demo Mode!
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
