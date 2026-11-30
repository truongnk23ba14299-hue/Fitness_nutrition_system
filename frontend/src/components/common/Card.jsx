import React from 'react';

export const Card = ({
  children,
  className = '',
  hoverEffect = false,
  onClick,
  ...props
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border border-zinc-200 shadow-card transition-[transform,box-shadow,border-color] duration-200
        ${hoverEffect ? 'hover:border-zinc-300 hover:shadow-elevated hover:-translate-y-0.5 cursor-pointer' : ''}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
