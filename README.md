# ig-growth

Suivi de croissance de comptes Instagram : un schéma Supabase avec RLS et une page Next.js qui liste les comptes de l'utilisateur connecté, leurs followers et la variation sur 7 jours.

<p align="center">
  <img src="docs/page.png" alt="La page des comptes avec les données du seed" width="640">
</p>

## Lancer le projet

Il faut Node 20.9+, Docker (Supabase en local) et `psql` pour les checks SQL.

```bash
npm install
npx supabase start            # applique la migration et le seed
cp .env.example .env.local    # y coller la clé "Publishable" de `npx supabase status`
npm run dev                   # http://localhost:3000
npm run test:db               # RLS + cas limites
```

Comptes du seed, mot de passe `password123` :

- `alice@example.com` : 8 comptes, un par cas limite
- `bob@example.com` : 1 compte, pour vérifier qu'Alice ne le voit pas

## Choix techniques

- Le calcul est en SQL, dans la vue `account_growth`. Une seule requête, les données arrivent triées, et la logique se teste sans lancer le front.
- La vue est en `security_invoker`. Sans ça elle ignore RLS et tout le monde voit tous les comptes.
- RLS en lecture seule, et les droits d'écriture sont retirés aux rôles client. Pas de filtre `user_id` dans la page, ça cacherait une policy cassée.
- La variation part de la dernière stat du compte, pas de la date du jour. Si J-7 manque, je prends la stat la plus proche avant, jusqu'à J-10.
- Un compte parti de 0 follower a une variation en nombre, pas de %.
- Le tri est sur le %, sinon les gros comptes restent toujours en haut. À valider avec l'équipe avant de livrer.
- Côté serveur le JWT est vérifié avec `getClaims()`, jamais `getSession()`.

## Claude Code

J'ai travaillé avec Claude Code sur Claude Fable 5.2. Le modèle est très bon et je ne vais pas prétendre le contraire : à partir de l'énoncé et de mes contraintes, la première version (migration, vue, seed, checks, pages) était en grande partie juste du premier coup.

Je reste le pilote. C'est moi qui décide ce qui entre dans le repo, et je dois pouvoir expliquer chaque ligne. Ce que j'ai corrigé ou rejeté :

- Vitest + PGlite pour les tests. Refusé, un fichier SQL lancé sur la vraie base suffit.
- Le retard d'une stat calculé avec `new Date()` dans le composant, donc deux horloges pour une règle. Déplacé dans la vue (`days_since_last_stat`).
- `Date.now()` qui faisait échouer le prérendu, visible seulement avec une vraie session. Corrigé avec `await connection()`.

## Avec une journée de plus

- Les checks SQL dans la CI, pour qu'une policy cassée bloque la merge request.
- La pagination : le tri est déjà en base, un `.range()` suffit.
- Un event PostHog sur la page, pour voir si elle est vraiment utilisée.
- `supabase gen types` à la place du type écrit à la main.
