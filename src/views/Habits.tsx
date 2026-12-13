import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { Habit } from '@/lib/types';
import { habitCompliance, habitStreaks } from '@/lib/streaks';
import { addDays, lastNDays, range, startOfMonth, weekday, WEEKDAYS_SHORT, MONTHS, startOfWeek } from '@/lib/dates';
import { deleteHabit, saveHabit, setHabitRest, setHabitValue } from '@/data/actions';
import { uid } from '@/data/db';
import { PALETTE } from '@/lib/defaults';
import { PICKER_ICONS } from '@/lib/icons';
import { Button, Card, DaysPicker, Empty, Field, Icon, IconButton, PageHeader, ProgressBar, Sheet, Stepper, Toggle, cx, useUI } from '@/components/ui';
import { CheckButton } from '@/components/ActivityCard';

export default function Habits() {
  const s = useStore();
  const [edit, setEdit] = useState<Habit | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const week = range(startOfWeek(s.today), addDays(startOfWeek(s.today), 6));
  const habits = s.habits.filter((h) => !h.archived);
  const archived = s.habits.filter((h) => h.archived);
  const newHabit = (): Habit => ({ id: uid(), name: '', icon: 'Sparkles', color: '#34D399', days: [0, 1, 2, 3, 4, 5, 6], target: 1, reminder: false, points: 0, createdAt: s.today, order: s.habits.length });

  return (
    <div>
      <PageHeader title="Hábitos" subtitle="Pequeñas acciones, repetidas, construyen identidad." action={<Button icon="Plus" onClick={() => setEdit(newHabit())}>Nuevo</Button>} />
      {!habits.length && (
        <Card>
          <Empty icon="Repeat" title="Aún no tienes hábitos" text="Crea tu primer hábito y empieza tu racha hoy." action={<Button onClick={() => setEdit(newHabit())}>Crear hábito</Button>} />
        </Card>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {habits.map((h, i) => {
          const st = habitStreaks(h, s.habitLogs, s.today, s.settings.restDays);
          const c30 = habitCompliance(h, s.habitLogs, lastNDays(30, s.today), s.today, s.settings.restDays);
          return (
            <motion.div key={h.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="card p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <button onClick={() => setDetail(h.id)} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: `${h.color}22`, color: h.color }} aria-label={`Ver detalle de ${h.name}`}>
                  <Icon name={h.icon} size={22} />
                </button>
                <button onClick={() => setDetail(h.id)} className="min-w-0 flex-1 text-left">
                  <p className="truncate font-bold">{h.name}</p>
                  <p className="muted text-xs">
                    {h.target > 1 ? `${h.target} ${h.unit ?? ''} · ` : ''}
                    {h.days.length === 7 ? 'Todos los días' : h.days.map((d) => WEEKDAYS_SHORT[d]).join(' ')}
                    {h.time ? ` · ${h.time}` : ''}
                    {h.points ? ` · ${h.points} pts` : ''}
                  </p>
                </button>
                <div className="text-right">
                  <p className="tabular flex items-center justify-end gap-1 text-lg font-extrabold text-energy">
                    <Icon name="Flame" size={16} />
                    {st.current}
                  </p>
                  <p className="muted text-[10px]">mejor {st.best}</p>
                </div>
                <IconButton icon="Pencil" label="Editar hábito" onClick={() => setEdit(h)} />
              </div>
              <div className="mt-4 grid grid-cols-7 gap-1.5">
                {week.map((d) => {
                  const scheduled = h.days.includes(weekday(d)) && !s.settings.restDays.includes(weekday(d));
                  const log = s.habitLogs.find((l) => l.habitId === h.id && l.date === d);
                  const done = (log?.value ?? 0) >= Math.max(1, h.target);
                  const future = d > s.today;
                  return (
                    <button
                      key={d}
                      disabled={future || d < h.createdAt}
                      onClick={() => setHabitValue(h, d, done ? 0 : h.target)}
                      aria-label={`${d}: ${done ? 'cumplido' : log?.rest ? 'descanso' : 'pendiente'}`}
                      className={cx('flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-bold transition disabled:opacity-40', d === s.today && 'ring-1 ring-[var(--accent)]')}
                    >
                      <span className="muted">{WEEKDAYS_SHORT[weekday(d)]}</span>
                      <span
                        className={cx('grid h-8 w-8 place-items-center rounded-lg', !done && 'bg-slate-100 dark:bg-ink-800', !scheduled && !done && 'opacity-40')}
                        style={done ? { background: h.color, color: '#fff' } : undefined}
                      >
                        {done ? <Icon name="Check" size={14} strokeWidth={3} /> : log?.rest ? <Icon name="Bed" size={13} /> : log?.value ? log.value : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <ProgressBar value={c30.pct ?? 0} color={h.color} height={6} />
                <span className="tabular muted w-24 shrink-0 text-right text-xs font-semibold">{c30.pct !== null ? `${c30.pct}% · 30 días` : 'Sin datos'}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {archived.length > 0 && (
        <details className="mt-8">
          <summary className="muted cursor-pointer text-sm font-semibold">Hábitos archivados ({archived.length})</summary>
          <div className="mt-3 space-y-2">
            {archived.map((h) => (
              <div key={h.id} className="card flex items-center justify-between p-3">
                <span className="text-sm font-semibold">{h.name}</span>
                <Button size="sm" variant="soft" onClick={() => saveHabit({ ...h, archived: false })}>Restaurar</Button>
              </div>
            ))}
          </div>
        </details>
      )}

      <HabitEditor habit={edit} onClose={() => setEdit(null)} />
      <HabitDetail id={detail} onClose={() => setDetail(null)} onEdit={(h) => (setDetail(null), setEdit(h))} />
    </div>
  );
}

function HabitEditor({ habit, onClose }: { habit: Habit | null; onClose: () => void }) {
  const s = useStore();
  const ui = useUI();
  const [h, setH] = useState<Habit | null>(habit);
  const [last, setLast] = useState<Habit | null>(null);
  if (habit !== last) {
    setLast(habit);
    setH(habit);
  }
  if (!h) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const set = (p: Partial<Habit>) => setH({ ...h, ...p });
  const exists = s.habits.some((x) => x.id === h.id);
  return (
    <Sheet
      open={!!habit}
      onClose={onClose}
      title={exists ? 'Editar hábito' : 'Nuevo hábito'}
      footer={
        <div className="flex gap-2">
          {exists && (
            <>
              <IconButton icon="Archive" label="Archivar" onClick={async () => (await saveHabit({ ...h, archived: true }), ui.toast({ text: 'Hábito archivado', undo: () => saveHabit({ ...h, archived: false }) }), onClose())} />
              <IconButton
                icon="Trash2"
                label="Eliminar"
                className="text-red-500"
                onClick={async () => {
                  if (await ui.confirm({ title: '¿Eliminar este hábito?', text: 'Se borrará también su historial. Si solo quieres pausarlo, archívalo.', confirmLabel: 'Eliminar', danger: true })) {
                    await deleteHabit(h.id);
                    onClose();
                  }
                }}
              />
            </>
          )}
          <Button full disabled={!h.name.trim() || !h.days.length} onClick={async () => (await saveHabit({ ...h, name: h.name.trim() }), ui.toast({ text: 'Hábito guardado', icon: 'Check' }), onClose())}>
            Guardar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <input className="input" value={h.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej.: Meditar" autoFocus />
        </Field>
        <Field label="Ícono">
          <div className="grid grid-cols-9 gap-1.5">
            {PICKER_ICONS.map((ic) => (
              <button key={ic} onClick={() => set({ icon: ic })} aria-label={ic} aria-pressed={h.icon === ic} className={cx('grid aspect-square place-items-center rounded-xl transition', h.icon === ic ? 'text-white' : 'bg-slate-100 text-slate-500 dark:bg-ink-800 dark:text-muted')} style={h.icon === ic ? { background: h.color } : undefined}>
                <Icon name={ic} size={16} />
              </button>
            ))}
          </div>
        </Field>
        <Field label="Color">
          <div className="flex gap-2">
            {PALETTE.map((c) => (
              <button key={c} onClick={() => set({ color: c })} aria-label={`Color ${c}`} className={cx('h-9 w-9 rounded-full transition', h.color === c && 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-ink-900')} style={{ background: c, ['--tw-ring-color' as any]: c }} />
            ))}
          </div>
        </Field>
        <Field label="Días de ejecución">
          <DaysPicker value={h.days} onChange={(days) => set({ days })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cantidad objetivo">
            <Stepper value={h.target} onChange={(v) => set({ target: Math.max(1, v) })} min={1} />
          </Field>
          <Field label="Unidad">
            <input className="input" value={h.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} placeholder="páginas, min, km…" />
          </Field>
          <Field label="Hora">
            <input type="time" className="input" value={h.time ?? ''} onChange={(e) => set({ time: e.target.value })} />
          </Field>
          <Field label="Puntos en evaluación" hint="0 = no suma a la puntuación">
            <Stepper value={h.points} onChange={(v) => set({ points: v })} max={50} />
          </Field>
        </div>
        <Field label="Meta vinculada">
          <select className="input" value={h.goalId ?? ''} onChange={(e) => set({ goalId: e.target.value || undefined })}>
            <option value="">Ninguna</option>
            {s.goals.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </Field>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 dark:bg-ink-800/60">
          <div>
            <p className="text-sm font-semibold">Recordatorio</p>
            <p className="muted text-xs">A la hora indicada, si activas notificaciones</p>
          </div>
          <Toggle checked={h.reminder} onChange={(v) => set({ reminder: v })} label="Recordatorio" />
        </div>
      </div>
    </Sheet>
  );
}

function HabitDetail({ id, onClose, onEdit }: { id: string | null; onClose: () => void; onEdit: (h: Habit) => void }) {
  const s = useStore();
  const h = s.habits.find((x) => x.id === id);
  const [month, setMonth] = useState(startOfMonth(s.today));
  if (!h) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const st = habitStreaks(h, s.habitLogs, s.today, s.settings.restDays);
  const c30 = habitCompliance(h, s.habitLogs, lastNDays(30, s.today), s.today, s.settings.restDays);
  const c7 = habitCompliance(h, s.habitLogs, lastNDays(7, s.today), s.today, s.settings.restDays);
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const end = addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`, -1);
  const days = range(month, end);
  const lead = (weekday(month) + 6) % 7;
  const trend = lastNDays(30, s.today).map((d) => (s.habitLogs.find((l) => l.habitId === h.id && l.date === d)?.value ?? 0) >= Math.max(1, h.target));
  const history = s.habitLogs.filter((l) => l.habitId === h.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  const todayLog = s.habitLogs.find((l) => l.habitId === h.id && l.date === s.today);

  const cycle = (d: string) => {
    const log = s.habitLogs.find((l) => l.habitId === h.id && l.date === d);
    const done = (log?.value ?? 0) >= Math.max(1, h.target);
    if (!log) setHabitValue(h, d, h.target);
    else if (done) setHabitRest(h, d, true);
    else setHabitRest(h, d, false);
  };

  return (
    <Sheet open={!!id} onClose={onClose} title={h.name} wide>
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-2">
          {[
            { l: 'Racha', v: st.current, i: 'Flame', c: '#FB923C' },
            { l: 'Mejor racha', v: st.best, i: 'Trophy', c: '#F472B6' },
            { l: '7 días', v: c7.pct !== null ? `${c7.pct}%` : '—', i: 'CalendarCheck', c: '#4F80FF' },
            { l: '30 días', v: c30.pct !== null ? `${c30.pct}%` : '—', i: 'Gauge', c: '#34D399' },
          ].map((k) => (
            <div key={k.l} className="rounded-2xl bg-slate-50 p-3 dark:bg-ink-800/60">
              <Icon name={k.i} size={15} color={k.c} />
              <p className="tabular mt-1 text-xl font-extrabold">{k.v}</p>
              <p className="muted text-[11px]">{k.l}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-2xl p-3" style={{ background: `${h.color}14` }}>
          <span className="text-sm font-semibold">Hoy</span>
          {h.target > 1 ? (
            <Stepper value={todayLog?.value ?? 0} onChange={(v) => setHabitValue(h, s.today, v)} unit={h.unit} />
          ) : (
            <CheckButton done={(todayLog?.value ?? 0) >= 1} color={h.color} onClick={() => setHabitValue(h, s.today, (todayLog?.value ?? 0) >= 1 ? 0 : 1)} />
          )}
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <IconButton icon="ChevronLeft" label="Mes anterior" onClick={() => setMonth(startOfMonth(addDays(month, -1)))} />
            <p className="font-bold">{MONTHS[m - 1]} {y}</p>
            <IconButton icon="ChevronRight" label="Mes siguiente" disabled={end >= s.today} onClick={() => setMonth(addDays(end, 1))} />
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
              <span key={d} className="muted text-[11px] font-bold">{d}</span>
            ))}
            {Array.from({ length: lead }).map((_, i) => <span key={`e${i}`} />)}
            {days.map((d) => {
              const log = s.habitLogs.find((l) => l.habitId === h.id && l.date === d);
              const done = (log?.value ?? 0) >= Math.max(1, h.target);
              const sched = h.days.includes(weekday(d));
              const disabled = d > s.today || d < h.createdAt;
              return (
                <button
                  key={d}
                  disabled={disabled}
                  onClick={() => cycle(d)}
                  className={cx('tabular grid aspect-square place-items-center rounded-xl text-xs font-bold transition disabled:opacity-30', !done && (sched ? 'bg-slate-100 dark:bg-ink-800' : 'opacity-50'), d === s.today && 'ring-2 ring-[var(--accent)]')}
                  style={done ? { background: h.color, color: '#fff' } : undefined}
                  aria-label={`${d} ${done ? 'cumplido' : log?.rest ? 'descanso' : ''}`}
                >
                  {log?.rest ? <Icon name="Bed" size={13} /> : Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          <p className="muted mt-2 text-xs">Toca un día: cumplido → descanso programado → vacío. El descanso no rompe la racha.</p>
        </div>

        <div>
          <p className="label mb-2">Tendencia de los últimos 30 días</p>
          <div className="flex h-10 items-end gap-[3px]">
            {trend.map((ok, i) => (
              <div key={i} className="flex-1 rounded-sm" style={{ height: ok ? '100%' : '22%', background: ok ? h.color : 'rgba(148,163,184,.25)' }} />
            ))}
          </div>
        </div>

        <div>
          <p className="label mb-2">Historial</p>
          {history.length ? (
            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {history.map((l) => (
                <div key={l.id} className="flex justify-between py-2 text-sm">
                  <span>{l.date}</span>
                  <span className="font-semibold">{l.rest ? 'Descanso' : `${l.value} ${h.unit ?? (l.value >= h.target ? '✓' : '')}`}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted text-sm">Sin registros todavía.</p>
          )}
        </div>
        <Button variant="soft" full icon="Pencil" onClick={() => onEdit(h)}>Editar hábito</Button>
      </div>
    </Sheet>
  );
}
