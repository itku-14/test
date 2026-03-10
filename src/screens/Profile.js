import { View, Text, StyleSheet, TextInput, TouchableOpacity, Image, Alert, ScrollView, Modal } from "react-native";
import React, { useState, useContext, useEffect } from "react";
import { SaveProfile } from "../context/SaveProfile";
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";
import { collection, addDoc, updateDoc, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import * as ImagePicker from 'expo-image-picker';
import { uploadImageToCloudinary } from '../utils/cloudinary';
import { Picker } from '@react-native-picker/picker';


const Profile = ({ navigation }) => {
    const { state, dispatch } = useContext(SaveProfile);
    const { user, logout } = useContext(FirebaseAuthContext);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [showYearPicker, setShowYearPicker] = useState(false);
    
    const [faculty, setFaculty] = useState('');
    const [major, setMajor] = useState('');
    const [year, setYear] = useState('');
    const [image, setImage] = useState(null);

    const yearOptions = ['1', '2', '3', '4', '5', '6', '7', '8'];

    // Get the latest profile (last item in the profiles array)
    const profile = state.profiles.length > 0 ? state.profiles[state.profiles.length - 1] : null;

    // Initialize form when profile loads
    useEffect(() => {
        if (profile) {
            setFaculty(profile.faculty || '');
            setMajor(profile.major || '');
            setYear(profile.year || '');
            setImage(profile.image || null);
        }
    }, [profile]);

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission required', 'Please allow access to your photo library.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });
        if (!result.canceled) {
            setImage(result.assets[0].uri);
        }
    };

    const handleSave = async () => {
        if (!faculty.trim() || !major.trim() || !year.trim()) {
            Alert.alert("Error", "Please fill in all fields");
            return;
        }

        setIsSaving(true);
        try {
            // Upload to Cloudinary if a new local image was picked
            let imageUrl = image;
            if (image && !image.startsWith('http')) {
                imageUrl = await uploadImageToCloudinary(image);
                setImage(imageUrl);
            }

            const profileData = {
                faculty: faculty.trim(),
                major: major.trim(),
                year: year.trim(),
                image: imageUrl || null,
                userId: user.id,
                updatedAt: new Date()
            };

            if (profile && profile.id) {
                // Update existing profile
                await updateDoc(doc(db, 'profiles', profile.id), profileData);
                dispatch({
                    type: 'UPDATE_ITEM',
                    payload: { ...profile, ...profileData, id: profile.id }
                });
            } else {
                // Create new profile
                const docRef = await addDoc(collection(db, 'profiles'), profileData);
                dispatch({
                    type: 'ADD_ITEM',
                    payload: { ...profileData, id: docRef.id }
                });
            }

            Alert.alert("Success", "Profile updated successfully");
            setIsEditing(false);
        } catch (error) {
            Alert.alert("Error", "Failed to save profile: " + error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure you want to logout?",
            [
                { text: "Cancel", onPress: () => { } },
                {
                    text: "Logout",
                    onPress: async () => {
                        try {
                            await logout();
                        } catch (error) {
                            Alert.alert("Error", "Failed to logout: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    }

    const handleDeleteProfile = () => {
        Alert.alert(
            "Delete All Data",
            "Are you sure you want to delete your profile and ALL app data? This action cannot be undone.",
            [
                { text: "Cancel", onPress: () => { } },
                {
                    text: "Delete All",
                    onPress: async () => {
                        try {
                            if (user) {
                                // Delete all profiles
                                const profilesQuery = query(collection(db, 'profiles'), where('userId', '==', user.id));
                                const profilesSnapshot = await getDocs(profilesQuery);
                                for (const docItem of profilesSnapshot.docs) {
                                    await deleteDoc(doc(db, 'profiles', docItem.id));
                                }

                                // Delete all schedules (timetable data)
                                const schedulesQuery = query(collection(db, 'schedule'), where('userId', '==', user.id));
                                const schedulesSnapshot = await getDocs(schedulesQuery);
                                for (const docItem of schedulesSnapshot.docs) {
                                    await deleteDoc(doc(db, 'schedule', docItem.id));
                                }

                                // Delete all exams (planner data)
                                const examsQuery = query(collection(db, 'exams'), where('userId', '==', user.id));
                                const examsSnapshot = await getDocs(examsQuery);
                                for (const docItem of examsSnapshot.docs) {
                                    await deleteDoc(doc(db, 'exams', docItem.id));
                                }

                                // Delete all tasks (dashboard data)
                                const tasksQuery = query(collection(db, 'tasks'), where('userId', '==', user.id));
                                const tasksSnapshot = await getDocs(tasksQuery);
                                for (const docItem of tasksSnapshot.docs) {
                                    await deleteDoc(doc(db, 'tasks', docItem.id));
                                }
                            }

                            // Clear from local state
                            dispatch({ type: 'RESET_ALL' });
                            Alert.alert("Success", "All data deleted successfully");
                            setIsEditing(false);
                            setFaculty('');
                            setMajor('');
                            setYear('');
                            setImage(null);
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete data: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    }

    return (
        <ScrollView style={styles.container}>
            <Text style={styles.title}>My Profile</Text>

            {/* Profile Picture */}
            <View style={styles.avatarContainer}>
                <TouchableOpacity onPress={isEditing ? pickImage : undefined} style={styles.avatarWrapper}>
                    {image ? (
                        <Image source={{ uri: image }} style={styles.avatar} />
                    ) : (
                        <View style={styles.avatarPlaceholder}>
                            <Text style={styles.avatarPlaceholderText}>👤</Text>
                        </View>
                    )}
                    {isEditing && (
                        <View style={styles.editBadge}>
                            <Text style={styles.editBadgeText}>✏️</Text>
                        </View>
                    )}
                </TouchableOpacity>
                {isEditing && (
                    <Text style={styles.changePhotoText}>Tap to change photo</Text>
                )}
            </View>

            {/* Username Section */}
            <View style={styles.usernameContainer}>
                <Text style={styles.usernameLabel}>Username</Text>
                <Text style={styles.usernameValue}>{user?.username}</Text>
            </View>

            {/* Faculty Section */}
            <View style={styles.sectionContainer}>
                <Text style={styles.label}>Faculty / วิทยาลัย</Text>
                {isEditing ? (
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your faculty"
                        placeholderTextColor="#999"
                        value={faculty}
                        onChangeText={setFaculty}
                        editable={!isSaving}
                    />
                ) : (
                    <Text style={styles.value}>{faculty || 'Not specified'}</Text>
                )}
            </View>

            {/* Major Section */}
            <View style={styles.sectionContainer}>
                <Text style={styles.label}>Major / สาขา</Text>
                {isEditing ? (
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your major"
                        placeholderTextColor="#999"
                        value={major}
                        onChangeText={setMajor}
                        editable={!isSaving}
                    />
                ) : (
                    <Text style={styles.value}>{major || 'Not specified'}</Text>
                )}
            </View>

            {/* Year Section */}
            <View style={styles.sectionContainer}>
                <Text style={styles.label}>Year / ชั้นปี</Text>
                {isEditing ? (
                    <TouchableOpacity
                        style={styles.pickerButton}
                        onPress={() => setShowYearPicker(true)}
                        disabled={isSaving}
                    >
                        <Text style={styles.pickerButtonText}>
                            {year ? `Year ${year}` : 'Select year...'}
                        </Text>
                        <Text style={styles.pickerArrow}>▼</Text>
                    </TouchableOpacity>
                ) : (
                    <Text style={styles.value}>{year ? `Year ${year}` : 'Not specified'}</Text>
                )}
            </View>

            {/* Year Picker Modal */}
            <Modal
                visible={showYearPicker}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setShowYearPicker(false)}
            >
                <TouchableOpacity
                    style={styles.yearModalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowYearPicker(false)}
                >
                    <View style={styles.yearModalContent}>
                        <Text style={styles.yearModalTitle}>Select Year / ชั้นปี</Text>
                        {yearOptions.map((y) => (
                            <TouchableOpacity
                                key={y}
                                style={[styles.yearOption, year === y && styles.yearOptionSelected]}
                                onPress={() => { setYear(y); setShowYearPicker(false); }}
                            >
                                <Text style={[styles.yearOptionText, year === y && styles.yearOptionTextSelected]}>
                                    Year {y}
                                </Text>
                                {year === y && <Text style={styles.yearCheckmark}>✓</Text>}
                            </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                            style={styles.yearCancelButton}
                            onPress={() => setShowYearPicker(false)}
                        >
                            <Text style={styles.yearCancelText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Action Buttons */}
            {isEditing ? (
                <>
                    <TouchableOpacity
                        style={[styles.buttonStyle, { backgroundColor: '#4CAF50' }]}
                        onPress={handleSave}
                        disabled={isSaving}
                    >
                        <Text style={styles.buttonText}>
                            {isSaving ? 'Saving...' : 'Save'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.buttonStyle, { backgroundColor: '#999' }]}
                        onPress={() => setIsEditing(false)}
                        disabled={isSaving}
                    >
                        <Text style={styles.buttonText}>Cancel</Text>
                    </TouchableOpacity>
                </>
            ) : (
                <>
                    <TouchableOpacity
                        style={[styles.buttonStyle, { backgroundColor: '#FF9800' }]}
                        onPress={() => setIsEditing(true)}
                    >
                        <Text style={styles.buttonText}>Edit Profile</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.buttonStyle, { backgroundColor: '#f44336' }]}
                        onPress={handleDeleteProfile}
                    >
                        <Text style={styles.buttonText}>Delete All</Text>
                    </TouchableOpacity>
                </>
            )}

            <TouchableOpacity
                style={[styles.buttonStyle, { backgroundColor: '#2196F3' }]}
                onPress={handleLogout}
            >
                <Text style={styles.buttonText}>Logout</Text>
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
        color: '#333',
        textAlign: 'center',
    },
    usernameContainer: {
        backgroundColor: '#4CAF50',
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,
        alignItems: 'center',
    },
    usernameLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: 'rgba(255, 255, 255, 0.8)',
        marginBottom: 5,
    },
    usernameValue: {
        fontSize: 20,
        fontWeight: 'bold',
        color: 'white',
    },
    sectionContainer: {
        backgroundColor: 'white',
        borderRadius: 8,
        padding: 15,
        marginBottom: 15,
        borderLeftWidth: 4,
        borderLeftColor: '#4CAF50',
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
        marginBottom: 8,
    },
    value: {
        fontSize: 16,
        fontWeight: '500',
        color: '#333',
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        fontSize: 14,
        backgroundColor: '#f9f9f9',
        color: '#333',
    },
    buttonStyle: {
        borderRadius: 10,
        padding: 14,
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    },
    buttonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    avatarContainer: {
        alignItems: 'center',
        marginBottom: 20,
    },
    avatarWrapper: {
        position: 'relative',
        width: 110,
        height: 110,
    },
    avatar: {
        width: 110,
        height: 110,
        borderRadius: 55,
        borderWidth: 3,
        borderColor: '#4CAF50',
    },
    avatarPlaceholder: {
        width: 110,
        height: 110,
        borderRadius: 55,
        backgroundColor: '#E8F5E9',
        borderWidth: 3,
        borderColor: '#4CAF50',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarPlaceholderText: {
        fontSize: 48,
    },
    editBadge: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        backgroundColor: '#FF9800',
        borderRadius: 14,
        width: 28,
        height: 28,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'white',
    },
    editBadgeText: {
        fontSize: 12,
    },
    changePhotoText: {
        marginTop: 8,
        fontSize: 13,
        color: '#FF9800',
        fontWeight: '500',
    },
    pickerButton: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        backgroundColor: '#f9f9f9',
    },
    pickerButtonText: {
        fontSize: 14,
        color: '#333',
    },
    pickerArrow: {
        fontSize: 12,
        color: '#666',
    },
    yearModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    yearModalContent: {
        backgroundColor: 'white',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 34,
    },
    yearModalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 16,
        color: '#333',
    },
    yearOption: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 8,
        marginBottom: 4,
    },
    yearOptionSelected: {
        backgroundColor: '#E8F5E9',
    },
    yearOptionText: {
        fontSize: 16,
        color: '#333',
    },
    yearOptionTextSelected: {
        color: '#4CAF50',
        fontWeight: '600',
    },
    yearCheckmark: {
        fontSize: 16,
        color: '#4CAF50',
        fontWeight: 'bold',
    },
    yearCancelButton: {
        marginTop: 8,
        paddingVertical: 14,
        borderRadius: 8,
        backgroundColor: '#f5f5f5',
        alignItems: 'center',
    },
    yearCancelText: {
        fontSize: 16,
        color: '#666',
        fontWeight: '500',
    },
});

export default Profile;