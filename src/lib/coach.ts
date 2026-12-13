import type { Store } from '@/data/store';
import type { CoachPersonality } from './types';
import { addDays, diffDays, lastNDays, nowHM, weekday } from './dates';
import { avgScore, goalPct, isHabitScheduled, scoreFor } from './selectors';

export interface Recommendation {
  id: string;
  priority: number; // mayor = más importante
  kind: 'accion' | 'alerta' | 'celebracion' | 'analisis';
  title: string;
  text: string;
  action?: { label: string; route: string };
}

type Voices = Record<CoachPersonality, string>;
const say = (p: CoachPersonality, v: Voices) => v[p];

/**
 * Coach por reglas (funciona sin servicios externos).
 * La interfaz CoachProvider permite reemplazarlo por una IA vía backend seguro.
 */
export function ruleCoach(s: Store): Recommendation[] {
  const p = s.settings.coach;
  const n = s.settings.name || 'David';
  const t = s.today;
  const recs: Recommendation[] = [];
  const day = s.days.get(t);
  const { hm } = nowHM(s.settings.timezone);

  // Planificación pendiente
  if (!day?.plan?.completedAt && hm >= s.settings.dayStart && hm < '20:00') {
    recs.push({
      id: 'plan', priority: 90, kind: 'accion', title: 'Define tu día en 2 minutos',
      text: say(p, {
        motivador: `${n}, un plan corto hoy le da dirección a todo lo demás. ¡Tú puedes!`,
        exigente: `${n}, sin plan el día decide por ti. Tómate 2 minutos ahora.`,
        equilibrado: `${n}, aún no planificaste. Elegir una prioridad te ayudará a enfocarte.`,
        analitico: `Los días planificados te permiten medir mejor tu avance. Hoy aún no hay plan.`,
      }),
      action: { label: 'Planificar mi día', route: '/planificar' },
    });
  }

  // Tarea principal postergada
  const last3 = [1, 2, 3].map((i) => addDays(t, -i));
  const missedMain = last3.filter((d) => {
    const r = s.days.get(d);
    if (!r?.plan?.mainTask) return false;
    const it = r.snapshot.find((x) => x.mainTask);
    return it && (r.progress[it.itemId] ?? 0) < 1;
  });
  if (missedMain.length >= 2) {
    recs.push({
      id: 'main-missed', priority: 80, kind: 'alerta', title: 'Tu tarea principal se está postergando',
      text: say(p, {
        motivador: `${n}, llevas ${missedMain.length} días postergando tu tarea principal. ¿Qué parte podrías completar en 10 minutos? Empezar es ganar.`,
        exigente: `${n}, ${missedMain.length} de los últimos 3 días tu tarea principal quedó pendiente. Hoy hazla primero, antes que cualquier otra cosa.`,
        equilibrado: `${n}, llevas ${missedMain.length} días postergando tu tarea principal. ¿Qué parte podrías completar en 10 minutos?`,
        analitico: `Tarea principal pendiente en ${missedMain.length}/3 días recientes. Reducir su tamaño suele aumentar la tasa de cumplimiento.`,
      }),
      action: { label: 'Iniciar 10 minutos', route: '/enfoque?min=10' },
    });
  }

  // Proyectos estancados
  s.projects
    .filter((pr) => pr.status === 'en_progreso' || pr.status === 'pendiente')
    .forEach((pr) => {
      const pend = s.tasks.filter((x) => x.projectId === pr.id && x.status !== 'completado');
      const lastTouch = [pr.updatedAt, ...s.tasks.filter((x) => x.projectId === pr.id).map((x) => x.updatedAt)].sort().pop()!;
      const idle = diffDays(t, lastTouch.slice(0, 10));
      if (pend.length && idle >= 3) {
        recs.push({
          id: `stalled-${pr.id}`, priority: 70 + Math.min(idle, 10), kind: 'alerta', title: `${pr.name} lleva ${idle} días sin avance`,
          text: say(p, {
            motivador: `Un pequeño paso en "${pend[0].title}" puede reactivar todo el proyecto.`,
            exigente: `Define hoy la siguiente tarea de "${pr.name}" y complétala. Un proyecto quieto es un proyecto que se apaga.`,
            equilibrado: `¿Qué parte de "${pend[0].title}" podrías completar en 10 minutos?`,
            analitico: `${pend.length} tareas abiertas y ${idle} días sin movimiento. La siguiente tarea sugerida es "${pend[0].title}".`,
          }),
          action: { label: 'Ver proyecto', route: `/proyectos?id=${pr.id}` },
        });
      }
    });

  // Hábitos abandonados
  const week = lastNDays(7, addDays(t, -1));
  s.habits.forEach((h) => {
    if (h.archived || diffDays(t, h.createdAt) < 7) return;
    const sched = week.filter((d) => isHabitScheduled(h, d, s.settings.restDays));
    const done = sched.filter((d) => s.habitLogs.some((l) => l.habitId === h.id && l.date === d && (l.value > 0 || l.rest)));
    if (sched.length >= 3 && done.length === 0) {
      recs.push({
        id: `habit-${h.id}`, priority: 60, kind: 'alerta', title: `Retoma "${h.name}"`,
        text: say(p, {
          motivador: `Volver a empezar también cuenta. Hazlo hoy en su versión mínima.`,
          exigente: `No lo registras desde hace una semana. Hoy, versión mínima, sin excusas.`,
          equilibrado: `Hace 7 días que no lo registras. ¿Y si lo haces hoy en su versión más pequeña?`,
          analitico: `0 de ${sched.length} días programados cumplidos esta semana. Considera ajustar su frecuencia u horario.`,
        }),
        action: { label: 'Ir a hábitos', route: '/habitos' },
      });
    }
  });

  // Energía baja
  const energies = [0, 1, 2].map((i) => s.days.get(addDays(t, -i))?.plan?.energy).filter((x): x is number => typeof x === 'number');
  if (energies.length >= 2 && energies.reduce((a, b) => a + b, 0) / energies.length < 5) {
    recs.push({
      id: 'energy', priority: 65, kind: 'accion', title: 'Tu energía viene baja',
      text: say(p, {
        motivador: `Cuidarte es avanzar. Hoy elige un 1% pequeño y protege tus horas de descanso.`,
        exigente: `Con poca energía, prioriza: una sola tarea clave y a dormir a tu hora.`,
        equilibrado: `Tu energía promedio de los últimos días está por debajo de 5. Reduce la carga y prioriza descanso.`,
        analitico: `Energía promedio reciente: ${(energies.reduce((a, b) => a + b, 0) / energies.length).toFixed(1)}/10. Revisa sueño y carga de tareas.`,
      }),
    });
  }

  // Aprender vs aplicar
  const recent = s.growth.filter((g) => g.date >= addDays(t, -14) && (g.learned ?? '').trim());
  if (recent.length >= 4 && recent.filter((g) => g.applied).length / recent.length < 0.3) {
    recs.push({
      id: 'apply', priority: 55, kind: 'accion', title: 'Pasa del saber al hacer',
      text: say(p, {
        motivador: `Has aprendido mucho estas semanas. Hoy podrías poner en práctica uno de tus conocimientos.`,
        exigente: `Has dedicado más tiempo a aprender que a aplicar. Elige un aprendizaje y ejecútalo hoy.`,
        equilibrado: `Has dedicado más tiempo a aprender que a aplicar. Hoy podrías poner en práctica uno de tus conocimientos.`,
        analitico: `${recent.length} aprendizajes en 14 días, ${recent.filter((g) => g.applied).length} aplicados.`,
      }),
      action: { label: 'Ver mis aprendizajes', route: '/mi1' },
    });
  }

  // Distracciones
  const distr = lastNDays(5, t).map((d) => s.days.get(d)?.review?.emotions.distractionMin).filter((x): x is number => typeof x === 'number');
  if (distr.length >= 3 && distr.reduce((a, b) => a + b, 0) / distr.length >= 90) {
    recs.push({
      id: 'distr', priority: 50, kind: 'alerta', title: 'Las distracciones están ganando tiempo',
      text: say(p, {
        motivador: `Imagina invertir aunque sea la mitad de ese tiempo en tu proyecto. Prueba un bloque de 25 minutos sin celular.`,
        exigente: `Promedias más de ${Math.round(distr.reduce((a, b) => a + b, 0) / distr.length)} min de distracciones al día. Pon el celular en otra habitación durante tu bloque.`,
        equilibrado: `Promedias ${Math.round(distr.reduce((a, b) => a + b, 0) / distr.length)} min de distracciones diarias. Un bloque de concentración puede ayudarte.`,
        analitico: `Distracciones promedio: ${Math.round(distr.reduce((a, b) => a + b, 0) / distr.length)} min/día en ${distr.length} registros.`,
      }),
      action: { label: 'Bloque de concentración', route: '/enfoque' },
    });
  }

  // Demasiadas tareas
  const open = s.tasks.filter((x) => x.status === 'pendiente' || x.status === 'en_progreso');
  const dueWeek = open.filter((x) => x.dueDate && x.dueDate <= addDays(t, 6));
  if (dueWeek.length >= 8 || open.length >= 20) {
    recs.push({
      id: 'overload', priority: 58, kind: 'accion', title: 'Demasiadas tareas abiertas',
      text: say(p, {
        motivador: `Tienes mucho en marcha. Elige tus 3 prioridades y celebra cada una.`,
        exigente: `${open.length} tareas abiertas es demasiado. Selecciona 3 prioridades y pausa el resto.`,
        equilibrado: `Esta semana tienes demasiadas tareas pendientes. Te recomiendo seleccionar tres prioridades.`,
        analitico: `${open.length} tareas abiertas, ${dueWeek.length} con fecha esta semana.`,
      }),
      action: { label: 'Revisar proyectos', route: '/proyectos' },
    });
  }

  // Tendencia semanal
  const w1 = avgScore(s, lastNDays(7, t));
  const w0 = avgScore(s, lastNDays(7, addDays(t, -7)));
  if (w1.n >= 3 && w0.n >= 3 && w1.avg !== null && w0.avg !== null) {
    const d = w1.avg - w0.avg;
    if (d >= 5)
      recs.push({
        id: 'trend-up', priority: 40, kind: 'celebracion', title: `+${d} puntos frente a la semana pasada`,
        text: say(p, {
          motivador: `¡Vas en ascenso, ${n}! Lo que estás haciendo funciona.`,
          exigente: `Buen avance. Mantén el estándar, no aflojes.`,
          equilibrado: `Tu promedio subió de ${w0.avg} a ${w1.avg}. Reconoce ese progreso.`,
          analitico: `Promedio semanal: ${w0.avg} → ${w1.avg} (${w1.n} días evaluados).`,
        }),
      });
    else if (d <= -10)
      recs.push({
        id: 'trend-down', priority: 62, kind: 'analisis', title: 'Semana para reajustar',
        text: say(p, {
          motivador: `Las semanas difíciles también enseñan. Ajusta tu plan y vuelve a empezar con algo pequeño.`,
          exigente: `Bajaste ${Math.abs(d)} puntos. Revisa qué cambió y corrige mañana temprano.`,
          equilibrado: `Tu promedio bajó ${Math.abs(d)} puntos. Quizá el plan es demasiado exigente: prueba reducir actividades.`,
          analitico: `Promedio semanal: ${w0.avg} → ${w1.avg}. Revisa la dimensión con menor cumplimiento en Estadísticas.`,
        }),
        action: { label: 'Ver estadísticas', route: '/estadisticas' },
      });
  }

  // Metas con fecha cercana y poco avance
  s.goals
    .filter((g) => !g.completedAt && !g.archived && g.targetDate && diffDays(g.targetDate, t) >= 0 && diffDays(g.targetDate, t) <= 30)
    .forEach((g) => {
      const pct = goalPct(g);
      if (pct < 60)
        recs.push({
          id: `goal-${g.id}`, priority: 57, kind: 'analisis', title: `"${g.name}" vence en ${diffDays(g.targetDate!, t)} días`,
          text: say(p, {
            motivador: `Vas en ${pct}%. Cada acción cuenta: ${g.nextAction ? `tu próxima acción es "${g.nextAction}".` : 'define tu próxima acción.'}`,
            exigente: `${pct}% con menos de un mes. Decide hoy si aceleras o ajustas la fecha.`,
            equilibrado: `Llevas ${pct}% de avance. Revisa si el plazo sigue siendo realista.`,
            analitico: `Avance real ${pct}% · ${g.current}/${g.target} ${g.unit}. Ritmo necesario: ${((g.target - g.current) / Math.max(1, diffDays(g.targetDate!, t))).toFixed(1)} ${g.unit}/día.`,
          }),
          action: { label: 'Ver meta', route: '/metas' },
        });
    });

  // Cierre del día
  if (!day?.review?.closedAt && hm >= '20:30') {
    recs.push({
      id: 'close', priority: 85, kind: 'accion', title: 'Cierra tu día',
      text: say(p, {
        motivador: `${n}, tienes una oportunidad de reconocer lo que lograste antes de dormir.`,
        exigente: `3 minutos de evaluación hoy = mejor plan mañana.`,
        equilibrado: `${n}, tómate 3 minutos para evaluar tu día y definir tu primera acción de mañana.`,
        analitico: `La evaluación nocturna alimenta tus estadísticas de energía, sueño y concentración.`,
      }),
      action: { label: 'Evaluar mi día', route: '/evaluar' },
    });
  }

  if (!recs.length) {
    const yday = scoreFor(s, addDays(t, -1));
    recs.push({
      id: 'steady', priority: 10, kind: 'celebracion', title: 'Vas por buen camino',
      text:
        yday.score !== null
          ? `Ayer cerraste con ${yday.score}/100. Hoy, enfócate en tu tarea principal y tu 1%.`
          : `Sigue registrando tus días: con más datos podré darte recomendaciones más precisas.`,
    });
  }
  void weekday;
  return recs.sort((a, b) => b.priority - a.priority);
}

/** Punto de extensión: un proveedor remoto (IA) que pasa por un backend seguro. */
export interface CoachProvider {
  name: string;
  recommend(s: Store): Promise<Recommendation[]>;
}

export const RuleCoachProvider: CoachProvider = { name: 'Reglas locales', recommend: async (s) => ruleCoach(s) };

/** Llama a /api/coach (función serverless con la clave en el servidor). Nunca expone claves en el navegador. */
export function remoteCoachProvider(endpoint = '/api/coach'): CoachProvider {
  return {
    name: 'IA (backend)',
    async recommend(s) {
      const summary = {
        name: s.settings.name,
        personality: s.settings.coach,
        last7: lastNDays(7, s.today).map((d) => ({ d, score: scoreFor(s, d).score, energy: s.days.get(d)?.plan?.energy })),
        habits: s.habits.map((h) => h.name),
      };
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(summary) });
      if (!r.ok) throw new Error('Coach remoto no disponible');
      return (await r.json()).recommendations as Recommendation[];
    },
  };
}
