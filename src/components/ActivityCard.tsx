import { useState } from 'react';
import { motion } from 'framer-motion';
import type { SnapshotItem } from '@/lib/types';
import { useStore } from '@/data/store';
import { ctxFor } from '@/lib/selectors';
import { autoCompletion, completionOf, itemCompletion, rawValue } from '@/lib/scoring';
import { setHabitValue, setProgress } from '@/data/actions';
import { Button, Icon, Sheet, Stepper, cx, useUI, Field } from './ui';
import { navigate } from './router';

const AUTO_HINT: Record<string, string> = {
  plan: 'Se completa al planificar tu día',
  growthLog: 'Se completa al registrar un avance en Mi 1%',
  learning: 'Se completa al registrar un aprendizaje',
  applied: 'Se completa al marcar un aprendizaje como aplicado',
  tomorrow: 'Se completa en la evaluación nocturna',
  improve: 'Se completa en la evaluación nocturna',
  habit: 'Se completa al cumplir cualquier hábito',
  focus: 'Se completa con un bloque de concentración',
};

export function ActivityCard({ item, date, compact }: { item: SnapshotItem; date: string; compact?: boolean }) {
  const s = useStore();
  const ui = useUI();
  const day = s.days.get(date);
  const ctx = ctxFor(s, date);
  const raw = rawValue(item, day, ctx);
  const comp = itemCompletion(item, day, ctx);
  const auto = autoCompletion(item, day, ctx);
  const done = comp >= 1;
  const dim = s.dimensions.find((d) => d.id === item.dimensionId);
  const color = dim?.color ?? '#4F80FF';
  const goal = item.goalId ? s.goals.find((g) => g.id === item.goalId) : undefined;
  const title = item.mainTask && day?.plan?.mainTask ? day.plan.mainTask : item.name;
  const [evOpen, setEvOpen] = useState(false);
  const [evText, setEvText] = useState(day?.evidence[item.itemId] ?? '');

  async function commit(value: number, evidence?: string) {
    const before = raw;
    const beforeComp = comp;
    if (item.source === 'habit') {
      const h = s.habits.find((x) => `habit:${x.id}` === item.itemId);
      if (h) await setHabitValue(h, date, value);
    } else await setProgress(date, item.itemId, value, evidence);
    const newComp = Math.max(completionOf(item, value), auto);
    const delta = (newComp - beforeComp) * item.points;
    if (delta > 0) {
      ui.burst(delta);
      if (navigator.vibrate) navigator.vibrate(12);
    }
    if (newComp >= 1 && beforeComp < 1) {
      ui.toast({
        text: `¡${title.length > 32 ? 'Actividad' : title} completada!`,
        icon: 'CheckCircle2',
        undo: async () => {
          if (item.source === 'habit') {
            const h = s.habits.find((x) => `habit:${x.id}` === item.itemId);
            if (h) await setHabitValue(h, date, before);
          } else await setProgress(date, item.itemId, before);
        },
      });
    }
  }

  const earned = Math.round(comp * item.points * 10) / 10;

  return (
    <motion.div layout className={cx('card relative overflow-hidden p-4', done && 'ring-1 ring-grow/40')}>
      {done && <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} className="absolute inset-x-0 top-0 h-1 origin-left" style={{ background: color }} />}
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ background: `${color}1c`, color }}>
          <Icon name={item.icon ?? dim?.icon} size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className={cx('font-semibold leading-snug', done && 'text-slate-400 line-through decoration-2 dark:text-slate-500')}>{title}</p>
              <p className="muted mt-0.5 truncate text-xs">
                {item.mainTask && day?.plan?.mainTask ? 'Tarea principal · ' : ''}
                {dim?.name}
                {goal ? ` · ${goal.name}` : ''}
                {item.time ? ` · ${item.time}` : ''}
              </p>
            </div>
            <span className={cx('tabular shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold', done ? 'bg-grow/15 text-grow' : 'bg-slate-100 text-slate-500 dark:bg-ink-800 dark:text-muted')}>
              {done ? `+${earned}` : comp > 0 ? `${earned}/${item.points}` : `+${item.points}`} pts
            </span>
          </div>

          {!compact && (item.type === 'quantity' || item.type === 'time') && item.target ? (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-ink-800">
              <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${comp * 100}%` }} />
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {item.auto && auto >= 1 ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-grow">
                <Icon name="Sparkles" size={14} /> Completado automáticamente
              </span>
            ) : item.auto ? (
              <span className="muted text-xs">{AUTO_HINT[item.auto]}</span>
            ) : (
              <span className="muted text-xs">
                {(item.type === 'quantity' || item.type === 'time') && item.target ? `${raw} de ${item.target} ${item.unit ?? ''}` : item.type === 'percent' ? `${Math.round(raw * 100)}% completado` : item.type === 'evidence' ? (day?.evidence[item.itemId] ? `“${day.evidence[item.itemId].slice(0, 40)}”` : 'Requiere evidencia') : done ? 'Cumplido' : 'Pendiente'}
              </span>
            )}

            {(item.type === 'binary' || (item.auto && item.type !== 'time')) && !(item.auto && auto >= 1) && (
              <CheckButton done={done} color={color} onClick={() => commit(done ? 0 : 1)} />
            )}
            {item.type === 'percent' && (
              <div className="flex gap-1">
                {[0, 0.25, 0.5, 0.75, 1].map((p) => (
                  <button
                    key={p}
                    onClick={() => commit(p)}
                    className={cx('tabular h-8 rounded-lg px-2 text-[12px] font-bold transition', Math.abs(raw - p) < 0.01 ? 'text-white' : 'bg-slate-100 text-slate-500 dark:bg-ink-800 dark:text-muted')}
                    style={Math.abs(raw - p) < 0.01 ? { background: color } : undefined}
                  >
                    {p * 100}%
                  </button>
                ))}
              </div>
            )}
            {item.type === 'quantity' && !item.auto && <Stepper value={raw} onChange={commit} step={1} unit={item.unit} />}
            {item.type === 'time' && !(item.auto && auto >= 1) && (
              <div className="flex items-center gap-1.5">
                {!item.auto && <Stepper value={raw} onChange={commit} step={5} unit="min" />}
                <button aria-label="Iniciar cronómetro" onClick={() => navigate(`/enfoque?min=${item.target ?? 25}&item=${item.itemId}&date=${date}`)} className="grid h-11 w-11 place-items-center rounded-2xl text-white" style={{ background: color }}>
                  <Icon name="Play" size={16} />
                </button>
              </div>
            )}
            {item.type === 'evidence' && (
              <Button size="sm" variant={done ? 'soft' : 'primary'} icon={done ? 'Pencil' : 'BadgeCheck'} onClick={() => setEvOpen(true)}>
                {done ? 'Editar' : 'Registrar'}
              </Button>
            )}
          </div>
        </div>
      </div>

      <Sheet
        open={evOpen}
        onClose={() => setEvOpen(false)}
        title="Registrar evidencia"
        footer={
          <div className="flex gap-2">
            {done && (
              <Button variant="danger" onClick={() => (commit(0, ''), setEvOpen(false))}>
                Quitar
              </Button>
            )}
            <Button
              full
              disabled={!evText.trim()}
              onClick={() => {
                commit(1, evText.trim());
                setEvOpen(false);
              }}
            >
              Guardar resultado
            </Button>
          </div>
        }
      >
        <Field label="¿Qué resultado verificable alcanzaste?" hint="Una nota, un enlace o una breve descripción.">
          <textarea className="input min-h-[110px]" value={evText} onChange={(e) => setEvText(e.target.value)} placeholder="Ej.: Cerré la venta con el cliente X · https://…" autoFocus />
        </Field>
      </Sheet>
    </motion.div>
  );
}

export function CheckButton({ done, color, onClick, size = 44 }: { done: boolean; color: string; onClick: () => void; size?: number }) {
  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      aria-label={done ? 'Marcar como pendiente' : 'Marcar como cumplido'}
      aria-pressed={done}
      className={cx('grid place-items-center rounded-2xl transition', done ? 'text-white' : 'bg-slate-100 text-slate-400 hover:text-slate-600 dark:bg-ink-800 dark:text-muted')}
      style={{ width: size, height: size, ...(done ? { background: color, boxShadow: `0 8px 20px -8px ${color}` } : {}) }}
    >
      <motion.span key={String(done)} initial={{ scale: 0.4, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
        <Icon name="Check" size={size * 0.45} strokeWidth={3} />
      </motion.span>
    </motion.button>
  );
}
