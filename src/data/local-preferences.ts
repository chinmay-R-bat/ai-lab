const savedPlacesKey = "wayfinder:saved-places";
const settingsKey = "wayfinder:preferences";

export type LocalPreferences = {
  currency: string;
  pace: string;
  travellers: number;
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function readSavedPlaces() {
  const stored = window.localStorage.getItem(savedPlacesKey);
  if (!stored) return [];

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("Saved places could not be read from this browser.");
  }
  if (!isStringArray(value)) {
    throw new Error("Saved places have an unexpected format.");
  }
  return value;
}

export function saveSavedPlaces(ids: string[]) {
  window.localStorage.setItem(savedPlacesKey, JSON.stringify(ids));
}

export function readLocalPreferences(): LocalPreferences {
  const stored = window.localStorage.getItem(settingsKey);
  if (!stored) return { currency: "INR", pace: "balanced", travellers: 2 };

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("Local preferences could not be read from this browser.");
  }
  if (!value || typeof value !== "object") {
    throw new Error("Local preferences have an unexpected format.");
  }
  const settings = value as Partial<LocalPreferences>;
  if (
    typeof settings.currency !== "string" ||
    !["INR", "USD", "EUR", "GBP"].includes(settings.currency) ||
    typeof settings.pace !== "string" ||
    !["relaxed", "balanced", "packed"].includes(settings.pace) ||
    typeof settings.travellers !== "number" ||
    !Number.isInteger(settings.travellers) ||
    settings.travellers < 1 ||
    settings.travellers > 20
  ) {
    throw new Error("Local preferences have an unexpected format.");
  }
  return {
    currency: settings.currency,
    pace: settings.pace,
    travellers: settings.travellers,
  };
}

export function saveLocalPreferences(value: LocalPreferences) {
  window.localStorage.setItem(settingsKey, JSON.stringify(value));
}
