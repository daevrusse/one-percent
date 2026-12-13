import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { activeGoals, avgScore, currentGrowthStreak, ctxFor, focusMinutes, goalPct, habitValue, lastWeekCompare, pendingHabits, scoreFor } from '@/lib/selectors';
import { formatLong, greeting, lastNDays, minutesToLabel, nowHM, WEEKDAYS_SHORT, weekday } from '@/lib/dates';
import { quoteFor, ONE_PERCENT_OPTIONS } from '@/lib/defaults';
import { scoreColor, scoreLabel, itemCompletion } from '@/lib/scoring';
import { levelFor, totalXp } from '@/lib/gamification';
import { ruleCoach } from '@/lib/coach';
import { AnimatedNumber, Button, Card, Icon, ProgressBar, Ring, SectionTitle, cx } from '@/components/ui';
import { ActivityCard, CheckButton } from '@/components/ActivityCard';
import { navigate } from '@/components/router';
import { setHabitValue, toggleOnePercent } from '@/data/actions';

const fade = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.04 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } });

export default function Dashboard() {
  const s = useStore();
  const t = s.today;
  const day = s.days.get(t);
  const sc = scoreFor(s, t);
  const { h, hm } = nowHM(s.settings.timezone);
  const week = lastWeekCompare(s);
  const streak = currentGrowthStreak(s);
  const xp = totalXp(s.xp);
  const lvl = levelFor(xp);
  const pend = pendingHabits(s, t);
  const goals = activeGoals(s);
  const weekSet = useMemo(() => new Set(lastNDays(7, t)), [t]);
  const projMin = focusMinutes(s, weekSet);
  const plan = day?.plan;
  const coach = ruleCoach(s)[0];
  const ctx = ctxFor(s, t);
  const pendingItems = (day?.snapshot ?? []).filter((it) => itemCompletion(it, day, ctx) < 1);
  const upcoming = [...pendingItems].sort((a, b) => (a.time ?? '99') < (b.time ?? '99') ? -1 : 1).slice(0, 4);
  const featured = s.projects.filter((p) => p.status !== 'completado').sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const score = sc.score ?? 0;

  // Siguiente mejor acción
  const next = (() => {
    if (!plan?.completedAt && hm < '20:30') return { icon: 'Sun', color: '#FB923C', title: 'Planifica tu día', text: 'En menos de 2 minutos define tu prioridad y tu 1%.', label: 'Planificar mi día', go: () => navigate('/planificar') };
    if (hm >= '20:00' && !day?.review?.closedAt) return { icon: 'Moon', color: '#A78BFA', title: 'Cierra tu día', text: 'Reconoce tus avances y define tu primera acción de mañana.', label: 'Evaluar mi día', go: () => navigate('/evaluar') };
    const main = day?.snapshot.find((x) => x.mainTask);
    if (main && itemCompletion(main, day, ctx) < 1 && plan?.mainTask) return { icon: 'Star', color: '#4F80FF', title: 'Tu tarea de mayor impacto', text: plan.mainTask, label: 'Iniciar bloque de 25 min', go: () => navigate('/enfoque?min=25') };
    if (plan?.onePercent && !plan.onePercent.done) return { icon: 'Sprout', color: '#34D399', title: 'Tu 1% de hoy', text: plan.onePercent.description, label: 'Marcar como hecho', go: () => toggleOnePercent(t, true) };
    if (pend.length) return { icon: 'Repeat', color: '#34D399', title: `${pend.length} hábito${pend.length > 1 ? 's' : ''} pendiente${pend.length > 1 ? 's' : ''}`, text: pend.map((x) => x.name).slice(0, 3).join(' · '), label: 'Ir a hábitos', go: () => navigate('/habitos') };
    if (!day?.review?.closedAt) return { icon: 'Moon', color: '#A78BFA', title: 'Gran avance hoy', text: 'Cuando termines tu jornada, cierra el día en 3 minutos.', label: 'Evaluar mi día', go: () => navigate('/evaluar') };
    return { icon: 'Trophy', color: '#34D399', title: 'Día cerrado', text: 'Descansa. Mañana seguimos construyendo.', label: 'Ver mi progreso', go: () => navigate('/estadisticas') };
  })();

  const last7 = lastNDays(7, t).map((d) => ({ d, r: scoreFor(s, d) }));

  return (
    <div className="space-y-6">
      {/* Saludo */}
      <motion.div {...fade(0)} className="flex flex-col gap-1">
        <p className="muted text-sm font-medium">{formatLong(t)}</p>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
          {greeting(h)}, {s.settings.name}.
        </h1>
        <p className="text-[15px] text-slate-600 dark:text-slate-300">¿Qué harás hoy por tu versión del futuro?</p>
        <p className="mt-2 inline-flex max-w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium text-slate-600 shadow-soft ring-1 ring-slate-900/5 dark:bg-ink-900 dark:text-slate-300 dark:ring-white/5">
          <Icon name="Sparkle" size={13} className="text-energy" />
          {quoteFor(t)}
        </p>
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Anillo principal */}
        <motion.section {...fade(1)} className="card relative overflow-hidden p-6 sm:p-7">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-prod/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-grow/10 blur-3xl" />
          <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <Ring value={sc.score ?? 0} size={210} stroke={18}>
              <div className="text-center">
                <div className="tabular text-[56px] font-extrabold leading-none tracking-tight">
                  {sc.status === 'evaluado' ? <AnimatedNumber value={score} /> : '—'}
                  <span className="text-lg font-bold text-slate-400"> /100</span>
                </div>
                <p className="mt-1 text-sm font-semibold" style={{ color: scoreColor(sc.score) }}>
                  {sc.status === 'evaluado' ? scoreLabel(sc.score) : sc.status === 'sin_evaluacion' ? 'Día sin evaluación' : 'Empieza tu día'}
                </p>
              </div>
            </Ring>
            <div className="w-full flex-1 space-y-3">
              {s.dimensions.map((d) => {
                const b = sc.byDimension[d.id];
                const pct = b && b.possible ? (b.earned / b.possible) * 100 : 0;
                return (
                  <div key={d.id}>
                    <div className="mb-1 flex items-center justify-between text-[13px]">
                      <span className="flex items-center gap-2 font-semibold">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                        {d.name}
                      </span>
                      <span className="tabular muted text-xs font-semibold">{b ? `${Math.round(b.earned * 10) / 10}/${b.possible}` : '—'}</span>
                    </div>
                    <ProgressBar value={pct} color={d.color} height={6} />
                  </div>
                );
              })}
              <p className="muted pt-1 text-xs">
                {sc.completed} de {sc.total} actividades · {sc.earned} de {sc.possible} puntos
              </p>
            </div>
          </div>
        </motion.section>

        {/* Siguiente acción */}
        <motion.section {...fade(2)} className="flex flex-col gap-4">
          <div className="card relative flex flex-1 flex-col justify-between overflow-hidden p-6">
            <div className="absolute inset-0 opacity-[0.08]" style={{ background: `radial-gradient(circle at 85% 15%, ${next.color}, transparent 60%)` }} />
            <div className="relative">
              <span className="label inline-flex items-center gap-1.5 uppercase tracking-wider" style={{ color: next.color }}>
                <Icon name="ArrowRight" size={14} /> Tu siguiente paso
              </span>
              <div className="mt-3 flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: `${next.color}22`, color: next.color }}>
                  <Icon name={next.icon} size={22} />
                </span>
                <div>
                  <h2 className="text-xl font-bold tracking-tight">{next.title}</h2>
                  <p className="muted mt-1 text-sm">{next.text}</p>
                </div>
              </div>
            </div>
            <Button size="lg" className="relative mt-5" onClick={next.go} style={{ background: next.color, boxShadow: `0 10px 30px -10px ${next.color}` }}>
              {next.label}
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { l: 'Planificar mi día', i: 'Sun', p: '/planificar', done: !!plan?.completedAt },
              { l: 'Registrar avance', i: 'PenLine', p: '/dia', done: false },
              { l: 'Evaluar mi día', i: 'Moon', p: '/evaluar', done: !!day?.review?.closedAt },
            ].map((b) => (
              <button key={b.p} onClick={() => navigate(b.p)} className="card flex flex-col items-center gap-2 px-2 py-4 text-center text-[12px] font-semibold transition hover:-translate-y-0.5 sm:text-[13px]">
                <span className={cx('grid h-10 w-10 place-items-center rounded-2xl', b.done ? 'bg-grow/15 text-grow' : 'bg-slate-100 text-slate-600 dark:bg-ink-800 dark:text-slate-200')}>
                  <Icon name={b.done ? 'Check' : b.i} size={18} />
                </span>
                {b.l}
              </button>
            ))}
          </div>
        </motion.section>
      </div>

      {/* Indicadores */}
      <motion.section {...fade(3)} className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
        {[
          { l: 'Promedio semanal', v: week.current.avg ?? '—', sub: week.delta !== null ? `${week.delta >= 0 ? '+' : ''}${week.delta} vs semana anterior` : 'Se necesitan más días', i: week.delta !== null && week.delta < 0 ? 'TrendingDown' : 'TrendingUp', c: '#4F80FF' },
          { l: 'Días de crecimiento', v: streak, sub: streak === 1 ? 'día consecutivo' : 'días consecutivos', i: 'Flame', c: '#FB923C' },
          { l: 'Metas activas', v: goals.length, sub: goals.length ? `${Math.round(goals.reduce((a, g) => a + goalPct(g), 0) / goals.length)}% avance promedio` : 'Crea tu primera meta', i: 'Target', c: '#F472B6' },
          { l: 'En proyectos (7 días)', v: minutesToLabel(projMin), sub: 'bloques de concentración', i: 'Timer', c: '#34D399' },
          { l: 'Nivel personal', v: lvl.level, sub: `${lvl.name} · ${xp} XP`, i: 'Award', c: '#A78BFA' },
        ].map((k) => (
          <div key={k.l} className="card min-w-[46%] snap-start p-4 sm:min-w-0 [&:nth-child(5)]:sm:hidden">
            <div className="mb-3 flex items-center justify-between">
              <span className="label text-[12px]">{k.l}</span>
              <span style={{ color: k.c }}>
                <Icon name={k.i} size={16} />
              </span>
            </div>
            <p className="tabular text-2xl font-extrabold tracking-tight">{k.v}</p>
            <p className="muted mt-1 text-[11px]">{k.sub}</p>
          </div>
        ))}
      </motion.section>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          {/* Prioridad y 1% */}
          <motion.div {...fade(4)} className="grid gap-3 sm:grid-cols-2">
            <Card className="p-5">
              <span className="label flex items-center gap-1.5"><Icon name="Star" size={14} className="text-prod" /> Mi prioridad del día</span>
              {plan?.mainTask ? (
                <>
                  <p className="mt-2 text-[17px] font-bold leading-snug">{plan.mainTask}</p>
                  {plan.mainTaskProjectId && <p className="muted mt-1 text-xs">{s.projects.find((p) => p.id === plan.mainTaskProjectId)?.name}</p>}
                </>
              ) : (
                <button onClick={() => navigate('/planificar')} className="mt-2 text-left text-sm font-semibold text-[var(--accent)]">Define tu tarea de mayor impacto →</button>
              )}
            </Card>
            <Card className="p-5">
              <span className="label flex items-center gap-1.5"><Icon name="Sprout" size={14} className="text-grow" /> Mi 1% de hoy</span>
              {plan?.onePercent ? (
                <div className="mt-2 flex items-start justify-between gap-3">
                  <div>
                    <p className={cx('text-[17px] font-bold leading-snug', plan.onePercent.done && 'text-slate-400 line-through')}>{plan.onePercent.description}</p>
                    <p className="muted mt-1 text-xs">
                      {ONE_PERCENT_OPTIONS.find((o) => o.kind === plan.onePercent!.kind)?.label}
                      {plan.onePercent.time ? ` · ${plan.onePercent.time}` : ''}
                    </p>
                  </div>
                  <CheckButton done={!!plan.onePercent.done} color="#34D399" onClick={() => toggleOnePercent(t, !plan.onePercent!.done)} />
                </div>
              ) : (
                <button onClick={() => navigate('/planificar')} className="mt-2 text-left text-sm font-semibold text-[var(--accent)]">Elige tu pequeña mejora de hoy →</button>
              )}
            </Card>
          </motion.div>

          {/* Próximas actividades */}
          <motion.section {...fade(5)}>
            <SectionTitle title="Próximas actividades" subtitle={pendingItems.length ? `${pendingItems.length} pendientes · complétalas aquí mismo` : undefined} action={<Button variant="ghost" size="sm" onClick={() => navigate('/dia')}>Ver todas</Button>} />
            <div className="space-y-3">
              {upcoming.map((it) => (
                <ActivityCard key={it.itemId} item={it} date={t} />
              ))}
              {!upcoming.length && (
                <Card className="p-6 text-center">
                  <p className="font-bold">{sc.total ? '¡Completaste todas tus actividades! 🎉' : 'No hay actividades programadas hoy'}</p>
                  <p className="muted mt-1 text-sm">{sc.total ? 'Tu versión del futuro te lo agradece.' : 'Puedes configurarlas en Ajustes → Evaluación.'}</p>
                </Card>
              )}
            </div>
          </motion.section>
        </div>

        <div className="space-y-5">
          {/* Hábitos pendientes */}
          <motion.section {...fade(6)} className="card p-5">
            <SectionTitle title="Hábitos de hoy" action={<Button variant="ghost" size="sm" onClick={() => navigate('/habitos')}>Gestionar</Button>} />
            <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
              {s.habits
                .filter((hb) => !hb.archived && hb.days.includes(weekday(t)) && !s.settings.restDays.includes(weekday(t)))
                .map((hb) => {
                  const v = habitValue(s, hb.id, t)?.value ?? 0;
                  const done = v >= Math.max(1, hb.target);
                  return (
                    <button
                      key={hb.id}
                      onClick={() => setHabitValue(hb, t, done ? 0 : hb.target > 1 ? Math.min(hb.target, v + Math.ceil(hb.target / 4)) : 1)}
                      className="flex w-[78px] shrink-0 flex-col items-center gap-2 text-center"
                      aria-label={`${hb.name}: ${done ? 'cumplido' : 'pendiente'}`}
                    >
                      <Ring value={(Math.min(v, hb.target) / Math.max(1, hb.target)) * 100} size={58} stroke={5} color={hb.color} id={`hr-${hb.id}`}>
                        <span className={cx('grid h-10 w-10 place-items-center rounded-full transition', done ? 'text-white' : '')} style={{ background: done ? hb.color : `${hb.color}1f`, color: done ? '#fff' : hb.color }}>
                          <Icon name={done ? 'Check' : hb.icon} size={18} strokeWidth={done ? 3 : 2} />
                        </span>
                      </Ring>
                      <span className="line-clamp-2 text-[11px] font-semibold leading-tight">{hb.name}</span>
                    </button>
                  );
                })}
            </div>
            {!pend.length && s.habits.length > 0 && <p className="mt-2 text-xs font-semibold text-grow">Todos tus hábitos de hoy están cumplidos.</p>}
          </motion.section>

          {/* Últimos 7 días */}
          <motion.section {...fade(7)} className="card p-5">
            <SectionTitle title="Últimos 7 días" subtitle={avgScore(s, lastNDays(7, t)).avg !== null ? `Promedio ${avgScore(s, lastNDays(7, t)).avg}/100` : 'Aún sin días evaluados'} />
            <div className="flex h-32 items-end justify-between gap-2">
              {last7.map(({ d, r }) => (
                <div key={d} className="flex flex-1 flex-col items-center gap-2">
                  <div className="relative flex h-24 w-full items-end overflow-hidden rounded-xl bg-slate-100 dark:bg-ink-800">
                    <motion.div initial={{ height: 0 }} animate={{ height: `${r.score ?? 0}%` }} transition={{ duration: 0.8 }} className="w-full rounded-xl" style={{ background: scoreColor(r.score) }} title={r.score !== null ? `${r.score}` : 'Sin registro'} />
                    {r.score === null && <span className="absolute inset-x-0 bottom-2 text-center text-[10px] text-slate-400">—</span>}
                  </div>
                  <span className={cx('text-[11px] font-bold', d === t ? 'text-[var(--accent)]' : 'muted')}>{WEEKDAYS_SHORT[weekday(d)]}</span>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Coach */}
          {coach && (
            <motion.section {...fade(8)} className="card relative overflow-hidden p-5">
              <div className="absolute inset-0 bg-gradient-to-br from-learn/10 via-transparent to-prod/10" />
              <div className="relative">
                <span className="label flex items-center gap-1.5 text-learn"><Icon name="Bot" size={14} /> Recomendación de tu coach</span>
                <p className="mt-2 font-bold">{coach.title}</p>
                <p className="muted mt-1 text-sm">{coach.text}</p>
                <div className="mt-3 flex gap-2">
                  {coach.action && <Button size="sm" onClick={() => navigate(coach.action!.route)}>{coach.action.label}</Button>}
                  <Button size="sm" variant="ghost" onClick={() => navigate('/coach')}>Más consejos</Button>
                </div>
              </div>
            </motion.section>
          )}

          {/* Proyectos destacados */}
          <motion.section {...fade(9)} className="card p-5">
            <SectionTitle title="Proyectos destacados" action={<Button variant="ghost" size="sm" onClick={() => navigate('/proyectos')}>Ver</Button>} />
            <div className="space-y-3">
              {featured.map((p) => {
                const ts = s.tasks.filter((x) => x.projectId === p.id);
                const done = ts.filter((x) => x.status === 'completado').length;
                return (
                  <button key={p.id} onClick={() => navigate(`/proyectos?id=${p.id}`)} className="block w-full text-left">
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />{p.name}</span>
                      <span className="tabular muted text-xs">{done}/{ts.length} tareas</span>
                    </div>
                    <ProgressBar value={ts.length ? (done / ts.length) * 100 : 0} color={p.color} height={6} />
                  </button>
                );
              })}
              {!featured.length && <p className="muted text-sm">Crea un proyecto para verlo aquí.</p>}
            </div>
          </motion.section>
        </div>
      </div>

    </div>
  );
}
