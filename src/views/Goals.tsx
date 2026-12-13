import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { Goal, GoalLevel } from '@/lib/types';
import { GOAL_CATEGORIES } from '@/lib/types';
import { COVER_GRADIENTS } from '@/lib/defaults';
import { blankGoal, deleteGoal, saveGoal, toggleMilestone } from '@/data/actions';
import { uid } from '@/data/db';
import { goalPct, isHabitScheduled } from '@/lib/selectors';
import { diffDays, formatShort, lastNDays } from '@/lib/dates';
import { fileToDataUrl } from '@/lib/image';
import { Button, Card, Chip, Empty, Field, Icon, IconButton, PageHeader, ProgressBar, Segmented, Sheet, Stepper, cx, useUI } from '@/components/ui';
import { navigate } from '@/components/router';

const LEVELS: { value: GoalLevel | 'todas'; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'largo', label: 'Largo plazo' },
  { value: 'anual', label: 'Anuales' },
  { value: 'mensual', label: 'Mensuales' },
];
export const LEVEL_LABEL: Record<GoalLevel, string> = { vision: 'Visión de vida', largo: 'Meta a largo plazo', anual: 'Objetivo anual', mensual: 'Objetivo mensual' };

export default function Goals({ query }: { query: URLSearchParams }) {
  const s = useStore();
  const [level, setLevel] = useState<GoalLevel | 'todas'>('todas');
  const [edit, setEdit] = useState<Goal | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  useEffect(() => {
    if (query.get('new')) setEdit(blankGoal());
  }, [query]);

  const list = s.goals
    .filter((g) => g.level !== 'vision' && !g.archived)
    .filter((g) => level === 'todas' || g.level === level)
    .filter((g) => (showDone ? !!g.completedAt : !g.completedAt))
    .sort((a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999'));
  const vision = s.settings.vision.fiveYears || s.settings.vision.person;

  return (
    <div>
      <PageHeader title="Metas" subtitle="Del gran sueño a la acción de hoy." action={<Button icon="Plus" onClick={() => setEdit(blankGoal({ level: level === 'todas' ? 'anual' : level }))}>Nueva meta</Button>} />

      <Card onClick={() => navigate('/ajustes?tab=vision')} className="relative mb-6 overflow-hidden p-5 sm:p-6">
        <div className="absolute inset-0 bg-gradient-to-r from-prod/15 via-learn/10 to-transparent" />
        <div className="relative flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/70 text-[var(--accent)] dark:bg-ink-800"><Icon name="Mountain" size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="label">Mi visión de vida</p>
            <p className="mt-0.5 line-clamp-2 font-semibold">{vision || 'Define quién quieres ser dentro de cinco años →'}</p>
          </div>
          <div className="hidden items-center gap-1 text-xs font-semibold text-slate-500 sm:flex">
            Visión <Icon name="ChevronRight" size={14} /> Metas <Icon name="ChevronRight" size={14} /> Proyectos <Icon name="ChevronRight" size={14} /> Acciones
          </div>
        </div>
      </Card>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={LEVELS} value={level} onChange={setLevel} />
        <Chip active={showDone} onClick={() => setShowDone(!showDone)} icon="Trophy">Alcanzadas</Chip>
      </div>

      {!list.length ? (
        <Card>
          <Empty icon="Target" title={showDone ? 'Aún no hay metas alcanzadas' : 'Sin metas en esta vista'} text="Una meta clara con un valor medible te permite ver tu progreso real." action={!showDone && <Button onClick={() => setEdit(blankGoal())}>Crear meta</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((g, i) => {
            const pct = goalPct(g);
            const left = g.targetDate ? diffDays(g.targetDate, s.today) : null;
            const parent = s.goals.find((x) => x.id === g.parentId);
            return (
              <motion.button key={g.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} onClick={() => setDetail(g.id)} className="card flex flex-col justify-start overflow-hidden text-left transition hover:-translate-y-0.5">
                <div className="relative h-28 w-full shrink-0" style={{ background: g.cover?.startsWith('data:') ? `url(${g.cover}) center/cover` : g.cover ?? COVER_GRADIENTS[i % COVER_GRADIENTS.length] }}>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <span className="absolute left-4 top-4 rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">{g.category}</span>
                  {g.completedAt && <span className="absolute right-4 top-4 rounded-full bg-grow px-2.5 py-1 text-[11px] font-bold text-ink-950">Alcanzada</span>}
                  <p className="absolute bottom-3 left-4 right-4 text-lg font-bold leading-tight text-white">{g.name}</p>
                </div>
                <div className="w-full p-4">
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="tabular text-2xl font-extrabold">{pct}%</span>
                    <span className="tabular muted text-xs font-semibold">{g.current} / {g.target} {g.unit}</span>
                  </div>
                  <ProgressBar value={pct} color="linear-gradient(90deg,#34D399,#4F80FF)" />
                  <div className="muted mt-3 flex items-center justify-between text-xs">
                    <span>{LEVEL_LABEL[g.level]}{parent ? ` · ${parent.name}` : ''}</span>
                    {left !== null && <span className={cx(left < 0 && !g.completedAt && 'text-energy')}>{left >= 0 ? `${left} días` : `Venció ${formatShort(g.targetDate!)}`}</span>}
                  </div>
                  {g.nextAction && (
                    <p className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold dark:bg-ink-800/60">
                      <Icon name="ArrowRight" size={13} className="text-[var(--accent)]" /> {g.nextAction}
                    </p>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      <GoalEditor goal={edit} onClose={() => setEdit(null)} />
      <GoalDetail id={detail} onClose={() => setDetail(null)} onEdit={(g) => (setDetail(null), setEdit(g))} />
    </div>
  );
}

function GoalEditor({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const s = useStore();
  const ui = useUI();
  const [g, setG] = useState<Goal | null>(goal);
  const [last, setLast] = useState<Goal | null>(null);
  const [ms, setMs] = useState('');
  if (goal !== last) {
    setLast(goal);
    setG(goal);
  }
  if (!g) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const set = (p: Partial<Goal>) => setG({ ...g, ...p });
  const exists = s.goals.some((x) => x.id === g.id);
  const parents = s.goals.filter((x) => x.id !== g.id && (x.level === 'largo' || x.level === 'anual'));
  return (
    <Sheet
      open={!!goal}
      onClose={onClose}
      title={exists ? 'Editar meta' : 'Nueva meta'}
      wide
      footer={
        <div className="flex gap-2">
          {exists && (
            <IconButton
              icon="Trash2"
              label="Eliminar meta"
              className="text-red-500"
              onClick={async () => {
                if (await ui.confirm({ title: '¿Eliminar esta meta?', text: 'Esta acción no se puede deshacer.', confirmLabel: 'Eliminar', danger: true })) {
                  await deleteGoal(g.id);
                  onClose();
                }
              }}
            />
          )}
          <Button full disabled={!g.name.trim()} onClick={async () => (await saveGoal({ ...g, name: g.name.trim() }), ui.toast({ text: 'Meta guardada', icon: 'Target' }), onClose())}>
            Guardar meta
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <input className="input" value={g.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej.: Conseguir 10 clientes" autoFocus />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nivel">
            <select className="input" value={g.level} onChange={(e) => set({ level: e.target.value as GoalLevel })}>
              <option value="largo">Meta a largo plazo</option>
              <option value="anual">Objetivo anual</option>
              <option value="mensual">Objetivo mensual</option>
            </select>
          </Field>
          <Field label="Categoría">
            <input className="input" list="cats" value={g.category} onChange={(e) => set({ category: e.target.value })} />
            <datalist id="cats">
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
        </div>
        <Field label="Contribuye a (opcional)">
          <select className="input" value={g.parentId ?? ''} onChange={(e) => set({ parentId: e.target.value || undefined })}>
            <option value="">—</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Descripción">
          <textarea className="input min-h-[64px]" value={g.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <Field label="Motivación personal" hint="¿Por qué es importante para ti?">
          <textarea className="input min-h-[64px]" value={g.motivation ?? ''} onChange={(e) => set({ motivation: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Valor inicial">
            <input type="number" className="input" value={g.initial} onChange={(e) => set({ initial: Number(e.target.value) })} />
          </Field>
          <Field label="Valor actual">
            <input type="number" className="input" value={g.current} onChange={(e) => set({ current: Number(e.target.value) })} />
          </Field>
          <Field label="Valor objetivo">
            <input type="number" className="input" value={g.target} onChange={(e) => set({ target: Number(e.target.value) })} />
          </Field>
          <Field label="Unidad">
            <input className="input" value={g.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="clientes, S/, kg" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha de inicio">
            <input type="date" className="input" value={g.startDate} onChange={(e) => set({ startDate: e.target.value })} />
          </Field>
          <Field label="Fecha objetivo">
            <input type="date" className="input" value={g.targetDate ?? ''} onChange={(e) => set({ targetDate: e.target.value || undefined })} />
          </Field>
        </div>
        <Field label="Indicadores" hint="¿Cómo sabrás que avanzas?">
          <input className="input" value={g.indicators ?? ''} onChange={(e) => set({ indicators: e.target.value })} placeholder="Ej.: reuniones agendadas, propuestas enviadas" />
        </Field>
        <Field label="Próxima acción">
          <input className="input" value={g.nextAction ?? ''} onChange={(e) => set({ nextAction: e.target.value })} placeholder="El siguiente paso concreto" />
        </Field>
        <Field label="Hitos">
          <div className="space-y-2">
            {g.milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-ink-800/60">
                <Icon name={m.done ? 'CheckCircle2' : 'Circle'} size={16} className={m.done ? 'text-grow' : 'text-slate-400'} />
                <span className="flex-1">{m.title}</span>
                <IconButton icon="X" label="Quitar hito" className="h-8 w-8" onClick={() => set({ milestones: g.milestones.filter((x) => x.id !== m.id) })} />
              </div>
            ))}
            <div className="flex gap-2">
              <input className="input" value={ms} onChange={(e) => setMs(e.target.value)} placeholder="Nuevo hito…" onKeyDown={(e) => e.key === 'Enter' && ms.trim() && (set({ milestones: [...g.milestones, { id: uid(), title: ms.trim(), done: false }] }), setMs(''))} />
              <Button icon="Plus" aria-label="Agregar hito" disabled={!ms.trim()} onClick={() => (set({ milestones: [...g.milestones, { id: uid(), title: ms.trim(), done: false }] }), setMs(''))} />
            </div>
          </div>
        </Field>
        <Field label="Portada">
          <div className="flex flex-wrap gap-2">
            {COVER_GRADIENTS.map((c) => (
              <button key={c} onClick={() => set({ cover: c })} aria-label="Portada degradada" className={cx('h-12 w-16 rounded-xl', g.cover === c && 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-white dark:ring-offset-ink-900')} style={{ background: c }} />
            ))}
            <label className="grid h-12 w-16 cursor-pointer place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-ink-800" title="Subir imagen">
              <Icon name="Image" size={18} />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) set({ cover: await fileToDataUrl(f, 1000) });
                }}
              />
            </label>
            {g.cover?.startsWith('data:') && <img src={g.cover} alt="Portada" className="h-12 w-16 rounded-xl object-cover ring-2 ring-[var(--accent)]" />}
          </div>
        </Field>
      </div>
    </Sheet>
  );
}

function GoalDetail({ id, onClose, onEdit }: { id: string | null; onClose: () => void; onEdit: (g: Goal) => void }) {
  const s = useStore();
  const ui = useUI();
  const g = s.goals.find((x) => x.id === id);
  if (!g) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const pct = goalPct(g);
  const projects = s.projects.filter((p) => p.goalId === g.id);
  const habits = s.habits.filter((h) => h.goalId === g.id);
  const children = s.goals.filter((x) => x.parentId === g.id);
  // Cumplimiento de actividades (esfuerzo) vs progreso real (resultado)
  const last30 = lastNDays(30, s.today);
  let sched = 0;
  let done = 0;
  habits.forEach((h) =>
    last30.forEach((d) => {
      if (!isHabitScheduled(h, d, s.settings.restDays) || d > s.today) return;
      sched++;
      if ((s.habitLogs.find((l) => l.habitId === h.id && l.date === d)?.value ?? 0) >= Math.max(1, h.target)) done++;
    }),
  );
  const planDays = last30.filter((d) => s.days.get(d)?.plan?.goalId === g.id).length;

  return (
    <Sheet open={!!id} onClose={onClose} title={g.name} wide>
      <div className="space-y-5">
        {g.motivation && <p className="rounded-2xl bg-learn/10 p-4 text-sm italic text-learn">“{g.motivation}”</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-ink-800/60">
            <p className="label">Progreso real (resultado)</p>
            <p className="tabular mt-1 text-3xl font-extrabold">{pct}%</p>
            <ProgressBar value={pct} color="#34D399" className="mt-2" />
            <div className="mt-3 flex items-center justify-between">
              <span className="muted text-xs">Actual ({g.unit})</span>
              <Stepper value={g.current} onChange={(v) => saveGoal({ ...g, current: v })} min={-1e9} />
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-ink-800/60">
            <p className="label">Cumplimiento de actividades (esfuerzo)</p>
            <p className="tabular mt-1 text-3xl font-extrabold">{sched ? `${Math.round((done / sched) * 100)}%` : '—'}</p>
            <ProgressBar value={sched ? (done / sched) * 100 : 0} color="#4F80FF" className="mt-2" />
            <p className="muted mt-3 text-xs">
              {habits.length ? `${habits.length} hábito(s) vinculado(s), últimos 30 días.` : 'Vincula hábitos a esta meta para medir tu esfuerzo.'} {planDays ? `Impulsada ${planDays} día(s) en tu planificación.` : ''}
            </p>
          </div>
        </div>
        <p className="muted text-xs">
          <Icon name="Info" size={12} className="mr-1 inline" />
          El progreso real solo cambia cuando actualizas el resultado (ej.: nuevos clientes), no al completar actividades.
        </p>

        {g.milestones.length > 0 && (
          <div>
            <p className="label mb-2">Hitos · +50 XP cada uno</p>
            <div className="space-y-2">
              {g.milestones.map((m) => (
                <button key={m.id} onClick={async () => { await toggleMilestone(g, m); if (!m.done) ui.toast({ text: `Hito alcanzado: ${m.title}`, icon: 'Flag' }); }} className="flex w-full items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-left text-sm dark:bg-ink-800/60">
                  <Icon name={m.done ? 'CheckCircle2' : 'Circle'} size={18} className={m.done ? 'text-grow' : 'text-slate-400'} />
                  <span className={cx('flex-1 font-medium', m.done && 'line-through opacity-60')}>{m.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <Info l="Categoría" v={g.category} />
          <Info l="Nivel" v={LEVEL_LABEL[g.level]} />
          <Info l="Inicio" v={g.startDate} />
          <Info l="Fecha objetivo" v={g.targetDate ?? '—'} />
          {g.indicators && <Info l="Indicadores" v={g.indicators} />}
          {g.nextAction && <Info l="Próxima acción" v={g.nextAction} />}
        </div>

        {(children.length > 0 || projects.length > 0) && (
          <div>
            <p className="label mb-2">Vinculado</p>
            <div className="flex flex-wrap gap-2">
              {children.map((c) => <Chip key={c.id} icon="Target">{c.name}</Chip>)}
              {projects.map((p) => <Chip key={p.id} icon="FolderKanban" onClick={() => navigate(`/proyectos?id=${p.id}`)}>{p.name}</Chip>)}
              {habits.map((h) => <Chip key={h.id} icon={h.icon}>{h.name}</Chip>)}
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="soft" full icon="Pencil" onClick={() => onEdit(g)}>Editar</Button>
          <Button variant="soft" full icon="FolderKanban" onClick={() => navigate(`/proyectos?new=1&goal=${g.id}`)}>Nuevo proyecto</Button>
        </div>
      </div>
    </Sheet>
  );
}

function Info({ l, v }: { l: string; v: string }) {
  return (
    <div>
      <p className="muted text-xs font-semibold">{l}</p>
      <p className="font-semibold">{v}</p>
    </div>
  );
}
