// Ejemplo de función serverless (Vercel) para el futuro "Coach con IA".
// La clave vive SOLO en el servidor (variable ANTHROPIC_API_KEY en Vercel); nunca en el navegador.
// El frontend la usaría con remoteCoachProvider('/api/coach') definido en src/lib/coach.ts.
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(501).json({ error: 'Coach con IA no configurado' });
  const summary = req.body; // resumen mínimo y anónimo enviado por la app
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.COACH_MODEL || 'claude-haiku-5-5',
      max_tokens: 600,
      system: `Eres un coach de hábitos en español latinoamericano. Personalidad: ${summary.personality}. Nunca culpabilices. Responde SOLO JSON: {"recommendations":[{"id":"","priority":0,"kind":"accion|alerta|celebracion|analisis","title":"","text":""}]}`,
      messages: [{ role: 'user', content: JSON.stringify(summary) }],
    }),
  });
  if (!r.ok) return res.status(502).json({ error: 'Error del proveedor de IA' });
  const out = await r.json();
  try {
    return res.status(200).json(JSON.parse(out.content?.[0]?.text ?? '{}'));
  } catch {
    return res.status(502).json({ error: 'Respuesta no válida' });
  }
}
