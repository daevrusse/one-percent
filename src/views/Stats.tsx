import { useMemo, useState } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts';
import { useStore } from '@/data/store';
import { avgScore, goalPct, scoreFor } from '@/lib/selectors';
import { addDays, formatShort, lastNDays, range, startOfMonth, startOfWeek, minutesToLabel } from '@/lib/dates';
import { habitCompliance } from '@/lib/streaks';
import { buildInsights } from '@/lib/insights';
import { Card, Empty, Icon, PageHeader, Segmented, Stat, cx } from '@/components/ui';
import { Heatmap } from '@/components/Heatmap';

type Period = 'hoy' | '7' | '30' | 'mes' | 'trimestre' | 'anio' | 'custom';
const AX = { stroke: '#94A3B8', fontSize: 11, tickLine: false, axisLine: false } as const;
const TT = { contentStyle: { borderRadius: 14, border: 'none', background: '#161C2C', color: '#F8FAFC', fontSize: 12, boxShadow: '0 10px 30px rgba(0,0,0,.3)' }, itemStyle: { color: '#F8FAFC' }, labelStyle: { color: '#94A3B8' } };
const CAT_COLORS = ['#34D399', '#4F80FF', '#A78BFA', '#FB923C', '#F472B6', '#22D3EE', '#FACC15', '#94A3B8'];

function ChartCard({ title, subtitle, children, empty, className }: { title: string; subtitle?: string; children: React.ReactNode; empty?: boolean; className?: string }) {
  return (
    <Card className={cx('p-5', className)}>
      <h3 className="font-bold">{title}</h3>
      {subtitle && <p className="muted text-xs">{subtitle}</p>}
      <div className="mt-4">{empty ? <div className="grid h-48 place-items-center text-center"><p className="muted max-w-[240px] text-sm"><Icon name="Info" size={16} className="mx-auto mb-2" />Se necesitan más registros para mostrar este gráfico.</p></div> : children}</div>
    </Card>
  );
}

export default function Stats() {
  const s = useStore();
  const [period, setPeriod] = useState<Period>('30');
  const [from, setFrom] = useState(addDays(s.today, -29));
  const [to, setTo] = useState(s.today);

  const dates = useMemo(() => {
    const t = s.today;
    switch (period) {
      case 'hoy': return [t];
      case '7': return lastNDays(7, t);
      case '30': return lastNDays(30, t);
      case 'mes': return range(startOfMonth(t), t);
      case 'trimestre': return lastNDays(90, t);
      case 'anio': return range(`${t.slice(0, 4)}-01-01`, t);
      case 'custom': return from <= to ? range(from, to > t ? t : to) : [];
    }
  }, [period, from, to, s.today]);

  const scores = dates.map((d) => ({ d, label: formatShort(d), r: scoreFor(s, d) }));
  const evaluated = scores.filter((x) => x.r.score !== null);
  const avg = avgScore(s, dates);
  const best = evaluated.reduce<typeof evaluated[number] | null>((b, x) => (!b || x.r.score! > b.r.score! ? x : b), null);

  const radar = s.dimensions.map((dim) => {
    let e = 0, p = 0;
    dates.forEach((d) => {
      const b = scoreFor(s, d).byDimension[dim.id];
      if (b) { e += b.earned; p += b.possible; }
    });
    return { dim: dim.name.split(' ')[0], full: dim.name, value: p ? Math.round((e / p) * 100) : 0 };
  });

  const set = new Set(dates);
  const catMin: Record<string, number> = {};
  s.growth.filter((g) => set.has(g.date)).forEach((g) => (catMin[g.category] = (catMin[g.category] ?? 0) + (g.minutes || 0)));
  s.focus.filter((f) => set.has(f.date)).forEach((f) => {
    const k = s.projects.find((p) => p.id === f.projectId)?.name ?? 'Concentración';
    catMin[k] = (catMin[k] ?? 0) + f.minutes;
  });
  const timeDist = Object.entries(catMin).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const totalMin = timeDist.reduce((a, x) => a + x.value, 0);

  const habitsData = s.habits.filter((h) => !h.archived).map((h) => ({ name: h.name, pct: habitCompliance(h, s.habitLogs, dates, s.today, s.settings.restDays).pct, color: h.color })).filter((x) => x.pct !== null);

  const emo = dates.map((d) => {
    const day = s.days.get(d);
    return { label: formatShort(d), energia: day?.review?.emotions.energy ?? day?.plan?.energy ?? null, motivacion: day?.review?.emotions.motivation ?? null, estres: day?.review?.emotions.stress ?? null, sueno: day?.review?.emotions.sleepHours ?? null };
  });
  const emoCount = emo.filter((x) => x.energia !== null || x.motivacion !== null).length;
  const sleepCount = emo.filter((x) => x.sueno !== null).length;

  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(startOfWeek(s.today), -7 * (7 - i));
    const a = avgScore(s, range(start, addDays(start, 6)).filter((d) => d <= s.today));
    return { label: formatShort(start), avg: a.avg, n: a.n };
  });
  const weeksWithData = weeks.filter((w) => w.avg !== null).length;

  const scatter = dates
    .map((d) => ({ x: s.days.get(d)?.review?.emotions.focus, y: scoreFor(s, d).score }))
    .filter((p): p is { x: number; y: number } => typeof p.x === 'number' && p.y !== null);

  const goals = s.goals.filter((g) => !g.archived && g.level !== 'vision').map((g) => ({ name: g.name.length > 22 ? g.name.slice(0, 21) + '…' : g.name, pct: goalPct(g) }));

  const heat = useMemo(() => {
    const m = new Map<string, number>();
    s.days.forEach((d) => {
      const r = scoreFor(s, d.date);
      if (r.score !== null) m.set(d.date, Math.max(0.05, r.score / 100));
    });
    return m;
  }, [s]);

  const insights = buildInsights(s, dates);

  return (
    <div>
      <PageHeader title="Estadísticas" subtitle="Tu evolución, con datos reales." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented
          options={[{ value: 'hoy', label: 'Hoy' }, { value: '7', label: '7 días' }, { value: '30', label: '30 días' }, { value: 'mes', label: 'Mes' }, { value: 'trimestre', label: 'Trimestre' }, { value: 'anio', label: 'Año' }, { value: 'custom', label: 'Personalizado' }]}
          value={period}
          onChange={setPeriod}
          className="max-w-full"
        />
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input type="date" className="input w-auto py-2" value={from} max={s.today} onChange={(e) => setFrom(e.target.value)} aria-label="Desde" />
            <span className="muted text-sm">a</span>
            <input type="date" className="input w-auto py-2" value={to} max={s.today} onChange={(e) => setTo(e.target.value)} aria-label="Hasta" />
          </div>
        )}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Puntuación promedio" value={avg.avg ?? '—'} sub={`${avg.n} día(s) evaluado(s)`} icon="Gauge" color="#4F80FF" />
        <Stat label="Mejor día" value={best ? best.r.score : '—'} sub={best ? best.label : 'Sin datos'} icon="Trophy" color="#FB923C" />
        <Stat label="Tiempo invertido" value={minutesToLabel(totalMin)} sub="aprendizaje + concentración" icon="Hourglass" color="#34D399" />
        <Stat label="Actividades completadas" value={scores.reduce((a, x) => a + x.r.completed, 0)} sub={`en ${dates.length} día(s)`} icon="CheckCircle2" color="#A78BFA" />
      </div>

      <Card className="mb-5 p-5">
        <h3 className="mb-3 flex items-center gap-2 font-bold"><Icon name="Sparkles" size={16} className="text-learn" /> Hallazgos</h3>
        {insights.length ? (
          <ul className="space-y-3">
            {insights.map((i) => (
              <li key={i.id} className="flex gap-3">
                <span className={cx('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg', i.tone === 'up' ? 'bg-grow/15 text-grow' : i.tone === 'down' ? 'bg-energy/15 text-energy' : 'bg-prod/15 text-prod')}>
                  <Icon name={i.tone === 'up' ? 'TrendingUp' : i.tone === 'down' ? 'TrendingDown' : 'Info'} size={14} />
                </span>
                <div>
                  <p className="text-sm font-semibold">{i.text}</p>
                  {i.note && <p className="muted text-xs">{i.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">Aún no hay suficientes registros para generar hallazgos confiables. Sigue registrando unos días más.</p>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Evolución de la puntuación diaria" subtitle="Los días sin registro aparecen vacíos" empty={evaluated.length < 2} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={scores.map((x) => ({ label: x.label, score: x.r.score }))} margin={{ left: -20, right: 8 }}>
              <defs>
                <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4F80FF" stopOpacity={0.35} /><stop offset="100%" stopColor="#4F80FF" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" vertical={false} />
              <XAxis dataKey="label" {...AX} minTickGap={24} />
              <YAxis domain={[0, 100]} {...AX} />
              <Tooltip {...TT} formatter={(v: any) => [v ?? 'Sin registro', 'Puntuación']} />
              <Area type="monotone" dataKey="score" stroke="#4F80FF" strokeWidth={2.5} fill="url(#sg)" connectNulls={false} dot={dates.length <= 31 ? { r: 3, fill: '#4F80FF' } : false} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Las cinco dimensiones" subtitle="% de cumplimiento en el periodo" empty={!evaluated.length}>
          <ResponsiveContainer width="100%" height={260}>
            <RadarChart data={radar} outerRadius="72%">
              <PolarGrid stroke="rgba(148,163,184,.25)" />
              <PolarAngleAxis dataKey="dim" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar dataKey="value" stroke="#A78BFA" fill="#A78BFA" fillOpacity={0.35} strokeWidth={2} />
              <Tooltip {...TT} formatter={(v: any, _n: any, p: any) => [`${v}%`, p.payload.full]} />
            </RadarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Distribución del tiempo" subtitle={totalMin ? `${minutesToLabel(totalMin)} en total` : undefined} empty={!timeDist.length}>
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={timeDist} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3} stroke="none">
                  {timeDist.map((_, i) => <Cell key={i} fill={CAT_COLORS[i % CAT_COLORS.length]} />)}
                </Pie>
                <Tooltip {...TT} formatter={(v: any, n: any) => [minutesToLabel(v), n]} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="w-full space-y-1.5 text-xs sm:w-48">
              {timeDist.slice(0, 7).map((x, i) => (
                <li key={x.name} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} />
                  <span className="flex-1 truncate">{x.name}</span>
                  <span className="tabular muted">{Math.round((x.value / totalMin) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>

        <ChartCard title="Cumplimiento de hábitos" subtitle="Solo días programados" empty={!habitsData.length}>
          <ResponsiveContainer width="100%" height={Math.max(160, habitsData.length * 34)}>
            <BarChart data={habitsData} layout="vertical" margin={{ left: 10, right: 16 }}>
              <XAxis type="number" domain={[0, 100]} hide />
              <YAxis type="category" dataKey="name" {...AX} width={120} />
              <Tooltip {...TT} formatter={(v: any) => [`${v}%`, 'Cumplimiento']} cursor={{ fill: 'rgba(148,163,184,.08)' }} />
              <Bar dataKey="pct" radius={[0, 8, 8, 0]} barSize={16}>
                {habitsData.map((h, i) => <Cell key={i} fill={h.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Progreso de metas" subtitle="Avance real según resultados" empty={!goals.length}>
          <ResponsiveContainer width="100%" height={Math.max(160, goals.length * 34)}>
            <BarChart data={goals} layout="vertical" margin={{ left: 10, right: 16 }}>
              <XAxis type="number" domain={[0, 100]} hide />
              <YAxis type="category" dataKey="name" {...AX} width={140} />
              <Tooltip {...TT} formatter={(v: any) => [`${v}%`, 'Progreso']} cursor={{ fill: 'rgba(148,163,184,.08)' }} />
              <Bar dataKey="pct" radius={[0, 8, 8, 0]} barSize={16} fill="#F472B6" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Energía y motivación" empty={emoCount < 2}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={emo} margin={{ left: -20, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" vertical={false} />
              <XAxis dataKey="label" {...AX} minTickGap={24} />
              <YAxis domain={[0, 10]} {...AX} />
              <Tooltip {...TT} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="energia" name="Energía" stroke="#FB923C" strokeWidth={2.5} dot={false} connectNulls />
              <Line type="monotone" dataKey="motivacion" name="Motivación" stroke="#4F80FF" strokeWidth={2.5} dot={false} connectNulls />
              <Line type="monotone" dataKey="estres" name="Estrés" stroke="#F472B6" strokeWidth={1.5} strokeDasharray="4 4" dot={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Comparación entre semanas" subtitle="Promedio semanal (últimas 8)" empty={weeksWithData < 2}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={weeks} margin={{ left: -20, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" vertical={false} />
              <XAxis dataKey="label" {...AX} />
              <YAxis domain={[0, 100]} {...AX} />
              <Tooltip {...TT} formatter={(v: any, _n: any, p: any) => [v ?? 'Sin datos', `Promedio (${p.payload.n} días)`]} cursor={{ fill: 'rgba(148,163,184,.08)' }} />
              <Bar dataKey="avg" radius={[8, 8, 0, 0]} barSize={26}>
                {weeks.map((w, i) => <Cell key={i} fill={i === weeks.length - 1 ? '#4F80FF' : 'rgba(79,128,255,.45)'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Horas de sueño" empty={sleepCount < 2}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={emo} margin={{ left: -20, right: 8 }}>
              <defs><linearGradient id="sl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#A78BFA" stopOpacity={0.4} /><stop offset="100%" stopColor="#A78BFA" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" vertical={false} />
              <XAxis dataKey="label" {...AX} minTickGap={24} />
              <YAxis domain={[0, 12]} {...AX} />
              <Tooltip {...TT} formatter={(v: any) => [`${v} h`, 'Sueño']} />
              <Area type="monotone" dataKey="sueno" stroke="#A78BFA" strokeWidth={2.5} fill="url(#sl)" connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Concentración y cumplimiento" subtitle="Cada punto es un día. Muestra asociación, no causa." empty={scatter.length < 4}>
          <ResponsiveContainer width="100%" height={220}>
            <ScatterChart margin={{ left: -20, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.15)" />
              <XAxis type="number" dataKey="x" name="Concentración" domain={[0, 10]} {...AX} />
              <YAxis type="number" dataKey="y" name="Puntuación" domain={[0, 100]} {...AX} />
              <ZAxis range={[60, 60]} />
              <Tooltip {...TT} cursor={{ strokeDasharray: '3 3' }} />
              <Scatter data={scatter} fill="#34D399" fillOpacity={0.75} />
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Mapa de calor anual" subtitle="Intensidad según tu puntuación diaria" className="lg:col-span-2" empty={!heat.size}>
          <Heatmap values={heat} end={s.today} color="#4F80FF" label={(d) => `${d}: ${scoreFor(s, d).score ?? 'sin registro'}`} />
        </ChartCard>
      </div>
      {!evaluated.length && period !== 'hoy' && (
        <Card className="mt-5"><Empty icon="BarChart3" title="Aún no hay días evaluados en este periodo" text="Completa actividades en Mi día y tus estadísticas aparecerán aquí." /></Card>
      )}
    </div>
  );
}
