import React, { useState, useContext } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Image, Alert, ScrollView } from "react-native";
import { SaveProfile } from "../context/SaveProfile";
import { Picker } from '@react-native-picker/picker';
import * as ImagePicker from 'expo-image-picker';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";
import { uploadImageToCloudinary } from '../utils/cloudinary';

const CreateProfile = ({ navigation }) => {
    const { dispatch } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const [form, setForm] = useState({
        name: '',
        faculty: '',
        major: '',
        year: '',
        image: null,
    })
    const [loading, setLoading] = useState(false);

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.5
        });
        if (!result.canceled) {
            setForm({ ...form, image: result.assets[0].uri });
        }
    }

    const handleRegister = async () => {
        if (!form.name || !form.faculty || !form.major || !form.year || !form.image) {
            return Alert.alert("Error", "Please fill all fields");
        }

        setLoading(true);
        try {
            // Upload image to Cloudinary
            const imageUrl = await uploadImageToCloudinary(form.image);

            const profilePayload = { ...form, image: imageUrl };

            // Save to local state
            dispatch({ type: 'ADD_ITEM', payload: profilePayload });

            // Save to Firebase
            if (user) {
                await addDoc(collection(db, 'profiles'), {
                    name: form.name,
                    faculty: form.faculty,
                    major: form.major,
                    year: form.year,
                    image: imageUrl,
                    userId: user.id,
                    createdAt: new Date()
                });
            }

            Alert.alert("Success", "Profile created successfully");
            setLoading(false);
            navigation.navigate("Profile");
        } catch (error) {
            setLoading(false);
            Alert.alert("Error", "Failed to save profile: " + error.message);
        }
    }

    return (
        <ScrollView style={styles.container}>
            <View style={{ alignItems: 'center', marginBottom: 20 }}>
                <Text style={styles.title}>Create Your Profile</Text>
                <TouchableOpacity style={styles.imgPicker} onPress={pickImage}>
                    {form.image ? <Image style={styles.image} source={{ uri: form.image }} /> : <Text>Select Profile Image</Text>}
                </TouchableOpacity>
            </View>
            <Text style={styles.text}>Name</Text>
            <TextInput style={styles.input} placeholder="Name" onChangeText={(text) => setForm({ ...form, name: text })} />
            <Text style={styles.text}>Faculty</Text>
            <TextInput style={styles.input} placeholder="Faculty" onChangeText={(text) => setForm({ ...form, faculty: text })} />
            <Text style={styles.text}>Major</Text>
            <TextInput style={styles.input} placeholder="Major" onChangeText={(text) => setForm({ ...form, major: text })} />
            <Text style={styles.text}>Year</Text>
            <View style={styles.pickerContainer}>
                <Picker
                    selectedValue={form.year}
                    onValueChange={(itemValue) => setForm({ ...form, year: itemValue })}
                    mode="dropdown"
                >
                    <Picker.Item label="Select Year" value="" />
                    <Picker.Item label="1" value="1" />
                    <Picker.Item label="2" value="2" />
                    <Picker.Item label="3" value="3" />
                    <Picker.Item label="4" value="4" />
                    <Picker.Item label="5" value="5" />
                    <Picker.Item label="6" value="6" />
                </Picker>
            </View>

            <TouchableOpacity style={styles.buttonStyle} onPress={handleRegister} disabled={loading}>
                <Text style={styles.buttonText}>{loading ? 'Creating...' : 'Create Profile'}</Text>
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
        marginTop: 15,
        fontWeight: 'bold',
        paddingBottom: 20,
        color: '#333',
    },
    input: {
        borderWidth: 1,
        paddingHorizontal: 15,
        marginBottom: 15,
        borderRadius: 8,
        borderColor: '#ccc',
        backgroundColor: 'white',
    },
    buttonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    buttonStyle: {
        backgroundColor: '#4CAF50',
        borderRadius: 10,
        padding: 16,
        alignItems: 'center',
        marginTop: 20,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    },
    imgPicker: {
        width: 150,
        height: 150,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
        borderRadius: 75,
        borderWidth: 1,
        borderColor: '#ccc',
        backgroundColor: '#f0f0f0',
    },
    image: {
        width: '100%',
        height: '100%',
        borderWidth: 2,
        borderRadius: 75,
    },
    pickerContainer: {
        height: 40,
        borderColor: '#ccc',
        backgroundColor: 'white',
        borderWidth: 1,
        borderRadius: 5,
        marginBottom: 15,
        justifyContent: 'center',
    },
    text: {
        fontSize: 18,
        marginBottom: 10,
        fontWeight: 'bold',
        marginLeft: 10,
        color: '#333',
    },
});

export default CreateProfile;
