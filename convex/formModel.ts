/*
 * Rules for the shopping-updates waitlist and the contact form, shared by the
 * website routes (src/app/api/{subscribe,contact}) and the Convex functions
 * (convex/{waitlist,contact}.ts), which check again for direct callers. No
 * Convex imports, so both sides can use it.
 *
 * Every error message here depends only on the input, never on stored data.
 */

/** Where a waitlist signup came from. Anything else is stored as `other`. */
export const waitlistSources = ["home", "footer", "seasonal-analysis-footer"] as const;
export type WaitlistSource = (typeof waitlistSources)[number] | "other";

export function waitlistSource(value: unknown): WaitlistSource {
  return typeof value === "string" && (waitlistSources as readonly string[]).includes(value)
    ? (value as WaitlistSource)
    : "other";
}

export const FIELD_LIMITS = {
  email: 254,
  name: 50,
  messageMin: 10,
  messageMax: 1000,
  utm: 100,
} as const;

/**
 * Rate limits (T14.6, owner-approved initial values), counted in Convex
 * (convex/rateLimits.ts) by the form mutations. Change them here only.
 */
export const FORM_RATE_LIMITS = {
  waitlistPerClient: { max: 5, windowMs: 15 * 60 * 1000 },
  waitlistGlobal: { max: 200, windowMs: 60 * 60 * 1000 },
  contactPerClient: { max: 3, windowMs: 15 * 60 * 1000 },
  contactGlobal: { max: 50, windowMs: 60 * 60 * 1000 },
  /** An identical contact message within this window is not stored again. */
  contactDuplicateWindowMs: 10 * 60 * 1000,
} as const;

/** Every new or duplicate waitlist signup gets exactly this answer. */
export const WAITLIST_ACCEPTED = "You're on the early access list.";
export const CONTACT_SENT = "Message sent successfully.";
export const INVALID_REQUEST = "Invalid request.";
export const INVALID_EMAIL = "Enter a valid email address.";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// C0 controls, DEL and the C1 range. Line breaks are allowed only in messages.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/;
const MESSAGE_CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
// Campaign tags are short identifiers ("instagram", "spring_2027", "cpc").
const UTM_PATTERN = /^[\p{L}\p{N} ._~+\-:/|()&,!%=#@]+$/u;

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function normalizeFormEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > FIELD_LIMITS.email || CONTROL_CHARACTERS.test(email)) return null;
  return EMAIL_PATTERN.test(email) ? email : null;
}

/** A campaign tag, or undefined when missing or not a plausible tag (never an error). */
export function normalizeUtm(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const tag = value.trim();
  if (!tag || tag.length > FIELD_LIMITS.utm || !UTM_PATTERN.test(tag)) return undefined;
  return tag;
}

function onlyKeys(body: Record<string, unknown>, allowed: readonly string[]) {
  return Object.keys(body).every((key) => allowed.includes(key));
}

function isPlainObject(body: unknown): body is Record<string, unknown> {
  return Boolean(body) && typeof body === "object" && !Array.isArray(body);
}

export type WaitlistInput = {
  email: string;
  source: WaitlistSource;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
};

const WAITLIST_KEYS = ["email", "source", "utmSource", "utmMedium", "utmCampaign", "utmContent"] as const;

export function parseWaitlist(body: unknown): Parsed<WaitlistInput> {
  if (!isPlainObject(body) || !onlyKeys(body, WAITLIST_KEYS)) return { ok: false, error: INVALID_REQUEST };
  for (const key of WAITLIST_KEYS) {
    if (body[key] !== undefined && typeof body[key] !== "string") return { ok: false, error: INVALID_REQUEST };
  }

  const email = normalizeFormEmail(body.email);
  if (!email) return { ok: false, error: INVALID_EMAIL };

  const value: WaitlistInput = { email, source: waitlistSource(body.source) };
  for (const key of ["utmSource", "utmMedium", "utmCampaign", "utmContent"] as const) {
    const tag = normalizeUtm(body[key]);
    if (tag) value[key] = tag;
  }
  return { ok: true, value };
}

export type ContactInput = { firstName: string; lastName: string; email: string; message: string };

const CONTACT_KEYS = ["firstName", "lastName", "email", "message"] as const;

export function parseContact(body: unknown): Parsed<ContactInput> {
  if (!isPlainObject(body) || !onlyKeys(body, CONTACT_KEYS)) return { ok: false, error: INVALID_REQUEST };
  for (const key of CONTACT_KEYS) {
    if (body[key] !== undefined && typeof body[key] !== "string") return { ok: false, error: INVALID_REQUEST };
  }

  const firstName = ((body.firstName as string | undefined) ?? "").trim();
  const lastName = ((body.lastName as string | undefined) ?? "").trim();
  const message = ((body.message as string | undefined) ?? "").trim();
  if (!firstName || !lastName || !message || typeof body.email !== "string" || !body.email.trim()) {
    return { ok: false, error: "All fields are required." };
  }
  if (CONTROL_CHARACTERS.test(firstName) || CONTROL_CHARACTERS.test(lastName) || MESSAGE_CONTROL_CHARACTERS.test(message)) {
    return { ok: false, error: INVALID_REQUEST };
  }
  if (firstName.length > FIELD_LIMITS.name) return { ok: false, error: `First name must be ${FIELD_LIMITS.name} characters or less.` };
  if (lastName.length > FIELD_LIMITS.name) return { ok: false, error: `Last name must be ${FIELD_LIMITS.name} characters or less.` };

  const email = normalizeFormEmail(body.email);
  if (!email) return { ok: false, error: INVALID_EMAIL };

  if (message.length < FIELD_LIMITS.messageMin || message.length > FIELD_LIMITS.messageMax) {
    return {
      ok: false,
      error: `Message must be between ${FIELD_LIMITS.messageMin} and ${FIELD_LIMITS.messageMax} characters.`,
    };
  }
  return { ok: true, value: { firstName, lastName, email, message } };
}
