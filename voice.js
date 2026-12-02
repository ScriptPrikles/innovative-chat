let localStream = null;
let peerConnections = {};
let currentVoiceChannel = null;
let isInVoiceChannel = false;

async function joinVoiceChannel(channelId, channelData) {
    if (isInVoiceChannel) {
        alert('Вы уже в голосовом канале');
        return;
    }
    
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ 
            audio: { 
                echoCancellation: true, 
                noiseSuppression: true,
                autoGainControl: true
            } 
        });
        
        isInVoiceChannel = true;
        currentVoiceChannel = { id: channelId, ...channelData };
        
        document.getElementById('chat-name').textContent = `🔊 ${channelData.name}`;
        
        // Здесь должна быть логика WebRTC для подключения к другим пользователям
        console.log('Подключились к голосовому каналу:', channelData.name);
        
    } catch (error) {
        alert('Не удалось получить доступ к микрофону: ' + error.message);
    }
}

function leaveVoiceChannel() {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    Object.values(peerConnections).forEach(pc => pc.close());
    peerConnections = {};
    
    isInVoiceChannel = false;
    currentVoiceChannel = null;
    
    console.log('Покинули голосовой канал');
}

window.joinVoiceChannel = joinVoiceChannel;
window.leaveVoiceChannel = leaveVoiceChannel;