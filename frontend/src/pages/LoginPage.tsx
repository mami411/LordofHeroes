import { Flame, Loader2, LogIn, UserPlus, UserRound, Wallet } from "lucide-react";
import type { CSSProperties } from "react";
import { useState } from "react";
import { isConnected, requestAccess } from "@stellar/freighter-api";
import type { Client as TavernaClient } from "../lib/taverna_contract/dist/index.js";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,32}$/;

function invokerOptions(address: string) {
  return {
    publicKey: address,
    address,
    restore: true,
  };
}

const shellStyle: CSSProperties = {
  height: "100vh",
  width: "100vw",
  boxSizing: "border-box",
  padding: "1.5rem",
  fontFamily: "'Georgia', serif",
  backgroundImage: `linear-gradient(rgba(15,8,4,0.72), rgba(15,8,4,0.96)), url('https://images.unsplash.com/photo-1605806616949-1e87b487bc2a?q=80&w=1920&auto=format&fit=crop')`,
  backgroundSize: "cover",
  backgroundPosition: "center",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const panelStyle: CSSProperties = {
  width: "100%",
  maxWidth: "440px",
  background: "rgba(26, 15, 8, 0.92)",
  border: "2px solid #d4af37",
  borderRadius: "12px",
  boxShadow: "0 20px 50px rgba(0,0,0,0.6), inset 0 0 60px rgba(212,175,55,0.06)",
  padding: "2.25rem",
};

const tabRowStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "0.5rem",
  marginBottom: "1.35rem",
};

const labelStyle: CSSProperties = {
  display: "block",
  color: "#bda085",
  fontSize: "0.85rem",
  fontWeight: "bold",
  marginBottom: "0.35rem",
  letterSpacing: "0.04em",
  textTransform: "uppercase" as const,
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.75rem 0.85rem",
  borderRadius: "6px",
  border: "1px solid #5c4033",
  background: "rgba(15, 8, 4, 0.85)",
  color: "#f4e8c1",
  fontFamily: "'Georgia', serif",
  fontSize: "1rem",
  outline: "none",
};

function tabBtn(active: boolean): CSSProperties {
  return {
    padding: "0.65rem",
    cursor: "pointer",
    borderRadius: "8px",
    border: active ? "2px solid #d4af37" : "2px solid #5c4033",
    background: active ? "rgba(212,175,55,0.2)" : "rgba(0,0,0,0.35)",
    color: active ? "#d4af37" : "#bda085",
    fontWeight: "bold",
    fontSize: "0.92rem",
    textAlign: "center",
  };
}

const primaryBtn: CSSProperties = {
  width: "100%",
  marginTop: "1.25rem",
  padding: "1rem 1.25rem",
  fontSize: "1.05rem",
  fontWeight: "bold",
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
  cursor: "pointer",
  borderRadius: "6px",
  border: "2px solid #d4af37",
  background: "linear-gradient(#8b5a2b, #5c4033)",
  color: "#f4e8c1",
  boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "0.55rem",
};

async function simulateResult<T>(
  assemble: Promise<{ simulate?: () => Promise<unknown>; result?: T }>
): Promise<T> {
  const tx = await assemble;
  await tx.simulate?.();
  if (tx.result === undefined || tx.result === null) {
    throw new Error("Kontrattan yanıt alınamadı (simülasyon).");
  }
  return tx.result as T;
}

function normalizeOptionStr(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "string") return v;
  if (typeof v === "object" && v !== null && "tag" in v) {
    const o = v as { tag: string; values?: unknown[] };
    if (o.tag === "Some" && o.values?.length) return String(o.values[0]);
    if (o.tag === "None") return undefined;
  }
  return undefined;
}

async function readRegisteredDisplayName(
  contractClient: TavernaClient,
  address: string,
): Promise<string> {
  const rawUser = await simulateResult(
    contractClient.get_player_username({ player: address }),
  );
  const display = normalizeOptionStr(rawUser)?.trim();
  if (!display) {
    throw new Error("Zincirden kullanici adi okunamadi.");
  }
  return display;
}

async function freighterAddress(): Promise<string> {
  if (!(await isConnected())) {
    throw new Error("Freighter eklentisini kurup ağı Testnet seç.");
  }
  const res = await requestAccess();
  if (!res.address) {
    throw new Error(res.error ? String(res.error) : "Freighter adresi alınamadı.");
  }
  return res.address;
}

export type LoginPageProps = {
  contractClient: TavernaClient;
  onAuthenticated: (session: { displayName: string; walletAddress: string }, isNewAccount?: boolean) => void;
};

export function LoginPage({ contractClient, onAuthenticated }: LoginPageProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loginWallet = async () => {
    setError("");
    setBusy(true);
    try {
      const addr = await freighterAddress();
      const registered = await simulateResult(
        contractClient.is_player_registered({ player: addr })
      );
      if (!registered) {
        throw new Error("Bu cüzdan henüz kayıtlı değil — önce Kayıt ol.");
      }
      const display = await readRegisteredDisplayName(contractClient, addr);
      onAuthenticated({ displayName: display, walletAddress: addr }, false);
    } catch (e) {
      setError(formatAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const registerWallet = async () => {
    setError("");
    const name = username.trim();
    if (!USERNAME_RE.test(name)) {
      setError("Kullanıcı adı 3–32 karakter; sadece A–Z, 0–9 ve _ kullan.");
      return;
    }
    setBusy(true);
    try {
      const addr = await freighterAddress();
      const registered = await simulateResult(
        contractClient.is_player_registered({ player: addr }),
      );
      if (registered) {
        const display = await readRegisteredDisplayName(contractClient, addr);
        onAuthenticated({ displayName: display, walletAddress: addr }, false);
        return;
      }

      const asm = await contractClient.register_player(
        { player: addr, username: name },
        invokerOptions(addr),
      );
      await asm.signAndSend();
      onAuthenticated({ displayName: name, walletAddress: addr }, true);
    } catch (e) {
      setError(formatAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main style={shellStyle}>
      <div style={panelStyle}>
        <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
          <Flame
            size={56}
            color="#d4af37"
            style={{ filter: "drop-shadow(0 0 12px rgba(212,175,55,0.6))", marginBottom: "0.75rem" }}
          />
          <h1
            style={{
              margin: "0",
              fontSize: "1.75rem",
              color: "#d4af37",
              fontFamily: "'Palatino', serif",
              textShadow: "2px 2px 8px #000",
            }}
          >
            Hanın Kapısı
          </h1>
          <p style={{ margin: "0.5rem 0 0", fontSize: "0.93rem", color: "#cbb69a", lineHeight: 1.5 }}>
            Kimlik <strong style={{ color: "#e5c099" }}>Stellar adresin</strong> — kullanıcı adın Soroban kontratında saklanır. Şifre zincire
            yazılmaz (güvenlik için Freighter ile onay kullanılır).
          </p>
        </div>

        <div style={tabRowStyle}>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            disabled={busy}
            style={tabBtn(mode === "login")}
          >
            Giriş
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            disabled={busy}
            style={tabBtn(mode === "register")}
          >
            Kayıt ol
          </button>
        </div>

        {mode === "register" ? (
          <div style={{ marginBottom: "0.75rem" }}>
            <label htmlFor="reg-username" style={labelStyle}>
              Zincir kullanıcı adı
            </label>
            <div style={{ position: "relative" }}>
              <UserRound
                size={18}
                color="#7d6b5a"
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                }}
              />
              <input
                id="reg-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(ev) => setUsername(ev.target.value)}
                disabled={busy}
                style={{ ...inputStyle, paddingLeft: "2.5rem" }}
                placeholder="Örn: GölgeElf_42"
              />
            </div>
          </div>
        ) : null}

        {error ? (
          <p style={{ margin: "0 0 0.5rem", fontSize: "0.88rem", color: "#e74c3c", lineHeight: 1.45 }}>{error}</p>
        ) : null}

        {mode === "login" ? (
          <button type="button" disabled={busy} onClick={() => void loginWallet()} style={primaryBtn}>
            {busy ? <Loader2 size={22} className="spin-icon-inline" aria-hidden /> : <Wallet size={22} aria-hidden />}
            Freighter ile giriş
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void registerWallet()} style={primaryBtn}>
            {busy ? <Loader2 size={22} className="spin-icon-inline" aria-hidden /> : <UserPlus size={22} aria-hidden />}
            Kaydı zincire yaz
          </button>
        )}

        {mode === "login" ? (
          <p
            style={{
              marginTop: "1rem",
              fontSize: "0.8rem",
              color: "#92806f",
              textAlign: "center",
              lineHeight: 1.45,
            }}
          >
            <LogIn size={14} style={{ verticalAlign: "text-bottom", marginRight: "4px" }} />
            Tek hesap adresi için tek kullanıcı adı (rezerve). Yeni adres = yeni kayıt.
          </p>
        ) : null}

        <style>{`
          @keyframes spin-inline { to { transform: rotate(360deg); } }
          .spin-icon-inline { animation: spin-inline 1s linear infinite; }
        `}</style>
      </div>
    </main>
  );
}

function formatAuthError(e: unknown): string {
  if (e instanceof Error) {
    if (
      /register_player/i.test(e.message) &&
      /InvalidAction|UnreachableCodeReached|HostError/i.test(e.message)
    ) {
      return "Kayit yapilamadi. Bu cuzdan zaten kayitli olabilir veya kullanici adi baska bir cuzdan tarafindan kullaniliyor. Giris yapmayi ya da farkli bir kullanici adi denemeyi dene.";
    }
    let m = e.message;
    if (/register_player/i.test(m) || /host function|invoke/i.test(m)) {
      return `${m}\n\nYeni kontratı deploy ettikten sonra frontend .env içinde VITE_CONTRACT_ID değişkenini güncelle.`;
    }
    return m;
  }
  return String(e);
}
