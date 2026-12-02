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
    
    db.collection('users').where('email', '==', email).get()
        .then((snapshot) => {
            if (snapshot.empty) {
                alert('Пользователь не найден');
                return;
            }
            
            const friend = snapshot.docs[0];
            const friendId = friend.id;
            
            if (friendId === currentUser.uid) {
                alert('Нельзя добавить себя в друзья');
                return;
            }
            
            // Добавляем друга
            db.collection('users').doc(currentUser.uid).update({
                friends: firebase.firestore.FieldValue.arrayUnion(friendId)
            });
            
            // Создаем чат
            const chatId = [currentUser.uid, friendId].sort().join('_');
            db.collection('chats').doc(chatId).set({
                participants: [currentUser.uid, friendId],
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            alert('Друг добавлен!');
            loadFriends();
        });
});

// Загрузка друзей
function loadFriends() {
    db.collection('users').doc(currentUser.uid).onSnapshot((doc) => {
        const friends = doc.data().friends || [];
        const friendsList = document.getElementById('friends-list');
        friendsList.innerHTML = '';
        
        friends.forEach(friendId => {
            db.collection('users').doc(friendId).get().then((friendDoc) => {
                const friend = friendDoc.data();
                const div = document.createElement('div');
                div.className = 'friend-item';
                div.innerHTML = `
                    <img src="${friend.photoURL}" style="width:40px;height:40px;border-radius:50%;vertical-align:middle;">
                    <span style="margin-left:10px;">${friend.displayName}</span>
                `;
                div.addEventListener('click', () => openChat(friendId));
                friendsList.appendChild(div);
            });
        });
    });
}

// Загрузка чатов
function loadChats() {
    db.collection('chats').where('participants', 'array-contains', currentUser.uid)
        .onSnapshot((snapshot) => {
            const chatsList = document.getElementById('chats-list');
            chatsList.innerHTML = '';
            
            snapshot.forEach(doc => {
                const chat = doc.data();
                const otherUserId = chat.participants.find(id => id !== currentUser.uid);
                
                db.collection('users').doc(otherUserId).get().then((userDoc) => {
                    const user = userDoc.data();
                    const div = document.createElement('div');
                    div.className = 'chat-item';
                    div.innerHTML = `
                        <img src="${user.photoURL}" style="width:40px;height:40px;border-radius:50%;vertical-align:middle;">
                        <span style="margin-left:10px;">${user.displayName}</span>
                    `;
                    div.addEventListener('click', () => openChat(otherUserId));
                    chatsList.appendChild(div);
                });
            });
        });
}

// Открытие чата
function openChat(friendId) {
    currentChatId = [currentUser.uid, friendId].sort().join('_');
    
    db.collection('users').doc(friendId).get().then((doc) => {
        const friend = doc.data();
        document.getElementById('chat-title').textContent = friend.displayName;
    });
    
    // Загрузка сообщений
    db.collection('chats').doc(currentChatId).collection('messages')
        .orderBy('createdAt')
        .onSnapshot((snapshot) => {
            const container = document.getElementById('messages-container');
            container.innerHTML = '';
            
            snapshot.forEach(doc => {
                const msg = doc.data();
                const isOwn = msg.senderId === currentUser.uid;
                
                const div = document.createElement('div');
                div.className = 'message' + (isOwn ? ' own' : '');
                div.innerHTML = `
                    <img src="${msg.senderPhoto}" class="message-avatar">
                    <div class="message-content">
                        <div class="message-sender">${msg.senderName}</div>
                        <div>${msg.text}</div>
                    </div>
                `;
                container.appendChild(div);
            });
            
            container.scrollTop = container.scrollHeight;
        });
}

// Отправка сообщения
document.getElementById('send-btn').addEventListener('click', sendMessage);
document.getElementById('message-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

function sendMessage() {
    const input = document.getElementById('message-input');
    const text = input.value.trim();
    
    if (!text || !currentChatId) return;
    
    db.collection('chats').doc(currentChatId).collection('messages').add({
        text: text,
        senderId: currentUser.uid,
        senderName: currentUser.displayName,
        senderPhoto: currentUser.photoURL,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    input.value = '';
}