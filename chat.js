let currentChatId = null;

// Переключение вкладок
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab + '-tab').classList.add('active');
        if (btn.dataset.tab === 'friends') loadFriends();
        else loadChats();
    });
});

// Добавление друга
document.getElementById('add-friend-btn').addEventListener('click', () => {
    const email = document.getElementById('search-friend').value.trim();
    if (!email) return;
    
    db.collection('users').where('email', '==', email).get().then((snapshot) => {
        if (snapshot.empty) { alert('Пользователь не найден'); return; }
        const friend = snapshot.docs[0];
        if (friend.id === currentUser.uid) { alert('Нельзя добавить себя'); return; }
        
        db.collection('users').doc(currentUser.uid).update({
            friends: firebase.firestore.FieldValue.arrayUnion(friend.id)
        });
        
        const chatId = [currentUser.uid, friend.id].sort().join('_');
        db.collection('chats').doc(chatId).set({
            participants: [currentUser.uid, friend.id],
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        
        alert('Друг добавлен!');
        document.getElementById('search-friend').value = '';
        loadFriends();
    });
});

// Загрузка друзей
function loadFriends() {
    db.collection('users').doc(currentUser.uid).onSnapshot((doc) => {
        const friends = doc.data()?.friends || [];
        const list = document.getElementById('friends-list');
        list.innerHTML = '';
        friends.forEach(friendId => {
            db.collection('users').doc(friendId).get().then((fDoc) => {
                const f = fDoc.data();
                const div = document.createElement('div');
                div.className = 'friend-item';
                div.innerHTML = `<img src="${f.photoURL || `https://ui-avatars.com/api/?name=${f.displayName}&background=random`}" style="width:40px;height:40px;border-radius:50%;"> <span>${f.displayName}</span>`;
                div.addEventListener('click', () => openChat(friendId, f.displayName, f.photoURL));
                list.appendChild(div);
            });
        });
    });
}

// Загрузка чатов
function loadChats() {
    db.collection('chats').where('participants', 'array-contains', currentUser.uid).onSnapshot((snapshot) => {
        const list = document.getElementById('chats-list');
        list.innerHTML = '';
        snapshot.forEach(doc => {
            const chat = doc.data();
            const otherId = chat.participants.find(id => id !== currentUser.uid);
            db.collection('users').doc(otherId).get().then((uDoc) => {
                const u = uDoc.data();
                const div = document.createElement('div');
                div.className = 'chat-item';
                div.innerHTML = `<img src="${u.photoURL || `https://ui-avatars.com/api/?name=${u.displayName}&background=random`}" style="width:40px;height:40px;border-radius:50%;"> <span>${u.displayName}</span>`;
                div.addEventListener('click', () => openChat(otherId, u.displayName, u.photoURL));
                list.appendChild(div);
            });
        });
    });
}

// Открытие чата
function openChat(friendId, friendName, friendPhoto) {
    currentChatId = [currentUser.uid, friendId].sort().join('_');
    document.getElementById('chat-title').textContent = friendName;
    
    db.collection('chats').doc(currentChatId).collection('messages').orderBy('createdAt').onSnapshot((snapshot) => {
        const container = document.getElementById('messages-container');
        container.innerHTML = '';
        snapshot.forEach(doc => {
            const msg = doc.data();
            const isOwn = msg.senderId === currentUser.uid;
            const div = document.createElement('div');
            div.className = 'message' + (isOwn ? ' own' : '');
            div.innerHTML = `
                <img src="${msg.senderPhoto || `https://ui-avatars.com/api/?name=${msg.senderName}&background=random`}" class="message-avatar">
                <div class="message-content">
                    <div class="message-sender">${msg.senderName}</div>
                    <div>${msg.text}</div>
                </div>`;
            container.appendChild(div);
        });
        container.scrollTop = container.scrollHeight;
    });
}

// Отправка сообщения
document.getElementById('send-btn').addEventListener('click', sendMessage);
document.getElementById('message-input').addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });

function sendMessage() {
    const input = document.getElementById('message-input');
    const text = input.value.trim();
    if (!text || !currentChatId) return;
    
    db.collection('chats').doc(currentChatId).collection('messages').add({
        text: text,
        senderId: currentUser.uid,
        senderName: currentUser.displayName || currentUser.email,
        senderPhoto: currentUser.photoURL,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    input.value = '';
}