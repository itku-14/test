import React, { useEffect, useState, useContext } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, TextInput, Platform } from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { SaveProfile } from "../context/SaveProfile";
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";

const Exam = ({ navigation }) => {

    const [showModal, setShowModal] = useState(false);
    const [quickTask, setQuickTask] = useState({ subject: '', task: '', classNumber: '', dueDate: new Date(), startTime: new Date(), endTime: new Date() });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePickerStart, setShowTimePickerStart] = useState(false);
    const [showTimePickerEnd, setShowTimePickerEnd] = useState(false);
    const { dispatch, state } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const exams = state.exams || [];
    const schedule = state.schedule || [];
    const [loading, setLoading] = useState(false);

    const handleDeleteExam = async (examId) => {
        if (!examId) {
            Alert.alert("Error", "Cannot delete exam - no ID found");
            return;
        }
        Alert.alert(
            "Delete Exam",
            "Are you sure you want to delete this exam?",
            [
                { text: "Cancel", onPress: () => { } },
                {
                    text: "Delete",
                    onPress: async () => {
                        try {
                            // Delete from Firestore
                            if (user) {
                                await deleteDoc(doc(db, 'exams', examId));
                            }
                            // Delete from local state
                            const idToDelete = String(examId);
                            dispatch({ type: 'DELETE_EXAM', payload: idToDelete });
                            Alert.alert("Success", "Exam deleted successfully");
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete exam: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    };

    const handleQuickAdd = async () => {
        if (!quickTask.subject || !quickTask.task) {
            Alert.alert("Error", "Please fill in all fields");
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

        setLoading(true);
        try {
            const examData = {
                subject: quickTask.subject,
                title: quickTask.task,
                date: quickTask.dueDate.toISOString().split('T')[0],
                classNumber: quickTask.classNumber || '',
                startTime: quickTask.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
                endTime: quickTask.endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
            };

            // Save to Firestore (onSnapshot listener in SaveProfile.js will update state automatically)
            if (user) {
                await addDoc(collection(db, 'exams'), {
                    ...examData,
                    userId: user.id,
                    createdAt: new Date()
                });
            }

            Alert.alert("Success", "Exam added successfully");
            setQuickTask({ subject: '', task: '', classNumber: '', dueDate: new Date(), startTime: new Date(), endTime: new Date() });
            setShowModal(false);
            setLoading(false);
        } catch (error) {
            setLoading(false);
            Alert.alert("Error", "Failed to add exam: " + error.message);
        }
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
        if (Platform.OS === 'android') {
            setShowTimePickerStart(false);
        }
        if (selectedTime) {
            setQuickTask({ ...quickTask, startTime: selectedTime });
        }
    };

    const handleEndTimeChange = (event, selectedTime) => {
        if (Platform.OS === 'android') {
            setShowTimePickerEnd(false);
        }
        if (selectedTime) {
            setQuickTask({ ...quickTask, endTime: selectedTime });
        }
    };

    return (
        <ScrollView style={styles.container}>
            <View style={styles.navigationContainer}>
                <TouchableOpacity
                    style={{ ...styles.navButton, backgroundColor: 'lightgrey' }}
                    onPress={() => navigation.navigate("Timetable")}

                >
                    <Text style={styles.navButtonText}>Class</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={{ ...styles.navButton, backgroundColor: 'lightgreen' }}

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
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Monday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Monday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#f220d6', backgroundColor: '#fce4ec' }}>
                <Text style={styles.cardTitle}>Tuesday</Text>
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Tuesday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Tuesday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#4CAF50', backgroundColor: '#E8F5E9' }}>
                <Text style={styles.cardTitle}>Wednesday</Text>
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Wednesday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Wednesday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#FF5722', backgroundColor: '#FBE9E7' }}>
                <Text style={styles.cardTitle}>Thursday</Text>
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Thursday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Thursday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#2196F3', backgroundColor: '#E3F2FD' }}>
                <Text style={styles.cardTitle}>Friday</Text>
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Friday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Friday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}

            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#9C27B0', backgroundColor: '#F3E5F5' }}>
                <Text style={styles.cardTitle}>Saturday</Text>
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Saturday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Saturday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}
            </View>
            <View style={{ ...styles.card, ...styles.nextClassContent, borderLeftColor: '#f80f0fff', backgroundColor: '#FBE9E7' }}>
                <Text style={styles.cardTitle}>Sunday</Text>
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Sunday';
                }).map((exam, index) => (
                    <View key={exam.id || index} style={styles.examItemContainer}>
                        <View style={styles.examItem}>
                            <Text style={styles.examSubject}>{exam.subject}</Text>
                            {exam.classNumber && <Text style={styles.examClassNumber}>Class: {exam.classNumber}</Text>}
                            <Text style={styles.examDate}>📅 {new Date(exam.date).toLocaleDateString()}</Text>
                            {exam.title && <Text style={styles.examTitle}>Topic: {exam.title}</Text>}
                        </View>
                        <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => handleDeleteExam(exam.id)}
                        >
                            <Text style={styles.deleteButtonText}>🗑️</Text>
                        </TouchableOpacity>
                    </View>
                ))}
                {exams.filter(exam => {
                    const examDate = new Date(exam.date);
                    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                    return daysOfWeek[examDate.getDay()] === 'Sunday';
                }).length === 0 && <Text style={styles.noDataText}>No exams on this day</Text>}
            </View>

            {/* Quick Add Button */}
            <TouchableOpacity
                style={styles.quickAddButton}
                onPress={() => setShowModal(true)}
            >
                <Text style={styles.quickAddText}>➕ Add Exam</Text>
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
                        <Text style={styles.modalTitle}>Add Exam</Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Subject"
                            value={quickTask.subject}
                            onChangeText={(text) => setQuickTask({ ...quickTask, subject: text })}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Class number"
                            value={quickTask.classNumber}
                            onChangeText={(text) => setQuickTask({ ...quickTask, classNumber: text })}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Topic/Description"
                            multiline={true}
                            value={quickTask.task}
                            onChangeText={(text) => setQuickTask({ ...quickTask, task: text })}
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
        backgroundColor: '#E3F2FD',
        borderRadius: 8,
        padding: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#2196F3',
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
        borderLeftWidth: 4,
        borderLeftColor: '#FF9800',
        flex: 1,
    },
    examItemContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    examClassNumber: {
        fontSize: 12,
        color: '#666',
        marginBottom: 3,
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

export default Exam;