"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactINR, formatDate } from "@/lib/utils";

export interface SeriesPoint {
  date: string;
  value: number;
}

export function PerformanceLine({
  data,
  height = 280,
  color = "#6366f1",
}: {
  data: SeriesPoint[];
  height?: number;
  color?: string;
}) {
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        No history yet — snapshots build over time
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.35} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis
          dataKey="date"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(d) => formatDate(d, { month: "short", year: "2-digit" })}
        />
        <YAxis
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={60}
          tickFormatter={(v) => formatCompactINR(v)}
        />
        <Tooltip
          formatter={(v: number) => formatCompactINR(v)}
          labelFormatter={(d) => formatDate(d as string)}
          contentStyle={{
            background: "hsl(var(--popover))",
            border: "1px solid hsl(var(--border))",
            borderRadius: 8,
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          fill="url(#perfFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
