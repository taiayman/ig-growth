import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { AccountGrowth } from "@/lib/growth";
import { AccountsTable } from "./accounts-table";
import { signOut } from "./login/actions";

// Le titre et le bouton sont statiques et s'affichent tout de suite.
// La liste dépend de la session : elle arrive en streaming derrière Suspense.
export default function AccountsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <header className="flex items-center justify-between gap-3">
        <h1 className="rounded-full bg-neutral-950 px-5 py-2.5 font-medium whitespace-nowrap text-white">
          Mes comptes
        </h1>
        <form action={signOut}>
          <button className="rounded-full bg-neutral-200 px-5 py-2.5 whitespace-nowrap text-neutral-700 hover:bg-neutral-300 hover:text-neutral-950">
            Se déconnecter
          </button>
        </form>
      </header>

      <section className="mt-3 rounded-[1.75rem] bg-neutral-200 px-4 py-2 sm:px-8 sm:py-4">
        <Suspense fallback={<p className="py-4 text-neutral-600">Chargement…</p>}>
          <Accounts />
        </Suspense>
      </section>
    </main>
  );
}

async function Accounts() {
  // Rendu à la requête : le client Supabase lit l'heure pour vérifier
  // l'expiration du JWT, ce que Next refuse pendant un prérendu.
  await connection();

  const supabase = await createClient();

  // proxy.ts redirige déjà, mais la page ne doit pas dépendre de lui pour
  // savoir qui est connecté.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  // Pas de filtre sur user_id : c'est RLS qui limite aux comptes de
  // l'utilisateur. Tri : croissance en % d'abord, puis en nombre pour les
  // comptes sans % (partis de 0), puis les comptes sans variation.
  // Pas de cache : ce sont des données privées qui changent chaque jour.
  const { data, error } = await supabase
    .from("account_growth")
    .select("*")
    .order("delta_7d_pct", { ascending: false, nullsFirst: false })
    .order("delta_7d", { ascending: false, nullsFirst: false })
    .order("username")
    .overrideTypes<AccountGrowth[], { merge: false }>();

  if (error) {
    console.error("account_growth", error);
    return (
      <p role="alert" className="py-4 text-red-700">
        Impossible de charger les comptes. Réessaie dans un instant.
      </p>
    );
  }

  if (data.length === 0) {
    return (
      <p className="py-4 text-neutral-600">
        Aucun compte Instagram suivi pour le moment.
      </p>
    );
  }

  return <AccountsTable accounts={data} />;
}
