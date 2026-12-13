import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { addFocus, setProgress } from '@/data/actions';
import { Button, Chip, Field, Icon, PageHeader, Ring, Stepper, useUI } from '@/components/ui';
import { minutesToLabel } from '@/lib/dates';

const KEY = 'onepercent:focus';
interface Running {
  startedAt: number;
  pausedMs: number;
  pausedAt?: number;
  minutes: number;
  label: string;
  projectId?: string;
  item?: string;
  date?: string;
}
const load = (): Running | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
};
const save = (r: Running | null) => {
  try {
    r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY);
  } catch {
    /* sin almacenamiento */
  }
};

export default function Focus({ query }: { query: URLSearchParams }) {
  const s = useStore();
  const ui = useUI();
  const [minutes, setMinutes] = useState(Number(query.get('min')) || 25);
  const [label, setLabel] = useState(s.days.get(s.today)?.plan?.mainTask ?? '');
  const [projectId, setProjectId] = useState(s.days.get(s.today)?.plan?.mainTaskProjectId ?? '');
  const [run, setRun] = useState<Running | null>(load);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const elapsedMs = run ? (run.pausedAt ?? now) - run.startedAt - run.pausedMs : 0;
  const totalMs = (run?.minutes ?? minutes) * 60000;
  const left = Math.max(0, totalMs - elapsedMs);
  const pct = run ? Math.min(100, (elapsedMs / totalMs) * 100) : 0;

  useEffect(() => {
    if (run && !run.pausedAt && left <= 0) finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, run]);

  function start() {
    const r: Running = { startedAt: Date.now(), pausedMs: 0, minutes, label, projectId: projectId || undefined, item: query.get('item') ?? undefined, date: query.get('date') ?? undefined };
    setRun(r);
    save(r);
  }
  function togglePause() {
    if (!run) return;
    const r = run.pausedAt ? { ...run, pausedMs: run.pausedMs + (Date.now() - run.pausedAt), pausedAt: undefined } : { ...run, pausedAt: Date.now() };
    setRun(r);
    save(r);
  }
  async function finish(completed: boolean) {
    if (!run) return;
    const mins = Math.round((completed ? run.minutes * 60000 : elapsedMs) / 60000);
    setRun(null);
    save(null);
    if (mins < 1) {
      ui.toast({ text: 'Bloque cancelado' });
      return;
    }
    const date = run.date ?? s.today;
    await addFocus({ date, minutes: mins, label: run.label || undefined, projectId: run.projectId });
    if (run.item && !run.item.startsWith('habit:')) {
      const day = s.days.get(date);
      const it = day?.snapshot.find((x) => x.itemId === run.item);
      if (it && !it.auto) await setProgress(date, run.item, (day?.progress[run.item] ?? 0) + mins);
    }
    ui.burst(mins);
    ui.toast({ text: `${completed ? '¡Bloque completado!' : 'Bloque registrado'} · ${minutesToLabel(mins)} de enfoque`, icon: 'Timer' });
    if (completed && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        reg?.showNotification('ONE% · Bloque completado', { body: `Excelente: ${mins} minutos de concentración.`, icon: './icon-192.png' });
      } catch {
        /* notificación opcional */
      }
    }
  }

  const mm = String(Math.floor(left / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const todayMin = s.focus.filter((f) => f.date === s.today).reduce((a, f) => a + f.minutes, 0);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Concentración" subtitle={`Hoy llevas ${minutesToLabel(todayMin)} de enfoque.`} back={() => history.back()} />
      <div className="card flex flex-col items-center p-6 sm:p-8">
        <Ring value={run ? pct : 0} size={260} stroke={16} id="focusRing">
          <div className="text-center">
            <motion.p key={run ? 'r' : 'i'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="tabular text-[64px] font-extrabold leading-none tracking-tight">
              {run ? `${mm}:${ss}` : `${String(minutes).padStart(2, '0')}:00`}
            </motion.p>
            <p className="muted mt-2 text-sm">{run ? (run.pausedAt ? 'En pausa' : run.label || 'Enfocado') : 'Listo para empezar'}</p>
          </div>
        </Ring>

        {!run ? (
          <div className="mt-8 w-full space-y-5">
            <div className="flex flex-wrap justify-center gap-2">
              {[15, 25, 45, 60].map((m) => (
                <Chip key={m} active={minutes === m} onClick={() => setMinutes(m)}>
                  {m} min
                </Chip>
              ))}
            </div>
            <div className="flex items-center justify-center gap-3">
              <span className="muted text-sm">Personalizado</span>
              <Stepper value={minutes} onChange={(v) => setMinutes(Math.max(1, v))} step={5} min={1} max={240} unit="min" />
            </div>
            <Field label="¿En qué te enfocarás?">
              <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ej.: Propuesta para cliente" />
            </Field>
            <Field label="Proyecto (opcional)">
              <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Sin proyecto</option>
                {s.projects.filter((p) => p.status !== 'completado').map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Button size="lg" full icon="Play" onClick={start}>
              Iniciar bloque
            </Button>
          </div>
        ) : (
          <div className="mt-8 flex w-full gap-3">
            <Button size="lg" variant="soft" full icon={run.pausedAt ? 'Play' : 'Pause'} onClick={togglePause}>
              {run.pausedAt ? 'Reanudar' : 'Pausar'}
            </Button>
            <Button size="lg" full icon="Square" onClick={() => finish(false)}>
              Terminar y guardar
            </Button>
          </div>
        )}
        {run && (
          <button className="muted mt-4 text-xs underline-offset-4 hover:underline" onClick={() => (setRun(null), save(null))}>
            Cancelar sin guardar
          </button>
        )}
      </div>
      <p className="muted mt-4 flex items-center justify-center gap-2 text-center text-xs">
        <Icon name="Info" size={14} /> El cronómetro sigue corriendo aunque cierres o recargues la app.
      </p>
    </div>
  );
}
