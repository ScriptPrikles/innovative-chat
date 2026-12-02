// Конфигурация Firebase из твоей консоли
const firebaseConfig = {
  apiKey: "AIzaSyDkhp1bFdRJ-zSyDFlzrWu4kz0iIJCqH-0",
  authDomain: "innovative-chat-6422f.firebaseapp.com",
  projectId: "innovative-chat-6422f",
  storageBucket: "innovative-chat-6422f.firebasestorage.app",
  messagingSenderId: "900494849195",
  appId: "1:900494849195:web:ea55a46d80571b1e70b3ee",
  measurementId: "G-Y5HE7LNCB6"
};

// Инициализация Firebase (используем compat-версию, как в index.html)
firebase.initializeApp(firebaseConfig);

// Инициализация сервисов
const auth = firebase.auth();
const db = firebase.firestore();

console.log("✅ Firebase успешно подключен!");