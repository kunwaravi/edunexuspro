import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'accent' | 'neutral' | 'success' | 'warning' | 'error';
  size?: 'sm' | 'md';
  className?: string;
  icon?: React.ReactNode;
}

const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
  icon,
}) => {
  const baseStyles = 'inline-flex items-center gap-1.5 rounded font-semibold border';

  // Semantic tone tokens (P6-001) — AA text on tinted surface in both themes.
  const variants = {
    primary: 'bg-nx-primary/10 border-nx-primary/30 text-nx-primary',
    secondary: 'bg-nx-success/10 border-nx-success/30 text-nx-success',
    accent: 'bg-nx-warning/10 border-nx-warning/30 text-nx-warning',
    neutral: 'bg-nx-raised border-nx-border text-nx-text-muted',
    success: 'bg-nx-success/10 border-nx-success/30 text-nx-success',
    warning: 'bg-nx-warning/10 border-nx-warning/30 text-nx-warning',
    error: 'bg-nx-danger/10 border-nx-danger/30 text-nx-danger',
  };

  const sizes = {
    sm: 'px-1.5 py-0.5 text-[12px]',
    md: 'px-2.5 py-1 text-[12px]',
  };

  return (
    <span className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}>
      {icon && <span>{icon}</span>}
      {children}
    </span>
  );
};

export default Badge;
