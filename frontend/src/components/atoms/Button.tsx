import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  className = '',
  disabled,
  // Task 4: default to `type="button"` so a bare button never submits the
  // surrounding form; explicit `type="submit"` / `type="reset"` still win.
  type = 'button',
  ...props
}) => {
  // Nexus Learning OS tokens (P6-001): every variant resolves through the
  // `nx-*` semantic tokens, so dark/light themes swap without `!important`
  // overrides. `type="button"` default stays so bare buttons never submit.
  const baseStyles = 'inline-flex items-center justify-center rounded-nx-control font-bold transition-colors active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-nx-accent text-nx-on-accent hover:bg-nx-accent-strong',
    secondary: 'bg-nx-success text-nx-on-success hover:brightness-110',
    accent: 'bg-nx-accent text-nx-on-accent hover:bg-nx-accent-strong',
    ghost: 'bg-transparent text-nx-text-muted hover:bg-nx-raised hover:text-nx-text',
    outline: 'bg-transparent border border-nx-border-strong text-nx-text hover:bg-nx-raised',
    danger: 'bg-nx-danger text-nx-on-danger hover:brightness-110',
  };

  const sizes = {
    sm: 'px-4 py-2 text-[13px]',
    md: 'px-6 py-3 text-sm',
    lg: 'px-8 py-3.5 text-base',
  };

  const widthStyle = fullWidth ? 'w-full' : '';

  return (
    <button
      type={type}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${widthStyle} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin mr-2"></div>
      ) : leftIcon ? (
        <span className="mr-2">{leftIcon}</span>
      ) : null}
      {children}
      {!isLoading && rightIcon && <span className="ml-2">{rightIcon}</span>}
    </button>
  );
};

export default Button;
