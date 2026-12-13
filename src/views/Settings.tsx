import { useRef, useState } from 'react';
import { useStore } from '@/data/store';
import type { Dimension, RecordType, ReminderConfig, ScoreItem, Settings as S } from '@/lib/types';
import { deleteItem, newItem, resyncToday, saveItem, saveSettings } from '@/data/actions';
import { db, setMode, uid } from '@/data/db';
import { downloadCSV, downloadJSON, exportAll, importAll, validateBackup, wipeAll } from '@/data/backup';
import { getSession, signInWithEmail, signOut, syncConfigured, syncNow, savePushSubscription } from '@/data/sync';
import { notifPermission, requestPermission, showNotification, subscribePush, registerSW } from '@/lib/notifications';
import { fileToDataUrl } from '@/lib/image';
import { PALETTE } from '@/lib/defaults';
import { PICKER_ICONS } from '@/lib/icons';
import { WEEKDAYS_SHORT } from '@/lib/dates';
import { Avatar, Button, Card, DaysPicker, Field, Icon, IconButton, PageHeader, Segmented, Sheet, Stepper, Toggle, cx, useUI } from '@/components/ui';
import { navigate } from '@/components/router';

type Tab = 'perfil' | 'vision' | 'evaluacion' | 'recordatorios' | 'apariencia' | 'datos';
const TYPES: { v: RecordType; l: string }[] = [
  { v: 'binary', l: 'Binario (cumplido / pendiente)' },
  { v: 'percent', l: 'Porcentaje (0–100%)' },
  { v: 'quantity', l: 'Cantidad (páginas, km, clientes…)' },
  { v: 'time', l: 'Tiempo (minutos)' },
  { v: 'evidence', l: 'Evidencia (nota o enlace)' },
];

export default function Settings({ query }: { query: URLSearchParams }) {
  const [tab, setTab] = useState<Tab>((query.get('tab') as Tab) || 'perfil');
  return (
    <div>
      <PageHeader title="Configuración" subtitle="Haz que ONE% se adapte a ti." />
      <Segmented
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'perfil', label: 'Perfil' },
          { value: 'vision', label: 'Mi visión' },
          { value: 'evaluacion', label: 'Evaluación' },
          { value: 'recordatorios', label: 'Recordatorios' },
          { value: 'apariencia', label: 'Apariencia' },
          { value: 'datos', label: 'Datos' },
        ]}
      />
      {tab === 'perfil' && <Profile />}
      {tab === 'vision' && <Vision />}
      {tab === 'evaluacion' && <Evaluation />}
      {tab === 'recordatorios' && <Reminders />}
      {tab === 'apariencia' && <Appearance />}
      {tab === 'datos' && <Data />}
    </div>
  );
}

function Profile() {
  const s = useStore();
  const st = s.settings;
  const set = (p: Partial<S>) => saveSettings(p);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-4">
          <Avatar name={st.name} photo={st.photo} size={72} />
          <div className="flex gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-3 text-[13px] font-semibold dark:bg-ink-800">
              <Icon name="Camera" size={15} /> Cambiar foto
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ photo: await fileToDataUrl(f, 320) }); }} />
            </label>
            {st.photo && <Button size="sm" variant="ghost" onClick={() => set({ photo: undefined })}>Quitar</Button>}
          </div>
        </div>
        <Field label="Nombre"><input className="input" defaultValue={st.name} onBlur={(e) => set({ name: e.target.value.trim() || 'David' })} /></Field>
        <Field label="Fecha de nacimiento (opcional)"><input type="date" className="input" defaultValue={st.birthDate} onBlur={(e) => set({ birthDate: e.target.value || undefined })} /></Field>
        <Field label="Zona horaria"><input className="input" value={st.timezone} readOnly /></Field>
      </Card>
      <Card className="space-y-4 p-5">
        <h3 className="font-bold">Horarios y metas semanales</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Inicio del día"><input type="time" className="input" value={st.dayStart} onChange={(e) => set({ dayStart: e.target.value })} /></Field>
          <Field label="Hora de descanso"><input type="time" className="input" value={st.sleepTime} onChange={(e) => set({ sleepTime: e.target.value })} /></Field>
        </div>
        <Field label="Meta semanal de puntuación promedio"><Stepper value={st.weeklyGoalScore} onChange={(v) => set({ weeklyGoalScore: Math.min(100, v) })} step={5} max={100} /></Field>
        <Field label="Días de descanso semanales" hint="No rompen rachas de crecimiento ni de hábitos.">
          <DaysPicker value={st.restDays} onChange={(v) => saveSettings({ restDays: v })} />
        </Field>
        <Field label="Áreas de crecimiento">
          <input className="input" defaultValue={st.areas.join(', ')} onBlur={(e) => set({ areas: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
        </Field>
      </Card>
    </div>
  );
}

function Vision() {
  const s = useStore();
  const v = s.settings.vision;
  const ui = useUI();
  const Q: [keyof typeof v, string][] = [
    ['fiveYears', '¿Quién quiero ser dentro de cinco años?'],
    ['life', '¿Cómo quiero que sea mi vida?'],
    ['freedom', '¿Qué significa para mí la libertad financiera?'],
    ['skills', '¿Qué habilidades quiero dominar?'],
    ['person', '¿Qué tipo de persona quiero llegar a ser?'],
  ];
  const upd = (p: Partial<typeof v>) => saveSettings({ vision: { ...v, ...p } });
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-4 p-5">
        <h3 className="flex items-center gap-2 font-bold"><Icon name="Mountain" size={18} className="text-[var(--accent)]" /> Mi visión de vida</h3>
        {Q.map(([k, q]) => (
          <Field key={k} label={q}>
            <textarea className="input min-h-[72px]" defaultValue={(v[k] as string) ?? ''} onBlur={(e) => upd({ [k]: e.target.value })} />
          </Field>
        ))}
        <p className="muted text-xs">Se guarda automáticamente al salir de cada campo.</p>
      </Card>
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">Vision board</h3>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-3 text-[13px] font-semibold text-white">
            <Icon name="Plus" size={15} /> Imagen
            <input type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
              const files = Array.from(e.target.files ?? []).slice(0, 8);
              const imgs = await Promise.all(files.map((f) => fileToDataUrl(f, 800)));
              upd({ board: [...v.board, ...imgs.map((src) => ({ id: uid(), src }))] });
              ui.toast({ text: 'Imagen agregada a tu vision board', icon: 'Image' });
            }} />
          </label>
        </div>
        {v.board.length ? (
          <div className="columns-2 gap-3 sm:columns-3">
            {v.board.map((b) => (
              <div key={b.id} className="group relative mb-3 overflow-hidden rounded-2xl">
                <img src={b.src} alt={b.caption ?? 'Inspiración'} className="w-full" />
                <input className="absolute inset-x-2 bottom-2 rounded-lg bg-black/45 px-2 py-1 text-xs font-semibold text-white placeholder:text-white/70 backdrop-blur" placeholder="Escribe una frase…" defaultValue={b.caption} onBlur={(e) => upd({ board: v.board.map((x) => (x.id === b.id ? { ...x, caption: e.target.value } : x)) })} />
                <button aria-label="Quitar imagen" onClick={() => upd({ board: v.board.filter((x) => x.id !== b.id) })} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/50 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100">
                  <Icon name="X" size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid h-64 place-items-center rounded-2xl border-2 border-dashed border-slate-200 text-center dark:border-ink-700">
            <div><Icon name="Image" size={28} className="mx-auto text-slate-400" /><p className="muted mt-2 text-sm">Agrega imágenes que te inspiren.</p></div>
          </div>
        )}
      </Card>
    </div>
  );
}

function Evaluation() {
  const s = useStore();
  const [edit, setEdit] = useState<ScoreItem | null>(null);
  const [dimEdit, setDimEdit] = useState<Dimension | null>(null);
  const active = s.items.filter((i) => !i.archived);
  const total = active.reduce((a, i) => a + i.points, 0);
  return (
    <div>
      <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="font-bold">Sistema de puntuación</p>
          <p className="muted text-sm">Suma configurada: <b className="tabular">{total}</b> puntos. La puntuación diaria se calcula sobre lo programado cada día. Los cambios no alteran días pasados.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="soft" icon="Plus" onClick={() => setDimEdit({ id: uid(), name: '', color: PALETTE[s.dimensions.length % PALETTE.length], icon: 'Star', order: s.dimensions.length })}>Dimensión</Button>
          <Button icon="Plus" onClick={async () => setEdit(await newItem({ dimensionId: s.dimensions[0]?.id }))}>Actividad</Button>
        </div>
      </Card>
      <div className="space-y-6">
        {s.dimensions.map((d) => {
          const items = s.items.filter((i) => i.dimensionId === d.id);
          return (
            <section key={d.id}>
              <div className="mb-2 flex items-center justify-between">
                <button onClick={() => setDimEdit(d)} className="flex items-center gap-2 font-bold">
                  <span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: `${d.color}22`, color: d.color }}><Icon name={d.icon} size={15} /></span>
                  {d.name}
                  <Icon name="Pencil" size={13} className="text-slate-400" />
                </button>
                <span className="tabular muted text-sm font-semibold">{items.filter((i) => !i.archived).reduce((a, i) => a + i.points, 0)} pts</span>
              </div>
              <div className="card divide-y divide-slate-100 dark:divide-white/5">
                {items.map((i) => (
                  <button key={i.id} onClick={() => setEdit(i)} className={cx('flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-ink-800/40', i.archived && 'opacity-50')}>
                    <Icon name={i.icon ?? d.icon} size={17} className="shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{i.name}{i.archived ? ' (archivada)' : ''}</span>
                      <span className="muted block text-xs">{TYPES.find((t) => t.v === i.type)?.l.split(' (')[0]}{i.target ? ` · ${i.target} ${i.unit ?? ''}` : ''} · {i.days.length === 7 ? 'Diario' : i.days.map((x) => WEEKDAYS_SHORT[x]).join(' ')}{i.auto ? ' · automático' : ''}</span>
                    </span>
                    <span className="tabular rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold dark:bg-ink-800">{i.points}</span>
                  </button>
                ))}
                {!items.length && <p className="muted px-4 py-3 text-sm">Sin actividades.</p>}
              </div>
            </section>
          );
        })}
      </div>
      <ItemEditor item={edit} onClose={() => setEdit(null)} />
      <DimensionEditor dim={dimEdit} onClose={() => setDimEdit(null)} />
    </div>
  );
}

function ItemEditor({ item, onClose }: { item: ScoreItem | null; onClose: () => void }) {
  const s = useStore();
  const ui = useUI();
  const [it, setIt] = useState<ScoreItem | null>(item);
  const [last, setLast] = useState<ScoreItem | null>(null);
  if (item !== last) { setLast(item); setIt(item); }
  if (!it) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const set = (p: Partial<ScoreItem>) => setIt({ ...it, ...p });
  const exists = s.items.some((x) => x.id === it.id);
  return (
    <Sheet open={!!item} onClose={onClose} title={exists ? 'Editar actividad' : 'Nueva actividad'} wide
      footer={
        <div className="flex gap-2">
          {exists && (
            <>
              <IconButton icon="Archive" label={it.archived ? 'Restaurar' : 'Archivar'} onClick={async () => { await saveItem({ ...it, archived: !it.archived }); onClose(); }} />
              <IconButton icon="Trash2" label="Eliminar" className="text-red-500" onClick={async () => { if (await ui.confirm({ title: '¿Eliminar esta actividad?', text: 'Los días pasados conservan su registro. Si prefieres conservarla, archívala.', confirmLabel: 'Eliminar', danger: true })) { await deleteItem(it.id); onClose(); } }} />
            </>
          )}
          <Button full disabled={!it.name.trim() || !it.days.length} onClick={async () => { await saveItem({ ...it, name: it.name.trim() }); ui.toast({ text: 'Actividad guardada', icon: 'Check' }); onClose(); }}>Guardar</Button>
        </div>
      }>
      <div className="space-y-4">
        <Field label="Nombre"><input className="input" value={it.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Dimensión">
            <select className="input" value={it.dimensionId} onChange={(e) => set({ dimensionId: e.target.value })}>
              {s.dimensions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Puntos"><Stepper value={it.points} onChange={(v) => set({ points: v })} max={100} /></Field>
        </div>
        <Field label="Tipo de registro">
          <select className="input" value={it.type} onChange={(e) => set({ type: e.target.value as RecordType })}>
            {TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
        </Field>
        {(it.type === 'quantity' || it.type === 'time') && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cantidad objetivo"><Stepper value={it.target ?? 0} onChange={(v) => set({ target: v })} /></Field>
            <Field label="Unidad"><input className="input" value={it.type === 'time' ? 'min' : it.unit ?? ''} disabled={it.type === 'time'} onChange={(e) => set({ unit: e.target.value })} placeholder="páginas, km…" /></Field>
          </div>
        )}
        <Field label="Días programados"><DaysPicker value={it.days} onChange={(days) => set({ days })} /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Horario"><input type="time" className="input" value={it.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} /></Field>
          <Field label="Meta vinculada">
            <select className="input" value={it.goalId ?? ''} onChange={(e) => set({ goalId: e.target.value || undefined })}>
              <option value="">Ninguna</option>
              {s.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label="Proyecto vinculado">
            <select className="input" value={it.projectId ?? ''} onChange={(e) => set({ projectId: e.target.value || undefined })}>
              <option value="">Ninguno</option>
              {s.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Ícono">
          <div className="grid grid-cols-9 gap-1.5">
            {PICKER_ICONS.map((ic) => (
              <button key={ic} onClick={() => set({ icon: ic })} aria-label={ic} className={cx('grid aspect-square place-items-center rounded-xl', it.icon === ic ? 'bg-[var(--accent)] text-white' : 'bg-slate-100 text-slate-500 dark:bg-ink-800')}><Icon name={ic} size={16} /></button>
            ))}
          </div>
        </Field>
        {it.auto && <p className="muted rounded-2xl bg-slate-50 p-3 text-xs dark:bg-ink-800/60"><Icon name="Sparkles" size={13} className="mr-1 inline" />Esta actividad se completa automáticamente con tus registros (también puedes marcarla a mano).</p>}
      </div>
    </Sheet>
  );
}

function DimensionEditor({ dim, onClose }: { dim: Dimension | null; onClose: () => void }) {
  const s = useStore();
  const ui = useUI();
  const [d, setD] = useState<Dimension | null>(dim);
  const [last, setLast] = useState<Dimension | null>(null);
  if (dim !== last) { setLast(dim); setD(dim); }
  if (!d) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const exists = s.dimensions.some((x) => x.id === d.id);
  const used = s.items.some((i) => i.dimensionId === d.id);
  return (
    <Sheet open={!!dim} onClose={onClose} title={exists ? 'Editar dimensión' : 'Nueva dimensión'}
      footer={
        <div className="flex gap-2">
          {exists && !used && <IconButton icon="Trash2" label="Eliminar" className="text-red-500" onClick={async () => { if (await ui.confirm({ title: '¿Eliminar dimensión?', confirmLabel: 'Eliminar', danger: true })) { await db.dimensions.delete(d.id); onClose(); } }} />}
          <Button full disabled={!d.name.trim()} onClick={async () => { await db.dimensions.put({ ...d, name: d.name.trim() }); await resyncToday(); onClose(); }}>Guardar</Button>
        </div>
      }>
      <div className="space-y-4">
        <Field label="Nombre"><input className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <Field label="Color">
          <div className="flex gap-2">{PALETTE.map((c) => <button key={c} aria-label={c} onClick={() => setD({ ...d, color: c })} className={cx('h-9 w-9 rounded-full', d.color === c && 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-ink-900')} style={{ background: c, ['--tw-ring-color' as any]: c }} />)}</div>
        </Field>
        <Field label="Ícono">
          <div className="grid grid-cols-9 gap-1.5">{PICKER_ICONS.map((ic) => <button key={ic} aria-label={ic} onClick={() => setD({ ...d, icon: ic })} className={cx('grid aspect-square place-items-center rounded-xl', d.icon === ic ? 'text-white' : 'bg-slate-100 text-slate-500 dark:bg-ink-800')} style={d.icon === ic ? { background: d.color } : undefined}><Icon name={ic} size={16} /></button>)}</div>
        </Field>
        {used && exists && <p className="muted text-xs">Para eliminar esta dimensión, primero mueve o elimina sus actividades.</p>}
      </div>
    </Sheet>
  );
}

function Reminders() {
  const s = useStore();
  const ui = useUI();
  const [perm, setPerm] = useState(notifPermission());
  const st = s.settings;
  const upd = (r: ReminderConfig) => saveSettings({ reminders: st.reminders.map((x) => (x.id === r.id ? r : x)) });
  const pushConfigured = !!import.meta.env.VITE_VAPID_PUBLIC_KEY;

  async function enable(v: boolean) {
    if (!v) return saveSettings({ notificationsEnabled: false });
    await registerSW();
    const p = await requestPermission();
    setPerm(p);
    if (p === 'granted') {
      await saveSettings({ notificationsEnabled: true });
      const sub = await subscribePush().catch(() => null);
      if (sub) await savePushSubscription(sub, st.timezone, st.reminders);
      ui.toast({ text: 'Notificaciones activadas', icon: 'Bell' });
    } else ui.toast({ text: p === 'unsupported' ? 'Este navegador no admite notificaciones aquí' : 'Permiso denegado en el navegador', tone: 'error' });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-bold">Notificaciones</p>
            <p className="muted text-sm">Solo se pide permiso cuando las activas. Estado: <b>{perm === 'granted' ? 'permitidas' : perm === 'denied' ? 'bloqueadas' : perm === 'unsupported' ? 'no disponibles' : 'sin decidir'}</b></p>
          </div>
          <Toggle checked={st.notificationsEnabled && perm === 'granted'} onChange={enable} label="Activar notificaciones" />
        </div>
        <Button variant="soft" icon="Bell" className="mt-4" disabled={perm !== 'granted'} onClick={async () => { const ok = await showNotification(`Buenos días, ${st.name}`, 'Tu versión del futuro se construye con lo que haces hoy.', './#/', 'test', false); ui.toast({ text: ok ? 'Notificación de prueba enviada' : 'No se pudo mostrar', tone: ok ? 'ok' : 'error' }); }}>
          Probar notificación
        </Button>
        <div className="mt-5 space-y-4">
          {st.reminders.map((r) => (
            <div key={r.id} className="rounded-2xl bg-slate-50 p-4 dark:bg-ink-800/60">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-semibold">{r.label}</p>
                <Toggle checked={r.enabled} onChange={(v) => upd({ ...r, enabled: v })} label={r.label} />
              </div>
              <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                <input type="time" className="input py-2" value={r.time} onChange={(e) => upd({ ...r, time: e.target.value })} aria-label={`Hora de ${r.label}`} />
                <DaysPicker value={r.days} onChange={(days) => upd({ ...r, days })} />
              </div>
            </div>
          ))}
        </div>
        <p className="muted mt-4 text-xs">Los recordatorios de hábitos se configuran en cada hábito. No se envían recordatorios de tareas ya completadas. Puedes posponer 15 minutos desde la notificación.</p>
      </Card>
      <Card className="p-5">
        <p className="flex items-center gap-2 font-bold"><Icon name="Info" size={16} className="text-prod" /> Cómo llegan los recordatorios</p>
        <ul className="muted mt-3 list-disc space-y-2 pl-5 text-sm">
          <li><b>App abierta o instalada en segundo plano:</b> funcionan ya, sin servidor (zona horaria America/Lima).</li>
          <li><b>App cerrada:</b> requieren Web Push desde el servidor (Supabase Edge Function + cron). {pushConfigured ? 'Las claves VAPID están configuradas.' : 'Falta configurar las claves VAPID y la función programada (ver README).'}</li>
          <li>En iPhone, instala la app en la pantalla de inicio (Compartir → Agregar a inicio) para recibir notificaciones.</li>
        </ul>
      </Card>
    </div>
  );
}

function Appearance() {
  const s = useStore();
  const st = s.settings;
  return (
    <Card className="max-w-xl space-y-5 p-5">
      <Field label="Tema">
        <Segmented value={st.theme} onChange={(v) => saveSettings({ theme: v })} options={[{ value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }, { value: 'system', label: 'Sistema' }]} />
      </Field>
      <Field label="Color principal">
        <div className="flex gap-2">
          {['#4F80FF', '#34D399', '#A78BFA', '#FB923C', '#F472B6', '#22D3EE'].map((c) => (
            <button key={c} aria-label={`Color ${c}`} onClick={() => saveSettings({ accent: c })} className={cx('h-10 w-10 rounded-full', st.accent === c && 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-ink-900')} style={{ background: c, ['--tw-ring-color' as any]: c }} />
          ))}
        </div>
      </Field>
    </Card>
  );
}

function Data() {
  const s = useStore();
  const ui = useUI();
  const fileRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [session, setSession] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  if (!checked) {
    setChecked(true);
    getSession().then((x) => setSession(x?.user.email ?? null));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <p className="font-bold">Exportar mis datos</p>
        <p className="muted text-sm">Tus datos viven en este dispositivo (IndexedDB). Descarga respaldos cuando quieras.</p>
        {window.self !== window.top && (
          <div className="rounded-2xl bg-energy/10 p-3 text-xs text-energy">
            Estás en una vista previa incrustada: el navegador bloquea descargas aquí. Usa “Copiar respaldo” o la versión desplegada.
            <Button size="sm" variant="soft" icon="Download" className="mt-2" onClick={async () => { try { await navigator.clipboard.writeText(JSON.stringify(await exportAll())); ui.toast({ text: 'Respaldo copiado al portapapeles', icon: 'Check' }); } catch { ui.toast({ text: 'No se pudo copiar', tone: 'error' }); } }}>Copiar respaldo (JSON)</Button>
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="soft" icon="Download" onClick={downloadJSON}>Respaldo completo (JSON)</Button>
          <Button variant="soft" icon="Download" onClick={() => downloadCSV('dias')}>Días (CSV)</Button>
          <Button variant="soft" icon="Download" onClick={() => downloadCSV('habitos')}>Hábitos (CSV)</Button>
          <Button variant="soft" icon="Download" onClick={() => downloadCSV('aprendizajes')}>Aprendizajes (CSV)</Button>
        </div>
        <div className="pt-3">
          <p className="font-bold">Importar respaldo</p>
          <p className="muted mb-2 text-sm">Reemplaza los datos actuales por los del archivo.</p>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const obj = JSON.parse(await f.text());
              const err = validateBackup(obj);
              if (err) return ui.toast({ text: err, tone: 'error' });
              if (await ui.confirm({ title: '¿Importar este respaldo?', text: `Se reemplazarán tus datos actuales por el respaldo del ${String(obj.exportedAt).slice(0, 10)}.`, confirmLabel: 'Importar', danger: true })) {
                await importAll(obj);
                ui.toast({ text: 'Respaldo importado', icon: 'Upload' });
              }
            } catch {
              ui.toast({ text: 'No se pudo leer el archivo', tone: 'error' });
            }
          }} />
          <Button icon="Upload" onClick={() => fileRef.current?.click()}>Elegir archivo</Button>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-bold"><Icon name="Cloud" size={17} className="text-prod" /> Sincronización entre dispositivos</p>
        {!syncConfigured() ? (
          <p className="muted text-sm">{s.mode === 'demo' ? 'No disponible en modo demostración.' : 'Funciona al configurar Supabase (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY). Mientras tanto, todo se guarda localmente y puedes usar respaldos JSON.'}</p>
        ) : session ? (
          <>
            <p className="text-sm">Sesión iniciada como <b>{session}</b>.</p>
            <div className="flex gap-2">
              <Button icon="RefreshCw" onClick={async () => { try { const r = await syncNow(); ui.toast({ text: `Sincronización: ${r.replace('_', ' ')}`, icon: 'Cloud' }); } catch (e: any) { ui.toast({ text: e.message ?? 'Error al sincronizar', tone: 'error' }); } }}>Sincronizar ahora</Button>
              <Button variant="ghost" icon="LogOut" onClick={async () => { await signOut(); setSession(null); }}>Cerrar sesión</Button>
            </div>
          </>
        ) : (
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); try { await signInWithEmail(email); ui.toast({ text: 'Revisa tu correo para entrar', icon: 'Bell' }); } catch (er: any) { ui.toast({ text: er.message, tone: 'error' }); } }}>
            <input type="email" required className="input" placeholder="tu@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit">Entrar</Button>
          </form>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <p className="flex items-center gap-2 font-bold"><Icon name="FlaskConical" size={17} className="text-learn" /> Modo demostración</p>
        <p className="muted text-sm">Explora la app con 30 días de datos ficticios. Se guardan en una base separada: tus registros personales no se tocan.</p>
        {s.mode === 'demo' ? (
          <div className="flex gap-2">
            <Button onClick={() => { setMode('personal'); location.hash = '/'; location.reload(); }}>Volver a mis datos</Button>
            <Button variant="soft" onClick={async () => { await wipeAll(); location.reload(); }}>Regenerar demo</Button>
          </div>
        ) : (
          <Button variant="soft" icon="Eye" onClick={() => { setMode('demo'); location.hash = '/'; location.reload(); }}>Ver demostración</Button>
        )}
      </Card>

      <Card className="space-y-3 p-5">
        <p className="font-bold text-red-500">Zona de cuidado</p>
        <p className="muted text-sm">Borra todos los datos {s.mode === 'demo' ? 'de demostración' : 'personales'} de este dispositivo. Descarga un respaldo antes.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" onClick={() => navigate('/bienvenida')}>Repetir bienvenida</Button>
          <Button variant="danger" icon="Trash2" onClick={async () => { if (await ui.confirm({ title: '¿Borrar todos los datos?', text: 'Esta acción no se puede deshacer.', confirmLabel: 'Borrar todo', danger: true })) { await wipeAll(); location.hash = '/'; location.reload(); } }}>Borrar todo</Button>
        </div>
      </Card>
    </div>
  );
}
