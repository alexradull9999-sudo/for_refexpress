/**
 * Utility for tracking Yandex Metrika goals
 */
export const METRIKA_COUNTER_ID = 112146503;

export const trackGoal = (goalName: string, data?: any) => {
  // 1. Console Log with styled styling
  console.log(
    `%c🎯 [Yandex.Metrika Goal] %c${goalName}`,
    "color: #f25a24; font-weight: bold; font-family: monospace; font-size: 12px;",
    "color: #ffffff; background-color: #1a2a4a; padding: 2px 6px; border-radius: 4px; font-weight: bold;",
    data || ""
  );

  // 2. Standard Yandex Metrika call
  if (typeof window !== "undefined") {
    const ymFunc = (window as any).ym;
    const metrikaId = (window as any)._ym_counter_id || METRIKA_COUNTER_ID;

    if (typeof ymFunc === "function") {
      try {
        ymFunc(metrikaId, "reachGoal", goalName, data);
      } catch (err) {
        console.error(`Failed to trigger ym reachGoal "${goalName}":`, err);
      }
    }
  }

  // 3. Dispatch brief custom event for our visual Toast notifications
  if (typeof window !== "undefined") {
    const event = new CustomEvent("metrika_goal_triggered", {
      detail: { goalName, timestamp: new Date().toLocaleTimeString(), data }
    });
    window.dispatchEvent(event);
  }
};

const UTM_FIELD_IDS = {
  source: 579109,
  medium: 579111,
  campaign: 579113,
  term: 579115,
  content: 579117,
} as const;

export function cleanUtm(input: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!input || typeof input !== "object") return result;
  for (const name of Object.keys(UTM_FIELD_IDS)) {
    const key = "utm_" + name;
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) result[key] = value.trim().slice(0, 255);
  }
  return result;
}

export function getUtmParams(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const incoming = cleanUtm(Object.fromEntries(new URLSearchParams(window.location.search)));
  try {
    if (Object.keys(incoming).length) localStorage.setItem("ref_express_utm", JSON.stringify(incoming));
    else return cleanUtm(JSON.parse(localStorage.getItem("ref_express_utm") || "{}"));
  } catch {
    // The current URL still works when browser storage is unavailable.
  }
  return incoming;
}

export function readRoistatVisit(): string {
  try {
    const sdk = (window as Window & { roistat?: { getVisit?: () => unknown } }).roistat;
    const value = String(sdk?.getVisit?.() ?? "");
    if (/^[1-9]\d{0,19}$/.test(value)) return value;
  } catch {
    // The counter may still be loading.
  }
  try {
    return document.cookie.match(/(?:^|;\s*)roistat_visit=([1-9]\d{0,19})(?:;|$)/)?.[1] || "";
  } catch {
    return "";
  }
}

export function appendAmoAttribution(body: FormData, rawUtm: unknown, visit: unknown) {
  const tags = cleanUtm(rawUtm);
  const utm: Record<string, string> = {};
  const cookieTags: Record<string, string>[] = [];
  for (const [name, id] of Object.entries(UTM_FIELD_IDS)) {
    const value = tags["utm_" + name];
    if (!value) continue;
    utm[name] = value;
    body.set("fields[" + id + "_2]", value);
    cookieTags.push({ ["UTM_" + name.toUpperCase()]: value });
  }
  const roistat = typeof visit === "string" && /^[1-9]\d{0,19}$/.test(visit) ? visit : "";
  if (roistat) body.set("fields[579125_2]", roistat);
  body.set("fields[634017_2]", JSON.stringify({ ga: roistat ? { roistat } : {}, utm, data_source: "form" }));
  return cookieTags.length ? "utm=" + encodeURIComponent(JSON.stringify(cookieTags)) : "";
}
