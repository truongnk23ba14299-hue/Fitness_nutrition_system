import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Dumbbell,
  ArrowLeft,
  ArrowRight,
  Mail,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Phone,
} from 'lucide-react';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import PasswordInput from '../../components/auth/PasswordInput';
import OtpInput from '../../components/auth/OtpInput';

export const ForgotPasswordPage = () => {
  const { showToast } = useToast();

  const [step, setStep] = useState('email'); // 'email' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expireMinutes, setExpireMinutes] = useState(10);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const sendOtp = async ({ isResend = false } = {}) => {
    const trimmed = email.trim().toLowerCase();
    const res = await authService.requestPasswordResetOtp(trimmed);
    const cooldown = Number(res?.resendCooldownSeconds) || 60;
    const expiresSec = Number(res?.expiresInSeconds) || 600;
    setEmail(res?.email || trimmed);
    setExpireMinutes(Math.max(1, Math.round(expiresSec / 60)));
    setResendCooldown(cooldown);
    if (!isResend) {
      setOtp('');
      setStep('reset');
    }
    showToast('If this email is registered, a verification code has been sent.', 'success');
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setFormError('');
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailPattern.test(email.trim())) {
      setErrors({ email: 'Please enter a valid email address' });
      return;
    }

    setLoading(true);
    try {
      await sendOtp();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not send reset code.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending || loading) return;
    setFormError('');
    setResending(true);
    try {
      await sendOtp({ isResend: true });
      setOtp('');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not resend code.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setResending(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};
    if (otp.length !== 6) {
      nextErrors.otp = 'Please enter the 6-digit verification code';
    }
    if (newPassword.length < 6) {
      nextErrors.newPassword = 'Password must be at least 6 characters';
    }
    if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords don’t match';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      await authService.resetPasswordWithOtp({
        email: email.trim().toLowerCase(),
        otp,
        newPassword,
        confirmPassword,
      });
      setStep('done');
      showToast('Password updated! You can sign in now.', 'success');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not reset password.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const isBusy = loading || resending;

  return (
    <div className="min-h-[85vh] bg-white flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-2.5 mb-3 group select-none">
          <div className="w-11 h-11 rounded-2xl bg-brand-500 flex items-center justify-center text-ink shadow-md ring-1 ring-brand-500/30 group-hover:scale-105 transition-all">
            <Dumbbell className="w-6 h-6 stroke-[2.4]" />
          </div>
          <span className="text-2xl font-extrabold text-zinc-900 tracking-tight">
            Fit<span className="text-brand-700">Life</span>
            <span className="text-green-700 font-extrabold">.</span>
          </span>
        </Link>
        <h2 className="text-2xl font-extrabold text-zinc-900 tracking-tight">
          {step === 'done' ? 'Password updated' : 'Reset your password'}
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-zinc-500">
          {step === 'email' && 'Enter your registered email to receive a 6-digit reset code'}
          {step === 'reset' && `Enter the 6-digit code sent to ${email}`}
          {step === 'done' && 'Your FitLife password has been changed successfully'}
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="p-6 sm:p-8 space-y-5 border-zinc-200 shadow-elevated">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200/90 text-rose-700 text-xs font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {step === 'email' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <Input
                label="Registered email *"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@gmail.com"
                icon={Mail}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors({});
                  if (formError) setFormError('');
                }}
                error={errors.email}
                disabled={isBusy}
                required
              />

              <Button
                type="submit"
                variant="emerald"
                size="lg"
                isLoading={loading}
                className="w-full h-11 font-semibold shadow-md"
              >
                <span>Send reset code</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setStep('email');
                  setFormError('');
                  setErrors({});
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Change email
              </button>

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
                <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
                  <span>Expires in {expireMinutes} min</span>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendCooldown > 0 || isBusy}
                    className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800 disabled:text-zinc-400 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                  </button>
                </div>
              </div>

              <PasswordInput
                label="New password *"
                name="newPassword"
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: '' }));
                  if (formError) setFormError('');
                }}
                error={errors.newPassword}
                disabled={isBusy}
                required
              />

              <PasswordInput
                label="Confirm new password *"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  if (formError) setFormError('');
                }}
                error={errors.confirmPassword}
                disabled={isBusy}
                required
              />

              <Button
                type="submit"
                variant="emerald"
                size="lg"
                isLoading={loading}
                disabled={resending || otp.length !== 6}
                className="w-full h-11 font-semibold shadow-md"
              >
                <span>Reset password</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>
          )}

          {step === 'done' && (
            <div className="text-center space-y-4 py-2">
              <div className="w-12 h-12 rounded-2xl bg-green-100 text-green-700 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm text-zinc-600 leading-relaxed">
                You can now sign in to <strong>{email}</strong> using your new password.
              </p>
              <Link to="/login" className="block">
                <Button variant="emerald" size="lg" className="w-full h-11 font-semibold shadow-md">
                  Sign in now
                </Button>
              </Link>
            </div>
          )}

          <div className="pt-3 border-t border-zinc-100 space-y-2 text-xs text-zinc-500">
            <div className="flex items-start gap-2 leading-relaxed">
              <Phone className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" />
              <span>
                Registered at the gym desk with a phone number and no email? Bring your ID to{' '}
                <strong>188 Nguyen Hue, District 1</strong> or call <strong>1900 8899</strong>.
              </span>
            </div>
            {step !== 'done' && (
              <div className="text-center pt-1">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
                </Link>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
