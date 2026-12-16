import { explorerTxUrl } from "@/lib/config";
import type { TxStatus } from "@/lib/useVault";

export function TxStatusView({ status }: { status: TxStatus }) {
  if (status.state === "idle") return null;
  if (status.state === "error") {
    return <p role="alert" className="mt-3 text-sm text-red-400">{status.message}</p>;
  }
  const url = "hash" in status && status.hash ? explorerTxUrl(status.hash) : undefined;
  return (
    <p className={`mt-3 text-sm ${status.state === "success" ? "text-emerald-400" : "text-stone-300"}`} aria-live="polite">
      {status.label}{" "}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="underline">
          View transaction
        </a>
      )}
    </p>
  );
}
