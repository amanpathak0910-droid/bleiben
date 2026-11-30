"use client";

import React, { useState } from "react";
import { addMonths, DateRange, day, daysBetween, daysInMonth, fmtLong, MONTHS, sameDay, weekday } from "@/lib/dates";
import { Button, Icon, IconButton, useWidth } from "./ui";
import type { useApp } from "./app-provider";

type App = ReturnType<typeof useApp>;

/**
 * One date picker for the whole product (port of core/util/date_range.dart):
 * a compact dialog about half the screen wide, two months side by side,
 * check-in / check-out boxes and a night count.
 */
export function pickDateRange(
  app: App,
  o: {
    initial?: DateRange | null;
    firstDate: Date;
    lastDate: Date;
    help?: string;
    startLabel?: string;
    endLabel?: string;
    save?: string;
    /** Stays need at least one night (check-out after check-in). */
    requireNights?: boolean;
  },
): Promise<DateRange | undefined> {
  return app.openDialog<DateRange>(
    (close) => (
      <PickerDialog
        range
        initialStart={o.initial?.start}
        initialEnd={o.initial?.end}
        firstDate={o.firstDate}
        lastDate={o.lastDate}
        help={o.help ?? "Select dates"}
        startLabel={o.startLabel ?? "From"}
        endLabel={o.endLabel ?? "To"}
        save={o.save ?? "Apply"}
        requireNights={o.requireNights ?? false}
        close={close}
      />
    ),
    { bare: true, white: true, width: "fit-content", style: { borderRadius: 18 } },
  );
}

/** Single date, same look as [pickDateRange]. */
export async function pickDate(app: App, o: { initial?: Date | null; firstDate: Date; lastDate: Date; help?: string; save?: string }): Promise<Date | undefined> {
  const r = await app.openDialog<DateRange>(
    (close) => (
      <PickerDialog range={false} initialStart={o.initial ?? undefined} firstDate={o.firstDate} lastDate={o.lastDate} help={o.help ?? "Select a date"} startLabel="Date" endLabel="" save={o.save ?? "Apply"} requireNights={false} close={close} />
    ),
    { bare: true, white: true, width: "fit-content", style: { borderRadius: 18 } },
  );
  return r?.start;
}

const WD = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function PickerDialog(p: {
  range: boolean;
  initialStart?: Date;
  initialEnd?: Date;
  firstDate: Date;
  lastDate: Date;
  help: string;
  startLabel: string;
  endLabel: string;
  save: string;
  requireNights: boolean;
  close: (v?: DateRange) => void;
}) {
  const first = day(p.firstDate);
  const last = day(p.lastDate);
  const clamp = (d?: Date) => (d == null ? null : day(d) < first ? first : day(d) > last ? last : day(d));
  const [start, setStart] = useState<Date | null>(() => clamp(p.initialStart));
  const [end, setEnd] = useState<Date | null>(() => {
    const s = clamp(p.initialStart);
    const e = p.range ? clamp(p.initialEnd) : null;
    return s && e && e < s ? null : e;
  });
  const [hover, setHover] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date>(() => {
    const now = day(new Date());
    const anchor = clamp(p.initialStart) ?? (now < first ? first : now > last ? last : now);
    return new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  });
  const screen = useWidth();
  const width = Math.min(760, Math.max(340, screen * 0.5));
  const two = p.range && width >= 640;
  const shown = two ? 2 : 1;
  const firstMonth = new Date(first.getFullYear(), first.getMonth(), 1);
  const lastMonth = new Date(last.getFullYear(), last.getMonth(), 1);
  const canPrev = addMonths(month, -1) >= firstMonth;
  const canNext = addMonths(month, shown) <= lastMonth;
  const enabled = (d: Date) => d >= first && d <= last;

  const tap = (d: Date) => {
    if (!p.range) {
      setStart(d);
      return;
    }
    if (start == null || end != null) {
      setStart(d);
      setEnd(null);
    } else if (d < start) {
      setStart(d);
    } else if (sameDay(d, start) && p.requireNights) {
      // Same day can't be check-out; keep waiting for a later date.
    } else {
      setEnd(d);
    }
  };
  const complete = p.range ? start != null && end != null && (!p.requireNights || end > start) : start != null;
  const nights = start && end ? daysBetween(start, end) : 0;

  const box = (label: string, d: Date | null, active: boolean) => (
    <div
      className="grow"
      style={{
        padding: "8px 12px",
        background: active ? "rgba(230,235,223,.45)" : "var(--paper)",
        border: `${active ? 1.4 : 1}px solid ${active ? "var(--forest)" : "var(--border)"}`,
        borderRadius: 10,
      }}
    >
      <div style={{ fontSize: 10.5, letterSpacing: 0.6, fontWeight: 700, color: "var(--muted)" }}>{label.toUpperCase()}</div>
      <div style={{ fontSize: 14.5, fontWeight: 600, color: d ? "var(--ink)" : "var(--hint)", marginTop: 2 }}>{d ? fmtLong(d) : "Select date"}</div>
    </div>
  );

  const years: number[] = [];
  for (let y = first.getFullYear(); y <= last.getFullYear(); y++) years.push(y);

  const monthView = (m: Date, isFirst: boolean, isLast: boolean) => {
    const days = daysInMonth(m.getFullYear(), m.getMonth());
    const lead = weekday(new Date(m.getFullYear(), m.getMonth(), 1)) - 1;
    const t = day(new Date());
    const rows: React.ReactNode[] = [];
    for (let row = 0; row < 6; row++) {
      if (row * 7 - lead >= days) break;
      const cells: React.ReactNode[] = [];
      for (let col = 0; col < 7; col++) {
        const n = row * 7 + col - lead + 1;
        if (n < 1 || n > days) {
          cells.push(<div key={col} className="grow" style={{ height: 40 }} />);
          continue;
        }
        const d = new Date(m.getFullYear(), m.getMonth(), n);
        const en = enabled(d);
        const isStart = sameDay(start, d);
        const e = end ?? (p.range && start && hover && hover > start ? hover : null);
        const isEnd = p.range && sameDay(e, d);
        const inRange = p.range && start && e && d > start && d < e;
        const edge = isStart || isEnd;
        const band = p.range && start && e && (inRange || (isStart && !sameDay(e, start)) || (isEnd && !sameDay(e, start)));
        const key = `cal-day-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
        cells.push(
          <div
            key={col}
            className="grow"
            style={{ height: 40, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}
            onMouseEnter={() => {
              if (p.range && start && !end) setHover(d);
            }}
          >
            {band ? (
              <div style={{ position: "absolute", top: 4, bottom: 4, left: isStart ? "50%" : 0, right: isEnd ? "50%" : 0, background: `rgba(230,235,223,${end == null ? 0.4 : 0.75})` }} />
            ) : null}
            <button
              type="button"
              data-key={key}
              disabled={!en}
              onClick={() => tap(d)}
              style={{
                position: "relative",
                width: 36,
                height: 36,
                borderRadius: "50%",
                border: !edge && sameDay(d, t) ? "1px solid var(--forest)" : "none",
                background: edge ? "var(--forest)" : "transparent",
                color: edge ? "#fff" : en ? "var(--ink)" : "rgba(154,163,150,.6)",
                fontWeight: edge || sameDay(d, t) ? 700 : 500,
                fontSize: 13.5,
                textDecoration: en ? undefined : "line-through",
                cursor: en ? "pointer" : "default",
              }}
            >
              {n}
            </button>
          </div>,
        );
      }
      rows.push(
        <div key={row} className="row">
          {cells}
        </div>,
      );
    }
    return (
      <div className="grow col">
        <div className="row" style={{ height: 40 }}>
          {isFirst ? <IconButton icon="chevron_left" title="Previous month" small disabled={!canPrev} onClick={() => setMonth(addMonths(month, -1))} /> : <div style={{ width: 32 }} />}
          <div className="grow row" style={{ justifyContent: "center", gap: 4, fontSize: 15, fontWeight: 700 }}>
            <span>{MONTHS[m.getMonth()]}</span>
            {isFirst && years.length > 1 ? (
              <select
                aria-label="Choose year"
                value={m.getFullYear()}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  let nm = new Date(y, month.getMonth(), 1);
                  if (nm < firstMonth) nm = firstMonth;
                  if (nm > lastMonth) nm = lastMonth;
                  setMonth(nm);
                }}
                style={{ border: "none", background: "transparent", fontWeight: 700, fontSize: 15, cursor: "pointer" }}
              >
                {[...years].reverse().map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            ) : (
              <span>{m.getFullYear()}</span>
            )}
          </div>
          {isLast ? <IconButton icon="chevron_right" title="Next month" small disabled={!canNext} onClick={() => setMonth(addMonths(month, 1))} /> : <div style={{ width: 32 }} />}
        </div>
        <div className="row" style={{ marginTop: 4, marginBottom: 4 }}>
          {WD.map((w) => (
            <div key={w} className="grow" style={{ textAlign: "center", fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              {w}
            </div>
          ))}
        </div>
        {rows}
      </div>
    );
  };

  const summary = !p.range
    ? start == null
      ? "Pick a date"
      : fmtLong(start)
    : start == null
      ? "Pick the first date"
      : end == null
        ? "Now pick the last date"
        : p.requireNights
          ? `${nights} night${nights === 1 ? "" : "s"}`
          : `${nights + 1} day${nights === 0 ? "" : "s"}`;

  return (
    <div style={{ width: two ? width : Math.min(420, Math.max(340, width)), maxWidth: "calc(100vw - 32px)" }}>
      <div style={{ padding: "14px 8px 14px 20px" }}>
        <div className="row">
          <div className="grow" style={{ fontSize: 16, fontWeight: 700 }}>
            {p.help}
          </div>
          <IconButton icon="close" title="Close" small onClick={() => p.close()} />
        </div>
        <div className="row" style={{ marginTop: 8, paddingRight: 12 }}>
          {box(p.startLabel, start, p.range ? start == null || end != null : true)}
          {p.range ? (
            <>
              <Icon name="arrow_forward" size={18} color="var(--muted)" style={{ margin: "0 8px" }} />
              {box(p.endLabel, end, start != null && end == null)}
            </>
          ) : null}
        </div>
      </div>
      <hr className="divider" />
      <div className="row" style={{ padding: "12px 16px 4px", gap: 24, alignItems: "flex-start" }} onMouseLeave={() => setHover(null)}>
        {Array.from({ length: shown }, (_, i) => (
          <React.Fragment key={i}>{monthView(addMonths(month, i), i === 0, i === shown - 1)}</React.Fragment>
        ))}
      </div>
      <hr className="divider" />
      <div className="row" style={{ padding: "10px 16px 12px", gap: 8 }}>
        <Button
          kind="text"
          disabled={start == null}
          onClick={() => {
            setStart(null);
            setEnd(null);
            setHover(null);
          }}
        >
          Clear
        </Button>
        <div className="grow" id="picker-summary" style={{ fontSize: 13.5, color: "var(--muted)", fontWeight: 600 }}>
          {summary}
        </div>
        <Button kind="text" onClick={() => p.close()}>
          Cancel
        </Button>
        <Button id="picker-apply" disabled={!complete} style={{ minWidth: 96, minHeight: 42 }} onClick={() => p.close({ start: start!, end: p.range ? end! : start! })}>
          {p.save}
        </Button>
      </div>
    </div>
  );
}
