const socket = io();
const connectBtn = document.getElementById('connect-btn');
const authView = document.getElementById('auth-view');
const termView = document.getElementById('terminal-view');

connectBtn.addEventListener('click', () => {
    const code = document.getElementById('pairing-code').value.toUpperCase();
    socket.emit('request_access', { pairingCode: code, clientName: 'Tablet Remote' });
});

socket.on('access_granted', (data) => {
    authView.classList.add('hidden');
    termView.classList.remove('hidden');
    const term = new Terminal({ fontSize: 14 });
    term.open(document.getElementById('terminal-mount'));
    term.onData(d => socket.emit('terminal_in', d));
    socket.on('terminal_out', d => term.write(d));
});

socket.on('access_denied', (m) => alert(m));

