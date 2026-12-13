import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { Project, Task, TaskStatus } from '@/lib/types';
import { deleteProject, deleteTask, moveTask, saveProject, saveTask } from '@/data/actions';
import { uid } from '@/data/db';
import { PALETTE } from '@/lib/defaults';
import { addDays, formatShort, minutesToLabel, MONTHS, range, startOfMonth, weekday } from '@/lib/dates';
import { Button, Card, Empty, Field, Icon, IconButton, PageHeader, ProgressBar, Segmented, Sheet, Toggle, cx, useUI } from '@/components/ui';
import { CheckButton } from '@/components/ActivityCard';
import { navigate } from '@/components/router';

export const STATUS: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'pendiente', label: 'Pendiente', color: '#94A3B8' },
  { id: 'en_progreso', label: 'En progreso', color: '#4F80FF' },
  { id: 'en_pausa', label: 'En pausa', color: '#FB923C' },
  { id: 'completado', label: 'Completado', color: '#34D399' },
];

export default function Projects({ query }: { query: URLSearchParams }) {
  const s = useStore();
  const [edit, setEdit] = useState<Project | null>(null);
  const openId = query.get('id');
  const blank = (): Project => ({ id: uid(), name: '', color: PALETTE[s.projects.length % PALETTE.length], status: 'pendiente', goalId: query.get('goal') ?? undefined, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  useEffect(() => {
    if (query.get('new')) setEdit(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const project = openId ? s.projects.find((p) => p.id === openId) : undefined;
  if (project) return <ProjectBoard project={project} onEdit={() => setEdit(project)} editor={<ProjectEditor project={edit} onClose={() => setEdit(null)} />} />;

  return (
    <div>
      <PageHeader title="Proyectos" subtitle="Convierte tus metas en entregables." action={<Button icon="Plus" onClick={() => setEdit(blank())}>Nuevo proyecto</Button>} />
      {!s.projects.length ? (
        <Card>
          <Empty icon="FolderKanban" title="Sin proyectos todavía" text="Un proyecto agrupa tareas concretas que te acercan a una meta." action={<Button onClick={() => setEdit(blank())}>Crear proyecto</Button>} />
        </Card>
      ) : (
        <div className="space-y-8">
          {STATUS.map((st) => {
            const list = s.projects.filter((p) => p.status === st.id);
            if (!list.length) return null;
            return (
              <section key={st.id}>
                <p className="label mb-3 flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: st.color }} />{st.label} · {list.length}</p>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((p) => {
                    const ts = s.tasks.filter((t) => t.projectId === p.id);
                    const done = ts.filter((t) => t.status === 'completado').length;
                    const goal = s.goals.find((g) => g.id === p.goalId);
                    const mins = s.focus.filter((f) => f.projectId === p.id).reduce((a, f) => a + f.minutes, 0);
                    return (
                      <motion.button key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} onClick={() => navigate(`/proyectos?id=${p.id}`)} className="card flex flex-col justify-start p-5 text-left transition hover:-translate-y-0.5">
                        <div className="flex items-start justify-between gap-3">
                          <span className="grid h-10 w-10 place-items-center rounded-2xl" style={{ background: `${p.color}22`, color: p.color }}><Icon name="FolderKanban" size={18} /></span>
                          {p.featured && <Icon name="Star" size={16} className="text-energy" />}
                        </div>
                        <p className="mt-3 font-bold">{p.name}</p>
                        <p className="muted text-xs">{goal ? goal.name : 'Sin meta vinculada'} · {minutesToLabel(mins)} invertidos</p>
                        <div className="mt-4 flex items-center gap-3">
                          <ProgressBar value={ts.length ? (done / ts.length) * 100 : 0} color={p.color} height={6} />
                          <span className="tabular muted shrink-0 text-xs font-semibold">{done}/{ts.length}</span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
      <ProjectEditor project={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function ProjectBoard({ project: p, onEdit, editor }: { project: Project; onEdit: () => void; editor: React.ReactNode }) {
  const s = useStore();
  const ui = useUI();
  const [view, setView] = useState<'lista' | 'kanban' | 'calendario'>('lista');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const tasks = s.tasks.filter((t) => t.projectId === p.id).sort((a, b) => a.order - b.order);
  const done = tasks.filter((t) => t.status === 'completado').length;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    await saveTask({ id: uid(), projectId: p.id, title: title.trim(), status: 'pendiente', dueDate: due || undefined, order: Date.now(), createdAt: now, updatedAt: now });
    setTitle('');
    setDue('');
  }
  const toggle = async (t: Task) => {
    const prev = t.status;
    await moveTask(t, t.status === 'completado' ? 'pendiente' : 'completado');
    if (prev !== 'completado') ui.toast({ text: 'Tarea completada', icon: 'CheckCircle2', undo: () => moveTask(t, prev) });
  };

  return (
    <div>
      <PageHeader
        title={p.name}
        subtitle={`${done} de ${tasks.length} tareas · ${STATUS.find((x) => x.id === p.status)?.label}`}
        back={() => navigate('/proyectos')}
        action={
          <div className="flex gap-1">
            <IconButton icon="Timer" label="Bloque de concentración" onClick={() => navigate('/enfoque')} />
            <IconButton icon="Pencil" label="Editar proyecto" onClick={onEdit} />
          </div>
        }
      />
      <ProgressBar value={tasks.length ? (done / tasks.length) * 100 : 0} color={p.color} className="mb-5" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={[{ value: 'lista', label: 'Lista' }, { value: 'kanban', label: 'Kanban' }, { value: 'calendario', label: 'Calendario' }]} value={view} onChange={setView} />
        <select className="input w-auto py-2 text-sm" value={p.status} onChange={(e) => saveProject({ ...p, status: e.target.value as TaskStatus })} aria-label="Estado del proyecto">
          {STATUS.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
        </select>
      </div>
      <form onSubmit={add} className="card mb-5 flex flex-wrap gap-2 p-3">
        <input className="input min-w-[180px] flex-1" placeholder="Agregar tarea…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" className="input w-auto" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Fecha límite" />
        <Button type="submit" icon="Plus">Agregar</Button>
      </form>

      {view === 'lista' && (
        <div className="space-y-2">
          {!tasks.length && <Card><Empty icon="ListChecks" title="Sin tareas" text="Divide el proyecto en pasos pequeños y concretos." /></Card>}
          {tasks.map((t) => (
            <div key={t.id} className="card flex items-center gap-3 p-3">
              <CheckButton size={36} done={t.status === 'completado'} color={p.color} onClick={() => toggle(t)} />
              <button className="min-w-0 flex-1 text-left" onClick={() => setEditTask(t)}>
                <p className={cx('truncate text-sm font-semibold', t.status === 'completado' && 'line-through opacity-50')}>{t.title}</p>
                <p className="muted text-xs">{STATUS.find((x) => x.id === t.status)?.label}{t.dueDate ? ` · ${formatShort(t.dueDate)}` : ''}</p>
              </button>
              {t.dueDate && t.dueDate < s.today && t.status !== 'completado' && <span className="rounded-lg bg-energy/15 px-2 py-0.5 text-[11px] font-bold text-energy">Vencida</span>}
            </div>
          ))}
        </div>
      )}

      {view === 'kanban' && (
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:px-0">
          {STATUS.map((st) => (
            <div
              key={st.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                const t = tasks.find((x) => x.id === drag);
                if (t && t.status !== st.id) moveTask(t, st.id);
                setDrag(null);
              }}
              className={cx('min-w-[78%] snap-start rounded-3xl bg-slate-100/70 p-3 transition dark:bg-ink-900/70 sm:min-w-[300px] lg:min-w-0', drag && 'ring-2 ring-dashed ring-[var(--accent)]/30')}
            >
              <p className="mb-3 flex items-center gap-2 px-1 text-sm font-bold">
                <span className="h-2 w-2 rounded-full" style={{ background: st.color }} />
                {st.label}
                <span className="muted ml-auto text-xs">{tasks.filter((t) => t.status === st.id).length}</span>
              </p>
              <div className="min-h-[80px] space-y-2">
                {tasks.filter((t) => t.status === st.id).map((t) => (
                  <motion.div layout key={t.id} draggable onDragStart={() => setDrag(t.id)} onDragEnd={() => setDrag(null)} className="card cursor-grab p-3 active:cursor-grabbing">
                    <div className="flex items-start gap-2">
                      <Icon name="GripVertical" size={14} className="mt-0.5 hidden shrink-0 text-slate-400 sm:block" />
                      <button className="flex-1 text-left text-sm font-semibold" onClick={() => setEditTask(t)}>{t.title}</button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="muted text-[11px]">{t.dueDate ? formatShort(t.dueDate) : ''}</span>
                      <select aria-label="Mover a" className="rounded-lg bg-slate-100 px-1.5 py-1 text-[11px] font-semibold dark:bg-ink-800" value={t.status} onChange={(e) => moveTask(t, e.target.value as TaskStatus)}>
                        {STATUS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                      </select>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'calendario' && <TaskCalendar tasks={tasks} color={p.color} onOpen={setEditTask} />}

      <Sheet
        open={!!editTask}
        onClose={() => setEditTask(null)}
        title="Editar tarea"
        footer={
          editTask && (
            <div className="flex gap-2">
              <IconButton icon="Trash2" label="Eliminar tarea" className="text-red-500" onClick={async () => { if (await ui.confirm({ title: '¿Eliminar tarea?', confirmLabel: 'Eliminar', danger: true })) { await deleteTask(editTask.id); setEditTask(null); } }} />
              <Button full onClick={async () => { await saveTask(editTask); setEditTask(null); }}>Guardar</Button>
            </div>
          )
        }
      >
        {editTask && (
          <div className="space-y-4">
            <Field label="Título"><input className="input" value={editTask.title} onChange={(e) => setEditTask({ ...editTask, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Estado">
                <select className="input" value={editTask.status} onChange={(e) => setEditTask({ ...editTask, status: e.target.value as TaskStatus })}>
                  {STATUS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </Field>
              <Field label="Fecha"><input type="date" className="input" value={editTask.dueDate ?? ''} onChange={(e) => setEditTask({ ...editTask, dueDate: e.target.value || undefined })} /></Field>
            </div>
          </div>
        )}
      </Sheet>
      {editor}
    </div>
  );
}

function TaskCalendar({ tasks, color, onOpen }: { tasks: Task[]; color: string; onOpen: (t: Task) => void }) {
  const s = useStore();
  const [month, setMonth] = useState(startOfMonth(s.today));
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const end = addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`, -1);
  const lead = (weekday(month) + 6) % 7;
  const noDate = tasks.filter((t) => !t.dueDate && t.status !== 'completado');
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <IconButton icon="ChevronLeft" label="Mes anterior" onClick={() => setMonth(startOfMonth(addDays(month, -1)))} />
        <p className="font-bold">{MONTHS[m - 1]} {y}</p>
        <IconButton icon="ChevronRight" label="Mes siguiente" onClick={() => setMonth(addDays(end, 1))} />
      </div>
      <div className="grid grid-cols-7 gap-1">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <span key={d} className="muted pb-1 text-center text-[11px] font-bold">{d}</span>)}
        {Array.from({ length: lead }).map((_, i) => <span key={i} />)}
        {range(month, end).map((d) => {
          const ts = tasks.filter((t) => t.dueDate === d);
          return (
            <div key={d} className={cx('min-h-[64px] rounded-xl bg-slate-50 p-1 dark:bg-ink-800/50 sm:min-h-[86px]', d === s.today && 'ring-2 ring-[var(--accent)]')}>
              <p className="tabular muted px-1 text-[11px] font-bold">{Number(d.slice(8))}</p>
              {ts.slice(0, 3).map((t) => (
                <button key={t.id} onClick={() => onOpen(t)} className={cx('mt-0.5 block w-full truncate rounded-md px-1 py-0.5 text-left text-[10px] font-semibold text-white', t.status === 'completado' && 'opacity-40 line-through')} style={{ background: color }}>
                  {t.title}
                </button>
              ))}
              {ts.length > 3 && <p className="muted px-1 text-[10px]">+{ts.length - 3}</p>}
            </div>
          );
        })}
      </div>
      {noDate.length > 0 && <p className="muted mt-3 text-xs">{noDate.length} tarea(s) sin fecha.</p>}
    </div>
  );
}

function ProjectEditor({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const s = useStore();
  const ui = useUI();
  const [p, setP] = useState<Project | null>(project);
  const [last, setLast] = useState<Project | null>(null);
  if (project !== last) {
    setLast(project);
    setP(project);
  }
  if (!p) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const exists = s.projects.some((x) => x.id === p.id);
  return (
    <Sheet
      open={!!project}
      onClose={onClose}
      title={exists ? 'Editar proyecto' : 'Nuevo proyecto'}
      footer={
        <div className="flex gap-2">
          {exists && (
            <IconButton
              icon="Trash2"
              label="Eliminar proyecto"
              className="text-red-500"
              onClick={async () => {
                if (await ui.confirm({ title: '¿Eliminar este proyecto?', text: 'También se eliminarán sus tareas.', confirmLabel: 'Eliminar', danger: true })) {
                  await deleteProject(p.id);
                  onClose();
                  navigate('/proyectos');
                }
              }}
            />
          )}
          <Button full disabled={!p.name.trim()} onClick={async () => { await saveProject({ ...p, name: p.name.trim() }); onClose(); if (!exists) navigate(`/proyectos?id=${p.id}`); }}>Guardar</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre"><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Ej.: Lanzar tienda online" autoFocus /></Field>
        <Field label="Descripción"><textarea className="input min-h-[70px]" value={p.description ?? ''} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field>
        <Field label="Meta vinculada">
          <select className="input" value={p.goalId ?? ''} onChange={(e) => setP({ ...p, goalId: e.target.value || undefined })}>
            <option value="">Ninguna</option>
            {s.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Color">
          <div className="flex gap-2">
            {PALETTE.map((c) => <button key={c} onClick={() => setP({ ...p, color: c })} aria-label={`Color ${c}`} className={cx('h-9 w-9 rounded-full', p.color === c && 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-ink-900')} style={{ background: c, ['--tw-ring-color' as any]: c }} />)}
          </div>
        </Field>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 dark:bg-ink-800/60">
          <p className="text-sm font-semibold">Destacar en el inicio</p>
          <Toggle checked={!!p.featured} onChange={(v) => setP({ ...p, featured: v })} label="Destacar" />
        </div>
      </div>
    </Sheet>
  );
}
