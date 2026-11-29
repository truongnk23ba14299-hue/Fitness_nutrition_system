import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { User, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../services/api';
import { getPostAuthDestination } from '../../utils/authRedirect';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import AuthShell from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const queryParams = new URLSearchParams(location.search);
  const redirectUrl = queryParams.get('redirect') || '';

  const handleLogin = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setFormError('Enter your phone number or email.');
      return;
    }
    if (!password) {
      setFormError('Enter your password.');
      return;
    }

    setLoading(true);
    try {
      const loggedUser = await login(trimmedIdentifier, password);
      showToast(`Welcome ${loggedUser.fullName} back!`, 'success');
      navigate(getPostAuthDestination(loggedUser.role, redirectUrl));
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Incorrect username, email or password.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredential = async (idToken) => {
    setFormError('');
    setGoogleLoading(true);
    try {
      const loggedUser = await loginWithGoogle(idToken);
      showToast(`Welcome ${loggedUser.fullName} signed in with Google!`, 'success');
      navigate(getPostAuthDestination(loggedUser.role, redirectUrl));
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Google sign-in failed.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setGoogleLoading(false);
    }
  };

  const isBusy = loading || googleLoading;

  return (
    <AuthShell
      activeTab="login"
      title="Welcome back"
      subtitle="Sign in to keep tracking your workouts and nutrition"
      redirectParam={redirectUrl}
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200/90 text-rose-700 text-xs font-medium flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <Input
          label="Phone number or email"
          type="text"
          name="identifier"
          autoComplete="username"
          placeholder="e.g. 0912 345 678 or email@fitlife.vn"
          icon={User}
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (formError) setFormError('');
          }}
          disabled={isBusy}
          required
        />

        <PasswordInput
          label="Password"
          labelRight={
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-brand-700 hover:text-brand-700 transition-colors"
            >
              Forgot password?
            </Link>
          }
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (formError) setFormError('');
          }}
          disabled={isBusy}
          required
        />

        <Button
          type="submit"
          variant="emerald"
          size="lg"
          isLoading={loading}
          disabled={googleLoading}
          className="w-full h-11 font-semibold shadow-md mt-1"
        >
          <span>Sign in</span>
          {!loading && <ArrowRight className="w-4 h-4" />}
        </Button>
      </form>

      {/* Social Divider */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-zinc-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-3 text-xs font-bold text-zinc-500 uppercase tracking-wider">
            Or continue with
          </span>
        </div>
      </div>

      {/* Google OAuth Button */}
      <GoogleAuthButton
        mode="login"
        disabled={isBusy}
        onCredential={handleGoogleCredential}
      />

      {googleLoading && (
        <div className="mt-3 flex items-center justify-center gap-2 text-xs font-medium text-brand-700">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Verifying your Google account...</span>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-zinc-500">
        Not a member yet?{' '}
        <Link
          to={redirectUrl ? `/register?redirect=${encodeURIComponent(redirectUrl)}` : '/register'}
          className="font-bold text-brand-700 hover:text-brand-700 transition-colors"
        >
          Sign up now
        </Link>
      </p>
    </AuthShell>
  );
};

export default LoginPage;
