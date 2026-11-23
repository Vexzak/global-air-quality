import React from 'react';

const VARIANTS = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover border border-transparent',
  secondary: 'bg-surface text-fg border border-strong hover:bg-surface2',
  ghost: 'bg-transparent text-fg2 border border-transparent hover:bg-surface2 hover:text-fg',
  danger: 'bg-surface text-bad border border-bad/50 hover:bg-bad/10',
};
const SIZES = {
  sm: 'min-h-[32px] px-2.5 text-xs gap-1.5',
  md: 'min-h-[40px] px-3.5 text-sm gap-2',
};

const Button = React.forwardRef(function Button(
  { variant = 'secondary', size = 'md', icon, children, className = '', type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

export default Button;
