import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { CoachPersonality } from '@/lib/types';
import { ruleCoach } from '@/lib/coach';
import { saveSettings } from '@/data/actions';
import { addDays, lastNDays, minutesToLabel } from '@/lib/dates';
import { avgScore, focusMinutes } from '@/lib/selectors';
import { Button, Card, Icon, PageHeader, cx } from '@/components/ui';
import { navigate } from '@/components/router';

const PERS: { id: CoachPersonality; label: string; desc: string; icon: string }[] = [
  { id: 'motivador', label: 'Motivador', desc: 'Cálido y entusiasta', icon: 'Heart' },
  { id: 'exigente', label: 'Exigente', desc: 'Directo y sin rodeos', icon: 'Flame' },
  { id: 'equilibrado', label: 'Equilibrado', desc: 'Práctico y empático', icon: 'Compass' },
  { id: 'analitico', label: 'Analítico', desc: 'Datos y patrones', icon: 'BarChart3' },
];
const KIND: Record<string, { c: string; i: string; l: string }> = {
  accion: { c: '#4F80FF', i: 'ArrowRight', l: 'Acción sugerida' },
  alerta: { c: '#FB923C', i: 'AlertTriangle', l: 'Atención' },
  celebracion: { c: '#34D399', i: 'Trophy', l: 'Reconocimiento' },
  analisis: { c: '#A78BFA', i: 'Gauge', l: 'Análisis' },
};

export default function Coach() {
  const s = useStore();
  const recs = ruleCoach(s);
  const week = lastNDays(7, s.today);
  const planned = week.filter((d) => s.days.get(d)?.plan?.mainTask);
  const mainDone = planned.filter((d) => {
    const day = s.days.get(d)!;
    const it = day.snapshot.find((x) => x.mainTask);
    return it && (day.progress[it.itemId] ?? 0) >= 1;
  });
  const energies = week.map((d) => s.days.get(d)?.plan?.energy).filter((x): x is number => typeof x === 'number');
  const learned = s.growth.filter((g) => g.date >= addDays(s.today, -29) && g.learned);
  const distr = week.map((d) => s.days.get(d)?.review?.emotions.distractionMin).filter((x): x is number => typeof x === 'number');
  const a1 = avgScore(s, week);
  const a0 = avgScore(s, lastNDays(7, addDays(s.today, -7)));

  const metrics = [
    { l: 'Compromisos cumplidos', v: planned.length ? `${mainDone.length}/${planned.length}` : '—', s: 'tareas principales (7 días)' },
    { l: 'Energía promedio', v: energies.length ? (energies.reduce((a, b) => a + b, 0) / energies.length).toFixed(1) : '—', s: 'de 10, al planificar' },
    { l: 'Aprender → aplicar', v: learned.length ? `${learned.filter((g) => g.applied).length}/${learned.length}` : '—', s: 'últimos 30 días' },
    { l: 'Distracciones', v: distr.length ? minutesToLabel(Math.round(distr.reduce((a, b) => a + b, 0) / distr.length)) : '—', s: 'promedio diario' },
    { l: 'Evolución semanal', v: a1.avg !== null && a0.avg !== null ? `${a1.avg - a0.avg >= 0 ? '+' : ''}${a1.avg - a0.avg}` : '—', s: 'puntos vs semana anterior' },
    { l: 'Tiempo en metas', v: minutesToLabel(focusMinutes(s, new Set(week))), s: 'concentración (7 días)' },
  ];

  return (
    <div>
      <PageHeader title="Mi Coach" subtitle={`Recomendaciones para ti, ${s.settings.name}, basadas en tus registros.`} />
      <Card className="mb-5 p-5">
        <p className="label mb-3">Personalidad del coach</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {PERS.map((p) => (
            <button key={p.id} onClick={() => saveSettings({ coach: p.id })} aria-pressed={s.settings.coach === p.id} className={cx('flex items-center gap-3 rounded-2xl p-3 text-left transition', s.settings.coach === p.id ? 'bg-[var(--accent)] text-white shadow-glow' : 'bg-slate-50 hover:bg-slate-100 dark:bg-ink-800/60 dark:hover:bg-ink-800')}>
              <Icon name={p.icon} size={20} />
              <span>
                <span className="block text-sm font-bold">{p.label}</span>
                <span className={cx('block text-[11px]', s.settings.coach === p.id ? 'text-white/80' : 'muted')}>{p.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          {recs.map((r, i) => {
            const k = KIND[r.kind];
            return (
              <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card p-5">
                <div className="flex gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl" style={{ background: `${k.c}1f`, color: k.c }}><Icon name={k.i} size={18} /></span>
                  <div className="flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: k.c }}>{k.l}</p>
                    <p className="mt-0.5 font-bold">{r.title}</p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{r.text}</p>
                    {r.action && <Button size="sm" className="mt-3" onClick={() => navigate(r.action!.route)}>{r.action.label}</Button>}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="mb-4 font-bold">Lo que analiza tu coach</h3>
            <div className="grid grid-cols-2 gap-3">
              {metrics.map((m) => (
                <div key={m.l} className="rounded-2xl bg-slate-50 p-3 dark:bg-ink-800/60">
                  <p className="muted text-[11px] font-semibold">{m.l}</p>
                  <p className="tabular mt-0.5 text-xl font-extrabold">{m.v}</p>
                  <p className="muted text-[10px]">{m.s}</p>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="flex items-center gap-2 font-bold"><Icon name="Shield" size={16} className="text-grow" /> Privado y sin servicios externos</h3>
            <p className="muted mt-2 text-sm">Hoy tu coach funciona con reglas locales: tus datos no salen de tu dispositivo. La app está preparada para conectar una IA mediante un backend seguro (<code className="text-xs">/api/coach</code>), sin exponer claves en el navegador.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
