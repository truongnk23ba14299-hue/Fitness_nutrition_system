import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Home, ArrowLeft, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';

export const AccessDeniedPage = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-[80vh] bg-white flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-3xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4 border border-rose-100 shadow-sm">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h1 className="text-4xl font-extrabold text-rose-600 tracking-tight">403</h1>
      <h2 className="text-lg font-bold text-zinc-900 mt-2 mb-1">
        Access denied
      </h2>
      <p className="text-xs text-zinc-500 max-w-md mb-6 leading-relaxed">
        You don’t have permission to access this area. Your current account has the role{' '}
        <strong className="text-zinc-800">[{user?.role || 'Not signed in'}]</strong>.
      </p>
      <div className="flex items-center gap-3">
        <Link to="/">
          <Button variant="secondary">
            <Home className="w-4 h-4" /> Back to home
          </Button>
        </Link>
        <Link to="/login">
          <Button variant="primary">
            <LogIn className="w-4 h-4" /> Sign in with another account
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default AccessDeniedPage;
