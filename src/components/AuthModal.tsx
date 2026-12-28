import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react';

export interface AuthHandlers {
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (name: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  console.error('[Cravio Auth Error]', code || 'unknown-code', error);

  switch (code) {
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'this domain';
      return `Sign-in is not authorized on "${host}" yet. An admin must add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    case 'auth/invalid-api-key':
      return 'Invalid Firebase API key. Please verify that apiKey in firebase-applet-config.json matches your Firebase project.';
    case 'auth/internal-error':
      return 'Authentication service encountered an internal error. Check your Firebase project configuration and try again.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'This sign-in method is not supported in your current browser environment. Try opening the site in a standard browser tab (HTTPS).';
    case 'auth/web-storage-unsupported':
      return 'Your browser has blocked or disabled web storage (cookies/localStorage), which is required to sign in. Enable storage and try again.';
    case 'auth/operation-not-allowed':
      return 'Email & password sign-in is not enabled yet in Firebase Console. Use Google sign-in for now, or enable Email/Password under Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Check your details or reset your password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Choose a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Allow pop-ups for this site or sign in with email.';
    case 'auth/account-exists-with-different-credential':
      return 'This email is already linked to another sign-in method. Try signing in with Google.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    default: {
      const cleaned =
        error instanceof Error && error.message
          ? error.message
              .replace(/^Firebase:\s*/i, '')
              .replace(/\s*\(auth\/[^)]+\)\.?/i, '')
              .trim()
          : '';
      if (cleaned && !/^error\.?$/i.test(cleaned)) {
        return cleaned;
      }
      return code
        ? `Could not complete sign-in (${code}). Please try again.`
        : 'Could not complete sign-in. Please try again.';
    }
  }
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface AuthPanelProps extends AuthHandlers {
  onSuccess?: () => void;
  onContinueAsGuest?: () => void;
  heading?: string;
  subheading?: string;
  compact?: boolean;
}

export function AuthPanel({
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  onSuccess,
  onContinueAsGuest,
  heading = 'Sign in to Cravio',
  subheading = 'Choose Google or email to place orders, save Nyeri addresses, and track deliveries.',
  compact = false,
}: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setBusy('google');
    try {
      await onGoogleSignIn();
      onSuccess?.();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy('email');
    try {
      if (mode === 'reset') {
        await onResetPassword(trimmedEmail);
        setNotice(`Password reset link sent to ${trimmedEmail}. Check your inbox and spam folder.`);
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Choose a password with at least 6 characters.');
          return;
        }
        await onEmailSignUp(name.trim(), trimmedEmail, password);
        setNotice(
          `Account created! We sent a verification link to ${trimmedEmail}. Verify your email to place orders and save addresses.`,
        );
        onSuccess?.();
      } else {
        if (!password) {
          setError('Please enter your password.');
          return;
        }
        await onEmailSignIn(trimmedEmail, password);
        onSuccess?.();
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <div className="text-center">
        <h2 className="font-display text-2xl font-semibold text-[#171614]">{heading}</h2>
        <p className="mt-1.5 text-sm text-[#5C5852] max-w-md mx-auto leading-relaxed">
          {subheading}
        </p>
      </div>

      {/* Primary Option 1: Google Sign-In */}
      <button
        type="button"
        disabled={busy !== null}
        onClick={handleGoogle}
        className="w-full min-h-[46px] px-4 rounded-lg border border-[#E5E1D8] bg-white text-[#171614] text-sm font-medium hover:bg-[#F2EFEA] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
      >
        <GoogleIcon />
        <span>{busy === 'google' ? 'Opening Google...' : 'Continue with Google'}</span>
      </button>

      <div className="flex items-center gap-3 text-xs text-[#807A71]">
        <span className="flex-1 h-px bg-[#E5E1D8]" />
        <span>or use email</span>
        <span className="flex-1 h-px bg-[#E5E1D8]" />
      </div>

      {/* Primary Option 2: Email & Password (Sign in / Create account / Reset) */}
      {mode !== 'reset' ? (
        <div
          role="tablist"
          aria-label="Email authentication mode"
          className="grid grid-cols-2 p-1 rounded-lg bg-[#F2EFEA]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'signin'
                ? 'bg-white text-[#171614] shadow-xs'
                : 'text-[#5C5852] hover:text-[#171614]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'signup'
                ? 'bg-white text-[#171614] shadow-xs'
                : 'text-[#5C5852] hover:text-[#171614]'
            }`}
          >
            Create account
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#171614]">Reset password</p>
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className="text-xs font-medium text-[#2D4F3C] hover:underline whitespace-nowrap"
          >
            Back to sign in
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3 text-left">
        {mode === 'signup' && (
          <div>
            <label htmlFor="auth-name" className="block text-xs font-medium text-[#5C5852] mb-1">
              Full name
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Wanjiku Kamau"
              className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-xs font-medium text-[#5C5852] mb-1">
            Email address
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            maxLength={120}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] px-3.5 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
          />
        </div>

        {mode !== 'reset' && (
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#5C5852]">
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-xs font-medium text-[#2D4F3C] hover:underline whitespace-nowrap"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'signup' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                className="w-full min-h-[44px] rounded-lg border border-[#E5E1D8] bg-[#FAF9F7] pl-3.5 pr-11 text-sm text-[#171614] focus:outline-none focus:ring-2 focus:ring-[#2D4F3C]/30 focus:border-[#2D4F3C]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#807A71] hover:text-[#171614]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-[#9E2A2B] leading-relaxed bg-[#FDF2F2] border border-[#9E2A2B]/15 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {notice && (
          <p role="status" className="text-xs text-[#233E2F] leading-relaxed bg-[#EAF0EC] border border-[#2D4F3C]/15 rounded-lg px-3 py-2 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2D4F3C]" aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={busy !== null}
          className="w-full min-h-[46px] px-5 rounded-lg bg-[#2D4F3C] text-white text-sm font-medium hover:bg-[#233E2F] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {busy === 'email'
              ? mode === 'reset'
                ? 'Sending link...'
                : mode === 'signup'
                  ? 'Creating account...'
                  : 'Signing in...'
              : mode === 'reset'
                ? 'Send reset link'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Sign in with email'}
          </span>
        </button>
      </form>

      <p className="text-[11px] text-[#807A71] text-center leading-relaxed">
        Your verified email automatically loads your role — Customer, assigned Hotel Manager, or System Admin.
      </p>

      {/* Option 3: Guest browsing */}
      {onContinueAsGuest && (
        <div className="pt-2 border-t border-[#E5E1D8] text-center">
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="min-h-[38px] px-3 text-xs font-medium text-[#5C5852] hover:text-[#171614] hover:underline transition-colors"
          >
            Continue browsing as guest
          </button>
        </div>
      )}
    </div>
  );
}

interface AuthModalProps extends AuthHandlers {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({
  open,
  onClose,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
}: AuthModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#171614]/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sign in options"
    >
      <div
        className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl border border-[#E5E1D8] p-6 sm:p-7 shadow-xl animate-sheet-up sm:animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#807A71] hover:text-[#171614] hover:bg-[#F2EFEA] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <AuthPanel
          onGoogleSignIn={onGoogleSignIn}
          onEmailSignIn={onEmailSignIn}
          onEmailSignUp={onEmailSignUp}
          onResetPassword={onResetPassword}
          onSuccess={onClose}
          onContinueAsGuest={onClose}
        />
      </div>
    </div>
  );
}

interface EmailVerificationNoticeProps {
  email: string;
  onResend: () => Promise<void>;
  onRefresh: () => Promise<boolean>;
  compact?: boolean;
}

export function EmailVerificationNotice({
  email,
  onResend,
  onRefresh,
  compact = false,
}: EmailVerificationNoticeProps) {
  const [resending, setResending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');

  const handleResend = async () => {
    setResending(true);
    setMessage('');
    try {
      await onResend();
      setMessage(`Verification email sent to ${email}.`);
    } catch (err) {
      setMessage(formatAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setMessage('');
    try {
      const verified = await onRefresh();
      if (!verified) {
        setMessage('Not verified yet. Open the link in your inbox, then tap refresh again.');
      }
    } catch (err) {
      setMessage(formatAuthError(err));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      className={`rounded-xl bg-[#FDF6E7] border border-[#C69214]/25 ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      }`}
    >
      <p className="text-sm font-semibold text-[#171614]">Verify your email to unlock ordering</p>
      <p className="mt-1 text-xs text-[#5C5852] leading-relaxed">
        We sent a verification link to <strong className="text-[#171614]">{email}</strong>. Once confirmed, you can place orders, save Nyeri addresses, and bookmark favorites.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={refreshing}
          onClick={handleRefresh}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg bg-[#2D4F3C] text-white text-xs font-medium hover:bg-[#233E2F] transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{refreshing ? 'Checking...' : "I've verified — refresh"}</span>
        </button>
        <button
          type="button"
          disabled={resending}
          onClick={handleResend}
          className="min-h-[38px] px-3.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#171614] hover:bg-[#F2EFEA] transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          {resending ? 'Sending...' : 'Resend email'}
        </button>
      </div>
      {message && <p className="mt-2 text-xs text-[#5C5852]">{message}</p>}
    </div>
  );
}
