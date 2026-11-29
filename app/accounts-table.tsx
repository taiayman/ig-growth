import {
  type AccountGrowth,
  daysBetween,
  formatDate,
  formatDelta,
  formatNumber,
  formatPercent,
} from "@/lib/growth";

export function AccountsTable({ accounts }: { accounts: AccountGrowth[] }) {
  return (
    <table className="w-full text-left">
      <thead className="text-sm">
        <tr>
          <th className="py-3 font-normal">
            <span className={chip}>Compte</span>
          </th>
          <th className="px-2 py-3 text-right font-normal sm:px-3">
            <span className={chip}>Followers</span>
          </th>
          <th className="py-3 text-right font-normal">
            <span className={chip}>7 jours</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {accounts.map((account) => (
          <tr
            key={account.account_id}
            className="border-t border-neutral-200 align-top"
          >
            <td className="py-4 font-medium break-words sm:text-lg">
              @{breakable(account.username)}
            </td>
            {account.followers === null ? (
              <td colSpan={2} className="py-4 text-right text-neutral-600 sm:leading-7">
                Pas encore de données
              </td>
            ) : (
              <>
                <td className="px-2 py-4 text-right tabular-nums sm:px-3 sm:text-lg">
                  <Followers account={account} followers={account.followers} />
                </td>
                <td className="py-4 text-right tabular-nums">
                  <Growth account={account} />
                </td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const chip = "inline-block rounded-full bg-canvas px-3 py-1 whitespace-nowrap";

// Coupe possible après "_" ou "." : sur un petit écran, un long pseudo passe
// à la ligne à cet endroit au lieu d'élargir le tableau.
const breakable = (username: string) =>
  username
    .split(/(?<=[_.])/)
    .flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

const Note = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-1 text-xs text-neutral-600">{children}</div>
);

function Followers({
  account,
  followers,
}: {
  account: AccountGrowth;
  followers: number;
}) {
  // La synchro tourne une fois par jour : au-delà d'un jour d'écart, on dit
  // de quand date le chiffre plutôt que de le faire passer pour actuel.
  const stale = (account.days_since_last_stat ?? 0) > 1;

  return (
    <>
      {formatNumber(followers)}
      {stale && account.last_stat_date && (
        <Note>au {formatDate(account.last_stat_date)}</Note>
      )}
    </>
  );
}

function Growth({ account }: { account: AccountGrowth }) {
  if (
    account.delta_7d === null ||
    account.baseline_date === null ||
    account.last_stat_date === null
  ) {
    return <span className="text-neutral-600 sm:leading-7">Historique insuffisant</span>;
  }

  const color =
    account.delta_7d > 0
      ? "text-green-800"
      : account.delta_7d < 0
        ? "text-red-700"
        : "text-neutral-700";

  // J-7 manquant : la vue a pris un jour plus ancien, on l'affiche.
  const exactWeek =
    daysBetween(account.baseline_date, account.last_stat_date) === 7;

  return (
    <>
      <span
        className={`inline-flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2.5 sm:text-lg ${color}`}
      >
        {formatDelta(account.delta_7d)}
        {account.delta_7d_pct !== null && (
          <span className={`${chip} text-sm font-medium`}>
            {formatPercent(account.delta_7d_pct)}
          </span>
        )}
      </span>
      {!exactWeek && <Note>depuis le {formatDate(account.baseline_date)}</Note>}
    </>
  );
}
