console.log("🚀 Innovative Chat запущен!");

window.addEventListener('error', (e) => {
    console.error('Ошибка:', e.error);
});

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    }
});

document.addEventListener('click', (e) => {
    const contextMenu = document.getElementById('context-menu');
    if (!contextMenu.contains(e.target)) {
        contextMenu.classList.add('hidden');
    }
});