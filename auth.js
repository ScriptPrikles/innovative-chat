let currentUser = null;

// Вход через Google
document.getElementById('google-login-btn').addEventListener('click', () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider)
        .then((result) => {
            currentUser = result.user;
            console.log('Вошел:', currentUser.displayName);
            showMainScreen();
            loadUserData();
        })
        .catch((error) => {
            console.error('Ошибка входа:', error);
            alert('Ошибка входа: ' + error.message);
        });
});

// Проверка состояния авторизации
auth.onAuthStateChanged((user) => {
    if (user) {
        currentUser = user;
        showMainScreen();
        loadUserData();
    }
});

function showMainScreen() {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('main-screen').classList.add('active');
    
    // Заполняем информацию о пользователе
    document.getElementById('user-name').textContent = currentUser.displayName;
    document.getElementById('user-avatar').src = currentUser.photoURL;
}

function loadUserData() {
    // Создаем или загружаем профиль пользователя
    const userRef = db.collection('users').doc(currentUser.uid);
    userRef.get().then((doc) => {
        if (!doc.exists) {
            userRef.set({
                email: currentUser.email,
                displayName: currentUser.displayName,
                photoURL: currentUser.photoURL,
                friends: [],
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    });
}