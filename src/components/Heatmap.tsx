import { useEffect, useRef } from 'react';
import { addDays, MONTHS, startOfWeek } from '@/lib/dates';
import { cx } from './ui';

/** Mapa de calor anual estilo GitHub. values: fecha → intensidad (0..1) */
export function Heatmap({ values, end, selected, onSelect, color = '#34D399', weeks = 53, label }: { values: Map<string, number>; end: string; selected?: string; onSelect?: (d: string) => void; color?: string; weeks?: number; label?: (d: string) => string }) {
  const start = addDays(startOfWeek(end), -(weeks - 1) * 7);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, []);
  const cols: string[][] = [];
  for (let w = 0; w < weeks; w++) cols.push(Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)));
  const level = (v: number) => (v <= 0 ? 0 : v < 0.25 ? 1 : v < 0.5 ? 2 : v < 0.8 ? 3 : 4);
  const op = [0, 0.3, 0.5, 0.75, 1];
  return (
    <div>
      <div ref={ref} className="no-scrollbar overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1">
          <div className="flex gap-[3px] pl-6 text-[10px] text-slate-400">
            {cols.map((c, i) => (
              <span key={i} className="w-[13px] shrink-0">{c[0].slice(8) <= '07' ? MONTHS[Number(c[0].slice(5, 7)) - 1].slice(0, 3) : ''}</span>
            ))}
          </div>
          <div className="flex gap-[3px]">
            <div className="mr-1 flex w-5 flex-col gap-[3px] text-[9px] text-slate-400">
              {['L', '', 'X', '', 'V', '', 'D'].map((d, i) => <span key={i} className="h-[13px] leading-[13px]">{d}</span>)}
            </div>
            {cols.map((c, i) => (
              <div key={i} className="flex flex-col gap-[3px]">
                {c.map((d) => {
                  const v = values.get(d) ?? 0;
                  const future = d > end;
                  const l = level(v);
                  return (
                    <button
                      key={d}
                      disabled={future}
                      onClick={() => onSelect?.(d)}
                      title={label ? label(d) : d}
                      aria-label={label ? label(d) : d}
                      className={cx('h-[13px] w-[13px] rounded-[3px] transition', future ? 'opacity-0' : l === 0 && 'bg-slate-100 dark:bg-ink-800', selected === d && 'ring-2 ring-slate-900 dark:ring-white')}
                      style={l > 0 ? { background: color, opacity: op[l] } : undefined}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-slate-400">
        Menos
        {op.map((o, i) => (
          <span key={i} className={cx('h-[11px] w-[11px] rounded-[3px]', i === 0 && 'bg-slate-100 dark:bg-ink-800')} style={i ? { background: color, opacity: o } : undefined} />
        ))}
        Más
      </div>
    </div>
  );
}
