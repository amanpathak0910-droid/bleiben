"use client";

import React, { useCallback, useEffect, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { useApp } from "@/components/app-provider";
import { Button, Icon, IconButton, Loading, Switch, Tabs, TextField, useWidth } from "@/components/ui";
import type { Json } from "@/lib/api";
import { ApiException } from "@/lib/api";
import { Membership, OrgRoleValue, roleDescription, roleLabel } from "@/lib/auth";
import { mediaUrl } from "@/lib/config";
import { BookingsApi } from "../bookings/api";
import { showCreateBookingDialog, sideSheetWidth } from "../bookings/dialogs";
import { ActivityEntry, activityLabel, displayTitle, isLive, memberDisplayName, moneyPlain, PropertiesApi, PropertySummary, TeamMember, teamMemberFromJson } from "./model";
import { panelStyle, PropEmpty, PropertyStatusPill, RoomsTab } from "./properties-screen";

/**
 * Property detail (homyhuts layout): Property info · Calendar & Pricing ·
 * Update listing · Activity · Co-hosts, with an Actions panel.
 */
export function PropertyDetailScreen({
  c,
  propertyId,
  membership,
  onEditListing,
  onOpenSection,
  onBack,
  onReplace,
  initialTab = 0,
}: {
  c: PropertiesApi;
  propertyId: number;
  membership: Membership;
  onEditListing: (raw: Json) => void;
  onOpenSection?: (k: string) => void;
  onBack: () => void;
  onReplace: (id: number) => void;
  initialTab?: number;
}) {
  const app = useApp();
  const [p, setP] = useState<PropertySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(initialTab);
  const canWrite = membership.can("properties.write");
  const canPublish = membership.can("properties.publish");

  const reload = useCallback(async () => {
    try {
      setP(await c.fetch(propertyId));
      setError(null);
    } catch {
      setError("Could not load this property.");
    }
  }, [c, propertyId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const togglePublish = async () => {
    setBusy(true);
    const err = isLive(p!) ? await c.unpublish(p!.id) : await c.publish(p!.id);
    setBusy(false);
    app.snack(err ?? (isLive(p!) ? "Property deactivated — booking page taken offline" : "Published. Your booking page is live."));
    reload();
  };

  const openSection = (key: string) => {
    if (!onOpenSection) return;
    onBack();
    onOpenSection(key);
  };

  const tabs = [
    ["info", "Property info"],
    ["calendar_month", "Calendar & Pricing"],
    ["edit", "Update listing"],
    ["history", "Activity"],
    ["group", "Co-hosts"],
  ];

  return (
    <div className="col" style={{ minHeight: "100%", background: "var(--paper)" }}>
      <div className="row" style={{ padding: "8px 16px 0 4px", gap: 4 }}>
        <IconButton icon="arrow_back" title="Back" onClick={onBack} />
        <div className="grow">
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>All properties</div>
          <div className="ellipsis" style={{ fontSize: 18, fontWeight: 600 }}>
            {p ? displayTitle(p) : "Property"}
          </div>
        </div>
      </div>
      <Tabs
        index={tab}
        onChange={setTab}
        style={{ padding: "0 8px" }}
        tabs={tabs.map(([icon, label]) => (
          <span key={label} className="col" style={{ alignItems: "center", gap: 2 }}>
            <Icon name={icon} size={18} />
            {label}
          </span>
        ))}
      />
      {error ? (
        <div className="center" style={{ padding: 40 }}>
          {error}
        </div>
      ) : p == null ? (
        <Loading />
      ) : tab === 0 ? (
        <InfoTab p={p} c={c} membership={membership} canWrite={canWrite} canPublish={canPublish} busy={busy} onTogglePublish={togglePublish} reload={reload} onBack={onBack} onReplace={onReplace} onViewBookings={onOpenSection ? () => openSection("reservations") : undefined} />
      ) : tab === 1 ? (
        <div className="col">
          {onOpenSection ? (
            <div className="wrap" style={{ gap: 10, padding: "18px 22px 0" }}>
              {membership.can("calendar.read") ? (
                <Button kind="outline" icon="calendar_month" onClick={() => openSection("calendar")}>
                  Open calendar (prices, blocks)
                </Button>
              ) : null}
              {membership.can("channels.read") ? (
                <Button id="open-channels" kind="outline" icon="sync_alt" onClick={() => openSection("channels")}>
                  Sync Airbnb / Booking.com calendars
                </Button>
              ) : null}
            </div>
          ) : null}
          <RoomsTab c={c} property={p} canWrite={canWrite} onChanged={reload} />
        </div>
      ) : tab === 2 ? (
        <ListingTab p={p} canWrite={canWrite} onEdit={() => onEditListing(p.raw)} />
      ) : tab === 3 ? (
        <ActivityTab c={c} propertyId={p.id} />
      ) : (
        <CoHostsTab membership={membership} property={p} />
      )}
    </div>
  );
}

function InfoTab({
  p,
  c,
  membership,
  canWrite,
  canPublish,
  busy,
  onTogglePublish,
  reload,
  onBack,
  onReplace,
  onViewBookings,
}: {
  p: PropertySummary;
  c: PropertiesApi;
  membership: Membership;
  canWrite: boolean;
  canPublish: boolean;
  busy: boolean;
  onTogglePublish: () => void;
  reload: () => void;
  onBack: () => void;
  onReplace: (id: number) => void;
  onViewBookings?: () => void;
}) {
  const wide = useWidth() >= 980;
  const [imgError, setImgError] = useState(false);
  const header = (
    <div style={panelStyle} className="row">
      <div style={{ width: 120, height: 90, borderRadius: 10, overflow: "hidden", background: "var(--mist)", flexShrink: 0, alignSelf: "flex-start" }} className="center">
        {p.coverPhoto && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(p.coverPhoto)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={() => setImgError(true)} />
        ) : (
          <Icon name={p.coverPhoto ? "image_not_supported" : "home_work"} color="var(--forest)" size={34} />
        )}
      </div>
      <div className="grow" style={{ marginLeft: 16, alignSelf: "flex-start" }}>
        <div className="wrap" style={{ gap: "6px 10px" }}>
          <span style={{ color: "var(--muted)", fontWeight: 600 }}>#{p.serialId}</span>
          <PropertyStatusPill status={p.status} />
          {isLive(p) ? <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{p.instantBooking ? "Instant booking on" : "Booking requests"}</span> : null}
        </div>
        <div style={{ fontSize: 19, fontWeight: 600, marginTop: 6 }}>{displayTitle(p)}</div>
        {p.location ? <div className="muted">{p.location}</div> : null}
        <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{`${p.roomCount} room type${p.roomCount === 1 ? "" : "s"} · ${p.unitCount} unit${p.unitCount === 1 ? "" : "s"}`}</div>
      </div>
    </div>
  );
  const main = (
    <div className="col" style={{ gap: 14 }}>
      {header}
      <BookingLinkCard p={p} onViewBookings={onViewBookings} />
    </div>
  );
  const actions = <ActionsPanel p={p} c={c} membership={membership} canWrite={canWrite} canPublish={canPublish} busy={busy} onTogglePublish={onTogglePublish} reload={reload} onBack={onBack} onReplace={onReplace} />;
  return (
    <div style={{ padding: 22 }}>
      {wide ? (
        <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
          <div className="grow">{main}</div>
          <div style={{ width: 300, flexShrink: 0 }}>{actions}</div>
        </div>
      ) : (
        <div className="col" style={{ gap: 14 }}>
          {main}
          {actions}
        </div>
      )}
    </div>
  );
}

/** Public booking link + QR code. Bookings made on it show as "Bleiben Direct". */
function BookingLinkCard({ p, onViewBookings }: { p: PropertySummary; onViewBookings?: () => void }) {
  const app = useApp();
  const wide = useWidth() >= 700;
  const url = p.bookingUrl;
  if (!isLive(p) || !url)
    return (
      <div id="booking-link-card" className="row" style={{ ...panelStyle, gap: 12 }}>
        <Icon name="qr_code_2" color="var(--warning-ink)" size={32} />
        <span style={{ color: "var(--warning-ink)" }}>Not live yet. Add your rooms and publish to get your public booking link and QR code.</span>
      </div>
    );
  const downloadQr = () => {
    const canvas = document.getElementById("booking-qr-download") as HTMLCanvasElement | null;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${p.serialId || "booking"}-qr.png`;
    document.body.append(a);
    a.click();
    a.remove();
    app.snack("QR code downloaded");
  };
  const qr = (
    <div style={{ padding: 8, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, display: "inline-flex", flexShrink: 0 }}>
      <QRCodeSVG id="booking-qr" value={url} size={150} bgColor="#ffffff" />
      {/* High-resolution canvas (720 px, white background) used for the download. */}
      <QRCodeCanvas id="booking-qr-download" value={url} size={720} bgColor="#ffffff" marginSize={2} style={{ display: "none" }} />
    </div>
  );
  const details = (
    <div className="grow">
      <div style={{ fontSize: 16, fontWeight: 700 }}>Public booking link</div>
      <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
        Share the link or let guests scan the QR code. Every booking made here shows up in your Calendar, Reservations and Dashboard as Bleiben Direct, and its dates close straight away.
      </div>
      <div className="row" style={{ marginTop: 10, padding: "8px 12px", background: "var(--success-soft)", borderRadius: 10, gap: 8 }}>
        <Icon name="public" color="var(--forest)" size={18} />
        <span id="booking-url" style={{ fontWeight: 600, userSelect: "all", wordBreak: "break-all" }}>
          {url}
        </span>
      </div>
      <div className="wrap" style={{ gap: 8, marginTop: 10 }}>
        <Button
          id="copy-booking-link"
          kind="outline"
          icon="content_copy"
          small
          onClick={async () => {
            await navigator.clipboard?.writeText(url).catch(() => {});
            app.snack("Booking link copied");
          }}
        >
          Copy link
        </Button>
        <Button id="download-qr" kind="outline" icon="download" small onClick={downloadQr}>
          Download QR
        </Button>
        {onViewBookings ? (
          <Button kind="text" icon="event_available" small onClick={onViewBookings}>
            View bookings
          </Button>
        ) : null}
      </div>
    </div>
  );
  return (
    <div id="booking-link-card" style={panelStyle}>
      {wide ? (
        <div className="row" style={{ alignItems: "flex-start", gap: 18 }}>
          {qr}
          {details}
        </div>
      ) : (
        <div className="col" style={{ gap: 14 }}>
          <div className="center">{qr}</div>
          {details}
        </div>
      )}
    </div>
  );
}

function ActionsPanel({
  p,
  c,
  membership,
  canWrite,
  canPublish,
  busy,
  onTogglePublish,
  reload,
  onBack,
  onReplace,
}: {
  p: PropertySummary;
  c: PropertiesApi;
  membership: Membership;
  canWrite: boolean;
  canPublish: boolean;
  busy: boolean;
  onTogglePublish: () => void;
  reload: () => void;
  onBack: () => void;
  onReplace: (id: number) => void;
}) {
  const app = useApp();
  const [working, setWorking] = useState(false);
  const canBook = membership.can("bookings.write");

  const clone = async () => {
    const ok = await app.confirm({ title: "Clone this property?", message: "Creates a new draft with the same details, photos, rooms and prices. Bookings are not copied.", confirm: "Clone" });
    if (!ok) return;
    setWorking(true);
    try {
      const copy = await c.clone(p.id);
      app.snack(`"${displayTitle(copy)}" created as a draft`);
      onReplace(copy.id);
    } catch (e) {
      if (e instanceof ApiException) app.snack(e.message);
    } finally {
      setWorking(false);
    }
  };
  const offlineBooking = async () => {
    if (p.rooms.length === 0) return app.snack("Add a room first (Calendar & Pricing tab).");
    const b = await showCreateBookingDialog(app, { api: new BookingsApi(c.api), roomId: p.rooms[0].id });
    if (b) app.snack(`Booking ${b.code} created for ${b.guestName}`);
  };
  const instant = async (on: boolean) => {
    setWorking(true);
    const err = await c.setInstantBooking(p.id, on);
    setWorking(false);
    app.snack(err ?? (on ? "Instant booking turned on" : "Instant booking off — your link now takes booking requests"));
    reload();
  };
  const del = async () => {
    const ok = await app.openDialog<boolean>((close) => <DeleteDialog title={displayTitle(p)} close={close} />, { width: 468 });
    if (!ok) return;
    setWorking(true);
    const err = await c.delete(p.id);
    setWorking(false);
    if (err) return app.snack(err);
    app.snack(`"${displayTitle(p)}" deleted`);
    onBack();
  };

  const group = (title: string, help: string, action: React.ReactNode) => (
    <div style={{ padding: "10px 0" }}>
      <div className="row" style={{ gap: 4 }}>
        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{title}</span>
        <span title={help} style={{ display: "inline-flex" }}>
          <Icon name="help" size={15} color="var(--muted)" />
        </span>
      </div>
      <div style={{ marginTop: 6 }}>{action}</div>
    </div>
  );

  return (
    <div id="property-actions" style={panelStyle}>
      <div style={{ fontSize: 16, fontWeight: 700 }}>Actions</div>
      {canWrite
        ? group(
            "Clone property",
            "Start a new listing from this one",
            <Button id="clone-property" kind="outline" small icon="copy_all" disabled={working} onClick={clone}>
              Clone
            </Button>,
          )
        : null}
      {canBook
        ? group(
            "Bookings",
            "Add a phone, WhatsApp or walk-in booking",
            <Button id="offline-booking" kind="outline" small icon="add_box" onClick={offlineBooking}>
              Offline booking
            </Button>,
          )
        : null}
      {canWrite
        ? group(
            "Instant booking",
            "On: guests pay and the booking is confirmed straight away (needs online payments in Settings). Off: guests send a booking request you confirm.",
            <div className="row" style={{ gap: 6 }}>
              <Switch id="instant-booking" checked={p.instantBooking} disabled={working} onChange={instant} />
              <span className="muted">{p.instantBooking ? "On" : "Off"}</span>
            </div>,
          )
        : null}
      {canPublish
        ? group(
            "Property status",
            isLive(p) ? "Deactivate takes your booking page offline. Bookings already made stay." : "Publish to open your booking page and get your link.",
            isLive(p) ? (
              <Button id="deactivate-property" kind="outline-danger" small icon="power_settings_new" disabled={busy} onClick={onTogglePublish} style={{ borderColor: "var(--danger)" }}>
                Deactivate
              </Button>
            ) : (
              <Button id="publish-property" small icon="rocket_launch" disabled={busy} onClick={onTogglePublish} style={{ minHeight: 38 }}>
                Publish
              </Button>
            ),
          )
        : null}
      {membership.can("properties.delete")
        ? group(
            "Delete property",
            "Removes the listing for good and takes its booking page offline. Past bookings keep their records.",
            <Button id="delete-property" kind="text-danger" small icon="delete" disabled={working} onClick={del}>
              Delete
            </Button>,
          )
        : null}
    </div>
  );
}

function DeleteDialog({ title, close }: { title: string; close: (v?: boolean) => void }) {
  const [v, setV] = useState("");
  return (
    <>
      <div className="dialog-title">{`Delete "${title}"?`}</div>
      <div className="dialog-body">
        <div>The property leaves your list and its booking page goes offline. Past bookings and expenses keep their records.</div>
        <div style={{ marginTop: 12, marginBottom: 6 }}>Type DELETE to confirm.</div>
        <TextField id="delete-confirm" value={v} onChange={setV} autoFocus />
      </div>
      <div className="dialog-actions">
        <Button kind="text" onClick={() => close(false)}>
          Cancel
        </Button>
        <Button id="confirm-delete-property" kind="text-danger" disabled={v.trim().toUpperCase() !== "DELETE"} onClick={() => close(true)}>
          Delete property
        </Button>
      </div>
    </>
  );
}

function ListingTab({ p, canWrite, onEdit }: { p: PropertySummary; canWrite: boolean; onEdit: () => void }) {
  const row = (label: string, value: string) => (
    <div className="row" style={{ padding: "8px 0", alignItems: "flex-start" }}>
      <span style={{ width: 170, color: "var(--muted)", flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 15 }}>{value || "—"}</span>
    </div>
  );
  return (
    <div style={{ padding: 22 }}>
      <div style={panelStyle}>
        <div className="row">
          <span className="grow" style={{ fontSize: 16, fontWeight: 700 }}>
            Listing details
          </span>
          {canWrite ? (
            <Button id="edit-listing" icon="edit" onClick={onEdit} style={{ minHeight: 42 }}>
              {isLive(p) ? "Update listing" : "Continue setup"}
            </Button>
          ) : null}
        </div>
        <div style={{ height: 8 }} />
        {row("Title", p.title)}
        {row("Property type", p.propertyType)}
        {row("Location", p.location)}
        {row("Guests", p.guests === 0 ? "" : String(p.guests))}
        {row("Base price / night", p.basePrice > 0 ? moneyPlain(p.basePrice) : "")}
        {row("Extra guest charge", p.extraGuestCharge > 0 ? moneyPlain(p.extraGuestCharge) : "")}
        {row("Advance at booking", p.advancePercent > 0 ? `${p.advancePercent.toFixed(0)}%` : "")}
        {row("Rooms & units", `${p.roomCount} room type${p.roomCount === 1 ? "" : "s"}, ${p.unitCount} unit${p.unitCount === 1 ? "" : "s"}`)}
      </div>
    </div>
  );
}

function ActivityTab({ c, propertyId }: { c: PropertiesApi; propertyId: number }) {
  const [items, setItems] = useState<ActivityEntry[] | null>(null);
  useEffect(() => {
    c.activity(propertyId)
      .then(setItems)
      .catch(() => setItems([]));
  }, [c, propertyId]);
  if (items == null) return <Loading />;
  if (items.length === 0) return <PropEmpty icon="history" text="No activity yet." />;
  return (
    <div style={{ padding: 22 }}>
      {items.map((a, i) => {
        const when = a.at ? `${a.at.getDate()}/${a.at.getMonth() + 1}/${a.at.getFullYear()} ${String(a.at.getHours()).padStart(2, "0")}:${String(a.at.getMinutes()).padStart(2, "0")}` : "";
        return (
          <div key={i} className="row" style={{ gap: 16, padding: "10px 0", borderTop: i > 0 ? "1px solid var(--border)" : undefined }}>
            <Icon name="history" color="var(--muted)" />
            <div>
              <div style={{ fontSize: 15 }}>{activityLabel(a)}</div>
              <div className="muted" style={{ fontSize: 13.5 }}>
                {[...(a.userName ? [a.userName] : []), when].join(" · ")}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Co-hosts ──

/** What each role can reach, per module (label, read permission, write permission). */
const accessModules: [string, string, string][] = [
  ["Dashboard", "dashboard.read", "dashboard.read"],
  ["Calendar & Pricing", "calendar.read", "calendar.write"],
  ["Reservations", "bookings.read", "bookings.write"],
  ["Properties", "properties.read", "properties.write"],
  ["Expenses", "expenses.read", "expenses.write"],
  ["Guest messages", "messages.read", "messages.write"],
  ["Team & settings", "team.read", "team.manage"],
];

const rolePerms: Record<string, Set<string>> = {
  manager: new Set(["dashboard.read", "calendar.read", "calendar.write", "bookings.read", "bookings.write", "properties.read", "properties.write", "expenses.read", "expenses.write", "messages.read", "messages.write", "team.read", "team.manage"]),
  staff: new Set(["dashboard.read", "calendar.read", "calendar.write", "bookings.read", "bookings.write", "properties.read", "properties.write", "expenses.read", "expenses.write", "messages.read", "messages.write", "team.read"]),
  read_only: new Set(["dashboard.read", "calendar.read", "bookings.read", "properties.read", "expenses.read", "messages.read", "team.read"]),
};

const roleName = (r: string) => (r === "staff" ? "Staff (executive)" : roleLabel(r));

function CoHostsTab({ membership, property }: { membership: Membership; property: PropertySummary }) {
  const app = useApp();
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canManage = membership.can("team.manage");
  const load = useCallback(async () => {
    try {
      setMembers(((await app.api.get(`/api/orgs/${membership.orgId}/members`)) as Json[]).map(teamMemberFromJson));
    } catch (e) {
      if (e instanceof ApiException) setError(e.message);
    }
  }, [app.api, membership.orgId]);
  useEffect(() => {
    load();
  }, [load]);
  const add = async () => {
    const state = { invited: false };
    await app.openSide<boolean>((close) => <AddCoHostSheet membership={membership} state={state} close={close} />, { width: sideSheetWidth(600) });
    if (state.invited) load();
    void property;
  };
  return (
    <div style={{ padding: 22 }}>
      <div className="row" style={{ gap: 12 }}>
        <div className="grow">
          <div style={{ fontSize: 18, fontWeight: 700 }}>Co-hosts</div>
          <div className="muted" style={{ fontSize: 13 }}>
            People who help you run your stays. Their role (from Account settings → Team) decides what they can see and change.
          </div>
        </div>
        {canManage ? (
          <Button id="add-cohost" icon="person_add" onClick={add}>
            Add co-host
          </Button>
        ) : null}
      </div>
      <div style={{ height: 16 }} />
      {error ? (
        <div style={{ color: "var(--danger)" }}>{error}</div>
      ) : members == null ? (
        <Loading />
      ) : (
        <div style={{ ...panelStyle, padding: 0 }}>
          {members.map((m, i) => (
            <div key={m.id} className="row" style={{ padding: "12px 16px", gap: 16, borderTop: i > 0 ? "1px solid var(--border)" : undefined }}>
              <span className="avatar" style={{ width: 40, height: 40, background: "var(--sage)", color: "var(--ink)" }}>
                {memberDisplayName(m)[0].toUpperCase()}
              </span>
              <div className="grow">
                <div>{memberDisplayName(m)}</div>
                <div className="muted" style={{ fontSize: 13.5 }}>
                  {[m.email ?? "", m.status === "invited" ? "Invite sent" : ""].filter(Boolean).join(" · ")}
                </div>
              </div>
              <span className="chip">{roleName(m.role)}</span>
            </div>
          ))}
          {members.length <= 1 ? <div style={{ padding: 18, color: "var(--muted)" }}>No co-hosts yet. Add a manager or an executive to share the work.</div> : null}
        </div>
      )}
    </div>
  );
}

function AddCoHostSheet({ membership, state, close }: { membership: Membership; state: { invited: boolean }; close: (v?: boolean) => void }) {
  const app = useApp();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrgRoleValue>("staff");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    const e = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return setError("Enter a valid email address");
    setSending(true);
    setError(null);
    try {
      await app.api.post(`/api/orgs/${membership.orgId}/invites`, { email: e, role });
      app.snack(`Invitation sent to ${e}`);
      state.invited = true;
      close(true);
    } catch (err) {
      if (err instanceof ApiException) setError(err.message);
    } finally {
      setSending(false);
    }
  };
  const perms = rolePerms[role];
  const level = (text: string, on: boolean, color: string) => (
    <span style={{ marginLeft: 4, padding: "4px 8px", background: on ? color : "#fff", border: `1px solid ${on ? color : "var(--line)"}`, borderRadius: 6, fontSize: 12, color: on ? "#fff" : "var(--muted)", fontWeight: on ? 600 : undefined, whiteSpace: "nowrap" }}>{text}</span>
  );
  return (
    <div className="col" style={{ height: "100%" }}>
      <div className="row" style={{ padding: "10px 16px 10px 8px" }}>
        <IconButton icon="close" title="Close" onClick={() => close()} />
        <span style={{ fontSize: 18, fontWeight: 700 }}>Add co-host</span>
      </div>
      <hr className="divider" />
      <div className="grow" style={{ overflow: "auto", padding: 20 }}>
        <TextField id="cohost-email" label="Email" placeholder="name@example.com" type="email" value={email} onChange={setEmail} helper="An invitation will be sent to this email address." />
        <div style={{ fontWeight: 700, marginTop: 18, marginBottom: 8 }}>Role</div>
        <div className="wrap" style={{ gap: 8 }}>
          {(["manager", "staff", "read_only"] as OrgRoleValue[]).map((r) => (
            <button key={r} id={`cohost-role-${r}`} className={`chip choice${role === r ? " selected" : ""}`} onClick={() => setRole(r)}>
              {role === r ? <Icon name="check" size={16} /> : null}
              {roleName(r)}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>{roleDescription(role)}</div>
        <div style={{ fontWeight: 700, marginTop: 18 }}>Access</div>
        <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{`What a ${roleName(role)} can do. It applies to every property in ${membership.orgName}.`}</div>
        <div style={{ ...panelStyle, padding: "4px 14px", marginTop: 8 }}>
          {accessModules.map(([label, read, write], i) => (
            <div key={label} className="row" style={{ padding: "10px 0", borderTop: i > 0 ? "1px solid var(--border)" : undefined }}>
              <span className="grow" style={{ fontWeight: 600, fontSize: 13.5 }}>
                {label}
              </span>
              {level("No access", !perms.has(read), "var(--danger)")}
              {level("Read only", perms.has(read) && !perms.has(write), "var(--clay)")}
              {level("Full access", perms.has(write), "var(--forest)")}
            </div>
          ))}
        </div>
        {error ? <div style={{ color: "var(--danger)", paddingTop: 12 }}>{error}</div> : null}
      </div>
      <hr className="divider" />
      <div className="row" style={{ padding: 14, justifyContent: "flex-end", gap: 8 }}>
        <Button kind="text" onClick={() => close()}>
          Cancel
        </Button>
        <Button id="send-cohost-invite" icon="mail" disabled={sending} onClick={send}>
          Send invite
        </Button>
      </div>
    </div>
  );
}
