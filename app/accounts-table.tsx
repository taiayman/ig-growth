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
    <table className="mt-8 w-full text-left">
      <thead className="border-b border-neutral-300 text-sm text-neutral-600">
        <tr>
          <th className="py-2 font-normal">Compte</th>
          <th className="px-3 py-2 text-right font-normal">Followers</th>
          <th className="py-2 text-right font-normal">7 jours</th>
        </tr>
      </thead>
      <tbody>
        {accounts.map((account) => (
          <tr
            key={account.account_id}
            className="border-b border-neutral-200 align-top"
          >
            <td className="py-3 font-medium break-words">
              @{account.username}
            </td>
            {account.followers === null ? (
              <td colSpan={2} className="py-3 text-right text-neutral-500">
                Pas encore de données
              </td>
            ) : (
              <>
                <td className="px-3 py-3 text-right tabular-nums">
                  <Followers account={account} followers={account.followers} />
                </td>
                <td className="py-3 text-right tabular-nums">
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

const Note = ({ children }: { children: React.ReactNode }) => (
  <div className="text-xs text-neutral-500">{children}</div>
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
    return <span className="text-neutral-500">Historique insuffisant</span>;
  }

  const color =
    account.delta_7d > 0
      ? "text-green-700"
      : account.delta_7d < 0
        ? "text-red-700"
        : "text-neutral-600";

  // J-7 manquant : la vue a pris un jour plus ancien, on l'affiche.
  const exactWeek =
    daysBetween(account.baseline_date, account.last_stat_date) === 7;

  return (
    <>
      <span className={color}>
        {formatDelta(account.delta_7d)}
        {account.delta_7d_pct !== null && (
          <span className="whitespace-nowrap">
            {" "}
            ({formatPercent(account.delta_7d_pct)})
          </span>
        )}
      </span>
      {!exactWeek && <Note>depuis le {formatDate(account.baseline_date)}</Note>}
    </>
  );
}
