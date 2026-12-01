import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Home, ArrowLeft } from 'lucide-react';
import Button from '../../components/common/Button';

export const NotFoundPage = () => {
  return (
    <div className="min-h-[80vh] bg-white flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-3xl bg-zinc-50 text-zinc-400 flex items-center justify-center mb-4 border border-zinc-200">
        <HelpCircle className="w-8 h-8" />
      </div>
      <h1 className="text-4xl font-extrabold text-zinc-900 tracking-tight">404</h1>
      <h2 className="text-lg font-bold text-zinc-800 mt-2 mb-1">
        This page doesn’t exist or has moved
      </h2>
      <p className="text-xs text-zinc-500 max-w-sm mb-6 leading-relaxed">
        The link you opened isn’t part of FitLife. Check the URL or go back to the home page.
      </p>
      <div className="flex items-center gap-3">
        <Link to="/">
          <Button variant="primary">
            <Home className="w-4 h-4" /> Back to home
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
