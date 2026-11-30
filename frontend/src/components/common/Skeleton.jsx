import React from 'react';

// Khối xương chờ dữ liệu. Dùng thay spinner toàn trang để bố cục không nhảy.
export const Skeleton = ({ className = 'h-4 w-full' }) => (
  <div className={`skeleton ${className}`} aria-hidden="true" />
);

export const SkeletonCard = ({ lines = 3, className = '' }) => (
  <div className={`bg-white rounded-xl border border-zinc-200 p-4 space-y-3 ${className}`} aria-hidden="true">
    <Skeleton className="h-4 w-1/3" />
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton key={i} className={`h-3 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
    ))}
  </div>
);

export const PageSkeleton = () => (
  <div className="space-y-4" role="status">
    <span className="sr-only">Loading</span>
    <Skeleton className="h-8 w-64" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
    </div>
    <div className="grid lg:grid-cols-3 gap-3">
      <SkeletonCard lines={5} className="lg:col-span-2" />
      <SkeletonCard lines={4} />
    </div>
  </div>
);

export default Skeleton;
