import type { Json } from "@/lib/api";

const KEY = "bleiben_wizard_draft";
const RETURN = "bleiben_wizard_return";

type Router = { push: (href: string) => void };

/**
 * Opens the add-property wizard (pushed over the current page, as in the
 * Flutter app). A draft to continue is handed over through sessionStorage.
 */
export function openWizardRoute(router: Router, draft?: Json, returnTo?: string) {
  try {
    if (draft) sessionStorage.setItem(KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(KEY);
    if (returnTo) sessionStorage.setItem(RETURN, returnTo);
    else sessionStorage.removeItem(RETURN);
  } catch {
    /* storage unavailable */
  }
  router.push(draft?.id ? `/list-property?draft=${draft.id}` : "/list-property");
}

/** The draft handed over by [openWizardRoute] (when its id matches). */
export function takeWizardDraft(id: string | null): Json | null {
  if (!id) return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return String(d.id) === id ? d : null;
  } catch {
    return null;
  }
}

export function wizardReturnTo(): string | null {
  try {
    return sessionStorage.getItem(RETURN);
  } catch {
    return null;
  }
}
