import React, { useMemo, useState } from "react";
import { buildAnnualHeatmapGrid } from "@minifocus/utils";
import { formatDuration } from "../../lib/stats";

interface AnnualHeatmapProps {
  dailyMinutes: Record<string, number>;
}

const CELL = 8;
const GAP = 3;
const STEP = CELL + GAP;

function heatColor(minutes: number): string {
  if (minutes <= 0) return "#1d1d28";
  if (minutes < 60) return "rgba(80, 99, 132, 0.36)";
  if (minutes < 120) return "rgba(80, 99, 132, 0.64)";
  if (minutes < 180) return "#506384";
  return "#93add4";
}

export const AnnualHeatmap: React.FC<AnnualHeatmapProps> = ({ dailyMinutes }) => {
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number } | null>(null);

  const grid = useMemo(() => buildAnnualHeatmapGrid(dailyMinutes), [dailyMinutes]);
  const weeks = grid.weeks.slice(-52);
  const width = Math.max(0, weeks.length * STEP - GAP);
  const height = 7 * STEP - GAP;

  const showTip = (text: string, x: number, y: number) => {
    setTooltip({
      text,
      x: Math.max(8, Math.min(window.innerWidth - 180, x + 10)),
      y: Math.max(8, y - 34),
    });
  };

  return (
    <div>
      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          style={{ display: "block", maxWidth: "none", height: "auto" }}
          role="img"
          aria-label="Focus heatmap"
        >
          {weeks.map((week, weekIdx) =>
            week.days.map((day, dayIdx) => {
              if (!day.isValid) return null;
              const x = weekIdx * STEP;
              const y = dayIdx * STEP;
              const tip = `${day.formattedDate} ${formatDuration(day.minutes)}`;
              return (
                <rect
                  key={day.dateKey}
                  x={x}
                  y={y}
                  width={CELL}
                  height={CELL}
                  rx={2}
                  fill={heatColor(day.minutes)}
                  tabIndex={0}
                  aria-label={tip}
                  onPointerMove={(ev) => showTip(tip, ev.clientX, ev.clientY)}
                  onPointerLeave={() => setTooltip(null)}
                  onFocus={(ev) => {
                    const rect = ev.currentTarget.getBoundingClientRect();
                    showTip(tip, rect.left + rect.width / 2, rect.top);
                  }}
                  onBlur={() => setTooltip(null)}
                />
              );
            }),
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

      {tooltip && (
        <div
          className="tooltip"
          style={{ left: tooltip.x, top: tooltip.y }}
          role="tooltip"
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
};
