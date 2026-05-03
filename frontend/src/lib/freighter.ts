import {
  getAddress,
  getNetwork,
  isAllowed,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { TESTNET } from "./config";
import type { WalletState } from "./types";

function assertNoFreighterError(error?: string | unknown) {
  if (error) {
    throw new Error(typeof error === "string" ? error : JSON.stringify(error));
  }
}

export async function connectFreighter(): Promise<WalletState> {
  const connectedResult = await isConnected();
  assertNoFreighterError(connectedResult.error);

  if (!connectedResult.isConnected) {
    throw new Error("Freighter eklentisi bulunamadi.");
  }

  const allowedResult = await isAllowed();
  assertNoFreighterError(allowedResult.error);

  if (!allowedResult.isAllowed) {
    const accessResult = await requestAccess();
    assertNoFreighterError(accessResult.error);
  }

  const addressResult = await getAddress();
  assertNoFreighterError(addressResult.error);

  const networkResult = await getNetwork();
  assertNoFreighterError(networkResult.error);

  return {
    address: addressResult.address,
    network: networkResult.network,
    connected: true,
  };
}

export async function signWithFreighter(xdr: string, address: string) {
  const result = await signTransaction(xdr, {
    address,
    networkPassphrase: TESTNET.networkPassphrase,
  });
  assertNoFreighterError(result.error);

  return result.signedTxXdr;
}

export async function signTransactionWithFreighter(
  xdr: string,
  opts?: { address?: string; networkPassphrase?: string }
) {
  const address = opts?.address ?? (await getAddress()).address;
  if (!address) {
    throw new Error("Freighter adresi okunamadi.");
  }

  const result = await signTransaction(xdr, {
    address,
    networkPassphrase: opts?.networkPassphrase,
  });
  assertNoFreighterError(result.error);

  return {
    signedTxXdr: result.signedTxXdr,
    signerAddress: result.signerAddress,
  };
}
