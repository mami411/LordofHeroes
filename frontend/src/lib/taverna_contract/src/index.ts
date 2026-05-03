import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}

/** Testnet yapılandırması; frontend `VITE_CONTRACT_ID` ile geçilebilir. */
export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CARZJ73Q7E67WBL4Y4Z3XIHPDEAWU4YZFBB7N44TSEFBOQKDVLQQPSRJ", // Burayı güncelledik
  }
} as const

/** Wasm alan adı `class`; TypeScript yüzünde `charClass` kullanıyoruz. */
function remapSdkClassArgs(args: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (args === undefined || args === null) return args;
  if (!Object.prototype.hasOwnProperty.call(args, "charClass")) return args;
  const { charClass, ...rest } = args;
  return { ...rest, class: charClass };
}

const METHOD_NAMES_MAP_CHARCLASS_TO_SDK_CLASS = [
  "mint_weapon",
  "mint_champion",
  "open_weapon_pack",
  "admin_mint_weapon",
  "open_champion_pack",
  "admin_mint_champion",
] as const;


export interface Weapon {
  attack: u32;
  charClass: ClassType;
  defense: u32;
  id: u32;
  owner: string;
  value: u32;
}

export type DataKey = {tag: "Champion", values: readonly [u32]} | {tag: "Weapon", values: readonly [u32]} | {tag: "PlayerChampions", values: readonly [string]} | {tag: "PlayerWeapons", values: readonly [string]} | {tag: "Balance", values: readonly [string]} | {tag: "Admin", values: void} | {tag: "PlayerProfile", values: readonly [string]} | {tag: "UsernameReservation", values: readonly [string]};


export interface Champion {
  attack: u32;
  charClass: ClassType;
  defense: u32;
  id: u32;
  owner: string;
}

export type ClassType = {tag: "Warrior", values: void} | {tag: "Defender", values: void} | {tag: "Ranged", values: void};


export interface BattleResult {
  dropped_weapon_id: u32;
  loser: string;
  rounds: u32;
  winner: string;
}

export interface Client {
  /**
   * Construct and simulate a get_admin transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_admin: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a battle_3v3 transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  battle_3v3: ({attacker, attacker_champ_ids, attacker_weapon_ids, defender, defender_champ_ids, defender_weapon_ids}: {attacker: string, attacker_champ_ids: Array<u32>, attacker_weapon_ids: Array<u32>, defender: string, defender_champ_ids: Array<u32>, defender_weapon_ids: Array<u32>}, options?: MethodOptions) => Promise<AssembledTransaction<BattleResult>>

  /**
   * Construct and simulate a get_weapon transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_weapon: ({id}: {id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Weapon>>

  /**
   * Construct and simulate a initialize transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  initialize: ({admin}: {admin: string}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a add_balance transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  add_balance: ({user, amount}: {user: string, amount: u32}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a burn_weapon transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  burn_weapon: ({user, weapon_id}: {user: string, weapon_id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_balance transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_balance: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a mint_weapon transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  mint_weapon: ({ to, id, attack, defense, charClass, value }: { to: string; id: u32; attack: u32; defense: u32; charClass: ClassType; value: u32 }, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_champion transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_champion: ({id}: {id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Champion>>

  /**
   * Construct and simulate a mint_champion transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  mint_champion: ({ to, id, attack, defense, charClass }: { to: string; id: u32; attack: u32; defense: u32; charClass: ClassType }, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a register_player transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  register_player: ({player, username}: {player: string, username: string}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a open_weapon_pack transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  open_weapon_pack: ({ user, id, attack, defense, charClass, value }: { user: string; id: u32; attack: u32; defense: u32; charClass: ClassType; value: u32 }, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a admin_mint_weapon transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  admin_mint_weapon: ({
    admin,
    to,
    id,
    attack,
    defense,
    charClass,
    value,
  }: {
    admin: string;
    to: string;
    id: u32;
    attack: u32;
    defense: u32;
    charClass: ClassType;
    value: u32;
  }, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_player_weapons transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_player_weapons: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u32>>>

  /**
   * Construct and simulate a open_champion_pack transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  open_champion_pack: ({
    user,
    id,
    attack,
    defense,
    charClass,
  }: { user: string; id: u32; attack: u32; defense: u32; charClass: ClassType }, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a admin_mint_champion transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  admin_mint_champion: ({
    admin,
    to,
    id,
    attack,
    defense,
    charClass,
  }: {
    admin: string;
    to: string;
    id: u32;
    attack: u32;
    defense: u32;
    charClass: ClassType;
  }, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_player_username transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_player_username: ({player}: {player: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<string>>>

  /**
   * Construct and simulate a get_player_champions transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_player_champions: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<Array<u32>>>

  /**
   * Construct and simulate a is_player_registered transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  is_player_registered: ({player}: {player: string}, options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a get_weapon_pack_price transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_weapon_pack_price: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a get_compatibility_bonus transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_compatibility_bonus: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a get_player_weapon_cards transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_player_weapon_cards: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<Array<Weapon>>>

  /**
   * Construct and simulate a get_player_champion_cards transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_player_champion_cards: ({user}: {user: string}, options?: MethodOptions) => Promise<AssembledTransaction<Array<Champion>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAAAAAAAAAAAABldlYXBvbgAAAAAABgAAAAAAAAAGYXR0YWNrAAAAAAAEAAAAAAAAAAVjbGFzcwAAAAAAB9AAAAAJQ2xhc3NUeXBlAAAAAAAAAAAAAAdkZWZlbnNlAAAAAAQAAAAAAAAAAmlkAAAAAAAEAAAAAAAAAAVvd25lcgAAAAAAABMAAAAAAAAABXZhbHVlAAAAAAAABA==",
        "AAAAAgAAAAAAAAAAAAAAB0RhdGFLZXkAAAAACAAAAAEAAAAAAAAACENoYW1waW9uAAAAAQAAAAQAAAABAAAAAAAAAAZXZWFwb24AAAAAAAEAAAAEAAAAAQAAAAAAAAAPUGxheWVyQ2hhbXBpb25zAAAAAAEAAAATAAAAAQAAAAAAAAANUGxheWVyV2VhcG9ucwAAAAAAAAEAAAATAAAAAQAAAAAAAAAHQmFsYW5jZQAAAAABAAAAEwAAAAAAAAAAAAAABUFkbWluAAAAAAAAAQAAAAAAAAANUGxheWVyUHJvZmlsZQAAAAAAAAEAAAATAAAAAQAAAAAAAAATVXNlcm5hbWVSZXNlcnZhdGlvbgAAAAABAAAAEA==",
        "AAAAAQAAAAAAAAAAAAAACENoYW1waW9uAAAABQAAAAAAAAAGYXR0YWNrAAAAAAAEAAAAAAAAAAVjbGFzcwAAAAAAB9AAAAAJQ2xhc3NUeXBlAAAAAAAAAAAAAAdkZWZlbnNlAAAAAAQAAAAAAAAAAmlkAAAAAAAEAAAAAAAAAAVvd25lcgAAAAAAABM=",
        "AAAAAgAAAAAAAAAAAAAACUNsYXNzVHlwZQAAAAAAAAMAAAAAAAAAAAAAAAdXYXJyaW9yAAAAAAAAAAAAAAAACERlZmVuZGVyAAAAAAAAAAAAAAAGUmFuZ2VkAAA=",
        "AAAAAQAAAAAAAAAAAAAADEJhdHRsZVJlc3VsdAAAAAQAAAAAAAAAEWRyb3BwZWRfd2VhcG9uX2lkAAAAAAAABAAAAAAAAAAFbG9zZXIAAAAAAAATAAAAAAAAAAZyb3VuZHMAAAAAAAQAAAAAAAAABndpbm5lcgAAAAAAEw==",
        "AAAAAAAAAAAAAAAJZ2V0X2FkbWluAAAAAAAAAAAAAAEAAAAT",
        "AAAAAAAAAAAAAAAKYmF0dGxlXzN2MwAAAAAABgAAAAAAAAAIYXR0YWNrZXIAAAATAAAAAAAAABJhdHRhY2tlcl9jaGFtcF9pZHMAAAAAA+oAAAAEAAAAAAAAABNhdHRhY2tlcl93ZWFwb25faWRzAAAAA+oAAAAEAAAAAAAAAAhkZWZlbmRlcgAAABMAAAAAAAAAEmRlZmVuZGVyX2NoYW1wX2lkcwAAAAAD6gAAAAQAAAAAAAAAE2RlZmVuZGVyX3dlYXBvbl9pZHMAAAAD6gAAAAQAAAABAAAH0AAAAAxCYXR0bGVSZXN1bHQ=",
        "AAAAAAAAAAAAAAAKZ2V0X3dlYXBvbgAAAAAAAQAAAAAAAAACaWQAAAAAAAQAAAABAAAH0AAAAAZXZWFwb24AAA==",
        "AAAAAAAAAAAAAAAKaW5pdGlhbGl6ZQAAAAAAAQAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAA==",
        "AAAAAAAAAAAAAAALYWRkX2JhbGFuY2UAAAAAAgAAAAAAAAAEdXNlcgAAABMAAAAAAAAABmFtb3VudAAAAAAABAAAAAA=",
        "AAAAAAAAAAAAAAALYnVybl93ZWFwb24AAAAAAgAAAAAAAAAEdXNlcgAAABMAAAAAAAAACXdlYXBvbl9pZAAAAAAAAAQAAAAA",
        "AAAAAAAAAAAAAAALZ2V0X2JhbGFuY2UAAAAAAQAAAAAAAAAEdXNlcgAAABMAAAABAAAABA==",
        "AAAAAAAAAAAAAAALbWludF93ZWFwb24AAAAABgAAAAAAAAACdG8AAAAAABMAAAAAAAAAAmlkAAAAAAAEAAAAAAAAAAZhdHRhY2sAAAAAAAQAAAAAAAAAB2RlZmVuc2UAAAAABAAAAAAAAAAFY2xhc3MAAAAAAAfQAAAACUNsYXNzVHlwZQAAAAAAAAAAAAAFdmFsdWUAAAAAAAAEAAAAAA==",
        "AAAAAAAAAAAAAAAMZ2V0X2NoYW1waW9uAAAAAQAAAAAAAAACaWQAAAAAAAQAAAABAAAH0AAAAAhDaGFtcGlvbg==",
        "AAAAAAAAAAAAAAANbWludF9jaGFtcGlvbgAAAAAAAAUAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAJpZAAAAAAABAAAAAAAAAAGYXR0YWNrAAAAAAAEAAAAAAAAAAdkZWZlbnNlAAAAAAQAAAAAAAAABWNsYXNzAAAAAAAH0AAAAAlDbGFzc1R5cGUAAAAAAAAA",
        "AAAAAAAAAAAAAAAPcmVnaXN0ZXJfcGxheWVyAAAAAAIAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAIdXNlcm5hbWUAAAAQAAAAAA==",
        "AAAAAAAAAAAAAAAQb3Blbl93ZWFwb25fcGFjawAAAAYAAAAAAAAABHVzZXIAAAATAAAAAAAAAAJpZAAAAAAABAAAAAAAAAAGYXR0YWNrAAAAAAAEAAAAAAAAAAdkZWZlbnNlAAAAAAQAAAAAAAAABWNsYXNzAAAAAAAH0AAAAAlDbGFzc1R5cGUAAAAAAAAAAAAABXZhbHVlAAAAAAAABAAAAAA=",
        "AAAAAAAAAAAAAAARYWRtaW5fbWludF93ZWFwb24AAAAAAAAHAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAJpZAAAAAAABAAAAAAAAAAGYXR0YWNrAAAAAAAEAAAAAAAAAAdkZWZlbnNlAAAAAAQAAAAAAAAABWNsYXNzAAAAAAAH0AAAAAlDbGFzc1R5cGUAAAAAAAAAAAAABXZhbHVlAAAAAAAABAAAAAA=",
        "AAAAAAAAAAAAAAASZ2V0X3BsYXllcl93ZWFwb25zAAAAAAABAAAAAAAAAAR1c2VyAAAAEwAAAAEAAAPqAAAABA==",
        "AAAAAAAAAAAAAAASb3Blbl9jaGFtcGlvbl9wYWNrAAAAAAAFAAAAAAAAAAR1c2VyAAAAEwAAAAAAAAACaWQAAAAAAAQAAAAAAAAABmF0dGFjawAAAAAABAAAAAAAAAAHZGVmZW5zZQAAAAAEAAAAAAAAAAVjbGFzcwAAAAAAB9AAAAAJQ2xhc3NUeXBlAAAAAAAAAA==",
        "AAAAAAAAAAAAAAATYWRtaW5fbWludF9jaGFtcGlvbgAAAAAGAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAJpZAAAAAAABAAAAAAAAAAGYXR0YWNrAAAAAAAEAAAAAAAAAAdkZWZlbnNlAAAAAAQAAAAAAAAABWNsYXNzAAAAAAAH0AAAAAlDbGFzc1R5cGUAAAAAAAAA",
        "AAAAAAAAAAAAAAATZ2V0X3BsYXllcl91c2VybmFtZQAAAAABAAAAAAAAAAZwbGF5ZXIAAAAAABMAAAABAAAD6AAAABA=",
        "AAAAAAAAAAAAAAAUZ2V0X3BsYXllcl9jaGFtcGlvbnMAAAABAAAAAAAAAAR1c2VyAAAAEwAAAAEAAAPqAAAABA==",
        "AAAAAAAAAAAAAAAUaXNfcGxheWVyX3JlZ2lzdGVyZWQAAAABAAAAAAAAAAZwbGF5ZXIAAAAAABMAAAABAAAAAQ==",
        "AAAAAAAAAAAAAAAVZ2V0X3dlYXBvbl9wYWNrX3ByaWNlAAAAAAAAAAAAAAEAAAAE",
        "AAAAAAAAAAAAAAAXZ2V0X2NvbXBhdGliaWxpdHlfYm9udXMAAAAAAAAAAAEAAAAE",
        "AAAAAAAAAAAAAAAXZ2V0X3BsYXllcl93ZWFwb25fY2FyZHMAAAAAAQAAAAAAAAAEdXNlcgAAABMAAAABAAAD6gAAB9AAAAAGV2VhcG9uAAA=",
        "AAAAAAAAAAAAAAAZZ2V0X3BsYXllcl9jaGFtcGlvbl9jYXJkcwAAAAAAAAEAAAAAAAAABHVzZXIAAAATAAAAAQAAA+oAAAfQAAAACENoYW1waW9u" ]),
      options
    );

    const routed = this as unknown as Record<
      string,
      (args: Record<string, unknown> | undefined, opts?: MethodOptions) => Promise<AssembledTransaction<unknown>>
    >;
    for (const name of METHOD_NAMES_MAP_CHARCLASS_TO_SDK_CLASS) {
      const original = routed[name].bind(this);
      routed[name] = (args, opts) => original(remapSdkClassArgs(args), opts);
    }
  }
  public readonly fromJSON = {
    get_admin: this.txFromJSON<string>,
        battle_3v3: this.txFromJSON<BattleResult>,
        get_weapon: this.txFromJSON<Weapon>,
        initialize: this.txFromJSON<null>,
        add_balance: this.txFromJSON<null>,
        burn_weapon: this.txFromJSON<null>,
        get_balance: this.txFromJSON<u32>,
        mint_weapon: this.txFromJSON<null>,
        get_champion: this.txFromJSON<Champion>,
        mint_champion: this.txFromJSON<null>,
        register_player: this.txFromJSON<null>,
        open_weapon_pack: this.txFromJSON<null>,
        admin_mint_weapon: this.txFromJSON<null>,
        get_player_weapons: this.txFromJSON<Array<u32>>,
        open_champion_pack: this.txFromJSON<null>,
        admin_mint_champion: this.txFromJSON<null>,
        get_player_username: this.txFromJSON<Option<string>>,
        get_player_champions: this.txFromJSON<Array<u32>>,
        is_player_registered: this.txFromJSON<boolean>,
        get_weapon_pack_price: this.txFromJSON<u32>,
        get_compatibility_bonus: this.txFromJSON<u32>,
        get_player_weapon_cards: this.txFromJSON<Array<Weapon>>,
        get_player_champion_cards: this.txFromJSON<Array<Champion>>
  }
}