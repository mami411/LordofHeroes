import { Swords, Flame, XCircle, ShoppingBag, ScrollText, Coins, Home, UserCircle, ShieldAlert, Sparkles, LogOut, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { isConnected, requestAccess } from '@stellar/freighter-api';
import { signTransactionWithFreighter } from './lib/freighter';
import * as TavernaContract from './lib/taverna_contract/dist/index.js';
import { LoginPage } from "./pages/LoginPage";
import { TESTNET } from './lib/config';
import { io } from "socket.io-client";

// --- SOCKET BAĞLANTISI ---
const socket = io("http://localhost:3001");

const STORAGE_AUTH_KEY = "taverna_auth";
const STORAGE_USERNAME_KEY = "taverna_username";
const STORAGE_WALLET_KEY = "taverna_wallet";
const STORAGE_CHAMPIONS_KEY = "taverna_inventory_champs";
const STORAGE_WEAPONS_KEY = "taverna_inventory_weapons";

function readSessionFromStorage(): { authenticated: boolean; username: string; wallet: string } {
  try {
    const name = localStorage.getItem(STORAGE_USERNAME_KEY)?.trim() ?? "";
    const wallet = localStorage.getItem(STORAGE_WALLET_KEY)?.trim() ?? "";
    const ok = localStorage.getItem(STORAGE_AUTH_KEY) === "1" && name.length >= 2 && wallet.length > 0;
    return { authenticated: ok, username: ok ? name : "", wallet: ok ? wallet : wallet };
  } catch {
    return { authenticated: false, username: "", wallet: "" };
  }
}

function inventoryStorageKey(baseKey: string, wallet: string): string {
  return `${baseKey}:${wallet.trim().toUpperCase()}`;
}

function readInventoryFromStorage<T>(baseKey: string, wallet: string): T[] {
  if (!wallet) return [];

  try {
    const raw = localStorage.getItem(inventoryStorageKey(baseKey, wallet));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [];
  }
}

function writeInventoryToStorage<T>(baseKey: string, wallet: string, items: T[]) {
  if (!wallet) return;

  try {
    localStorage.setItem(inventoryStorageKey(baseKey, wallet), JSON.stringify(items));
  } catch {
    // Ignore quota / serialization errors and keep app usable.
  }
}

const contractRpcUrl = import.meta.env.VITE_RPC_URL ?? "https://soroban-testnet.stellar.org";
const contractClient = new TavernaContract.Client({
  rpcUrl: contractRpcUrl,
  networkPassphrase: import.meta.env.VITE_NETWORK_PASSPHRASE ?? TavernaContract.networks.testnet.networkPassphrase,
  contractId: import.meta.env.VITE_CONTRACT_ID ?? TavernaContract.networks.testnet.contractId,
  signTransaction: signTransactionWithFreighter,
});

function invokerOptions(address: string) {
  return { publicKey: address, address, restore: true };
}

type ClassType = "Savaşçı" | "Savunmacı" | "Uzak Mesafe";
type MockChampion = { id: number; name: string; attack: number; defense: number; type: ClassType; count: number; image: string; };
type MockWeapon = { id: number; name: string; attack: number; defense: number; value: number; type: ClassType; count: number; image: string; };
type InventoryWeapon = { instanceId: string; tokenId: number; baseId: number; name: string; attack: number; defense: number; value: number; type: ClassType; image: string; };
type InventoryChampion = { instanceId: string; tokenId: number; baseId: number; name: string; attack: number; defense: number; type: ClassType; image: string; };
type SlotData = { id: number; champion: InventoryChampion | null; weapon: InventoryWeapon | null; };
type OpeningPackState = { type: "champion" | "weapon"; card: MockChampion | MockWeapon; step: "opening" | "revealing" | "done" };
type Page = "Ana Sayfa" | "Savaş" | "Mağaza" | "Envanter" | "Profil" | "Admin";

const ALL_CHAMPS: MockChampion[] = [
  { id: 1, name: "Gölge Avcı Jinwoo", attack: 45, defense: 15, type: "Uzak Mesafe", count: 1, image: "/images/sampion/Jinwoo.png" },
  { id: 2, name: "Okçu Elf Legolas", attack: 35, defense: 15, type: "Uzak Mesafe", count: 1, image: "/images/sampion/Legolas.png" },
  { id: 3, name: "Cüce Gimli", attack: 15, defense: 55, type: "Savunmacı", count: 1, image: "/images/sampion/Gimli.png" },
  { id: 4, name: "Kızıl Balta Garm", attack: 38, defense: 28, type: "Savaşçı", count: 0, image: "/images/sampion/Garm.png" },
  { id: 5, name: "Çelik Duvar Aegis", attack: 15, defense: 50, type: "Savunmacı", count: 0, image: "/images/sampion/Aegis.png" },
  { id: 6, name: "Rüzgarın Kızı Lyra", attack: 40, defense: 18, type: "Uzak Mesafe", count: 0, image: "/images/sampion/Lyra.png" },
  { id: 7, name: "Alevyumruklu Thorne", attack: 42, defense: 22, type: "Savaşçı", count: 0, image: "/images/sampion/Thorne.png" },
  { id: 8, name: "Taşyürek Grom", attack: 20, defense: 45, type: "Savunmacı", count: 0, image: "/images/sampion/Grom.png" },
  { id: 9, name: "Zehirli Ok Elara", attack: 35, defense: 20, type: "Uzak Mesafe", count: 0, image: "/images/sampion/Elara.png" },
  { id: 10, name: "Çift Kılıçlı Kael", attack: 35, defense: 30, type: "Savaşçı", count: 0, image: "/images/sampion/Kael.png" },
  { id: 11, name: "Buzul Kalkanı Freya", attack: 18, defense: 48, type: "Savunmacı", count: 0, image: "/images/sampion/Freya.png" },
  { id: 12, name: "Gece Yarısı Suikastçısı", attack: 50, defense: 10, type: "Uzak Mesafe", count: 0, image: "/images/sampion/GeceYarısıSuikastçısı.png" },
];

const ALL_WEAPONS: MockWeapon[] = [
  { id: 101, name: "Ejderha Katili", attack: 25, defense: 0, value: 5, type: "Savaşçı", count: 1, image: "/images/silah/EjderhaKatili.png" },
  { id: 102, name: "Buzdan Kalkan", attack: 0, defense: 40, value: 6, type: "Savunmacı", count: 1, image: "/images/silah/BuzdanKalkan.png" },
  { id: 103, name: "Zehirli Hançer", attack: 20, defense: 5, value: 4, type: "Savaşçı", count: 1, image: "/images/silah/ZehirliHançer.png" },
  { id: 104, name: "Yıldırım Asası", attack: 30, defense: 5, value: 8, type: "Uzak Mesafe", count: 1, image: "/images/silah/YıldırımAsası.png" },
  { id: 105, name: "Ejderha Dişi Hançeri", attack: 25, defense: 5, value: 9, type: "Uzak Mesafe", count: 0, image: "/images/silah/EjderhaDisiHançeri.png" },
  { id: 106, name: "Titan Kırıcı Balyoz", attack: 30, defense: 0, value: 10, type: "Savaşçı", count: 0, image: "/images/silah/TitanKırıcıBalyoz.png" },
  { id: 107, name: "Kutsanmış Şövalye Kalkanı", attack: 5, defense: 35, value: 12, type: "Savunmacı", count: 0, image: "/images/silah/KutsanmısSovalyeKalkanı.png" },
  { id: 108, name: "Fırtına Yayı", attack: 20, defense: 10, value: 8, type: "Uzak Mesafe", count: 0, image: "/images/silah/FırtınaYayı.png" },
  { id: 109, name: "Kan İçen Kılıç", attack: 22, defense: 12, value: 11, type: "Savaşçı", count: 0, image: "/images/silah/KanIcenKılıc.png" },
  { id: 110, name: "Meteor Taşı Zırhı", attack: 0, defense: 40, value: 15, type: "Savunmacı", count: 0, image: "/images/silah/MeteorTasıZırhı.png" },
  { id: 111, name: "Zehirli Fırlatma Bıçakları", attack: 15, defense: 15, value: 7, type: "Uzak Mesafe", count: 0, image: "/images/silah/ZehirliFırlatmaBıcakları.png" },
  { id: 112, name: "Kemik Kırıcı Topuz", attack: 28, defense: 5, value: 9, type: "Savaşçı", count: 0, image: "/images/silah/KemikKırıcıTopuz.png" },
  { id: 113, name: "Ayna Kalkan", attack: 10, defense: 25, value: 10, type: "Savunmacı", count: 0, image: "/images/silah/AynaKalkan.png" },
  { id: 114, name: "Gölge Pelerini", attack: 10, defense: 20, value: 7, type: "Uzak Mesafe", count: 0, image: "/images/silah/GölgePelerini.png" },
];

function mapContractClassToUi(value: any): ClassType {
  const tag = value?.charClass?.tag ?? value?.class?.tag;
  if (tag === "Warrior") return ALL_CHAMPS[3].type;
  if (tag === "Defender") return ALL_CHAMPS[2].type;
  return "Uzak Mesafe";
}

function resolveChampionTemplate(champ: any): MockChampion {
  return ALL_CHAMPS.find((c) =>
    c.attack === champ.attack &&
    c.defense === champ.defense
  ) ?? ALL_CHAMPS[0];
}

function resolveWeaponTemplate(weapon: any): MockWeapon {
  return ALL_WEAPONS.find((w) =>
    w.attack === weapon.attack &&
    w.defense === weapon.defense &&
    w.value === weapon.value
  ) ?? ALL_WEAPONS[0];
}

function toInventoryChampion(card: MockChampion, tokenId: number): InventoryChampion {
  return {
    instanceId: `local-champ-${tokenId}-${Date.now()}`,
    tokenId,
    baseId: card.id,
    name: card.name,
    attack: card.attack,
    defense: card.defense,
    type: card.type,
    image: card.image,
  };
}

function toInventoryWeapon(card: MockWeapon, tokenId: number): InventoryWeapon {
  return {
    instanceId: `local-weapon-${tokenId}-${Date.now()}`,
    tokenId,
    baseId: card.id,
    name: card.name,
    attack: card.attack,
    defense: card.defense,
    value: card.value,
    type: card.type,
    image: card.image,
  };
}

function mergeInventoryByTokenId<T extends { tokenId: number }>(preferred: T[], fallback: T[]): T[] {
  const byTokenId = new Map<number, T>();

  for (const item of fallback) {
    byTokenId.set(item.tokenId, item);
  }

  for (const item of preferred) {
    byTokenId.set(item.tokenId, item);
  }

  return Array.from(byTokenId.values());
}

const mainContainerStyle: React.CSSProperties = { height: "100vh", width: "100vw", boxSizing: "border-box", padding: "1rem", fontFamily: "'Georgia', serif", backgroundImage: `linear-gradient(rgba(10, 15, 25, 0.2), rgba(10, 15, 25, 0.5)), url('/images/menu/menuback.png')`, backgroundSize: "cover", backgroundPosition: "center", display: "flex", flexDirection: "column", overflow: "hidden" };
const navStyle: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(10, 15, 25, 0.95)", padding: "0.6rem 1.5rem", borderRadius: "8px", border: "1px solid #bda085", marginBottom: "1rem", boxShadow: "0 5px 15px #000", zIndex: 10 };
const heroBtnStyle: React.CSSProperties = { padding: "1rem 2rem", fontSize: "1.2rem", color: "#fff", border: "2px solid #bda085", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", textTransform: "uppercase", boxShadow: "0 4px 10px rgba(0,0,0,0.5)", transition: "transform 0.2s, filter 0.2s", width: "100%" };
const shopPackStyle: React.CSSProperties = { cursor: "pointer", textAlign: "center", padding: "2.5rem", background: "rgba(15, 20, 35, 0.9)", border: "3px solid #bda085", borderRadius: "12px", transition: "all 0.3s", color: "#bda085", width: "220px", boxShadow: "0 10px 20px #000" };
const profileRowStyle: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.5rem 0", borderBottom: "1px solid rgba(189,160,133,0.2)" };
const profileLabelStyle: React.CSSProperties = { color: "#bda085", fontWeight: "bold" };
const statBoxStyle: React.CSSProperties = { background: "rgba(0,0,0,0.6)", padding: "1rem 2rem", borderRadius: "8px", border: "1px solid #bda085", textAlign: "center", minWidth: "100px" };
const emptyDropZoneStyle: React.CSSProperties = { border: "1px dashed rgba(189, 160, 133, 0.3)", borderRadius: "6px", padding: "1rem", margin: "0.4rem 0", color: "rgba(189, 160, 133, 0.6)", fontSize: "0.8rem", fontStyle: "italic", display: "flex", justifyContent: "center", alignItems: "center", minHeight: "55px", background: "rgba(0,0,0,0.3)" };

const animationsCSS = `
  @keyframes zoomIn { 0% { transform: perspective(1000px) rotateX(12deg) scale(1); filter: brightness(1); } 100% { transform: perspective(1000px) rotateX(0deg) scale(1.6) translateY(100px); filter: brightness(0.2); } }
  .zooming-table { animation: zoomIn 1.5s cubic-bezier(0.25, 1, 0.5, 1) forwards; z-index: 50; position: relative; }
  @keyframes liftUp { 0% { transform: translateY(0) scale(1); opacity: 1; } 20% { transform: translateY(-30px) scale(1.05); opacity: 1; } 100% { transform: translateY(-500px) scale(1.8); opacity: 0; } }
  .flying-card { animation: liftUp 0.8s cubic-bezier(0.55, 0.085, 0.68, 0.53) forwards; }
  @keyframes cardReveal { 0% { transform: scale(0) rotateY(180deg); opacity: 0; } 50% { transform: scale(1.2) rotateY(90deg); opacity: 0.5; } 100% { transform: scale(1) rotateY(0deg); opacity: 1; } }
  .card-reveal { animation: cardReveal 1s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }
  @keyframes packOpen { 0% { transform: scale(1) rotateY(0deg); opacity: 1; } 25% { transform: scale(1.1) rotateY(5deg); opacity: 1; } 50% { transform: scale(0.9) rotateY(-5deg); opacity: 0.8; } 75% { transform: scale(1.05) rotateY(2deg); opacity: 0.9; } 100% { transform: scale(0) rotateY(0deg); opacity: 0; } }
  .pack-open { animation: packOpen 2s cubic-bezier(0.68, -0.55, 0.265, 1.55) forwards; }
  @keyframes cardEpicReveal { 0% { transform: scale(0) rotateY(180deg) translateY(50px); opacity: 0; filter: blur(10px); } 30% { transform: scale(1.3) rotateY(90deg) translateY(-20px); opacity: 0.7; filter: blur(5px); } 60% { transform: scale(0.9) rotateY(45deg) translateY(10px); opacity: 0.9; filter: blur(2px); } 100% { transform: scale(1) rotateY(0deg) translateY(0px); opacity: 1; filter: blur(0px); } }
  .card-epic-reveal { animation: cardEpicReveal 3s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards; }
  @keyframes sparkle { 0%, 100% { transform: scale(0) rotate(0deg); opacity: 0; } 50% { transform: scale(1) rotate(180deg); opacity: 1; } }
  .sparkle { animation: sparkle 2s ease-in-out infinite; }
  @keyframes confetti { 0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; } 100% { transform: translateY(100vh) rotate(720deg); opacity: 0; } }
  .confetti { animation: confetti 3s linear forwards; }
  @keyframes fadeInOverlay { 0% { opacity: 0; backdrop-filter: blur(0px); } 100% { opacity: 1; backdrop-filter: blur(10px); } }
  .battle-full-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(10, 15, 25, 0.95); z-index: 1000; display: flex; align-items: center; justify-content: center; opacity: 0; animation: fadeInOverlay 0.8s ease-in forwards; animation-delay: 1.2s; pointer-events: all; }
  @keyframes spin { 100% { transform: rotate(360deg); } }
  .spin-icon { animation: spin 1.5s linear infinite; }
  .result-popup { text-align: center; background: rgba(15,20,35,0.95); padding: 3rem 4rem; border: 4px solid #bda085; border-radius: 15px; box-shadow: 0 0 50px rgba(189,160,133,0.3); }
  .pack-stage-title { color: #fdf5e6; text-shadow: 0 0 18px rgba(189,160,133,0.55); margin-bottom: 1.25rem; }
  .pack-opening-shell { width: 260px; height: 360px; border-radius: 18px; border: 3px solid #bda085; background: radial-gradient(circle at top, rgba(189,160,133,0.35), rgba(26,15,8,0.96) 55%), linear-gradient(180deg, rgba(52,73,94,0.95), rgba(15,20,35,0.98)); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 1rem; box-shadow: 0 20px 60px rgba(0,0,0,0.55), inset 0 0 30px rgba(189,160,133,0.16); position: relative; overflow: hidden; }
  .pack-opening-shell::before { content: ""; position: absolute; inset: 14px; border: 1px solid rgba(189,160,133,0.4); border-radius: 12px; }
  .pack-opening-shell::after { content: ""; position: absolute; width: 180px; height: 180px; border-radius: 50%; background: radial-gradient(circle, rgba(241,196,15,0.35), transparent 70%); filter: blur(8px); }
  .pack-burst { position: relative; width: 100%; min-height: 360px; display: flex; justify-content: center; align-items: center; }
  .pack-sparkle-field { position: absolute; inset: 0; pointer-events: none; }
  .pack-glow { position: absolute; width: 360px; height: 360px; border-radius: 50%; background: radial-gradient(circle, rgba(241,196,15,0.28), rgba(52,152,219,0.12), transparent 72%); filter: blur(16px); }
  .pack-card-shell { position: relative; z-index: 2; }
  .battle-result-shell { position: relative; width: min(92vw, 1100px); height: min(78vh, 680px); border-radius: 18px; overflow: hidden; border: 3px solid rgba(189,160,133,0.75); box-shadow: 0 25px 80px rgba(0,0,0,0.65); background: #0a0f19; }
  .battle-result-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .battle-result-overlay { position: absolute; inset: 0; background: linear-gradient(rgba(5,8,14,0.12), rgba(5,8,14,0.38)); display: flex; align-items: center; justify-content: center; padding: 2rem; }
  .battle-result-panel { position: relative; z-index: 2; width: min(92%, 720px); text-align: center; background: rgba(10,15,25,0.24); backdrop-filter: blur(2px); border: 2px solid rgba(189,160,133,0.62); border-radius: 18px; padding: 2.25rem 2rem; box-shadow: 0 0 28px rgba(0,0,0,0.22); }
  .battle-result-title { margin: 0 0 1rem; font-size: clamp(2.8rem, 7vw, 5.6rem); letter-spacing: 0.18em; text-transform: uppercase; color: #fdf5e6; text-shadow: 0 0 18px rgba(255,255,255,0.32), 0 0 36px rgba(189,160,133,0.45); }
  .battle-result-title.win { color: #f7d774; }
  .battle-result-title.lose { color: #ff8d7a; }
  .battle-result-title.draw { color: #d7dde5; }
  .battle-result-message { color: #f3ead7; font-size: 1.05rem; line-height: 1.7; max-width: 52ch; margin: 0 auto 1.75rem; text-shadow: 0 1px 2px rgba(0,0,0,0.45); }
  .arena-3d-board { transform: perspective(1000px) rotateX(12deg); border-radius: 12px; border: 3px solid #1a0f08; border-bottom: 15px solid #1a0f08; background-color: #2c3e50; background-image: repeating-linear-gradient(to right, rgba(0,0,0,0.2) 0px, rgba(0,0,0,0.2) 2px, transparent 2px, transparent 100px), url('https://www.transparenttextures.com/patterns/stardust.png'); box-shadow: 0 20px 50px #000; }
  .shop-pack:hover { transform: scale(1.05) translateY(-10px); box-shadow: 0 15px 30px rgba(189,160,133,0.2) !important; }
  button:hover { filter: brightness(1.2); }
`;

const NavItem = ({ icon, label, active, onClick }: any) => (
  <div onClick={onClick} style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", color: active ? "#bda085" : "#7f8c8d", borderBottom: active ? "3px solid #bda085" : "3px solid transparent", padding: "0.4rem 0", transition: "all 0.3s", fontWeight: "bold", textShadow: active ? "0 0 10px rgba(189,160,133,0.5)" : "none" }}>{icon} {label}</div>
);

export default function App() {
  // --- STATE'LERİN TAMAMI EN ÜSTTE ---
  const initialSession = readSessionFromStorage();
  const [authenticated, setAuthenticated] = useState(initialSession.authenticated);
  const [sessionUsername, setSessionUsername] = useState(initialSession.username);
  const [walletAddress, setWalletAddress] = useState<string>(initialSession.wallet || "Cüzdan Bağlı Değil");

  const [activePage, setActivePage] = useState<Page>("Ana Sayfa");
  const [balance, setBalance] = useState<number>(0);
  const [inventoryChamps, setInventoryChamps] = useState<InventoryChampion[]>(() => readInventoryFromStorage<InventoryChampion>(STORAGE_CHAMPIONS_KEY, initialSession.wallet));
  const [inventoryWeapons, setInventoryWeapons] = useState<InventoryWeapon[]>(() => readInventoryFromStorage<InventoryWeapon>(STORAGE_WEAPONS_KEY, initialSession.wallet));
  const [slots, setSlots] = useState<SlotData[]>([{ id: 0, champion: null, weapon: null }, { id: 1, champion: null, weapon: null }, { id: 2, champion: null, weapon: null }]);
  
  const [isWaitingForMatch, setIsWaitingForMatch] = useState(false);
  const [isBattling, setIsBattling] = useState(false);
  const [battleResult, setBattleResult] = useState<{status: string, msg: string} | null>(null);
  const [enemySlots, setEnemySlots] = useState<SlotData[]>([{ id: 0, champion: null, weapon: null }, { id: 1, champion: null, weapon: null }, { id: 2, champion: null, weapon: null }]);
  
  const [playerRankStats] = useState({ wins: 14, losses: 3, rank: "Gümüş Şövalye" });
  const [lastChampionPackTime, setLastChampionPackTime] = useState<number>(parseInt(localStorage.getItem('lastChampionPackTime') || '0'));
  const [openingPack, setOpeningPack] = useState<OpeningPackState | null>(null);

  const [isLoadingNFTs, setIsLoadingNFTs] = useState(false);

  const ADMIN_WALLET = import.meta.env.VITE_ADMIN_WALLET || "SENIN_ADMIN_CUZDAN_ADRESIN"; 

  const [targetWallet, setTargetWallet] = useState("");
  const [assetType, setAssetType] = useState<"champion" | "weapon">("champion");
  const [stats, setStats] = useState({ attack: 10, defense: 10, value: 5 });
  const [selectedClass, setSelectedClass] = useState<ClassType>("Savaşçı");
  const [assetId, setAssetId] = useState(Math.floor(Math.random() * 10000));
  
  const [searchWallet, setSearchWallet] = useState("");
  const [searchedChamps, setSearchedChamps] = useState<InventoryChampion[] | null>(null);
  const [searchedWeapons, setSearchedWeapons] = useState<InventoryWeapon[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // --- EFFECT VE FONKSİYONLAR ---
  useEffect(() => {
    socket.on('match_found', (data) => {
      setIsWaitingForMatch(false);
      const isPlayer1 = data.player1.wallet === walletAddress;
      setEnemySlots(isPlayer1 ? data.player2.slots : data.player1.slots);
      setIsBattling(true); 
    });

    socket.on('battle_finished', (result) => {
      const amIWinner = result.winnerWallet === walletAddress;
      const amILoser = result.loserWallet === walletAddress;
      if (result.isDraw) {
        setBattleResult({ status: "draw", msg: `Berabere! Hiçbir şey kazanılmadı/kaybedilmedi. (${result.p1Power} vs ${result.p2Power})` });
      } else if (amIWinner) {
        if (result.stolenWeapon) {
          setInventoryWeapons(prev => [...prev, { ...result.stolenWeapon, tokenId: result.stolenWeapon.tokenId ?? result.stolenWeapon.baseId, instanceId: `stolen-${result.stolenWeapon.baseId}-${Date.now()}` }]);
          setBattleResult({ status: "win", msg: `Zafer! Rakibinden ${result.stolenWeapon.name} silahını ganimet olarak aldın.` });
        } else setBattleResult({ status: "win", msg: `Zafer! Düşman silahsızdı.` });
      } else if (amILoser) {
        if (result.stolenWeapon) {
          setInventoryWeapons(prev => prev.filter(w => w.instanceId !== result.stolenWeapon.instanceId));
          setBattleResult({ status: "lose", msg: `Mağlubiyet! ${result.stolenWeapon.name} silahını savaş meydanında kaybettin.` });
        } else setBattleResult({ status: "lose", msg: `Mağlubiyet! Silahın yoktu ama yine de kaybettin.` });
      }
    });

    return () => { socket.off('match_found'); socket.off('battle_finished'); };
  }, [walletAddress]);

  const handleAuthenticated = (s: { displayName: string; walletAddress: string }, isNewAccount?: boolean) => {
    localStorage.setItem(STORAGE_AUTH_KEY, "1");
    localStorage.setItem(STORAGE_USERNAME_KEY, s.displayName.trim());
    localStorage.setItem(STORAGE_WALLET_KEY, s.walletAddress.trim());
    setSessionUsername(s.displayName.trim());
    setWalletAddress(s.walletAddress.trim());
    setAuthenticated(true);

    if (isNewAccount) {
      const defaultChamps = ALL_CHAMPS.slice(0, 3).map(champ => ({
          instanceId: `champ-${champ.id}-${Date.now()}-${Math.random()}`, tokenId: champ.id, baseId: champ.id, name: champ.name, attack: champ.attack, defense: champ.defense, type: champ.type, image: champ.image,
      }));
      setInventoryChamps(defaultChamps);
      setInventoryWeapons([]);
    } else {
      setInventoryChamps(readInventoryFromStorage<InventoryChampion>(STORAGE_CHAMPIONS_KEY, s.walletAddress));
      setInventoryWeapons(readInventoryFromStorage<InventoryWeapon>(STORAGE_WEAPONS_KEY, s.walletAddress));
    }
  };

  const fetchBalance = async (address: string) => {
    try {
      const response = await fetch(`${TESTNET.horizonUrl}/accounts/${address}`);
      const data = await response.json();
      const COIN = (data.balances as Array<{ asset_type: string; balance: string }>)?.find(b => b.asset_type === 'native');
      if (COIN) setBalance(parseFloat(parseFloat(COIN.balance).toFixed(2)));
    } catch (error) { console.error("Bakiye çekme hatası:", error); }
  };

  const fetchMyNFTs = async (address: string) => {
    try {
      setIsLoadingNFTs(true);
      const champsTx = await contractClient.get_player_champion_cards({ user: address });
      const champsSim = await champsTx.simulate();
      const champsData = (champsSim.result as any[]) || [];
      
      const weaponsTx = await contractClient.get_player_weapon_cards({ user: address });
      const weaponsSim = await weaponsTx.simulate();
      const weaponsData = (weaponsSim.result as any[]) || [];

      const formattedChamps = champsData.map((champ: any) => {
        const baseChamp = resolveChampionTemplate(champ);
        return { instanceId: `chain-champ-${champ.id}-${Math.random()}`, tokenId: champ.id, baseId: baseChamp.id, name: baseChamp.name, attack: champ.attack, defense: champ.defense, type: baseChamp.type, image: baseChamp.image };
      });

      const formattedWeapons = weaponsData.map((weapon: any) => {
        const baseWeapon = resolveWeaponTemplate(weapon);
        return { instanceId: `chain-weapon-${weapon.id}-${Math.random()}`, tokenId: weapon.id, baseId: baseWeapon.id, name: baseWeapon.name, attack: weapon.attack, defense: weapon.defense, value: weapon.value, type: baseWeapon.type, image: baseWeapon.image };
      });

      setInventoryChamps(prev => mergeInventoryByTokenId(formattedChamps, prev));
      setInventoryWeapons(prev => mergeInventoryByTokenId(formattedWeapons, prev));
    } catch (error) {
      console.error("NFT'leri çekerken hata oluştu:", error);
    } finally {
      setIsLoadingNFTs(false);
    }
  };

  const refreshInventorySoon = (address: string, delayMs = 1800) => {
    window.setTimeout(() => {
      void fetchMyNFTs(address);
    }, delayMs);
  };

  useEffect(() => {
    if (!authenticated || !walletAddress || walletAddress === "Cüzdan Bağlı Değil") return;
    void fetchBalance(walletAddress);
    void fetchMyNFTs(walletAddress);
  }, [authenticated, walletAddress]);

  useEffect(() => {
    if (!walletAddress || walletAddress === "CÃ¼zdan BaÄŸlÄ± DeÄŸil") return;
    writeInventoryToStorage(STORAGE_CHAMPIONS_KEY, walletAddress, inventoryChamps);
  }, [walletAddress, inventoryChamps]);

  useEffect(() => {
    if (!walletAddress || walletAddress === "CÃ¼zdan BaÄŸlÄ± DeÄŸil") return;
    writeInventoryToStorage(STORAGE_WEAPONS_KEY, walletAddress, inventoryWeapons);
  }, [walletAddress, inventoryWeapons]);

  useEffect(() => {
    if (!openingPack || openingPack.step !== "opening") return;

    const revealTimer = window.setTimeout(() => {
      setOpeningPack(prev => prev && prev.step === "opening" ? { ...prev, step: "revealing" } : prev);
    }, 1800);

    return () => window.clearTimeout(revealTimer);
  }, [openingPack]);

  useEffect(() => {
    if (!openingPack || openingPack.step !== "revealing") return;

    const doneTimer = window.setTimeout(() => {
      setOpeningPack(prev => prev && prev.step === "revealing" ? { ...prev, step: "done" } : prev);
    }, 2200);

    return () => window.clearTimeout(doneTimer);
  }, [openingPack]);

  const connectWallet = async () => {
    if (await isConnected()) {
      try {
        const response = await requestAccess();
        if (response.address) { setWalletAddress(response.address); await fetchBalance(response.address); } 
        else if (response.error) alert("Bağlantı hatası: " + response.error);
      } catch (error) { alert("Bağlantı isteği reddedildi."); }
    } else alert("Freighter cüzdan eklentisini kurmalısın!");
  };

  const logout = () => {
    localStorage.clear(); setAuthenticated(false); setSessionUsername(""); setActivePage("Ana Sayfa"); setWalletAddress("Cüzdan Bağlı Değil");
  };

  const resetAllData = () => {
    if (confirm("UYARI: Tüm hesap verileri silinecek! Emin misiniz?")) {
      sessionStorage.clear(); localStorage.clear();
      window.location.reload();
    }
  };

  const addRandomChampions = () => {
    const availableChamps = ALL_CHAMPS.filter(champ => !inventoryChamps.some(inv => inv.baseId === champ.id));
    if (availableChamps.length === 0) return alert("Tüm kahramanlara zaten sahipsin!");
    const numToAdd = Math.min(5, availableChamps.length);
    const selectedChamps: InventoryChampion[] = [];
    const tempAvailable = [...availableChamps];
    for (let i = 0; i < numToAdd; i++) {
      const randomIndex = Math.floor(Math.random() * tempAvailable.length);
      const champ = tempAvailable.splice(randomIndex, 1)[0];
      selectedChamps.push({ instanceId: `champ-${champ.id}-${Date.now()}-${Math.random()}`, tokenId: champ.id, baseId: champ.id, name: champ.name, attack: champ.attack, defense: champ.defense, type: champ.type, image: champ.image });
    }
    setInventoryChamps(prev => [...prev, ...selectedChamps]);
    alert(`${numToAdd} rastgele kahraman eklendi!`);
  };

  const addRandomChampionsOnChain = async () => {
    if (walletAddress === "CÃ¼zdan BaÄŸlÄ± DeÄŸil") return alert("Ã–nce cÃ¼zdanÄ±nÄ± baÄŸla.");

    const availableChamps = ALL_CHAMPS.filter(champ => !inventoryChamps.some(inv => inv.baseId === champ.id));
    if (availableChamps.length === 0) return alert("TÃ¼m kahramanlara zaten sahipsin!");

    const numToAdd = Math.min(5, availableChamps.length);
    const tempAvailable = [...availableChamps];
    const selectedChamps: MockChampion[] = [];

    for (let i = 0; i < numToAdd; i++) {
      const randomIndex = Math.floor(Math.random() * tempAvailable.length);
      const champ = tempAvailable.splice(randomIndex, 1)[0];
      selectedChamps.push(champ);
    }

    alert(`${numToAdd} kahraman zincire yazÄ±lacak. Freighter her iÅŸlem iÃ§in onay isteyebilir.`);

    try {
      const mintedItems: InventoryChampion[] = [];

      for (const champ of selectedChamps) {
        const randomId = Math.floor(Math.random() * 100000);
        const contractClass: any = champ.type === ALL_CHAMPS[3].type ? { tag: "Warrior" } : champ.type === ALL_CHAMPS[2].type ? { tag: "Defender" } : { tag: "Ranged" };
        const tx = await (contractClient as any).mint_champion({
          to: walletAddress,
          id: randomId,
          attack: champ.attack,
          defense: champ.defense,
          charClass: contractClass
        }, invokerOptions(walletAddress));

        await tx.signAndSend();
        mintedItems.push(toInventoryChampion(champ, randomId));
      }

      setInventoryChamps(prev => [
        ...prev,
        ...mintedItems.filter(item => !prev.some(existing => existing.tokenId === item.tokenId)),
      ]);
      refreshInventorySoon(walletAddress, 2200);
      alert(`${mintedItems.length} rastgele kahraman blockchain'e yazÄ±ldÄ±!`);
    } catch (error) {
      console.error("Rastgele kahraman mint hatasÄ±:", error);
      alert("Kahramanlardan bazÄ±larÄ± eklenemedi. Freighter onayÄ± reddedilmiÅŸ veya iÅŸlem sÄ±rasÄ±nda hata oluÅŸmuÅŸ olabilir.");
      refreshInventorySoon(walletAddress, 2200);
    }
  };

  const startPackOpening = (type: "champion" | "weapon", card: MockChampion | MockWeapon) => {
    setOpeningPack({ type, card, step: "opening" });
  };

  const toPreviewCard = (card: MockChampion | MockWeapon): InventoryChampion | InventoryWeapon => ({
    instanceId: `preview-${card.id}`,
    tokenId: card.id,
    baseId: card.id,
    name: card.name,
    attack: card.attack,
    defense: card.defense,
    type: card.type,
    image: card.image,
    ...("value" in card ? { value: card.value } : {}),
  });

  const buyChampionPack = async () => {
    if (walletAddress === "Cüzdan Bağlı Değil") return alert("Önce cüzdanını bağla.");
    
    if (openingPack) return;
    const availableChamps = ALL_CHAMPS.filter(champ => !inventoryChamps.some(inv => inv.baseId === champ.id));
    if (availableChamps.length === 0) return alert("Tüm kahramanları keşfettin.");
    
    const randomChamp = availableChamps[Math.floor(Math.random() * availableChamps.length)];
    const randomId = Math.floor(Math.random() * 100000);
    let contractClass: any = randomChamp.type === "Savaşçı" ? { tag: "Warrior" } : randomChamp.type === "Savunmacı" ? { tag: "Defender" } : { tag: "Ranged" };
    
    try {
      // DİKKAT: Artık 'admin_mint_champion' değil, herkese açık 'mint_champion' çağırıyoruz
      const tx = await (contractClient as any).mint_champion({ 
        to: walletAddress, // 'admin' parametresini sildik, sadece 'to' kaldı
        id: randomId, 
        attack: randomChamp.attack, 
        defense: randomChamp.defense, 
        charClass: contractClass 
      }, invokerOptions(walletAddress));
      
      await tx.signAndSend();

      setInventoryChamps(prev => prev.some(item => item.tokenId === randomId) ? prev : [...prev, toInventoryChampion(randomChamp, randomId)]);
      startPackOpening("champion", randomChamp);
      refreshInventorySoon(walletAddress);
    } catch (error: any) {
      console.error("Paket Açma Hatası:", error);
      alert(`İşlem başarısız! Lütfen yeni kontrat ID'si ile 'bindings' yaptığınızdan emin olun.`);
    }
  };

  const buyWeaponPack = async () => {
    if (walletAddress === "Cüzdan Bağlı Değil") return alert("Önce cüzdanını bağla!");
    if (balance < 10) return alert("Yeterli COIN bakiyen yok!");

    if (openingPack) return;
    const availableWeapons = ALL_WEAPONS.filter(weapon => !inventoryWeapons.some(inv => inv.baseId === weapon.id));
    if (availableWeapons.length === 0) return alert("Tüm silahları keşfettin.");
    
    const randomWeapon = availableWeapons[Math.floor(Math.random() * availableWeapons.length)];
    const randomId = Math.floor(Math.random() * 100000) + 50000;
    let contractClass: any = randomWeapon.type === "Savaşçı" ? { tag: "Warrior" } : randomWeapon.type === "Savunmacı" ? { tag: "Defender" } : { tag: "Ranged" };
    
    try {
      // DİKKAT: Artık 'admin_mint_weapon' değil, herkese açık 'mint_weapon' çağırıyoruz[cite: 1]
      const tx = await (contractClient as any).mint_weapon({ 
        to: walletAddress, // 'admin' parametresini sildik[cite: 1]
        id: randomId, 
        attack: randomWeapon.attack, 
        defense: randomWeapon.defense, 
        charClass: contractClass, 
        value: randomWeapon.value 
      }, invokerOptions(walletAddress));
      
      await tx.signAndSend();
      
      setBalance(prev => prev - 10);
      setInventoryWeapons(prev => prev.some(item => item.tokenId === randomId) ? prev : [...prev, toInventoryWeapon(randomWeapon, randomId)]);
      startPackOpening("weapon", randomWeapon);
      refreshInventorySoon(walletAddress);
    } catch (error: any) {
      console.error("Paket Açma Hatası:", error);
      alert(`İşlem başarısız! Lütfen yeni kontrat ID'si ile 'bindings' yaptığınızdan emin olun.`);
    }
  };
  const sellItem = async (item: InventoryChampion | InventoryWeapon, isChampion: boolean) => {
    try {
      if (isChampion) {
        const tx = await (contractClient as any).burn_champion({ user: walletAddress, champ_id: item.tokenId }, invokerOptions(walletAddress));
        await tx.signAndSend();
        alert(`${item.name} adlı yoldaşınla yollarını ayırdın.`);
      } else {
        const tx = await contractClient.burn_weapon({ user: walletAddress, weapon_id: item.tokenId }, invokerOptions(walletAddress));
        await tx.signAndSend();
        const sellPrice = (item as InventoryWeapon).value;
        setBalance(prev => prev + sellPrice);
        alert(`${item.name} ${sellPrice} COIN karşılığında satıldı!`);
      }
      void fetchMyNFTs(walletAddress);
    } catch (error) { console.error("Burn Hatası:", error); alert("İşlem reddedildi veya hata oluştu."); }
  };

  const renderContent = () => {
    switch (activePage) {
      case "Ana Sayfa": return renderHomePage();
      case "Savaş": return renderBattlePage();
      case "Mağaza": return renderShopPage();
      case "Envanter": return renderInventoryPage();
      case "Profil": return renderProfilePage();
      case "Admin": return renderAdminPage();
    }
  };

  const renderHomePage = () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center", background: "rgba(10, 15, 25, 0.35)", borderRadius: "16px", border: "2px solid #bda085", padding: "3rem", boxShadow: "0 15px 40px rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
      <Swords size={80} color="#bda085" style={{ filter: "drop-shadow(0 0 15px #bda085)", marginBottom: "1rem" }} />
      <h1 style={{ fontSize: "4.5rem", color: "#fdf5e6", textShadow: "3px 3px 10px #000, 0 0 20px rgba(189,160,133,0.5)", fontFamily: "'Palatino', serif", textTransform: "uppercase", letterSpacing: "4px", margin: "0 0 1rem 0" }}>Lord of Heroes</h1>
      <p style={{ maxWidth: "600px", fontSize: "1.2rem", fontStyle: "italic", lineHeight: "1.6", color: "#bdc3c7", textShadow: "1px 1px 3px #000" }}>Burası efsanelerin doğduğu, kaderlerin kılıçlarla yazıldığı yer.</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem", marginTop: "2.5rem", width: "100%", maxWidth: "350px" }}>
        <button onClick={() => setActivePage("Savaş")} style={{ ...heroBtnStyle, background: "linear-gradient(#2980b9, #2c3e50)", borderColor: "#3498db" }}>⚔️ Savaşa Hazırlan</button>
        <button onClick={() => setActivePage("Envanter")} style={{ ...heroBtnStyle, background: "linear-gradient(#34495e, #2c3e50)", borderColor: "#7f8c8d" }}>📜 Koleksiyon</button>
        <button onClick={() => setActivePage("Mağaza")} style={{ ...heroBtnStyle, background: "linear-gradient(#d35400, #a04000)", borderColor: "#e67e22" }}>💰 Market'e Git</button>
      </div>
    </div>
  );

  const renderBattlePage = () => {
    const availableChampions = inventoryChamps.filter(c => !slots.some(s => s.champion?.instanceId === c.instanceId));
    const availableWeapons = inventoryWeapons.filter(w => !slots.some(s => s.weapon?.instanceId === w.instanceId));
    const isReady = slots.every(s => s.champion && s.weapon);

    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem", height: "100%", overflowY: "auto", paddingBottom: "1rem" }}>
        <div style={{ background: "rgba(15, 20, 35, 0.9)", padding: "1rem", borderRadius: "8px", border: "2px solid #bda085", overflowY: "auto", boxShadow: "inset 0 0 20px #000", maxHeight: "100%" }}>
          <h2 style={{ fontSize: "1.2rem", color: "#bda085", borderBottom: "2px solid #bda085", paddingBottom: "0.5rem", margin: "0 0 1rem 0", position: "sticky", top: 0, background: "rgba(15, 20, 35, 0.9)", zIndex: 5 }}>📜 Savaş Çantan</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "flex-start" }}>
            <div style={{ flex: 1, minWidth: "120px" }}>
              <h3 style={{ fontSize: "0.95rem", color: "#bdc3c7", margin: "0 0 0.5rem 0", textTransform: "uppercase", letterSpacing: "1px" }}>Kahramanlar</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>{availableChampions.map(c => renderMiniCard(c, "champion"))}</div>
            </div>
            <div style={{ flex: 1, minWidth: "120px", borderLeft: "1px solid rgba(189,160,133,0.2)", paddingLeft: "1rem" }}>
              <h3 style={{ fontSize: "0.95rem", color: "#bdc3c7", margin: "0 0 0.5rem 0", textTransform: "uppercase", letterSpacing: "1px" }}>Ekipmanlar</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>{availableWeapons.map(w => renderMiniCard(w, "weapon"))}</div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "1rem", height: "100%", minHeight: "500px" }}>
          <div className={`arena-3d-board ${isBattling ? "zooming-table" : ""}`} style={{ flex: 1, padding: "1rem", display: "flex", flexDirection: "column", justifyContent: "space-evenly", overflowY: "auto", minHeight: 0 }}>
            <h2 style={{ textAlign: "center", color: "#bda085", textShadow: "2px 2px 4px #000", margin: "0 0 1rem 0" }}>🏟️ SAVAŞ MEYDANI</h2>
            <div style={{ textAlign: "center", marginBottom: "0.5rem" }}>
              <h3 style={{ color: "#e74c3c", fontSize: "1rem", margin: "0.5rem 0" }}>⚔️ DÜŞMAN</h3>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.5rem" }}>
                {enemySlots.map((slot, idx) => (
                  <div key={`enemy-${idx}`} style={{ width: "100%", maxWidth: "160px", minHeight: "150px", border: "2px solid #e74c3c", borderRadius: "8px", background: "rgba(231, 76, 60, 0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0.5rem", opacity: isBattling ? 1 : 0.5 }}>
                    {slot.champion && renderMiniCard(slot.champion, "champion")}
                    {slot.weapon && renderMiniCard(slot.weapon, "weapon")}
                    {!slot.champion && !slot.weapon && <span style={{color: "#7f8c8d", fontSize: "0.8rem"}}>Rakip Bekleniyor...</span>}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ textAlign: "center", fontSize: "1.5rem", color: "#bda085", fontWeight: "bold", margin: "0.5rem 0" }}>VS</div>
            <div style={{ textAlign: "center" }}>
              <h3 style={{ color: "#27ae60", fontSize: "1rem", margin: "0.5rem 0" }}>🛡️ SEN</h3>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.5rem" }}>
                {renderSlot(0, "Ön - Sol")} {renderSlot(1, "Ön - Sağ")} {renderSlot(2, "Arka - Merkez")}
              </div>
            </div>
          </div>
          <button disabled={!isReady || isBattling || isWaitingForMatch} onClick={() => { setIsWaitingForMatch(true); socket.emit('join_queue', { wallet: walletAddress, username: sessionUsername, slots }); }} style={{ flexShrink: 0, width: "100%", maxWidth: "400px", alignSelf: "center", padding: "1rem", background: (isReady && !isWaitingForMatch) ? "linear-gradient(#2980b9, #2c3e50)" : "rgba(15, 20, 35, 0.8)", color: (isReady || isWaitingForMatch) ? "white" : "#7f8c8d", border: "2px solid #bda085", borderRadius: "8px", cursor: (isReady && !isWaitingForMatch) ? "pointer" : "not-allowed", fontWeight: "bold", fontSize: "1.2rem", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}>
            {isWaitingForMatch ? <><Loader2 className="spin-icon" size={24} /> RAKİP ARANIYOR...</> : (isReady ? "SAVAŞI BAŞLAT" : "TÜM SLOTLARI DOLDUR")}
          </button>
        </div>
      </div>
    );
  };

  const renderSlot = (idx: number, label: string) => {
    const slot = slots[idx];
    const hasSyn = slot.champion && slot.weapon && slot.champion.type === slot.weapon.type;
    return (
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
        const {type, item} = JSON.parse(e.dataTransfer.getData("application/json"));
        setSlots(prev => prev.map(s => s.id === idx ? (type === 'champion' ? {...s, champion: item} : {...s, weapon: item}) : s));
      }} className={isBattling ? "flying-card" : ""} style={{ width: "100%", maxWidth: "160px", minHeight: "160px", border: hasSyn ? "2px solid #f1c40f" : "2px solid rgba(189, 160, 133, 0.5)", borderTop: hasSyn ? "2px solid #f1c40f" : "4px solid rgba(189, 160, 133, 0.9)", background: hasSyn ? "rgba(241, 196, 15, 0.15)" : "rgba(15, 20, 35, 0.8)", borderRadius: "8px", padding: "0.5rem", display: "flex", flexDirection: "column" }}>
        <div style={{fontSize: "0.7rem", color: hasSyn ? "#f1c40f" : "#bda085", margin: "0 0 4px 0", fontWeight: "bold", textAlign: "center", display: "flex", justifyContent: "center", alignItems: "center", gap: "2px"}}><ShieldAlert size={12} /> {label}</div>
        {slot.champion ? renderInSlotCard(slot.champion, () => setSlots(prev => prev.map(s => s.id === idx ? {...s, champion: null} : s))) : <div style={{...emptyDropZoneStyle, minHeight: "45px"}}>Kahraman</div>}
        {slot.weapon ? renderInSlotCard(slot.weapon, () => setSlots(prev => prev.map(s => s.id === idx ? {...s, weapon: null} : s))) : <div style={{...emptyDropZoneStyle, minHeight: "45px"}}>Ekipman</div>}
      </div>
    );
  };

  const renderInSlotCard = (item: any, onRemove: any) => (
    <div style={{ backgroundImage: `url(${item.image})`, backgroundSize: 'cover', backgroundPosition: 'center top', borderRadius: '10px', border: '2px solid rgba(189, 160, 133, 0.9)', color: '#fff', position: 'relative', minHeight: '115px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden' }}>
      {!isBattling && !isWaitingForMatch && <XCircle size={14} onClick={onRemove} style={{ position: "absolute", top: 6, right: 6, cursor: "pointer", color: "#fff", background: "rgba(0,0,0,0.6)", borderRadius: "50%", padding: "2px" }} />}
      <div style={{ background: 'rgba(0,0,0,0.75)', width: '100%', padding: '0.45rem 0.55rem', boxSizing: 'border-box', borderTop: '2px solid #bda085' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 'bold', marginBottom: '0.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#bda085' }}><span>⚔️ {item.attack}</span><span>🛡️ {item.defense}</span></div>
      </div>
    </div>
  );

  const renderMiniCard = (item: any, type: string) => (
    <div draggable onDragStart={(e) => e.dataTransfer.setData("application/json", JSON.stringify({ type, item }))} style={{ width: "110px", height: "150px", borderRadius: "12px", marginBottom: "0.8rem", cursor: "grab", border: "2px solid rgba(189, 160, 133, 0.95)", backgroundImage: `url(${item.image})`, backgroundSize: "cover", backgroundPosition: "center top", display: "flex", flexDirection: "column", justifyContent: "flex-end", overflow: "hidden", color: "#fff" }}>
      <div style={{ background: 'rgba(0,0,0,0.75)', width: '100%', padding: '0.45rem 0.55rem', boxSizing: 'border-box', borderTop: '2px solid #bda085' }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: '0.25rem' }}>{item.name}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem' }}><span>⚔️ {item.attack}</span><span>🛡️ {item.defense}</span></div>
      </div>
    </div>
  );

  const renderShopPage = () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", background: "rgba(10, 15, 25, 0.8)", borderRadius: "12px", border: "2px solid #bda085" }}>
        <h1 style={{ color: "#fdf5e6", fontSize: "2.5rem", marginBottom: "2rem" }}>Tüccarın Tezgahı</h1>
        <div style={{ display: "flex", gap: "3rem" }}>
            <div className="shop-pack" onClick={buyChampionPack} style={shopPackStyle}><Flame size={60} color="#e74c3c" /><h3>Kahraman Paketi</h3></div>
            <div className="shop-pack" onClick={buyWeaponPack} style={shopPackStyle}><Swords size={60} color="#3498db" /><h3>Ekipman Paketi</h3><p>10 COIN</p></div>
        </div>
    </div>
  );

  const renderInventoryPage = () => (
    <div style={{ padding: "2rem", height: "100%", overflowY: "auto", background: "rgba(10, 15, 25, 0.85)", borderRadius: "12px", border: "2px solid #bda085" }}>
      <h2 style={{ color: "#fdf5e6", borderBottom: "2px solid #bda085", paddingBottom: "0.5rem", fontSize: "2rem" }}>📜 Koleksiyonun</h2>
      {isLoadingNFTs ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4rem" }}>
          <Loader2 className="spin-icon" size={60} color="#bda085" />
          <p style={{ color: "#bda085", marginTop: "1.5rem", fontSize: "1.2rem", fontWeight: "bold" }}>Blokzincirden Varlıkların Çekiliyor...</p>
        </div>
      ) : (
        <>
          <h3 style={{ color: "#bdc3c7", marginTop: "1.5rem" }}>Kahramanlar</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem", marginTop: "1rem" }}>
            {inventoryChamps.length > 0 ? inventoryChamps.map(item => renderLargeCard(item, () => sellItem(item, true))) : <p style={{color: "#7f8c8d"}}>Hiç kahramanın yok.</p>}
          </div>
          <h3 style={{ color: "#bdc3c7", marginTop: "2.5rem" }}>Ekipmanlar</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem", marginTop: "1rem" }}>
            {inventoryWeapons.length > 0 ? inventoryWeapons.map(item => renderLargeCard(item, () => sellItem(item, false))) : <p style={{color: "#7f8c8d"}}>Hiç ekipmanın yok.</p>}
          </div>
        </>
      )}
    </div>
  );

  const renderProfilePage = () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", background: "rgba(10, 15, 25, 0.8)", borderRadius: "12px", border: "2px solid #bda085", padding: "2rem" }}>
        <UserCircle size={100} color="#bda085" style={{ marginBottom: "1rem" }} />
        <h1 style={{ color: "#fdf5e6", fontSize: "2.5rem", margin: "0 0 1rem 0" }}>{sessionUsername} Profili</h1>
        <div style={{ background: "rgba(0,0,0,0.5)", padding: "1.5rem", borderRadius: "8px", border: "1px solid #bda085", width: "100%", maxWidth: "500px", textAlign: "left" }}>
            <div style={profileRowStyle}><span style={profileLabelStyle}>Cüzdan:</span> <span style={{color: "#bdc3c7", fontSize: "0.8rem", wordBreak: "break-all"}}>{walletAddress}</span></div>
            <div style={profileRowStyle}><span style={profileLabelStyle}>Bakiye:</span> <span style={{color: "#f1c40f", fontWeight: "bold"}}>{balance.toFixed(2)} COIN</span></div>
        </div>
        <button type="button" onClick={logout} style={{ marginTop: "2rem", padding: "0.65rem 1.25rem", background: "rgba(231,76,60,0.15)", color: "#f1948a" }}><LogOut size={18} /> Çıkış yap</button>
        <button type="button" onClick={resetAllData} style={{ marginTop: "1rem", padding: "0.65rem 1.25rem", background: "rgba(255,0,0,0.15)", color: "#ff6666" }}>🔄 Tüm Verileri Sıfırla</button>
        <button type="button" onClick={addRandomChampionsOnChain} style={{ marginTop: "1rem", padding: "0.65rem 1.25rem", background: "rgba(0,255,0,0.15)", color: "#66ff66" }}>⚔️ 5 Rastgele Kahraman Ekle</button>
    </div>
  );

  const renderAdminPage = () => {
    const handleAdminMint = async () => {
      if (!targetWallet) return alert("Lütfen hedef cüzdan adresini girin!");
      let contractClass: any = selectedClass === "Savaşçı" ? { tag: "Warrior" } : selectedClass === "Savunmacı" ? { tag: "Defender" } : { tag: "Ranged" };
      try {
        if (assetType === "champion") {
          const tx = await (contractClient as any).admin_mint_champion({ admin: walletAddress, to: targetWallet, id: assetId, attack: stats.attack, defense: stats.defense, charClass: contractClass }, invokerOptions(walletAddress));
          await tx.signAndSend();
        } else {
          const tx = await (contractClient as any).admin_mint_weapon({ admin: walletAddress, to: targetWallet, id: assetId, attack: stats.attack, defense: stats.defense, charClass: contractClass, value: stats.value }, invokerOptions(walletAddress));
          await tx.signAndSend();
        }
        alert("NFT Başarıyla Oluşturuldu!");
        setAssetId(Math.floor(Math.random() * 10000)); 
        if(targetWallet === walletAddress) void fetchMyNFTs(walletAddress);
      } catch (error) { alert("İşlem başarısız! Sadece admin NFT oluşturabilir."); }
    };

    const handleSearchInventory = async () => {
      if (!searchWallet) return alert("Cüzdan adresi girin!");
      setIsSearching(true);
      try {
        const champsTx = await contractClient.get_player_champion_cards({ user: searchWallet });
        const champsData = ((await champsTx.simulate()).result as any[]) || [];
        const weaponsTx = await contractClient.get_player_weapon_cards({ user: searchWallet });
        const weaponsData = ((await weaponsTx.simulate()).result as any[]) || [];
        
        const formattedChamps = champsData.map((c: any) => {
          const baseChamp = resolveChampionTemplate(c);
          return { instanceId: `s-c-${c.id}`, tokenId: c.id, baseId: baseChamp.id, name: baseChamp.name, attack: c.attack, defense: c.defense, type: baseChamp.type, image: baseChamp.image };
        });
        const formattedWeapons = weaponsData.map((w: any) => {
          const baseWeapon = resolveWeaponTemplate(w);
          return { instanceId: `s-w-${w.id}`, tokenId: w.id, baseId: baseWeapon.id, name: baseWeapon.name, attack: w.attack, defense: w.defense, value: w.value, type: baseWeapon.type, image: baseWeapon.image };
        });
        setSearchedChamps(formattedChamps); setSearchedWeapons(formattedWeapons);
      } catch (error) { alert("Bulunamadı."); } finally { setIsSearching(false); }
    };
  
    return (
      <div style={{ padding: "2rem", background: "rgba(10, 15, 25, 0.9)", borderRadius: "12px", border: "2px solid #bda085", color: "#fdf5e6", height: "100%", overflowY: "auto" }}>
        <h1 style={{ color: "#bda085", borderBottom: "2px solid #bda085", paddingBottom: "0.5rem" }}>🛡️ Lord of Heroes: Yönetim Paneli</h1>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem", marginTop: "1rem" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <select value={assetType} onChange={(e) => setAssetType(e.target.value as any)}><option value="champion">Kahraman</option><option value="weapon">Ekipman</option></select>
            <input value={targetWallet} onChange={(e) => setTargetWallet(e.target.value)} placeholder="GA..." />
            <input type="number" value={assetId} onChange={(e) => setAssetId(Number(e.target.value))} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <input type="number" value={stats.attack} onChange={(e) => setStats({...stats, attack: Number(e.target.value)})} placeholder="Attack" />
            <input type="number" value={stats.defense} onChange={(e) => setStats({...stats, defense: Number(e.target.value)})} placeholder="Defense" />
          </div>
        </div>
        <button onClick={handleAdminMint} style={{ ...heroBtnStyle, marginTop: "1rem", background: "#8b5a2b", color: "#1a0f08" }}>NFT OLUŞTUR</button>

        <h2 style={{ marginTop: "3rem" }}>🔍 Envanter Sorgula</h2>
        <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
          <input value={searchWallet} onChange={(e) => setSearchWallet(e.target.value)} placeholder="GA..." style={{ flex: 1 }} />
          <button onClick={handleSearchInventory} disabled={isSearching} style={{...heroBtnStyle, width: "auto"}}>{isSearching ? "Sorgulanıyor..." : "Sorgula"}</button>
        </div>
        {searchedChamps !== null && (
          <div style={{ marginTop: "2rem" }}>
             <p>Bulunan Kahraman: {searchedChamps.length} | Ekipman: {searchedWeapons?.length}</p>
          </div>
        )}
      </div>
    );
  };

  const renderLargeCard = (item: InventoryChampion | InventoryWeapon, onSell?: () => void) => {
    let typeColor = item.type === "Savaşçı" ? "#c0392b" : item.type === "Savunmacı" ? "#2980b9" : "#27ae60";
    const isChampion = !('value' in item);
    return (
        <div key={item.instanceId} style={{ width: "200px", height: "300px", borderRadius: "16px", border: `3px solid ${typeColor}`, backgroundImage: `url(${item.image})`, backgroundSize: "cover", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
            <div style={{ background: 'rgba(0,0,0,0.72)', padding: '0.75rem', borderTop: '2px solid #bda085', color: 'white' }}>
              <div style={{ fontWeight: 'bold' }}>{item.name}</div>
              <div style={{ fontSize: '0.8rem', color: typeColor }}>{item.type}</div>
              <div>⚔️ {item.attack} 🛡️ {item.defense}</div>
              {(!isChampion || onSell) && <button onClick={onSell} style={{ marginTop: '0.6rem', width: '100%', padding: '0.5rem', background: isChampion ? "#34495e" : "#e74c3c", border: 'none', color: '#fff', borderRadius: "5px", cursor: "pointer" }}>{isChampion ? "Terk Et" : `Sat (${(item as InventoryWeapon).value} COIN)`}</button>}
            </div>
        </div>
    )
  };

  if (!authenticated) return <LoginPage contractClient={contractClient} onAuthenticated={handleAuthenticated} />;

  return (
    <main style={mainContainerStyle}>
      <style>{animationsCSS}</style>
      
      {openingPack && (
        <div className="battle-full-overlay" style={{ animation: "fadeInOverlay 0.5s ease-in forwards", zIndex: 2000 }}>
          <div className="result-popup" style={{ maxWidth: "600px" }}>
            {openingPack.step === "opening" && (
              <div>
                <h2 className="pack-stage-title">Paket Açılıyor...</h2>
                <div className="pack-burst">
                  <div className="pack-glow sparkle" />
                  <div className="pack-opening-shell pack-open">
                    <Sparkles size={48} color="#f1c40f" className="sparkle" />
                    <h3 style={{ color: "#fdf5e6", margin: 0 }}>{openingPack.type === "champion" ? "Kahraman Paketi" : "Ekipman Paketi"}</h3>
                    <p style={{ color: "#bda085", margin: 0 }}>Kadim mühür çözülüyor...</p>
                  </div>
                </div>
              </div>
            )}
            {openingPack.step === "revealing" && (
              <div>
                <h2 className="pack-stage-title">Yeni Kart Kazandınız!</h2>
                <div className="pack-burst">
                  <div className="pack-glow sparkle" />
                  <div className="pack-sparkle-field">
                    <Sparkles className="sparkle" size={26} color="#f1c40f" style={{ position: "absolute", top: "12%", left: "18%" }} />
                    <Sparkles className="sparkle" size={18} color="#e67e22" style={{ position: "absolute", top: "26%", right: "19%", animationDelay: "0.4s" }} />
                    <Sparkles className="sparkle" size={22} color="#3498db" style={{ position: "absolute", bottom: "20%", left: "20%", animationDelay: "0.7s" }} />
                    <Sparkles className="sparkle" size={20} color="#fdf5e6" style={{ position: "absolute", bottom: "18%", right: "22%", animationDelay: "1s" }} />
                  </div>
                  <div className="pack-card-shell card-epic-reveal">
                    {renderLargeCard(toPreviewCard(openingPack.card))}
                  </div>
                </div>
              </div>
            )}
            {openingPack.step === "done" && (
              <div>
                <h1 className="pack-stage-title">PAKET AÇILDI!</h1>
                <div className="pack-burst" style={{ minHeight: "420px" }}>
                  <span className="confetti" style={{ position: "absolute", left: "16%", top: "-8%", color: "#f1c40f", fontSize: "1.8rem" }}>✦</span>
                  <span className="confetti" style={{ position: "absolute", left: "33%", top: "-14%", color: "#3498db", fontSize: "1.5rem", animationDelay: "0.2s" }}>✦</span>
                  <span className="confetti" style={{ position: "absolute", right: "30%", top: "-10%", color: "#e67e22", fontSize: "1.6rem", animationDelay: "0.35s" }}>✦</span>
                  <span className="confetti" style={{ position: "absolute", right: "15%", top: "-12%", color: "#fdf5e6", fontSize: "1.4rem", animationDelay: "0.5s" }}>✦</span>
                  <div className="pack-card-shell">
                    {renderLargeCard(toPreviewCard(openingPack.card))}
                  </div>
                </div>
                <button onClick={() => setOpeningPack(null)} style={heroBtnStyle}>Envanterime Dön</button>
              </div>
            )}
          </div>
        </div>
      )}

      {isBattling && (
        <div className="battle-full-overlay">
          {!battleResult ? <h1>KILIÇLAR ÇARPIŞIYOR...</h1> : (
            <div className="battle-result-shell">
              {battleResult.status !== "draw" && (
                <video
                  className="battle-result-video"
                  autoPlay
                  muted
                  loop
                  playsInline
                  src={battleResult.status === "win" ? "/images/end/win.mp4" : "/images/end/lose.mp4"}
                />
              )}
              <div className="battle-result-overlay">
                <div className="battle-result-panel">
                  <h1 className={`battle-result-title ${battleResult.status}`}>{battleResult.status === "win" ? "ZAFER!" : battleResult.status === "lose" ? "BOZGUN!" : "BERABERE!"}</h1>
                  <p className="battle-result-message">{battleResult.msg}</p>
              <button onClick={() => { setIsBattling(false); setBattleResult(null); setEnemySlots(slots.map(s => ({...s, champion: null, weapon: null}))); setSlots(slots.map(s => ({...s, champion: null, weapon: null}))); }} style={heroBtnStyle}>Eve Geri Dön</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      
      {activePage !== "Ana Sayfa" && (
        <nav style={navStyle}>
          <div style={{ display: "flex", gap: "1.5rem" }}>
            <NavItem icon={<Home size={20} />} label="Ana Sayfa" active={false} onClick={() => setActivePage("Ana Sayfa")} />
            <NavItem icon={<Swords size={20} />} label="Savaş" active={activePage === "Savaş"} onClick={() => setActivePage("Savaş")} />
            <NavItem icon={<ShoppingBag size={20} />} label="Mağaza" active={activePage === "Mağaza"} onClick={() => setActivePage("Mağaza")} />
            <NavItem icon={<ScrollText size={20} />} label="Envanter" active={activePage === "Envanter"} onClick={() => setActivePage("Envanter")} />
            {walletAddress === ADMIN_WALLET && <NavItem icon={<ShieldAlert size={20} />} label="Admin" active={activePage === "Admin"} onClick={() => setActivePage("Admin")} />}
          </div>
          <div style={{ display: "flex", gap: "1.5rem", alignItems: "center" }}>
            <div style={{ color: "#f1c40f", fontWeight: "bold" }}><Coins size={20} /> {balance.toFixed(2)} COIN</div>
            <div onClick={() => setActivePage("Profil")} style={{ cursor: "pointer", color: "#3498db" }}><UserCircle size={20} /> {sessionUsername}</div>
          </div>
        </nav>
      )}
      <div style={{ flex: 1, minHeight: 0, padding: activePage === "Ana Sayfa" ? "0" : "0.5rem", overflowY: "auto" }}>{renderContent()}</div>
    </main>
  );
}
