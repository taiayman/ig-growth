// Une ligne de la vue public.account_growth (voir la migration).
// Tout sauf l'identité du compte peut être null : compte sans stat,
// historique trop court, ou compte parti de 0 follower.
export type AccountGrowth = {
  account_id: string;
  username: string;
  last_stat_date: string | null;
  days_since_last_stat: number | null;
  followers: number | null;
  baseline_date: string | null;
  delta_7d: number | null;
  delta_7d_pct: number | null;
};

const number = new Intl.NumberFormat("fr-FR");
const signed = new Intl.NumberFormat("fr-FR", { signDisplay: "exceptZero" });
const percent = new Intl.NumberFormat("fr-FR", {
  signDisplay: "exceptZero",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const shortDate = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export const formatNumber = (n: number) => number.format(n);
export const formatDelta = (n: number) => signed.format(n);
export const formatPercent = (n: number) => `${percent.format(n)}\u00a0%`;
export const formatDate = (isoDate: string) =>
  shortDate.format(new Date(`${isoDate}T00:00:00Z`));

// Écart en jours entre deux dates "YYYY-MM-DD".
export function daysBetween(from: string, to: string) {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}
