"use client";

import React from "react";
import { useWidth } from "./ui";

/** Distinct slice colours for donut charts (dashboard, expenses). */
export const chartPalette = ["#00A699", "#E8452C", "#F2994A", "#6C4CD8", "#3F7DD8", "#4CAF7A", "#E9B949", "#E06AA6", "#9AA0A6"];

export interface DonutSlice {
  label: string;
  value: number;
  color?: string;
}

/** Slice colour by position (keeps chart, legend and tables in step). */
export const colorAt = (i: number) => chartPalette[i % (chartPalette.length - 1)];

/** A donut with a total in the middle and a legend with each share. */
export function DonutChart({ slices, centerValue, centerLabel, size = 150, maxLegend = 7, showLegend = true }: { slices: DonutSlice[]; centerValue: string; centerLabel: string; size?: number; maxLegend?: number; showLegend?: boolean }) {
  const width = useWidth();
  let shown = slices.filter((s) => s.value > 0).map((s, i) => ({ ...s, color: s.color ?? colorAt(i) }));
  if (shown.length > maxLegend) {
    const head = shown.slice(0, maxLegend - 1);
    const rest = shown.slice(maxLegend - 1);
    shown = [...head, { label: `Other ${rest.length} ${rest.length === 1 ? "item" : "items"}`, value: rest.reduce((s, x) => s + x.value, 0), color: chartPalette[chartPalette.length - 1] }];
  }
  const total = shown.reduce((s, x) => s + x.value, 0);
  const pct = (v: number) => {
    if (total <= 0) return "0%";
    const p = (v / total) * 100;
    return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
  };
  const stroke = size * 0.16;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const arcs: React.ReactNode[] = [];
  if (total <= 0) {
    arcs.push(<circle key="empty" cx={c} cy={c} r={r} fill="none" stroke="var(--sage)" strokeWidth={stroke} />);
  } else {
    let start = -Math.PI / 2;
    const gap = shown.length > 1 ? 0.025 : 0;
    shown.forEach((s, i) => {
      const sweep = (s.value / total) * Math.PI * 2;
      const a0 = start + gap / 2;
      const a1 = a0 + Math.max(0.001, sweep - gap);
      if (sweep >= Math.PI * 2 - 0.0001) {
        arcs.push(<circle key={i} cx={c} cy={c} r={r} fill="none" stroke={s.color} strokeWidth={stroke} />);
      } else {
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const d = `M ${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`;
        arcs.push(<path key={i} d={d} fill="none" stroke={s.color} strokeWidth={stroke} />);
      }
      start += sweep;
    });
  }
  const donut = (
    <div style={{ width: size, height: size, position: "relative", flexShrink: 0 }}>
      <svg width={size} height={size}>
        {arcs}
      </svg>
      <div className="col" style={{ position: "absolute", inset: size * 0.2, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ fontFamily: "var(--font-display)", letterSpacing: "-0.035em", fontSize: 20, fontWeight: 600, whiteSpace: "nowrap", maxWidth: "100%", overflow: "hidden" }}>{centerValue}</div>
        <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{centerLabel}</div>
      </div>
    </div>
  );
  if (!showLegend) return donut;
  const legend = (
    <div className="col grow">
      {shown.map((s, i) => (
        <div key={i} className="row" style={{ padding: "3px 0", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color, flexShrink: 0 }} />
          <span className="grow ellipsis" style={{ fontSize: 13 }}>
            {s.label}
          </span>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>{pct(s.value)}</span>
        </div>
      ))}
    </div>
  );
  if (width < 520)
    return (
      <div className="col" style={{ gap: 12 }}>
        <div className="center">{donut}</div>
        {legend}
      </div>
    );
  return (
    <div className="row" style={{ gap: 20 }}>
      {donut}
      {legend}
    </div>
  );
}
