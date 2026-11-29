import type { Substance } from "./kb";

/**
 * Dose clock: places each dose on a 24-hour day so that food rules are met and
 * medicines that bind each other in the gut are kept apart. Ramadan mode
 * rebuilds the day around Sehri and Iftar and applies common Ramadan guidance
 * (for example sulfonylureas and diuretics move to Iftar).
 */

export type SlotId =
  | "wake"
  | "breakfast"
  | "beforeLunch"
  | "lunch"
  | "beforeDinner"
  | "dinner"
  | "bedtime"
  | "beforeSehri"
  | "sehri"
  | "iftar"
  | "iftarMeal"
  | "lateNight";

export interface Slot {
  id: SlotId;
  /** Minutes after midnight. */
  at: number;
  meal: boolean;
}

export const NORMAL_DAY: Slot[] = [
  { id: "wake", at: 7 * 60, meal: false },
  { id: "breakfast", at: 8 * 60, meal: true },
  { id: "beforeLunch", at: 13 * 60, meal: false },
  { id: "lunch", at: 14 * 60, meal: true },
  { id: "beforeDinner", at: 19 * 60, meal: false },
  { id: "dinner", at: 20 * 60, meal: true },
  { id: "bedtime", at: 22 * 60 + 30, meal: false },
];

export const RAMADAN_DAY: Slot[] = [
  { id: "beforeSehri", at: 4 * 60, meal: false },
  { id: "sehri", at: 4 * 60 + 30, meal: true },
  { id: "iftar", at: 18 * 60 + 45, meal: false },
  { id: "iftarMeal", at: 19 * 60 + 15, meal: true },
  { id: "lateNight", at: 22 * 60 + 30, meal: true },
];

/** Meals drawn on the clock. */
export const MEALS = {
  normal: [8 * 60, 14 * 60, 20 * 60],
  ramadan: [4 * 60 + 30, 19 * 60 + 15],
};
export const FAST = { start: 4 * 60 + 45, end: 18 * 60 + 45 };

export interface Dose {
  id: string;
  name: string;
  slot: SlotId;
  at: number;
  color: number;
}

export type ScheduleNote =
  | { kind: "spacing"; a: string; b: string; hours: number; ok: boolean }
  | { kind: "ramadanThreeTimes"; name: string }
  | { kind: "ramadanSulfonylurea"; name: string }
  | { kind: "ramadanDiuretic"; name: string }
  | { kind: "ramadanInsulin"; name: string };

export interface Schedule {
  doses: Dose[];
  notes: ScheduleNote[];
}

/** Minimum gap (hours) a "bindable" medicine needs from calcium, iron, antacids or dairy. */
function gapHours(victim: Substance): number {
  if (victim.id === "levothyroxine") return 4;
  return 2;
}

function circularGap(a: number, b: number): number {
  const d = Math.abs(a - b) % 1440;
  return Math.min(d, 1440 - d);
}

function candidates(s: Substance, day: Slot[]): Slot[] {
  const food = s.food ?? "any";
  if (food === "with") return day.filter((x) => x.meal);
  if (food === "empty") return day.filter((x) => !x.meal);
  return day;
}

function pickSlots(s: Substance, perDay: number, day: Slot[]): Slot[] {
  const c = candidates(s, day);
  const pool = c.length ? c : day;
  if (perDay >= 3) {
    // Spread across the day: first, middle, last.
    const picks = [pool[0]!, pool[Math.floor(pool.length / 2)]!, pool[pool.length - 1]!];
    return [...new Map(picks.map((p) => [p.id, p])).values()];
  }
  if (perDay === 2) return pool.length >= 2 ? [pool[0]!, pool[pool.length - 1]!] : [pool[0]!];
  if (s.time === "night") return [pool[pool.length - 1]!];
  return [pool[0]!];
}

export function buildSchedule(items: { substance: Substance; perDay: number }[], mode: "normal" | "ramadan"): Schedule {
  const day = mode === "ramadan" ? RAMADAN_DAY : NORMAL_DAY;
  const notes: ScheduleNote[] = [];
  const doses: Dose[] = [];

  // Bindable medicines are anchored first; binders then avoid them.
  const order = [...items].sort((a, b) => Number(!!b.substance.bindable) - Number(!!a.substance.bindable));

  order.forEach(({ substance: s, perDay }) => {
    const color = items.findIndex((i) => i.substance.id === s.id);
    let slots = pickSlots(s, perDay, day);

    if (mode === "ramadan") {
      if (perDay >= 3) notes.push({ kind: "ramadanThreeTimes", name: s.name });
      // Common Ramadan guidance: take sulfonylureas and diuretics at Iftar to avoid low sugar / dehydration while fasting.
      if (s.class === "Sulfonylurea" || s.diuretic) {
        notes.push({ kind: s.diuretic ? "ramadanDiuretic" : "ramadanSulfonylurea", name: s.name });
        if (perDay === 1) slots = [day.find((x) => x.id === (s.food === "empty" ? "iftar" : "iftarMeal"))!];
      }
      if (s.class === "Insulin") notes.push({ kind: "ramadanInsulin", name: s.name });
    }

    if (s.binder) {
      // Move each binder dose to the meal slot furthest from bindable medicines.
      const victims = doses.filter((d) => items.find((i) => i.substance.id === d.id)?.substance.bindable);
      if (victims.length) {
        const pool = candidates(s, day).length ? candidates(s, day) : day;
        const ranked = [...pool].sort((x, y) => minGap(y.at, victims) - minGap(x.at, victims));
        slots = ranked.slice(0, Math.max(1, Math.min(perDay, ranked.length))).sort((x, y) => x.at - y.at);
      }
    }

    for (const slot of slots) doses.push({ id: s.id, name: s.name, slot: slot.id, at: slot.at, color });
  });

  // Report spacing between every binder and bindable medicine.
  for (const v of items.filter((i) => i.substance.bindable)) {
    for (const b of items.filter((i) => i.substance.binder)) {
      const need = gapHours(v.substance);
      const vd = doses.filter((d) => d.id === v.substance.id);
      const bd = doses.filter((d) => d.id === b.substance.id);
      const worst = Math.min(...vd.flatMap((x) => bd.map((y) => circularGap(x.at, y.at))));
      notes.push({ kind: "spacing", a: v.substance.name, b: b.substance.name, hours: need, ok: worst >= need * 60 });
    }
  }

  doses.sort((a, b) => a.at - b.at);
  return { doses, notes };
}

function minGap(at: number, others: Dose[]): number {
  return Math.min(...others.map((o) => circularGap(at, o.at)));
}

export function formatTime(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
