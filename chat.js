// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
let currentChannelId = null;
let currentChannelType = null;
let currentServerId = null;
let currentChatPartner = null;
let messagesListener = null;
let channelsListener = null;
let typingTimeout = null;

// ===== ОБРАБОТЧИКИ КНОПОК UI =====
document.getElementById('home-btn').addEventListener('click', () => showHome());

document.getElementById('add-server-btn').addEventListener('click', () => {
    document.getElementById('create-server-modal').classList.remove('hidden');
});

document.getElementById('confirm-create-server').addEventListener('click', createServer);

document.getElementById('close-create-server').addEventListener('click', () => {
    document.getElementById('create-server-modal').classList.add('hidden');
});

document.getElementById('add-friend-btn').addEventListener('click', () => {
    document.getElementById('add-friend-modal').classList.remove('hidden');
});

document.getElementById('close-add-friend').addEventListener('click', () => {
    document.getElementById('add-friend-modal').classList.add('hidden');
});

document.getElementById('confirm-add-friend').addEventListener('click', addFriend);

document.getElementById('message-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
    handleTyping();
});

document.getElementById('toggle-members-btn').addEventListener('click', () => {
    document.getElementById('members-panel').classList.toggle('hidden');
});

// Кнопки звонков в шапке чата
document.getElementById('audio-call-btn').addEventListener('click', () => {
    if (currentChatPartner && window.startCall) {
        window.startCall(currentChatPartner.id, currentChatPartner, 'audio');
    }
});

document.getElementById('video-call-btn').addEventListener('click', () => {
    if (currentChatPartner && window.startCall) {
        window.startCall(currentChatPartner.id, currentChatPartner, 'video');
    }
});

// ===== СЕРВЕРЫ =====
async function createServer() {
    const name = document.getElementById('server-name-input').value.trim();
    const icon = document.getElementById('server-icon-input').value.trim();
    
    if (!name) {
        alert('Введите название сервера');
        return;
    }
    
    try {
        const serverRef = await db.collection('servers').add({
            name: name,
            icon: icon || null,
            ownerId: currentUser.uid,
            members: [currentUser.uid],
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        await db.collection('servers').doc(serverRef.id).collection('channels').add({
            name: 'общий',
            type: 'text',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        await db.collection('users').doc(currentUser.uid).update({
            servers: firebase.firestore.FieldValue.arrayUnion(serverRef.id)
        });
        
        document.getElementById('server-name-input').value = '';
        document.getElementById('server-icon-input').value = '';
        document.getElementById('create-server-modal').classList.add('hidden');
        
        loadServers();
        
    } catch (error) {
        alert('Ошибка создания сервера: ' + error.message);
    }
}

async function loadServers() {
    if (!currentUser) return;
    
    const userDoc = await db.collection('users').doc(currentUser.uid).get();
    const servers = userDoc.data().servers || [];
    
    const serversList = document.getElementById('servers-list');
    serversList.innerHTML = '';
    
    for (const serverId of servers) {
        const serverDoc = await db.collection('servers').doc(serverId).get();
        if (!serverDoc.exists) continue;
        
        const server = serverDoc.data();
        const serverEl = document.createElement('div');
        serverEl.className = 'server-icon';
        serverEl.title = server.name;
        
        if (server.icon) {
            serverEl.innerHTML = `<img src="${server.icon}">`;
        } else {
            serverEl.innerHTML = server.name.charAt(0).toUpperCase();
        }
        
        serverEl.addEventListener('click', (e) => selectServer(serverId, server));
        serversList.appendChild(serverEl);
    }
}

async function selectServer(serverId, serverData) {
    currentServerId = serverId;
    
    document.querySelectorAll('.server-icon').forEach(el => el.classList.remove('active'));
    event.currentTarget.classList.add('active');
    
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById('server-tab').classList.add('active');
    
    document.getElementById('sidebar-title').textContent = serverData.name;
    document.getElementById('server-settings-btn').classList.remove('hidden');
    
    loadChannels(serverId);
}

async function loadChannels(serverId) {
    if (channelsListener) channelsListener();
    
    channelsListener = db.collection('servers').doc(serverId).collection('channels')
        .onSnapshot((snapshot) => {
            const textList = document.getElementById('text-channels-list');
            const voiceList = document.getElementById('voice-channels-list');
            textList.innerHTML = '';
            voiceList.innerHTML = '';
            
            snapshot.forEach(doc => {
                const channel = doc.data();
                const channelEl = document.createElement('div');
                channelEl.className = 'channel-item';
                
                if (channel.type === 'text') {
                    channelEl.innerHTML = `<i class="fas fa-hashtag"></i><span>${channel.name}</span>`;
                    channelEl.addEventListener('click', (e) => selectChannel(doc.id, channel, 'text'));
                    textList.appendChild(channelEl);
                } else {
                    channelEl.innerHTML = `<i class="fas fa-volume-up"></i><span>${channel.name}</span>`;
                    channelEl.addEventListener('click', (e) => {
                        if (window.joinVoiceChannel) window.joinVoiceChannel(doc.id, channel);
                    });
                    voiceList.appendChild(channelEl);
                }
            });
        });
}

async function selectChannel(channelId, channelData, type) {
    currentChannelId = channelId;
    currentChannelType = type;
    
    document.querySelectorAll('.channel-item').forEach(el => el.classList.remove('active'));
    event.currentTarget.classList.add('active');
    
    document.getElementById('chat-name').textContent = channelData.name;
    document.getElementById('chat-icon').className = type === 'text' ? 'fas fa-hashtag' : 'fas fa-volume-up';
    
    // Скрываем кнопки звонков в каналах сервера
    document.getElementById('audio-call-btn').classList.add('hidden');
    document.getElementById('video-call-btn').classList.add('hidden');
    
    loadMessages();
}

// ===== ЛИЧНЫЕ СООБЩЕНИЯ =====
function showHome() {
    currentServerId = null;
    currentChannelId = null;
    currentChatPartner = null;
    
    document.querySelectorAll('.server-icon').forEach(el => el.classList.remove('active'));
    document.getElementById('home-btn').classList.add('active');
    
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById('dm-tab').classList.add('active');
    
    document.getElementById('sidebar-title').textContent = 'Личные сообщения';
    document.getElementById('server-settings-btn').classList.add('hidden');
    document.getElementById('chat-name').textContent = 'Выберите друга';
    
    // Скрываем кнопки звонков
    document.getElementById('audio-call-btn').classList.add('hidden');
    document.getElementById('video-call-btn').classList.add('hidden');
    
    if (window.loadFriends) window.loadFriends();
}

async function addFriend() {
    const username = document.getElementById('add-friend-username').value.trim();
    
    if (!username) {
        alert('Введите никнейм друга');
        return;
    }
    
    try {
        const usersSnapshot = await db.collection('users').where('username', '==', username).get();
        
        if (usersSnapshot.empty) {
            alert('Пользователь не найден');
            return;
        }
        
        const friendDoc = usersSnapshot.docs[0];
        const friendId = friendDoc.id;
        
        if (friendId === currentUser.uid) {
            alert('Нельзя добавить себя');
            return;
        }
        
        await db.collection('users').doc(currentUser.uid).update({
            friends: firebase.firestore.FieldValue.arrayUnion(friendId)
        });
        
        await db.collection('users').doc(friendId).update({
            friends: firebase.firestore.FieldValue.arrayUnion(currentUser.uid)
        });
        
        document.getElementById('add-friend-username').value = '';
        document.getElementById('add-friend-modal').classList.add('hidden');
        
        alert('Друг добавлен!');
        if (window.loadFriends) window.loadFriends();
        
    } catch (error) {
        alert('Ошибка добавления друга: ' + error.message);
    }
}

async function loadFriends() {
    if (!currentUser) return;
    
    const userDoc = await db.collection('users').doc(currentUser.uid).get();
    const friends = userDoc.data().friends || [];
    
    const friendsList = document.getElementById('friends-list');
    friendsList.innerHTML = '';
    
    if (friends.length === 0) {
        friendsList.innerHTML = '<p style="color:var(--text-muted);padding:16px;text-align:center;">Нет друзей</p>';
        return;
    }
    
    for (const friendId of friends) {
        const friendDoc = await db.collection('users').doc(friendId).get();
        if (!friendDoc.exists) continue;
        
        const friend = friendDoc.data();
        const friendEl = document.createElement('div');
        friendEl.className = 'friend-item';
        
        const avatar = friend.photoURL || `https://ui-avatars.com/api/?name=${friend.username}&background=5865f2&color=fff`;
        
        friendEl.innerHTML = `
            <div style="position:relative;">
                <img src="${avatar}" class="avatar-small">
                <div class="user-status-indicator ${friend.status || 'offline'}"></div>
            </div>
            <div class="user-info-small">
                <div class="username">${friend.username}</div>
                <div class="custom-status">${friend.customStatus || ''}</div>
            </div>
            <div class="friend-actions">
                <button class="friend-call-btn" title="Аудиозвонок">
                    <i class="fas fa-phone"></i>
                </button>
                <button class="friend-video-btn" title="Видеозвонок">
                    <i class="fas fa-video"></i>
                </button>
            </div>
        `;
        
        friendEl.addEventListener('click', (e) => {
            if (!e.target.closest('.friend-call-btn') && !e.target.closest('.friend-video-btn')) {
                openDM(friendId, friend);
            }
        });
        
        friendEl.querySelector('.friend-call-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            if (window.startCall) window.startCall(friendId, friend, 'audio');
        });
        
        friendEl.querySelector('.friend-video-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            if (window.startCall) window.startCall(friendId, friend, 'video');
        });
        
        friendsList.appendChild(friendEl);
    }
}

async function openDM(friendId, friendData) {
    currentChannelId = [currentUser.uid, friendId].sort().join('_');
    currentChannelType = 'dm';
    currentChatPartner = { id: friendId, ...friendData };
    
    document.querySelectorAll('.friend-item').forEach(el => el.classList.remove('active'));
    event.currentTarget.classList.add('active');
    
    document.getElementById('chat-name').textContent = friendData.username;
    document.getElementById('chat-icon').className = 'fas fa-at';
    
    // Показываем кнопки звонков
    document.getElementById('audio-call-btn').classList.remove('hidden');
    document.getElementById('video-call-btn').classList.remove('hidden');
    
    loadMessages();
}

// ===== СООБЩЕНИЯ =====
async function loadMessages() {
    if (!currentChannelId || !currentUser) return;
    
    if (messagesListener) messagesListener();
    
    let messagesRef;
    
    if (currentChannelType === 'dm') {
        messagesRef = db.collection('dms').doc(currentChannelId).collection('messages').orderBy('createdAt');
    } else {
        messagesRef = db.collection('servers').doc(currentServerId)
            .collection('channels').doc(currentChannelId)
            .collection('messages').orderBy('createdAt');
    }
    
    messagesListener = messagesRef.onSnapshot((snapshot) => {
        const container = document.getElementById('messages-container');
        container.innerHTML = '';
        
        if (snapshot.empty) {
            container.innerHTML = '<div class="welcome-message"><h2>Нет сообщений</h2><p>Начните общение!</p></div>';
            return;
        }
        
        snapshot.forEach(doc => {
            const msg = doc.data();
            const msgEl = document.createElement('div');
            msgEl.className = 'message';
            
            const avatar = msg.senderPhoto || `https://ui-avatars.com/api/?name=${msg.senderName}&background=5865f2&color=fff`;
            const time = msg.createdAt ? new Date(msg.createdAt.toDate()).toLocaleTimeString('ru-RU', {hour: '2-digit', minute:'2-digit'}) : '';
            
            msgEl.innerHTML = `
                <img src="${avatar}" class="message-avatar">
                <div class="message-content">
                    <div class="message-header">
                        <span class="message-author">${msg.senderName}</span>
                        <span class="message-time">${time}</span>
                    </div>
                    <div class="message-text">${msg.text}</div>
                </div>
            `;
            
            container.appendChild(msgEl);
        });
        
        container.scrollTop = container.scrollHeight;
    });
}

async function sendMessage() {
    const input = document.getElementById('message-input');
    const text = input.value.trim();
    
    if (!text || !currentChannelId || !currentUser) return;
    
    try {
        let messagesRef;
        
        if (currentChannelType === 'dm') {
            messagesRef = db.collection('dms').doc(currentChannelId).collection('messages');
            
            const dmDoc = await db.collection('dms').doc(currentChannelId).get();
            if (!dmDoc.exists) {
                await db.collection('dms').doc(currentChannelId).set({
                    participants: [currentUser.uid, currentChatPartner.id],
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        } else {
            messagesRef = db.collection('servers').doc(currentServerId)
                .collection('channels').doc(currentChannelId)
                .collection('messages');
        }
        
        await messagesRef.add({
            text: text,
            senderId: currentUser.uid,
            senderName: currentUserData.username,
            senderPhoto: currentUserData.photoURL,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        input.value = '';
        
    } catch (error) {
        alert('Ошибка отправки: ' + error.message);
    }
}

function handleTyping() {
    if (!currentChannelId || !currentUser) return;
    
    const typingRef = currentChannelType === 'dm' 
        ? db.collection('typing').doc(currentChannelId)
        : db.collection('typing').doc(`${currentServerId}_${currentChannelId}`);
    
    typingRef.set({
        [currentUser.uid]: {
            username: currentUserData.username,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        }
    });
    
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        typingRef.update({
            [currentUser.uid]: firebase.firestore.FieldValue.delete()
        }).catch(() => {});
    }, 3000);
}

// ===== ЭКСПОРТ ФУНКЦИЙ =====
window.loadFriends = loadFriends;
window.loadServers = loadServers;