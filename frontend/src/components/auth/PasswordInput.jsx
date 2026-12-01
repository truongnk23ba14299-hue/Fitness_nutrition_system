import React, { useState } from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';
import Input from '../common/Input';

/**
 * Password field wrapping shared Input with an accessible show/hide toggle.
 */
export const PasswordInput = ({ placeholder = '••••••••', ...props }) => {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      type={visible ? 'text' : 'password'}
      icon={Lock}
      placeholder={placeholder}
      rightElement={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      }
      {...props}
    />
  );
};

export default PasswordInput;
