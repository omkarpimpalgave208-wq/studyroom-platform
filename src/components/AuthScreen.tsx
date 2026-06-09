import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Lock, Mail, User, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';

export const AuthScreen: React.FC = () => {
  const { signInWithGoogle, loginWithEmail, registerWithEmail, forgotPassword } = useAuth();
  
  const [isLogin, setIsLogin] = useState(true);
  const [isForgot, setIsForgot] = useState(false);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (isForgot) {
        if (!email.trim()) {
          throw new Error('Please enter your email address.');
        }
        await forgotPassword(email.trim());
        setInfo('A password reset link has been dispatched to your email address.');
        setEmail('');
        setIsForgot(false);
      } else if (isLogin) {
        if (!email.trim() || !password) {
          throw new Error('Please complete both email and password.');
        }
        await loginWithEmail(email.trim(), password);
      } else {
        if (!email.trim() || !password || !fullName.trim() || !username.trim()) {
          throw new Error('Please pack all fields to register.');
        }
        if (password.length < 6) {
          throw new Error('Password must contain at least 6 characters.');
        }
        if (username.length < 3) {
          throw new Error('Username must contain at least 3 characters.');
        }
        await registerWithEmail(
          email.trim(),
          password,
          fullName.trim(),
          username.trim().toLowerCase()
        );
        setInfo('Registration successful! Please check your email inbox to verify your account.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Access request was unsuccessful. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed Google verification.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f9fafb] px-4">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-xl shadow-sm p-8 relative overflow-hidden">
        {/* Subtle decorative banner */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-blue-600" />

        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center p-2.5 bg-blue-50 text-blue-600 rounded-lg mb-3">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">StudyRoom</h1>
          <p className="text-sm text-gray-500 mt-1">
            {isForgot
              ? 'Reset your student credentials'
              : isLogin
              ? 'Enter your learning catalog'
              : 'Create your scholarly portal'}
          </p>
        </div>

        {/* Feedback Alerts */}
        {error && (
          <div className="mb-4 p-3.5 bg-red-50 border border-red-100 text-red-700 text-sm rounded-lg">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 p-3.5 bg-green-50 border border-green-100 text-green-700 text-sm rounded-lg">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && !isForgot && (
            <>
              <div>
                <label className="block text-xs font-medium text-gray-600 uppercase tracking-wider mb-1.5ID">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Marie Curie"
                    className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 uppercase tracking-wider mb-1.5ID">
                  Scholarly Username
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-mono">@</span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="curie1867"
                    className="w-full pl-8 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-600 uppercase tracking-wider mb-1.5ID">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="curie@college.edu"
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
          </div>

          {!isForgot && (
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-medium text-gray-600 uppercase tracking-wider">
                  Password
                </label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgot(true);
                      setError(null);
                      setInfo(null);
                    }}
                    className="text-xs text-blue-600 hover:underline hover:text-blue-700 transition"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>
                  {isForgot ? 'Send Link' : isLogin ? 'Access Workspace' : 'Begin Studying'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {!isForgot && (
          <div className="mt-6">
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-3 text-gray-400 tracking-wider">Or continue with</span>
              </div>
            </div>

            <button
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2.5 py-2 px-4 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 rounded-lg transition-colors cursor-pointer shadow-sm disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" width="24" height="24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22-.03-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Verify with Google</span>
            </button>
          </div>
        )}

        <div className="mt-8 text-center text-xs text-gray-500">
          {isForgot ? (
            <button
              onClick={() => {
                setIsForgot(false);
                setIsLogin(true);
                setError(null);
                setInfo(null);
              }}
              className="text-blue-600 hover:underline hover:text-blue-700 transition"
            >
              Back to login catalog
            </button>
          ) : isLogin ? (
            <span>
              Don't have a workspace?{' '}
              <button
                onClick={() => {
                  setIsLogin(false);
                  setError(null);
                  setInfo(null);
                }}
                className="text-blue-600 font-medium hover:underline hover:text-blue-700 transition"
              >
                Sign up free
              </button>
            </span>
          ) : (
            <span>
              Already studying?{' '}
              <button
                onClick={() => {
                  setIsLogin(true);
                  setError(null);
                  setInfo(null);
                }}
                className="text-blue-600 font-medium hover:underline hover:text-blue-700 transition"
              >
                Sign in here
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
