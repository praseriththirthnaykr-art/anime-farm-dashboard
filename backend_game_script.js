/**
 * ====================================================================
 * 1. BACKEND SERVER (Node.js + Express)
 * ====================================================================
 * วิธีรัน: 
 *   1. npm init -y
 *   2. npm install express cors axios
 *   3. node server.js
 */

const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(express.json());
app.use(cors());

// ใส่ Discord Webhook URL ของคุณตรงนี้
const DISCORD_WEBHOOK_URL = "YOUR_DISCORD_WEBHOOK_URL_HERE";
const SECRET_KEY = "MY_SECRET_TOKEN_123";

// หน่วยความจำเก็บประวัติแมตช์ (ในระบบจริงสามารถเปลี่ยนเป็น MongoDB / PostgreSQL ได้)
let matchHistory = [];
let lootSummary = {
    "SummerPearls": 2800000,
    "XP": 27900,
    "Gems": 2525,
    "Star Remnant (Limited)": 407,
    "Curse Talisman II": 384
};

// ====================================================================
// API 1: รับข้อมูลจาก Script ในเกม (HTTP POST)
// ====================================================================
app.post('/api/log-match', async (req, res) => {
    try {
        const { secret_key, username, level, map_name, mode, wave, result, loot } = req.body;

        // เช็กความปลอดภัย Token
        if (secret_key !== SECRET_KEY) {
            return res.status(403).json({ success: false, message: "Unauthorized Token" });
        }

        // 1. บันทึกข้อมูลแมตช์ใหม่ลง Memory/Database
        const newMatch = {
            id: Date.now(),
            username: username || "Unknown Player",
            level: level || 1,
            map_name: map_name || "Sky Island",
            mode: mode || "Hard",
            wave: wave || "20/20",
            result: result || "Win",
            loot: loot || [],
            timestamp: new Date().toLocaleString('th-TH')
        };

        matchHistory.unshift(newMatch);

        // 2. อัปเดตยอดรวม Loot Summary
        if (Array.isArray(loot)) {
            loot.forEach(item => {
                if (lootSummary[item.name]) {
                    lootSummary[item.name] += item.count;
                } else {
                    lootSummary[item.name] = item.count;
                }
            });
        }

        // 3. ส่งแจ้งเตือนต่อไปยัง Discord Webhook
        if (DISCORD_WEBHOOK_URL && DISCORD_WEBHOOK_URL !== "YOUR_DISCORD_WEBHOOK_URL_HERE") {
            const lootText = loot.map(i => `• **${i.name}**: +${i.count.toLocaleString()}`).join('\n') || "ไม่มีไอเทมดรอป";
            
            await axios.post(DISCORD_WEBHOOK_URL, {
                embeds: [{
                    title: `🎮 ${result === "Win" ? "ชนะ" : "แพ้"} - ${map_name}`,
                    color: result === "Win" ? 65280 : 16711680, // สีเขียว หรือ สีแดง
                    fields: [
                        { name: "ผู้เล่น", value: `${username} (Lv. ${level})`, inline: true },
                        { name: "Wave / Mode", value: `Wave ${wave} (${mode})`, inline: true },
                        { name: "รายการของดรอป", value: lootText, inline: false }
                    ],
                    footer: { text: `WXCHZONE Log System • ${newMatch.timestamp}` }
                }]
            }).catch(err => console.error("Discord Send Error:", err.message));
        }

        res.json({ success: true, message: "Match logged successfully", match: newMatch });

    } catch (error) {
        console.error("API Error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ====================================================================
// API 2: สำหรับให้หน้าเว็บ (Dashboard UI) มาดึงข้อมูลไปแสดง
// ====================================================================
app.get('/api/dashboard-data', (req, res) => {
    res.json({
        player: {
            username: "plfelSSmyTe",
            level: 115,
            current_xp: 554.5,
            max_xp: 898
        },
        lootSummary: lootSummary,
        matchHistory: matchHistory
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Farm Report API Server running on port ${PORT}`);
});

/* 
====================================================================
2. ROBLOX LUA SCRIPT (นำโค้ดนี้ใส่ใน Script Executor / Script ในเกม)
====================================================================

local HttpService = game:GetService("HttpService")
local SERVER_URL = "http://localhost:3000/api/log-match" -- หรือ URL ของ Render/Vercel
local SECRET_KEY = "MY_SECRET_TOKEN_123"

local function sendMatchLogToWeb(mapName, gameMode, waveReached, isWin, lootTable)
    local player = game.Players.LocalPlayer
    
    local payload = {
        secret_key = SECRET_KEY,
        username = player.Name,
        level = 115,
        map_name = mapName,
        mode = gameMode,
        wave = waveReached,
        result = isWin and "Win" or "Loss",
        loot = lootTable
    }

    local jsonData = HttpService:JSONEncode(payload)
    
    local success, response = pcall(function()
        return request({
            Url = SERVER_URL,
            Method = "POST",
            Headers = {
                ["Content-Type"] = "application/json"
            },
            Body = jsonData
        })
    end)

    if success then
        print("✅ บันทึกข้อมูลแมตช์เรียบร้อยแล้ว!")
    else
        warn("❌ เกิดข้อผิดพลาดในการส่งข้อมูล: ", response)
    end
end

-- ตัวอย่างการเรียกใช้งานเมื่อฟาร์มจบแมตช์:
sendMatchLogToWeb("Sky Island", "Hard", "20/20", true, {
    { name = "SummerPearls", count = 5075 },
    { name = "XP", count = 50 }
})

*/