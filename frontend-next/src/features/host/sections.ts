/** One entry in the Host Control Center nav (MVP plan §1 navigation). */
export interface HostSection {
  key: string;
  label: string;
  icon: string;
  /** Needed to open the section; null = any member. */
  permission?: string;
  built: boolean;
  summary: string[];
  /** Shown in the top nav (Settings, Billing and Help open from the right-hand icons). */
  inNav: boolean;
}

const s = (key: string, label: string, icon: string, o: Partial<HostSection> = {}): HostSection => ({ key, label, icon, built: false, summary: [], inNav: true, ...o });

export const hostSections: HostSection[] = [
  s("dashboard", "Dashboard", "space_dashboard", {
    permission: "dashboard.read",
    built: true,
    summary: ["Bookings today, upcoming, by status and by source", "Today's check-ins and check-outs", "Available, booked and blocked units", "Advance collected and balances pending"],
  }),
  s("calendar", "Calendar", "calendar_month", {
    permission: "calendar.read",
    built: true,
    summary: ["Timeline of every room and unit", "Block and unblock dates with a reason", "15-minute holds and overlap prevention"],
  }),
  s("properties", "Properties", "holiday_village", { permission: "properties.read", built: true }),
  s("reservations", "Reservations", "event_available", {
    permission: "bookings.read",
    built: true,
    summary: ["Direct, manual and imported bookings in one list", "Create, edit, cancel, check in and check out", "Record payments, advance and balance"],
  }),
  s("expenses", "Expenses", "account_balance_wallet", { permission: "expenses.read", built: true }),
  s("inbox", "Inbox", "inbox", { permission: "notifications.read", built: true }),
  s("channels", "Channel Manager", "sync_alt", { permission: "channels.read", built: true, inNav: false }),
  s("settings", "Settings", "settings", { permission: "org.read", built: true, inNav: false }),
  s("billing", "Subscription & Billing", "workspace_premium", { permission: "org.read", built: true, inNav: false }),
  s("support", "Help", "help", { built: true, inNav: false }),
];

/** The section in a `/host` or `/host/<section>` route (unknown → properties). */
export function hostSectionKey(key: string | undefined | null): string {
  if (!key) return "properties";
  return hostSections.some((x) => x.key === key) ? key : "properties";
}
