export { formatStars } from "@repo-index/shared";

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function relativeDays(isoDate: string | null): string {
  if (!isoDate) return "";
  const days = Math.round((Date.parse(isoDate) - Date.now()) / 86_400_000);
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), "month");
  return rtf.format(Math.round(days / 365), "year");
}

export const formatNumber = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en");

export const monthYear = (isoDate: string | null) =>
  isoDate ? new Date(isoDate).toLocaleDateString("en", { month: "short", year: "numeric" }) : "";
