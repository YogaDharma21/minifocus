import { useEffect, useMemo, useRef } from "react";
import { buildAnnualHeatmapGrid, toDateKey } from "@minifocus/utils";
import type { Session } from "../../types";

interface AnnualHeatmapProps {
  sessions?: Session[];
  liveElapsed?: number;
  onHideTip?: () => void;
}

const CELL = 8;
const GAP = 3;
const STEP = CELL + GAP;

function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

function heatColor(intensity: 0 | 1 | 2 | 3 | 4): string {
  if (intensity === 1) return "rgba(80, 99, 132, 0.36)";
  if (intensity === 2) return "rgba(80, 99, 132, 0.64)";
  if (intensity === 3) return "#506384";
  if (intensity === 4) return "#93add4";
  return "#1d1d28";
}

export function AnnualHeatmap({ sessions, liveElapsed = 0, onHideTip }: AnnualHeatmapProps) {
  const wrapRef = useRef<HTMLDivElement>(null);

  const dailyMinutes = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of sessions || []) {
      if (!s || !s.date) continue;
      const d = new Date(s.date);
      if (isNaN(d.getTime())) continue;
      const key = toDateKey(d);
      map[key] = (map[key] || 0) + Math.round((s.duration || 0) / 60);
    }
    if (liveElapsed > 0) {
      const todayKey = toDateKey(new Date());
      map[todayKey] = (map[todayKey] || 0) + Math.round(liveElapsed / 60);
    }
    return map;
  }, [sessions, liveElapsed]);

  const grid = useMemo(() => buildAnnualHeatmapGrid(dailyMinutes), [dailyMinutes]);
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  useEffect(() => {
    if (wrapRef.current) {
      wrapRef.current.scrollLeft = wrapRef.current.scrollWidth;
    }
  }, []);

  const width = Math.max(CELL, grid.weeks.length * STEP - GAP);
  const height = 7 * STEP - GAP;

  return (
    <>
      <div className="chart-wrap" ref={wrapRef}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          style={{ display: "block", maxWidth: "none", height: "auto" }}
          role="group"
          aria-label="Focus heatmap"
        >
          {grid.weeks.map((week) =>
            week.days.map((day) => {
              if (!day.isValid) return null;
              const x = week.weekIndex * STEP;
              const y = day.dayOfWeek * STEP;
              const label =
                day.dateKey === todayKey
                  ? `Today ${formatDuration(day.minutes)}`
                  : `${day.formattedDate} ${formatDuration(day.minutes)}`;
              return (
                <rect
                  key={day.dateKey}
                  x={x}
                  y={y}
                  width={CELL}
                  height={CELL}
                  rx={2}
                  tabIndex={0}
                  aria-label={label}
                  fill={heatColor(day.intensity)}
                  data-tip={label}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") onHideTip?.();
                  }}
                />
              );
            })
          )}
        </svg>
      </div>
      <div className="heatmap-legend">
        <span>Less</span>
        <span className="heatmap-swatch" style={{ background: "#1d1d28" }} />
        <span className="heatmap-swatch" style={{ background: "rgba(80, 99, 132, 0.36)" }} />
        <span className="heatmap-swatch" style={{ background: "#506384" }} />
        <span className="heatmap-swatch" style={{ background: "#93add4" }} />
        <span>More</span>
      </div>
    </>
  );
}
