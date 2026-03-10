import React, { createContext, useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, addDoc, query, where } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyDvIjx0j4YKhXKhz4GuczFi2mvsvM0wWK0",
  authDomain: "nuttaponapp2026.firebaseapp.com",
  projectId: "nuttaponapp2026",
  storageBucket: "nuttaponapp2026.firebasestorage.app",
  messagingSenderId: "146293732323",
  appId: "1:146293732323:web:4bde0ca7fb6d018ec8e6d6",
  measurementId: "G-J5W0REQ8RQ"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

export const FirebaseAuthContext = createContext();

export const FirebaseAuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Check if user is stored in AsyncStorage on app start
  useEffect(() => {
    const loadStoredUser = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('studySync_user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch (err) {
        Alert.alert('Error', 'Failed to restore session. Please log in again.');
      } finally {
        setLoading(false);
      }
    };
    loadStoredUser();
  }, []);

  const register = async (username, password) => {
    try {
      setError(null);
      setLoading(true);

      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('username', '==', username.toLowerCase()));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const errorMessage = 'This username is already taken. Please choose a different one.';
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      const newUser = {
        username: username.toLowerCase(),
        displayName: username,
        password: password,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(usersRef, newUser);
      const userData = { ...newUser, id: docRef.id };

      const safeUserData = { id: userData.id, username: userData.username, displayName: userData.displayName, createdAt: userData.createdAt };
      await AsyncStorage.setItem('studySync_user', JSON.stringify(safeUserData));
      setUser(safeUserData);

      return safeUserData;
    } catch (err) {
      const errorMessage = err.message || 'Registration failed. Please try again.';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username, password) => {
    try {
      setError(null);
      setLoading(true);

      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('username', '==', username.toLowerCase()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        const errorMessage = 'Username not found. Please register first.';
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      const userData = querySnapshot.docs[0].data();

      if (userData.password !== password) {
        const errorMessage = 'Incorrect password. Please try again.';
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      const safeUserData = { id: querySnapshot.docs[0].id, username: userData.username, displayName: userData.displayName, createdAt: userData.createdAt };

      await AsyncStorage.setItem('studySync_user', JSON.stringify(safeUserData));
      setUser(safeUserData);

      return safeUserData;
    } catch (err) {
      const errorMessage = err.message || 'Login failed. Please try again.';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      setError(null);
      await AsyncStorage.removeItem('studySync_user');
      setUser(null);
    } catch (err) {
      Alert.alert('Logout Error', err.message || 'Failed to log out. Please try again.');
      setError(err.message);
      throw err;
    }
  };

  const value = {
    user,
    loading,
    error,
    register,
    login,
    logout,
  };

  return (
    <FirebaseAuthContext.Provider value={value}>
      {children}
    </FirebaseAuthContext.Provider>
  );
};

export default db;
