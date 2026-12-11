import { RRule, rrulestr, Options } from "rrule";

export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export interface RecurrenceOptions {
  frequency: RecurrenceFrequency;
  interval: number; // Every X days/weeks/months/years
  until?: Date; // End date
  count?: number; // Or number of occurrences
  byWeekday?: number[]; // For weekly: 0=Monday, 6=Sunday
  byMonthDay?: number; // For monthly: day of month
}

const frequencyMap: Record<RecurrenceFrequency, number> = {
  DAILY: RRule.DAILY,
  WEEKLY: RRule.WEEKLY,
  MONTHLY: RRule.MONTHLY,
  YEARLY: RRule.YEARLY,
};

/**
 * Create an RRule string from options
 */
export function createRecurrenceRule(
  startDate: Date,
  options: RecurrenceOptions
): string {
  const ruleOptions: Partial<Options> = {
    freq: frequencyMap[options.frequency],
    interval: options.interval,
    dtstart: startDate,
  };

  if (options.until) {
    ruleOptions.until = options.until;
  } else if (options.count) {
    ruleOptions.count = options.count;
  }

  if (options.byWeekday && options.byWeekday.length > 0) {
    ruleOptions.byweekday = options.byWeekday;
  }

  if (options.byMonthDay) {
    ruleOptions.bymonthday = options.byMonthDay;
  }

  const rule = new RRule(ruleOptions);
  return rule.toString();
}

/**
 * Get all occurrences of a recurring event between two dates
 */
export function getRecurrenceOccurrences(
  ruleString: string,
  startDate: Date,
  rangeStart: Date,
  rangeEnd: Date,
  maxOccurrences: number = 100
): Date[] {
  try {
    const rule = rrulestr(ruleString, { dtstart: startDate });
    // L'itérateur s'arrête à maxOccurrences : on ne calcule jamais plus.
    return rule.between(rangeStart, rangeEnd, true, (_date, i) => i < maxOccurrences);
  } catch (error) {
    console.error("Error parsing recurrence rule:", error);
    return [];
  }
}

// Seules les options produites par l'interface sont acceptées : pas de
// fréquence à l'heure/minute/seconde ni d'expansion BYHOUR/BYMINUTE…, qui
// permettraient de générer des millions d'occurrences (déni de service).
const ALLOWED_FREQS = new Set<number>([RRule.DAILY, RRule.WEEKLY, RRule.MONTHLY, RRule.YEARLY]);
const ALLOWED_OPTIONS = new Set(["freq", "interval", "dtstart", "until", "count", "byweekday", "bymonthday", "wkst", "tzid"]);

export function isAllowedRecurrenceRule(ruleString: string): boolean {
  if (ruleString.length > 500) return false;
  try {
    const rule = rrulestr(ruleString);
    if (!(rule instanceof RRule)) return false;
    const options = rule.origOptions as Record<string, unknown>;
    if (!ALLOWED_FREQS.has(options.freq as number)) return false;
    const interval = (options.interval as number | undefined) ?? 1;
    if (!Number.isInteger(interval) || interval < 1 || interval > 365) return false;
    return Object.keys(options).every(
      (key) => options[key] === undefined || options[key] === null || ALLOWED_OPTIONS.has(key)
    );
  } catch {
    return false;
  }
}

/**
 * Parse an RRule string to get human-readable description
 */
export function describeRecurrence(ruleString: string): string {
  try {
    const rule = rrulestr(ruleString);
    return rule.toText();
  } catch {
    return "Récurrence personnalisée";
  }
}

/**
 * Common recurrence presets
 */
export const RECURRENCE_PRESETS = [
  { value: "none", label: "Ne pas répéter" },
  { value: "daily", label: "Tous les jours" },
  { value: "weekly", label: "Toutes les semaines" },
  { value: "biweekly", label: "Toutes les 2 semaines" },
  { value: "monthly", label: "Tous les mois" },
  { value: "yearly", label: "Tous les ans" },
  { value: "weekdays", label: "Jours ouvrés (Lun-Ven)" },
  { value: "custom", label: "Personnalisé..." },
] as const;

export type RecurrencePreset = (typeof RECURRENCE_PRESETS)[number]["value"];

/**
 * Create RRule string from preset
 */
export function createRuleFromPreset(
  preset: RecurrencePreset,
  startDate: Date,
  until?: Date
): string | null {
  switch (preset) {
    case "none":
      return null;
    case "daily":
      return createRecurrenceRule(startDate, {
        frequency: "DAILY",
        interval: 1,
        until,
      });
    case "weekly":
      return createRecurrenceRule(startDate, {
        frequency: "WEEKLY",
        interval: 1,
        until,
      });
    case "biweekly":
      return createRecurrenceRule(startDate, {
        frequency: "WEEKLY",
        interval: 2,
        until,
      });
    case "monthly":
      return createRecurrenceRule(startDate, {
        frequency: "MONTHLY",
        interval: 1,
        until,
      });
    case "yearly":
      return createRecurrenceRule(startDate, {
        frequency: "YEARLY",
        interval: 1,
        until,
      });
    case "weekdays":
      return createRecurrenceRule(startDate, {
        frequency: "WEEKLY",
        interval: 1,
        byWeekday: [0, 1, 2, 3, 4], // Mon-Fri
        until,
      });
    default:
      return null;
  }
}

/**
 * Retrouve le préréglage d'interface correspondant à une règle enregistrée
 * (pour réafficher « Toutes les semaines »… quand on modifie un événement).
 */
export function presetFromRule(ruleString: string | null | undefined): RecurrencePreset {
  if (!ruleString) return "none";
  try {
    const rule = rrulestr(ruleString);
    if (!(rule instanceof RRule)) return "custom";
    const { freq, interval = 1, byweekday } = rule.origOptions;
    const days = Array.isArray(byweekday) ? byweekday.length : byweekday ? 1 : 0;
    if (freq === RRule.DAILY && interval === 1) return "daily";
    if (freq === RRule.WEEKLY && days === 5 && interval === 1) return "weekdays";
    if (freq === RRule.WEEKLY && days === 0 && interval === 1) return "weekly";
    if (freq === RRule.WEEKLY && days === 0 && interval === 2) return "biweekly";
    if (freq === RRule.MONTHLY && interval === 1) return "monthly";
    if (freq === RRule.YEARLY && interval === 1) return "yearly";
    return "custom";
  } catch {
    return "custom";
  }
}
