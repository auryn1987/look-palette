import { CONSENT_STORAGE_KEY, type ConsentChoice, serializeConsent } from "@/lib/consent";

/** Fired on this window when the choice changes or the preferences should open. */
const CHANGE_EVENT = "lookpalette:consent-change";
export const OPEN_PREFERENCES_EVENT = "lookpalette:open-privacy-choices";

// Used when localStorage is unavailable (e.g. blocked storage): the choice
// then lasts until the page is closed.
let memoryValue: string | null = null;

export function readConsentRaw(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? memoryValue;
  } catch {
    return memoryValue;
  }
}

export function writeConsent(choice: ConsentChoice) {
  const value = serializeConsent(choice);
  memoryValue = value;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
  } catch {
    // Keep the in-memory copy.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Notifies on changes in this tab and, through `storage` events, in other tabs. */
export function subscribeConsent(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CONSENT_STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function openPrivacyChoices() {
  window.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT));
}
