import { API_BASE_URL } from "./config";
import type { SessionStore } from "./session";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Json = any;

export class ApiException extends Error {
  statusCode?: number;
  /** Decoded error body, e.g. `retry_after` or `missing`. */
  body?: Record<string, Json> | null;
  constructor(message: string, statusCode?: number, body?: Record<string, Json> | null) {
    super(message);
    this.statusCode = statusCode;
    this.body = body;
  }
  toString() {
    return this.message;
  }
}

/** Error text for anything thrown by an API call (the `{detail}` message). */
export function errorText(e: unknown): string {
  if (e instanceof ApiException) return e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}

export class ApiClient {
  constructor(public session: SessionStore) {}

  private headers(auth = true): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (auth && this.session.token) {
      h["Authorization"] = `Bearer ${this.session.token}`;
      if (this.session.activeOrgId != null) h["X-Org-Id"] = String(this.session.activeOrgId);
    }
    return h;
  }

  get(path: string): Promise<Json> {
    return this.send("GET", path);
  }
  post(path: string, body: Record<string, Json>, opts: { auth?: boolean } = {}): Promise<Json> {
    return this.send("POST", path, body, opts.auth ?? true);
  }
  patch(path: string, body: Record<string, Json>): Promise<Json> {
    return this.send("PATCH", path, body);
  }
  put(path: string, body: Record<string, Json>): Promise<Json> {
    return this.send("PUT", path, body);
  }
  async delete(path: string): Promise<void> {
    await this.send("DELETE", path);
  }

  private async send(method: string, path: string, body?: Record<string, Json>, auth = true): Promise<Json> {
    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: this.headers(auth),
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiException(`Cannot reach the Bleiben API at ${API_BASE_URL}`);
    }
    const text = await res.text();
    if (res.status === 204 || text.length === 0) {
      if (res.status >= 400) throw new ApiException(`Request failed (${res.status})`, res.status);
      return null;
    }
    let decoded: Json;
    try {
      decoded = JSON.parse(text);
    } catch {
      decoded = text;
    }
    if (res.status >= 400) {
      const map = decoded && typeof decoded === "object" && !Array.isArray(decoded) ? decoded : null;
      const message = map?.detail != null ? String(map.detail) : `Request failed (${res.status})`;
      throw new ApiException(message, res.status, map);
    }
    return decoded;
  }
}
