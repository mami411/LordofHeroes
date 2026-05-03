export type WalletState = {
  address: string;
  network: string;
  connected: boolean;
};

export type Champion = {
  id: number;
  owner: string;
  attack: number;
  defense: number;
  ranged: boolean;
  preferred_ranged: boolean;
};

export type Weapon = {
  id: number;
  owner: string;
  attack: number;
  defense: number;
  ranged: boolean;
  compatible_ranged: boolean;
  value: number;
};

export type BattleInput = {
  attacker: string;
  attackerChampionIds: [number, number, number];
  attackerWeaponIds: [number, number, number];
  defender: string;
  defenderChampionIds: [number, number, number];
  defenderWeaponIds: [number, number, number];
};

export type MintWeaponInput = {
  owner: string;
  id: number;
  attack: number;
  defense: number;
  ranged: boolean;
  compatible_ranged: boolean;
  value: number;
};

export type MintChampionInput = {
  owner: string;
  id: number;
  attack: number;
  defense: number;
  ranged: boolean;
  preferred_ranged: boolean;
};

export type BattleResult = {
  winner: string;
  loser: string;
  dropped_weapon_id: number;
  rounds: number;
};

export type TxResult = {
  hash: string;
  status: string;
};
