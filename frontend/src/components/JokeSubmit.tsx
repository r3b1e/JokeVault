"use client";

import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useState } from "react";
import { useAccount } from "wagmi";
import { jokeVaultAbi } from "@/lib/abi";
import { backendUrl, contractAddress } from "@/lib/config";
import { formatUsdc } from "@/lib/format";
import { useTxRunner, useVaultData } from "@/lib/useVault";
import { TxStatusView } from "./TxStatusView";

const MAX_LEN = 500;

type ScoreResponse = {
  score: number;
  threshold: number;
  eligible: boolean;
  scorer: string;
  claim: { nonce: string; expiry: number; signature: `0x${string}` } | null;
};

export function JokeSubmit() {
  const { address, isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const { hasClaimed, rewardAmount, poolBalance, refetch } = useVaultData();
  const { status, run, reset } = useTxRunner();

  const [joke, setJoke] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScoreResponse | null>(null);
  const [scoredFor, setScoredFor] = useState<string | null>(null);

  const trimmed = joke.trim();
  const poolTooLow = poolBalance !== undefined && rewardAmount !== undefined && poolBalance < rewardAmount;
  // A signature is bound to the wallet that requested it.
  const claimable = result?.claim && scoredFor === address && !hasClaimed;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!address) return openConnectModal?.();
    setLoading(true);
    setError(null);
    setResult(null);
    reset();
    try {
      const res = await fetch(`${backendUrl}/score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joke: trimmed, address }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `Scoring failed (HTTP ${res.status})`);
      setResult(body as ScoreResponse);
      setScoredFor(address);
    } catch (err) {
      setError(err instanceof TypeError ? "Can't reach the scoring server. Is the backend running?" : (err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function claim() {
    if (!result?.claim || !contractAddress) return;
    if (Date.now() / 1000 > result.claim.expiry) {
      setError("Your claim signature expired. Submit the joke again for a fresh one.");
      return;
    }
    const { nonce, expiry, signature } = result.claim;
    const ok = await run(
      [
        {
          label: "Claim",
          request: {
            address: contractAddress,
            abi: jokeVaultAbi,
            functionName: "claim",
            args: [BigInt(result.score), BigInt(nonce), BigInt(expiry), signature],
          },
        },
      ],
      `Claimed ${formatUsdc(rewardAmount)} USDC!`,
    );
    if (ok) setResult({ ...result, claim: null });
    refetch();
  }

  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900 p-6">
      <h2 className="text-xl font-semibold">Submit a joke</h2>
      <p className="mt-1 text-sm text-stone-400">
        The AI scores it from 1 to 5. Score above 3 and you can claim {formatUsdc(rewardAmount)} USDC, once per wallet.
      </p>

      {hasClaimed && (
        <p className="mt-4 rounded-lg bg-emerald-950 p-3 text-sm text-emerald-300">
          This wallet has already claimed its reward. You can still get jokes scored for fun.
        </p>
      )}

      <form onSubmit={submit} className="mt-4 space-y-3">
        <label htmlFor="joke" className="sr-only">Your joke</label>
        <textarea
          id="joke"
          value={joke}
          onChange={(e) => setJoke(e.target.value)}
          maxLength={MAX_LEN}
          rows={4}
          placeholder="Why do programmers prefer dark mode? Because light attracts bugs."
          className="w-full resize-y rounded-xl border border-stone-700 bg-stone-950 p-3 outline-none focus:border-yellow-400"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-stone-500">{joke.length}/{MAX_LEN}</span>
          <button
            type="submit"
            disabled={loading || (isConnected && trimmed.length < 5)}
            className="rounded-xl bg-yellow-400 px-5 py-2 font-semibold text-stone-900 disabled:opacity-40"
          >
            {!isConnected ? "Connect wallet" : loading ? "Scoring…" : "Score my joke"}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}

      {result && (
        <div className="mt-5 rounded-xl border border-stone-800 bg-stone-950 p-4" aria-live="polite">
          <p className="text-3xl" aria-label={`Score ${result.score} out of 5`}>
            {"★".repeat(result.score)}
            <span className="text-stone-700">{"★".repeat(5 - result.score)}</span>
            <span className="ml-3 align-middle text-base text-stone-300">{result.score}/5</span>
          </p>
          {result.scorer === "heuristic-dev" && (
            <p className="mt-1 text-xs text-amber-500">Dev scorer active: no AI model configured on the backend.</p>
          )}
          {!result.eligible && <p className="mt-2 text-stone-300">Needs more than {result.threshold}. Try another one!</p>}
          {result.eligible && hasClaimed && <p className="mt-2 text-stone-300">Great joke! But this wallet has already claimed.</p>}
          {claimable && (
            <div className="mt-3">
              {poolTooLow && <p className="mb-2 text-sm text-amber-400">The pool doesn&apos;t have enough USDC right now.</p>}
              <button
                onClick={claim}
                disabled={status.state === "pending" || poolTooLow}
                className="rounded-xl bg-emerald-400 px-5 py-2 font-semibold text-stone-900 disabled:opacity-40"
              >
                {status.state === "pending" ? "Claiming…" : `Claim ${formatUsdc(rewardAmount)} USDC`}
              </button>
              <p className="mt-2 text-xs text-stone-500">
                Signature valid until {new Date(result.claim!.expiry * 1000).toLocaleTimeString()}.
              </p>
            </div>
          )}
          <TxStatusView status={status} />
        </div>
      )}
    </section>
  );
}
