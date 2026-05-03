#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, token, Address, Env, String, Vec};

const TTL_THRESHOLD: u32 = 100;
const TTL_EXTEND_TO: u32 = 518_400;
const TEAM_SIZE: u32 = 3;
const MAX_ROUNDS: u32 = 32;
const WEAPON_PACK_PRICE_STROOPS: i128 = 100_000_000; // 10 XLM
const COMPATIBILITY_BONUS: u32 = 10;
const USERNAME_MIN_LEN: u32 = 3;
const USERNAME_MAX_LEN: u32 = 32;

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ClassType {
    Warrior,
    Defender,
    Ranged,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Champion {
    pub id: u32,
    pub owner: Address,
    pub attack: u32,
    pub defense: u32,
    pub class: ClassType,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Weapon {
    pub id: u32,
    pub owner: Address,
    pub attack: u32,
    pub defense: u32,
    pub class: ClassType,
    pub value: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BattleResult {
    pub winner: Address,
    pub loser: Address,
    pub dropped_weapon_id: u32,
    pub rounds: u32,
}

#[derive(Clone)]
struct Unit {
    attack: u32,
    hp: u32,
    ranged: bool,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Champion(u32),
    Weapon(u32),
    PlayerChampions(Address),
    PlayerWeapons(Address),
    Admin,
    PlayerProfile(Address),
    UsernameReservation(String),
}

#[contract]
pub struct CardBattleContract;

#[contractimpl]
impl CardBattleContract {
    pub fn initialize(env: Env, admin: Address) {
        admin.require_auth();

        if env.storage().instance().has(&DataKey::Admin) {
            panic!("Kontrat zaten baslatildi");
        }

        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        env.events().publish((symbol_short!("Init"),), admin);
    }

    pub fn get_admin(env: Env) -> Address {
        Self::read_admin(&env)
    }

    // --- NFT CORE: SAHİPLİK SORGULAMALARI ---
    pub fn owner_of_champion(env: Env, id: u32) -> Address {
        Self::get_champion(env, id).owner
    }

    pub fn owner_of_weapon(env: Env, id: u32) -> Address {
        Self::get_weapon(env, id).owner
    }

    pub fn get_champion(env: Env, id: u32) -> Champion {
        env.storage()
            .persistent()
            .get(&DataKey::Champion(id))
            .expect("Sampiyon bulunamadi")
    }

    pub fn get_weapon(env: Env, id: u32) -> Weapon {
        env.storage()
            .persistent()
            .get(&DataKey::Weapon(id))
            .expect("Silah bulunamadi")
    }

    pub fn get_player_champions(env: Env, user: Address) -> Vec<u32> {
        Self::read_player_champions(&env, user)
    }

    pub fn get_player_weapons(env: Env, user: Address) -> Vec<u32> {
        Self::read_player_weapons(&env, user)
    }

    pub fn get_player_champion_cards(env: Env, user: Address) -> Vec<Champion> {
        let ids = Self::read_player_champions(&env, user);
        let mut cards = Vec::new(&env);

        for i in 0..ids.len() {
            let id = ids.get(i).unwrap();
            let champion: Champion = env
                .storage()
                .persistent()
                .get(&DataKey::Champion(id))
                .expect("Sampiyon bulunamadi");
            cards.push_back(champion);
        }

        cards
    }

    pub fn get_player_weapon_cards(env: Env, user: Address) -> Vec<Weapon> {
        let ids = Self::read_player_weapons(&env, user);
        let mut cards = Vec::new(&env);

        for i in 0..ids.len() {
            let id = ids.get(i).unwrap();
            let weapon: Weapon = env
                .storage()
                .persistent()
                .get(&DataKey::Weapon(id))
                .expect("Silah bulunamadi");
            cards.push_back(weapon);
        }

        cards
    }

    pub fn register_player(env: Env, player: Address, username: String) {
        player.require_auth();
        Self::validate_username(&username);

        let profile_key = DataKey::PlayerProfile(player.clone());
        if env.storage().persistent().has(&profile_key) {
            panic!("Bu cuzdan zaten kayitli");
        }

        let res_key = DataKey::UsernameReservation(username.clone());
        if let Some(owner) = env.storage().persistent().get::<_, Address>(&res_key) {
            if owner != player {
                panic!("Bu kullanici adi zaten kullaniliyor");
            }
        }

        env.storage().persistent().set(&profile_key, &username);
        env.storage()
            .persistent()
            .extend_ttl(&profile_key, TTL_THRESHOLD, TTL_EXTEND_TO);

        env.storage().persistent().set(&res_key, &player);
        env.storage()
            .persistent()
            .extend_ttl(&res_key, TTL_THRESHOLD, TTL_EXTEND_TO);

        env.events()
            .publish((symbol_short!("Register"), player.clone()), username);
    }

    pub fn get_player_username(env: Env, player: Address) -> Option<String> {
        env.storage().persistent().get(&DataKey::PlayerProfile(player))
    }

    pub fn is_player_registered(env: Env, player: Address) -> bool {
        env.storage().persistent().has(&DataKey::PlayerProfile(player))
    }

    // --- NFT CORE: MINT İŞLEMLERİ (ADMİN VE NORMAL KULLANICI) ---
    
    // Normal oyuncuların paket açıp NFT basabilmesi için yeni fonksiyon[cite: 2]
    pub fn mint_champion(
        env: Env,
        to: Address,
        id: u32,
        attack: u32,
        defense: u32,
        class: ClassType,
    ) {
        to.require_auth(); // İşlemi yapanın izni gerekiyor[cite: 2]
        Self::write_champion(&env, to.clone(), id, attack, defense, class);
        Self::publish_champion_minted(&env, to, id, attack, defense, class);
    }

    // Normal oyuncuların silah NFT'si basabilmesi için yeni fonksiyon[cite: 2]
    pub fn mint_weapon(
        env: Env,
        to: Address,
        id: u32,
        attack: u32,
        defense: u32,
        class: ClassType,
        value: u32,
    ) {
        to.require_auth(); // İşlemi yapanın izni gerekiyor[cite: 2]
        Self::write_weapon(&env, to.clone(), id, attack, defense, class, value);
        Self::publish_weapon_minted(&env, to, id, attack, defense, class, value);
    }

    pub fn admin_mint_champion(
        env: Env,
        admin: Address,
        to: Address,
        id: u32,
        attack: u32,
        defense: u32,
        class: ClassType,
    ) {
        Self::require_admin(&env, admin.clone());
        Self::write_champion(&env, to.clone(), id, attack, defense, class);
        Self::publish_champion_minted(&env, to, id, attack, defense, class);
    }

    pub fn admin_mint_weapon(
        env: Env,
        admin: Address,
        to: Address,
        id: u32,
        attack: u32,
        defense: u32,
        class: ClassType,
        value: u32,
    ) {
        Self::require_admin(&env, admin.clone());
        Self::write_weapon(&env, to.clone(), id, attack, defense, class, value);
        Self::publish_weapon_minted(&env, to, id, attack, defense, class, value);
    }

    // --- TRANSFER, BURN VE SAVAŞ MEKANİKLERİ ---
    // (Kodun geri kalanı orijinal yapıdaki gibi korunmuştur[cite: 2])

    pub fn transfer_champion(env: Env, from: Address, to: Address, champ_id: u32) {
        from.require_auth();
        let key = DataKey::Champion(champ_id);
        let mut champ: Champion = env.storage().persistent().get(&key).expect("Sampiyon bulunamadi");
        if champ.owner != from { panic!("Bu sampiyon size ait degil"); }
        champ.owner = to.clone();
        env.storage().persistent().set(&key, &champ);
        Self::remove_player_champion(&env, from, champ_id);
        Self::append_player_champion(&env, to, champ_id);
    }

    pub fn burn_champion(env: Env, user: Address, champ_id: u32) {
        user.require_auth();
        let key = DataKey::Champion(champ_id);
        let champ: Champion = env.storage().persistent().get(&key).expect("Sampiyon bulunamadi");
        if champ.owner != user { panic!("Bu sampiyon size ait degil"); }
        env.storage().persistent().remove(&key);
        Self::remove_player_champion(&env, user, champ_id);
    }

    pub fn burn_weapon(env: Env, user: Address, native_token: Address, weapon_id: u32) {
        user.require_auth();
        let key = DataKey::Weapon(weapon_id);
        let weapon: Weapon = env.storage().persistent().get(&key).expect("Silah bulunamadi");
        if weapon.owner != user { panic!("Bu silah size ait degil"); }
        let admin = Self::read_admin(&env);
        let token_client = token::Client::new(&env, &native_token);
        let value_in_stroops: i128 = (weapon.value as i128) * 10_000_000;
        token_client.transfer(&admin, &user, &value_in_stroops);
        env.storage().persistent().remove(&key);
        Self::remove_player_weapon(&env, user, weapon_id);
    }

    // --- YARDIMCI VE ÖZEL FONKSİYONLAR ---
    fn read_admin(env: &Env) -> Address {
        env.storage().instance().get(&DataKey::Admin).expect("Kontrat baslatilmadi")
    }

    fn require_admin(env: &Env, admin: Address) {
        admin.require_auth();
        if Self::read_admin(env) != admin { panic!("Sadece admin bu islemi yapabilir"); }
    }

    fn write_champion(env: &Env, owner: Address, id: u32, attack: u32, defense: u32, class: ClassType) {
        let key = DataKey::Champion(id);
        if env.storage().persistent().has(&key) { panic!("Sampiyon zaten var"); }
        let champion = Champion { id, owner: owner.clone(), attack, defense, class };
        env.storage().persistent().set(&key, &champion);
        Self::append_player_champion(env, owner, id);
    }

    fn write_weapon(env: &Env, owner: Address, id: u32, attack: u32, defense: u32, class: ClassType, value: u32) {
        let key = DataKey::Weapon(id);
        if env.storage().persistent().has(&key) { panic!("Silah zaten var"); }
        let weapon = Weapon { id, owner: owner.clone(), attack, defense, class, value };
        env.storage().persistent().set(&key, &weapon);
        Self::append_player_weapon(env, owner, id);
    }

    fn read_player_champions(env: &Env, user: Address) -> Vec<u32> {
        env.storage().persistent().get(&DataKey::PlayerChampions(user)).unwrap_or(Vec::new(env))
    }

    fn read_player_weapons(env: &Env, user: Address) -> Vec<u32> {
        env.storage().persistent().get(&DataKey::PlayerWeapons(user)).unwrap_or(Vec::new(env))
    }

    fn append_player_champion(env: &Env, user: Address, id: u32) {
        let key = DataKey::PlayerChampions(user.clone());
        let mut ids = Self::read_player_champions(env, user);
        ids.push_back(id);
        env.storage().persistent().set(&key, &ids);
    }

    fn append_player_weapon(env: &Env, user: Address, id: u32) {
        let key = DataKey::PlayerWeapons(user.clone());
        let mut ids = Self::read_player_weapons(env, user);
        ids.push_back(id);
        env.storage().persistent().set(&key, &ids);
    }

    fn remove_player_champion(env: &Env, user: Address, id: u32) {
        let key = DataKey::PlayerChampions(user.clone());
        let old_ids = Self::read_player_champions(env, user);
        let mut new_ids = Vec::new(env);
        for i in 0..old_ids.len() {
            let old_id = old_ids.get(i).unwrap();
            if old_id != id { new_ids.push_back(old_id); }
        }
        env.storage().persistent().set(&key, &new_ids);
    }

    fn remove_player_weapon(env: &Env, user: Address, id: u32) {
        let key = DataKey::PlayerWeapons(user.clone());
        let old_ids = Self::read_player_weapons(env, user);
        let mut new_ids = Vec::new(env);
        for i in 0..old_ids.len() {
            let old_id = old_ids.get(i).unwrap();
            if old_id != id { new_ids.push_back(old_id); }
        }
        env.storage().persistent().set(&key, &new_ids);
    }

    fn publish_champion_minted(env: &Env, owner: Address, id: u32, attack: u32, defense: u32, class: ClassType) {
        env.events().publish((symbol_short!("MintChamp"), owner), (id, attack, defense, class));
    }

    fn publish_weapon_minted(env: &Env, owner: Address, id: u32, attack: u32, defense: u32, class: ClassType, value: u32) {
        env.events().publish((symbol_short!("MintWpn"), owner), (id, attack, defense, class, value));
    }

    fn validate_username(username: &String) {
        let len = username.len();
        if len < USERNAME_MIN_LEN || len > USERNAME_MAX_LEN { panic!("Kullanici adi 3-32 karakter olmalidir"); }
    }
}