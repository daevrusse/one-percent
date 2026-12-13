# ONE% · Mi mejor versión, un día a la vez

Aplicación web (PWA) de crecimiento personal: hábitos, metas, proyectos, productividad diaria, evaluación sobre 100 puntos, Mi 1%, estadísticas, coach por reglas y gamificación.
Funciona **100 % local y sin servicios de pago** (IndexedDB). Supabase y Web Push son opcionales.

## Tecnologías

React 18 + TypeScript · Vite · Tailwind CSS · Framer Motion · Lucide · Recharts · Dexie (IndexedDB) · Vitest · PWA (Service Worker + manifest) · Supabase (opcional).

> Se eligió **Vite** en lugar de Next.js porque la app es *local-first* y se despliega como sitio estático (funciona offline, en Vercel, GitHub Pages o Netlify sin servidor). Los componentes siguen el estilo de shadcn/ui pero son propios para no depender de Radix.

## Estructura

```
src/
  lib/          lógica pura: puntuación, rachas, XP, coach, hallazgos, fechas (America/Lima)
  data/         base de datos (Dexie), acciones/repositorios, demo, respaldos, sincronización
  components/   UI reutilizable (anillo, tarjetas, hojas, wizard, mapa de calor…)
  views/        pantallas: Dashboard, Mi día, Planificar, Evaluar, Hábitos, Metas, Proyectos,
                Mi 1%, Diario, Estadísticas, Coach, Logros, Configuración, Bienvenida, Concentración
public/sw.js    service worker (offline, push, posponer)
supabase/       migración SQL con RLS + Edge Function de recordatorios
api/coach.ts    ejemplo de backend seguro para un coach con IA
```

## Ejecutar en tu computadora

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 27 pruebas de cálculos y persistencia
npm run build      # genera /dist
```

## Desplegar (sin terminal)

1. Crea un repositorio en GitHub (p. ej. `daevrusse/one-percent`) y sube el contenido de esta carpeta arrastrando los archivos (sin `node_modules` ni `dist`).
2. En Vercel → **Add New → Project** → importa el repositorio. Vercel detecta Vite: Build `npm run build`, Output `dist`.
3. (Opcional) En **Settings → Environment Variables** agrega las variables de `.env.example` y vuelve a desplegar.
4. Abre la URL en el celular → **Agregar a pantalla de inicio** para instalarla como app.

## Base de datos (opcional: sincronización entre dispositivos)

1. Crea un proyecto gratuito en Supabase.
2. SQL Editor → pega y ejecuta `supabase/migrations/001_onepercent.sql` (tablas, Row Level Security y los `GRANT` explícitos que exigen los proyectos nuevos).
3. Authentication → URL Configuration: agrega la URL de tu despliegue como *Site URL / Redirect URL*.
4. Copia `Project URL` y `anon key` a `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel.
5. En la app: Configuración → Datos → inicia sesión con tu correo (enlace mágico). Sincroniza al abrir, cada 5 minutos y al recuperar la conexión.

## Notificaciones

- **Con la app abierta o instalada en segundo plano:** funcionan sin configurar nada (Configuración → Recordatorios → activar). Respetan America/Lima, no avisan de lo ya completado, permiten posponer 15 min, abren la sección correcta e incluyen un botón de prueba.
- **Con la app cerrada (Web Push real):**
  1. `npx web-push generate-vapid-keys`
  2. Vercel: `VITE_VAPID_PUBLIC_KEY=<pública>`.
  3. Supabase → Edge Functions: despliega `supabase/functions/send-reminders` y define los secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:tu@correo.com`.
  4. Activa `pg_cron` y `pg_net` y ejecuta el bloque `cron.schedule` comentado al final del SQL (cada 5 min).
  5. En la app, vuelve a activar las notificaciones con la sesión iniciada para registrar la suscripción.
  En iPhone, Web Push solo funciona con la app instalada en la pantalla de inicio (iOS 16.4+).

## Reglas de cálculo

- Puntos obtenidos = puntos asignados × % de cumplimiento (máx. 100 %).
- Puntuación diaria = puntos obtenidos / puntos programados × 100. Lo no programado no cuenta.
- Sin actividades programadas → “Día sin evaluación”. Sin interacción → “Sin registro” (distinto de 0 puntos).
- Cada día guarda una **copia de sus ponderaciones**; cambiar la configuración solo afecta a hoy (si no se cerró) y al futuro.
- XP con claves únicas: marcar/desmarcar no duplica; descansar nunca resta.
- El progreso de una meta solo cambia con su resultado real (valor actual), no con la actividad diaria.

## Datos

Configuración → Datos: respaldo JSON completo, CSV (días, hábitos, aprendizajes), importación con validación y confirmación, modo demostración (base de datos **separada** con 30 días ficticios) y borrado total con confirmación.
