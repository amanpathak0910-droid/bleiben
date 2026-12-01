"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, useAuth } from "@/components/app-provider";
import { AccountMenuButton, BleibenWordmark, showAccountSheet } from "@/components/brand";
import { Button, Chip, Icon, Loading, Tabs, useWidth } from "@/components/ui";
import type { Json } from "@/lib/api";
import { BookingsApi } from "../bookings/api";
import { NotificationsScreen } from "../notifications/notifications-screen";
import { SupportScreen } from "../support/support-screen";
import { DashboardScreen } from "../dashboard/dashboard-screen";
import { CalendarScreen } from "../calendar/calendar-screen";
import { PropertiesScreen } from "../properties/properties-screen";
import { ReservationsScreen } from "../reservations/reservations-screen";
import { ExpensesScreen } from "../expenses/expenses-screen";
import { InboxScreen } from "../inbox/inbox-screen";
import { ChannelsScreen } from "../channels/channels-screen";
import { SettingsScreen } from "../settings/settings-screen";
import { BillingScreen } from "../billing/billing-screen";
import { hostSectionKey, hostSections, HostSection } from "./sections";
import { openWizardRoute } from "../stays/wizard-route";

/** Every module uses the same centred content width (the calendar keeps the full width). */
const CONTENT_MAX_WIDTH = 1440;

function planLabel(p: Json): string {
  const ends = p.status_ends == null ? null : Math.floor((new Date(p.status_ends).getTime() - Date.now()) / 86400000) + 1;
  switch (p.status) {
    case "trialing":
      return `Trial · ${ends ?? 0} day${ends === 1 ? "" : "s"} left`;
    case "grace":
      return "Read-only · renew";
    case "expired":
      return "Expired · renew";
    default:
      return `${p.plan_name}`;
  }
}

/**
 * The logged-in host workspace (port of host_control_center.dart): top nav,
 * one section at a time at /host/<section>, account menu on the right.
 */
export function HostControlCenter({ initialSection }: { initialSection: string }) {
  const app = useApp();
  const auth = useAuth();
  const router = useRouter();
  const width = useWidth();
  const [section, setSectionState] = useState(hostSectionKey(initialSection));
  const [unread, setUnread] = useState(0);
  const [plan, setPlan] = useState<Json | null>(null);
  const [expenseOpens, setExpenseOpens] = useState(0);
  /** Opens Add expense when Expenses is shown from the dashboard quick action. */
  const [addExpenseOnOpen, setAddExpenseOnOpen] = useState(false);
  const bookings = useRef(new BookingsApi(app.api)).current;
  const m = auth.activeMembership;

  /** Keeps the address bar at /host/<section> so a refresh reopens this section. */
  const setSection = useCallback((key: string) => {
    setSectionState(key);
    window.history.replaceState(null, "", `/host/${key}`);
  }, []);

  useEffect(() => {
    if (window.location.pathname !== `/host/${section}`) window.history.replaceState(null, "", `/host/${section}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Not signed in: the host area isn't available; land on the homepage.
  useEffect(() => {
    if (auth.ready && !auth.isSignedIn) router.replace("/");
  }, [auth.ready, auth.isSignedIn, auth.version, router]);

  /** Inbox badge = unread notifications + unread guest conversations. */
  const refreshUnread = useCallback(async () => {
    const mm = auth.activeMembership;
    if (!mm) return;
    let n = 0;
    for (const path of ["/api/notifications/unread-count", ...(mm.can("messages.read") ? ["/api/messages/unread-count"] : [])]) {
      try {
        n += Number((await app.api.get(path)).count);
      } catch {
        // Badge is best-effort (e.g. guest messages not in the plan).
      }
    }
    setUnread(n);
  }, [app.api, auth]);

  const refreshPlan = useCallback(async () => {
    try {
      setPlan(await app.api.get("/api/billing"));
    } catch {
      // Shown when available.
    }
  }, [app.api]);

  useEffect(() => {
    if (!auth.ready || !auth.isSignedIn) return;
    if (auth.memberships.length === 0) auth.ensureOrganization();
    refreshUnread();
    refreshPlan();
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.ready, auth.isSignedIn, m?.orgId]);

  /** Opens the listing wizard (new draft, or [draft] to continue/edit). */
  const openWizard = useCallback((draft?: Json) => openWizardRoute(router, draft, `/host/${section}`), [router, section]);

  const openMenu = async () => {
    const action = await showAccountSheet(app, { signedIn: true, displayName: auth.displayName });
    switch (action) {
      case "accountSettings":
        router.push("/account");
        break;
      case "createListing":
      case "listProperty":
        openWizard();
        break;
      case "logout":
        auth.logout();
        break;
      default:
        break;
    }
  };

  const allowed = (s: HostSection) => s.permission == null || (m?.can(s.permission) ?? false);
  const current = hostSections.find((s) => s.key === section)!;
  const wide = width >= 1000;
  const name = auth.displayName.trim();
  const initial = name ? name[0].toUpperCase() : null;

  const buildSection = (key: string) => {
    const mm = m!;
    // Keyed by org so switching organisation reloads the section.
    switch (key) {
      case "dashboard":
        return (
          <DashboardScreen
            key={`dashboard-${mm.orgId}`}
            api={bookings}
            membership={mm}
            hostName={auth.displayName}
            onCreateProperty={() => openWizard()}
            onOpenSection={setSection}
            onAddExpense={() => {
              setAddExpenseOnOpen(true);
              setExpenseOpens((x) => x + 1);
              setSection("expenses");
            }}
          />
        );
      case "inbox":
        return <InboxHub key={`inbox-${mm.orgId}`} bookings={bookings} inboxInPlan={((plan?.features as string[]) ?? null)?.includes("inbox") ?? true} onUnreadChanged={refreshUnread} />;
      case "channels":
        return <ChannelsScreen key={`channels-${mm.orgId}`} api={app.api} bookings={bookings} membership={mm} />;
      case "settings":
        return <SettingsScreen key={`settings-${mm.orgId}`} api={app.api} membership={mm} />;
      case "billing":
        return <BillingScreen key={`billing-${mm.orgId}`} api={app.api} membership={mm} onChanged={refreshPlan} />;
      case "support":
        return <SupportScreen />;
      case "expenses":
        return <ExpensesScreen key={`expenses-${mm.orgId}-${expenseOpens}`} api={app.api} membership={mm} openAddOnStart={addExpenseOnOpen} onAddConsumed={() => setAddExpenseOnOpen(false)} />;
      case "calendar":
        return <CalendarScreen key={`calendar-${mm.orgId}`} api={bookings} membership={mm} />;
      case "reservations":
        return <ReservationsScreen key={`reservations-${mm.orgId}`} api={bookings} membership={mm} />;
      default:
        return <PropertiesScreen key="properties" membership={mm} onCreate={() => openWizard()} onEditListing={(raw) => openWizard(raw)} onOpenSection={setSection} />;
    }
  };

  if (!auth.ready || !auth.isSignedIn) return <Loading style={{ height: "100vh" }} />;

  return (
    <div className="col" style={{ height: "100vh", background: "var(--paper)" }}>
      <div className="row" style={{ height: 68, padding: `0 ${wide ? 32 : 12}px`, borderBottom: "1px solid var(--line)", flexShrink: 0 }}>
        <button onClick={() => router.push("/")} style={{ background: "none", border: "none", padding: "6px 0", cursor: "pointer" }} aria-label="Bleiben home">
          <BleibenWordmark />
        </button>
        <div style={{ width: 16 }} />
        <div className="grow row hide-scrollbar" style={{ overflowX: "auto" }}>
          {hostSections
            .filter((s) => s.inNav)
            .map((s) => {
              const sel = s.key === section;
              const color = sel ? "var(--forest)" : "var(--muted)";
              const badge = s.key === "inbox" ? unread : 0;
              return (
                <button
                  key={s.key}
                  title={s.label}
                  onClick={() => setSection(s.key)}
                  className="row host-nav"
                  style={{ gap: 8, padding: "10px 12px", background: "none", border: "none", borderBottom: `2px solid ${sel ? "var(--forest)" : "transparent"}`, cursor: "pointer", color, flexShrink: 0 }}
                >
                  <span style={{ position: "relative", display: "inline-flex" }}>
                    <Icon name={s.icon} size={20} color={color} />
                    {badge > 0 ? (
                      <span className="badge" style={{ position: "absolute", top: -7, right: -7, fontSize: 10, height: 16, minWidth: 16, padding: "0 4px" }}>
                        {badge}
                      </span>
                    ) : null}
                  </span>
                  {wide ? <span style={{ fontSize: 15, fontWeight: sel ? 600 : 400 }}>{s.label}</span> : null}
                </button>
              );
            })}
        </div>
        {plan != null && width >= 1500 ? (
          <Chip icon="workspace_premium" onClick={() => setSection("billing")} style={{ marginRight: 6 }}>
            <span id="plan-chip">{planLabel(plan)}</span>
          </Chip>
        ) : plan != null ? (
          <button
            id="plan-chip"
            className="icon-btn"
            title={planLabel(plan)}
            onClick={() => setSection("billing")}
            style={{ color: ["grace", "expired"].includes(plan.status) ? "var(--danger)" : section === "billing" ? "var(--forest)" : undefined }}
          >
            <Icon name="workspace_premium" />
          </button>
        ) : null}
        <button className="icon-btn" title="Help" onClick={() => setSection("support")} style={{ color: section === "support" ? "var(--forest)" : undefined }}>
          <Icon name="help" />
        </button>
        <button id="open-settings" className="icon-btn" title="Settings" onClick={() => setSection("settings")} style={{ color: section === "settings" ? "var(--forest)" : undefined }}>
          <Icon name="settings" />
        </button>
        <div style={{ width: 6 }} />
        <AccountMenuButton onPressed={openMenu} initial={initial} />
      </div>
      {plan != null && ["grace", "expired"].includes(plan.status) ? (
        <div id="plan-banner" className="row" style={{ background: plan.status === "expired" ? "var(--danger-soft)" : "var(--warning-soft)", padding: "10px 24px", gap: 10 }}>
          <Icon name="lock_clock" color={plan.status === "expired" ? "var(--danger)" : "var(--warning-ink)"} />
          <span className="grow" style={{ fontWeight: 500, color: plan.status === "expired" ? "var(--danger)" : "var(--warning-ink)" }}>
            {plan.status === "expired"
              ? "Your subscription has expired. Everything is read-only and your booking page is closed to new bookings."
              : `Your ${plan.reason === "trial_ended" ? "free trial has ended" : "plan needs renewing"}. You can view everything, but changes are paused.`}
          </span>
          <Button kind="text" onClick={() => setSection("billing")}>
            Choose a plan
          </Button>
        </div>
      ) : null}
      <div className="grow" style={{ overflow: section === "calendar" || section === "inbox" ? "hidden" : "auto", minHeight: 0 }}>
        {m == null ? (
          <Loading style={{ height: "100%" }} />
        ) : !allowed(current) ? (
          <div className="center muted" style={{ height: "100%", textAlign: "center", padding: 24 }}>
            Your role doesn&apos;t include this section. Ask an owner or manager for access.
          </div>
        ) : current.built ? (
          section === "calendar" ? (
            buildSection(section)
          ) : (
            <div style={{ maxWidth: CONTENT_MAX_WIDTH, margin: "0 auto", height: "100%" }}>{buildSection(section)}</div>
          )
        ) : (
          <ComingNext section={current} />
        )}
      </div>
    </div>
  );
}

function ComingNext({ section }: { section: HostSection }) {
  return (
    <div className="center" style={{ height: "100%" }}>
      <div className="col" style={{ maxWidth: 520, padding: 24, alignItems: "center" }}>
        <Icon name={section.icon} size={40} color="var(--forest)" />
        <div style={{ fontFamily: "var(--font-display)", letterSpacing: "-0.035em", fontSize: 22, fontWeight: 600, marginTop: 12 }}>{section.label}</div>
        <div className="muted" style={{ marginTop: 6 }}>
          Coming next in this release
        </div>
        <div style={{ height: 18 }} />
        {section.summary.map((line) => (
          <div key={line} className="row" style={{ padding: "4px 0", gap: 10, alignSelf: "stretch" }}>
            <Icon name="check_circle" size={18} color="var(--forest)" />
            <span style={{ fontSize: 15 }}>{line}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Inbox: notifications plus (when the plan includes it) guest conversations. */
function InboxHub({ bookings, inboxInPlan, onUnreadChanged }: { bookings: BookingsApi; inboxInPlan: boolean; onUnreadChanged: () => void }) {
  const app = useApp();
  const auth = useAuth();
  const m = auth.activeMembership!;
  const wide = useWidth() >= 900;
  const messages = m.can("messages.read");
  const [tab, setTab] = useState(0);
  const pad = wide ? 32 : 12;
  return (
    <div className="col" style={{ height: "100%" }}>
      <div style={{ padding: `14px ${pad}px 0` }}>
        <Tabs tabs={["Notifications", ...(messages ? ["Guest messages"] : [])]} index={tab} onChange={setTab} />
      </div>
      <div className="grow" style={{ minHeight: 0 }}>
        {tab === 0 ? (
          <div style={{ padding: `14px ${pad}px 0`, height: "100%" }}>
            <NotificationsScreen api={app.api} bookings={bookings} membership={m} onChanged={onUnreadChanged} />
          </div>
        ) : inboxInPlan ? (
          <InboxScreen api={app.api} bookings={bookings} membership={m} onUnreadChanged={onUnreadChanged} />
        ) : (
          <div className="center muted" style={{ height: "100%" }}>
            Guest messages are part of the Growth plan.
          </div>
        )}
      </div>
    </div>
  );
}
