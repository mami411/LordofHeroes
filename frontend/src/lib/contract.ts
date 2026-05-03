import { rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import {
  addressScVal,
  boolScVal,
  sendContractCall,
  simulateContractCall,
  u32ScVal,
  u32VecScVal,
} from "./stellar";
import type {
  BattleInput,
  BattleResult,
  Champion,
  MintChampionInput,
  MintWeaponInput,
  TxResult,
  Weapon,
} from "./types";

function readResultValue(simulation: rpc.Api.SimulateTransactionResponse) {
  if (rpc.Api.isSimulationError(simulation)) {
    throw new Error(simulation.error);
  }

  const retval = simulation.result?.retval;
  if (!retval) {
    throw new Error("Kontrat okuma sonucu bos dondu.");
  }

  return scValToNative(retval);
}

function championFromNative(value: unknown): Champion {
  const card = value as {
    id: number;
    owner: string;
    attack: number;
    defense: number;
    ranged: boolean;
    preferred_ranged: boolean;
  };
  return {
    id: Number(card.id),
    owner: String(card.owner),
    attack: Number(card.attack),
    defense: Number(card.defense),
    ranged: Boolean(card.ranged),
    preferred_ranged: Boolean(card.preferred_ranged),
  };
}

function weaponFromNative(value: unknown): Weapon {
  const card = value as {
    id: number;
    owner: string;
    attack: number;
    defense: number;
    ranged: boolean;
    compatible_ranged: boolean;
    value: number;
  };
  return {
    id: Number(card.id),
    owner: String(card.owner),
    attack: Number(card.attack),
    defense: Number(card.defense),
    ranged: Boolean(card.ranged),
    compatible_ranged: Boolean(card.compatible_ranged),
    value: Number(card.value),
  };
}

function battleResultFromNative(value: unknown): BattleResult {
  const result = value as {
    winner: string;
    loser: string;
    dropped_weapon_id: number;
    rounds: number;
  };
  return {
    winner: String(result.winner),
    loser: String(result.loser),
    dropped_weapon_id: Number(result.dropped_weapon_id),
    rounds: Number(result.rounds),
  };
}

export async function getBalance(
  sourceAddress: string,
  user: string,
): Promise<number> {
  const simulation = await simulateContractCall(sourceAddress, "get_balance", [
    addressScVal(user),
  ]);

  return Number(readResultValue(simulation));
}

export async function getChampion(
  sourceAddress: string,
  id: number,
): Promise<Champion> {
  const simulation = await simulateContractCall(sourceAddress, "get_champion", [
    u32ScVal(id),
  ]);

  return championFromNative(readResultValue(simulation));
}

export async function getWeapon(
  sourceAddress: string,
  id: number,
): Promise<Weapon> {
  const simulation = await simulateContractCall(sourceAddress, "get_weapon", [
    u32ScVal(id),
  ]);

  return weaponFromNative(readResultValue(simulation));
}

export async function getPlayerChampions(
  sourceAddress: string,
  user: string,
): Promise<number[]> {
  const simulation = await simulateContractCall(
    sourceAddress,
    "get_player_champions",
    [addressScVal(user)],
  );

  return (readResultValue(simulation) as unknown[]).map(Number);
}

export async function getPlayerWeapons(
  sourceAddress: string,
  user: string,
): Promise<number[]> {
  const simulation = await simulateContractCall(
    sourceAddress,
    "get_player_weapons",
    [addressScVal(user)],
  );

  return (readResultValue(simulation) as unknown[]).map(Number);
}

export async function getPlayerChampionCards(
  sourceAddress: string,
  user: string,
): Promise<Champion[]> {
  const simulation = await simulateContractCall(
    sourceAddress,
    "get_player_champion_cards",
    [addressScVal(user)],
  );

  return (readResultValue(simulation) as unknown[]).map(championFromNative);
}

export async function getPlayerWeaponCards(
  sourceAddress: string,
  user: string,
): Promise<Weapon[]> {
  const simulation = await simulateContractCall(
    sourceAddress,
    "get_player_weapon_cards",
    [addressScVal(user)],
  );

  return (readResultValue(simulation) as unknown[]).map(weaponFromNative);
}

export async function getWeaponPackPrice(sourceAddress: string): Promise<number> {
  const simulation = await simulateContractCall(sourceAddress, "get_weapon_pack_price");

  return Number(readResultValue(simulation));
}

export function mintChampion(
  sourceAddress: string,
  input: MintChampionInput,
): Promise<TxResult> {
  return sendContractCall(sourceAddress, "mint_champion", [
    addressScVal(input.owner),
    u32ScVal(input.id),
    u32ScVal(input.attack),
    u32ScVal(input.defense),
    boolScVal(input.ranged),
    boolScVal(input.preferred_ranged),
  ]);
}

export function mintWeapon(
  sourceAddress: string,
  input: MintWeaponInput,
): Promise<TxResult> {
  return sendContractCall(sourceAddress, "mint_weapon", [
    addressScVal(input.owner),
    u32ScVal(input.id),
    u32ScVal(input.attack),
    u32ScVal(input.defense),
    boolScVal(input.ranged),
    boolScVal(input.compatible_ranged),
    u32ScVal(input.value),
  ]);
}

export function openChampionPack(
  sourceAddress: string,
  input: MintChampionInput,
): Promise<TxResult> {
  return sendContractCall(sourceAddress, "open_champion_pack", [
    addressScVal(input.owner),
    u32ScVal(input.id),
    u32ScVal(input.attack),
    u32ScVal(input.defense),
    boolScVal(input.ranged),
    boolScVal(input.preferred_ranged),
  ]);
}

export function openWeaponPack(
  sourceAddress: string,
  input: MintWeaponInput,
): Promise<TxResult> {
  return sendContractCall(sourceAddress, "open_weapon_pack", [
    addressScVal(input.owner),
    u32ScVal(input.id),
    u32ScVal(input.attack),
    u32ScVal(input.defense),
    boolScVal(input.ranged),
    boolScVal(input.compatible_ranged),
    u32ScVal(input.value),
  ]);
}

export function burnWeapon(
  sourceAddress: string,
  user: string,
  weaponId: number,
): Promise<TxResult> {
  return sendContractCall(sourceAddress, "burn_weapon", [
    addressScVal(user),
    u32ScVal(weaponId),
  ]);
}

export function battle(
  sourceAddress: string,
  input: BattleInput,
): Promise<TxResult> {
  const args: xdr.ScVal[] = [
    addressScVal(input.attacker),
    u32VecScVal(input.attackerChampionIds),
    u32VecScVal(input.attackerWeaponIds),
    addressScVal(input.defender),
    u32VecScVal(input.defenderChampionIds),
    u32VecScVal(input.defenderWeaponIds),
  ];

  return sendContractCall(sourceAddress, "battle_3v3", args);
}

export async function simulateBattle(
  sourceAddress: string,
  input: BattleInput,
): Promise<BattleResult> {
  const simulation = await simulateContractCall(sourceAddress, "battle_3v3", [
    addressScVal(input.attacker),
    u32VecScVal(input.attackerChampionIds),
    u32VecScVal(input.attackerWeaponIds),
    addressScVal(input.defender),
    u32VecScVal(input.defenderChampionIds),
    u32VecScVal(input.defenderWeaponIds),
  ]);

  return battleResultFromNative(readResultValue(simulation));
}
