let currentUser = null;
let currentUserData = null;

// Переключение форм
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

// Регистрация
document.getElementById('register-btn').addEventListener('click', async () => {
    const email = document.getElementById('reg-email').value.trim();
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    
    if (!email || !username || !password) {
        alert('Заполните все поля');
        return;
    }
    
    if (password.length < 6) {
        alert('Пароль должен быть минимум 6 символов');
        return;
    }
    
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        
        await db.collection('users').doc(userCredential.user.uid).set({
            email: email,
            username: username,
            displayName: username,
            photoURL: null,
            status: 'online',
            customStatus: '',
            bio: '',
            friends: [],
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
                inputVolume: 100,
                outputVolume: 100,
                noiseSuppression: true
            }
        });
        
    } catch (error) {
        alert('Ошибка регистрации: ' + error.message);
    }
});

// Вход по email
document.getElementById('login-btn').addEventListener('click', async () => {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        alert('Введите email и пароль');
        return;
    }
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
        alert('Ошибка входа: ' + error.message);
    }
});

// Вход через Google
document.getElementById('google-login-btn').addEventListener('click', async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    
    try {
        const result = await auth.signInWithPopup(provider);
        const user = result.user;
        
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
                    inputVolume: 100,
                    outputVolume: 100,
                    noiseSuppression: true
                }
            });
        }
        
    } catch (error) {
        alert('Ошибка входа через Google: ' + error.message);
    }
});

// Выход
document.getElementById('logout-settings-btn').addEventListener('click', async () => {
    if (currentUser) {
        await db.collection('users').doc(currentUser.uid).update({
            status: 'offline',
            lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        });
    }
    await auth.signOut();
});

// Отслеживание авторизации
auth.onAuthStateChanged(async (user) => {
    if (user) {
        currentUser = user;
        
        const userDoc = await db.collection('users').doc(user.uid).get();
        currentUserData = userDoc.data();
        
        await db.collection('users').doc(user.uid).update({
            status: 'online',
            lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        document.getElementById('login-screen').classList.remove('active');
        document.getElementById('main-screen').classList.add('active');
        
        updateProfileUI();
        
        if (window.loadFriends) window.loadFriends();
        if (window.loadServers) window.loadServers();
        if (window.loadSettings) window.loadSettings();
        
    } else {
        currentUser = null;
        currentUserData = null;
        
        document.getElementById('main-screen').classList.remove('active');
        document.getElementById('login-screen').classList.add('active');
    }
});

function updateProfileUI() {
    if (!currentUser || !currentUserData) return;
    
    const avatar = currentUserData.photoURL || `https://ui-avatars.com/api/?name=${currentUserData.username}&background=5865f2&color=fff`;
    
    document.getElementById('user-avatar-small').src = avatar;
    document.getElementById('user-username-small').textContent = currentUserData.username;
    document.getElementById('user-custom-status').textContent = currentUserData.customStatus || '';
}

window.getCurrentUser = () => currentUser;
window.getCurrentUserData = () => currentUserData;
window.updateProfileUI = updateProfileUI;