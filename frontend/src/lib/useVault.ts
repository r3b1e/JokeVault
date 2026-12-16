"use client";

import { useCallback, useState } from "react";
import { type Address, type Hash } from "viem";
import { useAccount, useConfig, useReadContracts, useWriteContract } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { erc20Abi, jokeVaultAbi } from "./abi";
import { chain, contractAddress, usdcAddress } from "./config";
import { friendlyError } from "./errors";

const ZERO = "0x0000000000000000000000000000000000000000" as Address;

/** All on-chain reads the UI needs, refreshed every 15s. */
export function useVaultData() {
  const { address } = useAccount();
  const user = address ?? ZERO;
  const vault = contractAddress ?? ZERO;
  const enabled = Boolean(contractAddress && usdcAddress);

  const { data, refetch, isLoading, error } = useReadContracts({
    allowFailure: false,
    contracts: [
      { address: vault, abi: jokeVaultAbi, functionName: "poolBalance", chainId: chain.id },
      { address: vault, abi: jokeVaultAbi, functionName: "rewardAmount", chainId: chain.id },
      { address: vault, abi: jokeVaultAbi, functionName: "hasClaimed", args: [user], chainId: chain.id },
      { address: usdcAddress ?? ZERO, abi: erc20Abi, functionName: "balanceOf", args: [user], chainId: chain.id },
      { address: usdcAddress ?? ZERO, abi: erc20Abi, functionName: "allowance", args: [user, vault], chainId: chain.id },
    ],
    query: { enabled, refetchInterval: 15_000 },
  });

  return {
    poolBalance: data?.[0],
    rewardAmount: data?.[1],
    hasClaimed: address ? data?.[2] : undefined,
    usdcBalance: address ? data?.[3] : undefined,
    allowance: address ? data?.[4] : undefined,
    refetch,
    isLoading,
    error,
  };
}

export type TxStatus =
  | { state: "idle" }
  | { state: "pending"; label: string; hash?: Hash }
  | { state: "success"; label: string; hash: Hash }
  | { state: "error"; message: string };

/** Runs a sequence of writes, waiting for each receipt, and tracks status for the UI. */
export function useTxRunner() {
  const config = useConfig();
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState<TxStatus>({ state: "idle" });

  const run = useCallback(
    async (
      steps: { label: string; request: Parameters<typeof writeContractAsync>[0] }[],
      doneLabel: string,
    ): Promise<boolean> => {
      try {
        let last: Hash | undefined;
        for (const step of steps) {
          setStatus({ state: "pending", label: `${step.label}: confirm in your wallet…` });
          const hash = await writeContractAsync({ ...step.request, chainId: chain.id });
          setStatus({ state: "pending", label: `${step.label}: waiting for confirmation…`, hash });
          const receipt = await waitForTransactionReceipt(config, { hash, chainId: chain.id });
          if (receipt.status !== "success") throw new Error(`${step.label} transaction reverted`);
          last = hash;
        }
        setStatus({ state: "success", label: doneLabel, hash: last! });
        return true;
      } catch (err) {
        setStatus({ state: "error", message: friendlyError(err) });
        return false;
      }
    },
    [config, writeContractAsync],
  );

  return { status, run, reset: () => setStatus({ state: "idle" }) };
}
