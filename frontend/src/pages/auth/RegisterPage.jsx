import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { User, Mail, ArrowRight, ArrowLeft, AlertCircle, Loader2, ShieldCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/api';
import { getPostAuthDestination } from '../../utils/authRedirect';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import AuthShell from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';
import OtpInput from '../../components/auth/OtpInput';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyRegisterOtp, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expireMinutes, setExpireMinutes] = useState(10);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const queryParams = new URLSearchParams(location.search);
  const redirectUrl = queryParams.get('redirect') || '';

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (formError) setFormError('');
  };

  const validateDetails = () => {
    const newErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!emailPattern.test(formData.email.trim())) {
      newErrors.email = 'Invalid email format';
    }
    if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords don’t match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const requestOtp = async ({ isResend = false } = {}) => {
    const trimmedEmail = formData.email.trim().toLowerCase();
    const res = await authService.requestRegisterOtp({
      fullName: formData.fullName.trim(),
      email: trimmedEmail,
      password: formData.password,
      confirmPassword: formData.confirmPassword,
    });
    const cooldown = Number(res?.resendCooldownSeconds) || 60;
    const expiresSec = Number(res?.expiresInSeconds) || 600;
    setFormData((prev) => ({ ...prev, email: res?.email || trimmedEmail }));
    setExpireMinutes(Math.max(1, Math.round(expiresSec / 60)));
    setResendCooldown(cooldown);
    if (!isResend) {
      setOtp('');
      setStep('otp');
    }
    showToast(`Verification code sent to ${res?.email || trimmedEmail}.`, 'success');
  };

  const handleRequestOtpSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validateDetails()) return;

    setLoading(true);
    try {
      await requestOtp();
    } catch (err) {
      const status = err?.response?.status;
      const msg = getApiErrorMessage(err, 'Could not send verification code.');
      if (status === 409) {
        setErrors((prev) => ({ ...prev, email: 'This email is already registered' }));
      }
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (otp.length !== 6) {
      setErrors((prev) => ({ ...prev, otp: 'Please enter the 6-digit verification code' }));
      return;
    }

    setLoading(true);
    try {
      const loggedUser = await verifyRegisterOtp({
        email: formData.email.trim().toLowerCase(),
        otp,
      });
      showToast(`Welcome ${loggedUser.fullName} to FitLife! Your email is verified.`, 'success');
      navigate(getPostAuthDestination(loggedUser.role, redirectUrl));
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Verification failed.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending || loading) return;
    setFormError('');
    setResending(true);
    try {
      await requestOtp({ isResend: true });
      setOtp('');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not resend verification code.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setResending(false);
    }
  };

  const handleGoogleCredential = async (idToken) => {
    setFormError('');
    setGoogleLoading(true);
    try {
      const loggedUser = await loginWithGoogle(idToken);
      showToast(`Welcome ${loggedUser.fullName} joined FitLife!`, 'success');
      navigate(getPostAuthDestination(loggedUser.role, redirectUrl));
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Google sign-up failed.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setGoogleLoading(false);
    }
  };

  const isBusy = loading || resending || googleLoading;

  return (
    <AuthShell
      activeTab="register"
      title={step === 'details' ? 'Create a member account' : 'Verify your email'}
      subtitle={
        step === 'details'
          ? 'Continue with Google in one click, or verify your email'
          : `We sent a 6-digit code to ${formData.email}`
      }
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

      {step === 'details' ? (
        <>
          <GoogleAuthButton
            mode="register"
            disabled={isBusy}
            onCredential={handleGoogleCredential}
          />

          {googleLoading && (
            <div className="mt-3 flex items-center justify-center gap-2 text-xs font-medium text-brand-700">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Creating your account with Google...</span>
            </div>
          )}

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-zinc-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-xs font-bold text-zinc-500 uppercase tracking-wider">
                Or sign up with email
              </span>
            </div>
          </div>

          <form onSubmit={handleRequestOtpSubmit} className="space-y-3.5">
            <Input
              label="Full name *"
              type="text"
              name="fullName"
              autoComplete="name"
              placeholder="Jane Nguyen"
              icon={User}
              value={formData.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              error={errors.fullName}
              disabled={isBusy}
              required
            />

            <Input
              label="Email *"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              icon={Mail}
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
              error={errors.email}
              helperText={
                !errors.email ? 'We’ll send a 6-digit verification code to this email.' : undefined
              }
              disabled={isBusy}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PasswordInput
                label="Password *"
                name="password"
                autoComplete="new-password"
                placeholder="Min 6 chars"
                value={formData.password}
                onChange={(e) => updateField('password', e.target.value)}
                error={errors.password}
                disabled={isBusy}
                required
              />

              <PasswordInput
                label="Confirm password *"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter"
                value={formData.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                error={errors.confirmPassword}
                disabled={isBusy}
                required
              />
            </div>

            <p className="text-xs text-zinc-500 leading-relaxed pt-0.5">
              By signing up, you agree to the{' '}
              <Link to="/about" className="font-semibold text-brand-700 hover:underline">
                Terms of service
              </Link>{' '}
              and FitLife’s privacy policy.
            </p>

            <Button
              type="submit"
              variant="emerald"
              size="lg"
              isLoading={loading}
              disabled={googleLoading}
              className="w-full h-11 font-semibold shadow-md"
            >
              <span>Continue &amp; send code</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>
        </>
      ) : (
        <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setStep('details');
              setFormError('');
              setErrors((prev) => ({ ...prev, otp: '' }));
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Change email
          </button>

          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-900">
            <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
            <span>
              Check your inbox (and Spam folder) at <strong>{formData.email}</strong> for your 6-digit code.
            </span>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-700">
              Verification code *
            </label>
            <OtpInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                if (errors.otp) setErrors((prev) => ({ ...prev, otp: '' }));
                if (formError) setFormError('');
              }}
              error={errors.otp}
              disabled={isBusy}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500 pt-0.5">
            <span>Expires in {expireMinutes} min</span>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || isBusy}
              className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800 disabled:text-zinc-400 cursor-pointer disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </button>
          </div>

          <Button
            type="submit"
            variant="emerald"
            size="lg"
            isLoading={loading}
            disabled={resending || otp.length !== 6}
            className="w-full h-11 font-semibold shadow-md"
          >
            <span>Verify &amp; create account</span>
            {!loading && <ArrowRight className="w-4 h-4" />}
          </Button>
        </form>
      )}

      <p className="mt-5 text-center text-xs text-zinc-500">
        Already have an account?{' '}
        <Link
          to={redirectUrl ? `/login?redirect=${encodeURIComponent(redirectUrl)}` : '/login'}
          className="font-bold text-brand-700 hover:text-brand-700 transition-colors"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export default RegisterPage;
