const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const ngrok = require('ngrok');
const { spawn, exec } = require('child_process');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, '../client')));

const PORT = 4000;
const PAIRING_CODE = crypto.randomBytes(3).toString('hex').toUpperCase();

let activeShell = null;

// 強制彈出 Windows 授權視窗 (由 Windows WScript 提供)
function requireHostApproval(clientName) {
    return new Promise((resolve) => {
        const script = `$wshell = New-Object -ComObject Wscript.Shell; $wshell.Popup('遠端連線請求: ${clientName}。是否允許存取？', 60, 'SSH Studio 安全驗證', 4 + 32)`;
        exec(`powershell -NoProfile -Command "${script}"`, (error, stdout) => {
            resolve(stdout.trim() === '6'); // 6 代表使用者按了 Yes
        });
    });
}

io.on('connection', (socket) => {
    socket.on('request_access', async (data) => {
        if (data.pairingCode !== PAIRING_CODE) {
            return socket.emit('access_denied', '配對碼錯誤。');
        }

        const isApproved = await requireHostApproval(data.clientName);
        if (!isApproved) return socket.emit('access_denied', '主機已拒絕連線。');

        socket.emit('access_granted', { deviceId: 'PC-REMOTE' });
        startSecureSession(socket);
    });
});

function startSecureSession(socket) {
    if (activeShell) activeShell.kill();
    activeShell = spawn('powershell.exe', ['-NoLogo'], { env: process.env, cwd: process.env.USERPROFILE });
    activeShell.stdout.on('data', (d) => socket.emit('terminal_out', d.toString()));
    socket.on('terminal_in', (d) => activeShell.stdin.write(d));
}

async function bootstrap() {
    server.listen(PORT, async () => {
        const url = await ngrok.connect({ addr: PORT, region: 'us' });
        console.log(`=== SSH Studio Remote 已啟動 ===`);
        console.log(`配對碼: ${PAIRING_CODE}`);
        console.log(`公開網址: ${url}`);
        console.log(`請在平板瀏覽器輸入上述網址。`);
    });
}
bootstrap();
