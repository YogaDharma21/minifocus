import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { Palette, monoFontFamily, sansFontFamily } from '@/constants/theme';
import { useAppStore, type Session } from '@/lib/store';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const HEATMAP_WEEKS = 13;
const HEATMAP_DAYS = HEATMAP_WEEKS * 7;

function toLocalKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

function heatColor(minutes: number): string {
  if (minutes <= 0) return Palette.heatEmpty;
  if (minutes < 60) return Palette.heatLow;
  if (minutes < 120) return Palette.heatMed;
  if (minutes < 180) return Palette.heatHigh;
  return Palette.heatPeak;
}

function computeDailyMinutes(
  sessions: Session[],
  liveElapsedSeconds = 0,
  anchorDate: Date = new Date(),
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const session of sessions) {
    if (!session || !session.date || !Number.isFinite(session.duration)) continue;
    const parsed = new Date(session.date);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = toLocalKey(parsed);
    totals.set(key, (totals.get(key) ?? 0) + session.duration / 60);
  }
  if (liveElapsedSeconds > 0) {
    const todayKey = toLocalKey(anchorDate);
    totals.set(todayKey, (totals.get(todayKey) ?? 0) + liveElapsedSeconds / 60);
  }
  return totals;
}

function computeCurrentStreak(dailyMinutes: Map<string, number>, now: Date): number {
  const activeDates = Array.from(dailyMinutes.entries())
    .filter(([, mins]) => mins > 0)
    .map(([key]) => key)
    .sort();

  if (activeDates.length === 0) return 0;

  const todayKey = toLocalKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalKey(yesterday);
  const last = activeDates[activeDates.length - 1];

  if (last !== todayKey && last !== yesterdayKey) return 0;

  let streak = 1;
  for (let i = activeDates.length - 1; i > 0; i -= 1) {
    const [cy, cm, cd] = activeDates[i].split('-').map(Number);
    const [py, pm, pd] = activeDates[i - 1].split('-').map(Number);
    const curr = new Date(cy, cm - 1, cd);
    const prev = new Date(py, pm - 1, pd);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function StatsJournal() {
  const { sessions, timerState, timeLeft } = useAppStore();
  const [selectedTip, setSelectedTip] = useState<string | null>(null);
  const liveElapsed = timerState === 'FLOW' ? timeLeft : 0;
  const liveElapsedMinutes = Math.floor(liveElapsed / 60);

  const stats = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayKey = toLocalKey(today);
    const dailyMinutes = computeDailyMinutes(sessions, liveElapsedMinutes * 60, today);

    const minutesToday = Math.round(dailyMinutes.get(todayKey) ?? 0);
    const streakDays = computeCurrentStreak(dailyMinutes, today);

    const trendDays = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const key = toLocalKey(date);
      trendDays.push({
        key,
        day: DAY_LABELS[date.getDay()],
        min: Math.round(dailyMinutes.get(key) ?? 0),
        isToday: offset === 0,
      });
    }

    const heatmapCells = [];
    for (let i = 0; i < HEATMAP_DAYS; i += 1) {
      const daysAgo = HEATMAP_DAYS - 1 - i;
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
      const key = toLocalKey(date);
      const min = Math.round(dailyMinutes.get(key) ?? 0);
      heatmapCells.push({
        key,
        daysAgo,
        min,
        tip: daysAgo === 0 ? `Today ${formatDuration(min)}` : `${daysAgo}d ago ${formatDuration(min)}`,
      });
    }

    return { minutesToday, streakDays, trendDays, heatmapCells };
  }, [sessions, liveElapsedMinutes]);

  const maxMinutes = Math.max(60, ...stats.trendDays.map((item) => item.min));
  const chartW = 350;
  const chartH = 104;
  const padT = 8;
  const padB = 24;
  const plotH = chartH - padT - padB;
  const slot = chartW / 7;
  const barW = Math.round(slot * 0.42);

  const cell = 10;
  const gap = 3;
  const step = cell + gap;
  const heatW = HEATMAP_WEEKS * step - gap;
  const heatH = 7 * step - gap;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.summary}>
        <View>
          <Text style={styles.statNum}>{formatDuration(stats.minutesToday)}</Text>
          <Text style={styles.statLabel}>Today</Text>
        </View>
        <View>
          <Text style={styles.statNum}>
            {stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}
          </Text>
          <Text style={styles.statLabel}>Streak</Text>
        </View>
      </View>

      <View style={styles.block}>
        <Svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          width="100%"
          height={chartH}
          accessibilityRole="image"
          accessibilityLabel="Seven day focus strip"
        >
          {stats.trendDays.map((item, index) => {
            const barH = Math.max(
              item.min > 0 ? 3 : 2,
              Math.round((item.min / maxMinutes) * plotH),
            );
            const x = Math.round(index * slot + (slot - barW) / 2);
            const y = padT + plotH - barH;
            const fill = item.isToday
              ? Palette.signal
              : item.min > 0
                ? Palette.pigment
                : Palette.active;

            return (
              <G
                key={item.key}
                onPress={() => setSelectedTip(`${item.day} ${formatDuration(item.min)}`)}
              >
                <Rect x={x} y={padT} width={barW} height={plotH} fill="transparent" />
                <Rect x={x} y={y} width={barW} height={barH} rx={2} fill={fill} />
                <SvgText
                  x={Math.round(index * slot + slot / 2)}
                  y={chartH - 4}
                  textAnchor="middle"
                  fill={Palette.subtleText}
                  fontSize={11}
                  fontFamily={sansFontFamily}
                >
                  {item.day}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>

      <View style={styles.heatmapBlock}>
        <Svg
          viewBox={`0 0 ${heatW} ${heatH}`}
          width="100%"
          style={{ aspectRatio: heatW / heatH }}
          accessibilityRole="image"
          accessibilityLabel="Thirteen week focus heatmap"
        >
          {stats.heatmapCells.map((cellData, index) => {
            const x = Math.floor(index / 7) * step;
            const y = (index % 7) * step;
            return (
              <Rect
                key={cellData.key}
                x={x}
                y={y}
                width={cell}
                height={cell}
                rx={2}
                fill={heatColor(cellData.min)}
                onPress={() => setSelectedTip(cellData.tip)}
              />
            );
          })}
        </Svg>

        <View style={styles.legendFooter}>
          <Text style={styles.tipText} numberOfLines={1}>
            {selectedTip ?? ''}
          </Text>
          <View style={styles.legend}>
            <Text style={styles.legendText}>Less</Text>
            <View style={[styles.swatch, { backgroundColor: Palette.heatEmpty }]} />
            <View style={[styles.swatch, { backgroundColor: Palette.heatLow }]} />
            <View style={[styles.swatch, { backgroundColor: Palette.heatHigh }]} />
            <View style={[styles.swatch, { backgroundColor: Palette.heatPeak }]} />
            <Text style={styles.legendText}>More</Text>
          </View>
        </View>

        {selectedTip ? (
          <Pressable
            onPress={() => setSelectedTip(null)}
            accessibilityRole="button"
            accessibilityLabel="Clear selection"
            style={styles.clearTipBtn}
          >
            <Text style={styles.legendText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 28,
    backgroundColor: Palette.background,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 36,
    flexWrap: 'wrap',
    paddingBottom: 32,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  statNum: {
    fontFamily: monoFontFamily,
    fontSize: 28,
    fontWeight: '300',
    letterSpacing: -0.8,
    lineHeight: 32,
    color: Palette.text,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: sansFontFamily,
    fontSize: 12,
    color: Palette.subtleText,
    marginTop: 6,
  },
  block: {
    paddingVertical: 28,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  heatmapBlock: {
    paddingTop: 28,
  },
  legendFooter: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  tipText: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    color: Palette.mutedText,
    flex: 1,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  legendText: {
    fontFamily: sansFontFamily,
    fontSize: 11,
    color: Palette.subtleText,
  },
  swatch: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  clearTipBtn: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingRight: 12,
  },
});
