// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
let localStream = null;
let screenStream = null;
let peerConnection = null;
let currentCallId = null;
let currentCallPartnerId = null;
let currentCallType = 'audio'; // 'audio' или 'video'
let isMuted = false;
let isVideoOff = false;
let isScreenSharing = false;
let isInCall = false;
let callTimerInterval = null;
let callStartTime = null;

let callListener = null;
let incomingCallListener = null;
let iceListener = null;

const rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
    ]
};

// ===== ЭЛЕМЕНТЫ UI =====
const activeCallPanel = document.getElementById('active-call-panel');
const incomingCallPanel = document.getElementById('incoming-call-panel');
const callStatusText = document.getElementById('call-status-text');
const callTimer = document.getElementById('call-timer');
const remoteAudio = document.getElementById('remote-audio');
const remoteVideo = document.getElementById('remote-video');
const localVideo = document.getElementById('local-video');
const videoArea = document.getElementById('video-area');
const screenShareIndicator = document.getElementById('screen-share-indicator');

// ===== КНОПКИ =====
document.getElementById('mute-call-btn').addEventListener('click', toggleMute);
document.getElementById('video-toggle-btn').addEventListener('click', toggleVideo);
document.getElementById('screen-share-btn').addEventListener('click', toggleScreenShare);
document.getElementById('switch-camera-btn').addEventListener('click', switchCamera);
document.getElementById('end-call-btn').addEventListener('click', endCall);
document.getElementById('accept-call-btn').addEventListener('click', acceptCall);
document.getElementById('reject-call-btn').addEventListener('click', rejectCall);

// ===== НАЧАТЬ ЗВОНОК =====
async function startCall(friendId, friendData, type = 'audio') {
    if (isInCall) {
        alert('Вы уже в звонке');
        return;
    }
    
    currentCallType = type;
    
    try {
        // Запрашиваем медиа
        const constraints = {
            audio: { 
                echoCancellation: true, 
                noiseSuppression: true,
                autoGainControl: true
            }
        };
        
        if (type === 'video') {
            constraints.video = { 
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user'
            };
        }
        
        localStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        isInCall = true;
        currentCallPartnerId = friendId;
        
        // Показываем локальное видео если видеозвонок
        if (type === 'video') {
            localVideo.srcObject = localStream;
            localVideo.classList.remove('hidden');
            videoArea.classList.remove('hidden');
            activeCallPanel.classList.add('video-mode');
            document.getElementById('video-toggle-btn').classList.remove('hidden');
            document.getElementById('screen-share-btn').classList.remove('hidden');
            document.getElementById('switch-camera-btn').classList.remove('hidden');
        } else {
            videoArea.classList.add('hidden');
            activeCallPanel.classList.remove('video-mode');
            document.getElementById('video-toggle-btn').classList.add('hidden');
            document.getElementById('screen-share-btn').classList.add('hidden');
            document.getElementById('switch-camera-btn').classList.add('hidden');
        }
        
        // UI
        document.getElementById('call-partner-name').textContent = friendData.username;
        document.getElementById('call-partner-avatar').src = friendData.photoURL || `https://ui-avatars.com/api/?name=${friendData.username}&background=5865f2&color=fff`;
        callStatusText.textContent = type === 'video' ? 'Видеовызов...' : 'Вызов...';
        activeCallPanel.classList.remove('hidden');
        
        // Создаём RTCPeerConnection
        peerConnection = new RTCPeerConnection(rtcConfig);
        
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        peerConnection.onicecandidate = (event) => {
            if (event.candidate && currentCallId) {
                db.collection('calls').doc(currentCallId).collection('iceCandidates').add({
                    candidate: event.candidate.toJSON(),
                    sender: currentUser.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        };
        
        peerConnection.ontrack = (event) => {
            const stream = event.streams[0];
            if (stream.getVideoTracks().length > 0) {
                remoteVideo.srcObject = stream;
                remoteVideo.classList.remove('hidden');
                remoteAudio.classList.add('hidden');
            } else {
                remoteAudio.srcObject = stream;
                remoteAudio.classList.remove('hidden');
                remoteVideo.classList.add('hidden');
            }
            callStatusText.textContent = currentCallType === 'video' ? 'Видеоразговор' : 'Разговор идёт';
            startCallTimer();
        };
        
        // Создаём ID звонка
        currentCallId = db.collection('calls').doc().id;
        
        const offer = await peerConnection.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: type === 'video'
        });
        await peerConnection.setLocalDescription(offer);
        
        await db.collection('calls').doc(currentCallId).set({
            callerId: currentUser.uid,
            callerName: currentUserData.username,
            callerPhoto: currentUserData.photoURL,
            calleeId: friendId,
            calleeName: friendData.username,
            calleePhoto: friendData.photoURL,
            callType: type,
            status: 'ringing',
            offer: { type: offer.type, sdp: offer.sdp },
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        listenForAnswer();
        listenForRemoteIce();
        
    } catch (error) {
        console.error('Ошибка звонка:', error);
        if (error.name === 'NotAllowedError') {
            alert('Доступ к камере/микрофону запрещён. Проверьте разрешения браузера.');
        } else {
            alert('Не удалось начать звонок: ' + error.message);
        }
        endCall();
    }
}

// ===== СЛУШАТЬ ОТВЕТ =====
function listenForAnswer() {
    if (!currentCallId) return;
    
    callListener = db.collection('calls').doc(currentCallId).onSnapshot(async (doc) => {
        if (!doc.exists) return;
        const data = doc.data();
        
        if (data.status === 'accepted' && data.answer && !peerConnection.currentRemoteDescription) {
            callStatusText.textContent = 'Соединение...';
            await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
        } else if (data.status === 'rejected') {
            callStatusText.textContent = 'Отклонён';
            setTimeout(() => endCall(), 1500);
        } else if (data.status === 'ended') {
            callStatusText.textContent = 'Завершён собеседником';
            setTimeout(() => endCall(), 1500);
        }
    });
}

// ===== СЛУШАТЬ ICE =====
function listenForRemoteIce() {
    if (!currentCallId) return;
    
    iceListener = db.collection('calls').doc(currentCallId).collection('iceCandidates')
        .where('sender', '!=', currentUser.uid)
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach(async (change) => {
                if (change.type === 'added') {
                    try {
                        await peerConnection.addIceCandidate(new RTCIceCandidate(change.doc.data().candidate));
                    } catch (e) {
                        console.error('ICE error:', e);
                    }
                }
            });
        });
}

// ===== СЛУШАТЬ ВХОДЯЩИЕ =====
function startListeningForCalls() {
    if (!currentUser) return;
    
    if (incomingCallListener) incomingCallListener();
    
    incomingCallListener = db.collection('calls')
        .where('calleeId', '==', currentUser.uid)
        .where('status', '==', 'ringing')
        .onSnapshot((snapshot) => {
            if (snapshot.empty) {
                incomingCallPanel.classList.add('hidden');
                return;
            }
            
            const callDoc = snapshot.docs[0];
            const data = callDoc.data();
            
            document.getElementById('incoming-name').textContent = data.callerName;
            document.getElementById('incoming-avatar').src = data.callerPhoto || `https://ui-avatars.com/api/?name=${data.callerName}&background=5865f2&color=fff`;
            document.getElementById('incoming-call-type').textContent = 
                data.callType === 'video' ? '📹 Входящий видеозвонок...' : '📞 Входящий звонок...';
            
            incomingCallPanel.dataset.callId = callDoc.id;
            incomingCallPanel.dataset.callerId = data.callerId;
            incomingCallPanel.dataset.callerName = data.callerName;
            incomingCallPanel.dataset.callerPhoto = data.callerPhoto || '';
            incomingCallPanel.dataset.callType = data.callType || 'audio';
            incomingCallPanel.classList.remove('hidden');
        });
}

// ===== ПРИНЯТЬ ЗВОНОК =====
async function acceptCall() {
    const callId = incomingCallPanel.dataset.callId;
    const callerId = incomingCallPanel.dataset.callerId;
    const callerName = incomingCallPanel.dataset.callerName;
    const callerPhoto = incomingCallPanel.dataset.callerPhoto;
    const callType = incomingCallPanel.dataset.callType || 'audio';
    
    if (!callId) return;
    
    currentCallType = callType;
    
    try {
        const constraints = {
            audio: { 
                echoCancellation: true, 
                noiseSuppression: true,
                autoGainControl: true
            }
        };
        
        if (callType === 'video') {
            constraints.video = { 
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user'
            };
        }
        
        localStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        isInCall = true;
        currentCallId = callId;
        currentCallPartnerId = callerId;
        
        incomingCallPanel.classList.add('hidden');
        
        document.getElementById('call-partner-name').textContent = callerName;
        document.getElementById('call-partner-avatar').src = callerPhoto || `https://ui-avatars.com/api/?name=${callerName}&background=5865f2&color=fff`;
        callStatusText.textContent = 'Соединение...';
        activeCallPanel.classList.remove('hidden');
        
        if (callType === 'video') {
            localVideo.srcObject = localStream;
            videoArea.classList.remove('hidden');
            activeCallPanel.classList.add('video-mode');
            document.getElementById('video-toggle-btn').classList.remove('hidden');
            document.getElementById('screen-share-btn').classList.remove('hidden');
            document.getElementById('switch-camera-btn').classList.remove('hidden');
        } else {
            videoArea.classList.add('hidden');
            activeCallPanel.classList.remove('video-mode');
            document.getElementById('video-toggle-btn').classList.add('hidden');
            document.getElementById('screen-share-btn').classList.add('hidden');
            document.getElementById('switch-camera-btn').classList.add('hidden');
        }
        
        const callDoc = await db.collection('calls').doc(callId).get();
        const callData = callDoc.data();
        
        peerConnection = new RTCPeerConnection(rtcConfig);
        
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                db.collection('calls').doc(callId).collection('iceCandidates').add({
                    candidate: event.candidate.toJSON(),
                    sender: currentUser.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        };
        
        peerConnection.ontrack = (event) => {
            const stream = event.streams[0];
            if (stream.getVideoTracks().length > 0) {
                remoteVideo.srcObject = stream;
                remoteVideo.classList.remove('hidden');
                remoteAudio.classList.add('hidden');
            } else {
                remoteAudio.srcObject = stream;
                remoteAudio.classList.remove('hidden');
                remoteVideo.classList.add('hidden');
            }
            callStatusText.textContent = callType === 'video' ? 'Видеоразговор' : 'Разговор идёт';
            startCallTimer();
        };
        
        await peerConnection.setRemoteDescription(new RTCSessionDescription(callData.offer));
        
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        
        await db.collection('calls').doc(callId).update({
            status: 'accepted',
            answer: { type: answer.type, sdp: answer.sdp }
        });
        
        listenForRemoteIce();
        
    } catch (error) {
        console.error('Ошибка принятия звонка:', error);
        endCall();
    }
}

// ===== ОТКЛОНИТЬ =====
function rejectCall() {
    const callId = incomingCallPanel.dataset.callId;
    if (callId) {
        db.collection('calls').doc(callId).update({ status: 'rejected' });
    }
    incomingCallPanel.classList.add('hidden');
}

// ===== ВЫКЛ/ВКЛ МИКРОФОН =====
function toggleMute() {
    if (!localStream) return;
    isMuted = !isMuted;
    localStream.getAudioTracks().forEach(track => track.enabled = !isMuted);
    
    const btn = document.getElementById('mute-call-btn');
    btn.innerHTML = isMuted ? '<i class="fas fa-microphone-slash"></i>' : '<i class="fas fa-microphone"></i>';
    btn.classList.toggle('muted', isMuted);
    btn.title = isMuted ? 'Включить микрофон' : 'Выключить микрофон';
}

// ===== ВЫКЛ/ВКЛ КАМЕРУ =====
function toggleVideo() {
    if (!localStream) return;
    isVideoOff = !isVideoOff;
    localStream.getVideoTracks().forEach(track => track.enabled = !isVideoOff);
    
    const btn = document.getElementById('video-toggle-btn');
    btn.innerHTML = isVideoOff ? '<i class="fas fa-video-slash"></i>' : '<i class="fas fa-video"></i>';
    btn.classList.toggle('muted', isVideoOff);
    btn.title = isVideoOff ? 'Включить камеру' : 'Выключить камеру';
    
    localVideo.style.opacity = isVideoOff ? '0.3' : '1';
}

// ===== ДЕМОНСТРАЦИЯ ЭКРАНА =====
async function toggleScreenShare() {
    if (!isInCall || !peerConnection) return;
    
    try {
        if (!isScreenSharing) {
            // Начинаем демонстрацию
            screenStream = await navigator.mediaDevices.getDisplayMedia({ 
                video: { 
                    cursor: 'always',
                    displaySurface: 'monitor'
                },
                audio: true
            });
            
            isScreenSharing = true;
            
            // Заменяем видео-трек в peer connection
            const videoTrack = screenStream.getVideoTracks()[0];
            const sender = peerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
            
            if (sender) {
                await sender.replaceTrack(videoTrack);
            }
            
            // Показываем свой экран локально
            localVideo.srcObject = screenStream;
            screenShareIndicator.classList.remove('hidden');
            
            const btn = document.getElementById('screen-share-btn');
            btn.classList.add('active');
            btn.title = 'Остановить демонстрацию';
            
            // Если пользователь нажал "Остановить" в браузере
            videoTrack.onended = () => {
                stopScreenShare();
            };
            
        } else {
            stopScreenShare();
        }
        
    } catch (error) {
        console.error('Ошибка демонстрации экрана:', error);
        if (error.name !== 'NotAllowedError') {
            alert('Не удалось начать демонстрацию: ' + error.message);
        }
    }
}

function stopScreenShare() {
    if (screenStream) {
        screenStream.getTracks().forEach(track => track.stop());
        screenStream = null;
    }
    
    // Возвращаем камеру
    if (localStream && peerConnection) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
            const sender = peerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
            if (sender) {
                sender.replaceTrack(videoTrack);
            }
            localVideo.srcObject = localStream;
        }
    }
    
    isScreenSharing = false;
    screenShareIndicator.classList.add('hidden');
    
    const btn = document.getElementById('screen-share-btn');
    btn.classList.remove('active');
    btn.title = 'Демонстрация экрана';
}

// ===== ПЕРЕКЛЮЧИТЬ КАМЕРУ =====
async function switchCamera() {
    if (!localStream || currentCallType !== 'video') return;
    
    try {
        const currentTrack = localStream.getVideoTracks()[0];
        const currentFacing = currentTrack.getSettings().facingMode || 'user';
        const newFacing = currentFacing === 'user' ? 'environment' : 'user';
        
        const newStream = await navigator.mediaDevices.getUserMedia({
            video: { 
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: newFacing
            },
            audio: false
        });
        
        const newVideoTrack = newStream.getVideoTracks()[0];
        
        // Заменяем трек в peer connection
        const sender = peerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
        if (sender) {
            await sender.replaceTrack(newVideoTrack);
        }
        
        // Останавливаем старый трек
        currentTrack.stop();
        
        // Заменяем трек в локальном стриме
        localStream.removeTrack(currentTrack);
        localStream.addTrack(newVideoTrack);
        
        localVideo.srcObject = localStream;
        
    } catch (error) {
        console.error('Ошибка переключения камеры:', error);
        alert('Не удалось переключить камеру');
    }
}

// ===== ТАЙМЕР ЗВОНКА =====
function startCallTimer() {
    callStartTime = Date.now();
    if (callTimerInterval) clearInterval(callTimerInterval);
    
    callTimerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
        const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
        const seconds = (elapsed % 60).toString().padStart(2, '0');
        callTimer.textContent = `${minutes}:${seconds}`;
    }, 1000);
}

function stopCallTimer() {
    if (callTimerInterval) {
        clearInterval(callTimerInterval);
        callTimerInterval = null;
    }
    callTimer.textContent = '00:00';
}

// ===== ЗАВЕРШИТЬ ЗВОНОК =====
function endCall() {
    // Останавливаем все треки
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    if (screenStream) {
        screenStream.getTracks().forEach(track => track.stop());
        screenStream = null;
    }
    
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    
    if (currentCallId) {
        db.collection('calls').doc(currentCallId).update({ 
            status: 'ended',
            endedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(() => {});
    }
    
    if (callListener) { callListener(); callListener = null; }
    if (iceListener) { iceListener(); iceListener = null; }
    
    remoteAudio.srcObject = null;
    remoteVideo.srcObject = null;
    localVideo.srcObject = null;
    
    activeCallPanel.classList.add('hidden');
    activeCallPanel.classList.remove('video-mode');
    incomingCallPanel.classList.add('hidden');
    
    videoArea.classList.add('hidden');
    screenShareIndicator.classList.add('hidden');
    
    stopCallTimer();
    
    isInCall = false;
    currentCallId = null;
    currentCallPartnerId = null;
    currentCallType = 'audio';
    isMuted = false;
    isVideoOff = false;
    isScreenSharing = false;
    
    // Сброс UI кнопок
    document.getElementById('mute-call-btn').innerHTML = '<i class="fas fa-microphone"></i>';
    document.getElementById('mute-call-btn').classList.remove('muted');
    document.getElementById('video-toggle-btn').innerHTML = '<i class="fas fa-video"></i>';
    document.getElementById('video-toggle-btn').classList.remove('muted');
    document.getElementById('screen-share-btn').classList.remove('active');
    
    console.log('📞 Звонок завершён');
}

// ===== ЭКСПОРТ =====
window.startCall = startCall;
window.startListeningForCalls = startListeningForCalls;