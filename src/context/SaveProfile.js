import React, { createContext, useReducer, useEffect, useContext, useRef } from 'react';
import { db } from '../../firebaseConfig';
import {
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    where,
} from 'firebase/firestore';
import { FirebaseAuthContext } from './FirebaseAuthContext';

export const SaveProfile = createContext();

const inventoryReducer = (state, action) => {
    switch (action.type) {
        case 'ADD_ITEM':
            return {
                ...state,
                profiles: [...state.profiles, {...action.payload, id: action.payload.id || Date.now().toString()}]
            };

        case 'UPDATE_ITEM':
            return {
                ...state,
                profiles: state.profiles.map(item => item.id === action.payload.id ? action.payload : item)
            };
        
        case 'CLEAR_DATA':
            return {
                ...state,
                profiles: []
            };

        case 'ADD_SCHEDULE':
            return {
                ...state,
                schedule: [...state.schedule, {...action.payload, id: action.payload.id || Date.now().toString()}]
            };

        case 'UPDATE_SCHEDULE':
            return {
                ...state,
                schedule: state.schedule.map(item => item.id === action.payload.id ? action.payload : item)
            };

        case 'DELETE_SCHEDULE':
            const deletedClass = state.schedule.find(item => item.id === action.payload);
            const classNumber = deletedClass ? deletedClass.classNumber : null;
            
            const updatedSchedule = state.schedule.filter(item => item.id !== action.payload);
            
            let updatedExams = state.exams;
            if (classNumber) {
                updatedExams = state.exams.filter(exam => exam.classNumber !== classNumber);
            }
            
            return {
                ...state,
                schedule: updatedSchedule,
                exams: updatedExams
            };

        case 'ADD_TASK':
            return {
                ...state,
                tasks: [...state.tasks, {...action.payload, id: action.payload.id || Date.now().toString()}]
            };

        case 'UPDATE_TASK':
            return {
                ...state,
                tasks: state.tasks.map(item => item.id === action.payload.id ? action.payload : item)
            };

        case 'ADD_ACTIVITY':
            return {
                ...state,
                activities: [...state.activities, {...action.payload, id: action.payload.id || Date.now().toString()}]
            };

        case 'DELETE_ACTIVITY':
            return {
                ...state,
                activities: state.activities.filter(item => item.id !== action.payload)
            };

        case 'SET_ACTIVITIES':
            return {
                ...state,
                activities: action.payload
            };

        case 'DELETE_TASK':
            return {
                ...state,
                tasks: state.tasks.filter(item => item.id !== action.payload)
            };

        case 'ADD_EXAM':
            const examWithId = {
                ...action.payload,
                id: action.payload.id || Date.now().toString()
            };
            return {
                ...state,
                exams: [...state.exams, examWithId]
            };

        case 'DELETE_EXAM':
            const idToDelete = String(action.payload);
            const filteredExams = state.exams.filter(item => {
                const itemId = String(item.id);
                return itemId !== idToDelete;
            });
            return {
                ...state,
                exams: filteredExams
            };

        case 'SET_PROFILES':
            return {
                ...state,
                profiles: action.payload
            };

        case 'SET_SCHEDULE':
            return {
                ...state,
                schedule: action.payload
            };

        case 'SET_EXAMS':
            return {
                ...state,
                exams: action.payload
            };

        case 'SET_TASKS':
            return {
                ...state,
                tasks: action.payload
            };

        case 'RESET_ALL':
            return {
                profiles: [],
                schedule: [],
                exams: [],
                tasks: [],
                activities: []
            };
            
        default:
            return state;
    }
}

const initialState = {
    profiles: [],
    schedule: [],
    exams: [],
    tasks: [],
    activities: []
}

export const InventoryProvider = ({ children }) => {
    const [state, dispatch] = useReducer(inventoryReducer, initialState);
    const { user } = useContext(FirebaseAuthContext);
    const [loading, setLoading] = React.useState(true);
    const unsubscribesRef = useRef([]);

    // Cleanup all listeners on unmount or user change
    useEffect(() => {
        return () => {
            unsubscribesRef.current.forEach(unsubscribe => {
                if (typeof unsubscribe === 'function') {
                    unsubscribe();
                }
            });
            unsubscribesRef.current = [];
        };
    }, []);

    // Combined listener setup
    useEffect(() => {
        if (!user) {
            setLoading(false);
            // Clear all data when logged out
            dispatch({ type: 'RESET_ALL' });
            // Clean up previous listeners
            unsubscribesRef.current.forEach(unsub => {
                if (typeof unsub === 'function') unsub();
            });
            unsubscribesRef.current = [];
            return;
        }

        // Subscribe to profiles collection
        const profilesQuery = query(
            collection(db, 'profiles'),
            where('userId', '==', user.id)
        );

        const profilesUnsub = onSnapshot(profilesQuery, (snapshot) => {
            const profiles = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            dispatch({ type: 'SET_PROFILES', payload: profiles });
        }, (error) => {
            console.error('Error syncing profiles:', error);
        });

        // Subscribe to schedule collection
        const scheduleQuery = query(
            collection(db, 'schedule'),
            where('userId', '==', user.id)
        );

        const scheduleUnsub = onSnapshot(scheduleQuery, (snapshot) => {
            const schedule = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            dispatch({ type: 'SET_SCHEDULE', payload: schedule });
            setLoading(false);
        }, (error) => {
            console.error('Error syncing schedule:', error);
        });

        // Subscribe to exams collection
        const examsQuery = query(
            collection(db, 'exams'),
            where('userId', '==', user.id)
        );

        const examsUnsub = onSnapshot(examsQuery, (snapshot) => {
            const exams = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            dispatch({ type: 'SET_EXAMS', payload: exams });
        }, (error) => {
            console.error('Error syncing exams:', error);
        });

        // Subscribe to tasks collection
        const tasksQuery = query(
            collection(db, 'tasks'),
            where('userId', '==', user.id)
        );

        const tasksUnsub = onSnapshot(tasksQuery, (snapshot) => {
            const tasks = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            dispatch({ type: 'SET_TASKS', payload: tasks });
        }, (error) => {
            console.error('Error syncing tasks:', error);
        });

        // Subscribe to activities collection
        const activitiesQuery = query(
            collection(db, 'activities'),
            where('userId', '==', user.id)
        );

        const activitiesUnsub = onSnapshot(activitiesQuery, (snapshot) => {
            const activities = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            dispatch({ type: 'SET_ACTIVITIES', payload: activities });
        }, (error) => {
            console.error('Error syncing activities:', error);
        });

        // Store all unsubscribes
        unsubscribesRef.current = [profilesUnsub, scheduleUnsub, examsUnsub, tasksUnsub, activitiesUnsub];

        // Cleanup on user change
        return () => {
            unsubscribesRef.current.forEach(unsub => {
                if (typeof unsub === 'function') unsub();
            });
            unsubscribesRef.current = [];
        };
    }, [user]);

    return (
        <SaveProfile.Provider value={{ state, dispatch, loading }}>
            {children}
        </SaveProfile.Provider>
    )
}
