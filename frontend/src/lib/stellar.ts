import {
  Address,
  BASE_FEE,
  Contract,
  rpc,
  Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { requireContractId, TESTNET } from "./config";
import { signWithFreighter } from "./freighter";
import type { TxResult } from "./types";

const server = new rpc.Server(TESTNET.rpcUrl);

export function getRpcServer() {
  return server;
}

export function addressScVal(address: string) {
  return Address.fromString(address).toScVal();
}

export function u32ScVal(value: number) {
  return xdr.ScVal.scvU32(value);
}

export function boolScVal(value: boolean) {
  return xdr.ScVal.scvBool(value);
}

export function u32VecScVal(values: number[]) {
  return xdr.ScVal.scvVec(values.map((value) => u32ScVal(value)));
}

export async function simulateContractCall(
  sourceAddress: string,
  method: string,
  args: xdr.ScVal[] = [],
) {
  const source = await server.getAccount(sourceAddress);
  const contract = new Contract(requireContractId());
  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: TESTNET.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  return server.simulateTransaction(tx);
}

export async function sendContractCall(
  sourceAddress: string,
  method: string,
  args: xdr.ScVal[] = [],
): Promise<TxResult> {
  const source = await server.getAccount(sourceAddress);
  const contract = new Contract(requireContractId());
  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: TESTNET.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const simulation = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simulation)) {
    throw new Error(simulation.error);
  }

  const preparedTx = rpc.assembleTransaction(tx, simulation).build();
  const signedTxXdr = await signWithFreighter(
    preparedTx.toXDR(),
    sourceAddress,
  );
  const signedTx = new Transaction(signedTxXdr, TESTNET.networkPassphrase);
  const sent = await server.sendTransaction(signedTx);

  if (sent.status === "ERROR") {
    throw new Error(sent.errorResult?.toString() || "Transaction hata verdi.");
  }

  return waitForTransaction(sent.hash);
}

export async function waitForTransaction(hash: string): Promise<TxResult> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const result = await server.getTransaction(hash);

    if (result.status !== "NOT_FOUND") {
      return {
        hash,
        status: result.status,
      };
    }

    await new Promise((resolve) => window.setTimeout(resolve, 1000));
  }

  return {
    hash,
    status: "PENDING",
  };
}
