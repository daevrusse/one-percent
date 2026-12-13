import { useEffect, useState } from 'react';
import type { GrowthLog } from '@/lib/types';
import { GROWTH_CATEGORIES } from '@/lib/defaults';
import { saveGrowth } from '@/data/actions';
import { uid } from '@/data/db';
import { useStore } from '@/data/store';
import { Button, Chip, Field, Sheet, Stepper, Toggle, useUI } from './ui';

export function GrowthForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: GrowthLog }) {
  const s = useStore();
  const ui = useUI();
  const blank = (): GrowthLog => ({ id: uid(), date: s.today, category: 'Lectura', activity: '', minutes: 15, createdAt: new Date().toISOString() });
  const [g, setG] = useState<GrowthLog>(initial ?? blank());
  useEffect(() => {
    if (open) setG(initial ?? blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);
  const set = (p: Partial<GrowthLog>) => setG((x) => ({ ...x, ...p }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? 'Editar registro' : 'Registrar mi 1%'}
      footer={
        <Button
          full
          size="lg"
          disabled={!g.activity.trim()}
          onClick={async () => {
            await saveGrowth({ ...g, activity: g.activity.trim() });
            ui.toast({ text: initial ? 'Registro actualizado' : 'Avance registrado · +1% hoy', icon: 'Sprout' });
            onClose();
          }}
        >
          Guardar
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Categoría">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {GROWTH_CATEGORIES.map((c) => (
              <Chip key={c} active={g.category === c} onClick={() => set({ category: c, kind: c === 'Lectura' ? 'libro' : c === 'Podcast' ? 'podcast' : c === 'Habilidad' ? 'habilidad' : c === 'Curso' ? 'curso' : 'otro' })}>
                {c}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="¿Qué hiciste?">
          <input className="input" value={g.activity} onChange={(e) => set({ activity: e.target.value })} placeholder="Ej.: Leí 10 páginas de un libro de finanzas" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tiempo invertido">
            <Stepper value={g.minutes} onChange={(v) => set({ minutes: v })} step={5} unit="min" />
          </Field>
          {g.category === 'Lectura' ? (
            <Field label="Páginas">
              <Stepper value={g.pages ?? 0} onChange={(v) => set({ pages: v })} unit="pág" />
            </Field>
          ) : (
            <Field label="Fecha">
              <input type="date" className="input" value={g.date} max={s.today} onChange={(e) => set({ date: e.target.value || s.today })} />
            </Field>
          )}
        </div>
        <Field label="¿Qué aprendí?">
          <textarea className="input min-h-[76px]" value={g.learned ?? ''} onChange={(e) => set({ learned: e.target.value })} placeholder="La idea principal en una o dos frases" />
        </Field>
        <Field label="¿Cómo puedo aplicarlo?">
          <textarea className="input min-h-[64px]" value={g.apply ?? ''} onChange={(e) => set({ apply: e.target.value })} placeholder="Una acción concreta" />
        </Field>
        <Field label="Evidencia (opcional)">
          <input className="input" value={g.evidence ?? ''} onChange={(e) => set({ evidence: e.target.value })} placeholder="Enlace, nota o resultado" />
        </Field>
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 dark:bg-ink-800/60">
          <div>
            <p className="text-sm font-semibold">Ya lo apliqué</p>
            <p className="muted text-xs">Marca cuando lleves el aprendizaje a la práctica</p>
          </div>
          <Toggle checked={!!g.applied} onChange={(v) => set({ applied: v })} label="Ya lo apliqué" />
        </div>
        {g.category === 'Lectura' && (
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 dark:bg-ink-800/60">
            <p className="text-sm font-semibold">Terminé el libro</p>
            <Toggle checked={!!g.bookFinished} onChange={(v) => set({ bookFinished: v })} label="Terminé el libro" />
          </div>
        )}
      </div>
    </Sheet>
  );
}
