"use client";

import React from "react";
import { Icon, useWidth } from "./ui";
import type { useApp } from "./app-provider";

type App = ReturnType<typeof useApp>;

/** Logo mark + wordmark. */
export function BleibenWordmark({ dark = false }: { dark?: boolean }) {
  // Smaller on phones so the nav buttons keep their room.
  const compact = useWidth() < 420;
  const size = compact ? 20 : 25;
  return (
    <span className="row" style={{ gap: compact ? 8 : 10 }} aria-label="Bleiben">
      <span className="center" style={{ width: compact ? 30 : 36, height: compact ? 30 : 36, background: dark ? "#fff" : "var(--forest)", borderRadius: 9 }}>
        <Icon name="home" size={compact ? 18 : 21} color={dark ? "var(--forest)" : "#FFFEF7"} />
      </span>
      <span className="display" style={{ fontSize: size, fontWeight: 700, letterSpacing: -size * 0.056, color: dark ? "#fff" : "var(--ink)" }}>
        bleiben<span style={{ color: "var(--terra)", letterSpacing: 0 }}>.</span>
      </span>
    </span>
  );
}

/** Outlined pill with an avatar and a menu icon that opens the account sheet. */
export function AccountMenuButton({ onPressed, initial }: { onPressed: () => void; initial?: string | null }) {
  return (
    <button
      type="button"
      title="Menu and account"
      aria-label="Menu and account"
      onClick={onPressed}
      className="row"
      style={{ gap: 8, padding: "6px 12px 6px 6px", border: "1.5px solid var(--line)", borderRadius: 999, background: "transparent", cursor: "pointer", color: "var(--ink)" }}
    >
      <span className="avatar" style={{ width: 30, height: 30, background: initial ? "var(--forest)" : "var(--mist)", fontSize: 14 }}>
        {initial ? initial : <Icon name="person" size={19} fill color="var(--muted)" />}
      </span>
      <Icon name="menu" size={20} />
    </button>
  );
}

/** What an account-menu item does when tapped. */
export type AccountAction = "signIn" | "createListing" | "hostControl" | "bookStay" | "listProperty" | "about" | "trips" | "accountSettings" | "contact" | "help" | "logout";

interface AccountMenuItem {
  action: AccountAction;
  label: string;
  icon: string;
}

/** Grouped account-menu items for the current session (first group emphasised). */
export function accountMenuGroups(signedIn: boolean): AccountMenuItem[][] {
  const groups: AccountMenuItem[][] = [
    signedIn ? [] : [{ action: "signIn", label: "Sign up / Sign in", icon: "login" }],
    [
      ...(signedIn
        ? [
            { action: "createListing" as const, label: "Create your listing", icon: "add_circle" },
            { action: "hostControl" as const, label: "Host Control Center", icon: "dashboard" },
          ]
        : []),
      { action: "bookStay", label: "Book your stay", icon: "travel_explore" },
      { action: "listProperty", label: "List your property", icon: "add_home" },
      { action: "about", label: "About us", icon: "info" },
      ...(signedIn ? [{ action: "trips" as const, label: "Trips", icon: "luggage" }] : []),
      ...(signedIn ? [{ action: "accountSettings" as const, label: "Account settings", icon: "manage_accounts" }] : []),
      { action: "contact", label: "Contact us", icon: "mail" },
      { action: "help", label: "Help centre", icon: "help" },
    ],
    signedIn ? [{ action: "logout", label: "Log out", icon: "logout" }] : [],
  ];
  return groups.filter((g) => g.length > 0);
}

/** Slides the account menu in from the right; resolves to the tapped action. */
export function showAccountSheet(app: App, o: { signedIn: boolean; displayName?: string | null }): Promise<AccountAction | undefined> {
  return app.openSide<AccountAction>((close) => <AccountSheet signedIn={o.signedIn} displayName={o.displayName} close={close} />, { width: 385 });
}

function AccountSheet({ signedIn, displayName, close }: { signedIn: boolean; displayName?: string | null; close: (a?: AccountAction) => void }) {
  const groups = accountMenuGroups(signedIn);
  const name = displayName?.trim() ?? "";
  const initial = name ? name[0].toUpperCase() : null;
  return (
    <div>
      <div className="row" style={{ padding: "18px 12px 18px 20px", gap: 12 }}>
        <span className="avatar" style={{ width: 34, height: 34, background: signedIn && initial ? "var(--ink)" : "var(--mist)", fontWeight: 600, fontSize: 15 }}>
          {signedIn && initial ? initial : <Icon name="person" fill size={22} color="var(--muted)" />}
        </span>
        <div className="grow ellipsis" style={{ fontSize: 15, fontWeight: 600 }}>
          {signedIn && displayName ? displayName : "Hey there!"}
        </div>
        <button className="icon-btn" title="Close account menu" aria-label="Close account menu" onClick={() => close()}>
          <Icon name="close" size={22} />
        </button>
      </div>
      {groups.map((g, gi) => (
        <div key={gi} style={{ borderTop: "1px solid var(--line)" }}>
          {g.map((item) => (
            <button
              key={item.action}
              className="list-tile"
              style={{ background: gi === 0 ? "var(--mist)" : undefined, padding: "12px 20px", gap: 14 }}
              onClick={() => close(item.action)}
            >
              <Icon name={item.icon} size={19} color={gi === 0 ? "var(--forest)" : "var(--muted)"} />
              <span style={{ fontSize: 14.5, fontWeight: gi === 0 ? 600 : 400 }}>{item.label}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
