import React from 'react';

interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'glass' | 'accent' | 'outline';
  className?: string;
  onClick?: () => void;
  hoverable?: boolean;
}

const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  className = '',
  onClick,
  hoverable = false,
}) => {
  // Nexus Learning OS tokens (P6-001): flat surface + 1px border; elevation
  // is reserved for overlays. Radius comes from `rounded-nx-card` (12px).
  const baseStyles = 'rounded-nx-card border transition-colors duration-200 relative overflow-hidden flex flex-col';

  const variants = {
    default: 'bg-nx-surface border-nx-border',
    glass: 'bg-nx-surface/70 backdrop-blur-md border-nx-border',
    accent: 'bg-nx-surface border-nx-primary/40',
    outline: 'bg-transparent border-nx-border',
  };

  const hoverStyles = hoverable || onClick ? 'cursor-pointer hover:border-nx-border-strong' : '';

  const interactive = typeof onClick === 'function';
  const handleKeyDown = interactive
    ? (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }
    : undefined;

  return (
    <div
      className={`${baseStyles} ${variants[variant]} ${hoverStyles} ${className}`}
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
};

export default Card;
