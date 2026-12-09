import type { InjectionKey } from "vue";

// Visual appearance a DataTable asks its cells to use. "card" is the admin
// directory look: one bordered card with soft status pills.
export type TableAppearance = "default" | "card";
export const tableAppearanceKey: InjectionKey<TableAppearance> =
  Symbol("tableAppearance");

export type StatusTone = "positive" | "info" | "warning" | "negative" | "neutral";

// Maps the API's semantic badge variants (and the compact Badge variant
// names some cells use directly) onto a small set of tones.
const toneByVariant: Record<string, StatusTone> = {
  success: "positive",
  green: "positive",
  info: "info",
  blue: "info",
  warning: "warning",
  orange: "warning",
  yellow: "warning",
  destructive: "negative",
  red: "negative",
};

export function statusTone(variant?: string | null): StatusTone {
  return toneByVariant[variant ?? ""] ?? "neutral";
}

export const toneDotClass: Record<StatusTone, string> = {
  positive: "bg-emerald-500",
  info: "bg-sky-500",
  warning: "bg-amber-500",
  negative: "bg-red-500",
  neutral: "bg-muted-foreground/50",
};

export const tonePillClass: Record<StatusTone, string> = {
  positive:
    "border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-400",
  info: "border-sky-500/20 bg-sky-500/[0.08] text-sky-700 dark:text-sky-400",
  warning:
    "border-amber-500/25 bg-amber-500/[0.08] text-amber-700 dark:text-amber-400",
  negative:
    "border-red-500/20 bg-red-500/[0.08] text-red-700 dark:text-red-400",
  neutral: "border-border bg-muted/50 text-muted-foreground",
};
