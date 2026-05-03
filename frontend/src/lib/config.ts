export const TESTNET = {
  rpcUrl: import.meta.env.VITE_RPC_URL || "https://soroban-testnet.stellar.org",
  horizonUrl:
    import.meta.env.VITE_HORIZON_URL || "https://horizon-testnet.stellar.org",
  networkPassphrase:
    import.meta.env.VITE_NETWORK_PASSPHRASE ||
    "Test SDF Network ; September 2015",
  friendbotUrl: "https://friendbot.stellar.org",
  explorerUrl: "https://stellar.expert/explorer/testnet",
} as const;

export const CONTRACT_ID = import.meta.env.VITE_CONTRACT_ID || "";

export function requireContractId(): string {
  if (!CONTRACT_ID) {
    throw new Error("VITE_CONTRACT_ID henuz ayarlanmadi.");
  }

  return CONTRACT_ID;
}
