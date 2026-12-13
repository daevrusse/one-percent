import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { DayReview, Emotions } from '@/lib/types';
import { saveReview } from '@/data/actions';
import { ctxFor, lastWeekCompare, scoreFor } from '@/lib/selectors';
import { itemCompletion, scoreColor, scoreLabel } from '@/lib/scoring';
import { minutesToLabel } from '@/lib/dates';
import { Wizard, Question } from '@/components/Wizard';
import { ActivityCard } from '@/components/ActivityCard';
import { AnimatedNumber, Button, Field, Icon, Ring, Stepper, useUI } from '@/components/ui';
import { navigate } from '@/components/router';

const Q1 = [
  { k: 'closer', q: '¿Qué hice hoy que me acercó a mis metas?' },
  { k: 'better', q: '¿En qué fui un 1% mejor?' },
  { k: 'learned', q: '¿Qué aprendí hoy?' },
  { k: 'blocker', q: '¿Qué me impidió avanzar?', optional: true },
] as const;
const Q2 = [
  { k: 'proud', q: '¿Qué hice bien y merezco reconocerme?' },
  { k: 'different', q: '¿Qué haría diferente mañana?', optional: true },
  { k: 'firstAction', q: '¿Cuál será mi primera acción mañana?' },
] as const;

const EMO: { k: keyof Emotions; l: string; c: string }[] = [
  { k: 'energy', l: 'Energía', c: '#FB923C' },
  { k: 'motivation', l: 'Motivación', c: '#4F80FF' },
  { k: 'stress', l: 'Estrés', c: '#F472B6' },
  { k: 'focus', l: 'Concentración', c: '#A78BFA' },
  { k: 'satisfaction', l: 'Satisfacción', c: '#34D399' },
];

function messageFor(score: number | null, name: string) {
  if (score === null) return `Gracias por cerrar tu día, ${name}. Registrar ya es un paso.`;
  if (score >= 90) return `Día excepcional, ${name}. Así se construye la persona que quieres ser.`;
  if (score >= 70) return `Muy buen trabajo, ${name}. Cada día así suma a tu futuro.`;
  if (score >= 50) return `Avanzaste, ${name}. Mañana, un paso más.`;
  return `Hoy fue un día para aprender, ${name}. Descansa: mañana es una nueva oportunidad.`;
}

export default function Review() {
  const s = useStore();
  const ui = useUI();
  const t = s.today;
  const day = s.days.get(t);
  const ctx = ctxFor(s, t);
  const growthToday = s.growth.filter((g) => g.date === t);
  const completedNames = (day?.snapshot ?? []).filter((it) => itemCompletion(it, day, ctx) >= 1).map((it) => (it.mainTask && day?.plan?.mainTask ? day.plan.mainTask : it.name));

  const prefill = useMemo<DayReview>(() => {
    const ex = day?.review;
    return {
      answers: {
        closer: ex?.answers.closer ?? (completedNames.length ? completedNames.slice(0, 3).join(', ') : ''),
        better: ex?.answers.better ?? (day?.plan?.onePercent?.done ? day.plan.onePercent.description : ''),
        learned: ex?.answers.learned ?? growthToday.map((g) => g.learned).filter(Boolean).join(' · '),
        blocker: ex?.answers.blocker ?? '',
        proud: ex?.answers.proud ?? '',
        different: ex?.answers.different ?? '',
        firstAction: ex?.answers.firstAction ?? '',
      },
      emotions: { energy: day?.plan?.energy, ...ex?.emotions },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [r, setR] = useState<DayReview>(prefill);
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  const total = 4;

  useEffect(() => {
    const id = setTimeout(() => saveReview(t, r), 400);
    return () => clearTimeout(id);
  }, [r, t]);

  const setA = (k: string, v: string) => setR((x) => ({ ...x, answers: { ...x.answers, [k]: v } }));
  const setE = (k: keyof Emotions, v: number) => setR((x) => ({ ...x, emotions: { ...x.emotions, [k]: v } }));

  async function close() {
    await saveReview(t, r, true);
    setClosed(true);
    ui.toast({ text: 'Día cerrado · +5 XP', icon: 'Moon' });
  }

  if (closed) {
    const sc = scoreFor(s, t);
    const wk = lastWeekCompare(s);
    const minutes = growthToday.reduce((a, g) => a + g.minutes, 0) + ctx.focus.reduce((a, f) => a + f.minutes, 0);
    const biggest = day?.plan?.mainTask && completedNames.includes(day.plan.mainTask) ? day.plan.mainTask : completedNames[0];
    return (
      <div className="mx-auto max-w-xl">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative overflow-hidden p-7 text-center">
          <Confetti />
          <p className="label">Cierre del día</p>
          <div className="mt-4 flex justify-center">
            <Ring value={sc.score ?? 0} size={190} stroke={16} id="closeRing">
              <div>
                <p className="tabular text-5xl font-extrabold">{sc.score !== null ? <AnimatedNumber value={sc.score} /> : '—'}</p>
                <p className="text-sm font-semibold" style={{ color: scoreColor(sc.score) }}>{scoreLabel(sc.score)}</p>
              </div>
            </Ring>
          </div>
          <p className="mx-auto mt-5 max-w-sm text-lg font-bold leading-snug">{messageFor(sc.score, s.settings.name)}</p>
          <div className="mt-6 grid grid-cols-3 gap-2 text-left">
            {[
              { l: 'Actividades', v: `${sc.completed}/${sc.total}` },
              { l: 'Tiempo invertido', v: minutesToLabel(minutes) },
              { l: 'Vs. semana anterior', v: wk.delta !== null ? `${wk.delta >= 0 ? '+' : ''}${wk.delta}` : '—' },
            ].map((x) => (
              <div key={x.l} className="rounded-2xl bg-slate-50 p-3 dark:bg-ink-800/60">
                <p className="muted text-[11px] font-semibold">{x.l}</p>
                <p className="tabular text-lg font-extrabold">{x.v}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 text-left">
            {biggest && <Row icon="Trophy" l="Mayor logro" v={biggest} />}
            {r.answers.learned && <Row icon="Lightbulb" l="Aprendizaje principal" v={r.answers.learned} />}
            {r.answers.firstAction && <Row icon="Flag" l="Prioridad de mañana" v={r.answers.firstAction} />}
          </div>
          <Button size="lg" full className="mt-6" onClick={() => navigate('/')}>
            Volver al inicio
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <Wizard
      step={step}
      total={total}
      onBack={() => setStep(step - 1)}
      onNext={() => (step < total - 1 ? setStep(step + 1) : close())}
      onClose={() => navigate('/')}
      nextLabel={step === total - 1 ? 'Cerrar mi día' : 'Continuar'}
    >
      {step === 0 && (
        <Question eyebrow="Evaluación nocturna · 3 minutos" title="Así fue tu día" hint="Actualiza lo que falte antes de reflexionar.">
          <div className="space-y-3">
            {(day?.snapshot ?? []).map((it) => (
              <ActivityCard key={it.itemId} item={it} date={t} compact />
            ))}
          </div>
        </Question>
      )}
      {step === 1 && (
        <Question title="Reflexiona un momento" hint="Algunas respuestas ya se completaron con lo que registraste hoy.">
          <div className="space-y-4">
            {Q1.map((q) => (
              <Field key={q.k} label={`${q.q}${'optional' in q ? ' (opcional)' : ''}`}>
                <textarea className="input min-h-[70px]" value={(r.answers as any)[q.k] ?? ''} onChange={(e) => setA(q.k, e.target.value)} />
              </Field>
            ))}
          </div>
        </Question>
      )}
      {step === 2 && (
        <Question title="Reconócete y prepara mañana">
          <div className="space-y-4">
            {Q2.map((q) => (
              <Field key={q.k} label={`${q.q}${'optional' in q ? ' (opcional)' : ''}`}>
                <textarea className="input min-h-[70px]" value={(r.answers as any)[q.k] ?? ''} onChange={(e) => setA(q.k, e.target.value)} />
              </Field>
            ))}
          </div>
        </Question>
      )}
      {step === 3 && (
        <Question title="¿Cómo terminas el día?" hint="Este registro no afecta tu puntuación.">
          <div className="space-y-5">
            {EMO.map((e) => (
              <div key={e.k}>
                <div className="mb-2 flex justify-between text-sm font-semibold">
                  <span>{e.l}</span>
                  <span className="tabular" style={{ color: e.c }}>{(r.emotions[e.k] as number) ?? '—'}/10</span>
                </div>
                <input type="range" min={1} max={10} value={(r.emotions[e.k] as number) ?? 5} onChange={(ev) => setE(e.k, Number(ev.target.value))} className="w-full" style={{ accentColor: e.c }} aria-label={e.l} />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Field label="Horas de sueño (anoche)">
                <Stepper value={r.emotions.sleepHours ?? 7} onChange={(v) => setE('sleepHours', v)} step={0.5} max={14} unit="h" />
              </Field>
              <Field label="Minutos de distracciones">
                <Stepper value={r.emotions.distractionMin ?? 0} onChange={(v) => setE('distractionMin', v)} step={15} max={600} unit="min" />
              </Field>
            </div>
          </div>
        </Question>
      )}
    </Wizard>
  );
}

function Row({ icon, l, v }: { icon: string; l: string; v: string }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-ink-800/60">
      <Icon name={icon} size={18} className="mt-0.5 text-[var(--accent)]" />
      <div>
        <p className="muted text-[11px] font-semibold">{l}</p>
        <p className="text-sm font-semibold">{v}</p>
      </div>
    </div>
  );
}

export function Confetti() {
  const colors = ['#34D399', '#4F80FF', '#A78BFA', '#FB923C', '#F472B6'];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: 28 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute h-2 w-1.5 rounded-sm"
          style={{ background: colors[i % 5], left: `${(i * 37) % 100}%`, top: -10 }}
          initial={{ y: -20, rotate: 0, opacity: 1 }}
          animate={{ y: 520, rotate: 360 * (i % 2 ? 1 : -1), opacity: 0 }}
          transition={{ duration: 2.2 + (i % 5) * 0.3, delay: (i % 7) * 0.08, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}
