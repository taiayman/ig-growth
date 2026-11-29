# ig-growth

Test technique : un schéma Supabase avec RLS et une page Next.js 16 qui liste les comptes Instagram de l'utilisateur connecté, leurs followers et leur évolution sur 7 jours.

<img src="docs/page.png" alt="La page des comptes avec les données du seed" width="320">

## Lancer le projet

Prérequis : Node 20.9 ou plus, Docker pour Supabase en local, `psql` pour les checks SQL.

```bash
npm install
npx supabase start            # applique la migration et le seed
cp .env.example .env.local    # y coller la "Publishable key" de `npx supabase status`
npm run dev                   # http://localhost:3000
npm run test:db               # RLS et cas limites
```

Deux utilisateurs dans le seed, mot de passe `password123` :

- `alice@example.com` : 8 comptes, un par cas limite
- `bob@example.com` : 1 compte, qu'Alice ne doit jamais voir

Je n'ai pas Docker sur ma machine. J'ai testé sur un projet Supabase hébergé, via le SQL Editor, donc `npx supabase start` et `npm run test:db` n'ont pas tourné chez moi.

## Choix techniques

- Le calcul est en SQL, dans la vue `account_growth` : une requête renvoie les données triées et la logique se teste sans le front.
- La vue est en `security_invoker`, sinon elle ignore RLS.
- RLS en lecture seule, plus un `revoke` des droits d'écriture. Pas de filtre `user_id` dans la page : il masquerait une policy cassée.
- La variation part de la dernière stat du compte, pas de la date du jour. Si J-7 manque, la vue remonte jusqu'à J-10. Un compte parti de 0 follower n'a pas de pourcentage.
- Tri sur le pourcentage, sinon les gros comptes restent en tête.
- `proxy.ts` rafraîchit la session. Le serveur vérifie le JWT avec `getClaims()`, dans le proxy puis dans la page, jamais avec `getSession()`.

## Ce que Claude a généré, ce que j'ai repris

Claude Code a écrit la première version de la migration, du seed, des checks et des pages. Ce que j'ai corrigé ou refusé :

- L'ancienneté d'une stat était calculée avec `new Date()` dans le composant : deux horloges pour une règle. Elle est maintenant dans la vue (`days_since_last_stat`).
- Les cookies étaient lus en haut de la page, ce qui cassait le build avec Cache Components. Déplacé derrière un `Suspense`.
- Claude proposait Vitest et PGlite. Refusé : un fichier SQL lancé sur la vraie base teste les vraies policies, sans dépendance en plus.
- Avec une vraie session, Next refusait le prérendu : le client Supabase appelle `Date.now()` pour vérifier le JWT. Corrigé avec `await connection()`.
- La relecture finale avec Claude a trouvé deux scripts npm cassés : `typecheck` échouait sur un clone neuf, `test:db` utilisait une syntaxe bash qui ne passe pas sous Windows.

## Avec un jour de plus

- Lancer `supabase start` et les checks SQL en CI, pour couvrir le parcours local.
- Un test Playwright : Alice se connecte et ne voit pas le compte de Bob.
- Générer les types avec `supabase gen types` au lieu du type écrit à la main dans `lib/growth.ts`.
- Caler `current_date`, aujourd'hui en UTC, sur le fuseau du job de synchro.
