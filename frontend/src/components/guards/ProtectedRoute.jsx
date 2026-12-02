import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-zinc-500 font-medium">Verifying...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />;
  }

  // Bắt buộc đổi mật khẩu tạm cho tài khoản mới tạo tại POS hoặc vừa được reset tại quầy
  if (
    user?.mustChangePassword &&
    user?.role === 'ROLE_CLIENT' &&
    location.pathname !== '/client/settings'
  ) {
    return <Navigate to="/client/settings?forcePasswordChange=1" replace />;
  }

  return children;
};

export default ProtectedRoute;
