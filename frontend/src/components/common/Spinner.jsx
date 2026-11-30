import React from 'react';

export const Spinner = ({ size = 'md', className = '', label = 'Loading' }) => {
  const sizeMap = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-[3px]',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div className="flex items-center justify-center p-6" role="status">
      <div
        className={`${sizeMap[size] || sizeMap.md} border-brand-500 border-t-transparent rounded-full animate-spin ${className}`}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
};

export default Spinner;
