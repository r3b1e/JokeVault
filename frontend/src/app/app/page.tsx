import { ConnectButton } from "@rainbow-me/rainbowkit";
import type { Metadata } from "next";
import Link from "next/link";
import { Donate } from "@/components/Donate";
import { JokeSubmit } from "@/components/JokeSubmit";
import { PoolStats } from "@/components/PoolStats";
import { chain, missingConfig } from "@/lib/config";

export const metadata: Metadata = { title: "JokeVault App — Submit a joke" };

export default function AppPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            <Link href="/" className="hover:opacity-80">
              Joke<span className="text-yellow-400">Vault</span>
            </Link>
          </h1>
          <p className="text-sm text-stone-400">Proof of Humor on {chain.name}</p>
        </div>
        <ConnectButton />
      </header>

      {missingConfig.length > 0 && (
        <p role="alert" className="rounded-xl border border-red-900 bg-red-950 p-4 text-sm text-red-300">
          Missing configuration: {missingConfig.join(", ")}. Copy <code>.env.example</code> to <code>.env.local</code>.
        </p>
      )}

      <PoolStats />
      <JokeSubmit />
      <Donate />

      <footer className="pt-4 text-center text-xs text-stone-600">
        Experimental and unaudited. Testnet only.
      </footer>
    </main>
  );
}
