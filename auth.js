// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
let currentUser = null;
let currentChatId = null;
let currentChatPartner = null;
let friendsList = [];
let chatsList = [];
let messagesListener = null;
let chatsListener = null;
let friendsListener = null;

// ===== ЭЛЕМЕНТЫ UI =====
const loginScreen = document.getElementById('login-screen');
const mainScreen = document.getElementById('main-screen');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const userName = document.getElementById('user-name');
const userAvatar = document.getElementById('user-avatar');
const friendsListEl = document.getElementById('friends-list');
const chatsListEl = document.getElementById('chats-list');
const messagesContainer = document.getElementById('messages-container');
const chatTitle = document.getElementById('chat-title');
const searchFriendInput = document.getElementById('search-friend');
const messageInput = document.getElementById('message-input');

// ===== КНОПКИ =====
document.getElementById('login-btn').addEventListener('click', handleLogin);
document.getElementById('register-btn').addEventListener('click', handleRegister);
document.getElementById('google-login-btn').addEventListener('click', handleGoogleLogin);
document.getElementById('logout-btn').addEventListener('click', handleLogout);
document.getElementById('show-register').addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
});
document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.style.display = 'none';
    loginForm.style.display = 'block';
});
document.getElementById('add-friend-btn').addEventListener('click', addFriend);
document.getElementById('send-btn').addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

// Переключение вкладок
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab + '-tab').classList.add('active');
    });
});

// ===== ВХОД ПО EMAIL =====
async function handleLogin() {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value.trim();
    
    if (!email || !password) {
        alert('Введите email и пароль');
        return;
    }
    
    try {
        await firebase.auth().signInWithEmailAndPassword(email, password);
    } catch (error) {
        alert('Ошибка входа: ' + error.message);
    }
}

// ===== РЕГИСТРАЦИЯ =====
async function handleRegister() {
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value.trim();
    
    if (!email || !password) {
        alert('Введите email и пароль');
        return;
    }
    
    if (password.length < 6) {
        alert('Пароль должен быть минимум 6 символов');
        return;
    }
    
    try {
        const userCredential = await firebase.auth().createUserWithEmailAndPassword(email, password);
        
        // Создаём профиль в БД
        await db.collection('users').doc(userCredential.user.uid).set({
            email: email,
            displayName: email.split('@')[0],
            photoURL: null,
            friends: [],
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
    } catch (error) {
        alert('Ошибка регистрации: ' + error.message);
    }
}

// ===== ВХОД ЧЕРЕЗ GOOGLE =====
async function handleGoogleLogin() {
    const provider = new firebase.auth.GoogleAuthProvider();
    
    try {
        const result = await firebase.auth().signInWithPopup(provider);
        const user = result.user;
        
        // Создаём профиль в БД, если его нет
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists) {
            await db.collection('users').doc(user.uid).set({
                email: user.email,
                displayName: user.displayName || user.email.split('@')[0],
                photoURL: user.photoURL || null,
                friends: [],
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
    } catch (error) {
        alert('Ошибка входа через Google: ' + error.message);
    }
}

// ===== ВЫХОД =====
async function handleLogout() {
    try {
        await firebase.auth().signOut();
    } catch (error) {
        alert('Ошибка выхода: ' + error.message);
    }
}

// ===== ОТСЛЕЖИВАНИЕ АВТОРИЗАЦИИ =====
firebase.auth().onAuthStateChanged(async (user) => {
    if (user) {
        currentUser = user;
        
        // Показываем главный экран
        loginScreen.classList.remove('active');
        mainScreen.classList.add('active');
        
        // Отображаем информацию о пользователе
        userName.textContent = user.displayName || user.email;
        userAvatar.src = user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || user.email}&background=667eea&color=fff`;
        
        // Создаём профиль в БД, если его нет
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists) {
            await db.collection('users').doc(user.uid).set({
                email: user.email,
                displayName: user.displayName || user.email.split('@')[0],
                photoURL: user.photoURL || null,
                friends: [],
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        // Загружаем данные
        loadFriends();
        loadChats();
        
        // Начинаем слушать входящие звонки
        if (window.startListeningForCalls) {
            window.startListeningForCalls();
        }
        
    } else {
        currentUser = null;
        currentChatId = null;
        currentChatPartner = null;
        
        // Показываем экран входа
        mainScreen.classList.remove('active');
        loginScreen.classList.add('active');
        
        // Отменяем подписки
        if (messagesListener) messagesListener();
        if (chatsListener) chatsListener();
        if (friendsListener) friendsListener();
        
        // Очищаем UI
        friendsListEl.innerHTML = '';
        chatsListEl.innerHTML = '';
        messagesContainer.innerHTML = '';
        chatTitle.textContent = 'Выберите чат или друга';
    }
});

// ===== ЗАГРУЗКА ДРУЗЕЙ =====
function loadFriends() {
    if (!currentUser) return;
    
    // Отменяем предыдущую подписку
    if (friendsListener) friendsListener();
    
    friendsListener = db.collection('users').doc(currentUser.uid).onSnapshot((doc) => {
        if (!doc.exists) return;
        const userData = doc.data();
        friendsList = userData.friends || [];
        
        // Загружаем информацию о друзьях
        if (friendsList.length === 0) {
            friendsListEl.innerHTML = '<p style="text-align: center; color: #666;">У вас пока нет друзей</p>';
            return;
        }
        
        friendsListEl.innerHTML = '';
        friendsList.forEach(friendId => {
            db.collection('users').doc(friendId).get().then((friendDoc) => {
                if (!friendDoc.exists) return;
                const friendData = friendDoc.data();
                
                const friendEl = document.createElement('div');
                friendEl.className = 'friend-item';
                friendEl.innerHTML = `
                    <img src="${friendData.photoURL || `https://ui-avatars.com/api/?name=${friendData.displayName}&background=667eea&color=fff`}" class="friend-avatar">
                    <div class="friend-info">
                        <div class="friend-name">${friendData.displayName || friendData.email}</div>
                        <div class="friend-email">${friendData.email}</div>
                    </div>
                    <button class="chat-btn">💬 Чат</button>
                `;
                
                friendEl.querySelector('.chat-btn').addEventListener('click', () => {
                    openChat(friendId, friendData);
                });
                
                friendsListEl.appendChild(friendEl);
            });
        });
    });
}

// ===== ДОБАВЛЕНИЕ ДРУГА =====
async function addFriend() {
    const friendEmail = searchFriendInput.value.trim();
    
    if (!friendEmail) {
        alert('Введите email друга');
        return;
    }
    
    if (!currentUser) {
        alert('Сначала войдите в аккаунт');
        return;
    }
    
    try {
        // Ищем пользователя по email
        const usersSnapshot = await db.collection('users').where('email', '==', friendEmail).get();
        
        if (usersSnapshot.empty) {
            alert('Пользователь с таким email не найден');
            return;
        }
        
        const friendDoc = usersSnapshot.docs[0];
        const friendId = friendDoc.id;
        
        if (friendId === currentUser.uid) {
            alert('Нельзя добавить себя в друзья');
            return;
        }
        
        // Проверяем, не добавлен ли уже
        const currentUserDoc = await db.collection('users').doc(currentUser.uid).get();
        const currentFriends = currentUserDoc.data().friends || [];
        
        if (currentFriends.includes(friendId)) {
            alert('Этот пользователь уже в ваших друзьях');
            return;
        }
        
        // Добавляем друга
        await db.collection('users').doc(currentUser.uid).update({
            friends: firebase.firestore.FieldValue.arrayUnion(friendId)
        });
        
        searchFriendInput.value = '';
        alert('Друг добавлен!');
        
    } catch (error) {
        alert('Ошибка добавления друга: ' + error.message);
    }
}

// ===== ЗАГРУЗКА ЧАТОВ =====
function loadChats() {
    if (!currentUser) return;
    
    // Отменяем предыдущую подписку
    if (chatsListener) chatsListener();
    
    chatsListener = db.collection('chats')
        .where('participants', 'array-contains', currentUser.uid)
        .onSnapshot((snapshot) => {
            chatsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            if (chatsList.length === 0) {
                chatsListEl.innerHTML = '<p style="text-align: center; color: #666;">У вас пока нет чатов</p>';
                return;
            }
            
            chatsListEl.innerHTML = '';
            chatsList.forEach(chat => {
                const partnerId = chat.participants.find(id => id !== currentUser.uid);
                
                db.collection('users').doc(partnerId).get().then((partnerDoc) => {
                    if (!partnerDoc.exists) return;
                    const partnerData = partnerDoc.data();
                    
                    const chatEl = document.createElement('div');
                    chatEl.className = 'chat-item';
                    chatEl.innerHTML = `
                        <img src="${partnerData.photoURL || `https://ui-avatars.com/api/?name=${partnerData.displayName}&background=667eea&color=fff`}" class="chat-avatar">
                        <div class="chat-info">
                            <div class="chat-name">${partnerData.displayName || partnerData.email}</div>
                            <div class="chat-last-message">${chat.lastMessage || 'Нет сообщений'}</div>
                        </div>
                    `;
                    
                    chatEl.addEventListener('click', () => {
                        openChat(partnerId, partnerData);
                    });
                    
                    chatsListEl.appendChild(chatEl);
                });
            });
        });
}

// ===== ОТКРЫТИЕ ЧАТА =====
function openChat(partnerId, partnerData) {
    if (!currentUser) return;
    
    currentChatId = [currentUser.uid, partnerId].sort().join('_');
    currentChatPartner = { id: partnerId, ...partnerData };
    
    // Обновляем заголовок
    chatTitle.textContent = partnerData.displayName || partnerData.email;
    
    // Переключаемся на вкладку чатов
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelector('[data-tab="chats"]').classList.add('active');
    document.getElementById('chats-tab').classList.add('active');
    
    // Загружаем сообщения
    loadMessages();
}

// ===== ЗАГРУЗКА СООБЩЕНИЙ =====
function loadMessages() {
    if (!currentChatId || !currentUser) return;
    
    // Отменяем предыдущую подписку
    if (messagesListener) messagesListener();
    
    messagesListener = db.collection('chats').doc(currentChatId).collection('messages')
        .orderBy('createdAt')
        .onSnapshot((snapshot) => {
            messagesContainer.innerHTML = '';
            
            snapshot.forEach(doc => {
                const msg = doc.data();
                const isOwn = msg.senderId === currentUser.uid;
                
                const msgEl = document.createElement('div');
                msgEl.className = 'message' + (isOwn ? ' own' : '');
                msgEl.innerHTML = `
                    <img src="${msg.senderPhoto || `https://ui-avatars.com/api/?name=${msg.senderName}&background=667eea&color=fff`}" class="message-avatar">
                    <div class="message-content">
                        <div class="message-sender">${msg.senderName}</div>
                        <div class="message-text">${msg.text}</div>
                    </div>
                `;
                
                messagesContainer.appendChild(msgEl);
            });
            
            // Прокручиваем вниз
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        });
}

// ===== ОТПРАВКА СООБЩЕНИЯ =====
async function sendMessage() {
    const text = messageInput.value.trim();
    
    if (!text || !currentChatId || !currentUser) return;
    
    try {
        // Создаём документ чата, если его нет
        const chatDoc = await db.collection('chats').doc(currentChatId).get();
        if (!chatDoc.exists) {
            await db.collection('chats').doc(currentChatId).set({
                participants: [currentUser.uid, currentChatPartner.id],
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                lastMessage: text,
                lastMessageAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        // Добавляем сообщение
        await db.collection('chats').doc(currentChatId).collection('messages').add({
            text: text,
            senderId: currentUser.uid,
            senderName: currentUser.displayName || currentUser.email,
            senderPhoto: currentUser.photoURL,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        // Обновляем последнее сообщение
        await db.collection('chats').doc(currentChatId).update({
            lastMessage: text,
            lastMessageAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        messageInput.value = '';
        
    } catch (error) {
        alert('Ошибка отправки сообщения: ' + error.message);
    }
}