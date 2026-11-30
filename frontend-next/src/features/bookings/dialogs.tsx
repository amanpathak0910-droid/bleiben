"use client";

import React, { ReactNode, useEffect, useRef, useState } from "react";
import { DialogTitle, useApp } from "@/components/app-provider";
import { pickDateRange } from "@/components/date-picker";
import { Button, Icon, IconButton, Loading, SelectField, SwitchTile, TextField } from "@/components/ui";
import { ApiException, Json } from "@/lib/api";
import type { Membership } from "@/lib/auth";
import { addDays, daysBetween, today, ymd } from "@/lib/dates";
import { filters, optionalEmail, optionalPhone, requiredName } from "@/lib/inputRules";
import { Booking, bookingIsOpen, BookingsApi, bookingSources, money, parseYmd, paymentMethods, prettyDate, RoomCatalogEntry, statusLabels } from "./api";

type App = ReturnType<typeof useApp>;

export const errorText = (e: unknown) => (e instanceof ApiException ? e.message : "Something went wrong. Try again.");

export function statusColors(status: string): [string, string] {
  switch (status) {
    case "confirmed":
    case "paid":
      return ["var(--success-soft)", "var(--success)"];
    case "checked_in":
    case "ongoing":
      return ["#DDE8F3", "#2F5C8A"];
    case "pending_payment":
    case "held":
    case "pending":
    case "partial":
    case "upcoming":
      return ["var(--warning-soft)", "var(--warning-ink)"];
    case "cancelled":
    case "expired":
    case "no_show":
      return ["var(--danger-soft)", "var(--danger)"];
    default:
      return ["var(--sage)", "var(--ink-soft)"];
  }
}

/** Coloured pill for a booking status. */
export function StatusPill({ status, label }: { status: string; label?: string }) {
  const [bg, fg] = statusColors(status);
  return (
    <span className="status-pill" style={{ background: bg, color: fg, fontSize: 12.5 }}>
      {label ?? statusLabels[status] ?? status}
    </span>
  );
}

/** Width of the right-hand side sheet: half the screen (≥520 px; full width on phones). */
export function sideSheetWidth(width?: number): number {
  const w = window.innerWidth;
  const want = width ?? (w / 2 < 520 ? 520 : w / 2);
  return w < want + 40 ? w : want;
}

/** Create Booking (calendar selection or Reservations button). */
export function showCreateBookingDialog(app: App, o: { api: BookingsApi; roomId?: number | null; checkIn?: string | null; checkOut?: string | null }): Promise<Booking | undefined> {
  return app.openDialog<Booking>((close) => <CreateBookingDialog {...o} close={close} />, { width: 600, dismissible: true });
}

function Counter({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (v: number) => void }) {
  return (
    <span className="row">
      <span style={{ fontSize: 14 }}>{label}</span>
      <IconButton icon="remove_circle" title={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} />
      <span style={{ fontWeight: 600 }}>{value}</span>
      <IconButton icon="add_circle" title={`More ${label}`} onClick={() => onChange(value + 1)} />
    </span>
  );
}

function CreateBookingDialog({ api, roomId: initialRoom, checkIn, checkOut, close }: { api: BookingsApi; roomId?: number | null; checkIn?: string | null; checkOut?: string | null; close: (b?: Booking) => void }) {
  const app = useApp();
  const [catalog, setCatalog] = useState<RoomCatalogEntry[] | null>(null);
  const [roomId, setRoomId] = useState<number | null>(initialRoom ?? null);
  const [inD, setIn] = useState<Date>(() => (checkIn ? parseYmd(checkIn) : today()));
  const [outD, setOut] = useState<Date>(() => (checkOut ? parseYmd(checkOut) : addDays(checkIn ? parseYmd(checkIn) : today(), 1)));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [advance, setAdvance] = useState("");
  const [total, setTotal] = useState("");
  const [source, setSource] = useState("phone");
  const [method, setMethod] = useState("cash");
  const [hold, setHold] = useState(false);
  const [inquiry, setInquiry] = useState(false);
  const [quote, setQuote] = useState<Json | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api
      .roomCatalog()
      .then((c) => {
        setCatalog(c);
        setRoomId((r) => r ?? (c.length ? c[0].rooms[0].id : null));
      })
      .catch((e) => setError(errorText(e)));
  }, [api]);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      if (roomId == null || catalog == null) return;
      try {
        setQuote(await api.quote({ room_id: roomId, check_in: ymd(inD), check_out: ymd(outD), adults, children }));
      } catch (e) {
        setQuote({ available: false, detail: errorText(e) });
      }
    }, 250);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [api, roomId, inD, outD, adults, children, catalog]);

  const pickDates = async () => {
    const now = new Date();
    const r = await pickDateRange(app, {
      firstDate: new Date(now.getFullYear() - 1, 0, 1),
      lastDate: new Date(now.getFullYear() + 2, 0, 1),
      initial: { start: inD, end: outD },
      help: "Check-in and check-out",
      startLabel: "Check-in",
      endLabel: "Check-out",
      requireNights: true,
    });
    if (!r || !(r.end > r.start)) return;
    setIn(r.start);
    setOut(r.end);
  };

  const show = (k: string) => submitted || touched[k];
  const nameErr = requiredName(name, "the guest name");
  const phoneErr = !phone.trim() && !email.trim() ? "Phone or email needed" : optionalPhone(phone);
  const emailErr = optionalEmail(email);

  const save = async () => {
    setSubmitted(true);
    if (nameErr || phoneErr || emailErr || roomId == null) return;
    setSaving(true);
    setError(null);
    try {
      const adv = parseFloat(advance.trim()) || 0;
      const b = await api.create({
        room_id: roomId,
        check_in: ymd(inD),
        check_out: ymd(outD),
        guest: { name: name.trim(), phone: phone.trim(), email: email.trim() },
        adults,
        children,
        source,
        notes: notes.trim(),
        ...(inquiry ? { inquiry: true } : {}),
        ...(hold && !inquiry ? { hold: true } : {}),
        ...(total.trim() ? { total: parseFloat(total.trim()) } : {}),
        ...(!hold && !inquiry && adv > 0 ? { payment: { amount: adv, method } } : {}),
      });
      close(b);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const available = quote?.available === true;
  return (
    <>
      <div className="dialog-title">Create booking</div>
      <div className="dialog-body">
        {catalog == null ? (
          error ? <div>{error}</div> : <Loading style={{ height: 120 }} />
        ) : catalog.length === 0 ? (
          <div>Add a property with at least one room before taking bookings.</div>
        ) : (
          <div className="col" style={{ gap: 12 }}>
            <SelectField
              label="Room"
              value={roomId}
              options={catalog.flatMap((p) => p.rooms.map((r) => ({ value: r.id, label: `${p.title} · ${r.name}` })))}
              onChange={(v) => setRoomId(v)}
            />
            <Button kind="outline" icon="date_range" onClick={pickDates} style={{ justifyContent: "flex-start" }}>
              {`${prettyDate(ymd(inD), true)} → ${prettyDate(ymd(outD), true)} · ${daysBetween(inD, outD)} night(s)`}
            </Button>
            <div className="wrap" style={{ gap: 12 }}>
              <Counter label="Adults" value={adults} min={1} onChange={setAdults} />
              <Counter label="Children" value={children} min={0} onChange={setChildren} />
            </div>
            <TextField label="Guest name" value={name} onChange={setName} filter={filters.name} onBlur={() => setTouched((t) => ({ ...t, name: true }))} error={show("name") || name ? nameErr : null} />
            <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
              <TextField label="Phone" value={phone} onChange={setPhone} filter={filters.phone} inputMode="tel" style={{ flex: 1 }} onBlur={() => setTouched((t) => ({ ...t, phone: true }))} error={show("phone") || phone ? phoneErr : null} />
              <TextField label="Email (optional)" value={email} onChange={setEmail} type="email" style={{ flex: 1 }} error={show("email") || email ? emailErr : null} />
            </div>
            <SelectField label="Booked via" value={source} options={Object.entries(bookingSources).map(([value, label]) => ({ value, label }))} onChange={setSource} />
            <SwitchTile
              title="Save as enquiry"
              subtitle="Records the guest's interest without blocking the dates. Confirm it later."
              checked={inquiry}
              onChange={(v) => {
                setInquiry(v);
                if (v) setHold(false);
              }}
            />
            {!inquiry ? <SwitchTile title="Hold for 15 minutes" subtitle="Keeps the dates while the guest pays; releases automatically." checked={hold} onChange={setHold} /> : null}
            {!hold && !inquiry ? (
              <div className="row" style={{ gap: 12 }}>
                <TextField label="Advance received (₹)" value={advance} onChange={setAdvance} filter={filters.amount} inputMode="decimal" style={{ flex: 1 }} />
                <SelectField label="Paid by" value={method} options={Object.entries(paymentMethods).map(([value, label]) => ({ value, label }))} onChange={setMethod} style={{ flex: 1 }} />
              </div>
            ) : null}
            {!inquiry ? <PayoutHint api={api} method={method} /> : null}
            <TextField label="Total override (₹, optional)" value={total} onChange={setTotal} filter={filters.amount} inputMode="decimal" helper={quote && available ? `Calculated total: ${money(Number(quote.total))}` : undefined} />
            <TextField label="Notes" value={notes} onChange={setNotes} multiline rows={2} />
            {quote ? <QuoteBox q={quote} /> : null}
            {error ? <div style={{ color: "var(--danger)" }}>{error}</div> : null}
          </div>
        )}
      </div>
      <div className="dialog-actions">
        <Button kind="text" onClick={() => close()}>
          Cancel
        </Button>
        <Button id="save-booking" style={{ width: 170 }} disabled={saving || catalog == null || catalog.length === 0 || (!available && !inquiry)} onClick={save}>
          {saving ? "Saving…" : inquiry ? "Save enquiry" : hold ? "Hold dates" : "Create booking"}
        </Button>
      </div>
    </>
  );
}

function QuoteBox({ q }: { q: Json }) {
  if (q.available !== true)
    return (
      <div className="notice danger" style={{ fontWeight: 500 }}>
        {q.detail ?? "Not available for these dates"}
      </div>
    );
  const extra = Number(q.extra_guest_charge ?? 0);
  const line = (a: string, b: string, bold = false) => (
    <div className="row" style={{ padding: "2px 0", fontWeight: bold ? 700 : undefined }}>
      <span className="grow">{a}</span>
      <span style={{ fontWeight: bold ? 700 : 500 }}>{b}</span>
    </div>
  );
  return (
    <div style={{ padding: 12, background: "var(--sage)", borderRadius: 10 }}>
      {line(`${q.nights} night(s)`, money(Number(q.stay)))}
      {extra > 0 ? line(`${q.extra_guests} extra guest(s)`, money(extra)) : null}
      <hr className="divider" style={{ margin: "8px 0", background: "var(--border-strong)" }} />
      {line("Total", money(Number(q.total)), true)}
    </div>
  );
}

/**
 * Booking detail: guest, stay, money, actions, payments and timeline in a
 * side sheet. Resolves true when the booking changed.
 */
export async function showBookingDetail(app: App, o: { api: BookingsApi; bookingId: number; membership: Membership }): Promise<boolean> {
  const state = { changed: false };
  await app.openSide<boolean>((close) => <BookingDetail {...o} state={state} close={close} />, { width: sideSheetWidth() });
  return state.changed;
}

function BookingDetail({ api, bookingId, membership, state, close }: { api: BookingsApi; bookingId: number; membership: Membership; state: { changed: boolean }; close: (v?: boolean) => void }) {
  const app = useApp();
  const [b, setB] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canWrite = membership.can("bookings.write");
  const canCancel = membership.can("bookings.cancel");

  useEffect(() => {
    api
      .get(bookingId)
      .then(setB)
      .catch((e) => setError(errorText(e)));
  }, [api, bookingId]);

  const run = async (call: () => Promise<Booking>, done: string) => {
    setBusy(true);
    try {
      const nb = await call();
      setB(nb);
      state.changed = true;
      app.snack(done);
    } catch (e) {
      app.snack(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const reason = await askText(app, { title: "Cancel booking", label: "Reason (guest sees nothing — this is for your records)", minLength: 3 });
    if (reason == null) return;
    await run(() => api.action(bookingId, "cancel", { reason }), "Booking cancelled — dates released");
  };

  const payment = async (refund = false) => {
    const r = await app.openDialog<Record<string, Json>>((c) => <PaymentDialog api={api} refund={refund} suggested={refund ? b!.paid : b!.balance} close={c} />, { width: 448 });
    if (!r) return;
    await run(() => api.addPayment(bookingId, { ...r, ...(refund ? { kind: "refund" } : {}) }), refund ? "Refund recorded" : "Payment recorded");
  };

  const edit = async () => {
    const r = await app.openDialog<Record<string, Json>>((c) => <EditDialog b={b!} close={c} />, { width: 508 });
    if (!r || Object.keys(r).length === 0) return;
    await run(() => api.update(bookingId, r), "Booking updated");
  };

  const kv = (k: string, v: ReactNode) => (
    <div className="row" style={{ padding: "2px 0", alignItems: "flex-start", fontSize: 14 }}>
      <span style={{ width: 110, color: "var(--muted)", flexShrink: 0 }}>{k}</span>
      <span className="grow">{v}</span>
    </div>
  );
  const section = (title: string, children: ReactNode) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{title}</div>
      {children}
    </div>
  );
  const btn = (label: string, onTap: () => void, o: { danger?: boolean; id?: string } = {}) => (
    <Button key={label} id={o.id} kind={o.danger ? "outline-danger" : "outline"} small disabled={busy} onClick={onTap}>
      {label}
    </Button>
  );
  const payLabel = (s: string) => (s === "paid" ? "Paid" : s === "partial" ? "Part paid" : "Payment pending");

  return (
    <div className="col" style={{ height: "100%" }}>
      <div className="row" style={{ padding: "10px 16px 10px 8px", borderBottom: "1px solid var(--border)", gap: 4 }}>
        <IconButton icon="close" title="Close" onClick={() => close(state.changed)} />
        <div className="grow">
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Booking details</div>
          <div className="ellipsis" style={{ fontSize: 18, fontWeight: 700 }}>
            {b == null ? "Booking" : `${b.guestName} · ${b.code}`}
          </div>
        </div>
        {b ? <StatusPill status={b.status} /> : null}
      </div>
      <div className="grow" style={{ overflow: "auto", padding: "16px 20px" }}>
        {b == null ? (
          error ? <div>{error}</div> : <Loading style={{ height: 160 }} />
        ) : (
          <>
            {b.status === "held" && b.holdExpiresAt ? (
              <div className="notice warn" style={{ marginBottom: 12, padding: 10 }}>
                Dates on hold until {b.holdExpiresAt.substring(11, 16)} UTC. Record a payment or confirm to keep them.
              </div>
            ) : null}
            {section(
              "Stay",
              <>
                {kv("Property", b.propertyTitle)}
                {kv("Room", b.roomName)}
                {kv("Dates", `${prettyDate(b.checkIn, true)} → ${prettyDate(b.checkOut, true)} · ${b.nights} night(s)`)}
                {kv("Guests", `${b.adults} adult(s)${b.children > 0 ? `, ${b.children} child(ren)` : ""}`)}
                {kv("Booked via", b.sourceLabel ? b.sourceLabel : (bookingSources[b.source] ?? b.source))}
                {kv("Booked on", b.bookedAt.length >= 10 ? prettyDate(b.bookedAt.substring(0, 10), true) : "")}
              </>,
            )}
            {section(
              "Guest",
              <>
                {kv("Name", b.guestName)}
                {b.guestPhone ? kv("Phone", b.guestPhone) : null}
                {b.guestEmail ? kv("Email", b.guestEmail) : null}
                {b.notes ? kv("Notes", b.notes) : null}
              </>,
            )}
            {section(
              "Payment",
              <>
                {kv("Total", money(b.total))}
                {kv("Paid", money(b.paid))}
                {kv("Balance", money(b.balance))}
                <div style={{ paddingTop: 4 }}>
                  <StatusPill status={b.paymentStatus} label={payLabel(b.paymentStatus)} />
                </div>
                {b.payments.map((p, i) => (
                  <div key={i} style={{ paddingTop: 6, fontSize: 13.5, color: "var(--muted)" }}>
                    {`${p.kind === "refund" ? "Refund" : "Payment"} ${money(p.amount)} · ${paymentMethods[p.method] ?? p.method}${p.at.length >= 10 ? ` · ${prettyDate(p.at.substring(0, 10))}` : ""}${p.by ? ` · ${p.by}` : ""}`}
                  </div>
                ))}
              </>,
            )}
            {b.cancelReason != null ? section("Cancellation", <div>{b.cancelReason}</div>) : null}
            {section(
              "Activity",
              <>
                {[...b.events].reverse().map((e, i) => (
                  <div key={i} style={{ padding: "3px 0", fontSize: 13.5, color: "var(--muted)" }}>
                    {`${e.at.length >= 16 ? `${prettyDate(e.at.substring(0, 10))} ${e.at.substring(11, 16)}` : e.at} · ${e.action.replace(/_/g, " ")}${e.detail ? ` — ${e.detail}` : ""}${e.by ? ` · ${e.by}` : ""}`}
                  </div>
                ))}
              </>,
            )}
          </>
        )}
      </div>
      {b && canWrite ? (
        <div className="wrap" style={{ padding: "12px 20px 14px", borderTop: "1px solid var(--border)", gap: 8 }}>
          {["held", "pending_payment", "inquiry"].includes(b.status) ? btn("Confirm", () => run(() => api.action(b.id, "confirm"), "Booking confirmed")) : null}
          {b.status === "confirmed" || b.status === "pending_payment" ? btn("Check in", () => run(() => api.action(b.id, "check-in"), "Guest checked in")) : null}
          {b.status === "checked_in" ? btn("Check out", () => run(() => api.action(b.id, "check-out"), "Guest checked out")) : null}
          {b.balance > 0 && bookingIsOpen(b) ? btn("Record payment", () => payment(), { id: "record-payment" }) : null}
          {b.paid > 0 ? btn("Refund", () => payment(true)) : null}
          {bookingIsOpen(b) ? btn("Edit", edit) : null}
          {b.status === "confirmed" || b.status === "pending_payment" ? btn("No-show", () => run(() => api.action(b.id, "no-show"), "Marked as no-show")) : null}
          {canCancel && bookingIsOpen(b) ? btn("Cancel booking", cancel, { danger: true, id: "cancel-booking" }) : null}
        </div>
      ) : null}
    </div>
  );
}

/** A text prompt dialog (reason for cancel, etc). */
export function askText(app: App, o: { title: string; label: string; minLength?: number; initial?: string; confirm?: string; multiline?: boolean }): Promise<string | undefined> {
  return app.openDialog<string>((close) => <AskDialog {...o} close={close} />, { width: 468 });
}

function AskDialog({ title, label, minLength = 0, initial = "", confirm = "Confirm", multiline = true, close }: { title: string; label: string; minLength?: number; initial?: string; confirm?: string; multiline?: boolean; close: (v?: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <div className="dialog-title">{title}</div>
      <div className="dialog-body">
        <TextField id="reason-field" label={label} value={v} onChange={setV} autoFocus multiline={multiline} rows={2} />
      </div>
      <div className="dialog-actions">
        <Button kind="text" onClick={() => close()}>
          Back
        </Button>
        <Button
          kind="text"
          id="reason-confirm"
          onClick={() => {
            if (v.trim().length < minLength) return;
            close(v.trim());
          }}
        >
          {confirm}
        </Button>
      </div>
    </>
  );
}

function PaymentDialog({ api, refund, suggested, close }: { api: BookingsApi; refund: boolean; suggested: number; close: (v?: Record<string, Json>) => void }) {
  const [amount, setAmount] = useState(suggested > 0 ? suggested.toFixed(0) : "");
  const [ref, setRef] = useState("");
  const [method, setMethod] = useState("cash");
  return (
    <>
      <div className="dialog-title">{refund ? "Record refund" : "Record payment"}</div>
      <div className="dialog-body col" style={{ gap: 12 }}>
        <TextField id="payment-amount" label="Amount (₹)" value={amount} onChange={setAmount} filter={filters.amount} inputMode="decimal" />
        <SelectField label="Method" value={method} options={Object.entries(paymentMethods).map(([value, label]) => ({ value, label }))} onChange={setMethod} />
        {!refund ? <PayoutHint api={api} method={method} /> : null}
        <TextField label="Reference (UPI / txn id, optional)" value={ref} onChange={setRef} />
      </div>
      <div className="dialog-actions">
        <Button kind="text" onClick={() => close()}>
          Back
        </Button>
        <Button
          kind="text"
          id="payment-save"
          onClick={() => {
            const a = parseFloat(amount.trim()) || 0;
            if (a <= 0) return;
            close({ amount: a, method, reference: ref.trim() });
          }}
        >
          Save
        </Button>
      </div>
    </>
  );
}

function EditDialog({ b, close }: { b: Booking; close: (v?: Record<string, Json>) => void }) {
  const app = useApp();
  const [name, setName] = useState(b.guestName);
  const [phone, setPhone] = useState(b.guestPhone);
  const [email, setEmail] = useState(b.guestEmail);
  const [notes, setNotes] = useState(b.notes);
  const [inD, setIn] = useState(parseYmd(b.checkIn));
  const [outD, setOut] = useState(parseYmd(b.checkOut));
  const [adults, setAdults] = useState(b.adults);
  const [children, setChildren] = useState(b.children);
  return (
    <>
      <div className="dialog-title">Edit booking</div>
      <div className="dialog-body col" style={{ gap: 12 }}>
        <div>
          <Button
            kind="outline"
            icon="date_range"
            block
            style={{ minHeight: 44, justifyContent: "flex-start" }}
            onClick={async () => {
              const now = new Date();
              const r = await pickDateRange(app, {
                firstDate: new Date(now.getFullYear() - 1, 0, 1),
                lastDate: new Date(now.getFullYear() + 2, 0, 1),
                initial: { start: inD, end: outD },
                help: "Check-in and check-out",
                startLabel: "Check-in",
                endLabel: "Check-out",
                requireNights: true,
              });
              if (r && r.end > r.start) {
                setIn(r.start);
                setOut(r.end);
              }
            }}
          >
            {`${prettyDate(ymd(inD), true)} → ${prettyDate(ymd(outD), true)}`}
          </Button>
          <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 8 }}>Changing dates re-checks availability and re-prices the stay.</div>
        </div>
        <div className="row" style={{ gap: 12 }}>
          <SelectField label="Adults" value={adults} options={Array.from({ length: 20 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} onChange={setAdults} style={{ flex: 1 }} />
          <SelectField label="Children" value={children} options={Array.from({ length: 11 }, (_, i) => ({ value: i, label: String(i) }))} onChange={setChildren} style={{ flex: 1 }} />
        </div>
        <TextField label="Guest name" value={name} onChange={setName} />
        <TextField label="Phone" value={phone} onChange={setPhone} />
        <TextField label="Email" value={email} onChange={setEmail} />
        <TextField label="Notes" value={notes} onChange={setNotes} multiline rows={2} />
      </div>
      <div className="dialog-actions">
        <Button kind="text" onClick={() => close()}>
          Back
        </Button>
        <Button
          kind="text"
          onClick={() => {
            const out: Record<string, Json> = {};
            const guest = { name: name.trim(), phone: phone.trim(), email: email.trim() };
            if (guest.name !== b.guestName || guest.phone !== b.guestPhone || guest.email !== b.guestEmail) out.guest = guest;
            if (notes.trim() !== b.notes) out.notes = notes.trim();
            if (ymd(inD) !== b.checkIn || ymd(outD) !== b.checkOut) {
              out.check_in = ymd(inD);
              out.check_out = ymd(outD);
            }
            if (adults !== b.adults || children !== b.children) {
              out.adults = adults;
              out.children = children;
            }
            close(out);
          }}
        >
          Save
        </Button>
      </div>
    </>
  );
}

/** "Received in …" under a UPI / bank-transfer payment method (Bank Account and Tax Info). */
export function PayoutHint({ api, method }: { api: BookingsApi; method: string }) {
  const [targets, setTargets] = useState<Record<string, Json> | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    api.api
      .get("/api/settings/payout")
      .then((r) => {
        setTargets(r?.targets ?? null);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [api]);
  if (!loaded || !(method === "upi" || method === "bank_transfer")) return null;
  const upi = method === "upi";
  const target = (targets ?? {})[upi ? "upi" : "bank"] as string | undefined;
  const color = target == null ? "var(--warning-ink)" : "var(--forest)";
  return (
    <div className="row" style={{ paddingTop: 8, gap: 6 }}>
      <Icon name={target == null ? "info" : "account_balance"} size={16} color={color} />
      <span id="payout-hint" className="grow" style={{ fontSize: 12.5, color }}>
        {target == null ? `Add your ${upi ? "UPI ID" : "bank account"} in Account settings → Bank Account and Tax Info.` : `Received in: ${upi ? `UPI ${target}` : target}`}
      </span>
    </div>
  );
}

export { DialogTitle };
