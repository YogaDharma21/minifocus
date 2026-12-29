"use client";

import { useMemo, type FocusEvent, type PointerEvent } from "react";
import type { Session } from "@minifocus/types";
import { buildAnnualHeatmapGrid } from "@minifocus/utils";
import { buildDailySeconds, formatDuration } from "@/lib/stats";

interface AnnualHeatmapProps {
  sessions: Session[];
  liveElapsed?: number;
  onShowTip: (text: string, x: number, y: number) => void;
  onHideTip: () => void;
}

const CELL_SIZE = 8;
const CELL_GAP = 3;
const STEP = CELL_SIZE + CELL_GAP;

function intensityColor(intensity: 0 | 1 | 2 | 3 | 4): string {
  switch (intensity) {
    case 1:
      return "rgba(80, 99, 132, 0.36)";
    case 2:
      return "rgba(80, 99, 132, 0.64)";
    case 3:
      return "#506384";
    case 4:
      return "#93add4";
    default:
      return "#1d1d28";
  }
}

export function AnnualHeatmap({
  sessions,
  liveElapsed = 0,
  onShowTip,
  onHideTip,
}: AnnualHeatmapProps) {
  const grid = useMemo(() => {
    const dailySeconds = buildDailySeconds(sessions, liveElapsed);
    const dailyMinutes: Record<string, number> = {};
    for (const [key, seconds] of Object.entries(dailySeconds)) {
      dailyMinutes[key] = Math.floor(seconds / 60);
    }
    return buildAnnualHeatmapGrid(dailyMinutes);
  }, [sessions, liveElapsed]);

  const weeks = useMemo(() => grid.weeks.slice(-52), [grid.weeks]);
  const width = weeks.length * STEP - CELL_GAP;
  const height = 7 * STEP - CELL_GAP;

  const handleMove = (event: PointerEvent<SVGRectElement>, tip: string) => {
    onShowTip(tip, event.clientX, event.clientY);
  };

  const handleFocus = (event: FocusEvent<SVGRectElement>, tip: string) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onShowTip(tip, rect.left + rect.width / 2, rect.top);
  };

  return (
    <div>
      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          style={{ display: "block", maxWidth: "none", height: "auto" }}
          role="group"
          aria-label="Focus heatmap"
          onPointerLeave={onHideTip}
        >
          {weeks.map((week, colIndex) =>
            week.days.map((day) => {
              if (!day.isValid) return null;
              const x = colIndex * STEP;
              const y = day.dayOfWeek * STEP;
              const tip = `${day.formattedDate} ${formatDuration(day.minutes)}`;
              return (
                <rect
                  key={day.dateKey}
                  x={x}
                  y={y}
                  width={CELL_SIZE}
                  height={CELL_SIZE}
                  rx={2}
                  tabIndex={0}
                  aria-label={tip}
                  fill={intensityColor(day.intensity)}
                  onPointerMove={(event) => handleMove(event, tip)}
                  onFocus={(event) => handleFocus(event, tip)}
                  onBlur={onHideTip}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") onHideTip();
                  }}
                />
              );
            }),
          )}
        </svg>
      </div>

      <div className="heatmap-legend">
        <span>Less</span>
        <span className="heatmap-swatch" style={{ background: "#1d1d28" }} />
        <span
          className="heatmap-swatch"
          style={{ background: "rgba(80, 99, 132, 0.36)" }}
        />
        <span className="heatmap-swatch" style={{ background: "#506384" }} />
        <span className="heatmap-swatch" style={{ background: "#93add4" }} />
        <span>More</span>
      </div>
    </div>
  );
}
