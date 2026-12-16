import { type Address, isAddress } from "viem";
import { baseSepolia, hardhat } from "wagmi/chains";

function address(value: string | undefined): Address | undefined {
  return value && isAddress(value) ? value : undefined;
}

export const chain = process.env.NEXT_PUBLIC_CHAIN === "localhost" ? hardhat : baseSepolia;
export const contractAddress = address(process.env.NEXT_PUBLIC_CONTRACT_ADDRESS);
export const usdcAddress = address(process.env.NEXT_PUBLIC_USDC_ADDRESS);
export const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");
export const walletConnectProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";

export const USDC_DECIMALS = 6;

export function explorerAddressUrl(addr: string) {
  return chain.blockExplorers?.default ? `${chain.blockExplorers.default.url}/address/${addr}` : undefined;
}

export function explorerTxUrl(hash: string) {
  return chain.blockExplorers?.default ? `${chain.blockExplorers.default.url}/tx/${hash}` : undefined;
}

export const missingConfig = [
  !contractAddress && "NEXT_PUBLIC_CONTRACT_ADDRESS",
  !usdcAddress && "NEXT_PUBLIC_USDC_ADDRESS",
].filter(Boolean) as string[];
