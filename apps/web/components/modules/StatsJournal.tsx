"use client";

import { useCallback, useMemo, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { useShallow } from "zustand/react/shallow";
import { useAppStore } from "@/lib/store";
import {
  formatDuration,
  getStreakDays,
  getTodayMinutes,
  getTrailingWeek,
} from "@/lib/stats";
import { AnnualHeatmap } from "./AnnualHeatmap";

interface TooltipState {
  text: string;
  x: number;
  y: number;
}

const CHART_WIDTH = 420;
const CHART_HEIGHT = 132;
const PAD_TOP = 8;
const PAD_BOTTOM = 24;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

export function StatsJournal() {
  const { sessions, timerState, timeLeft } = useAppStore(
    useShallow((s) => ({
      sessions: s.sessions,
      timerState: s.timerState,
      timeLeft: s.timeLeft,
    })),
  );

  const liveElapsed = timerState === "FLOW" ? timeLeft : 0;
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const todayMinutes = useMemo(
    () => getTodayMinutes(sessions, liveElapsed),
    [sessions, liveElapsed],
  );
  const streakDays = useMemo(
    () => getStreakDays(sessions, liveElapsed),
    [sessions, liveElapsed],
  );
  const trendDays = useMemo(
    () => getTrailingWeek(sessions, liveElapsed),
    [sessions, liveElapsed],
  );

  const maxMinutes = useMemo(
    () => Math.max(60, ...trendDays.map((day) => day.min)),
    [trendDays],
  );

  const showTip = useCallback((text: string, clientX: number, clientY: number) => {
    const tipWidth = tipRef.current?.offsetWidth ?? 160;
    const maxX = typeof window !== "undefined" ? window.innerWidth - tipWidth - 12 : clientX;
    setTooltip({
      text,
      x: Math.max(8, Math.min(maxX, clientX + 10)),
      y: Math.max(8, clientY - 34),
    });
  }, []);

  const hideTip = useCallback(() => {
    setTooltip(null);
  }, []);

  const handleBarMove = (event: PointerEvent<SVGGElement>, tip: string) => {
    showTip(tip, event.clientX, event.clientY);
  };

  const handleBarFocus = (event: FocusEvent<SVGGElement>, tip: string) => {
    const rect = event.currentTarget.getBoundingClientRect();
    showTip(tip, rect.left + rect.width / 2, rect.top);
  };

  const slot = CHART_WIDTH / trendDays.length;
  const barWidth = Math.round(slot * 0.42);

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
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            width="100%"
            style={{ minWidth: "240px", maxHeight: `${CHART_HEIGHT}px` }}
            role="group"
            aria-label="Seven day focus strip"
            onPointerLeave={hideTip}
          >
            {trendDays.map((day, index) => {
              const barHeight = Math.max(
                day.min > 0 ? 3 : 2,
                Math.round((day.min / maxMinutes) * PLOT_HEIGHT),
              );
              const x = Math.round(index * slot + (slot - barWidth) / 2);
              const y = PAD_TOP + PLOT_HEIGHT - barHeight;
              const fill =
                index === trendDays.length - 1
                  ? "var(--signal)"
                  : day.min > 0
                    ? "var(--pigment)"
                    : "var(--active)";
              const tip = `${day.day} ${formatDuration(day.min)}`;

              return (
                <g
                  key={day.key}
                  tabIndex={0}
                  role="img"
                  aria-label={`${day.day} ${day.min}m`}
                  onPointerMove={(event) => handleBarMove(event, tip)}
                  onFocus={(event) => handleBarFocus(event, tip)}
                  onBlur={hideTip}
                >
                  <rect
                    x={x}
                    y={PAD_TOP}
                    width={barWidth}
                    height={PLOT_HEIGHT}
                    fill="transparent"
                  />
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={2}
                    fill={fill}
                  />
                  <text
                    x={Math.round(index * slot + slot / 2)}
                    y={CHART_HEIGHT - 4}
                    textAnchor="middle"
                    fill="var(--fg-subtle)"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                  >
                    {day.day}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="stats-block">
        <AnnualHeatmap
          sessions={sessions}
          liveElapsed={liveElapsed}
          onShowTip={showTip}
          onHideTip={hideTip}
        />
      </div>

      {tooltip && (
        <div
          ref={tipRef}
          className="tooltip"
          role="tooltip"
          style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
        >
          {tooltip.text}
        </div>
      )}
    </section>
  );
}
