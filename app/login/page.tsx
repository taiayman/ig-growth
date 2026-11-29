import { Suspense } from "react";
import { signIn } from "./actions";

const input =
  "rounded-lg bg-canvas px-4 py-2.5 text-base text-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-neutral-950";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="font-serif text-4xl leading-none tracking-tight">
        Connexion
      </h1>

      <form
        action={signIn}
        className="mt-8 flex flex-col gap-4 rounded-lg bg-white p-5"
      >
        <label className="flex flex-col gap-1.5 text-sm text-neutral-700">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-neutral-700">
          Mot de passe
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={input}
          />
        </label>

        <Suspense>
          <LoginError searchParams={searchParams} />
        </Suspense>

        <button
          type="submit"
          className="rounded-full bg-neutral-950 px-4 py-2.5 font-medium text-white hover:bg-neutral-800"
        >
          Se connecter
        </button>
      </form>
    </main>
  );
}

async function LoginError({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (!error) return null;

  return (
    <p role="alert" className="text-sm text-red-700">
      Email ou mot de passe incorrect.
    </p>
  );
}
