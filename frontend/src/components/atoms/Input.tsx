import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

const Input: React.FC<InputProps> = ({
  label,
  error,
  leftIcon,
  icon,
  rightIcon,
  containerClassName = '',
  className = '',
  id,
  ...props
}) => {
  const displayIcon = leftIcon || icon;
  // Task 5: stable id for label/input association + error messaging. `useId` is
  // unique per instance, so callers can omit `id` without risking duplicates;
  // an explicit `id` prop always wins.
  const generatedId = React.useId();
  const inputId = id ?? `input-${generatedId}`;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={`space-y-1.5 ${containerClassName}`}>
      {label && (
        <label htmlFor={inputId} className="text-[12px] font-bold text-nx-text-muted uppercase tracking-wider pl-1">
          {label}
        </label>
      )}
      <div className="relative group">
        {displayIcon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-nx-text-subtle group-focus-within:text-nx-signal transition-colors">
            {displayIcon}
          </div>
        )}
        <input
          id={inputId}
          aria-label={label ? undefined : ((props['aria-label'] as string) || (props.placeholder as string) || 'Input field')}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={`
            w-full bg-nx-raised rounded-nx-card border border-nx-border text-nx-text placeholder:text-nx-text-subtle
            focus:outline-none focus:border-nx-signal focus:ring-1 focus:ring-nx-signal
            transition-colors text-sm py-2.5
            ${displayIcon ? 'pl-10' : 'pl-4'}
            ${rightIcon ? 'pr-10' : 'pr-4'}
            ${error ? 'border-nx-danger focus:border-nx-danger focus:ring-nx-danger' : ''}
            ${className}
          `}
          {...props}
        />
        {rightIcon && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-nx-text-subtle">
            {rightIcon}
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-nx-danger text-[12px] font-semibold pl-1 uppercase tracking-tight">
          ⚠ {error}
        </p>
      )}
    </div>
  );
};

export default Input;
