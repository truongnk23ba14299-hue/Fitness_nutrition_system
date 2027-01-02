import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Input from '../common/Input';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  username: '',
  password: '',
  role: 'ROLE_CLIENT',
  mustChangePassword: true,
};

const FORM_ID = 'create-user-form';

/** Mount only while open, so every opening starts with an empty form. */
export const CreateUserModal = ({ onClose, onCreated }) => {
  const { showToast } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const setField = (name) => (e) => setForm((prev) => ({ ...prev, [name]: e.target.value }));
  const isClient = form.role === 'ROLE_CLIENT';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() && !form.phone.trim()) {
      showToast('Enter an email or a phone number so the user can sign in.', 'error');
      return;
    }

    setSaving(true);
    try {
      const created = await userService.createUserByAdmin({
        fullName: form.fullName.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        username: form.username.trim() || null,
        password: form.password,
        role: form.role,
        // The forced password change screen only exists in the member portal
        mustChangePassword: isClient && form.mustChangePassword,
      });
      showToast(`Created account "${created.fullName}".`, 'success');
      onCreated(created);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t create the account.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add user"
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="secondary" size="sm" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} size="sm" icon={UserPlus} isLoading={saving}>
            Create account
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
        <Input label="Full name *" value={form.fullName} onChange={setField('fullName')} maxLength={100} required />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Email" type="email" value={form.email} onChange={setField('email')} maxLength={150} placeholder="user@gym.com" />
          <Input label="Phone number" value={form.phone} onChange={setField('phone')} placeholder="0912345678" />
          <Input label="Username" value={form.username} onChange={setField('username')} maxLength={30} helperText="Optional" />
          <Input
            label="Password *"
            type="password"
            value={form.password}
            onChange={setField('password')}
            minLength={6}
            maxLength={72}
            autoComplete="new-password"
            helperText="At least 6 characters"
            required
          />
        </div>
        <p className="text-xs text-zinc-500">Enter at least an email or a phone number. The user signs in with it.</p>

        <div>
          <label htmlFor="create-user-role" className="block text-sm font-medium text-zinc-800 mb-1.5">Role *</label>
          <select
            id="create-user-role"
            value={form.role}
            onChange={setField('role')}
            className="w-full h-11 px-3.5 text-sm rounded-[10px] bg-white border border-zinc-300 outline-none focus:border-brand-500"
          >
            <option value="ROLE_CLIENT">Client (Member)</option>
            <option value="ROLE_TRAINER">Trainer (PT)</option>
            <option value="ROLE_STAFF">Staff (Front desk)</option>
            <option value="ROLE_ADMIN">Admin</option>
          </select>
          {form.role === 'ROLE_TRAINER' && (
            <p className="mt-1.5 text-xs text-amber-700">
              After creating the account, open Trainers and link it to a trainer profile. The trainer portal needs both.
            </p>
          )}
          {form.role === 'ROLE_ADMIN' && (
            <p className="mt-1.5 text-xs text-amber-700">This account will have full access to the admin portal.</p>
          )}
        </div>

        {isClient && (
          <label className="inline-flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.mustChangePassword}
              onChange={(e) => setForm((prev) => ({ ...prev, mustChangePassword: e.target.checked }))}
              className="rounded border-zinc-300"
            />
            Require password change on first login
          </label>
        )}
      </form>
    </Modal>
  );
};

export default CreateUserModal;
