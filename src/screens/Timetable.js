import React, { useEffect, useState, useContext } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, TextInput, Platform, Picker } from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { SaveProfile } from "../context/SaveProfile";
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";

const Timetable = ({ navigation }) => {

    const DAY_OPTIONS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const [showModal, setShowModal] = useState(false);
    const [quickTask, setQuickTask] = useState({ class: '', classNumber: '', room: '', day: '', startTime: new Date(), endTime: new Date() });
    const [showTimePickerStart, setShowTimePickerStart] = useState(false);
    const [showTimePickerEnd, setShowTimePickerEnd] = useState(false);
    const { dispatch, state } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const schedule = state.schedule || [];
    const [loading, setLoading] = useState(false);

    const handleDeleteClass = async (classId) => {
        Alert.alert(
            "Delete Class",
            "Are you sure you want to delete this class and its associated exams?",
            [
                { text: "Cancel", onPress: () => { } },
                {
                    text: "Delete",
                    onPress: async () => {
                        try {
                            if (user) {
                                // Find the class to get its classNumber
                                const classItem = state.schedule.find(s => s.id === classId);
                                const classNumber = classItem?.classNumber;

                                // Delete the class from Firestore
                                await deleteDoc(doc(db, 'schedule', classId));

                                // Cascade: delete all exams with the same classNumber
                                if (classNumber) {
                                    const examsQuery = query(
                                        collection(db, 'exams'),
                                        where('userId', '==', user.id),
                                        where('classNumber', '==', classNumber)
                                    );
                                    const examsSnapshot = await getDocs(examsQuery);
                                    for (const examDoc of examsSnapshot.docs) {
                                        await deleteDoc(doc(db, 'exams', examDoc.id));
                                    }
                                }
                            }
                            // Delete from local state (reducer already cascades exams)
                            dispatch({ type: 'DELETE_SCHEDULE', payload: classId });
                            Alert.alert("Success", "Class and its associated exams deleted successfully");
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete class: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    };

    const handleQuickAdd = async () => {
        if (!quickTask.class || !quickTask.day) {
            Alert.alert("Error", "Please fill in class name and select a day");
            return;
        }

        if (quickTask.endTime <= quickTask.startTime) {
            Alert.alert("Invalid Time", "End time must be after start time.");
            return;
        }

        // Time overlap detection
        const newStartMin = quickTask.startTime.getHours() * 60 + quickTask.startTime.getMinutes();
        const newEndMin = quickTask.endTime.getHours() * 60 + quickTask.endTime.getMinutes();
        const newDay = quickTask.day;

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

        const overlappingClass = schedule.find(cls => {
            if (cls.day !== newDay) return false;
            const existStart = timeStrToMinutes(cls.startTime);
            const existEnd = timeStrToMinutes(cls.endTime);
            return newStartMin < existEnd && newEndMin > existStart;
        });

        // Check overlap with activities on any day matching selected day
        const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
        const overlappingActivity = (state.activities || []).find(act => {
            if (!act.startTime || !act.endTime || !act.dueDate) return false;
            const actDayName = dayNames[new Date(act.dueDate + 'T00:00:00').getDay()];
            if (actDayName !== newDay) return false;
            const existStart = timeStrToMinutes(act.startTime);
            const existEnd = timeStrToMinutes(act.endTime);
            return newStartMin < existEnd && newEndMin > existStart;
        });

        if (overlappingClass) {
            Alert.alert(
                "⚠️ Time Conflict",
                `This class overlaps with "${overlappingClass.subject}" (${overlappingClass.startTime} - ${overlappingClass.endTime}) on ${newDay}.\n\nPlease choose a different time.`
            );
            return;
        }

        if (overlappingActivity) {
            Alert.alert(
                "⚠️ Time Conflict",
                `This class overlaps with activity "${overlappingActivity.name}" (${overlappingActivity.startTime} - ${overlappingActivity.endTime}) on ${newDay}.\n\nPlease choose a different time.`
            );
            return;
        }

        setLoading(true);
        try {
            const startTime = quickTask.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
            const endTime = quickTask.endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

            const scheduleData = {
                subject: quickTask.class,
                classNumber: quickTask.classNumber,
                room: quickTask.room,
                day: quickTask.day,
                startTime: startTime,
                endTime: endTime,
            };

            // Save to Firestore only - let the real-time listener handle local state update
            if (user) {
                await addDoc(collection(db, 'schedule'), {
                    ...scheduleData,
                    userId: user.id,
                    createdAt: new Date()
                });
            }

            Alert.alert("Success", "Class added successfully");
            setQuickTask({ class: '', classNumber: '', day: '', room: '', startTime: new Date(), endTime: new Date() });
            setShowModal(false);
            setLoading(false);
        } catch (error) {
            setLoading(false);
            Alert.alert("Error", "Failed to add class: " + error.message);
        }
    };

    const handleStartTimeChange = (event, selectedTime) => {
        if (Platform.OS === 'android') {
            setShowTimePickerStart(false);
        }
        if (selectedTime) {
            setQuickTask(prev => ({ ...prev, startTime: selectedTime }));
            if (Platform.OS === 'ios') {
                setShowTimePickerStart(false);
            }
        }
    };

    const handleEndTimeChange = (event, selectedTime) => {
        if (Platform.OS === 'android') {
            setShowTimePickerEnd(false);
        }
        if (selectedTime) {
            setQuickTask(prev => ({ ...prev, endTime: selectedTime }));
            if (Platform.OS === 'ios') {
                setShowTimePickerEnd(false);
            }
        }
    };

    return (
        <ScrollView style={styles.container}>
            <View style={styles.navigationContainer}>
                <TouchableOpacity
                    style={{ ...styles.navButton, backgroundColor: 'lightgreen' }}
                >
                    <Text style={styles.navButtonText}>Class</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={{ ...styles.navButton, backgroundColor: 'lightgrey' }}
                    onPress={() => navigation.navigate("Exam")}
                >
                    <Text style={styles.navButtonText}>Exam</Text>
                </TouchableOpacity>
            </View>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.dateText}>{new Date().toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                })}</Text>
            </View>

            {/* Next Class Card */}
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#f3df0a', backgroundColor: '#fffde7' }}>
                <Text style={styles.cardTitle}>Monday</Text>
                {schedule.filter(cls => cls.day === 'Monday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#f220d6', backgroundColor: '#fce4ec' }}>
                <Text style={styles.cardTitle}>Tuesday</Text>
                {schedule.filter(cls => cls.day === 'Tuesday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#4CAF50', backgroundColor: '#E8F5E9' }}>
                <Text style={styles.cardTitle}>Wednesday</Text>
                {schedule.filter(cls => cls.day === 'Wednesday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#FF5722', backgroundColor: '#FBE9E7' }}>
                <Text style={styles.cardTitle}>Thursday</Text>
                {schedule.filter(cls => cls.day === 'Thursday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#2196F3', backgroundColor: '#E3F2FD' }}>
                <Text style={styles.cardTitle}>Friday</Text>
                {schedule.filter(cls => cls.day === 'Friday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#9C27B0', backgroundColor: '#F3E5F5' }}>
                <Text style={styles.cardTitle}>Saturday</Text>
                {schedule.filter(cls => cls.day === 'Saturday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {schedule.filter(cls => cls.day === 'Saturday').length === 0}
            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#f80f0fff', backgroundColor: '#FBE9E7' }}>
                <Text style={styles.cardTitle}>Sunday</Text>
                {schedule.filter(cls => cls.day === 'Sunday').map((cls, index) => (
                    <View key={cls.id || index} style={styles.scheduleItemContainer}>
                        <View style={styles.scheduleItem}>
                            <Text style={styles.scheduleSubject}>{cls.subject} {cls.classNumber ? `(${cls.classNumber})` : ''}</Text>
                            <Text style={styles.scheduleTime}>{cls.startTime} - {cls.endTime} {cls.room ? `Room: ${cls.room}` : ''}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteClass(cls.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {schedule.filter(cls => cls.day === 'Sunday').length === 0}
            </View>

            {/* Quick Add Button */}
            <TouchableOpacity
                style={styles.quickAddButton}
                onPress={() => setShowModal(true)}
            >
                <Text style={styles.quickAddText}>➕ Add Class</Text>
            </TouchableOpacity>

            {/* Quick Add Modal */}
            <Modal
                visible={showModal}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setShowModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Add Class</Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Class name"
                            value={quickTask.class}
                            onChangeText={(text) => setQuickTask({ ...quickTask, class: text })}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Class number"
                            multiline={true}
                            value={quickTask.classNumber}
                            onChangeText={(text) => setQuickTask({ ...quickTask, classNumber: text })}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Class room"
                            multiline={true}
                            value={quickTask.room}
                            onChangeText={(text) => setQuickTask({ ...quickTask, room: text })}
                        />

                        {/* Day of Week Picker */}
                        <Text style={[styles.datePickerText, { marginBottom: 6, color: '#555', fontWeight: '600' }]}>Select Day:</Text>
                        <View style={styles.dayPickerRow}>
                            {DAY_OPTIONS.map(day => (
                                <TouchableOpacity
                                    key={day}
                                    style={[styles.dayChip, quickTask.day === day && styles.dayChipActive]}
                                    onPress={() => setQuickTask(prev => ({ ...prev, day }))}
                                >
                                    <Text style={[styles.dayChipText, quickTask.day === day && styles.dayChipTextActive]}>
                                        {day.slice(0, 3)}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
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
                                style={{ ...styles.modalButton, backgroundColor: '#4CAF50' }}
                                onPress={handleQuickAdd}
                            >
                                <Text style={styles.modalButtonText}>Add</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={{ ...styles.modalButton, backgroundColor: '#f44336' }}
                                onPress={() => setShowModal(false)}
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
    nextClassContent: {
        // backgroundColor: '#E3F2FD',
        borderRadius: 8,
        padding: 12,
        borderLeftWidth: 4,
        //borderLeftColor: '#2196F3',
    },
    classSubject: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1976D2',
        marginBottom: 8,
    },
    classRoom: {
        fontSize: 14,
        color: '#555',
        marginBottom: 5,
    },
    classTime: {
        fontSize: 14,
        color: '#F57C00',
        fontWeight: '500',
    },
    examItem: {
        backgroundColor: '#FFF3E0',
        borderRadius: 8,
        padding: 12,
        marginBottom: 10,
        borderLeftWidth: 4,
        borderLeftColor: '#FF9800',
    },
    examSubject: {
        fontSize: 14,
        fontWeight: '600',
        color: '#E65100',
        marginBottom: 5,
    },
    examDate: {
        fontSize: 13,
        color: '#555',
        marginBottom: 3,
    },
    examTitle: {
        fontSize: 12,
        color: '#666',
        fontStyle: 'italic',
        marginTop: 5,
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
    dayDisplayContainer: {
        backgroundColor: '#E8F5E9',
        borderLeftWidth: 4,
        borderLeftColor: '#4CAF50',
        borderRadius: 8,
        padding: 12,
        marginBottom: 15,
    },
    dayDisplayLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
    },
    dayDisplayText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#2E7D32',
    },
    dayPickerRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 12,
    },
    dayChip: {
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: '#ccc',
        backgroundColor: '#f5f5f5',
        minWidth: 42,
        alignItems: 'center',
    },
    dayChipActive: {
        backgroundColor: '#4CAF50',
        borderColor: '#4CAF50',
    },
    dayChipText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#666',
    },
    dayChipTextActive: {
        color: 'white',
    },
    scheduleItemContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    scheduleItem: {
        flex: 1,
        backgroundColor: 'white',
        borderRadius: 8,
        padding: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    scheduleSubject: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1976D2',
    },
    scheduleTime: {
        fontSize: 14,
        color: '#555',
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

export default Timetable;