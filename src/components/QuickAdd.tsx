import { useState } from 'react';
import { useStore } from '@/data/store';
import { pendingHabits, isHabitScheduled, habitValue, activeGoals, goalPct } from '@/lib/selectors';
import { saveGoal, saveTask, setHabitValue } from '@/data/actions';
import { uid } from '@/data/db';
import { Button, Icon, Sheet, Stepper, Field, ProgressBar, useUI, cx } from './ui';
import { CheckButton } from './ActivityCard';
import { GrowthForm } from './GrowthForm';
import { navigate } from './router';

type Mode = 'menu' | 'habit' | 'project' | 'goal';

export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const ui = useUI();
  const [mode, setMode] = useState<Mode>('menu');
  const [growth, setGrowth] = useState(false);
  const [projectId, setProjectId] = useState<string>('');
  const [taskTitle, setTaskTitle] = useState('');
  const close = () => {
    setMode('menu');
    onClose();
  };
  const pending = pendingHabits(s, s.today).length;
  const options = [
    { id: 'activity', icon: 'ListChecks', color: '#4F80FF', title: 'Actividad del día', sub: 'Marca avances de tu evaluación', go: () => (close(), navigate('/dia')) },
    { id: 'growth', icon: 'Sprout', color: '#34D399', title: 'Mi 1% / aprendizaje', sub: 'Lo que aprendiste o practicaste', go: () => (close(), setGrowth(true)) },
    { id: 'habit', icon: 'Repeat', color: '#A78BFA', title: 'Hábito', sub: pending ? `${pending} pendientes hoy` : 'Todo al día', go: () => setMode('habit') },
    { id: 'project', icon: 'FolderKanban', color: '#FB923C', title: 'Avance de proyecto', sub: 'Tarea nueva o completada', go: () => setMode('project') },
    { id: 'goal', icon: 'Target', color: '#F472B6', title: 'Resultado de meta', sub: 'Actualiza tu progreso real', go: () => setMode('goal') },
    { id: 'focus', icon: 'Timer', color: '#22D3EE', title: 'Concentración', sub: '15 · 25 · 45 · 60 min', go: () => (close(), navigate('/enfoque')) },
  ];
  const projects = s.projects.filter((p) => p.status !== 'completado');
  const tasks = s.tasks.filter((t) => t.projectId === projectId && t.status !== 'completado').sort((a, b) => a.order - b.order);

  return (
    <>
      <Sheet open={open} onClose={close} title={mode === 'menu' ? 'Registro rápido' : mode === 'habit' ? 'Hábitos de hoy' : mode === 'project' ? 'Avance de proyecto' : 'Resultado de meta'}>
        {mode === 'menu' && (
          <div className="grid grid-cols-2 gap-3">
            {options.map((o) => (
              <button key={o.id} onClick={o.go} className="flex flex-col items-start gap-3 rounded-3xl bg-slate-50 p-4 text-left transition hover:bg-slate-100 active:scale-[0.98] dark:bg-ink-800/70 dark:hover:bg-ink-800">
                <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${o.color}22`, color: o.color }}>
                  <Icon name={o.icon} size={20} />
                </span>
                <span>
                  <span className="block text-sm font-bold">{o.title}</span>
                  <span className="muted block text-xs">{o.sub}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {mode === 'habit' && (
          <div className="space-y-2">
            {s.habits.filter((h) => isHabitScheduled(h, s.today, s.settings.restDays)).map((h) => {
              const v = habitValue(s, h.id, s.today)?.value ?? 0;
              const done = v >= Math.max(1, h.target);
              return (
                <div key={h.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-ink-800/60">
                  <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: `${h.color}22`, color: h.color }}>
                    <Icon name={h.icon} size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cx('truncate text-sm font-semibold', done && 'text-slate-400 line-through')}>{h.name}</p>
                    {h.target > 1 && <p className="muted text-xs">{v} de {h.target} {h.unit}</p>}
                  </div>
                  {h.target > 1 ? (
                    <Stepper value={v} onChange={(x) => setHabitValue(h, s.today, x)} unit={h.unit === 'páginas' ? 'pág' : h.unit} />
                  ) : (
                    <CheckButton done={done} color={h.color} onClick={() => setHabitValue(h, s.today, done ? 0 : 1)} />
                  )}
                </div>
              );
            })}
            <Button variant="ghost" full onClick={() => (close(), navigate('/habitos'))}>
              Gestionar hábitos
            </Button>
          </div>
        )}

        {mode === 'project' && (
          <div className="space-y-4">
            {!projects.length ? (
              <div className="text-center">
                <p className="muted mb-3 text-sm">Aún no tienes proyectos activos.</p>
                <Button onClick={() => (close(), navigate('/proyectos?new=1'))}>Crear proyecto</Button>
              </div>
            ) : (
              <>
                <Field label="Proyecto">
                  <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                    <option value="">Selecciona…</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </Field>
                {projectId && (
                  <>
                    <div className="space-y-2">
                      {tasks.slice(0, 6).map((t) => (
                        <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-ink-800/60">
                          <CheckButton
                            size={36}
                            done={false}
                            color="#FB923C"
                            onClick={async () => {
                              await saveTask({ ...t, status: 'completado' });
                              ui.toast({ text: 'Tarea completada', icon: 'CheckCircle2', undo: () => saveTask({ ...t }) });
                            }}
                          />
                          <span className="text-sm font-medium">{t.title}</span>
                        </div>
                      ))}
                      {!tasks.length && <p className="muted text-sm">Sin tareas pendientes.</p>}
                    </div>
                    <form
                      className="flex gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!taskTitle.trim()) return;
                        const now = new Date().toISOString();
                        await saveTask({ id: uid(), projectId, title: taskTitle.trim(), status: 'pendiente', order: Date.now(), createdAt: now, updatedAt: now });
                        setTaskTitle('');
                        ui.toast({ text: 'Tarea agregada', icon: 'Plus' });
                      }}
                    >
                      <input className="input" placeholder="Nueva tarea…" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
                      <Button type="submit" icon="Plus" aria-label="Agregar tarea" />
                    </form>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {mode === 'goal' && (
          <div className="space-y-3">
            {activeGoals(s).map((g) => (
              <div key={g.id} className="rounded-2xl bg-slate-50 p-4 dark:bg-ink-800/60">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-semibold">{g.name}</p>
                  <span className="tabular text-xs font-bold">{goalPct(g)}%</span>
                </div>
                <ProgressBar value={goalPct(g)} color="#F472B6" height={6} />
                <div className="mt-3 flex items-center justify-between">
                  <span className="muted text-xs">Valor actual ({g.unit})</span>
                  <Stepper value={g.current} onChange={(v) => saveGoal({ ...g, current: v })} min={-1e9} />
                </div>
              </div>
            ))}
            {!activeGoals(s).length && (
              <div className="text-center">
                <p className="muted mb-3 text-sm">Aún no tienes metas activas.</p>
                <Button onClick={() => (close(), navigate('/metas?new=1'))}>Crear meta</Button>
              </div>
            )}
          </div>
        )}

        {mode !== 'menu' && (
          <Button variant="ghost" icon="ChevronLeft" className="mt-3" onClick={() => setMode('menu')}>
            Volver
          </Button>
        )}
      </Sheet>
      <GrowthForm open={growth} onClose={() => setGrowth(false)} />
    </>
  );
}
