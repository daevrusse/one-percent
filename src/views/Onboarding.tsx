import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { GOAL_CATEGORIES } from '@/lib/types';
import { blankGoal, resyncToday, saveGoal, saveHabit, saveSettings } from '@/data/actions';
import { db, setMode } from '@/data/db';
import { Wizard, Question } from '@/components/Wizard';
import { Button, Chip, Field, Icon, Segmented, cx } from '@/components/ui';
import { navigate } from '@/components/router';
import { notifPermission, registerSW, requestPermission } from '@/lib/notifications';

const PRESETS: { id: string; label: string; desc: string; w: Record<string, number> }[] = [
  { id: 'equilibrado', label: 'Equilibrado', desc: 'Metas 40 · Crecimiento 20 · Hábitos 20 · Bienestar 10 · Reflexión 10', w: { metas: 40, crecimiento: 20, habitos: 20, bienestar: 10, reflexion: 10 } },
  { id: 'resultados', label: 'Enfoque en resultados', desc: 'Más peso a metas y proyectos', w: { metas: 50, crecimiento: 15, habitos: 15, bienestar: 10, reflexion: 10 } },
  { id: 'bienestar', label: 'Enfoque en bienestar', desc: 'Más peso a descanso y equilibrio', w: { metas: 30, crecimiento: 20, habitos: 20, bienestar: 20, reflexion: 10 } },
];

export default function Onboarding() {
  const s = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(s.settings.name || 'David');
  const [theme, setTheme] = useState(s.settings.theme);
  const [areas, setAreas] = useState<string[]>(s.settings.areas);
  const [goals, setGoals] = useState<{ name: string; category: string }[]>([
    { name: '', category: s.settings.areas[0] ?? 'Emprendimiento' },
    { name: '', category: s.settings.areas[1] ?? 'Finanzas' },
    { name: '', category: s.settings.areas[2] ?? 'Educación' },
  ]);
  const [habitSel, setHabitSel] = useState<Set<string>>(new Set(s.habits.filter((h) => !h.archived).map((h) => h.id)));
  const [plan, setPlan] = useState(s.settings.reminders.find((r) => r.id === 'plan')!.time);
  const [review, setReview] = useState(s.settings.reminders.find((r) => r.id === 'review')!.time);
  const [notif, setNotif] = useState(false);
  const [preset, setPreset] = useState('equilibrado');
  const total = 8;

  async function finish(toPlan: boolean) {
    await saveSettings({
      name: name.trim() || 'David',
      theme,
      areas,
      onboarded: true,
      notificationsEnabled: notif,
      reminders: s.settings.reminders.map((r) => (r.id === 'plan' ? { ...r, time: plan } : r.id === 'review' ? { ...r, time: review } : r)),
    });
    for (const g of goals.filter((x) => x.name.trim())) await saveGoal(blankGoal({ name: g.name.trim(), category: g.category, level: 'anual' }));
    for (const h of s.habits) if (habitSel.has(h.id) === !!h.archived) await saveHabit({ ...h, archived: !habitSel.has(h.id) });
    const w = PRESETS.find((p) => p.id === preset)!.w;
    if (preset !== 'equilibrado') {
      const items = await db.items.toArray();
      for (const dim of Object.keys(w)) {
        const its = items.filter((i) => i.dimensionId === dim && !i.archived);
        const sum = its.reduce((a, i) => a + i.points, 0) || 1;
        for (const i of its) await db.items.put({ ...i, points: Math.max(1, Math.round((i.points / sum) * w[dim])) });
      }
      await resyncToday();
    }
    navigate(toPlan ? '/planificar' : '/');
  }

  const skipAll = async () => {
    await saveSettings({ onboarded: true });
    navigate('/');
  };

  if (step === 0)
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-160px)] max-w-xl flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 16 }} className="relative mb-8">
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-grow via-prod to-learn opacity-40 blur-3xl" />
          <svg width="140" height="140" viewBox="0 0 512 512" className="relative">
            <defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#34D399" /><stop offset=".5" stopColor="#4F80FF" /><stop offset="1" stopColor="#A78BFA" /></linearGradient></defs>
            <circle cx="256" cy="256" r="190" fill="none" strokeWidth="44" className="stroke-slate-200 dark:stroke-ink-800" />
            <motion.circle cx="256" cy="256" r="190" fill="none" stroke="url(#og)" strokeWidth="44" strokeLinecap="round" transform="rotate(-90 256 256)" strokeDasharray={1194} initial={{ strokeDashoffset: 1194 }} animate={{ strokeDashoffset: 1194 * 0.25 }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} />
            <text x="256" y="292" textAnchor="middle" fontSize="110" fontWeight="800" className="fill-slate-900 dark:fill-white">1%</text>
          </svg>
        </motion.div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">ONE<span className="text-[var(--accent)]">%</span></h1>
        <p className="mt-2 text-lg font-semibold">Mi mejor versión, un día a la vez.</p>
        <p className="muted mt-4 max-w-sm">Mejorar un 1% cada día parece poco. En un año, cambia tu vida. Configuremos tu sistema en 2 minutos.</p>
        <div className="mt-10 flex w-full max-w-xs flex-col gap-2">
          <Button size="lg" onClick={() => setStep(1)}>Empezar</Button>
          <Button size="lg" variant="soft" icon="Eye" onClick={() => { setMode('demo'); location.hash = '/'; location.reload(); }}>Ver demostración (30 días)</Button>
          <Button variant="ghost" onClick={skipAll}>Omitir y empezar desde cero</Button>
        </div>
      </div>
    );

  return (
    <Wizard step={step} total={total} onBack={() => setStep(step - 1)} onNext={() => (step < total - 1 ? setStep(step + 1) : finish(true))} onClose={skipAll} nextLabel={step === total - 1 ? 'Planificar mi primer día' : 'Continuar'} skip={step === total - 1 ? () => finish(false) : step > 1 ? () => setStep(step + 1) : undefined}>
      {step === 1 && (
        <Question eyebrow="Paso 2 de 8" title="¿Cómo te llamas?">
          <div className="space-y-5">
            <input className="input text-xl font-semibold" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <Field label="Tema visual">
              <Segmented value={theme} onChange={setTheme} options={[{ value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }, { value: 'system', label: 'Sistema' }]} />
            </Field>
          </div>
        </Question>
      )}
      {step === 2 && (
        <Question eyebrow="Paso 3 de 8" title="¿En qué áreas quieres crecer?" hint="Elige todas las que quieras.">
          <div className="flex flex-wrap gap-2">
            {GOAL_CATEGORIES.map((c) => (
              <Chip key={c} active={areas.includes(c)} onClick={() => setAreas(areas.includes(c) ? areas.filter((x) => x !== c) : [...areas, c])}>{c}</Chip>
            ))}
          </div>
        </Question>
      )}
      {step === 3 && (
        <Question eyebrow="Paso 4 de 8" title="Define tus tres metas principales" hint="Puedes ajustarlas después, con valores medibles.">
          <div className="space-y-3">
            {goals.map((g, i) => (
              <div key={i} className="card p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-bold"><span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--accent)] text-xs text-white">{i + 1}</span> Meta {i + 1}</div>
                <input className="input" placeholder={['Ej.: Conseguir 10 clientes', 'Ej.: Ahorrar S/ 6 000', 'Ej.: Inglés nivel B2'][i]} value={g.name} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <select className="input mt-2 py-2 text-sm" value={g.category} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))} aria-label="Categoría">
                  {GOAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            ))}
          </div>
        </Question>
      )}
      {step === 4 && (
        <Question eyebrow="Paso 5 de 8" title="Elige tus hábitos" hint="Empieza con pocos. Puedes crear más cuando quieras.">
          <div className="grid gap-2 sm:grid-cols-2">
            {s.habits.map((h) => {
              const on = habitSel.has(h.id);
              return (
                <button key={h.id} onClick={() => { const n = new Set(habitSel); on ? n.delete(h.id) : n.add(h.id); setHabitSel(n); }} aria-pressed={on} className={cx('flex items-center gap-3 rounded-2xl p-3 text-left transition', on ? 'ring-2' : 'card opacity-70')} style={on ? { background: `${h.color}18`, ['--tw-ring-color' as any]: h.color } : undefined}>
                  <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: `${h.color}22`, color: h.color }}><Icon name={h.icon} size={18} /></span>
                  <span className="flex-1 text-sm font-semibold">{h.name}</span>
                  {on && <Icon name="CheckCircle2" size={18} color={h.color} />}
                </button>
              );
            })}
          </div>
        </Question>
      )}
      {step === 5 && (
        <Question eyebrow="Paso 6 de 8" title="Tus recordatorios" hint="Hora de Lima. Puedes cambiarlos cuando quieras.">
          <div className="space-y-3">
            <div className="card flex items-center justify-between p-4"><span className="flex items-center gap-2 font-semibold"><Icon name="Sun" size={18} className="text-energy" /> Planificación diaria</span><input type="time" className="input w-32 py-2" value={plan} onChange={(e) => setPlan(e.target.value)} /></div>
            <div className="card flex items-center justify-between p-4"><span className="flex items-center gap-2 font-semibold"><Icon name="Moon" size={18} className="text-learn" /> Evaluación nocturna</span><input type="time" className="input w-32 py-2" value={review} onChange={(e) => setReview(e.target.value)} /></div>
            <Button variant={notif ? 'soft' : 'primary'} full icon={notif ? 'Check' : 'Bell'} onClick={async () => { await registerSW(); const p = await requestPermission(); setNotif(p === 'granted'); }}>
              {notif ? 'Notificaciones activadas' : notifPermission() === 'denied' ? 'Bloqueadas en el navegador' : 'Activar notificaciones'}
            </Button>
          </div>
        </Question>
      )}
      {step === 6 && (
        <Question eyebrow="Paso 7 de 8" title="¿Cómo quieres que se evalúe tu día?" hint="Tu puntuación es sobre 100. Cada actividad se puede editar luego.">
          <div className="space-y-2">
            {PRESETS.map((p) => (
              <button key={p.id} onClick={() => setPreset(p.id)} className={cx('w-full rounded-2xl p-4 text-left transition', preset === p.id ? 'bg-[var(--accent)] text-white shadow-glow' : 'card')}>
                <p className="font-bold">{p.label}</p>
                <p className={cx('text-xs', preset === p.id ? 'text-white/80' : 'muted')}>{p.desc}</p>
              </button>
            ))}
          </div>
        </Question>
      )}
      {step === 7 && (
        <Question eyebrow="Paso 8 de 8" title={`Todo listo, ${name || 'David'}`} hint="Ahora haz tu primera planificación: menos de 2 minutos.">
          <div className="card space-y-3 p-5 text-sm">
            <p className="flex items-center gap-2"><Icon name="CheckCircle2" size={16} className="text-grow" /> {areas.length} áreas de crecimiento</p>
            <p className="flex items-center gap-2"><Icon name="CheckCircle2" size={16} className="text-grow" /> {goals.filter((g) => g.name.trim()).length} metas principales</p>
            <p className="flex items-center gap-2"><Icon name="CheckCircle2" size={16} className="text-grow" /> {habitSel.size} hábitos</p>
            <p className="flex items-center gap-2"><Icon name="CheckCircle2" size={16} className="text-grow" /> Recordatorios a las {plan} y {review}</p>
          </div>
        </Question>
      )}
    </Wizard>
  );
}
