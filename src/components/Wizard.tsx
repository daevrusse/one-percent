import { type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, IconButton } from './ui';

export function Wizard({
  step, total, onBack, onNext, onClose, nextLabel = 'Continuar', nextDisabled, children, skip, stepLabel,
}: {
  step: number;
  total: number;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  children: ReactNode;
  skip?: () => void;
  stepLabel?: string;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-180px)] max-w-xl flex-col">
      <div className="mb-6 flex items-center gap-3">
        <IconButton icon={step === 0 ? 'X' : 'ChevronLeft'} label={step === 0 ? 'Salir' : 'Atrás'} onClick={step === 0 ? onClose : onBack} />
        <div className="flex-1">
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-800">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-grow via-prod to-learn" animate={{ width: `${((step + 1) / total) * 100}%` }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} />
          </div>
        </div>
        <span className="tabular muted w-12 text-right text-xs font-semibold">{stepLabel ?? `${step + 1}/${total}`}</span>
      </div>
      <div className="relative flex-1">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="sticky bottom-[84px] z-10 mt-8 flex gap-2 bg-gradient-to-t from-paper-50 via-paper-50 pt-4 dark:from-ink-950 dark:via-ink-950 lg:bottom-4">
        {skip && (
          <Button variant="ghost" size="lg" onClick={skip}>
            Omitir
          </Button>
        )}
        <Button size="lg" full onClick={onNext} disabled={nextDisabled}>
          {nextLabel}
        </Button>
      </div>
    </div>
  );
}

export function Question({ eyebrow, title, hint, children }: { eyebrow?: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-widest text-[var(--accent)]">{eyebrow}</p>}
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">{title}</h1>
      {hint && <p className="muted mt-2 text-[15px]">{hint}</p>}
      <div className="mt-7">{children}</div>
    </div>
  );
}
