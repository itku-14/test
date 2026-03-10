import { getFirestore } from "firebase/firestore";
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyDvIjx0j4YKhXKhz4GuczFi2mvsvM0wWK0",
  authDomain: "nuttaponapp2026.firebaseapp.com",
  projectId: "nuttaponapp2026",
  storageBucket: "nuttaponapp2026.firebasestorage.app",
  messagingSenderId: "146293732323",
  appId: "1:146293732323:web:4bde0ca7fb6d018ec8e6d6",
  measurementId: "G-J5W0REQ8RQ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

export const db = getFirestore(app);