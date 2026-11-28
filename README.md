# ig-growth

Test technique pour le suivi de croissance de comptes Instagram. Le projet contient un schéma Supabase avec RLS et une page Next.js (App Router) qui liste les comptes de l'utilisateur connecté, leurs followers et l'évolution sur 7 jours, triés par croissance.

<img src="docs/page.png" alt="Aperçu de la page avec les données du seed" width="320">

## Lancer le projet en local

Il faut Node 20+, Docker (pour faire tourner Supabase en local) et `psql` pour lancer les tests SQL.

```bash
npm install
npx supabase start            # lance Supabase, applique la migration et le seed
cp .env.example .env.local    # coller la "Publishable key" donnée par `npx supabase status`
npm run dev
```

L'application tourne ensuite sur `http://localhost:3000`. Deux utilisateurs sont déjà dans le seed (mot de passe : `password123`) :

- `alice@example.com` : 8 comptes, chacun couvre un cas limite différent
- `bob@example.com` : 1 compte, pour vérifier que le RLS isole bien les données entre utilisateurs

Pour vérifier les policies RLS et les cas limites directement en base :

```bash
npm run test:db
```

La commande exécute `supabase/tests/checks.sql`.

Note par rapport au local : je n'ai pas Docker installé sur ma machine, du coup j'ai fait tous mes tests sur un projet Supabase hébergé en exécutant la migration, le seed et les checks dans le SQL Editor. Les commandes `npx supabase start` et `npm run test:db` sont en place normalement, mais elles n'ont pas tourné sur mon poste.

## Où se trouve le code

Presque toute la logique est dans `supabase/migrations/` : les deux tables, les policies RLS et la vue `account_growth` qui gère les calculs. Côté front (`app/page.tsx` et `app/accounts-table.tsx`), le code reste simple et ne fait quasiment que de l'affichage.

## Choix techniques

- Calcul en SQL dans une vue : j'ai préféré tout faire au niveau de la base dans `account_growth` plutôt que dans Next.js. En une seule requête les données sont prêtes et triées, et la logique se teste en SQL sans lancer le front. L'autre option aurait été de récupérer 8 jours de stats par compte et de calculer côté JS, mais ça bloque la pagination dès qu'on trie par croissance.
- Vue en `security_invoker` : par défaut une vue Postgres tourne avec les droits de son propriétaire, ce qui contourne le RLS et laisse tout le monde voir tous les comptes. Avec `security_invoker`, les policies s'appliquent bien à l'utilisateur connecté. Il y a un check dédié pour ça dans `checks.sql`.
- RLS en lecture seule : une seule policy `SELECT` par table pour le rôle `authenticated`. Pas de policy d'écriture, en partant du principe que les stats arrivent d'un job de synchro côté serveur avec la `service_role`. Par sécurité, j'ai aussi retiré les droits `INSERT`, `UPDATE` et `DELETE` aux rôles client, au cas où une policy trop large serait ajoutée plus tard.
- Pas de filtre `user_id` dans le front : c'est le RLS qui filtre. Rajouter un filtre côté Next.js risquerait juste de cacher une policy cassée.
- Tri par pourcentage : "trié par croissance" peut vouloir dire en nombre brut ou en %. J'ai pris le %, sinon les gros comptes restent toujours en haut. Les comptes sans pourcentage (partis de 0) passent juste après, puis ceux sans variation. Avant de livrer en prod, c'est le genre de règle que je clarifierais avec l'équipe.
- Pas d'index en plus : la contrainte `unique (user_id, username)` et la clé primaire `(account_id, date)` couvrent déjà les deux requêtes principales.

## Cas limites

La date de référence est toujours la dernière stat enregistrée du compte (J), pas la date du jour.

| Cas | Ce qui s'affiche | Compte dans le seed |
| --- | --- | --- |
| Aucune stat | Le compte est listé avec "Pas encore de données" | `fleurs_et_co` |
| J-7 manquant | La stat la plus proche avant, jusqu'à J-10, avec "depuis le..." | `boulangerie_paul` |
| Trou de plus de 10 jours | Les followers actuels + "Historique insuffisant" | `garage_du_port` |
| Moins de 7 jours d'historique | Pareil ("Historique insuffisant") | `studio_pilates` |
| Parti de 0 follower | La variation en nombre uniquement, pas de % | `nouveau_compte` |
| Synchro en retard | Le dernier chiffre connu avec sa date | `salon_ines` |
| En baisse | Variation négative affichée en rouge | `atelier_nord` |

Le plafond à J-10 est arbitraire : en dessous de J-7 on ne parle plus vraiment d'une semaine, et sans limite on afficherait une variation "7 jours" pour un écart de 20 jours. Les jours manquants ne sont pas interpolés non plus, sinon on afficherait un chiffre que personne n'a réellement mesuré.

## Utilisation de Claude Code

J'ai utilisé Claude Code pour générer la première base (migration, vue, seed, checks et pages) à partir de l'énoncé et de mes contraintes, mais j'ai repris et corrigé plusieurs points derrière :

- Le calcul de "donnée en retard" faisait un `new Date()` dans le composant. Ça donnait deux horloges différentes (Next et Postgres) pour une même règle, et le build bloquait au prérendu. J'ai déplacé ça dans la vue SQL via la colonne `days_since_last_stat`.
- Les cookies étaient lus en haut de la page, ce qui rendait toute la route dynamique et faisait échouer le build avec Cache Components. Je l'ai déplacé derrière un `Suspense`.
- Pour les tests, Claude proposait Vitest + PGlite. J'ai laissé tomber : ajouter deux dépendances pour simuler Postgres dans Node alors qu'on veut tester de vraies policies Supabase n'avait pas grand intérêt. Un fichier SQL lancé sur la vraie base suffit largement.
- Un bug est apparu seulement au premier test avec une vraie session Supabase :

```text
Error: Route "/": Next.js encountered the unstable value `Date.now()` while prerendering.
```

  Le client Supabase lit l'heure pour vérifier l'expiration du JWT, et ça ne se déclenchait pas tant que Supabase était mocké sans vraie session. Corrigé dans un commit à part en ajoutant `await connection()` au début du composant `Accounts`.

## Avec un peu plus de temps

- Générer les types via `supabase gen types` au lieu de garder le type écrit à la main dans `lib/growth.ts`.
- Ajouter un test Playwright basique (Alice se connecte et on vérifie qu'elle ne voit pas le compte de Bob).
- Lancer les checks SQL dans la CI.
- Aligner le fuseau horaire : `current_date` est en UTC pour l'instant, il faudrait le caler sur l'heure du job de synchro.
- Ajouter la pagination (le tri étant déjà en base, un simple `.range()` suffit).
- Brancher un event PostHog sur la page pour vérifier si l'écran est réellement utilisé.
