# ⚔️ Lord of Heroes: Soroban-Powered Card Battle Engine

**Lord of Heroes** is a decentralized strategic card battle game built on the **Stellar Soroban** smart contract platform[cite: 1]. Players collect unique NFT heroes and weapons, manage their inventories on-chain, and compete in strategic 3v3 battles where the stakes are real[cite: 1].

---

## 🚀 Project Overview

This project demonstrates a full-stack Web3 integration, combining a high-performance **Rust** smart contract with a modern **React** frontend[cite: 1]. It leverages the Stellar network for fast, low-cost asset minting and secure peer-to-peer (P2P) battle mechanics[cite: 1].

### 🌟 Key Features
*   **On-Chain Assets:** Every hero and weapon is a unique NFT stored directly on the Soroban ledger[cite: 1].
*   **Dynamic Minting:** Players can open packs to receive randomized heroes or weapons[cite: 1].
*   **Strategic 3v3 Battles:** Includes a complex battle engine that calculates synergy bonuses based on class types (Warrior, Defender, Ranged)[cite: 1].
*   **Asset Burning & Looting:** Weapons can be "burned" for in-game currency (COIN) or lost to opponents during high-stakes battles[cite: 1].
*   **Admin Dashboard:** Comprehensive tools for project maintainers to manage assets and monitor user inventories directly from the blockchain[cite: 1].

---

## 📸 Visual Showcase

### 🎮 Game Interface
![Main Menu](https://i.postimg.cc/wydqbtZy/image.png)
*The immersive atmosphere where legends are born.*

### 🛡️ Inventory & Battle Setup
![Inventory](https://i.postimg.cc/xcXwMfpB/Screenshot-2026-05-03-173832.png)
*Managing on-chain assets and preparing for the arena.*

---

## ⛓️ On-Chain Proof (Stellar Testnet)

To verify the live integration of the smart contract, you can inspect the successful transactions on **StellarExpert**:

*   **Contract ID:** `CDQ5MYUMLEIDLGELBVZFGMZKGDSRCXBJU24OOK3VIE7FFWPRXKJNRHGZ`[cite: 1]
*   **Latest Successful Transaction:** [49c6144b24d09e6d06e941fb3dbdba5d22a76a8301e7278ad2b46124059949e8](https://stellar.expert/explorer/testnet/tx/49c6144b24d09e6d06e941fb3dbdba5d22a76a8301e7278ad2b46124059949e8)[cite: 1]

---

## 🛠️ Technical Stack

*   **Smart Contracts:** Rust & Soroban SDK[cite: 1].
*   **Frontend:** React, TypeScript, Vite.
*   **Blockchain Provider:** Stellar Testnet via Freighter Wallet.
*   **Matchmaking:** Socket.io (Real-time communication).

---

## ⚙️ Smart Contract Functions

| Function | Description |
| :--- | :--- |
| `initialize` | Sets the admin and prepares the contract environment[cite: 1]. |
| `mint_champion` | Allows any user to mint their own unique hero NFT[cite: 1]. |
| `mint_weapon` | Allows users to mint weapon NFTs for a specified fee[cite: 1]. |
| `battle_3v3` | Executes core battle logic and handles loot distribution[cite: 1]. |
| `burn_weapon` | Destroys an NFT and refunds the user in COIN based on asset value[cite: 1]. |

---

## 🚀 Getting Started

1. **Connect Wallet:** Install the [Freighter Wallet](https://www.freighter.app/) and switch to the Testnet network.
2. **Fund Account:** Use the [Stellar Laboratory](https://laboratory.stellar.org/#account-creator?network=testnet) to receive test XLM.
3. **Register:** Create your unique on-chain username.
4. **Battle:** Open your first pack and enter the arena!

---

Developed for **Stellar Hackathon 2026** by Muhammet Kurt.