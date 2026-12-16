"use client";

import { contractAddress, explorerAddressUrl } from "@/lib/config";
import { formatUsdc } from "@/lib/format";
import { useVaultData } from "@/lib/useVault";

export function PoolStats() {
  const { poolBalance, rewardAmount, error } = useVaultData();
  const claimsLeft = poolBalance !== undefined && rewardAmount ? poolBalance / rewardAmount : undefined;
  const url = contractAddress ? explorerAddressUrl(contractAddress) : undefined;

  return (
    <section className="grid gap-4 sm:grid-cols-3">
      <Stat label="Reward pool" value={`${formatUsdc(poolBalance)} USDC`} />
      <Stat label="Reward per joke" value={`${formatUsdc(rewardAmount)} USDC`} />
      <Stat label="Rewards left" value={claimsLeft === undefined ? "—" : claimsLeft.toString()} />
      {error && <p className="text-sm text-red-400 sm:col-span-3">Couldn&apos;t read the contract. Check the network and contract address.</p>}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="text-sm text-stone-400 underline sm:col-span-3">
          Verify the pool on the block explorer ↗
        </a>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900 p-5">
      <p className="text-sm text-stone-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
