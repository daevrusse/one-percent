import type { Dimension, Habit, ScoreItem, Settings, ISODate } from './types';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

export const DIMENSIONS: Dimension[] = [
  { id: 'metas', name: 'Metas y proyectos', color: '#4F80FF', icon: 'Target', order: 0 },
  { id: 'crecimiento', name: 'Crecimiento personal', color: '#A78BFA', icon: 'Sprout', order: 1 },
  { id: 'habitos', name: 'Hábitos y disciplina', color: '#34D399', icon: 'Repeat', order: 2 },
  { id: 'bienestar', name: 'Bienestar personal', color: '#F472B6', icon: 'Heart', order: 3 },
  { id: 'reflexion', name: 'Reflexión y planificación', color: '#FB923C', icon: 'Compass', order: 4 },
];

type Seed = Omit<ScoreItem, 'order' | 'days'> & { days?: number[] };
const seeds: Seed[] = [
  { id: 'it-main', dimensionId: 'metas', name: 'Completar mi tarea principal', icon: 'Star', points: 15, type: 'binary', mainTask: true },
  { id: 'it-second', dimensionId: 'metas', name: 'Completar una segunda actividad importante', icon: 'ListChecks', points: 10, type: 'binary' },
  { id: 'it-focus', dimensionId: 'metas', name: 'Cumplir un bloque de concentración', icon: 'Timer', points: 5, type: 'time', target: 25, unit: 'min', auto: 'focus' },
  { id: 'it-result', dimensionId: 'metas', name: 'Alcanzar un resultado verificable', icon: 'BadgeCheck', points: 10, type: 'evidence' },
  { id: 'it-read', dimensionId: 'crecimiento', name: 'Leer, estudiar o escuchar contenido', icon: 'BookOpen', points: 5, type: 'time', target: 20, unit: 'min' },
  { id: 'it-learn', dimensionId: 'crecimiento', name: 'Registrar un aprendizaje', icon: 'Lightbulb', points: 5, type: 'binary', auto: 'learning' },
  { id: 'it-apply', dimensionId: 'crecimiento', name: 'Aplicar un conocimiento', icon: 'Wrench', points: 5, type: 'binary', auto: 'applied' },
  { id: 'it-skill', dimensionId: 'crecimiento', name: 'Practicar una habilidad', icon: 'Dumbbell', points: 5, type: 'binary' },
  { id: 'it-start', dimensionId: 'habitos', name: 'Cumplir mi horario de inicio del día', icon: 'Sunrise', points: 5, type: 'binary' },
  { id: 'it-respect', dimensionId: 'habitos', name: 'Respetar mi planificación', icon: 'CalendarCheck', points: 5, type: 'percent' },
  { id: 'it-digital', dimensionId: 'habitos', name: 'Cumplir mi límite de distracciones', icon: 'SmartphoneNfc', points: 5, type: 'binary' },
  { id: 'it-habit', dimensionId: 'habitos', name: 'Completar un hábito personalizado', icon: 'Repeat', points: 5, type: 'binary', auto: 'habit' },
  { id: 'it-sleep', dimensionId: 'bienestar', name: 'Respetar mi horario de descanso', icon: 'Moon', points: 3, type: 'binary' },
  { id: 'it-move', dimensionId: 'bienestar', name: 'Actividad física o descanso planificado', icon: 'Activity', points: 3, type: 'binary' },
  { id: 'it-family', dimensionId: 'bienestar', name: 'Tiempo de calidad con seres queridos', icon: 'Users', points: 2, type: 'binary' },
  { id: 'it-soul', dimensionId: 'bienestar', name: 'Cuidado emocional o espiritual', icon: 'Sparkles', points: 2, type: 'binary' },
  { id: 'it-plan', dimensionId: 'reflexion', name: 'Planificar mi día', icon: 'Sun', points: 3, type: 'binary', auto: 'plan' },
  { id: 'it-log', dimensionId: 'reflexion', name: 'Registrar mis avances', icon: 'PenLine', points: 2, type: 'binary', auto: 'growthLog' },
  { id: 'it-improve', dimensionId: 'reflexion', name: 'Identificar una oportunidad de mejora', icon: 'TrendingUp', points: 2, type: 'binary', auto: 'improve' },
  { id: 'it-tomorrow', dimensionId: 'reflexion', name: 'Definir mi prioridad para mañana', icon: 'Flag', points: 3, type: 'binary', auto: 'tomorrow' },
];

export function defaultItems(): ScoreItem[] {
  return seeds.map((s, i) => ({ ...s, days: s.days ?? ALL, order: i }));
}

export function defaultHabits(createdAt: ISODate): Habit[] {
  const base: Omit<Habit, 'order' | 'createdAt' | 'reminder' | 'points'>[] = [
    { id: 'h-leer', name: 'Leer', icon: 'BookOpen', color: '#A78BFA', days: ALL, target: 10, unit: 'páginas', time: '21:00' },
    { id: 'h-box', name: 'Entrenar box', icon: 'Dumbbell', color: '#FB923C', days: [1, 3, 5], target: 1, time: '19:00' },
    { id: 'h-estudiar', name: 'Estudiar', icon: 'GraduationCap', color: '#4F80FF', days: WEEKDAYS, target: 30, unit: 'min', time: '20:00' },
    { id: 'h-emprender', name: 'Trabajar en mi emprendimiento', icon: 'Rocket', color: '#34D399', days: [1, 2, 3, 4, 5, 6], target: 1 },
    { id: 'h-gastos', name: 'Registrar mis gastos', icon: 'Wallet', color: '#34D399', days: ALL, target: 1, time: '22:00' },
    { id: 'h-podcast', name: 'Escuchar un podcast', icon: 'Headphones', color: '#A78BFA', days: WEEKDAYS, target: 1 },
    { id: 'h-familia', name: 'Compartir tiempo en familia', icon: 'Users', color: '#F472B6', days: ALL, target: 1 },
    { id: 'h-orar', name: 'Orar o reflexionar', icon: 'Sparkles', color: '#F472B6', days: ALL, target: 1, time: '07:30' },
  ];
  return base.map((h, i) => ({ ...h, order: i, createdAt, reminder: false, points: 0 }));
}

export function defaultSettings(): Settings {
  return {
    id: 'me',
    name: 'David',
    theme: 'dark',
    accent: '#4F80FF',
    timezone: 'America/Lima',
    dayStart: '06:30',
    sleepTime: '23:00',
    restDays: [],
    coach: 'equilibrado',
    notificationsEnabled: false,
    weeklyGoalScore: 75,
    areas: ['Emprendimiento', 'Finanzas', 'Educación', 'Salud y actividad física', 'Familia y relaciones'],
    reminders: [
      { id: 'plan', label: 'Planificación diaria', enabled: true, time: '07:45', days: ALL },
      { id: 'review', label: 'Evaluación nocturna', enabled: true, time: '21:30', days: ALL },
      { id: 'weekly', label: 'Revisión semanal', enabled: true, time: '20:00', days: [0] },
    ],
    vision: { board: [] },
    onboarded: false,
    createdAt: new Date().toISOString(),
  };
}

export const QUOTES = [
  'Lo pequeño, repetido, se vuelve enorme.',
  'Hoy no necesitas ser perfecto, solo un poco mejor.',
  'La constancia le gana al talento que no aparece.',
  'Tu futuro se escribe con lo que haces en los próximos 10 minutos.',
  'Un paso imperfecto vale más que un plan perfecto sin empezar.',
  'Progreso, no perfección.',
  'La disciplina es elegir lo que quieres más sobre lo que quieres ahora.',
  'Cada página, cada minuto, cada intento cuenta.',
  'No compitas con nadie; compite con quien fuiste ayer.',
  'Las metas grandes se conquistan en tareas pequeñas.',
  'Lo que mides, mejora. Lo que celebras, se repite.',
  'Descansar también es parte del plan.',
  'Haz hoy lo que tu versión del futuro te agradecerá.',
  'El momento perfecto es el que decides aprovechar.',
  'Empieza por lo más importante, no por lo más urgente.',
  'La claridad llega en movimiento.',
  'Un día a la vez, con intención.',
  'Tus hábitos votan por la persona que quieres ser.',
  'Avanzar lento sigue siendo avanzar.',
  'Hoy siembras; mañana cosechas.',
  'La energía sigue a la atención.',
  'Un 1% diario se convierte en una vida distinta.',
  'Menos ruido, más foco.',
  'Ser constante es un acto de amor propio.',
  'Elige una cosa y hazla bien.',
  'Cada mañana es una nueva oportunidad de diseño.',
  'El hábito es el puente entre la meta y el logro.',
  'Reconoce tus avances; también son tuyos.',
  'Aprender sin aplicar es solo información.',
  'Tu mejor versión se construye, no se espera.',
];

export function quoteFor(date: ISODate): string {
  let h = 0;
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return QUOTES[h % QUOTES.length];
}

export const ONE_PERCENT_OPTIONS = [
  { kind: 'leer', label: 'Leer', icon: 'BookOpen', unit: 'páginas', qty: 5 },
  { kind: 'podcast', label: 'Escuchar un podcast', icon: 'Headphones', unit: 'min', qty: 20 },
  { kind: 'aprender', label: 'Aprender algo nuevo', icon: 'Lightbulb', unit: 'min', qty: 15 },
  { kind: 'practicar', label: 'Practicar una habilidad', icon: 'Target', unit: 'min', qty: 20 },
  { kind: 'ejercicio', label: 'Hacer ejercicio', icon: 'Dumbbell', unit: 'min', qty: 30 },
  { kind: 'emprendimiento', label: 'Trabajar en mi emprendimiento', icon: 'Rocket', unit: 'clientes', qty: 2 },
  { kind: 'finanzas', label: 'Mejorar mis finanzas', icon: 'Wallet', unit: 'min', qty: 15 },
  { kind: 'familia', label: 'Compartir con mi familia', icon: 'Users', unit: 'min', qty: 30 },
  { kind: 'espiritual', label: 'Crecimiento espiritual', icon: 'Sparkles', unit: 'min', qty: 10 },
  { kind: 'otro', label: 'Otra actividad', icon: 'Plus', unit: 'min', qty: 15 },
];

export const OBSTACLES = [
  { id: 'cansancio', label: 'Cansancio', icon: 'BatteryLow' },
  { id: 'redes', label: 'Redes sociales', icon: 'Smartphone' },
  { id: 'tiempo', label: 'Falta de tiempo', icon: 'Clock' },
  { id: 'procrastinacion', label: 'Procrastinación', icon: 'Hourglass' },
  { id: 'claridad', label: 'Falta de claridad', icon: 'CloudFog' },
  { id: 'imprevistos', label: 'Imprevistos', icon: 'Zap' },
  { id: 'otro', label: 'Otro', icon: 'MoreHorizontal' },
] as const;

export const MOODS = [
  { v: 1, label: 'Muy mal', emoji: '😣' },
  { v: 2, label: 'Mal', emoji: '😕' },
  { v: 3, label: 'Regular', emoji: '😐' },
  { v: 4, label: 'Bien', emoji: '🙂' },
  { v: 5, label: 'Excelente', emoji: '🤩' },
] as const;

export const GROWTH_CATEGORIES = ['Lectura', 'Podcast', 'Curso', 'Habilidad', 'Emprendimiento', 'Finanzas', 'Salud', 'Familia', 'Espiritualidad', 'Tecnología / IA', 'Idiomas', 'Otro'];

export const COVER_GRADIENTS = [
  'linear-gradient(135deg,#4F80FF 0%,#A78BFA 100%)',
  'linear-gradient(135deg,#34D399 0%,#4F80FF 100%)',
  'linear-gradient(135deg,#FB923C 0%,#F472B6 100%)',
  'linear-gradient(135deg,#A78BFA 0%,#F472B6 100%)',
  'linear-gradient(135deg,#0EA5E9 0%,#34D399 100%)',
  'linear-gradient(135deg,#1E2538 0%,#4F80FF 100%)',
];

export const PALETTE = ['#34D399', '#4F80FF', '#A78BFA', '#FB923C', '#F472B6', '#22D3EE', '#FACC15', '#94A3B8'];
