# ig-growth

Suivi de croissance de comptes Instagram : le schéma Supabase avec RLS, un seed, et une page Next.js qui liste les comptes de l'utilisateur connecté avec leurs followers et la variation sur 7 jours.

<img src="docs/page.png" alt="La page des comptes avec les données du seed" width="320">

## Lancer le projet

Node 20.9+, Docker (Supabase tourne en local) et `psql` pour les checks SQL.

```bash
npm install
npx supabase start            # applique la migration et le seed
cp .env.example .env.local    # y coller la clé "Publishable" de `npx supabase status`
npm run dev                   # http://localhost:3000
npm run test:db               # RLS + cas limites
```

Deux utilisateurs dans le seed, même mot de passe : `password123`.

- `alice@example.com` : 8 comptes, un par cas limite
- `bob@example.com` : 1 compte, juste là pour vérifier qu'Alice ne le voit pas

## Choix techniques

Presque tout est en SQL, dans la vue `account_growth`. J'ai préféré ça à un calcul côté Next : une seule requête, les données arrivent déjà triées, et je teste la logique sans lancer le front. L'autre option, calculer en JS sur 8 jours de stats, bloque la pagination dès qu'on trie par croissance.

La vue est en `security_invoker`. Sans ça elle tourne avec les droits de son propriétaire et tout le monde voit tous les comptes.

RLS en lecture seule. Les stats arrivent d'un job de synchro en `service_role`, donc j'ai aussi retiré les droits d'écriture aux rôles client. Pas de filtre `user_id` dans la page non plus, ça risquerait juste de cacher une policy cassée.

La variation part de la dernière stat du compte, pas de la date du jour (sinon une synchro en retard fausse le chiffre). Si J-7 manque je prends la stat la plus proche avant, jusqu'à J-10. Le plafond est arbitraire, mais sans lui on afficherait un "7 jours" qui en couvre 20. Compte parti de 0 follower : variation en nombre, pas de %.

Le tri est sur le %, sinon les gros comptes restent toujours en haut. C'est le genre de règle que je clarifierais avec l'équipe avant de livrer.

Auth : `proxy.ts` rafraîchit la session, et côté serveur je vérifie le JWT avec `getClaims()`, jamais `getSession()`.

## Claude Code

J'ai généré la première base avec Claude Code (migration, vue, seed, checks, pages) à partir de l'énoncé et de mes contraintes. J'ai repris plusieurs choses derrière :

- Le "donnée en retard" était calculé avec un `new Date()` dans le composant. Deux horloges (Next et Postgres) pour une même règle, du coup je l'ai déplacé dans la vue : `days_since_last_stat`.
- Les cookies étaient lus en haut de la page et le build cassait avec Cache Components. Déplacé derrière un `Suspense`.
- Pour les tests il proposait Vitest + PGlite. J'ai laissé tomber : deux dépendances pour simuler Postgres, alors qu'un fichier SQL lancé sur la vraie base suffit.
- Un bug que je n'ai vu qu'avec une vraie session : `Date.now()` pendant le prérendu, parce que le client Supabase lit l'heure pour vérifier l'expiration du JWT. Tant que Supabase était mocké ça passait. Corrigé avec `await connection()`.

## Avec une journée de plus

- les checks SQL dans la CI, pour qu'une policy cassée bloque la merge request
- la pagination (le tri est déjà en base, un `.range()` suffit)
- un event PostHog sur la page, pour voir si l'écran est vraiment utilisé
- `supabase gen types` à la place du type écrit à la main dans `lib/growth.ts`
