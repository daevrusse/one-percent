import { useEffect, useState } from 'react';
import { useStore } from '@/data/store';
import type { JournalEntry, Mood } from '@/lib/types';
import { deleteJournal, saveJournal } from '@/data/actions';
import { uid } from '@/data/db';
import { MOODS } from '@/lib/defaults';
import { formatLong } from '@/lib/dates';
import { Button, Card, Empty, Field, IconButton, PageHeader, Sheet, cx, useUI } from '@/components/ui';

export default function Journal({ query }: { query: URLSearchParams }) {
  const s = useStore();
  const ui = useUI();
  const [edit, setEdit] = useState<JournalEntry | null>(null);
  const [q, setQ] = useState('');
  const blank = (): JournalEntry => ({ id: uid(), date: s.today, text: '', createdAt: new Date().toISOString() });
  useEffect(() => {
    if (query.get('new')) setEdit(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Las reflexiones de la evaluación nocturna también aparecen en el diario
  const reviews = [...s.days.values()].filter((d) => d.review && Object.values(d.review.answers).some((v) => (v ?? '').trim()));
  const entries = [
    ...s.journal.map((j) => ({ kind: 'nota' as const, date: j.date, j })),
    ...reviews.map((d) => ({ kind: 'reflexion' as const, date: d.date, d })),
  ]
    .filter((e) => {
      if (!q.trim()) return true;
      const text = e.kind === 'nota' ? `${e.j.title ?? ''} ${e.j.text}` : Object.values(e.d.review!.answers).join(' ');
      return text.toLowerCase().includes(q.toLowerCase());
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <PageHeader title="Diario personal" subtitle="Tus notas y reflexiones nocturnas en un solo lugar." action={<Button icon="Plus" onClick={() => setEdit(blank())}>Nueva nota</Button>} />
      <input className="input mb-5" placeholder="Buscar en tu diario…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
      {!entries.length ? (
        <Card><Empty icon="NotebookPen" title="Tu diario está en blanco" text="Escribe lo que piensas, sientes o descubres. Solo tú lo ves." action={<Button onClick={() => setEdit(blank())}>Escribir</Button>} /></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {entries.map((e) =>
            e.kind === 'nota' ? (
              <Card key={e.j.id} onClick={() => setEdit(e.j)} className="p-5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="label">{formatLong(e.date)}</p>
                  <span className="text-xl">{MOODS.find((m) => m.v === e.j.mood)?.emoji}</span>
                </div>
                {e.j.title && <p className="font-bold">{e.j.title}</p>}
                <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{e.j.text}</p>
              </Card>
            ) : (
              <Card key={`r-${e.date}`} className="border-l-4 border-learn p-5">
                <p className="label mb-2">{formatLong(e.date)} · Reflexión nocturna</p>
                {[
                  ['Me acercó a mis metas', e.d.review!.answers.closer],
                  ['Aprendí', e.d.review!.answers.learned],
                  ['Me reconozco por', e.d.review!.answers.proud],
                  ['Mañana empiezo con', e.d.review!.answers.firstAction],
                ]
                  .filter(([, v]) => v)
                  .map(([l, v]) => (
                    <p key={l} className="mt-1 text-sm"><span className="font-semibold">{l}: </span><span className="text-slate-600 dark:text-slate-300">{v}</span></p>
                  ))}
              </Card>
            ),
          )}
        </div>
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title="Nota del diario"
        footer={
          edit && (
            <div className="flex gap-2">
              {s.journal.some((j) => j.id === edit.id) && (
                <IconButton icon="Trash2" label="Eliminar" className="text-red-500" onClick={async () => { if (await ui.confirm({ title: '¿Eliminar esta nota?', confirmLabel: 'Eliminar', danger: true })) { await deleteJournal(edit.id); setEdit(null); } }} />
              )}
              <Button full disabled={!edit.text.trim()} onClick={async () => { await saveJournal(edit); setEdit(null); ui.toast({ text: 'Nota guardada', icon: 'NotebookPen' }); }}>Guardar</Button>
            </div>
          )
        }
      >
        {edit && (
          <div className="space-y-4">
            <div className="flex gap-2">
              {MOODS.map((m) => (
                <button key={m.v} onClick={() => setEdit({ ...edit, mood: m.v as Mood })} aria-label={m.label} aria-pressed={edit.mood === m.v} className={cx('flex-1 rounded-2xl py-2 text-2xl transition', edit.mood === m.v ? 'bg-[var(--accent)]/15 ring-2 ring-[var(--accent)]' : 'bg-slate-100 dark:bg-ink-800')}>
                  {m.emoji}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input className="input" placeholder="Título (opcional)" value={edit.title ?? ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
              <input type="date" className="input w-auto" value={edit.date} max={s.today} onChange={(e) => setEdit({ ...edit, date: e.target.value || s.today })} aria-label="Fecha" />
            </div>
            <Field label="Escribe libremente">
              <textarea className="input min-h-[220px] leading-relaxed" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} autoFocus />
            </Field>
          </div>
        )}
      </Sheet>
    </div>
  );
}
