"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { Button, Icon, Loading } from "@/components/ui";
import type { ApiClient, Json } from "@/lib/api";
import type { Membership } from "@/lib/auth";
import { ymd } from "@/lib/dates";
import { BookingsApi, prettyDate } from "../bookings/api";
import { errorText, showBookingDetail } from "../bookings/dialogs";

const deliveryLabels: Record<string, string> = { email: "Guest email", sms: "Guest SMS", owner_email: "Team email" };

function kindIcon(k: string) {
  switch (k) {
    case "booking_confirmed":
      return "event_available";
    case "booking_created":
      return "add_task";
    case "booking_cancelled":
      return "event_busy";
    case "payment_received":
      return "payments";
    case "payment_failed":
      return "money_off";
    case "sync_conflict":
      return "warning";
    case "sync_error":
      return "sync_problem";
    default:
      return "notifications";
  }
}

function when(iso: string) {
  const t = new Date(iso);
  if (isNaN(t.getTime())) return "";
  return `${prettyDate(ymd(t))}, ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
}

/** Inbox → Notifications: booking/payment/cancellation alerts with their email/SMS delivery status. */
export function NotificationsScreen({ api, bookings, membership, onChanged }: { api: ApiClient; bookings: BookingsApi; membership: Membership; onChanged?: () => void }) {
  const app = useApp();
  const [filter, setFilter] = useState("all");
  const [kind, setKind] = useState("all");
  const [data, setData] = useState<Json | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const q: Record<string, string> = {};
    if (filter === "unread") q.unread = "true";
    if (filter === "failed") q.failed = "true";
    if (kind !== "all") q.kind = kind;
    try {
      setData(await api.get(`/api/notifications?${Object.entries(q).map(([k, v]) => `${k}=${v}`).join("&")}`));
    } catch (e) {
      setError(errorText(e));
    }
  }, [api, filter, kind]);

  useEffect(() => {
    load();
  }, [load]);

  const markAll = async () => {
    await api.post("/api/notifications/read-all", {});
    onChanged?.();
    load();
  };

  const open = async (n: Json) => {
    if (n.read !== true) {
      await api.post(`/api/notifications/${n.id}/read`, {});
      onChanged?.();
    }
    await app.openDialog<void>(
      (close) => (
        <>
          <div className="dialog-title">{n.title}</div>
          <div className="dialog-body">
            <div>{n.body}</div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 6 }}>{`${n.kind_label} · ${when(n.created_at)}`}</div>
            <hr className="divider" style={{ margin: "11px 0" }} />
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Delivery</div>
            {n.muted === true ? <div className="muted">Turned off in Settings → Notifications, so nothing was sent.</div> : null}
            {(n.deliveries as Json[]).length === 0 && n.muted !== true ? <div className="muted">In-app only.</div> : null}
            {(n.deliveries as Json[]).map((d, i) => (
              <div key={i} className="row" style={{ padding: "3px 0", gap: 6 }}>
                <Icon
                  name={d.status === "sent" ? "check_circle" : d.status === "failed" ? "error" : "do_not_disturb_on"}
                  size={16}
                  color={d.status === "sent" ? "var(--success)" : d.status === "failed" ? "var(--danger)" : "var(--muted)"}
                />
                <span className="grow">
                  {`${deliveryLabels[d.channel] ?? d.channel} · ${d.to ?? "—"} · ${d.status === "sent" ? "sent" : d.status === "failed" ? `failed — ${d.error ?? ""}` : d.status === "logged" ? "logged (no provider set up)" : "skipped"}`}
                </span>
              </div>
            ))}
          </div>
          <div className="dialog-actions">
            {n.booking_id != null && membership.can("bookings.read") ? (
              <Button
                kind="text"
                onClick={() => {
                  close();
                  showBookingDetail(app, { api: bookings, bookingId: Number(n.booking_id), membership });
                }}
              >
                {`Open ${n.booking_code}`}
              </Button>
            ) : null}
            <Button kind="text" onClick={() => close()}>
              Close
            </Button>
          </div>
        </>
      ),
      { width: 528 },
    );
    load();
  };

  const items = ((data?.items as Json[]) ?? []) as Json[];
  const kinds = (data?.kinds ?? {}) as Record<string, string>;
  return (
    <div className="col" style={{ height: "100%" }}>
      <div className="wrap" style={{ gap: 8 }}>
        <div className="segmented">
          {[
            ["all", "All"],
            ["unread", "Unread"],
            ["failed", "Delivery failed"],
          ].map(([v, l]) => (
            <button key={v} className={filter === v ? "on" : ""} onClick={() => setFilter(v)}>
              {filter === v ? <Icon name="check" size={16} style={{ marginRight: 4, verticalAlign: -3 }} /> : null}
              {l}
            </button>
          ))}
        </div>
        <select value={kinds[kind] ? kind : "all"} onChange={(e) => setKind(e.target.value)} style={{ border: "none", background: "transparent", fontSize: 14.5, padding: 8, cursor: "pointer" }}>
          <option value="all">All types</option>
          {Object.entries(kinds).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Button id="mark-all-read" kind="text" icon="done_all" onClick={markAll}>
          Mark all read
        </Button>
      </div>
      <div style={{ height: 10 }} />
      <div className="grow" style={{ overflow: "auto" }}>
        {data == null ? (
          error ? <div className="center" style={{ padding: 40 }}>{error}</div> : <Loading />
        ) : items.length === 0 ? (
          <div className="center muted" style={{ padding: 40, textAlign: "center" }}>
            {filter === "unread" ? "You're all caught up." : "No notifications yet. Booking and payment alerts appear here."}
          </div>
        ) : (
          items.map((n) => {
            const failed = (n.deliveries as Json[]).some((x) => x.status === "failed");
            const unread = n.read !== true;
            return (
              <button key={n.id} id={`notification-${n.id}`} className="list-tile" style={{ borderBottom: "1px solid var(--border)", alignItems: "flex-start" }} onClick={() => open(n)}>
                <span className="avatar" style={{ width: 40, height: 40, background: "var(--sage)" }}>
                  <Icon name={kindIcon(n.kind)} color="var(--forest)" size={20} />
                </span>
                <div className="grow">
                  <div style={{ fontWeight: unread ? 700 : 500, fontSize: 15 }}>{n.title}</div>
                  <div style={{ fontSize: 13.5, color: "var(--muted)", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {n.body}
                    <br />
                    {when(n.created_at)}
                  </div>
                </div>
                <span className="row" style={{ alignSelf: "center" }}>
                  {failed ? (
                    <span title="A message failed to send">
                      <Icon name="error" color="var(--danger)" size={18} />
                    </span>
                  ) : null}
                  {unread ? <span style={{ marginLeft: 6, width: 8, height: 8, borderRadius: 4, background: "var(--clay)" }} /> : null}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
