# ig-growth

Challenge technique : suivi de croissance de comptes Instagram. Un schéma Supabase avec RLS, et une page Next.js (App Router) qui liste les comptes de l'utilisateur connecté avec leurs followers et la variation sur 7 jours, triés par croissance.

<img src="docs/page.png" alt="La page avec les données du seed" width="320">

## Lancer

Il faut Node 20+, Docker (pour Supabase en local) et `psql` pour les checks.

```bash
npm install
npx supabase start            # applique la migration et le seed
cp .env.example .env.local    # coller la "Publishable key" de `npx supabase status`
npm run dev
```

Ensuite http://localhost:3000 avec un des deux comptes du seed, mot de passe `password123` :

- `alice@example.com` : 8 comptes, un par cas limite
- `bob@example.com` : 1 compte, il sert à vérifier que RLS isole bien

`npm run test:db` lance `supabase/tests/checks.sql` (RLS et cas limites, directement sur la base).

À savoir : je n'ai pas Docker sur ma machine. J'ai testé sur un projet Supabase hébergé, avec la migration, le seed et les checks passés dans le SQL editor. Les commandes `supabase start` et `test:db` ci-dessus n'ont donc pas tourné chez moi.

## Où regarder

Presque tout est dans `supabase/migrations/` : les deux tables, les policies, et la vue `account_growth` qui fait le calcul. La page (`app/page.tsx`, `app/accounts-table.tsx`) ne fait qu'afficher.

## Choix

- Le calcul est en SQL, dans une vue. Une seule requête, le tri se fait en base, et la logique se teste sans lancer Next. L'autre option était de charger 8 jours de stats par compte et de calculer dans la page, mais le tri par croissance devient alors impossible à paginer.
- La vue est en `security_invoker`. Sinon elle tourne avec les droits de son propriétaire, RLS est ignoré et tout le monde voit tous les comptes. Il y a un check pour ça.
- RLS en lecture seule : une policy `select` par table, pour `authenticated`. Pas de policy d'écriture, les stats viendraient d'un job de synchro en `service_role`. Les droits `insert/update/delete` sont aussi retirés aux rôles client, au cas où une policy trop large serait ajoutée plus tard.
- Pas de filtre `user_id` dans la page. C'est RLS qui filtre, et un filtre en plus dans l'app cacherait une policy cassée.
- Tri par %. "Trié par croissance" peut vouloir dire en nombre ou en %. J'ai pris le %, sinon les gros comptes sont toujours en haut. Les comptes sans % (partis de 0) viennent après, puis ceux sans variation. C'est la question que je poserais avant de livrer.
- Pas d'index ajouté. `unique (user_id, username)` et la clé primaire `(account_id, date)` couvrent les deux recherches.

## Cas limites

La référence est la dernière stat connue du compte (J), pas la date du jour.

| Cas | Ce qui s'affiche | Compte du seed |
| --- | --- | --- |
| Aucune stat | Le compte est listé, "Pas encore de données" | `fleurs_et_co` |
| J-7 manquant | La stat la plus proche avant, jusqu'à J-10, avec "depuis le…" | `boulangerie_paul` |
| Trou de plus de 10 jours | Les followers, et "Historique insuffisant" | `garage_du_port` |
| Moins de 7 jours d'historique | Pareil | `studio_pilates` |
| Parti de 0 follower | La variation en nombre, pas de % | `nouveau_compte` |
| Synchro en retard | Le dernier chiffre connu avec sa date | `salon_ines` |
| En baisse | Variation négative, en rouge | `atelier_nord` |

J-10 est arbitraire. En dessous de J-7 ce n'est plus une semaine, et sans limite on afficherait "7 jours" pour un écart de 20. Les jours manquants ne sont pas interpolés : ce serait afficher un chiffre que personne n'a mesuré.

## Claude

Claude Code a écrit le premier jet de tout : migration, vue, seed, checks, pages, et la base de ce README. Il avait l'énoncé et mes contraintes, pas le détail de l'implémentation.

Ce qui a été corrigé ou rejeté :

- `new Date()` dans le composant pour calculer "donnée en retard". Deux horloges (Next et Postgres) pour une seule règle, et le build le refusait en prérendu. Remplacé par la colonne `days_since_last_stat` dans la vue.
- Les cookies lus en haut de la page, ce qui rendait toute la route dynamique. Le build échoue avec Cache Components. Passé derrière un `Suspense`.
- Vitest + PGlite pour les tests. Rejeté : un Postgres simulé dans Node pour tester des policies Supabase, et deux dépendances de plus. Un fichier SQL sur la vraie base suffit.
- Un bug vu seulement au premier test avec une vraie session Supabase :

  ```
  Error: Route "/": Next.js encountered the unstable value `Date.now()` while prerendering.
  ```

  Le client Supabase lit l'heure pour vérifier l'expiration du JWT. Tant que Supabase était simulé il n'y avait pas de session, donc pas d'erreur. Corrigé avec `await connection()` au début de `Accounts` (commit séparé).

## Avec une journée de plus

- Types générés par `supabase gen types`, à la place du type écrit à la main dans `lib/growth.ts`.
- Un test Playwright : Alice se connecte et ne voit pas le compte de Bob.
- Les checks SQL en CI.
- Fuseau horaire : `current_date` est en UTC, à aligner sur l'heure de la synchro.
- Pagination. Le tri est déjà en base, donc c'est un `range()`.
- Un événement PostHog sur la page, pour savoir si elle est utilisée.
