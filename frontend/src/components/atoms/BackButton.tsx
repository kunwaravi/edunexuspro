import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useGoBack } from '../../hooks/useGoBack';

/** History-aware back button (see hooks/useGoBack). */
interface BackButtonProps {
  label?: string;
  className?: string;
}

const BackButton: React.FC<BackButtonProps> = ({ label = 'Back', className = '' }) => {
  const goBack = useGoBack();
  return (
    <button
      type="button"
      onClick={goBack}
      className={`group inline-flex items-center gap-1.5 w-fit rounded-nx-control px-2.5 py-1.5 text-sm font-semibold text-nx-text-muted hover:text-nx-text hover:bg-nx-raised transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-focus/60 ${className}`}
    >
      <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      {label}
    </button>
  );
};

export default BackButton;
