import { useState } from 'react';
import { useStore } from '@/data/store';
import { scoreFor } from '@/lib/selectors';
import { addDays, formatLong } from '@/lib/dates';
import { scoreColor, scoreLabel } from '@/lib/scoring';
import { ensureDay, markRest } from '@/data/actions';
import { ActivityCard } from '@/components/ActivityCard';
import { Button, Card, Empty, IconButton, PageHeader, Ring, AnimatedNumber, Toggle, Icon } from '@/components/ui';
import { navigate } from '@/components/router';

export default function MyDay({ query }: { query: URLSearchParams }) {
  const s = useStore();
  const [date, setDate] = useState(query.get('d') ?? s.today);
  const day = s.days.get(date);
  const sc = scoreFor(s, date);
  const isToday = date === s.today;
  const go = (n: number) => {
    const d = addDays(date, n);
    if (d > s.today) return;
    setDate(d);
  };

  return (
    <div>
      <PageHeader title="Mi día" subtitle="Registra avances con un toque. Todo se guarda automáticamente." action={<Button icon="Timer" variant="soft" onClick={() => navigate('/enfoque')}>Concentración</Button>} />

      <Card className="mb-5 flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-1">
          <IconButton icon="ChevronLeft" label="Día anterior" onClick={() => go(-1)} />
          <div className="min-w-[160px] text-center">
            <p className="font-bold">{isToday ? 'Hoy' : formatLong(date)}</p>
            <p className="muted text-xs">{isToday ? formatLong(date) : 'Editando registro anterior'}</p>
          </div>
          <IconButton icon="ChevronRight" label="Día siguiente" onClick={() => go(1)} disabled={isToday} />
        </div>
        <input type="date" aria-label="Elegir fecha" className="input w-auto py-2" value={date} max={s.today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <div className="ml-auto flex items-center gap-3">
          <Ring value={sc.score ?? 0} size={64} stroke={7} id="mydayring">
            <span className="tabular text-sm font-extrabold">{sc.score !== null ? <AnimatedNumber value={sc.score} /> : '—'}</span>
          </Ring>
          <div>
            <p className="text-sm font-bold" style={{ color: scoreColor(sc.score) }}>
              {sc.status === 'sin_registro' ? 'Sin registro' : sc.status === 'sin_evaluacion' ? 'Día sin evaluación' : scoreLabel(sc.score)}
            </p>
            <p className="muted text-xs">{sc.earned} / {sc.possible} pts · {sc.completed}/{sc.total}</p>
          </div>
        </div>
      </Card>

      {!day ? (
        <Card>
          <Empty icon="CalendarDays" title="Este día no tiene registros" text="Puedes registrarlo ahora. Se usará tu configuración actual de evaluación." action={<Button onClick={() => ensureDay(date)}>Registrar este día</Button>} />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex items-center justify-between rounded-2xl bg-slate-100/70 px-4 py-3 dark:bg-ink-900">
            <div className="flex items-center gap-3">
              <Icon name="Bed" size={18} className="text-learn" />
              <div>
                <p className="text-sm font-semibold">Día de descanso</p>
                <p className="muted text-xs">No rompe tus rachas ni te resta XP.</p>
              </div>
            </div>
            <Toggle checked={!!day.rest} onChange={(v) => markRest(date, v)} label="Día de descanso" />
          </div>
          {!day.snapshot.length && <Card><Empty title="Día sin evaluación" text="No hay actividades programadas para este día." /></Card>}
          <div className="space-y-7">
            {s.dimensions.map((d) => {
              const items = day.snapshot.filter((i) => i.dimensionId === d.id);
              if (!items.length) return null;
              const b = sc.byDimension[d.id];
              return (
                <section key={d.id}>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 font-bold">
                      <span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: `${d.color}22`, color: d.color }}>
                        <Icon name={d.icon} size={15} />
                      </span>
                      {d.name}
                    </h2>
                    <span className="tabular muted text-xs font-semibold">{b ? `${Math.round(b.earned * 10) / 10} / ${b.possible} pts` : ''}</span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {items.map((it) => (
                      <ActivityCard key={it.itemId} item={it} date={date} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
