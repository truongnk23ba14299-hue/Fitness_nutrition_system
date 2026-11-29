import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { User, Mail, Phone, ArrowRight, AlertCircle, Loader2, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../services/api';
import { getPostAuthDestination } from '../../utils/authRedirect';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import AuthShell from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';
import { isValidVnMobile, normalizePhone } from '../../utils/phone';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { registerWithPhone, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const queryParams = new URLSearchParams(location.search);
  const redirectUrl = queryParams.get('redirect') || '';

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (formError) setFormError('');
  };

  const validate = () => {
    const newErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }
    if (!isValidVnMobile(formData.phone)) {
      newErrors.phone = 'Not a valid 10-digit Vietnamese mobile number (e.g. 0912345678)';
    }
    // Email không bắt buộc, nhưng nếu nhập thì phải đúng định dạng
    if (formData.email.trim() && !emailPattern.test(formData.email.trim())) {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const loggedUser = await registerWithPhone({
        fullName: formData.fullName.trim(),
        phone: normalizePhone(formData.phone),
        email: formData.email.trim() || null,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
      });
      showToast(
        `Welcome ${loggedUser.fullName}! On your first visit, the front desk will verify your phone number.`,
        'success'
      );
      navigate(getPostAuthDestination(loggedUser.role, redirectUrl));
    } catch (err) {
      const status = err?.response?.status;
      let msg = getApiErrorMessage(err, 'Sign-up failed');
      if (status === 409 && /điện thoại/i.test(msg)) {
        setErrors((prev) => ({ ...prev, phone: 'This phone number is already registered' }));
      }
      if (status === 429) {
        msg = `${msg} (limit to prevent mass sign-ups)`;
      }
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

  const isBusy = loading || googleLoading;

  return (
    <AuthShell
      activeTab="register"
      title="Create a member account"
      subtitle="Sign up quickly with your phone number or continue with Google"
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

      <form onSubmit={handleSubmit} className="space-y-3.5">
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
          label="Phone number *"
          type="tel"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0912 345 678"
          icon={Phone}
          value={formData.phone}
          onChange={(e) => updateField('phone', e.target.value)}
          error={errors.phone}
          helperText={!errors.phone ? 'Used to sign in. The front desk verifies it on your first visit.' : undefined}
          disabled={isBusy}
          required
        />

        <Input
          label="Email (optional)"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="tenban@gmail.com"
          icon={Mail}
          value={formData.email}
          onChange={(e) => updateField('email', e.target.value)}
          error={errors.email}
          disabled={isBusy}
        />

        <PasswordInput
          label="Password *"
          name="password"
          autoComplete="new-password"
          placeholder="At least 6 characters"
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
          placeholder="Re-enter your password"
          value={formData.confirmPassword}
          onChange={(e) => updateField('confirmPassword', e.target.value)}
          error={errors.confirmPassword}
          disabled={isBusy}
          required
        />

        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-sky-50 border border-sky-200/80 text-xs text-sky-900 leading-relaxed">
          <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
          <span>
            No OTP needed. You can browse workouts, buy packages and shop with VietQR right away.
            Cash on delivery (COD) and gym check-in require the front desk to verify your phone.
          </span>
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
          <span>Create account</span>
          {!loading && <ArrowRight className="w-4 h-4" />}
        </Button>
      </form>

      {/* Social Divider */}
      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-zinc-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-3 text-xs font-bold text-zinc-500 uppercase tracking-wider">
            Or sign up with
          </span>
        </div>
      </div>

      {/* Google OAuth Button */}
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
