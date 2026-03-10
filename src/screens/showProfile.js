import { View, Text, StyleSheet, TextInput, TouchableOpacity, Image, Alert, ScrollView } from "react-native";
import React, { useState, useContext } from "react";
import { SaveProfile } from "../context/SaveProfile";
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";
import { collection, deleteDoc, doc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebaseConfig';


const showProfile = ({navigation}) => {
    const { state, dispatch } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const [loading, setLoading] = useState(false);
    
    // Get the latest profile (last item in the profiles array)
    const profile = state.profiles.length > 0 ? state.profiles[state.profiles.length - 1] : null;

    const handleResetAll = async () => {
        Alert.alert(
            "Reset All Data",
            "Are you sure you want to delete ALL data in the app? This action cannot be undone.",
            [
                { text: "Cancel", onPress: () => {} },
                {
                    text: "Delete All",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            if (user) {
                                // Delete all profiles
                                const profilesQuery = query(collection(db, 'profiles'), where('userId', '==', user.id));
                                const profilesSnapshot = await getDocs(profilesQuery);
                                for (const docItem of profilesSnapshot.docs) {
                                    await deleteDoc(doc(db, 'profiles', docItem.id));
                                }

                                // Delete all schedules
                                const schedulesQuery = query(collection(db, 'schedule'), where('userId', '==', user.id));
                                const schedulesSnapshot = await getDocs(schedulesQuery);
                                for (const docItem of schedulesSnapshot.docs) {
                                    await deleteDoc(doc(db, 'schedule', docItem.id));
                                }

                                // Delete all exams
                                const examsQuery = query(collection(db, 'exams'), where('userId', '==', user.id));
                                const examsSnapshot = await getDocs(examsQuery);
                                for (const docItem of examsSnapshot.docs) {
                                    await deleteDoc(doc(db, 'exams', docItem.id));
                                }

                                // Delete all tasks
                                const tasksQuery = query(collection(db, 'tasks'), where('userId', '==', user.id));
                                const tasksSnapshot = await getDocs(tasksQuery);
                                for (const docItem of tasksSnapshot.docs) {
                                    await deleteDoc(doc(db, 'tasks', docItem.id));
                                }
                            }

                            // Reset local state
                            dispatch({ type: 'RESET_ALL' });
                            setLoading(false);
                            Alert.alert("Success", "All data has been cleared");
                        } catch (error) {
                            setLoading(false);
                            Alert.alert("Error", "Failed to reset data: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    }

    if (!profile) {
        return (
            <View style={styles.container}>
                <Text style={styles.noDataText}>No profile registered yet</Text>
                <TouchableOpacity 
                    style={styles.buttonStyle}
                    onPress={() => navigation.navigate("Profile")}
                >
                    <Text style={{...styles.buttonText, color: 'black', fontWeight: 'bold'}}>Go to Register Profile</Text>
                </TouchableOpacity>
            </View>
        )
    }

    return (
        <ScrollView style={styles.container}>
            <Text style={styles.title}>Profile Information</Text>
            
            {profile.image && (
                <View style={styles.imageContainer}>
                    <Image style={styles.profileImage} source={{uri: profile.image}} />
                </View>
            )}
            
            <View style={styles.infoContainer}>
                <Text style={styles.label}>Name:</Text>
                <Text style={styles.value}>{profile.name}</Text>
            </View>

            <View style={styles.infoContainer}>
                <Text style={styles.label}>Faculty:</Text>
                <Text style={styles.value}>{profile.faculty}</Text>
            </View>

            <View style={styles.infoContainer}>
                <Text style={styles.label}>Major:</Text>
                <Text style={styles.value}>{profile.major}</Text>
            </View>

            <View style={styles.infoContainer}>
                <Text style={styles.label}>Year:</Text>
                <Text style={styles.value}>{profile.year || 'N/A'}</Text>
            </View>

            <TouchableOpacity 
                style={{...styles.buttonStyle, backgroundColor: 'lightcoral'}}
                onPress={async () => {
                    try {
                        setLoading(true);
                        if (user && profile.id) {
                            await deleteDoc(doc(db, 'profiles', profile.id));
                        }
                        dispatch({type: 'CLEAR_DATA'});
                        setLoading(false);
                        navigation.navigate("Profile");
                    } catch (error) {
                        setLoading(false);
                        Alert.alert("Error", "Failed to clear profile: " + error.message);
                    }
                }}
                disabled={loading}
            >
                <Text style={styles.buttonText}>{loading ? 'Clearing...' : 'Clear Profile'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.resetButton} onPress={handleResetAll} disabled={loading}>
                <Text style={styles.resetButtonText}>{loading ? '⏳ Resetting...' : '🗑️ Reset All Data'}</Text>
            </TouchableOpacity>
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: '#f5f5f5',
    },
    title: {
        fontSize: 26,
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
        marginTop: 10,
    },
    imageContainer: {
        alignItems: 'center',
        marginBottom: 25,
    },
    profileImage: {
        width: 150,
        height: 150,
        borderRadius: 75,
        borderWidth: 2,
        borderColor: '#007AFF',
    },
    infoContainer: {
        backgroundColor: 'white',
        padding: 15,
        marginBottom: 12,
        borderRadius: 8,
        borderLeftWidth: 4,
        borderLeftColor: '#007AFF',
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
        marginBottom: 5,
    },
    value: {
        fontSize: 16,
        fontWeight: '500',
        color: '#000',
    },
    noDataText: {
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 20,
        color: '#666',
    },
    buttonStyle: {
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 10,
        marginTop: 20,
    },
    buttonText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    },
    resetButton: {
        backgroundColor: '#f44336',
        borderRadius: 10,
        padding: 16,
        alignItems: 'center',
        marginTop: 15,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    },
    resetButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
});

export default showProfile;
    