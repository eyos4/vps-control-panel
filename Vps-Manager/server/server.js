const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const si = require('systeminformation');
const app = express();
const PORT = 3001;

// Terminal için mevcut çalışma dizinini hafızada tut
let currentDir = process.cwd();

// --- AYARLAR ---
app.use(cors());
app.use(express.json());

// Frontend'deki API_SECRET ile aynı olmalı
const API_SECRET = "gizli-sifreniz-buraya"; 

const authenticate = (req, res, next) => {
    const token = req.headers['authorization'];
    if (token === API_SECRET) {
        next();
    } else {
        res.status(403).json({ error: 'Yetkisiz Erişim!' });
    }
};

// İstatistikler
app.get('/api/stats', authenticate, async (req, res) => {
    try {
        const cpu = await si.currentLoad();
        const mem = await si.mem();
        const disk = await si.fsSize();
        const network = await si.networkStats();
        const rootDisk = disk.find(d => d.mount === '/') || disk[0];

        res.json({
            cpu: cpu.currentLoad,
            ram: (mem.active / mem.total) * 100,
            ramUsed: (mem.active / 1024 / 1024 / 1024).toFixed(1),
            ramTotal: (mem.total / 1024 / 1024 / 1024).toFixed(1),
            disk: rootDisk ? rootDisk.use : 0,
            diskUsed: rootDisk ? (rootDisk.used / 1024 / 1024 / 1024).toFixed(1) : 0,
            diskTotal: rootDisk ? (rootDisk.size / 1024 / 1024 / 1024).toFixed(1) : 0,
            networkUp: network[0] ? (network[0].tx_sec / 1024 / 1024).toFixed(2) : 0,
            networkDown: network[0] ? (network[0].rx_sec / 1024 / 1024).toFixed(2) : 0
        });
    } catch (error) {
        res.status(500).json({ error: 'Veri hatası' });
    }
});

// --- TERMİNAL (LİMİTSİZ & HAFIZALI) ---
app.post('/api/terminal', authenticate, (req, res) => {
    const { cmd } = req.body;
    
    let commandToExec = cmd.trim();

    // "cd" komutu kontrolü (Dizin değiştirme işlemi)
    // "cd.." (bitişik) desteği de eklendi
    if (commandToExec === 'cd' || commandToExec.startsWith('cd ') || commandToExec === 'cd..') {
        
        // Eğer kullanıcı "cd.." yazdıysa bunu "cd .. " olarak düzeltelim
        if (commandToExec === 'cd..') {
            commandToExec = 'cd ..';
        }

        // Mevcut dizinde (currentDir) cd komutunu çalıştır ve başarılı olursa 'pwd' ile yeni yolu al
        exec(`${commandToExec} && pwd`, { cwd: currentDir }, (err, stdout, stderr) => {
            if (err) {
                // cd hatası (klasör yok vs.)
                return res.json({ output: stderr || err.message });
            }
            // Başarılıysa yeni dizini hafızaya kaydet
            currentDir = stdout.trim();
            // cd normalde çıktı vermez, boş dönüyoruz (kullanıcı ls yapınca yeni yeri görür)
            res.json({ output: '' });
        });
        return;
    }

    // Diğer tüm komutları hafızadaki dizinde (currentDir) çalıştır
    exec(cmd, { cwd: currentDir, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
        if (err) {
             return res.json({ output: stderr || err.message });
        }
        res.json({ output: stdout || stderr || "" });
    });
});

app.listen(PORT, () => {
    console.log(`VPS Backend ${PORT} portunda çalışıyor (Full Access - Servisler Kaldırıldı)`);
});
