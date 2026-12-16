import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

const MESSAGES: Record<string, string> = {
  ZeroAmount: "Amount must be greater than zero.",
  InvalidScore: "Score is out of range.",
  ScoreTooLow: "This joke didn't score high enough to claim.",
  SignatureExpired: "Your claim signature expired. Submit the joke again for a fresh one.",
  AlreadyClaimed: "This wallet has already claimed its reward.",
  NonceUsed: "This claim was already used. Submit the joke again.",
  InvalidSignature: "The claim signature is invalid for this wallet or network.",
  PoolEmpty: "The reward pool is empty right now. Check back after the next donation.",
  ERC20InsufficientBalance: "You don't have enough USDC.",
  ERC20InsufficientAllowance: "USDC allowance is too low. Approve again.",
};

export function friendlyError(err: unknown): string {
  if (err instanceof BaseError) {
    if (err.walk((e) => e instanceof UserRejectedRequestError)) return "You rejected the request in your wallet.";
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName;
      if (name && MESSAGES[name]) return MESSAGES[name];
      if (revert.reason) return revert.reason;
    }
    return err.shortMessage;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}
