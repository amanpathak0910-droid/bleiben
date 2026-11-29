"use client";

import React, { useState } from "react";
import { Button, IconButton } from "@/components/ui";
import type { useApp } from "@/components/app-provider";

type App = ReturnType<typeof useApp>;

/** Guests for a search or a stay: adults (14+), children (2–13), infants, pets. */
export interface GuestCount {
  adults: number;
  children: number;
  infants: number;
  pets: number;
}
export const defaultGuests: GuestCount = { adults: 1, children: 0, infants: 0, pets: 0 };

/** Who counts against a room's capacity (infants and pets don't). */
export const guestTotal = (g: GuestCount) => g.adults + g.children;
export function guestLabel(g: GuestCount) {
  const t = guestTotal(g);
  return [`${t} guest${t === 1 ? "" : "s"}`, ...(g.infants > 0 ? [`${g.infants} infant${g.infants === 1 ? "" : "s"}`] : []), ...(g.pets > 0 ? [`${g.pets} pet${g.pets === 1 ? "" : "s"}`] : [])].join(", ");
}
/** Only what differs from the default (1 adult), to keep links short. */
export function guestQuery(g: GuestCount): Record<string, string> {
  return {
    ...(g.adults !== 1 ? { adults: String(g.adults) } : {}),
    ...(g.children > 0 ? { children: String(g.children) } : {}),
    ...(g.infants > 0 ? { infants: String(g.infants) } : {}),
    ...(g.pets > 0 ? { pets: String(g.pets) } : {}),
  };
}
export function guestsFromQuery(q: URLSearchParams): GuestCount {
  const n = (k: string, d: number, min: number) => {
    const v = parseInt(q.get(k) ?? "");
    return Math.min(30, Math.max(min, isNaN(v) ? d : v));
  };
  return { adults: n("adults", 1, 1), children: n("children", 0, 0), infants: n("infants", 0, 0), pets: n("pets", 0, 0) };
}

/** Guests popover: −/+ steppers. */
export function pickGuests(app: App, initial: GuestCount, max?: number | null) {
  return app.openDialog<GuestCount>((close) => <GuestDialog initial={initial} max={max ?? null} close={close} />, { width: 408 });
}

function GuestDialog({ initial, max, close }: { initial: GuestCount; max: number | null; close: (g?: GuestCount) => void }) {
  const [g, setG] = useState(initial);
  const full = max != null && g.adults + g.children >= max;
  const row = (title: string, sub: string, key: keyof GuestCount, min: number, canAdd: boolean) => (
    <div className="row" style={{ padding: "10px 0" }}>
      <div className="grow">
        <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
        <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{sub}</div>
      </div>
      <IconButton id={`${key}-minus`} icon="remove_circle" disabled={g[key] <= min} onClick={() => setG({ ...g, [key]: g[key] - 1 })} />
      <span style={{ width: 26, textAlign: "center", fontWeight: 600 }}>{g[key]}</span>
      <IconButton id={`${key}-plus`} icon="add_circle" disabled={!canAdd} onClick={() => setG({ ...g, [key]: g[key] + 1 })} />
    </div>
  );
  return (
    <>
      <div className="dialog-title">Guests</div>
      <div className="dialog-body">
        {row("Adults", "Age 14 or above", "adults", 1, !full)}
        {row("Children", "Ages 2–13", "children", 0, !full)}
        {row("Infants", "Under 2 years", "infants", 0, g.infants < 10)}
        {row("Pets", "Bringing a pet?", "pets", 0, g.pets < 5)}
        {max != null ? <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{`This stay takes up to ${max} guests (infants and pets not counted).`}</div> : null}
      </div>
      <div className="dialog-actions">
        <Button kind="text" onClick={() => close()}>
          Cancel
        </Button>
        <Button id="guests-apply" onClick={() => close(g)} style={{ minWidth: 100 }}>
          Apply
        </Button>
      </div>
    </>
  );
}
