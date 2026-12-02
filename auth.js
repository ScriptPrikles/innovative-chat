let currentUser = null;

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
document.getElementById('register-btn').addEventListener('click', () => {
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    if (!email || password.length < 6) {
        alert('Введите корректный email и пароль (мин. 6 символов)');
        return;
    }
    auth.createUserWithEmailAndPassword(email, password)
        .then((cred) => cred.user.updateProfile({ displayName: email.split('@')[0] }))
        .catch((error) => alert('Ошибка: ' + error.message));
});

// Вход по паролю
document.getElementById('login-btn').addEventListener('click', () => {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    auth.signInWithEmailAndPassword(email, password)
        .catch((error) => alert('Ошибка: Неверный email или пароль'));
});

// Вход через Google
document.getElementById('google-login-btn').addEventListener('click', () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider).catch((error) => alert('Ошибка Google: ' + error.message));
});

// Выход
document.getElementById('logout-btn').addEventListener('click', () => {
    auth.signOut();
    location.reload();
});

// Отслеживание состояния
auth.onAuthStateChanged((user) => {
    if (user) {
        currentUser = user;
        document.getElementById('login-screen').classList.remove('active');
        document.getElementById('main-screen').classList.add('active');
        
        document.getElementById('user-name').textContent = user.displayName || user.email;
        document.getElementById('user-avatar').src = user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.email)}&background=667eea&color=fff`;
        
        // Создание профиля в БД, если его нет
        db.collection('users').doc(user.uid).get().then((doc) => {
            if (!doc.exists) {
                db.collection('users').doc(user.uid).set({
                    email: user.email,
                    displayName: user.displayName || user.email.split('@')[0],
                    photoURL: user.photoURL || null,
                    friends: [],
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        });
    } else {
        currentUser = null;
        document.getElementById('main-screen').classList.remove('active');
        document.getElementById('login-screen').classList.add('active');
    }
});