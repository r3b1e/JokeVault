import { formatUnits } from "viem";
import { USDC_DECIMALS } from "./config";

export function formatUsdc(value: bigint | undefined) {
  if (value === undefined) return "—";
  return Number(formatUnits(value, USDC_DECIMALS)).toLocaleString(undefined, { maximumFractionDigits: 2 });
}
