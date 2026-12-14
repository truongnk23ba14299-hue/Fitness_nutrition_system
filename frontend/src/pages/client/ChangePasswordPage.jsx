import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, ShieldCheck, CheckCircle2, AlertTriangle, Sparkles, Eye, EyeOff } from 'lucide-react';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';

const PasswordField = ({ show, onToggle, className = '', ...props }) => (
  <div className="relative">
    <Input
      {...props}
      type={show ? 'text' : 'password'}
      className={`pr-11 ${className}`}
    />
    <button
      type="button"
      onClick={onToggle}
      aria-label={show ? 'Hide password' : 'Show password'}
      title={show ? 'Hide password' : 'Show password'}
      className="absolute right-3 top-[38px] p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
    >
      {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  </div>
);

export const ChangePasswordPage = () => {
  const { user, updateUserProfile } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [profileLoading, setProfileLoading] = useState(true);
  const [hasPassword, setHasPassword] = useState(() => user?.hasPassword !== false);
  const [authProvider, setAuthProvider] = useState(() => user?.authProvider || 'LOCAL');
  const [mustChangePassword, setMustChangePassword] = useState(() => Boolean(user?.mustChangePassword));
  const [showGoogleSetForm, setShowGoogleSetForm] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const isForced = new URLSearchParams(location.search).get('forcePasswordChange') === '1' || mustChangePassword;

  useEffect(() => {
    let active = true;
    userService
      .getMyProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setHasPassword(Boolean(profile.hasPassword));
        setAuthProvider(profile.authProvider || 'LOCAL');
        setMustChangePassword(Boolean(profile.mustChangePassword));
        updateUserProfile({
          authProvider: profile.authProvider || 'LOCAL',
          hasPassword: Boolean(profile.hasPassword),
          mustChangePassword: Boolean(profile.mustChangePassword),
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Passwords don't match.", 'warning');
      return;
    }

    setLoading(true);
    try {
      await userService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      showToast('Password changed.', 'success');
      updateUserProfile({ mustChangePassword: false, hasPassword: true });
      setMustChangePassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPwd(false);
      setShowNewPwd(false);
      setShowConfirmPwd(false);
      if (isForced) {
        navigate('/', { replace: true });
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, "Couldn't change the password"), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSetInitialPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Passwords don't match.", 'warning');
      return;
    }

    setLoading(true);
    try {
      await userService.setInitialPassword({ newPassword, confirmPassword });
      showToast('Local password created. You can now sign in with your email/phone too.', 'success');
      setHasPassword(true);
      setShowGoogleSetForm(false);
      updateUserProfile({ hasPassword: true, mustChangePassword: false });
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPwd(false);
      setShowConfirmPwd(false);
    } catch (err) {
      showToast(getApiErrorMessage(err, "Couldn't set password"), 'error');
    } finally {
      setLoading(false);
    }
  };

  if (profileLoading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="mb-1">
        <div className="relative z-10 space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
            <span>Account security</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
            Security &amp; password
          </h2>
          <p className="text-zinc-600 text-xs leading-relaxed">
            {hasPassword
              ? 'Change your password regularly to protect your membership and personal information.'
              : 'Your account is signed in via Google authentication.'}
          </p>
        </div>
      </div>

      {isForced && hasPassword && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 leading-relaxed"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Action required: change your temporary password</p>
            <p className="mt-1">
              You signed in with a temporary password issued at the front desk. Enter the temporary password below and set your own password to unlock all features.
            </p>
          </div>
        </div>
      )}

      {!hasPassword ? (
        <Card className="p-6 sm:p-8 space-y-5 border-zinc-200/80">
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-950 text-xs flex items-start gap-3 leading-relaxed">
            <Sparkles className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-sm text-sky-900">
                Managed by Google ({authProvider})
              </p>
              <p className="text-sky-800">
                You signed up with Google, so you don&apos;t have a FitLife password yet. Continue signing in with Google, or optionally create a local password below if you also want to sign in with email or phone.
              </p>
            </div>
          </div>

          {!showGoogleSetForm ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => setShowGoogleSetForm(true)}
              className="w-full"
            >
              <KeyRound className="w-4 h-4" /> Set a local password (optional)
            </Button>
          ) : (
            <form onSubmit={handleSetInitialPassword} className="space-y-4">
              <PasswordField
                label="New password *"
                placeholder="At least 6 characters"
                icon={KeyRound}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                show={showNewPwd}
                onToggle={() => setShowNewPwd((prev) => !prev)}
                required
              />
              <PasswordField
                label="Confirm new password *"
                placeholder="Re-enter the new password"
                icon={KeyRound}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                show={showConfirmPwd}
                onToggle={() => setShowConfirmPwd((prev) => !prev)}
                required
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    setShowGoogleSetForm(false);
                    setNewPassword('');
                    setConfirmPassword('');
                    setShowNewPwd(false);
                    setShowConfirmPwd(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={loading} className="flex-1">
                  Create password
                </Button>
              </div>
            </form>
          )}
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/80">
          <form onSubmit={handleChangePassword} className="space-y-4">
            <PasswordField
              label="Current password *"
              placeholder="••••••••"
              icon={Lock}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              show={showCurrentPwd}
              onToggle={() => setShowCurrentPwd((prev) => !prev)}
              required
            />

            <PasswordField
              label="New password *"
              placeholder="At least 6 characters"
              icon={KeyRound}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              show={showNewPwd}
              onToggle={() => setShowNewPwd((prev) => !prev)}
              required
            />

            <PasswordField
              label="Confirm new password *"
              placeholder="Re-enter the new password"
              icon={KeyRound}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              show={showConfirmPwd}
              onToggle={() => setShowConfirmPwd((prev) => !prev)}
              required
            />

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100 text-xs text-zinc-500 space-y-1">
              <span className="font-bold text-zinc-700 block">Password guidelines:</span>
              <div className="flex items-center gap-1.5 text-brand-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> At least 6 characters
              </div>
              <div className="flex items-center gap-1.5 text-brand-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Must differ from your current password
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full shadow-lg"
            >
              Save new password
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
};

export default ChangePasswordPage;