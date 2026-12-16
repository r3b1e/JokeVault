"use client";

import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useState } from "react";
import { parseUnits } from "viem";
import { useAccount } from "wagmi";
import { erc20Abi, jokeVaultAbi } from "@/lib/abi";
import { USDC_DECIMALS, contractAddress, usdcAddress } from "@/lib/config";
import { formatUsdc } from "@/lib/format";
import { useTxRunner, useVaultData } from "@/lib/useVault";
import { TxStatusView } from "./TxStatusView";

function parseAmount(value: string): bigint | null {
  if (!/^\d+(\.\d{0,6})?$/.test(value.trim())) return null;
  const amount = parseUnits(value.trim(), USDC_DECIMALS);
  return amount > 0n ? amount : null;
}

export function Donate() {
  const { isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const { usdcBalance, allowance, refetch } = useVaultData();
  const { status, run } = useTxRunner();
  const [value, setValue] = useState("");

  const amount = parseAmount(value);
  const insufficient = amount !== null && usdcBalance !== undefined && amount > usdcBalance;
  const needsApproval = amount !== null && (allowance ?? 0n) < amount;

  async function donate(e: React.FormEvent) {
    e.preventDefault();
    if (!isConnected) return openConnectModal?.();
    if (!amount || !contractAddress || !usdcAddress) return;
    const steps = [];
    if (needsApproval) {
      steps.push({
        label: "Approve USDC",
        request: { address: usdcAddress, abi: erc20Abi, functionName: "approve", args: [contractAddress, amount] } as const,
      });
    }
    steps.push({
      label: "Donate",
      request: { address: contractAddress, abi: jokeVaultAbi, functionName: "fund", args: [amount] } as const,
    });
    const ok = await run(steps, `Thanks! You donated ${formatUsdc(amount)} USDC.`);
    if (ok) setValue("");
    refetch();
  }

  return (
    <section id="donate" className="scroll-mt-6 rounded-2xl border border-stone-800 bg-stone-900 p-6">
      <h2 className="text-xl font-semibold">Fund the pool</h2>
      <p className="mt-1 text-sm text-stone-400">Donations go straight to the contract and pay out to funny people.</p>
      <form onSubmit={donate} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="amount" className="sr-only">Amount in USDC</label>
        <div className="relative flex-1">
          <input
            id="amount"
            inputMode="decimal"
            placeholder="10"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full rounded-xl border border-stone-700 bg-stone-950 p-3 pr-16 outline-none focus:border-yellow-400"
          />
          <span className="absolute top-1/2 right-4 -translate-y-1/2 text-sm text-stone-500">USDC</span>
        </div>
        <button
          type="submit"
          disabled={isConnected && (!amount || insufficient || status.state === "pending")}
          className="rounded-xl bg-yellow-400 px-5 py-3 font-semibold text-stone-900 disabled:opacity-40"
        >
          {!isConnected ? "Connect wallet" : status.state === "pending" ? "Working…" : needsApproval ? "Approve & donate" : "Donate"}
        </button>
      </form>
      {isConnected && <p className="mt-2 text-xs text-stone-500">Your balance: {formatUsdc(usdcBalance)} USDC</p>}
      {value && amount === null && <p className="mt-2 text-sm text-red-400">Enter a positive amount (max 6 decimals).</p>}
      {insufficient && <p className="mt-2 text-sm text-red-400">You don&apos;t have that much USDC.</p>}
      <TxStatusView status={status} />
    </section>
  );
}
