"use client";

import { contractAddress, explorerAddressUrl, missingConfig } from "@/lib/config";
import { formatUsdc } from "@/lib/format";
import { useVaultData } from "@/lib/useVault";

/** Read-only pool numbers for the landing page. No wallet needed. */
export function LiveStats() {
  const { poolBalance, rewardAmount, error, isLoading } = useVaultData();
  const offline = missingConfig.length > 0 || Boolean(error);
  const claimsLeft = poolBalance !== undefined && rewardAmount ? (poolBalance / rewardAmount).toString() : "—";
  const url = contractAddress ? explorerAddressUrl(contractAddress) : undefined;

  const stats = [
    { label: "In the pool", value: `${formatUsdc(poolBalance)}`, unit: "USDC" },
    { label: "Paid per funny joke", value: `${formatUsdc(rewardAmount)}`, unit: "USDC" },
    { label: "Rewards left", value: claimsLeft, unit: "" },
  ];

  return (
    <div className="rounded-3xl border border-stone-800 bg-stone-900/60 p-6 backdrop-blur">
      <div className="mb-4 flex items-center gap-2 text-xs font-medium tracking-wide text-stone-400 uppercase">
        <span
          className={`h-2 w-2 rounded-full ${offline ? "bg-stone-600" : isLoading ? "bg-yellow-400" : "animate-pulse bg-emerald-400"}`}
          aria-hidden
        />
        {offline ? "Pool offline" : "Live from the contract"}
      </div>
      <dl className="grid gap-6 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-sm text-stone-400">{s.label}</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums">
              {offline ? "—" : s.value}
              {s.unit && !offline && <span className="ml-1.5 text-base font-normal text-stone-500">{s.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {url && !offline && (
        <a href={url} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm text-stone-400 underline hover:text-stone-200">
          Check it yourself on the block explorer ↗
        </a>
      )}
      {offline && (
        <p className="mt-4 text-sm text-stone-500">Couldn&apos;t reach the contract right now. The numbers appear once the network is reachable.</p>
      )}
    </div>
  );
}
