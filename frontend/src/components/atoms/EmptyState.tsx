import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Optional single call to action — e.g. "Clear Search & Filters". */
  action?: EmptyStateAction;
  /** Use when the emptiness is good news (e.g. "no pending reviews"). */
  tone?: 'neutral' | 'positive';
  className?: string;
}

/**
 * Rendered when a fetch SUCCEEDED and genuinely returned nothing.
 *
 * Deliberately distinct from ErrorState: this says "there is nothing here",
 * which is only ever true after a successful response. Use ErrorState for
 * failures so the two can never be confused.
 */
const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Inbox,
  title,
  description,
  action,
  tone = 'neutral',
  className = '',
}) => (
  <div
    className={`rounded-nx-panel border p-10 text-center space-y-3 max-w-lg mx-auto ${
      tone === 'positive'
        ? 'border-nx-success/30 bg-nx-success/10'
        : 'border-nx-border bg-nx-surface'
    } ${className}`}
  >
    <Icon
      className={tone === 'positive' ? 'text-nx-success mx-auto' : 'text-nx-text-subtle mx-auto'}
      size={30}
      aria-hidden="true"
    />
    <p className="text-nx-text text-sm font-semibold">{title}</p>
    {description && <p className="text-nx-text-muted text-xs leading-relaxed">{description}</p>}
    {action && (
      <button
        type="button"
        onClick={action.onClick}
        className="inline-flex items-center gap-1.5 text-xs font-black text-nx-warning hover:brightness-110 uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-focus/60 rounded"
      >
        {action.label}
      </button>
    )}
  </div>
);

export default EmptyState;
