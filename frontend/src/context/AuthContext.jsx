import React, { createContext, useContext, useState, useEffect } from 'react';
import { googleLogout } from '@react-oauth/google';
import { authService } from '../services/authService';
import { AUTH_EXPIRED_EVENT, clearApiCache } from '../services/api';

const AuthContext = createContext(null);

const normalizeAuthUser = (rawUser = {}, fallbackIdentifier = '') => {
  let role = 'ROLE_CLIENT';
  if (Array.isArray(rawUser.roles) && rawUser.roles.length > 0) {
    role = rawUser.roles[0];
  } else if (rawUser.role) {
    role = rawUser.role;
  }

  const normalizedRole = role.startsWith('ROLE_') ? role : `ROLE_${role}`;
  const fallbackName = fallbackIdentifier.includes('@')
    ? fallbackIdentifier.split('@')[0]
    : fallbackIdentifier;

  return {
    id: rawUser.id,
    email: rawUser.email || (fallbackIdentifier.includes('@') ? fallbackIdentifier : null),
    emailVerified: Boolean(rawUser.emailVerified),
    phone: rawUser.phone || null,
    // Lễ tân đã xác thực SĐT tại quầy (chưa xác thực: không COD, không check-in)
    phoneVerified: Boolean(rawUser.phoneVerified),
    authProvider: rawUser.authProvider || null,
    hasPassword:
      rawUser.hasPassword !== undefined
        ? Boolean(rawUser.hasPassword)
        : String(rawUser.authProvider || '').toUpperCase() !== 'GOOGLE',
    mustChangePassword: Boolean(rawUser.mustChangePassword),
    fullName: rawUser.fullName || fallbackName || 'FitLife member',
    avatarUrl: rawUser.avatarUrl || null,
    role: normalizedRole,
    roles: [normalizedRole],
  };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = sessionStorage.getItem('token');
    const savedUser = sessionStorage.getItem('user');

    // Dọn sạch token/user cũ từ localStorage để tránh lưu phiên vĩnh viễn ngoài sessionStorage
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch (e) {}

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch (e) {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const handleAuthExpired = () => {
      clearApiCache();
      setToken(null);
      setUser(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
  }, []);

  const persistAuthSession = (data, fallbackIdentifier = '') => {
    const accessToken = data?.accessToken || data?.token;
    if (!accessToken) {
      throw new Error('The sign-in response from the server didn’t include a token.');
    }

    const normalizedUser = normalizeAuthUser(data?.user || {}, fallbackIdentifier);

    clearApiCache();
    sessionStorage.setItem('token', accessToken);
    sessionStorage.setItem('user', JSON.stringify(normalizedUser));
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch (e) {}

    setToken(accessToken);
    setUser(normalizedUser);
    return normalizedUser;
  };

  const login = async (identifier, password) => {
    const data = await authService.login(identifier, password);
    return persistAuthSession(data, identifier);
  };

  const loginWithGoogle = async (idToken) => {
    const data = await authService.loginWithGoogle(idToken);
    return persistAuthSession(data);
  };

  // Bước 2 đăng ký Email OTP: backend trả token -> đăng nhập luôn
  const verifyRegisterOtp = async (data) => {
    const res = await authService.verifyRegisterOtp(data);
    return persistAuthSession(res, data.email);
  };

  // Lấy lại trạng thái mới nhất từ server (VD: lễ tân vừa xác thực SĐT)
  const refreshUser = async () => {
    try {
      const fresh = await authService.getMe();
      const normalized = normalizeAuthUser(fresh || {});
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, ...normalized };
        try {
          sessionStorage.setItem('user', JSON.stringify(updated));
        } catch (e) {}
        return updated;
      });
      return normalized;
    } catch {
      return null;
    }
  };

  const logout = () => {
    clearApiCache();
    try {
      googleLogout();
    } catch (e) {}
    try {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch (e) {}
    setToken(null);
    setUser(null);
  };

  const updateUserProfile = (newFields) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...newFields };
      try {
        sessionStorage.setItem('user', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const hasRole = (requiredRoles) => {
    if (!user || !user.role) return false;
    if (Array.isArray(requiredRoles)) {
      return requiredRoles.includes(user.role);
    }
    return user.role === requiredRoles;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        loginWithGoogle,
        verifyRegisterOtp,
        refreshUser,
        logout,
        updateUserProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
