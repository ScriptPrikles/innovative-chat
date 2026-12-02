console.log("🚀 Innovative Chat запущен!");

// Обработка ошибок
window.addEventListener('error', (e) => {
    console.error('Ошибка:', e.error);
});

// Закрытие модалок по клику вне
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
});

// Горячие клавиши
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    }
});