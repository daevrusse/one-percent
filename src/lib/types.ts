// Modelo de datos de ONE%
export type ISODate = string; // 'yyyy-MM-dd' en America/Lima

export type RecordType = 'binary' | 'percent' | 'quantity' | 'time' | 'evidence';

/** Ítems que se completan solos a partir de otros registros (menos fricción). */
export type AutoKey =
  | 'plan' // Planificar mi día
  | 'growthLog' // Registrar mis avances
  | 'learning' // Registrar un aprendizaje
  | 'applied' // Aplicar un conocimiento
  | 'tomorrow' // Definir mi prioridad para mañana
  | 'habit' // Completar un hábito personalizado
  | 'focus' // Cumplir un bloque de concentración
  | 'improve'; // Identificar una oportunidad de mejora

export interface Dimension {
  id: string;
  name: string;
  color: string;
  icon: string;
  order: number;
}

export interface ScoreItem {
  id: string;
  dimensionId: string;
  name: string;
  icon?: string;
  points: number;
  type: RecordType;
  target?: number;
  unit?: string;
  /** Días de la semana en que se programa (0 = domingo … 6 = sábado). */
  days: number[];
  time?: string;
  goalId?: string;
  projectId?: string;
  auto?: AutoKey;
  /** Muestra la tarea principal planificada como título. */
  mainTask?: boolean;
  archived?: boolean;
  order: number;
}

export interface SnapshotItem {
  itemId: string;
  source: 'item' | 'habit';
  name: string;
  icon?: string;
  dimensionId: string;
  points: number;
  type: RecordType;
  target?: number;
  unit?: string;
  auto?: AutoKey;
  mainTask?: boolean;
  goalId?: string;
  time?: string;
}

export type Mood = 1 | 2 | 3 | 4 | 5;
export type Obstacle = 'cansancio' | 'redes' | 'tiempo' | 'procrastinacion' | 'claridad' | 'imprevistos' | 'otro';

export interface OnePercent {
  kind: string; // leer, podcast, aprender, practicar, ejercicio, emprendimiento, finanzas, familia, espiritual, otro
  description: string;
  qty?: number;
  unit?: string;
  time?: string;
  duration?: number; // minutos
  done?: boolean;
}

export interface DayPlan {
  mood?: Mood;
  energy?: number;
  goalId?: string;
  mainTask?: string;
  mainTaskProjectId?: string;
  onePercent?: OnePercent;
  obstacles?: Obstacle[];
  ifThen?: { when: string; then: string };
  completedAt?: string;
}

export interface Emotions {
  energy?: number;
  motivation?: number;
  stress?: number;
  focus?: number;
  satisfaction?: number;
  sleepHours?: number;
  distractionMin?: number;
}

export interface DayReview {
  answers: {
    closer?: string;
    better?: string;
    learned?: string;
    blocker?: string;
    proud?: string;
    different?: string;
    firstAction?: string;
  };
  emotions: Emotions;
  closedAt?: string;
}

export interface DayRecord {
  date: ISODate;
  snapshot: SnapshotItem[];
  /** Valor registrado por ítem: binario 0/1, porcentaje 0..1, cantidad, minutos. */
  progress: Record<string, number>;
  evidence: Record<string, string>;
  plan?: DayPlan;
  review?: DayReview;
  /** El usuario interactuó con el día (diferencia "sin registro" de "0 puntos"). */
  touched: boolean;
  rest?: boolean;
  updatedAt: string;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  days: number[];
  time?: string;
  target: number;
  unit?: string;
  reminder: boolean;
  points: number;
  goalId?: string;
  archived?: boolean;
  createdAt: ISODate;
  order: number;
}

export interface HabitLog {
  id: string; // `${habitId}|${date}`
  habitId: string;
  date: ISODate;
  value: number;
  rest?: boolean;
}

export type GoalLevel = 'vision' | 'largo' | 'anual' | 'mensual';
export const GOAL_CATEGORIES = [
  'Finanzas',
  'Emprendimiento',
  'Desarrollo profesional',
  'Educación',
  'Salud y actividad física',
  'Familia y relaciones',
  'Espiritualidad',
  'Bienestar emocional',
  'Proyectos personales',
] as const;

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
  doneAt?: string;
}

export interface Goal {
  id: string;
  name: string;
  description?: string;
  motivation?: string;
  category: string;
  level: GoalLevel;
  parentId?: string;
  cover?: string; // dataURL o gradiente
  startDate: ISODate;
  targetDate?: ISODate;
  initial: number;
  current: number;
  target: number;
  unit: string;
  indicators?: string;
  milestones: Milestone[];
  nextAction?: string;
  archived?: boolean;
  completedAt?: string;
  createdAt: string;
}

export type TaskStatus = 'pendiente' | 'en_progreso' | 'en_pausa' | 'completado';

export interface Project {
  id: string;
  name: string;
  description?: string;
  goalId?: string;
  color: string;
  status: TaskStatus;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  dueDate?: ISODate;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface GrowthLog {
  id: string;
  date: ISODate;
  category: string;
  activity: string;
  minutes: number;
  learned?: string;
  apply?: string;
  evidence?: string;
  applied?: boolean;
  pages?: number;
  kind?: 'libro' | 'podcast' | 'habilidad' | 'curso' | 'otro';
  bookFinished?: boolean;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  date: ISODate;
  minutes: number;
  label?: string;
  projectId?: string;
  createdAt: string;
}

export interface XpEvent {
  key: string; // clave idempotente
  xp: number;
  reason: string;
  date: ISODate;
}

export interface BadgeUnlock {
  id: string;
  unlockedAt: string;
}

export interface JournalEntry {
  id: string;
  date: ISODate;
  title?: string;
  text: string;
  mood?: Mood;
  createdAt: string;
}

export type CoachPersonality = 'motivador' | 'exigente' | 'equilibrado' | 'analitico';

export interface ReminderConfig {
  id: 'plan' | 'review' | 'weekly';
  label: string;
  enabled: boolean;
  time: string; // HH:mm
  days: number[];
}

export interface Settings {
  id: 'me';
  name: string;
  photo?: string;
  birthDate?: string;
  theme: 'dark' | 'light' | 'system';
  accent: string;
  timezone: string;
  dayStart: string; // hora de inicio del día
  sleepTime: string;
  restDays: number[]; // días de descanso semanales
  coach: CoachPersonality;
  reminders: ReminderConfig[];
  notificationsEnabled: boolean;
  weeklyGoalScore: number;
  areas: string[];
  vision: {
    fiveYears?: string;
    life?: string;
    freedom?: string;
    skills?: string;
    person?: string;
    board: { id: string; src: string; caption?: string }[];
  };
  onboarded: boolean;
  createdAt: string;
}

export interface DayScore {
  status: 'sin_registro' | 'sin_evaluacion' | 'evaluado';
  score: number | null; // 0..100
  earned: number;
  possible: number;
  byDimension: Record<string, { earned: number; possible: number }>;
  completed: number;
  total: number;
}
