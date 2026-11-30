/** Persists the signed-in session and a few client-side preferences (localStorage). */
const K = {
  token: "bleiben_token",
  name: "bleiben_name",
  email: "bleiben_email",
  phone: "bleiben_phone",
  org: "bleiben_active_org",
  invite: "bleiben_pending_invite",
};

function read(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null | undefined) {
  if (typeof window === "undefined") return;
  try {
    if (value == null || value === "") window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

export class SessionStore {
  token: string | null = null;
  name: string | null = null;
  email: string | null = null;
  phone: string | null = null;
  /** Organisation used for org-scoped requests (sent as `X-Org-Id`). */
  activeOrgId: number | null = null;
  /** Invite token from an emailed link, kept until the user has signed in. */
  pendingInviteToken: string | null = null;

  get isSignedIn() {
    return !!this.token;
  }

  load() {
    this.token = read(K.token);
    this.name = read(K.name);
    this.email = read(K.email);
    this.phone = read(K.phone);
    const org = read(K.org);
    this.activeOrgId = org ? Number(org) : null;
    this.pendingInviteToken = read(K.invite);
  }

  save(v: { token: string; name?: string | null; email?: string | null; phone?: string | null }) {
    this.token = v.token;
    this.name = v.name ?? null;
    this.email = v.email ?? null;
    this.phone = v.phone ?? null;
    write(K.token, v.token);
    write(K.name, this.name);
    write(K.email, this.email);
    write(K.phone, this.phone);
  }

  setActiveOrg(orgId: number | null) {
    this.activeOrgId = orgId;
    write(K.org, orgId == null ? null : String(orgId));
  }

  setPendingInvite(token: string | null) {
    this.pendingInviteToken = token;
    write(K.invite, token);
  }

  clear() {
    this.token = this.name = this.email = this.phone = null;
    this.activeOrgId = null;
    for (const k of [K.token, K.name, K.email, K.phone, K.org]) write(k, null);
  }
}
