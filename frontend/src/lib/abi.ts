import { parseAbi } from "viem";

export const jokeVaultAbi = parseAbi([
  "function fund(uint256 amount)",
  "function claim(uint256 score, uint256 nonce, uint256 expiry, bytes signature)",
  "function poolBalance() view returns (uint256)",
  "function rewardAmount() view returns (uint256)",
  "function hasClaimed(address) view returns (bool)",
  "event Funded(address indexed donor, uint256 amount)",
  "event Claimed(address indexed user, uint256 score, uint256 nonce, uint256 amount)",
  "error ZeroAddress()",
  "error ZeroAmount()",
  "error InvalidScore()",
  "error ScoreTooLow()",
  "error SignatureExpired()",
  "error AlreadyClaimed()",
  "error NonceUsed()",
  "error InvalidSignature()",
  "error PoolEmpty()",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
]);

export const erc20Abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);
