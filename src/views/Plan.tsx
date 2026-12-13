import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { DayPlan, Obstacle } from '@/lib/types';
import { MOODS, OBSTACLES, ONE_PERCENT_OPTIONS } from '@/lib/defaults';
import { blankGoal, saveGoal, savePlan } from '@/data/actions';
import { Wizard, Question } from '@/components/Wizard';
import { Button, Chip, Field, Icon, ScalePicker, Stepper, cx, useUI } from '@/components/ui';
import { navigate } from '@/components/router';
import { addDays, formatLong } from '@/lib/dates';

export default function Plan() {
  const s = useStore();
  const ui = useUI();
  const t = s.today;
  const existing = s.days.get(t)?.plan;
  const yesterdayFirst = s.days.get(addDays(t, -1))?.review?.answers.firstAction;
  const [p, setP] = useState<DayPlan>(() => ({ mainTask: yesterdayFirst, ...existing }));
  const [step, setStep] = useState(0);
  const [newGoal, setNewGoal] = useState('');
  const [done, setDone] = useState(false);
  const total = 7;

  // Guardado automático de cada respuesta
  useEffect(() => {
    const id = setTimeout(() => savePlan(t, p), 300);
    return () => clearTimeout(id);
  }, [p, t]);

  const set = (patch: Partial<DayPlan>) => setP((x) => ({ ...x, ...patch }));
  const op = p.onePercent;
  const goals = s.goals.filter((g) => !g.completedAt && !g.archived);

  async function finish() {
    await savePlan(t, p, true);
    setDone(true);
    ui.toast({ text: 'Día planificado · +5 XP', icon: 'Sun', tone: 'xp' });
  }

  if (done) {
    const goal = s.goals.find((g) => g.id === p.goalId);
    const mood = MOODS.find((m) => m.v === p.mood);
    return (
      <div className="mx-auto max-w-xl">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card relative overflow-hidden p-7">
          <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-energy/20 blur-3xl" />
          <p className="label">{formatLong(t)}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Tu día está listo ☀️</h1>
          <div className="mt-6 space-y-4">
            {[
              { i: 'Smile', l: 'Cómo te sientes', v: mood ? `${mood.emoji} ${mood.label} · energía ${p.energy ?? '—'}/10` : '—' },
              { i: 'Target', l: 'Meta que impulsas', v: goal?.name ?? '—' },
              { i: 'Star', l: 'Tarea de mayor impacto', v: p.mainTask || '—' },
              { i: 'Sprout', l: 'Mi 1%', v: op ? `${op.description}${op.time ? ` · ${op.time}` : ''}${op.duration ? ` · ${op.duration} min` : ''}` : '—' },
              { i: 'Shield', l: 'Plan alternativo', v: p.ifThen?.when ? `Si ocurre ${p.ifThen.when}, entonces haré ${p.ifThen.then}.` : p.obstacles?.length ? `Atento a: ${p.obstacles.map((o) => OBSTACLES.find((x) => x.id === o)?.label).join(', ')}` : '—' },
            ].map((r) => (
              <div key={r.l} className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-[var(--accent)] dark:bg-ink-800"><Icon name={r.i} size={17} /></span>
                <div>
                  <p className="muted text-xs font-semibold">{r.l}</p>
                  <p className="font-semibold">{r.v}</p>
                </div>
              </div>
            ))}
          </div>
          <Button size="lg" full className="mt-7" onClick={() => navigate('/')}>
            Estoy listo para avanzar
          </Button>
        </motion.div>
      </div>
    );
  }

  const next = () => (step < total - 1 ? setStep(step + 1) : finish());

  return (
    <Wizard step={step} total={total} onBack={() => setStep(step - 1)} onNext={next} onClose={() => navigate('/')} nextLabel={step === total - 1 ? 'Ver mi día' : 'Continuar'} skip={step >= 5 && step < total - 1 ? next : undefined}>
      {step === 0 && (
        <Question eyebrow="Planificación · 2 minutos" title="¿Cómo te sientes hoy?">
          <div className="grid grid-cols-5 gap-2">
            {MOODS.map((m) => (
              <button key={m.v} onClick={() => (set({ mood: m.v as any }), setTimeout(() => setStep(1), 220))} aria-pressed={p.mood === m.v} className={cx('flex flex-col items-center gap-2 rounded-3xl px-1 py-4 transition active:scale-95', p.mood === m.v ? 'bg-[var(--accent)] text-white shadow-glow' : 'card')}>
                <span className="text-3xl sm:text-4xl">{m.emoji}</span>
                <span className="text-[11px] font-semibold sm:text-xs">{m.label}</span>
              </button>
            ))}
          </div>
        </Question>
      )}
      {step === 1 && (
        <Question title="¿Cuánta energía tienes hoy?" hint="1 = agotado · 10 = al máximo">
          <ScalePicker value={p.energy} onChange={(v) => set({ energy: v })} color="#FB923C" label="Energía" />
          {p.energy !== undefined && p.energy <= 4 && <p className="mt-4 rounded-2xl bg-energy/10 p-4 text-sm text-energy">Con poca energía, elige un 1% pequeño. Avanzar poco también es avanzar.</p>}
        </Question>
      )}
      {step === 2 && (
        <Question title="¿Qué meta quieres impulsar hoy?">
          <div className="space-y-2">
            {goals.map((g) => (
              <button key={g.id} onClick={() => set({ goalId: p.goalId === g.id ? undefined : g.id })} className={cx('flex w-full items-center gap-3 rounded-2xl p-4 text-left transition', p.goalId === g.id ? 'bg-[var(--accent)] text-white' : 'card')}>
                <Icon name="Target" size={18} />
                <span className="flex-1 font-semibold">{g.name}</span>
                <span className="text-xs opacity-70">{g.category}</span>
              </button>
            ))}
            <div className="flex gap-2 pt-2">
              <input className="input" placeholder="Crear una meta nueva…" value={newGoal} onChange={(e) => setNewGoal(e.target.value)} />
              <Button
                icon="Plus"
                aria-label="Crear meta"
                disabled={!newGoal.trim()}
                onClick={async () => {
                  const g = blankGoal({ name: newGoal.trim() });
                  await saveGoal(g);
                  set({ goalId: g.id });
                  setNewGoal('');
                }}
              />
            </div>
          </div>
        </Question>
      )}
      {step === 3 && (
        <Question title="Si solo pudieras completar una tarea hoy, ¿cuál tendría mayor impacto en tu futuro?">
          <div className="space-y-4">
            <input className="input text-lg" value={p.mainTask ?? ''} onChange={(e) => set({ mainTask: e.target.value })} placeholder="Ej.: Enviar la propuesta al cliente" autoFocus maxLength={120} />
            {yesterdayFirst && p.mainTask !== yesterdayFirst && (
              <button className="text-sm font-semibold text-[var(--accent)]" onClick={() => set({ mainTask: yesterdayFirst })}>
                Usar la primera acción que definiste anoche: “{yesterdayFirst}”
              </button>
            )}
            <Field label="Vincular a un proyecto (opcional)">
              <select className="input" value={p.mainTaskProjectId ?? ''} onChange={(e) => set({ mainTaskProjectId: e.target.value || undefined })}>
                <option value="">Sin proyecto</option>
                {s.projects.filter((x) => x.status !== 'completado').map((x) => (
                  <option key={x.id} value={x.id}>{x.name}</option>
                ))}
              </select>
            </Field>
          </div>
        </Question>
      )}
      {step === 4 && (
        <Question title="¿Cuál será tu 1% de hoy?" hint="Una mejora pequeña y concreta.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ONE_PERCENT_OPTIONS.map((o) => (
              <button
                key={o.kind}
                onClick={() => set({ onePercent: { ...op, kind: o.kind, unit: o.unit, qty: op?.kind === o.kind ? op.qty : o.qty, description: op?.kind === o.kind ? op.description : o.kind === 'otro' ? '' : `${o.label} ${o.qty} ${o.unit}` } })}
                className={cx('flex flex-col items-start gap-2 rounded-2xl p-3.5 text-left text-[13px] font-semibold transition active:scale-[0.97]', op?.kind === o.kind ? 'bg-grow text-ink-950' : 'card')}
              >
                <Icon name={o.icon} size={20} />
                {o.label}
              </button>
            ))}
          </div>
          {op && (
            <div className="mt-5 space-y-3">
              <Field label="Descripción">
                <input className="input" value={op.description} onChange={(e) => set({ onePercent: { ...op, description: e.target.value } })} placeholder="Ej.: Estudiar inglés 15 minutos" />
              </Field>
              <div className="flex items-center gap-3">
                <Stepper value={op.qty ?? 0} onChange={(v) => set({ onePercent: { ...op, qty: v, description: op.description.replace(/\d+(?=\s*\S*$)/, String(v)) } })} />
                <input className="input w-36" value={op.unit ?? ''} onChange={(e) => set({ onePercent: { ...op, unit: e.target.value } })} placeholder="unidad" aria-label="Unidad" />
              </div>
            </div>
          )}
        </Question>
      )}
      {step === 5 && (
        <Question title="¿Cuándo lo realizarás?" hint="Ponerle hora aumenta la probabilidad de hacerlo.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Hora">
              <input type="time" className="input text-lg" value={op?.time ?? ''} onChange={(e) => op && set({ onePercent: { ...op, time: e.target.value } })} disabled={!op} />
            </Field>
            <Field label="Duración">
              <Stepper value={op?.duration ?? 15} onChange={(v) => op && set({ onePercent: { ...op, duration: v } })} step={5} unit="min" />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {['07:00', '12:30', '18:00', '21:00'].map((h) => (
              <Chip key={h} active={op?.time === h} onClick={() => op && set({ onePercent: { ...op, time: h } })}>{h}</Chip>
            ))}
          </div>
          {!op && <p className="muted mt-4 text-sm">Primero elige tu 1% en el paso anterior.</p>}
        </Question>
      )}
      {step === 6 && (
        <Question title="¿Qué podría impedirte avanzar?" hint="Anticiparlo te da ventaja.">
          <div className="flex flex-wrap gap-2">
            {OBSTACLES.map((o) => {
              const on = p.obstacles?.includes(o.id as Obstacle);
              return (
                <Chip key={o.id} icon={o.icon} active={on} onClick={() => set({ obstacles: on ? p.obstacles!.filter((x) => x !== o.id) : [...(p.obstacles ?? []), o.id as Obstacle] })}>
                  {o.label}
                </Chip>
              );
            })}
          </div>
          <div className="card mt-6 space-y-3 p-5">
            <p className="text-sm font-bold">Mi plan alternativo</p>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">Si ocurre</span>
              <input className="input flex-1 py-2" value={p.ifThen?.when ?? ''} onChange={(e) => set({ ifThen: { when: e.target.value, then: p.ifThen?.then ?? '' } })} placeholder="me distraigo con el celular" />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">entonces haré</span>
              <input className="input flex-1 py-2" value={p.ifThen?.then ?? ''} onChange={(e) => set({ ifThen: { when: p.ifThen?.when ?? '', then: e.target.value } })} placeholder="lo dejaré en otra habitación 25 min" />
            </div>
          </div>
        </Question>
      )}
    </Wizard>
  );
}
