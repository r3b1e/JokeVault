import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import {
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { baseSepolia, hardhat } from "wagmi/chains";
import { chain, walletConnectProjectId } from "./config";

// WalletConnect-based wallets need a project id; without one, fall back to browser wallets only.
const connectors = connectorsForWallets(
  [
    {
      groupName: "Recommended",
      wallets: walletConnectProjectId
        ? [metaMaskWallet, coinbaseWallet, rainbowWallet, walletConnectWallet]
        : [injectedWallet, coinbaseWallet],
    },
  ],
  { appName: "JokeVault", projectId: walletConnectProjectId || "unset" },
);

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors,
  // Only `chain` is enabled; both transports are listed so the type covers either choice.
  transports: { [baseSepolia.id]: http(), [hardhat.id]: http() },
  ssr: true,
});
