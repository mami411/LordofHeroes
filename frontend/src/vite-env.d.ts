/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RPC_URL?: string
  readonly VITE_HORIZON_URL?: string
  readonly VITE_NETWORK_PASSPHRASE?: string
  readonly VITE_CONTRACT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}