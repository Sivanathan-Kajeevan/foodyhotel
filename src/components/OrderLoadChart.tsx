import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts';
import { Clock, TrendingUp } from 'lucide-react';
import { Order } from '../types/foody';

interface OrderLoadChartProps {
  orders: Order[];
}

type ChartViewMode = 'hourly' | 'daily';

interface HourlyPoint {
  hourIndex: number;
  label: string;
  windowLabel: string;
  orders: number;
  items: number;
}

interface DailyPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  orders: number;
  items: number;
  peakHourOrders: number;
  peakHourLabel: string;
}

function formatHourShort(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

function formatHourWindow(hour: number): string {
  const start = formatHourShort(hour);
  const end = formatHourShort((hour + 1) % 24);
  return `${start} – ${end}`;
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: any;
  }>;
  label?: string;
  mode: ChartViewMode;
}

const LoadTooltip: React.FC<CustomTooltipProps> = ({ active, payload, mode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-stone-900 text-white px-3.5 py-2.5 rounded-xl border border-stone-700 shadow-lg text-xs space-y-1.5 min-w-[175px]">
      <div className="font-semibold text-amber-300 border-b border-stone-800 pb-1">
        {mode === 'hourly' ? row.windowLabel : row.fullDate}
      </div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="text-stone-300 flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full inline-block shrink-0"
                style={{ backgroundColor: entry.color || '#f59e0b' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-bold tabular-nums text-white">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
        {mode === 'daily' && (
          <>
            <div className="flex items-center justify-between gap-4 pt-1 border-t border-stone-800 text-stone-300">
              <span>Dishes</span>
              <span className="font-mono font-bold tabular-nums text-white">{row.items}</span>
            </div>
            {row.orders > 0 && (
              <div className="flex items-center justify-between gap-4 text-stone-400">
                <span>Peak Hour</span>
                <span className="font-mono text-amber-300">{row.peakHourLabel}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const OrderLoadChart: React.FC<OrderLoadChartProps> = ({ orders }) => {
  const [viewMode, setViewMode] = useState<ChartViewMode>('hourly');

  const {
    hourlyData,
    dailyData,
    totalOrders7d,
    totalItems7d,
    peakHour,
    busiestDay,
    loadLevel,
  } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysStart = new Date(startOfToday);
    sevenDaysStart.setDate(startOfToday.getDate() - 6);

    const recentOrders = orders.filter((o) => {
      if (o.status === 'Cancelled') return false;
      const created = new Date(o.createdAt);
      if (isNaN(created.getTime())) return false;
      return created >= sevenDaysStart;
    });

    // Build 24-hour buckets for Peak Ordering Times across past 7 days
    const hourBuckets: HourlyPoint[] = Array.from({ length: 24 }, (_, hour) => ({
      hourIndex: hour,
      label: formatHourShort(hour),
      windowLabel: formatHourWindow(hour),
      orders: 0,
      items: 0,
    }));

    // Build rolling 7-day calendar buckets
    const dayMap = new Map<
      string,
      DailyPoint & { hourlyCounts: Record<number, number> }
    >();
    const dayKeys: string[] = [];

    for (let i = 0; i < 7; i++) {
      const dt = new Date(sevenDaysStart);
      dt.setDate(sevenDaysStart.getDate() + i);
      const key = getLocalDateKey(dt);
      dayKeys.push(key);
      const isToday = i === 6;
      const shortDay = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const shortMonthDay = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dayMap.set(key, {
        dateKey: key,
        label: isToday ? 'Today' : `${shortDay} ${dt.getDate()}`,
        fullDate: `${shortDay}, ${shortMonthDay}`,
        orders: 0,
        items: 0,
        peakHourOrders: 0,
        peakHourLabel: '—',
        hourlyCounts: {},
      });
    }

    let totalItems = 0;

    recentOrders.forEach((order) => {
      const created = new Date(order.createdAt);
      const hour = created.getHours();
      const dateKey = getLocalDateKey(created);
      const dishCount = (order.items || []).reduce((sum, it) => sum + (it.quantity || 1), 0);
      totalItems += dishCount;

      if (hourBuckets[hour]) {
        hourBuckets[hour].orders += 1;
        hourBuckets[hour].items += dishCount;
      }

      const dayEntry = dayMap.get(dateKey);
      if (dayEntry) {
        dayEntry.orders += 1;
        dayEntry.items += dishCount;
        dayEntry.hourlyCounts[hour] = (dayEntry.hourlyCounts[hour] || 0) + 1;
      }
    });

    const dailyList: DailyPoint[] = dayKeys.map((key) => {
      const entry = dayMap.get(key)!;
      let maxHourCount = 0;
      let maxHour = -1;
      Object.entries(entry.hourlyCounts).forEach(([hStr, count]) => {
        if (count > maxHourCount) {
          maxHourCount = count;
          maxHour = Number(hStr);
        }
      });
      return {
        dateKey: entry.dateKey,
        label: entry.label,
        fullDate: entry.fullDate,
        orders: entry.orders,
        items: entry.items,
        peakHourOrders: maxHourCount,
        peakHourLabel: maxHour >= 0 ? formatHourWindow(maxHour) : '—',
      };
    });

    let bestHour: HourlyPoint | null = null;
    hourBuckets.forEach((pt) => {
      if (pt.orders > 0 && (!bestHour || pt.orders > bestHour.orders || (pt.orders === bestHour.orders && pt.items > bestHour.items))) {
        bestHour = pt;
      }
    });

    let bestDay: DailyPoint | null = null;
    dailyList.forEach((pt) => {
      if (pt.orders > 0 && (!bestDay || pt.orders > bestDay.orders)) {
        bestDay = pt;
      }
    });

    // Assess recent active kitchen concurrency (or peak hourly intensity)
    const activeOrdersCount = orders.filter(
      (o) => o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing'
    ).length;
    const statusLabel =
      activeOrdersCount >= 8
        ? 'High active load'
        : activeOrdersCount >= 4
        ? 'Moderate active load'
        : activeOrdersCount > 0
        ? 'Light active load'
        : recentOrders.length > 0
        ? 'Normal'
        : 'Idle';

    return {
      hourlyData: hourBuckets,
      dailyData: dailyList,
      totalOrders7d: recentOrders.length,
      totalItems7d: totalItems,
      peakHour: bestHour as HourlyPoint | null,
      busiestDay: bestDay as DailyPoint | null,
      loadLevel: statusLabel,
    };
  }, [orders]);

  return (
    <section
      aria-label="7-day order frequency and peak hours chart"
      className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-2xs space-y-5"
    >
      {/* Header & Interactive View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-stone-900">
            Order Frequency &amp; Peak Kitchen Load
          </h3>
          <p className="text-xs text-stone-500 mt-0.5 flex flex-wrap items-center gap-1.5">
            <span>Rolling 7-day window</span>
            <span aria-hidden="true">·</span>
            <span>{loadLevel}</span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chart view mode"
          className="inline-flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200/80 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'hourly'}
            onClick={() => setViewMode('hourly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'hourly'
                ? 'bg-white text-stone-900 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Peak Ordering Times</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'daily'}
            onClick={() => setViewMode('daily')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'daily'
                ? 'bg-white text-stone-900 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
            <span>7-Day Frequency</span>
          </button>
        </div>
      </div>

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-stone-100">
        <div>
          <span className="text-xs text-stone-500 font-medium block">7-Day Order Volume</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-display text-xl font-black text-stone-900 tabular-nums">
              {totalOrders7d}
            </span>
            <span className="text-xs text-stone-500 font-mono tabular-nums">
              orders · {totalItems7d} dishes
            </span>
          </div>
        </div>

        <div>
          <span className="text-xs text-stone-500 font-medium block">Peak Ordering Window</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-display text-xl font-black text-amber-600 tabular-nums">
              {peakHour ? peakHour.windowLabel : 'No data yet'}
            </span>
            {peakHour && (
              <span className="text-xs text-stone-500 font-mono tabular-nums">
                ({peakHour.orders} {peakHour.orders === 1 ? 'order' : 'orders'})
              </span>
            )}
          </div>
        </div>

        <div>
          <span className="text-xs text-stone-500 font-medium block">Busiest Day</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-display text-xl font-black text-stone-900 tabular-nums">
              {busiestDay ? busiestDay.fullDate : '—'}
            </span>
            {busiestDay && (
              <span className="text-xs text-stone-500 font-mono tabular-nums">
                ({busiestDay.orders} {busiestDay.orders === 1 ? 'order' : 'orders'})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Recharts Line Chart */}
      <div className="w-full h-[270px] min-w-0 relative">
        <ResponsiveContainer width="100%" height={270}>
          {viewMode === 'hourly' ? (
            <LineChart data={hourlyData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
              <XAxis
                dataKey="label"
                interval={2}
                tick={{ fontSize: 11, fill: '#78716c' }}
                axisLine={{ stroke: '#e7e5e4' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="orders"
                allowDecimals={false}
                domain={[0, (max: number) => Math.max(4, max + 1)]}
                tick={{ fontSize: 11, fill: '#78716c' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="items"
                orientation="right"
                allowDecimals={false}
                domain={[0, (max: number) => Math.max(4, max + 2)]}
                tick={{ fontSize: 11, fill: '#0f766e' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<LoadTooltip mode="hourly" />} />
              <Legend
                verticalAlign="top"
                align="right"
                height={28}
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', color: '#44403c' }}
              />
              {peakHour && (
                <ReferenceLine
                  yAxisId="orders"
                  x={peakHour.label}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Peak',
                    position: 'top',
                    fill: '#b45309',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
              )}
              <Line
                yAxisId="orders"
                type="monotone"
                dataKey="orders"
                name="Orders Count"
                stroke="#d97706"
                strokeWidth={2.5}
                dot={{ r: 2.5, fill: '#d97706', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#b45309', stroke: '#fff', strokeWidth: 2 }}
              />
              <Line
                yAxisId="items"
                type="monotone"
                dataKey="items"
                name="Dishes Prepared"
                stroke="#0f766e"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4, fill: '#0f766e', stroke: '#fff', strokeWidth: 2 }}
              />
            </LineChart>
          ) : (
            <LineChart data={dailyData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#78716c' }}
                axisLine={{ stroke: '#e7e5e4' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                domain={[0, (max: number) => Math.max(4, max + 1)]}
                tick={{ fontSize: 11, fill: '#78716c' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<LoadTooltip mode="daily" />} />
              <Legend
                verticalAlign="top"
                align="right"
                height={28}
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', color: '#44403c' }}
              />
              <Line
                type="monotone"
                dataKey="orders"
                name="Daily Orders"
                stroke="#d97706"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#d97706', strokeWidth: 0 }}
                activeDot={{ r: 5.5, fill: '#b45309', stroke: '#fff', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="peakHourOrders"
                name="Peak Hour Load"
                stroke="#1c1917"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 2.5, fill: '#1c1917', strokeWidth: 0 }}
                activeDot={{ r: 4.5, fill: '#1c1917', stroke: '#fff', strokeWidth: 2 }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {totalOrders7d === 0 && (
        <p className="text-xs text-stone-400 text-center pt-1">
          No orders recorded in the last 7 days yet — real-time order frequency and peak kitchen hours will appear here automatically as orders arrive.
        </p>
      )}
    </section>
  );
};
