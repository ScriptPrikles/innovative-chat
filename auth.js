// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
let currentUser = null;
let currentUserData = null;

// ===== ПЕРЕКЛЮЧЕНИЕ ФОРМ ВХОДА/РЕГИСТРАЦИИ =====
document.getElementById('show-register').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').style.display = 'none';
    document.getElementById('register-form').style.display = 'block';
});

document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('register-form').style.display = 'none';
    document.getElementById('login-form').style.display = 'block';
});

// ===== РЕГИСТРАЦИЯ ПО EMAIL =====
document.getElementById('register-btn').addEventListener('click', async () => {
    const email = document.getElementById('reg-email').value.trim();
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    
    if (!email || !username || !password) {
        alert('Заполните все поля');
        return;
    }
    
    if (username.length < 3) {
        alert('Никнейм должен быть минимум 3 символа');
        return;
    }
    
    if (password.length < 6) {
        alert('Пароль должен быть минимум 6 символов');
        return;
    }
    
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        
        // Создаём профиль пользователя в Firestore
        await db.collection('users').doc(userCredential.user.uid).set({
            email: email,
            username: username,
            displayName: username,
            photoURL: null,
            status: 'online',
            customStatus: '',
            bio: '',
            friends: [],
            friendRequests: [],
            servers: [],
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            settings: {
                theme: 'dark',
                fontSize: 14,
                compactMode: false,
                notificationSound: true,
                desktopNotifications: false,
                language: 'ru',
                inputDevice: 'default',
                outputDevice: 'default',
                cameraDevice: 'default',
                inputVolume: 100,
                outputVolume: 100,
                noiseSuppression: true
            }
        });
        
        console.log('✅ Регистрация успешна:', email);
        
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        if (error.code === 'auth/email-already-in-use') {
            alert('Этот email уже используется');
        } else if (error.code === 'auth/weak-password') {
            alert('Пароль слишком слабый (минимум 6 символов)');
        } else if (error.code === 'auth/invalid-email') {
            alert('Некорректный email');
        } else {
            alert('Ошибка регистрации: ' + error.message);
        }
    }
});

// ===== ВХОД ПО EMAIL =====
document.getElementById('login-btn').addEventListener('click', async () => {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        alert('Введите email и пароль');
        return;
    }
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
        console.log('✅ Вход успешен:', email);
    } catch (error) {
        console.error('Ошибка входа:', error);
        if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
            alert('Неверный email или пароль');
        } else if (error.code === 'auth/too-many-requests') {
            alert('Слишком много попыток входа. Попробуйте позже');
        } else {
            alert('Ошибка входа: ' + error.message);
        }
    }
});

// ===== ВХОД ЧЕРЕЗ GOOGLE =====
document.getElementById('google-login-btn').addEventListener('click', async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    
    try {
        const result = await auth.signInWithPopup(provider);
        const user = result.user;
        
        // Проверяем, есть ли профиль в БД
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists) {
            await db.collection('users').doc(user.uid).set({
                email: user.email,
                username: user.displayName || user.email.split('@')[0],
                displayName: user.displayName || user.email.split('@')[0],
                photoURL: user.photoURL || null,
                status: 'online',
                customStatus: '',
                bio: '',
                friends: [],
                friendRequests: [],
                servers: [],
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                settings: {
                    theme: 'dark',
                    fontSize: 14,
                    compactMode: false,
                    notificationSound: true,
                    desktopNotifications: false,
                    language: 'ru',
                    inputDevice: 'default',
                    outputDevice: 'default',
                    cameraDevice: 'default',
                    inputVolume: 100,
                    outputVolume: 100,
                    noiseSuppression: true
                }
            });
        }
        
        console.log('✅ Вход через Google успешен:', user.email);
        
    } catch (error) {
        console.error('Ошибка входа через Google:', error);
        if (error.code === 'auth/popup-closed-by-user') {
            // Пользователь закрыл окно Google — ничего не делаем
        } else {
            alert('Ошибка входа через Google: ' + error.message);
        }
    }
});

// ===== ВЫХОД ИЗ АККАУНТА =====
document.getElementById('logout-settings-btn').addEventListener('click', async () => {
    if (currentUser) {
        try {
            // Обновляем статус на офлайн
            await db.collection('users').doc(currentUser.uid).update({
                status: 'offline',
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('Ошибка обновления статуса:', error);
        }
    }
    
    try {
        await auth.signOut();
        console.log('✅ Выход выполнен');
    } catch (error) {
        alert('Ошибка выхода: ' + error.message);
    }
});

// ===== ОТСЛЕЖИВАНИЕ АВТОРИЗАЦИИ =====
auth.onAuthStateChanged(async (user) => {
    if (user) {
        currentUser = user;
        
        try {
            // Загружаем данные пользователя из Firestore
            const userDoc = await db.collection('users').doc(user.uid).get();
            
            if (userDoc.exists) {
                currentUserData = userDoc.data();
            } else {
                // Создаём профиль, если его нет (для старых аккаунтов)
                currentUserData = {
                    email: user.email,
                    username: user.displayName || user.email.split('@')[0],
                    displayName: user.displayName || user.email.split('@')[0],
                    photoURL: user.photoURL || null,
                    status: 'online',
                    customStatus: '',
                    bio: '',
                    friends: [],
                    friendRequests: [],
                    servers: [],
                    settings: {
                        theme: 'dark',
                        fontSize: 14,
                        compactMode: false,
                        notificationSound: true,
                        desktopNotifications: false,
                        language: 'ru',
                        inputDevice: 'default',
                        outputDevice: 'default',
                        cameraDevice: 'default',
                        inputVolume: 100,
                        outputVolume: 100,
                        noiseSuppression: true
                    }
                };
                
                await db.collection('users').doc(user.uid).set({
                    ...currentUserData,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            // Обновляем статус на онлайн
            await db.collection('users').doc(user.uid).update({
                status: 'online',
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Показываем главный экран
            document.getElementById('login-screen').classList.remove('active');
            document.getElementById('main-screen').classList.add('active');
            
            // Обновляем UI профиля
            updateProfileUI();
            
            // Загружаем данные
            if (window.loadFriends) window.loadFriends();
            if (window.loadServers) window.loadServers();
            if (window.loadSettings) window.loadSettings();
            
            // Запускаем прослушку входящих звонков
            if (window.startListeningForCalls) {
                window.startListeningForCalls();
            }
            
            console.log('✅ Пользователь авторизован:', currentUserData.username);
            
        } catch (error) {
            console.error('Ошибка загрузки профиля:', error);
            alert('Ошибка загрузки профиля: ' + error.message);
        }
        
    } else {
        // Пользователь вышел
        currentUser = null;
        currentUserData = null;
        
        // Показываем экран входа
        document.getElementById('main-screen').classList.remove('active');
        document.getElementById('login-screen').classList.add('active');
        
        // Сбрасываем формы
        document.getElementById('login-form').style.display = 'block';
        document.getElementById('register-form').style.display = 'none';
        document.getElementById('login-email').value = '';
        document.getElementById('login-password').value = '';
        document.getElementById('reg-email').value = '';
        document.getElementById('reg-username').value = '';
        document.getElementById('reg-password').value = '';
        
        console.log('👋 Пользователь вышел');
    }
});

// ===== ОБНОВЛЕНИЕ UI ПРОФИЛЯ =====
function updateProfileUI() {
    if (!currentUser || !currentUserData) return;
    
    const avatar = currentUserData.photoURL || `https://ui-avatars.com/api/?name=${currentUserData.username}&background=5865f2&color=fff`;
    
    document.getElementById('user-avatar-small').src = avatar;
    document.getElementById('user-username-small').textContent = currentUserData.username;
    document.getElementById('user-custom-status').textContent = currentUserData.customStatus || '';
    
    // Обновляем индикатор статуса
    const statusIndicator = document.querySelector('.user-status-indicator');
    if (statusIndicator) {
        statusIndicator.className = 'user-status-indicator ' + (currentUserData.status || 'online');
    }
}

// ===== СЛУШАТЬ ИЗМЕНЕНИЯ ПРОФИЛЯ В РЕАЛЬНОМ ВРЕМЕНИ =====
function listenToProfileChanges() {
    if (!currentUser) return;
    
    db.collection('users').doc(currentUser.uid).onSnapshot((doc) => {
        if (doc.exists) {
            currentUserData = doc.data();
            updateProfileUI();
        }
    });
}

// Запускаем слушатель после авторизации
auth.onAuthStateChanged((user) => {
    if (user) {
        setTimeout(() => listenToProfileChanges(), 1000);
    }
});

// ===== ЭКСПОРТ ФУНКЦИЙ =====
window.getCurrentUser = () => currentUser;
window.getCurrentUserData = () => currentUserData;
window.updateProfileUI = updateProfileUI;