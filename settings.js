// Навигация по настройкам
document.querySelectorAll('.settings-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.settings-nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.settings-section').forEach(s => s.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(btn.dataset.section + '-section').classList.add('active');
    });
});

// Открытие/закрытие настроек
document.getElementById('settings-btn').addEventListener('click', () => {
    document.getElementById('settings-modal').classList.remove('hidden');
    loadSettings();
});

document.getElementById('close-settings').addEventListener('click', () => {
    document.getElementById('settings-modal').classList.add('hidden');
});

// Загрузка настроек
async function loadSettings() {
    if (!currentUser || !currentUserData) return;
    
    const settings = currentUserData.settings || {};
    
    document.getElementById('settings-email').value = currentUserData.email;
    document.getElementById('settings-username').value = currentUserData.username;
    document.getElementById('settings-avatar-url').value = currentUserData.photoURL || '';
    document.getElementById('settings-avatar-preview').src = currentUserData.photoURL || `https://ui-avatars.com/api/?name=${currentUserData.username}&background=5865f2&color=fff`;
    document.getElementById('settings-status').value = currentUserData.status || 'online';
    document.getElementById('settings-bio').value = currentUserData.bio || '';
    document.getElementById('settings-custom-status').value = currentUserData.customStatus || '';
    
    document.getElementById('settings-theme').value = settings.theme || 'dark';
    document.getElementById('settings-font-size').value = settings.fontSize || 14;
    document.getElementById('font-size-value').textContent = (settings.fontSize || 14) + 'px';
    document.getElementById('settings-compact-mode').checked = settings.compactMode || false;
    
    document.getElementById('settings-notification-sound').checked = settings.notificationSound !== false;
    document.getElementById('settings-desktop-notifications').checked = settings.desktopNotifications || false;
    document.getElementById('settings-channel-sound').value = settings.channelSound || 'all';
    
    document.getElementById('settings-input-volume').value = settings.inputVolume || 100;
    document.getElementById('settings-output-volume').value = settings.outputVolume || 100;
    document.getElementById('settings-noise-suppression').checked = settings.noiseSuppression !== false;
    
    document.getElementById('settings-language').value = settings.language || 'ru';
    
    // Загружаем устройства
    loadAudioDevices();
}

// Загрузка аудиоустройств
async function loadAudioDevices() {
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const inputSelect = document.getElementById('settings-input-device');
        const outputSelect = document.getElementById('settings-output-device');
        
        inputSelect.innerHTML = '';
        outputSelect.innerHTML = '';
        
        devices.forEach(device => {
            if (device.kind === 'audioinput') {
                const option = document.createElement('option');
                option.value = device.deviceId;
                option.textContent = device.label || `Микрофон ${inputSelect.options.length + 1}`;
                inputSelect.appendChild(option);
            } else if (device.kind === 'audiooutput') {
                const option = document.createElement('option');
                option.value = device.deviceId;
                option.textContent = device.label || `Динамик ${outputSelect.options.length + 1}`;
                outputSelect.appendChild(option);
            }
        });
        
    } catch (error) {
        console.error('Ошибка загрузки устройств:', error);
    }
}

// Сохранение никнейма
document.getElementById('save-username-btn').addEventListener('click', async () => {
    const username = document.getElementById('settings-username').value.trim();
    
    if (!username) {
        alert('Введите никнейм');
        return;
    }
    
    try {
        await db.collection('users').doc(currentUser.uid).update({
            username: username,
            displayName: username
        });
        
        currentUserData.username = username;
        currentUserData.displayName = username;
        updateProfileUI();
        
        alert('Никнейм изменён!');
        
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
});

// Смена пароля
document.getElementById('change-password-btn').addEventListener('click', async () => {
    const newPassword = document.getElementById('settings-new-password').value;
    
    if (!newPassword || newPassword.length < 6) {
        alert('Пароль должен быть минимум 6 символов');
        return;
    }
    
    try {
        await currentUser.updatePassword(newPassword);
        document.getElementById('settings-new-password').value = '';
        alert('Пароль изменён!');
        
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
});

// Сохранение аватара
document.getElementById('save-avatar-btn').addEventListener('click', async () => {
    const avatarUrl = document.getElementById('settings-avatar-url').value.trim();
    
    try {
        await db.collection('users').doc(currentUser.uid).update({
            photoURL: avatarUrl || null
        });
        
        currentUserData.photoURL = avatarUrl;
        document.getElementById('settings-avatar-preview').src = avatarUrl || `https://ui-avatars.com/api/?name=${currentUserData.username}&background=5865f2&color=fff`;
        updateProfileUI();
        
        alert('Аватар обновлён!');
        
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
});

// Сохранение статуса
document.getElementById('settings-status').addEventListener('change', async (e) => {
    const status = e.target.value;
    
    try {
        await db.collection('users').doc(currentUser.uid).update({ status });
        currentUserData.status = status;
        updateProfileUI();
        
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
});

// Сохранение био
document.getElementById('save-bio-btn').addEventListener('click', async () => {
    const bio = document.getElementById('settings-bio').value.trim();
    
    try {
        await db.collection('users').doc(currentUser.uid).update({ bio });
        currentUserData.bio = bio;
        alert('Био обновлено!');
        
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
});

// Сохранение кастомного статуса
document.getElementById('save-custom-status-btn').addEventListener('click', async () => {
    const customStatus = document.getElementById('settings-custom-status').value.trim();
    
    try {
        await db.collection('users').doc(currentUser.uid).update({ customStatus });
        currentUserData.customStatus = customStatus;
        updateProfileUI();
        alert('Статус обновлён!');
        
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
});

// Тема
document.getElementById('settings-theme').addEventListener('change', (e) => {
    const theme = e.target.value;
    document.body.className = theme === 'light' ? 'light-theme' : '';
    
    if (currentUserData) {
        currentUserData.settings.theme = theme;
        db.collection('users').doc(currentUser.uid).update({
            'settings.theme': theme
        });
    }
});

// Размер шрифта
document.getElementById('settings-font-size').addEventListener('input', (e) => {
    const size = e.target.value;
    document.getElementById('font-size-value').textContent = size + 'px';
    document.documentElement.style.setProperty('--font-size', size + 'px');
});

// Компактный режим
document.getElementById('settings-compact-mode').addEventListener('change', (e) => {
    const compact = e.target.checked;
    document.body.classList.toggle('compact-mode', compact);
});

// Уведомления
document.getElementById('settings-notification-sound').addEventListener('change', (e) => {
    if (currentUserData) {
        currentUserData.settings.notificationSound = e.target.checked;
        db.collection('users').doc(currentUser.uid).update({
            'settings.notificationSound': e.target.checked
        });
    }
});

document.getElementById('settings-desktop-notifications').addEventListener('change', async (e) => {
    if (e.target.checked) {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
            e.target.checked = false;
            alert('Разрешите уведомления в браузере');
        }
    }
    
    if (currentUserData) {
        currentUserData.settings.desktopNotifications = e.target.checked;
        db.collection('users').doc(currentUser.uid).update({
            'settings.desktopNotifications': e.target.checked
        });
    }
});

// Язык
document.getElementById('settings-language').addEventListener('change', (e) => {
    const lang = e.target.value;
    if (currentUserData) {
        currentUserData.settings.language = lang;
        db.collection('users').doc(currentUser.uid).update({
            'settings.language': lang
        });
    }
});

window.loadSettings = loadSettings;