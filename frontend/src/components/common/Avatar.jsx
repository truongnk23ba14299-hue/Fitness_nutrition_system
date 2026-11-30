import React, { useState, useEffect } from 'react';
import { optimizeImageUrl } from '../../utils/imageUtils';

/**
 * Modern Avatar Component:
 * Automatically generates stylish gradient initials for users without hardcoded/dummy photos.
 * Replaces fixed dummy face URLs with clean, energetic, and professional dynamic branding.
 */
export const Avatar = ({
  name = '',
  src = null,
  role = 'ROLE_CLIENT',
  size = 'md',
  className = '',
  showStatus = false,
  status = 'online'
}) => {
  const [imageError, setImageError] = useState(false);

  // Reset error state when src changes
  useEffect(() => {
    setImageError(false);
  }, [src]);

  // Extract initials (e.g., "Cao Tuấn" -> "CT", "Trần Văn Hoàng" -> "TH")
  const getInitials = (fullName) => {
    if (!fullName) return 'U';
    // Remove role suffixes like "(Hội viên VIP)", "(Admin)", etc.
    const cleanName = fullName.replace(/\(.*?\)/g, '').trim();
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const sizeClasses = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-16 h-16 text-lg font-bold',
    '2xl': 'w-24 h-24 text-2xl font-bold',
  };

  // Một tông màu cho mọi role: nền cam nhạt, chữ cam đậm
  const getRoleGradient = () => 'bg-brand-100 text-brand-800';


  const hasValidImage = src && !imageError && typeof src === 'string' && src.trim().length > 0;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {hasValidImage ? (
        <img
          src={optimizeImageUrl(src, 160, 75)}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className={`${sizeClasses[size] || sizeClasses.md} rounded-xl object-cover ring-2 ring-zinc-200/80 shadow-sm`}
        />
      ) : (
        <div
          className={`${sizeClasses[size] || sizeClasses.md} ${getRoleGradient(
            role
          )} rounded-xl flex items-center justify-center font-bold tracking-tight select-none shadow-sm`}
          title={name}
        >
          {getInitials(name)}
        </div>
      )}

      {showStatus && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
            status === 'online' ? 'bg-brand-500 ' : 'bg-zinc-300'
          }`}
        />
      )}
    </div>
  );
};

export default Avatar;
