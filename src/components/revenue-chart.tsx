"use client";

import React, { useState } from "react";
import { formatCurrency } from "@/lib/metrics";
import type { Currency, MonthlyRevenuePoint } from "@/lib/types";

interface RevenueChartProps {
  data: MonthlyRevenuePoint[];
  currency: Currency;
}

export function RevenueChart({ data, currency }: RevenueChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-fg-muted">
        Sin datos de ingresos disponibles para este workspace.
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;

  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const values = data.map((d) => d.mrr);
  const maxVal = Math.max(...values, 1);
  const minVal = Math.min(...values, 0);
  const ceiling = maxVal * 1.12;
  const floor = Math.max(0, minVal * 0.7);
  const range = Math.max(ceiling - floor, 1);

  const stepX = data.length > 1 ? chartW / (data.length - 1) : chartW / 2;

  const points = data.map((point, index) => {
    const x = padLeft + (data.length > 1 ? index * stepX : chartW / 2);
    const y = padTop + chartH - ((point.mrr - floor) / range) * chartH;
    return { x, y, point };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const first = points[0];
  const last = points[points.length - 1];
  const areaPath =
    first && last
      ? `${linePath} L ${last.x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${first.x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : "";

  const ticks = [0, 0.5, 1].map((ratio) => {
    const val = floor + range * ratio;
    const y = padTop + chartH - chartH * ratio;
    return { val, y };
  });

  const activePoint =
    hoveredIndex !== null ? points[hoveredIndex] ?? null : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
        <span>Evolución mensual de MRR ({currency})</span>
        {activePoint ? (
          <span className="font-medium text-fg tabular-nums">
            {activePoint.point.label}:{" "}
            {formatCurrency(activePoint.point.mrr, currency)} · Nuevo:{" "}
            {formatCurrency(activePoint.point.newMrr, currency)} · Churn:{" "}
            {formatCurrency(activePoint.point.churnedMrr, currency)}
          </span>
        ) : (
          <span>Pasa el cursor sobre un mes para ver el desglose</span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full min-w-[440px]"
          role="img"
          aria-label="Gráfica de ingresos mensuales recurrentes"
        >
          <defs>
            <linearGradient id="mrrAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {ticks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-fg-muted text-[10px] tabular-nums"
              >
                {formatCurrency(Math.round(tick.val), currency)}
              </text>
            </g>
          ))}

          {areaPath && (
            <path
              d={areaPath}
              className="text-sky-600 dark:text-sky-400"
              fill="url(#mrrAreaGrad)"
            />
          )}

          <path
            d={linePath}
            fill="none"
            className="stroke-sky-600 dark:stroke-sky-400"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((p, index) => {
            const isActive = hoveredIndex === index;
            return (
              <g
                key={p.point.month}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={14}
                  fill="transparent"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 5.5 : 3.5}
                  className="fill-surface stroke-sky-600 dark:stroke-sky-400"
                  strokeWidth={2.5}
                />
                <text
                  x={p.x}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[11px] ${isActive ? "fill-fg font-semibold" : "fill-fg-muted"}`}
                >
                  {p.point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
