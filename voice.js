let localStream = null;
let peerConnection = null;
let isMuted = false;

const voiceConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' }
    ]
};

document.getElementById('voice-call-btn').addEventListener('click', startVoiceCall);
document.getElementById('mute-btn').addEventListener('click', toggleMute);
document.getElementById('end-call-btn').addEventListener('click', endVoiceCall);

async function startVoiceCall() {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        document.getElementById('voice-chat').classList.remove('hidden');
        
        // Здесь должна быть логика WebRTC для установки соединения
        // Это упрощенная версия для демонстрации
        console.log('Голосовой чат запущен');
        
    } catch (error) {
        console.error('Ошибка доступа к микрофону:', error);
        alert('Не удалось получить доступ к микрофону');
    }
}

function toggleMute() {
    if (!localStream) return;
    
    isMuted = !isMuted;
    localStream.getAudioTracks()[0].enabled = !isMuted;
    
    document.getElementById('mute-btn').textContent = isMuted ? '🔊 Вкл. микрофон' : '🔇 Выкл. микрофон';
}

function endVoiceCall() {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    document.getElementById('voice-chat').classList.add('hidden');
    console.log('Голосовой чат завершен');
}