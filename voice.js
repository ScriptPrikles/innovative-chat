let localStream = null;
let isMuted = false;

document.getElementById('voice-call-btn').addEventListener('click', async () => {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        document.getElementById('voice-chat').classList.remove('hidden');
        console.log('Микрофон активирован');
    } catch (error) {
        alert('Нет доступа к микрофону. Проверьте разрешения браузера.');
    }
});

document.getElementById('mute-btn').addEventListener('click', () => {
    if (!localStream) return;
    isMuted = !isMuted;
    localStream.getAudioTracks()[0].enabled = !isMuted;
    document.getElementById('mute-btn').textContent = isMuted ? '🔊 Микрофон вкл.' : '🔇 Микрофон выкл.';
});

document.getElementById('end-call-btn').addEventListener('click', () => {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    document.getElementById('voice-chat').classList.add('hidden');
});