import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { AnimatePresence, motion, animate } from 'framer-motion';
import clsx from 'clsx';
import { ICONS } from '@/lib/icons';
import { WEEKDAYS_SHORT } from '@/lib/dates';

export const cx = clsx;

// ---------- Ícono ----------
export function Icon({ name, size = 18, className, strokeWidth = 2, color }: { name?: string; size?: number; className?: string; strokeWidth?: number; color?: string }) {
  const C = (name && ICONS[name]) || ICONS.Circle;
  return <C size={size} className={className} strokeWidth={strokeWidth} color={color} aria-hidden />;
}

// ---------- Botones ----------
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  full?: boolean;
};
export function Button({ variant = 'primary', size = 'md', icon, full, className, children, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex select-none items-center whitespace-nowrap justify-center gap-2 font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'h-9 rounded-xl px-3 text-[13px]',
        size === 'md' && 'h-11 rounded-2xl px-4 text-sm',
        size === 'lg' && 'h-14 rounded-2xl px-6 text-[15px]',
        variant === 'primary' && 'bg-[var(--accent)] text-white shadow-glow hover:brightness-110',
        variant === 'secondary' && 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-ink-950 dark:hover:bg-slate-100',
        variant === 'soft' && 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-ink-800 dark:text-slate-200 dark:hover:bg-ink-700',
        variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-ink-800',
        variant === 'danger' && 'bg-red-500/10 text-red-500 hover:bg-red-500/20',
        full && 'w-full',
        className,
      )}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 18} />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, className, size = 18, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string; size?: number }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...rest}
      className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95 disabled:opacity-40 dark:text-muted dark:hover:bg-ink-800 dark:hover:text-white', className)}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

// ---------- Tarjeta ----------
export function Card({ children, className, onClick, as = 'div' }: { children: ReactNode; className?: string; onClick?: () => void; as?: 'div' | 'section' | 'button' }) {
  const C = as as any;
  return (
    <C onClick={onClick} className={cx('card', onClick && 'cursor-pointer text-left transition hover:-translate-y-0.5', className)}>
      {children}
    </C>
  );
}

export function SectionTitle({ title, action, subtitle }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
        {subtitle && <p className="muted text-[13px]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action, back }: { title: string; subtitle?: string; action?: ReactNode; back?: () => void }) {
  return (
    <header className="mb-6 flex items-start justify-between gap-4">
      <div className="flex items-start gap-2">
        {back && <IconButton icon="ChevronLeft" label="Volver" onClick={back} className="-ml-2" />}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-[28px]">{title}</h1>
          {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}

// ---------- Número animado ----------
export function AnimatedNumber({ value, className, decimals = 0 }: { value: number; className?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  useEffect(() => {
    const c = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = v.toFixed(decimals);
      },
    });
    prev.current = value;
    return () => c.stop();
  }, [value, decimals]);
  return <span ref={ref} className={className}>{value.toFixed(decimals)}</span>;
}

// ---------- Anillo de progreso ----------
export function Ring({ value, size = 220, stroke = 18, color, track = true, children }: { value: number; size?: number; stroke?: number; color?: string; track?: boolean; children?: ReactNode; id?: string }) {
  const id = `rg${useId().replace(/:/g, '')}`;
  const strokeColor = color ?? `url(#${id})`;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${Math.round(pct)} por ciento`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="55%" stopColor="#4F80FF" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        {track && <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-100 dark:stroke-ink-800" />}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (pct / 100) * c }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function MiniRing({ value, color, size = 44, stroke = 5, children }: { value: number; color: string; size?: number; stroke?: number; children?: ReactNode }) {
  return (
    <Ring value={value} size={size} stroke={stroke} color={color} id={`mr-${color.slice(1)}`}>
      {children}
    </Ring>
  );
}

export function ProgressBar({ value, color = 'var(--accent)', className, height = 8 }: { value: number; color?: string; className?: string; height?: number }) {
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-slate-100 dark:bg-ink-800', className)} style={{ height }} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

// ---------- Controles ----------
export function Segmented<T extends string>({ options, value, onChange, className }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1 dark:bg-ink-800', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx('relative h-9 shrink-0 rounded-xl px-3 text-[13px] font-semibold transition', o.value === value ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-muted dark:hover:text-white')}
        >
          {o.value === value && <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 rounded-xl bg-white shadow-sm dark:bg-ink-700" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, color, icon }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string; icon?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex h-10 items-center gap-2 rounded-2xl px-3.5 text-[13px] font-semibold ring-1 transition active:scale-[0.97]',
        active ? 'bg-[var(--accent)]/10 text-[var(--accent)] ring-[var(--accent)]' : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-300 dark:bg-ink-800 dark:text-slate-300 dark:ring-white/5 dark:hover:ring-white/15',
      )}
      style={active && color ? { color, boxShadow: `inset 0 0 0 1px ${color}`, background: `${color}18` } : undefined}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

export function Stepper({ value, onChange, min = 0, max = 9999, step = 1, unit }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string }) {
  return (
    <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-ink-800">
      <button aria-label="Disminuir" onClick={() => onChange(Math.max(min, value - step))} className="grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-white active:scale-90 dark:text-slate-300 dark:hover:bg-ink-700">
        <Icon name="Minus" size={16} />
      </button>
      <div className="tabular min-w-[44px] text-center text-[15px] font-bold">
        {value}
        {unit && <span className="muted ml-1 text-[11px] font-medium">{unit}</span>}
      </div>
      <button aria-label="Aumentar" onClick={() => onChange(Math.min(max, value + step))} className="grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-white active:scale-90 dark:text-slate-300 dark:hover:bg-ink-700">
        <Icon name="Plus" size={16} />
      </button>
    </div>
  );
}

export function ScalePicker({ value, onChange, from = 1, to = 10, color = 'var(--accent)', label }: { value?: number; onChange: (v: number) => void; from?: number; to?: number; color?: string; label?: string }) {
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${nums.length}, minmax(0,1fr))` }}>
      {nums.map((n) => {
        const on = value === n;
        const filled = value !== undefined && n <= value;
        return (
          <button
            key={n}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(n)}
            className={cx('tabular h-11 rounded-xl text-sm font-bold transition active:scale-90', filled ? 'text-white' : 'bg-slate-100 text-slate-500 dark:bg-ink-800 dark:text-muted', on && 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-ink-900')}
            style={filled ? { background: color, opacity: 0.45 + (n / to) * 0.55, ...(on ? ({ '--tw-ring-color': color } as any) : {}) } : undefined}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

export function DaysPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="flex gap-1.5">
      {order.map((d) => {
        const on = value.includes(d);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={on}
            aria-label={['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d]}
            onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort())}
            className={cx('h-10 flex-1 rounded-xl text-[13px] font-bold transition', on ? 'bg-[var(--accent)] text-white' : 'bg-slate-100 text-slate-500 dark:bg-ink-800 dark:text-muted')}
          >
            {WEEKDAYS_SHORT[d]}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="muted mt-1 block text-xs">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-[var(--accent)]' : 'bg-slate-200 dark:bg-ink-700')}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow', checked ? 'right-1' : 'left-1')} />
    </button>
  );
}

export function Empty({ icon = 'Sparkles', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-ink-800 dark:text-muted">
        <Icon name={icon} size={24} />
      </div>
      <p className="font-bold">{title}</p>
      {text && <p className="muted mt-1 max-w-sm text-sm">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ---------- Sheet / modal ----------
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            className={cx('relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-white shadow-2xl dark:bg-ink-900 sm:rounded-[28px]', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-ink-700 sm:hidden" />
            {title && (
              <div className="flex items-center justify-between px-5 pb-2 pt-4 sm:px-6">
                <h3 className="text-lg font-bold tracking-tight">{title}</h3>
                <IconButton icon="X" label="Cerrar" onClick={onClose} className="-mr-2" />
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>
            {footer && <div className="safe-bottom border-t border-slate-100 px-5 py-4 dark:border-white/5 sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ---------- Toasts y confirmaciones ----------
interface ToastMsg {
  id: number;
  text: string;
  icon?: string;
  undo?: () => void;
  tone?: 'ok' | 'xp' | 'error';
}
interface UICtx {
  toast: (t: Omit<ToastMsg, 'id'>) => void;
  confirm: (o: { title: string; text?: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean>;
  burst: (points: number) => void;
}
const UIContext = createContext<UICtx | null>(null);
export const useUI = () => useContext(UIContext)!;

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [bursts, setBursts] = useState<{ id: number; points: number }[]>([]);
  const [dialog, setDialog] = useState<null | { title: string; text?: string; confirmLabel?: string; danger?: boolean; resolve: (v: boolean) => void }>(null);
  const idRef = useRef(1);

  const toast = useCallback((t: Omit<ToastMsg, 'id'>) => {
    const id = idRef.current++;
    setToasts((x) => [...x.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), t.undo ? 5000 : 2600);
  }, []);
  const burst = useCallback((points: number) => {
    const id = idRef.current++;
    setBursts((b) => [...b, { id, points }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1400);
  }, []);
  const confirm = useCallback((o: { title: string; text?: string; confirmLabel?: string; danger?: boolean }) => new Promise<boolean>((resolve) => setDialog({ ...o, resolve })), []);

  return (
    <UIContext.Provider value={{ toast, confirm, burst }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={cx('pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl', t.tone === 'error' ? 'bg-red-500 text-white' : 'bg-slate-900 text-white dark:bg-white dark:text-ink-950')}
            >
              {t.icon && <Icon name={t.icon} size={18} />}
              <span>{t.text}</span>
              {t.undo && (
                <button
                  onClick={() => {
                    t.undo!();
                    setToasts((x) => x.filter((y) => y.id !== t.id));
                  }}
                  className="ml-1 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[13px] dark:bg-ink-950/10"
                >
                  <Icon name="Undo2" size={14} /> Deshacer
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="pointer-events-none fixed inset-0 z-[70] grid place-items-center">
        <AnimatePresence>
          {bursts.map((b) => (
            <motion.div
              key={b.id}
              initial={{ opacity: 0, y: 20, scale: 0.6 }}
              animate={{ opacity: [0, 1, 1, 0], y: -60, scale: 1.15 }}
              transition={{ duration: 1.3, times: [0, 0.15, 0.7, 1] }}
              className="absolute rounded-full bg-gradient-to-r from-grow via-prod to-learn px-5 py-2 text-xl font-extrabold text-white shadow-glow"
            >
              +{Math.round(b.points * 10) / 10} pts
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Sheet open={!!dialog} onClose={() => (dialog?.resolve(false), setDialog(null))} title={dialog?.title}>
        {dialog?.text && <p className="muted mb-5 text-sm">{dialog.text}</p>}
        <div className="flex gap-2">
          <Button variant="soft" full onClick={() => (dialog?.resolve(false), setDialog(null))}>
            Cancelar
          </Button>
          <Button variant={dialog?.danger ? 'danger' : 'primary'} full onClick={() => (dialog?.resolve(true), setDialog(null))}>
            {dialog?.confirmLabel ?? 'Confirmar'}
          </Button>
        </div>
      </Sheet>
    </UIContext.Provider>
  );
}

export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string; size?: number }) {
  return photo ? (
    <img src={photo} alt={name} className="rounded-full object-cover ring-2 ring-white dark:ring-ink-800" style={{ width: size, height: size }} />
  ) : (
    <div className="grid place-items-center rounded-full bg-gradient-to-br from-grow via-prod to-learn font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {(name || 'D').charAt(0).toUpperCase()}
    </div>
  );
}

export function Stat({ label, value, sub, icon, color }: { label: string; value: ReactNode; sub?: ReactNode; icon: string; color: string }) {
  return (
    <div className="card card-pad flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        <span className="grid h-8 w-8 place-items-center rounded-xl" style={{ background: `${color}1f`, color }}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <div className="tabular text-[28px] font-extrabold leading-none tracking-tight">{value}</div>
      {sub && <div className="muted text-xs">{sub}</div>}
    </div>
  );
}
