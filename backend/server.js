const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", // Geliştirme aşamasında her yerden bağlantıya izin ver
    methods: ["GET", "POST"]
  }
});

let waitingPlayers = [];

// --- HAKEM: GÜÇ HESAPLAMA SİSTEMİ ---
const calculateSlotPower = (slot) => {
  if (!slot.champion) return 0;
  let power = slot.champion.attack + slot.champion.defense;
  // Sınıf uyumu bonusu
  if (slot.weapon && slot.champion.type === slot.weapon.type) {
    power += (slot.weapon.attack + slot.weapon.defense) * 1.5; 
  } else if (slot.weapon) {
    power += slot.weapon.attack + slot.weapon.defense;
  }
  return power;
};

io.on('connection', (socket) => {
  console.log(`Biri hana giriş yaptı: ${socket.id}`);

  // Bir oyuncu "Savaşı Başlat" dediğinde:
  socket.on('join_queue', (playerData) => {
    console.log(`${playerData.username} (${socket.id}) sıraya girdi.`);
    waitingPlayers.push({ socketId: socket.id, data: playerData });

    // Sırada 2 kişi varsa arenayı kur!
    if (waitingPlayers.length >= 2) {
      const player1 = waitingPlayers.shift();
      const player2 = waitingPlayers.shift();
      const roomName = `arena_${player1.socketId}_${player2.socketId}`;

      io.sockets.sockets.get(player1.socketId)?.join(roomName);
      io.sockets.sockets.get(player2.socketId)?.join(roomName);

      console.log(`Eşleşme bulundu! Savaş başlıyor: ${player1.data.username} VS ${player2.data.username}`);

      // 1. Aşama: Her iki tarafa da "Rakip bulundu, kartları göster!" mesajı yolla
      io.to(roomName).emit('match_found', {
        room: roomName,
        player1: { wallet: player1.data.wallet, username: player1.data.username, slots: player1.data.slots },
        player2: { wallet: player2.data.wallet, username: player2.data.username, slots: player2.data.slots }
      });

      // 2. Aşama: Hakem güçleri hesaplıyor
      const p1Power = player1.data.slots.reduce((total, slot) => total + calculateSlotPower(slot), 0);
      const p2Power = player2.data.slots.reduce((total, slot) => total + calculateSlotPower(slot), 0);

      let result = {
        winnerWallet: null,
        loserWallet: null,
        stolenWeapon: null,
        p1Power,
        p2Power,
        isDraw: false
      };

      // Kazananı ve çalınacak rastgele silahı belirle
      if (p1Power > p2Power) {
        result.winnerWallet = player1.data.wallet;
        result.loserWallet = player2.data.wallet;
        const p2Weapons = player2.data.slots.map(s => s.weapon).filter(w => w !== null);
        if (p2Weapons.length > 0) result.stolenWeapon = p2Weapons[Math.floor(Math.random() * p2Weapons.length)];
      } else if (p2Power > p1Power) {
        result.winnerWallet = player2.data.wallet;
        result.loserWallet = player1.data.wallet;
        const p1Weapons = player1.data.slots.map(s => s.weapon).filter(w => w !== null);
        if (p1Weapons.length > 0) result.stolenWeapon = p1Weapons[Math.floor(Math.random() * p1Weapons.length)];
      } else {
        result.isDraw = true;
      }

      // 3. Aşama: 4 Saniye (kılıç animasyonu süresi) bekleyip HAKEM KARARINI herkese ilan et
      setTimeout(() => {
        io.to(roomName).emit('battle_finished', result);
        console.log(`Savaş bitti! Kazanan: ${result.winnerWallet || 'BERABERE'}`);
      }, 4000);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Biri handan ayrıldı: ${socket.id}`);
    waitingPlayers = waitingPlayers.filter(p => p.socketId !== socket.id);
  });
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Taverna Lobisi ${PORT} portunda açıldı! Savaşçılar bekleniyor...`);
});