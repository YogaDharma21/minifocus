import React, { useMemo, useState } from "react";
import { toDateKey } from "@minifocus/utils";
import { useDesktopStore } from "../../lib/store";
import {
  computeDailyMinutes,
  computeLastSevenDays,
  computeStreakDays,
  formatDuration,
} from "../../lib/stats";
import { AnnualHeatmap } from "./AnnualHeatmap";

interface TooltipState {
  text: string;
  x: number;
  y: number;
}

export const StatsJournal: React.FC = () => {
  const sessions = useDesktopStore((state) => state.sessions);
  const timerState = useDesktopStore((state) => state.timerState);
  const isActive = useDesktopStore((state) => state.isActive);
  const flowTimeElapsed = useDesktopStore((state) => state.flowTimeElapsed);

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const liveElapsed = isActive && timerState === "FLOW" ? flowTimeElapsed : 0;

  const { dailyMinutes, todayMinutes, streakDays, trendDays } = useMemo(() => {
    const now = new Date();
    const map = computeDailyMinutes(sessions, liveElapsed, now);
    const todayKey = toDateKey(now);
    return {
      dailyMinutes: map,
      todayMinutes: map[todayKey] || 0,
      streakDays: computeStreakDays(sessions, liveElapsed, now),
      trendDays: computeLastSevenDays(map, now),
    };
  }, [sessions, liveElapsed]);

  const maxMin = Math.max(60, ...trendDays.map((d) => d.min));
  const width = 420;
  const height = 132;
  const padB = 24;
  const padT = 8;
  const plotH = height - padB - padT;
  const slot = width / trendDays.length;
  const barW = Math.round(slot * 0.42);

  const showTip = (text: string, x: number, y: number) => {
    setTooltip({
      text,
      x: Math.max(8, Math.min(window.innerWidth - 160, x + 10)),
      y: Math.max(8, y - 34),
    });
  };

  return (
    <section className="col-600" aria-label="Stats">
      <div className="stats-summary">
        <div>
          <div className="stat-num">{formatDuration(todayMinutes)}</div>
          <div className="stat-label">Today</div>
        </div>
        <div>
          <div className="stat-num">
            {streakDays} {streakDays === 1 ? "day" : "days"}
          </div>
          <div className="stat-label">Streak</div>
        </div>
      </div>

      <div className="stats-block">
        <div className="chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width="100%"
            style={{ minWidth: 240, maxHeight: height }}
            role="group"
            aria-label="Seven day focus strip"
          >
            {trendDays.map((d, i) => {
              const barH = Math.max(d.min > 0 ? 3 : 2, Math.round((d.min / maxMin) * plotH));
              const x = Math.round(i * slot + (slot - barW) / 2);
              const y = padT + plotH - barH;
              const isToday = i === trendDays.length - 1;
              const fill = isToday
                ? "var(--signal)"
                : d.min > 0
                  ? "var(--pigment)"
                  : "var(--active)";
              const tipText = `${d.day} ${formatDuration(d.min)}`;
              return (
                <g
                  key={d.dateKey}
                  tabIndex={0}
                  role="img"
                  aria-label={`${d.day} ${d.min}m`}
                  onPointerMove={(ev) => showTip(tipText, ev.clientX, ev.clientY)}
                  onPointerLeave={() => setTooltip(null)}
                  onFocus={(ev) => {
                    const rect = ev.currentTarget.getBoundingClientRect();
                    showTip(tipText, rect.left + rect.width / 2, rect.top);
                  }}
                  onBlur={() => setTooltip(null)}
                >
                  <rect x={x} y={padT} width={barW} height={plotH} fill="transparent" />
                  <rect x={x} y={y} width={barW} height={barH} rx={2} fill={fill} />
                  <text
                    x={Math.round(i * slot + slot / 2)}
                    y={height - 4}
                    textAnchor="middle"
                    fill="var(--fg-subtle)"
                    fontSize={11}
                    fontFamily="IBM Plex Sans, sans-serif"
                  >
                    {d.day}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="stats-block">
        <AnnualHeatmap dailyMinutes={dailyMinutes} />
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
    </section>
  );
};
