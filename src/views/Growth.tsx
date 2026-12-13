import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/data/store';
import type { GrowthLog } from '@/lib/types';
import { deleteGrowth, saveGrowth } from '@/data/actions';
import { growthDaySet, pagesRead } from '@/lib/selectors';
import { formatLong, formatShort, minutesToLabel } from '@/lib/dates';
import { Button, Card, Empty, Icon, IconButton, PageHeader, Stat, Toggle, useUI, cx } from '@/components/ui';
import { Heatmap } from '@/components/Heatmap';
import { GrowthForm } from '@/components/GrowthForm';

const CAT_ICON: Record<string, string> = { Lectura: 'BookOpen', Podcast: 'Headphones', Curso: 'GraduationCap', Habilidad: 'Target', Emprendimiento: 'Rocket', Finanzas: 'Wallet', Salud: 'Activity', Familia: 'Users', Espiritualidad: 'Sparkles', 'Tecnología / IA': 'Brain', Idiomas: 'Languages' };

export default function Growth() {
  const s = useStore();
  const ui = useUI();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<GrowthLog | undefined>();
  const [sel, setSel] = useState<string | undefined>();

  const values = useMemo(() => {
    const m = new Map<string, number>();
    s.growth.forEach((g) => m.set(g.date, (m.get(g.date) ?? 0) + Math.max(10, g.minutes)));
    const out = new Map<string, number>();
    m.forEach((v, k) => out.set(k, Math.min(1, v / 60)));
    return out;
  }, [s.growth]);

  const days = growthDaySet(s);
  const minutes = s.growth.reduce((a, g) => a + (g.minutes || 0), 0);
  const books = s.growth.filter((g) => g.bookFinished).length;
  const podcasts = s.growth.filter((g) => g.kind === 'podcast' || g.category === 'Podcast').length;
  const skills = s.growth.filter((g) => g.kind === 'habilidad' || g.category === 'Habilidad').length;
  const applied = s.growth.filter((g) => g.applied).length;
  const byCat: Record<string, number> = {};
  s.growth.forEach((g) => (byCat[g.category] = (byCat[g.category] ?? 0) + Math.max(1, g.minutes)));
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0]?.[0];

  const list = [...s.growth].filter((g) => !sel || g.date === sel).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const grouped = list.reduce<Record<string, GrowthLog[]>>((acc, g) => ((acc[g.date] ??= []).push(g), acc), {});

  return (
    <div>
      <PageHeader title="Mi 1% diario" subtitle="Pequeñas mejoras que, sumadas, cambian tu vida." action={<Button icon="Plus" onClick={() => (setEdit(undefined), setOpen(true))}>Registrar</Button>} />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Días de crecimiento" value={days.size} icon="Sprout" color="#34D399" />
        <Stat label="Tiempo invertido" value={minutesToLabel(minutes)} icon="Hourglass" color="#4F80FF" />
        <Stat label="Páginas leídas" value={pagesRead(s)} sub={`${books} libro(s) terminado(s)`} icon="BookOpen" color="#A78BFA" />
        <Stat label="Conocimientos aplicados" value={`${applied}/${s.growth.filter((g) => g.learned).length}`} sub={`${podcasts} podcasts · ${skills} prácticas`} icon="Wrench" color="#FB923C" />
      </div>

      <Card className="mb-6 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold">Mapa de crecimiento</h2>
            <p className="muted text-xs">{topCat ? `Categoría más desarrollada: ${topCat}` : 'Cada registro pinta un día.'}</p>
          </div>
          {sel && <Button size="sm" variant="soft" icon="X" onClick={() => setSel(undefined)}>{formatShort(sel)}</Button>}
        </div>
        <Heatmap values={values} end={s.today} selected={sel} onSelect={(d) => setSel(d === sel ? undefined : d)} label={(d) => `${d}: ${s.growth.filter((g) => g.date === d).length} registro(s)`} />
      </Card>

      <h2 className="mb-3 text-[17px] font-bold">{sel ? `Registros del ${formatLong(sel)}` : 'Línea de tiempo'}</h2>
      {!list.length ? (
        <Card>
          <Empty icon="Lightbulb" title={sel ? 'Sin registros ese día' : 'Tu línea de tiempo empieza hoy'} text="Registra lo que leíste, aprendiste o practicaste." action={<Button onClick={() => setOpen(true)}>Registrar mi 1%</Button>} />
        </Card>
      ) : (
        <div className="relative space-y-6 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-[2px] before:bg-slate-200 dark:before:bg-ink-800">
          {Object.entries(grouped).slice(0, 60).map(([d, items]) => (
            <div key={d} className="relative">
              <span className="absolute -left-6 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-grow ring-4 ring-paper-50 dark:ring-ink-950" />
              <p className="label mb-2">{formatLong(d)}</p>
              <div className="space-y-2">
                {items.map((g) => (
                  <motion.div key={g.id} layout className="card p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-grow/15 text-grow"><Icon name={CAT_ICON[g.category] ?? 'Sprout'} size={18} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{g.activity}</p>
                        <p className="muted text-xs">{g.category} · {minutesToLabel(g.minutes)}{g.pages ? ` · ${g.pages} páginas` : ''}</p>
                        {g.learned && <p className="mt-2 text-sm"><span className="font-semibold text-learn">Aprendí: </span>{g.learned}</p>}
                        {g.apply && <p className="mt-1 text-sm"><span className="font-semibold text-prod">Aplicaré: </span>{g.apply}</p>}
                        {g.evidence && <p className="muted mt-1 break-all text-xs">{g.evidence}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex">
                          <IconButton icon="Pencil" label="Editar" className="h-8 w-8" onClick={() => (setEdit(g), setOpen(true))} />
                          <IconButton icon="Trash2" label="Eliminar" className="h-8 w-8" onClick={async () => { if (await ui.confirm({ title: '¿Eliminar este registro?', confirmLabel: 'Eliminar', danger: true })) deleteGrowth(g.id); }} />
                        </div>
                        {g.learned && (
                          <label className={cx('flex items-center gap-2 text-[11px] font-semibold', g.applied ? 'text-grow' : 'muted')}>
                            Aplicado
                            <Toggle checked={!!g.applied} onChange={(v) => saveGrowth({ ...g, applied: v })} label="Aplicado" />
                          </label>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <GrowthForm open={open} onClose={() => setOpen(false)} initial={edit} />
    </div>
  );
}
