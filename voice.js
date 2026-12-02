// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
let localStream = null;
let peerConnection = null;
let currentCallId = null;
let currentCallPartnerId = null;
let isMuted = false;
let isInCall = false;
let callListener = null; // подписка на Firestore
let incomingCallListener = null;

const rtcConfig = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

// ===== ЭЛЕМЕНТЫ UI =====
const voiceChatPanel = document.getElementById('voice-chat');
const callStatusText = document.getElementById('call-status-text');
const remoteAudio = document.getElementById('remote-audio');
const incomingCallPanel = document.getElementById('incoming-call');

// ===== КНОПКИ =====
document.getElementById('voice-call-btn').addEventListener('click', startOutgoingCall);
document.getElementById('mute-btn').addEventListener('click', toggleMute);
document.getElementById('end-call-btn').addEventListener('click', endCall);
document.getElementById('accept-call-btn').addEventListener('click', acceptCall);
document.getElementById('reject-call-btn').addEventListener('click', rejectCall);

// ===== СЛУШАТЬ ВХОДЯЩИЕ ЗВОНКИ =====
function listenForIncomingCalls() {
    if (!currentUser) return;
    
    // Отменяем предыдущую подписку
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
            const callData = callDoc.data();
            
            // Показываем панель входящего звонка
            document.getElementById('caller-name').textContent = callData.callerName || 'Неизвестный';
            document.getElementById('caller-avatar').src = callData.callerPhoto || `https://ui-avatars.com/api/?name=${callData.callerName}&background=667eea&color=fff`;
            incomingCallPanel.classList.remove('hidden');
            
            // Сохраняем ID звонка для принятия
            incomingCallPanel.dataset.callId = callDoc.id;
            incomingCallPanel.dataset.callerId = callData.callerId;
        });
}

// ===== ИСХОДЯЩИЙ ЗВОНОК =====
async function startOutgoingCall() {
    if (!currentChatId || !currentUser) {
        alert('Сначала выберите друга для звонка');
        return;
    }
    if (isInCall) {
        alert('Вы уже в звонке');
        return;
    }
    
    const partnerId = currentChatId.split('_').find(id => id !== currentUser.uid);
    if (!partnerId) return;
    
    try {
        // Получаем доступ к микрофону
        localStream = await navigator.mediaDevices.getUserMedia({ 
            audio: { 
                echoCancellation: true, 
                noiseSuppression: true,
                autoGainControl: true
            } 
        });
        
        isInCall = true;
        currentCallPartnerId = partnerId;
        voiceChatPanel.classList.remove('hidden');
        callStatusText.textContent = 'Вызов...';
        
        // Создаём ID звонка
        currentCallId = db.collection('calls').doc().id;
        
        // Создаём RTCPeerConnection
        peerConnection = new RTCPeerConnection(rtcConfig);
        
        // Добавляем локальный аудио-трек
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        // Слушаем ICE candidates и сохраняем в Firestore
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                db.collection('calls').doc(currentCallId).collection('iceCandidates')
                    .add({
                        candidate: event.candidate.toJSON(),
                        sender: currentUser.uid,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
            }
        };
        
        // Когда удалённый трек добавлен — воспроизводим
        peerConnection.ontrack = (event) => {
            remoteAudio.srcObject = event.streams[0];
            callStatusText.textContent = 'Разговор идёт';
        };
        
        // Создаём SDP offer
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        
        // Сохраняем звонок в Firestore
        await db.collection('calls').doc(currentCallId).set({
            callerId: currentUser.uid,
            callerName: currentUser.displayName || currentUser.email,
            callerPhoto: currentUser.photoURL,
            calleeId: partnerId,
            status: 'ringing',
            offer: {
                type: offer.type,
                sdp: offer.sdp
            },
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Слушаем ответ от собеседника
        listenForCallAnswer();
        // Слушаем ICE candidates от собеседника
        listenForRemoteIceCandidates();
        
    } catch (error) {
        console.error('Ошибка звонка:', error);
        alert('Не удалось начать звонок: ' + error.message);
        endCall();
    }
}

// ===== СЛУШАТЬ ОТВЕТ =====
function listenForCallAnswer() {
    if (!currentCallId) return;
    
    callListener = db.collection('calls').doc(currentCallId).onSnapshot(async (doc) => {
        if (!doc.exists) return;
        const data = doc.data();
        
        if (data.status === 'accepted' && data.answer && !peerConnection.currentRemoteDescription) {
            callStatusText.textContent = 'Соединение...';
            await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
        } else if (data.status === 'rejected' || data.status === 'ended') {
            callStatusText.textContent = data.status === 'rejected' ? 'Отклонён' : 'Завершён';
            setTimeout(() => endCall(), 2000);
        }
    });
}

// ===== ПРИНЯТЬ ВХОДЯЩИЙ ЗВОНОК =====
async function acceptCall() {
    const callId = incomingCallPanel.dataset.callId;
    const callerId = incomingCallPanel.dataset.callerId;
    
    if (!callId || !callerId) return;
    
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ 
            audio: { 
                echoCancellation: true, 
                noiseSuppression: true,
                autoGainControl: true
            } 
        });
        
        isInCall = true;
        currentCallId = callId;
        currentCallPartnerId = callerId;
        incomingCallPanel.classList.add('hidden');
        voiceChatPanel.classList.remove('hidden');
        callStatusText.textContent = 'Соединение...';
        
        // Получаем offer из документа звонка
        const callDoc = await db.collection('calls').doc(callId).get();
        const callData = callDoc.data();
        
        // Создаём RTCPeerConnection
        peerConnection = new RTCPeerConnection(rtcConfig);
        
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
        
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                db.collection('calls').doc(callId).collection('iceCandidates')
                    .add({
                        candidate: event.candidate.toJSON(),
                        sender: currentUser.uid,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
            }
        };
        
        peerConnection.ontrack = (event) => {
            remoteAudio.srcObject = event.streams[0];
            callStatusText.textContent = 'Разговор идёт';
        };
        
        // Устанавливаем remote description (offer от звонящего)
        await peerConnection.setRemoteDescription(new RTCSessionDescription(callData.offer));
        
        // Создаём answer
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        
        // Сохраняем answer и меняем статус
        await db.collection('calls').doc(callId).update({
            status: 'accepted',
            answer: {
                type: answer.type,
                sdp: answer.sdp
            }
        });
        
        // Слушаем ICE candidates
        listenForRemoteIceCandidates();
        
    } catch (error) {
        console.error('Ошибка принятия звонка:', error);
        alert('Не удалось принять звонок');
        endCall();
    }
}

// ===== ОТКЛОНИТЬ ЗВОНОК =====
function rejectCall() {
    const callId = incomingCallPanel.dataset.callId;
    if (callId) {
        db.collection('calls').doc(callId).update({ status: 'rejected' });
    }
    incomingCallPanel.classList.add('hidden');
}

// ===== СЛУШАТЬ ICE CANDIDATES ОТ СОБЕСЕДНИКА =====
function listenForRemoteIceCandidates() {
    if (!currentCallId) return;
    
    db.collection('calls').doc(currentCallId).collection('iceCandidates')
        .where('sender', '!=', currentUser.uid)
        .onSnapshot((snapshot) => {
            snapshot.docChanges().forEach(async (change) => {
                if (change.type === 'added') {
                    const candidate = change.doc.data().candidate;
                    try {
                        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
                    } catch (e) {
                        console.error('Ошибка добавления ICE candidate:', e);
                    }
                }
            });
        });
}

// ===== ВЫКЛ/ВКЛ МИКРОФОН =====
function toggleMute() {
    if (!localStream) return;
    isMuted = !isMuted;
    localStream.getAudioTracks()[0].enabled = !isMuted;
    document.getElementById('mute-btn').textContent = isMuted ? '🔊 Микрофон вкл.' : '🔇 Микрофон выкл.';
}

// ===== ЗАВЕРШИТЬ ЗВОНОК =====
function endCall() {
    // Останавливаем треки
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    // Закрываем соединение
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    
    // Обновляем статус в Firestore
    if (currentCallId) {
        db.collection('calls').doc(currentCallId).update({ 
            status: 'ended',
            endedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(() => {});
        
        // Отменяем подписки
        if (callListener) {
            callListener();
            callListener = null;
        }
    }
    
    // Сбрасываем UI
    remoteAudio.srcObject = null;
    voiceChatPanel.classList.add('hidden');
    incomingCallPanel.classList.add('hidden');
    isInCall = false;
    currentCallId = null;
    currentCallPartnerId = null;
    isMuted = false;
    
    console.log('📞 Звонок завершён');
}

// Экспортируем функцию для вызова из auth.js после входа
window.startListeningForCalls = listenForIncomingCalls;