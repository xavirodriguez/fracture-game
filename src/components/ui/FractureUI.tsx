import type { ButtonHTMLAttributes, ReactNode } from 'react';

/**
 * Marca geométrica mínima de fractura: dos piezas desplazadas por un corte limpio.
 */
export function FractureMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <polygon points="3,4 16,4 9,19 3,19" fill="#F4F3EF" />
      <polygon points="18.2,5 21,5 21,20 11.4,20" fill="#FF633D" />
    </svg>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline-accent';
type ButtonSize = 'sm' | 'md' | 'lg';

interface FractureButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  chamfer?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#FF633D] text-[#0B0C0F] font-semibold hover:bg-[#FF7A59] active:bg-[#E54E29] disabled:bg-[#22252D] disabled:text-[#9296A1]',
  secondary:
    'bg-[#17191F] text-[#F4F3EF] border border-[#2E323C] font-medium hover:bg-[#22252D] hover:border-[#454A58] active:bg-[#0B0C0F] disabled:opacity-45 disabled:hover:bg-[#17191F] disabled:hover:border-[#2E323C]',
  ghost:
    'bg-transparent text-[#9296A1] border border-[#2E323C] font-medium hover:text-[#F4F3EF] hover:border-[#454A58] active:bg-[#22252D]/60 disabled:opacity-40',
  'outline-accent':
    'bg-transparent text-[#FF633D] border border-[#FF633D]/70 font-semibold hover:bg-[#FF633D]/12 hover:border-[#FF633D] active:bg-[#FF633D]/20 disabled:opacity-40',
  danger:
    'bg-[#FF4D6D] text-[#0B0C0F] font-semibold hover:bg-[#FF6B85] active:bg-[#E03556] disabled:bg-[#22252D] disabled:text-[#9296A1]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-xs',
  lg: 'px-6 py-3 text-sm',
};

export function FractureButton({
  variant = 'secondary',
  size = 'md',
  chamfer,
  className = '',
  type = 'button',
  disabled,
  children,
  ...rest
}: FractureButtonProps) {
  const useChamfer = chamfer ?? variant === 'primary';
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors duration-150 fracture-focus ${
        disabled ? 'cursor-not-allowed' : 'cursor-pointer'
      } ${useChamfer ? 'clip-fracture-sm' : ''} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

type BarTone = 'accent' | 'neutral' | 'success' | 'error' | 'warning';

const BAR_FILL: Record<BarTone, string> = {
  accent: 'bg-[#FF633D]',
  neutral: 'bg-[#F4F3EF]',
  success: 'bg-[#3DDC97]',
  error: 'bg-[#FF4D6D]',
  warning: 'bg-[#E8C15D]',
};

interface FractureBarProps {
  value: number;
  tone?: BarTone;
  segments?: number;
  heightClass?: string;
  className?: string;
}

export function FractureBar({
  value,
  tone = 'neutral',
  segments,
  heightClass = 'h-1.5',
  className = '',
}: FractureBarProps) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`relative w-full bg-[#22252D] overflow-hidden ${heightClass} ${className}`}>
      <div
        className={`h-full transition-[width] duration-100 ease-out ${BAR_FILL[tone]}`}
        style={{ width: `${pct}%` }}
      />
      {segments && segments > 1 && Array.from({ length: segments - 1 }).map((_, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-px bg-[#0B0C0F]/90"
          style={{ left: `${((idx + 1) / segments) * 100}%` }}
        />
      ))}
    </div>
  );
}

interface FractureToggleProps {
  active: boolean;
  onClick: () => void;
  label: string;
  ariaLabel?: string;
  className?: string;
}

export function FractureToggle({
  active,
  onClick,
  label,
  ariaLabel,
  className = '',
}: FractureToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`px-2.5 py-1.5 border text-[11px] font-mono-tabular transition-colors duration-150 whitespace-nowrap cursor-pointer fracture-focus ${
        active
          ? 'border-[#FF633D] bg-[#FF633D]/14 text-[#F4F3EF]'
          : 'border-[#2E323C] bg-transparent text-[#9296A1] hover:text-[#F4F3EF] hover:border-[#454A58]'
      } ${className}`}
    >
      {label}
    </button>
  );
}
