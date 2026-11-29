<div align="center">

# ig-growth

Suivi de croissance de comptes Instagram : un schéma Supabase avec RLS et une page Next.js 16.

![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178c6)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-38bdf8)

[Démarrage](#démarrage) · [Structure](#structure) · [Choix techniques](#choix-techniques) · [Claude Code](#claude-code) · [Suite](#avec-un-jour-de-plus)

<img src="docs/page.png" alt="La page des comptes avec les données du seed" width="320">

</div>

## Démarrage

Prérequis : Node 20.9 ou plus, Docker pour Supabase en local, `psql` pour les checks SQL.

```bash
npm install
npx supabase start            # applique la migration et le seed
cp .env.example .env.local    # y coller la "Publishable key" de `npx supabase status`
npm run dev                   # http://localhost:3000
npm run test:db               # RLS et cas limites
```

Comptes de test, mot de passe `password123` :

| Email | Comptes | Rôle dans le seed |
| --- | --- | --- |
| `alice@example.com` | 8 | Un compte par cas limite |
| `bob@example.com` | 1 | Ne doit jamais apparaître chez Alice |

## Structure

```text
supabase/migrations/    tables, policies RLS, vue account_growth
supabase/seed.sql       alice et bob, un compte par cas limite
supabase/tests/         checks SQL : RLS et cas limites
proxy.ts                rafraîchit la session, redirige vers /login
app/page.tsx            la page des comptes
lib/growth.ts           type de la vue et formatage
```

## Choix techniques

| Choix | Pourquoi |
| --- | --- |
| Calcul en SQL, dans la vue `account_growth` | Une requête renvoie les données triées et la logique se teste sans le front. |
| Vue en `security_invoker` | Sinon elle ignore RLS. |
| RLS en lecture seule, plus un `revoke` des droits d'écriture | Les écritures viennent du job de synchro. Pas de filtre `user_id` dans la page : il masquerait une policy cassée. |
| Variation calculée depuis la dernière stat du compte | Une synchro en retard ne fausse pas le chiffre. Si J-7 manque, la vue remonte jusqu'à J-10. Un compte parti de 0 follower n'a pas de pourcentage. |
| Tri sur le pourcentage | Sinon les gros comptes restent en tête. |
| `getClaims()` côté serveur | Le JWT est vérifié dans `proxy.ts` puis dans la page, jamais lu avec `getSession()`. |

## Claude Code

Claude Code a écrit la première version de la migration, du seed, des checks et des pages. Ce que j'ai corrigé ou refusé :

| Constat | Décision |
| --- | --- |
| Ancienneté d'une stat calculée avec `new Date()` dans le composant | Déplacée dans la vue (`days_since_last_stat`) pour n'avoir qu'une horloge. |
| Cookies lus en haut de la page | Le build cassait avec Cache Components. Lecture passée derrière un `Suspense`. |
| Vitest et PGlite proposés pour les tests | Refusé : un fichier SQL lancé sur la vraie base teste les vraies policies, sans dépendance en plus. |
| Prérendu refusé avec une vraie session, le client Supabase appelant `Date.now()` | Corrigé avec `await connection()`. |
| Relecture finale avec Claude : `typecheck` échouait sur un clone neuf, `test:db` ne passait pas sous Windows | Les deux scripts npm sont corrigés. |

## Avec un jour de plus

- [ ] Lancer `supabase start` et les checks SQL en CI.
- [ ] Un test Playwright : Alice se connecte et ne voit pas le compte de Bob.
- [ ] Générer les types avec `supabase gen types` au lieu du type écrit à la main dans `lib/growth.ts`.
- [ ] Caler `current_date`, aujourd'hui en UTC, sur le fuseau du job de synchro.
