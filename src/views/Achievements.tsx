import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import { BADGES, LEVELS, XP_RULES, levelFor, totalXp } from '@/lib/gamification';
import { badgeStats } from '@/lib/selectors';
import { formatShort } from '@/lib/dates';
import { Card, Icon, PageHeader, ProgressBar, Ring, cx, AnimatedNumber } from '@/components/ui';

export default function Achievements() {
  const s = useStore();
  const xp = totalXp(s.xp);
  const lvl = levelFor(xp);
  const stats = badgeStats(s);
  const unlocked = new Map(s.badges.map((b) => [b.id, b.unlockedAt]));
  const recent = [...s.xp].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);

  return (
    <div>
      <PageHeader title="Logros" subtitle="Tu experiencia crece con cada acción. Descansar nunca te resta." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Card className="relative overflow-hidden p-6 text-center">
          <div className="absolute inset-x-0 -top-24 mx-auto h-56 w-56 rounded-full bg-learn/20 blur-3xl" />
          <div className="relative flex flex-col items-center">
            <Ring value={lvl.pct} size={170} stroke={14} id="lvlring">
              <div>
                <p className="muted text-xs font-semibold">Nivel</p>
                <p className="text-5xl font-extrabold">{lvl.level}</p>
              </div>
            </Ring>
            <p className="mt-4 text-2xl font-extrabold tracking-tight">{lvl.name}</p>
            <p className="tabular muted mt-1 text-sm"><AnimatedNumber value={xp} /> XP{lvl.next ? ` · faltan ${lvl.toNext} para ${lvl.next.name}` : ' · nivel máximo'}</p>
          </div>
          <div className="relative mt-6 grid grid-cols-4 gap-1.5">
            {LEVELS.map((l) => (
              <div key={l.level} className={cx('rounded-xl px-1 py-2 text-[10px] font-semibold', l.level <= lvl.level ? 'bg-[var(--accent)]/15 text-[var(--accent)]' : 'bg-slate-100 text-slate-400 dark:bg-ink-800')}>
                <p className="text-sm font-extrabold">{l.level}</p>
                {l.name}
              </div>
            ))}
          </div>
        </Card>

        <div>
          <h2 className="mb-3 text-[17px] font-bold">Insignias · {unlocked.size}/{BADGES.length}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {BADGES.map((b, i) => {
              const on = unlocked.has(b.id) || b.test(stats);
              const [cur, max] = b.progress(stats);
              return (
                <motion.div key={b.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.04 }} className={cx('card flex flex-col items-center p-4 text-center', !on && 'opacity-80')}>
                  <div className={cx('relative grid h-16 w-16 place-items-center rounded-[22px]', !on && 'grayscale')} style={{ background: on ? `linear-gradient(135deg, ${b.color}, ${b.color}99)` : undefined }}>
                    {!on && <div className="absolute inset-0 rounded-[22px] bg-slate-200 dark:bg-ink-800" />}
                    <Icon name={b.icon} size={28} className={cx('relative', on ? 'text-white' : 'text-slate-400')} />
                    {!on && <Icon name="Lock" size={13} className="absolute -bottom-1 -right-1 rounded-full bg-white p-0.5 text-slate-500 dark:bg-ink-900" />}
                  </div>
                  <p className="mt-3 text-[13px] font-bold leading-tight">{b.name}</p>
                  <p className="muted mt-1 text-[11px]">{on ? (unlocked.get(b.id) ? `Desbloqueada ${formatShort(unlocked.get(b.id)!.slice(0, 10))}` : b.desc) : `${cur}/${max}`}</p>
                  {!on && <ProgressBar value={(cur / max) * 100} color={b.color} height={4} className="mt-2" />}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-3 font-bold">Cómo ganar XP</h3>
          <ul className="space-y-2 text-sm">
            {[
              ['Planificar tu día', XP_RULES.plan], ['Completar tu 1%', XP_RULES.onePercent], ['Completar la tarea principal', XP_RULES.mainTask], ['Evaluación nocturna', XP_RULES.review],
              ['Cada actividad completada', XP_RULES.activity], ['Cumplir un hábito', XP_RULES.habit], ['Registrar un aprendizaje', XP_RULES.learning], ['Bloque de concentración (15+ min)', XP_RULES.focus],
              ['Alcanzar un hito', XP_RULES.milestone], ['Completar un proyecto', XP_RULES.project], ['Alcanzar una meta', XP_RULES.goal],
            ].map(([l, v]) => (
              <li key={l as string} className="flex justify-between"><span>{l}</span><span className="tabular font-bold text-[var(--accent)]">+{v} XP</span></li>
            ))}
          </ul>
          <p className="muted mt-3 text-xs">Cada recompensa se otorga una sola vez: marcar y desmarcar no duplica XP.</p>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-bold">Actividad reciente</h3>
          {recent.length ? (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-white/5">
              {recent.map((e) => (
                <li key={e.key} className="flex justify-between gap-3 py-2"><span className="truncate">{e.reason}</span><span className="tabular shrink-0 font-bold text-grow">+{e.xp}</span></li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm">Aún no has ganado XP. ¡Planifica tu día para empezar!</p>
          )}
        </Card>
      </div>
    </div>
  );
}
