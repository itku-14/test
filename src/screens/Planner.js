import React, { useState, useContext } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, TextInput, Platform } from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { SaveProfile } from "../context/SaveProfile";
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";

const Planner = ({navigation}) => {
    const { dispatch, state } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const [showModal, setShowModal] = useState(false);
    const [quickTask, setQuickTask] = useState({ name: '', description: '', dueDate: new Date(), startTime: new Date(), endTime: new Date() });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePickerStart, setShowTimePickerStart] = useState(false);
    const [showTimePickerEnd, setShowTimePickerEnd] = useState(false);
    const [loading, setLoading] = useState(false);
    const activities = state.activities || [];
    const schedule = state.schedule || [];

    const handleQuickAdd = async () => {
        if (!quickTask.name) {
            Alert.alert("Error", "Please fill in the activity name");
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selected = new Date(quickTask.dueDate);
        selected.setHours(0, 0, 0, 0);
        if (selected < today) {
            Alert.alert("Invalid Date", "Please select today or a future date.");
            return;
        }

        if (quickTask.endTime <= quickTask.startTime) {
            Alert.alert("Invalid Time", "End time must be after start time.");
            return;
        }

        // Time overlap detection
        const newStartMin = quickTask.startTime.getHours() * 60 + quickTask.startTime.getMinutes();
        const newEndMin = quickTask.endTime.getHours() * 60 + quickTask.endTime.getMinutes();
        const newDateStr = quickTask.dueDate.toISOString().split('T')[0];
        const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const newDayName = daysOfWeek[quickTask.dueDate.getDay()];

        const timeStrToMinutes = (timeStr) => {
            if (!timeStr) return 0;
            // Support both 24h ("13:30") and 12h ("01:30 PM") formats
            const match24 = timeStr.match(/^(\d{1,2}):(\d{2})$/);
            if (match24) return parseInt(match24[1]) * 60 + parseInt(match24[2]);
            const match12 = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
            if (!match12) return 0;
            let hours = parseInt(match12[1]);
            const minutes = parseInt(match12[2]);
            const period = match12[3].toUpperCase();
            if (period === 'PM' && hours !== 12) hours += 12;
            if (period === 'AM' && hours === 12) hours = 0;
            return hours * 60 + minutes;
        };

        const overlappingActivity = activities.find(act => {
            if (!act.startTime || !act.endTime) return false;
            if (act.dueDate !== newDateStr) return false;
            const existStart = timeStrToMinutes(act.startTime);
            const existEnd = timeStrToMinutes(act.endTime);
            return newStartMin < existEnd && newEndMin > existStart;
        });

        const overlappingClass = schedule.find(cls => {
            if (cls.day !== newDayName) return false;
            const existStart = timeStrToMinutes(cls.startTime);
            const existEnd = timeStrToMinutes(cls.endTime);
            return newStartMin < existEnd && newEndMin > existStart;
        });

        if (overlappingActivity) {
            Alert.alert(
                "⚠️ Time Conflict",
                `This activity overlaps with "${overlappingActivity.name}" (${overlappingActivity.startTime} - ${overlappingActivity.endTime}).

Please choose a different time.`
            );
            return;
        }

        if (overlappingClass) {
            Alert.alert(
                "⚠️ Time Conflict",
                `This activity overlaps with class "${overlappingClass.subject}" (${overlappingClass.startTime} - ${overlappingClass.endTime}) on ${newDayName}.

Please choose a different time.`
            );
            return;
        }

        setLoading(true);
        try {
            const activityData = {
                name: quickTask.name,
                description: quickTask.description,
                dueDate: quickTask.dueDate.toISOString().split('T')[0],
                startTime: quickTask.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
                endTime: quickTask.endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
            };

            // Save to Firestore (onSnapshot listener will update state automatically)
            if (user) {
                await addDoc(collection(db, 'activities'), {
                    ...activityData,
                    userId: user.id,
                    createdAt: new Date()
                });
            }

            Alert.alert("Success", "Activity added successfully");
            setQuickTask({ name: '', description: '', dueDate: new Date(), startTime: new Date(), endTime: new Date() });
            setShowModal(false);
            setLoading(false);
        } catch (error) {
            setLoading(false);
            Alert.alert("Error", "Failed to add activity: " + error.message);
        }
    };

    const handleDeleteActivity = async (activityId) => {
        if (!activityId) {
            Alert.alert("Error", "Cannot delete activity - no ID found");
            return;
        }
        Alert.alert(
            "Delete Activity",
            "Are you sure you want to delete this activity?",
            [
                { text: "Cancel", onPress: () => {} },
                {
                    text: "Delete",
                    onPress: async () => {
                        try {
                            if (user) {
                                await deleteDoc(doc(db, 'activities', activityId));
                            }
                            dispatch({ type: 'DELETE_ACTIVITY', payload: activityId });
                            Alert.alert("Success", "Activity deleted successfully");
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete activity: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    };

    const handleDateChange = (event, selectedDate) => {
        if (Platform.OS === 'android') {
            setShowDatePicker(false);
        }
        if (selectedDate) {
            setQuickTask({ ...quickTask, dueDate: selectedDate });
        }
    };

    const handleStartTimeChange = (event, selectedTime) => {
        if (Platform.OS === 'android') setShowTimePickerStart(false);
        if (selectedTime) setQuickTask(prev => ({ ...prev, startTime: selectedTime }));
    };

    const handleEndTimeChange = (event, selectedTime) => {
        if (Platform.OS === 'android') setShowTimePickerEnd(false);
        if (selectedTime) setQuickTask(prev => ({ ...prev, endTime: selectedTime }));
    };

    return (
        <ScrollView style={styles.container}>
            <View style={styles.navigationContainer}>
                <TouchableOpacity 
                    style={{...styles.navButton, backgroundColor: 'lightgreen'}}            
                >
                    <Text style={styles.navButtonText}>Activity</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={{...styles.navButton, backgroundColor: 'lightgrey'}}
                    onPress={() => navigation.navigate("StudyPlan")}
                >
                    <Text style={styles.navButtonText}>Study Plan</Text>
                </TouchableOpacity>
            </View>

            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Activity</Text>
                <Text style={styles.dateText}>{new Date().toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                })}</Text>
            </View>

            {/* Activity Card */}
            <View style={styles.card}>
                <Text style={styles.cardTitle}>📚 Activity</Text>
                {activities.length > 0 ? (
                    <View>
                        {activities.map((activity, index) => (
                            <View key={activity.id || index} style={styles.itemContainer}>
                                <View style={styles.activityItem}>
                                    <Text style={styles.activityName}>{activity.name}</Text>
                                    {activity.description ? (
                                        <Text style={styles.activityDescription}>{activity.description}</Text>
                                    ) : null}
                                    <Text style={styles.activityDate}>📅 {new Date(activity.dueDate).toLocaleDateString()}</Text>
                                    {activity.startTime && activity.endTime ? (
                                        <Text style={styles.activityTime}>🕐 {activity.startTime} - {activity.endTime}</Text>
                                    ) : null}
                                </View>
                                <TouchableOpacity 
                                    style={styles.deleteButton}
                                    onPress={() => handleDeleteActivity(activity.id)}
                                >
                                    <Text style={styles.deleteButtonText}>🗑️</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </View>
                ) : (
                    <Text style={styles.noDataText}>No activities yet</Text>
                )}
            </View>

            {/* Quick Add Button */}
            <TouchableOpacity 
                style={styles.quickAddButton}
                onPress={() => setShowModal(true)}
            >
                <Text style={styles.quickAddText}>➕ Add Activity</Text>
            </TouchableOpacity>

            {/* Add Activity Modal */}
            <Modal
                visible={showModal}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setShowModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Add Activity</Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Activity name"
                            value={quickTask.name}
                            onChangeText={(text) => setQuickTask({...quickTask, name: text})}
                        />

                        <TextInput
                            style={[styles.input, {height: 100, textAlignVertical: 'top'}]}
                            placeholder="Activity description (optional)"
                            multiline={true}
                            numberOfLines={4}
                            value={quickTask.description}
                            onChangeText={(text) => setQuickTask({...quickTask, description: text})}
                        />

                        <TouchableOpacity 
                            style={styles.datePickerButton}
                            onPress={() => setShowDatePicker(true)}
                        >
                            <Text style={styles.datePickerText}>
                                Due: {quickTask.dueDate.toLocaleDateString()}
                            </Text>
                        </TouchableOpacity>

                        {showDatePicker && (
                            <DateTimePicker
                                value={quickTask.dueDate}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                minimumDate={new Date()}
                                onChange={handleDateChange}
                            />
                        )}

                        <TouchableOpacity
                            style={styles.datePickerButton}
                            onPress={() => setShowTimePickerStart(true)}
                        >
                            <Text style={styles.datePickerText}>
                                Start: {quickTask.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                            </Text>
                        </TouchableOpacity>

                        {showTimePickerStart && (
                            <DateTimePicker
                                value={quickTask.startTime}
                                mode="time"
                                display={Platform.OS === 'default' ? 'default' : 'spinner'}
                                is24Hour={true}
                                locale="en-GB"
                                onChange={handleStartTimeChange}
                            />
                        )}

                        <TouchableOpacity
                            style={styles.datePickerButton}
                            onPress={() => setShowTimePickerEnd(true)}
                        >
                            <Text style={styles.datePickerText}>
                                End: {quickTask.endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                            </Text>
                        </TouchableOpacity>

                        {showTimePickerEnd && (
                            <DateTimePicker
                                value={quickTask.endTime}
                                mode="time"
                                display={Platform.OS === 'default' ? 'default' : 'spinner'}
                                is24Hour={true}
                                locale="en-GB"
                                onChange={handleEndTimeChange}
                            />
                        )}

                        <View style={styles.modalButtonContainer}>
                            <TouchableOpacity 
                                style={{...styles.modalButton, backgroundColor: loading ? '#A5D6A7' : '#4CAF50'}}
                                onPress={handleQuickAdd}
                                disabled={loading}
                            >
                                <Text style={styles.modalButtonText}>{loading ? 'Adding...' : 'Add'}</Text>
                            </TouchableOpacity>

                            <TouchableOpacity 
                                style={{...styles.modalButton, backgroundColor: '#f44336'}}
                                onPress={() => setShowModal(false)}
                                disabled={loading}
                            >
                                <Text style={styles.modalButtonText}>Cancel</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
        padding: 15,
    },
    header: {
        marginBottom: 20,
        marginTop: 10,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#333',
    },
    dateText: {
        fontSize: 14,
        color: '#666',
        marginTop: 5,
    },
    card: {
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 12,
        color: '#333',
    },
    itemContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    activityItem: {
        flex: 1,
        backgroundColor: '#E8F5E9',
        borderRadius: 8,
        padding: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#4CAF50',
    },
    activityName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#2E7D32',
        marginBottom: 4,
    },
    activityDescription: {
        fontSize: 13,
        color: '#555',
        marginBottom: 5,
        lineHeight: 18,
    },
    activityDate: {
        fontSize: 12,
        color: '#777',
    },
    activityTime: {
        fontSize: 12,
        color: '#4CAF50',
        fontWeight: '500',
        marginTop: 3,
    },
    noDataText: {
        fontSize: 14,
        color: '#999',
        textAlign: 'center',
        paddingVertical: 15,
        fontStyle: 'italic',
    },
    quickAddButton: {
        backgroundColor: '#4CAF50',
        borderRadius: 10,
        padding: 16,
        alignItems: 'center',
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    },
    quickAddText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    navigationContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    navButton: {
        flex: 1,
        padding: 12,
        marginHorizontal: 5,
        borderRadius: 8,
        alignItems: 'center',
    },
    navButtonText: {
        color: 'black',
        fontWeight: '600',
        fontSize: 14,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: 'white',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 30,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 15,
        textAlign: 'center',
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        marginBottom: 12,
        fontSize: 14,
    },
    datePickerButton: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        marginBottom: 15,
        alignItems: 'center',
    },
    datePickerText: {
        fontSize: 14,
        color: '#333',
        fontWeight: '500',
    },
    modalButtonContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 15,
    },
    modalButton: {
        flex: 1,
        padding: 12,
        borderRadius: 8,
        alignItems: 'center',
        marginHorizontal: 5,
    },
    modalButtonText: {
        color: 'white',
        fontWeight: '600',
        fontSize: 14,
    },
    deleteButton: {
        padding: 8,
        paddingHorizontal: 10,
        backgroundColor: '#fff3f3',
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#ff6b6b',
        marginLeft: 8,
    },
    deleteButtonText: {
        fontSize: 18,
    },
});

export default Planner;