import 'fake-indexeddb/auto';
import { describe, expect, it, beforeAll } from 'vitest';
import { db } from './db';
import { ensureDay, ensureSeed, saveItem, setHabitValue, setProgress, savePlan, toggleOnePercent } from './actions';
import { totalXp } from '@/lib/gamification';
import { today, addDays } from '@/lib/dates';

beforeAll(async () => {
  await ensureSeed();
});

describe('acciones con IndexedDB', () => {
  it('marcar y desmarcar no duplica XP', async () => {
    const t = today();
    await ensureDay(t);
    for (let i = 0; i < 5; i++) {
      await setProgress(t, 'it-main', 1);
      await setProgress(t, 'it-main', 0);
    }
    await setProgress(t, 'it-main', 1);
    const xp = await db.xp.toArray();
    expect(xp.filter((x) => x.key === `main:${t}`).length).toBe(1);
    expect(totalXp(xp)).toBe(15 + 2);
  });

  it('el 1% crea un solo registro aunque se marque varias veces', async () => {
    const t = today();
    await savePlan(t, { onePercent: { kind: 'leer', description: 'Leer 5 páginas', qty: 5, unit: 'páginas' } }, true);
    await toggleOnePercent(t, true);
    await toggleOnePercent(t, true);
    expect((await db.growth.where('date').equals(t).toArray()).length).toBe(1);
    await toggleOnePercent(t, false);
    expect((await db.growth.where('date').equals(t).toArray()).length).toBe(0);
  });

  it('cambios de configuración no alteran días pasados', async () => {
    const y = addDays(today(), -1);
    const past = await ensureDay(y);
    const before = past.snapshot.find((s) => s.itemId === 'it-read')!.points;
    const item = (await db.items.get('it-read'))!;
    await saveItem({ ...item, points: 40 });
    const after = (await db.days.get(y))!.snapshot.find((s) => s.itemId === 'it-read')!.points;
    expect(after).toBe(before);
    const todayPts = (await db.days.get(today()))!.snapshot.find((s) => s.itemId === 'it-read')!.points;
    expect(todayPts).toBe(40);
  });

  it('registrar hábito marca el día como registrado', async () => {
    const h = (await db.habits.toArray())[0];
    const t = today();
    await setHabitValue(h, t, h.target);
    expect((await db.days.get(t))!.touched).toBe(true);
    await setHabitValue(h, t, h.target);
    expect((await db.xp.where('key').equals(`hab:${h.id}:${t}`).count())).toBe(1);
  });
});
