import { db, uid } from './db';
import { DIMENSIONS, defaultHabits, defaultItems, defaultSettings } from '@/lib/defaults';
import { buildSnapshot, completionOf } from '@/lib/scoring';
import { addDays, today } from '@/lib/dates';
import { XP_RULES } from '@/lib/gamification';
import type { DayRecord, FocusSession, Goal, GrowthLog, HabitLog, Project, Task, XpEvent, JournalEntry } from '@/lib/types';

/** Generador pseudoaleatorio determinista para datos de demostración reproducibles. */
function rng(seed = 42) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Llena la base de datos DEMO (separada de la personal) con 30 días ficticios realistas. */
export async function seedDemo() {
  const r = rng(7);
  const t = today();
  const start = addDays(t, -29);
  const iso = (d: string, h = 9) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`;
  const settings = { ...defaultSettings(), name: 'David', onboarded: true, vision: {
    fiveYears: 'Un emprendedor con un negocio digital rentable, sano y presente para mi familia.',
    life: 'Con libertad de horario, aprendiendo cada día y rodeado de personas que inspiran.',
    freedom: 'Que mis ingresos pasivos cubran mis gastos esenciales.',
    skills: 'Inteligencia artificial, ventas consultivas, inglés y finanzas personales.',
    person: 'Disciplinado, generoso y en paz conmigo mismo.',
    board: [],
  } };
  const items = defaultItems();
  const habits = defaultHabits(addDays(t, -45)).map((h) => (h.id === 'h-leer' ? { ...h, points: 0 } : h));

  const goals: Goal[] = [
    { id: 'g-clientes', name: 'Conseguir 10 clientes', category: 'Emprendimiento', level: 'anual', startDate: addDays(t, -60), targetDate: addDays(t, 90), initial: 0, current: 4, target: 10, unit: 'clientes', motivation: 'Quiero que mi negocio me dé libertad.', nextAction: 'Llamar a 2 prospectos', milestones: [{ id: 'm1', title: 'Primer cliente', done: true, doneAt: iso(addDays(t, -40)) }, { id: 'm2', title: '5 clientes', done: false }, { id: 'm3', title: '10 clientes', done: false }], createdAt: iso(addDays(t, -60)), cover: 'linear-gradient(135deg,#34D399 0%,#4F80FF 100%)' },
    { id: 'g-ingles', name: 'Inglés nivel B2', category: 'Educación', level: 'anual', startDate: addDays(t, -90), targetDate: addDays(t, 200), initial: 0, current: 42, target: 100, unit: '%', nextAction: 'Lección 12 del curso', milestones: [{ id: 'm4', title: 'Terminar nivel B1', done: true, doneAt: iso(addDays(t, -20)) }], createdAt: iso(addDays(t, -90)), cover: 'linear-gradient(135deg,#A78BFA 0%,#F472B6 100%)' },
    { id: 'g-ahorro', name: 'Fondo de emergencia', category: 'Finanzas', level: 'anual', startDate: addDays(t, -120), targetDate: addDays(t, 120), initial: 0, current: 3200, target: 6000, unit: 'S/', nextAction: 'Transferir S/ 300 el viernes', milestones: [], createdAt: iso(addDays(t, -120)), cover: 'linear-gradient(135deg,#FB923C 0%,#F472B6 100%)' },
    { id: 'g-box', name: 'Competir en box amateur', category: 'Salud y actividad física', level: 'largo', startDate: addDays(t, -30), targetDate: addDays(t, 365), initial: 0, current: 18, target: 100, unit: '%', milestones: [], createdAt: iso(addDays(t, -30)) },
    { id: 'g-libros', name: 'Leer 2 libros este mes', category: 'Educación', level: 'mensual', parentId: 'g-ingles', startDate: addDays(t, -12), targetDate: addDays(t, 18), initial: 0, current: 1, target: 2, unit: 'libros', milestones: [], createdAt: iso(addDays(t, -12)) },
  ];
  habits.find((h) => h.id === 'h-emprender')!.goalId = 'g-clientes';
  habits.find((h) => h.id === 'h-estudiar')!.goalId = 'g-ingles';
  habits.find((h) => h.id === 'h-box')!.goalId = 'g-box';

  const projects: Project[] = [
    { id: 'p-web', name: 'Lanzar web de servicios', goalId: 'g-clientes', color: '#4F80FF', status: 'en_progreso', featured: true, createdAt: iso(addDays(t, -25)), updatedAt: iso(addDays(t, -1)) },
    { id: 'p-ia', name: 'Curso de IA aplicada', goalId: 'g-ingles', color: '#A78BFA', status: 'en_progreso', createdAt: iso(addDays(t, -20)), updatedAt: iso(addDays(t, -5)) },
    { id: 'p-contenido', name: 'Calendario de contenido', goalId: 'g-clientes', color: '#FB923C', status: 'pendiente', createdAt: iso(addDays(t, -10)), updatedAt: iso(addDays(t, -6)) },
  ];
  const taskTitles: [string, string, Task['status'], number?][] = [
    ['p-web', 'Definir propuesta de valor', 'completado'], ['p-web', 'Diseñar página de inicio', 'completado'], ['p-web', 'Escribir textos de servicios', 'en_progreso', 2],
    ['p-web', 'Configurar formulario de contacto', 'pendiente', 4], ['p-web', 'Publicar en Vercel', 'pendiente', 7], ['p-ia', 'Módulo 1: fundamentos', 'completado'],
    ['p-ia', 'Módulo 2: prompts avanzados', 'en_progreso', 3], ['p-ia', 'Proyecto final', 'pendiente', 14], ['p-contenido', 'Lista de 20 ideas', 'pendiente', 1], ['p-contenido', 'Grabar 3 reels', 'en_pausa', 5],
  ];
  const tasks: Task[] = taskTitles.map(([pid, title, status, due], i) => ({ id: `t${i}`, projectId: pid, title, status, dueDate: due !== undefined ? addDays(t, due) : undefined, order: i, createdAt: iso(addDays(t, -20)), updatedAt: iso(addDays(t, status === 'completado' ? -8 : -2)), completedAt: status === 'completado' ? iso(addDays(t, -8)) : undefined }));

  const days: DayRecord[] = [];
  const logs: HabitLog[] = [];
  const growth: GrowthLog[] = [];
  const focus: FocusSession[] = [];
  const xp: XpEvent[] = [];
  const journal: JournalEntry[] = [];
  const learnings = [
    ['Lectura', 'Leí 15 páginas de “Hábitos que transforman”', 'Los hábitos se anclan mejor a una acción existente.', 'Leer justo después de cenar.'],
    ['Podcast', 'Podcast sobre ventas consultivas', 'Preguntar antes de proponer duplica la confianza.', 'Usar 3 preguntas abiertas en la próxima llamada.'],
    ['Tecnología / IA', 'Practiqué automatizaciones con IA', 'Un buen prompt define rol, contexto y formato.', 'Crear plantilla de prompts para clientes.'],
    ['Idiomas', 'Inglés: 20 min de conversación', 'Pensar en inglés reduce las pausas.', 'Describir mi día en inglés antes de dormir.'],
    ['Finanzas', 'Revisé mi presupuesto mensual', 'Los gastos hormiga suman 12% de mis ingresos.', 'Poner límite semanal a delivery.'],
    ['Emprendimiento', 'Analicé 3 competidores', 'Nadie ofrece soporte posventa claro.', 'Incluir garantía de 30 días.'],
    ['Habilidad', 'Practiqué hablar en público', 'Las pausas transmiten seguridad.', 'Grabar un video de 1 minuto.'],
  ];

  for (let i = 0; i < 30; i++) {
    const d = addDays(start, i);
    const isToday = d === t;
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
    const trend = 0.55 + i * 0.008 + (wd === 0 ? -0.15 : wd === 2 ? 0.08 : 0);
    const skip = !isToday && r() < 0.07; // algunos días sin registro
    if (skip) continue;
    const snapshot = buildSnapshot(items, habits, d);
    const progress: Record<string, number> = {};
    const energy = Math.max(2, Math.min(10, Math.round(5 + r() * 4 + (wd === 2 ? 1 : 0) - (wd === 0 ? 1 : 0))));
    const mainTasks = ['Enviar propuesta a cliente', 'Terminar textos de la web', 'Grabar video de presentación', 'Llamar a 3 prospectos', 'Avanzar módulo 2 del curso', 'Preparar reunión del lunes'];
    const plan = {
      mood: (Math.min(5, Math.max(2, Math.round(2.5 + r() * 2.6))) as 1 | 2 | 3 | 4 | 5),
      energy,
      goalId: ['g-clientes', 'g-ingles', 'g-ahorro'][i % 3],
      mainTask: mainTasks[i % mainTasks.length],
      mainTaskProjectId: i % 2 ? 'p-web' : 'p-ia',
      onePercent: { kind: ['leer', 'aprender', 'practicar', 'podcast'][i % 4], description: ['Leer 10 páginas', 'Estudiar inglés 15 minutos', 'Practicar IA 20 minutos', 'Escuchar un podcast'][i % 4], qty: [10, 15, 20, 1][i % 4], unit: ['páginas', 'min', 'min', 'episodio'][i % 4], time: '21:00', duration: 20, done: isToday ? false : r() < trend + 0.15 },
      obstacles: r() < 0.5 ? ['redes' as const] : ['cansancio' as const],
      ifThen: { when: 'me distraigo con el celular', then: 'lo dejaré en otra habitación' },
      completedAt: isToday || r() < 0.85 ? iso(d, 12) : undefined,
    };
    if (plan.completedAt) xp.push({ key: `plan:${d}`, xp: XP_RULES.plan, reason: 'Planificación del día', date: d });

    for (const it of snapshot) {
      if (it.auto || it.source === 'habit') continue;
      const p = isToday ? (r() < 0.35 ? 1 : 0) : r() < trend ? 1 : r() < 0.3 ? 0.5 : 0;
      if (it.type === 'percent') progress[it.itemId] = [0.5, 0.75, 1][Math.floor(r() * 3)] * (p ? 1 : 0.5);
      else if (it.type === 'time' || it.type === 'quantity') progress[it.itemId] = Math.round((it.target ?? 10) * (p ? 1 : r() * 0.7));
      else progress[it.itemId] = p >= 1 ? 1 : 0;
      if (completionOf(it, progress[it.itemId]) >= 1) {
        xp.push({ key: `act:${d}:${it.itemId}`, xp: XP_RULES.activity, reason: `Actividad: ${it.name}`, date: d });
        if (it.mainTask) xp.push({ key: `main:${d}`, xp: XP_RULES.mainTask, reason: 'Tarea principal completada', date: d });
      }
    }
    const evidence: Record<string, string> = progress['it-result'] ? { 'it-result': 'Reunión agendada con nuevo prospecto' } : {};

    // hábitos
    for (const h of habits) {
      if (!h.days.includes(wd)) continue;
      if (isToday && r() < 0.6) continue;
      if (r() < trend + 0.1) {
        logs.push({ id: `${h.id}|${d}`, habitId: h.id, date: d, value: h.target > 1 ? h.target + (r() < 0.3 ? Math.round(h.target * 0.4) : 0) : 1 });
        xp.push({ key: `hab:${h.id}:${d}`, xp: XP_RULES.habit, reason: `Hábito: ${h.name}`, date: d });
      }
    }

    // aprendizajes
    if (plan.onePercent.done || r() < 0.4) {
      const [cat, act, learned, apply] = learnings[Math.floor(r() * learnings.length)];
      const id = uid();
      growth.push({ id, date: d, category: cat, activity: act, minutes: 10 + Math.round(r() * 35), learned, apply, applied: r() < 0.35, pages: cat === 'Lectura' ? 15 : undefined, kind: cat === 'Lectura' ? 'libro' : cat === 'Podcast' ? 'podcast' : cat === 'Habilidad' ? 'habilidad' : 'otro', bookFinished: cat === 'Lectura' && i === 18, createdAt: iso(d, 22) });
      xp.push({ key: `learn:${id}`, xp: XP_RULES.learning, reason: 'Aprendizaje registrado', date: d });
    }
    if (plan.onePercent.done) xp.push({ key: `one:${d}`, xp: XP_RULES.onePercent, reason: 'Mi 1% completado', date: d });

    // concentración
    if (!isToday && r() < trend) {
      const f: FocusSession = { id: uid(), date: d, minutes: [25, 25, 45, 60][Math.floor(r() * 4)], label: plan.mainTask, projectId: plan.mainTaskProjectId, createdAt: iso(d, 15) };
      focus.push(f);
      xp.push({ key: `focus:${f.id}`, xp: XP_RULES.focus, reason: 'Bloque de concentración', date: d });
    }

    const review = isToday
      ? undefined
      : r() < 0.82
        ? {
            answers: { closer: plan.mainTask, better: plan.onePercent.description, learned: growth.filter((g) => g.date === d)[0]?.learned ?? '', proud: 'Mantuve el foco a pesar del cansancio.', different: r() < 0.7 ? 'Empezar la tarea principal antes de revisar mensajes.' : '', firstAction: mainTasks[(i + 1) % mainTasks.length] },
            emotions: { energy, motivation: Math.min(10, energy + Math.round(r() * 2)), stress: Math.round(3 + r() * 5), focus: Math.min(10, Math.max(2, Math.round(energy + (r() - 0.5) * 3 + (wd === 2 ? 1.5 : 0)))), satisfaction: Math.round(5 + r() * 5), sleepHours: Math.round((6 + r() * 2.5) * 2) / 2, distractionMin: Math.round((30 + r() * 120) / 15) * 15 },
            closedAt: iso(d, 22),
          }
        : undefined;
    if (review) xp.push({ key: `review:${d}`, xp: XP_RULES.review, reason: 'Evaluación nocturna', date: d });

    days.push({ date: d, snapshot, progress, evidence, plan, review, touched: true, updatedAt: iso(d, 22) });
    if (i % 6 === 3) journal.push({ id: uid(), date: d, title: 'Nota de la semana', text: 'Me doy cuenta de que cuando planifico la noche anterior, empiezo el día con mucha más claridad. Quiero mantenerlo.', mood: 4, createdAt: iso(d, 23) });
  }
  xp.push({ key: 'ms:g-clientes:m1', xp: XP_RULES.milestone, reason: 'Hito: Primer cliente', date: addDays(t, -40) });
  xp.push({ key: 'ms:g-ingles:m4', xp: XP_RULES.milestone, reason: 'Hito: Terminar nivel B1', date: addDays(t, -20) });

  await db.transaction('rw', [db.settings, db.dimensions, db.items, db.habits, db.habitLogs, db.goals, db.projects, db.tasks, db.days, db.growth, db.focus, db.xp, db.journal], async () => {
    await db.settings.put(settings);
    await db.dimensions.bulkPut(DIMENSIONS);
    await db.items.bulkPut(items);
    await db.habits.bulkPut(habits);
    await db.habitLogs.bulkPut(logs);
    await db.goals.bulkPut(goals);
    await db.projects.bulkPut(projects);
    await db.tasks.bulkPut(tasks);
    await db.days.bulkPut(days);
    await db.growth.bulkPut(growth);
    await db.focus.bulkPut(focus);
    await db.xp.bulkPut(xp);
    await db.journal.bulkPut(journal);
  });
}
