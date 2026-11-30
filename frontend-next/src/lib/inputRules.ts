/**
 * Shared field rules (port of core/util/input_rules.dart): what a field
 * accepts while typing (filters) and how its value is checked (validators).
 */
export type InputFilter = (next: string, old: string) => string;

export const filters = {
  /** Whole numbers (counts, OTP codes, prices in whole rupees, PIN codes). */
  digits: ((next: string) => next.replace(/\D/g, "")) as InputFilter,
  /** Amounts: digits with at most one decimal point and 2 decimals. */
  amount: ((next: string, old: string) => {
    const t = next.replace(/[^0-9.]/g, "");
    return /^\d*\.?\d{0,2}$/.test(t) ? t : old;
  }) as InputFilter,
  /** Signed amounts / percentages (e.g. -15 or 10.5). */
  signedAmount: ((next: string, old: string) => {
    const t = next.replace(/[^0-9.-]/g, "");
    return /^-?\d*\.?\d{0,2}$/.test(t) ? t : old;
  }) as InputFilter,
  /** Phone numbers: digits, a leading +, spaces and dashes; max 16 characters. */
  phone: ((next: string) => next.replace(/[^0-9+\- ]/g, "").slice(0, 16)) as InputFilter,
  /** People's names: letters (any language), spaces, dot, apostrophe, hyphen. */
  name: ((next: string) => next.replace(/[^\p{L}\p{M} .'-]/gu, "").slice(0, 80)) as InputFilter,
  /** Upper-case letters and digits only (IFSC, PAN, GSTIN). */
  code:
    (max: number): InputFilter =>
    (next: string) =>
      next.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, max),
  /** Max length only. */
  max:
    (max: number): InputFilter =>
    (next: string) =>
      next.slice(0, max),
};

const emailRe = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const phoneRe = /^\+?[0-9][0-9 -]{8,15}$/;
const nameRe = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;

export const isEmail = (v: string) => emailRe.test(v.trim());
export function isPhone(v: string) {
  const t = v.trim();
  const count = t.replace(/\D/g, "").length;
  return phoneRe.test(t) && count >= 10 && count <= 13;
}
export const isName = (v: string) => v.trim().length >= 2 && nameRe.test(v.trim());

export type Validator = (v: string) => string | null;

export const requiredName = (v: string, what = "your full name") =>
  (v ?? "").trim() === "" ? `Enter ${what}` : isName(v) ? null : "Use letters only";
export const requiredPhone = (v: string) =>
  (v ?? "").trim() === "" ? "Enter a phone number" : isPhone(v) ? null : "Enter a valid 10-digit phone number";
export const optionalPhone = (v: string) => ((v ?? "").trim() === "" ? null : requiredPhone(v));
export const requiredEmail = (v: string) =>
  (v ?? "").trim() === "" ? "Enter an email address" : isEmail(v) ? null : "Enter a valid email address (name@example.com)";
export const optionalEmail = (v: string) => ((v ?? "").trim() === "" ? null : requiredEmail(v));
