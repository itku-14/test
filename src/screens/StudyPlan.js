import React, { useState, useContext } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, TextInput, Platform } from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { SaveProfile } from "../context/SaveProfile";
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";

const StudyPlan = ({navigation}) => {
    const { dispatch, state } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const [showModal, setShowModal] = useState(false);
    const [quickTask, setQuickTask] = useState({ subject: '', task: '', dueDate: new Date() });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [loading, setLoading] = useState(false);
    const tasks = state.tasks || [];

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

        setLoading(true);
        try {
            const taskData = {
                subject: quickTask.subject,
                title: quickTask.task,
                dueDate: quickTask.dueDate.toISOString().split('T')[0],
                completed: false,
            };

            // Save to Firestore (onSnapshot listener will update state automatically)
            if (user) {
                await addDoc(collection(db, 'tasks'), {
                    ...taskData,
                    userId: user.id,
                    createdAt: new Date()
                });
            }

            Alert.alert("Success", "Task added successfully");
            setQuickTask({ subject: '', task: '', dueDate: new Date() });
            setShowModal(false);
            setLoading(false);
        } catch (error) {
            setLoading(false);
            Alert.alert("Error", "Failed to add task: " + error.message);
        }
    };

    const handleDeleteTask = async (taskId) => {
        if (!taskId) {
            Alert.alert("Error", "Cannot delete task - no ID found");
            return;
        }
        Alert.alert(
            "Delete Task",
            "Are you sure you want to delete this task?",
            [
                { text: "Cancel", onPress: () => {} },
                {
                    text: "Delete",
                    onPress: async () => {
                        try {
                            if (user) {
                                await deleteDoc(doc(db, 'tasks', taskId));
                            }
                            dispatch({ type: 'DELETE_TASK', payload: String(taskId) });
                            Alert.alert("Success", "Task deleted successfully");
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete task: " + error.message);
                        }
                    },
                    style: "destructive"
                }
            ]
        );
    };

    const handleToggleComplete = async (task) => {
        if (!task.id) return;
        try {
            await updateDoc(doc(db, 'tasks', task.id), {
                completed: !task.completed,
            });
            // onSnapshot in SaveProfile will auto-update state
        } catch (error) {
            Alert.alert('Error', 'Failed to update task: ' + error.message);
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

    return (
        <ScrollView style={styles.container}>
            <View style={styles.navigationContainer}>
                <TouchableOpacity 
                    style={{...styles.navButton, backgroundColor: 'lightgrey'}}
                    onPress={() => navigation.navigate("Planner")}            
                >
                    <Text style={styles.navButtonText}>Activity</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={{...styles.navButton, backgroundColor: 'lightgreen'}}
                >
                    <Text style={styles.navButtonText}>Study Plan</Text>
                </TouchableOpacity>
            </View>

            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Study Plan</Text>
                <Text style={styles.dateText}>{new Date().toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                })}</Text>
            </View>

            {/* Study Plan Card */}
            <View style={styles.card}>
                <Text style={styles.cardTitle}>🎯 Study Plan</Text>
                {tasks.length > 0 ? (
                    <View>
                        {tasks.map((task, index) => (
                            <View key={task.id || index} style={styles.itemContainer}>
                                {/* Checkbox */}
                                <TouchableOpacity
                                    style={[styles.checkbox, task.completed && styles.checkboxDone]}
                                    onPress={() => handleToggleComplete(task)}
                                >
                                    {task.completed && <Text style={styles.checkmark}>✓</Text>}
                                </TouchableOpacity>

                                <View style={[styles.taskItem, task.completed && styles.taskItemDone]}>
                                    <Text style={[styles.taskSubject, task.completed && styles.textDone]}>{task.subject}</Text>
                                    <Text style={[styles.taskTitle, task.completed && styles.textDone]}>{task.title}</Text>
                                    <Text style={[styles.taskDate, task.completed && styles.textDone]}>📅 {new Date(task.dueDate).toLocaleDateString()}</Text>
                                </View>
                                <TouchableOpacity 
                                    style={styles.deleteButton}
                                    onPress={() => handleDeleteTask(task.id)}
                                >
                                    <Text style={styles.deleteButtonText}>🗑️</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </View>
                ) : (
                    <Text style={styles.noDataText}>No tasks scheduled</Text>
                )}
            </View>

            {/* Add Task Button */}
            <TouchableOpacity 
                style={styles.quickAddButton}
                onPress={() => setShowModal(true)}
            >
                <Text style={styles.quickAddText}>➕ Add Task</Text>
            </TouchableOpacity>

            {/* Add Task Modal */}
            <Modal
                visible={showModal}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setShowModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Add Task</Text>

                        <TextInput
                            style={styles.input}
                            placeholder="Subject"
                            value={quickTask.subject}
                            onChangeText={(text) => setQuickTask({...quickTask, subject: text})}
                        />

                        <TextInput
                            style={[styles.input, {height: 100, textAlignVertical: 'top'}]}
                            placeholder="Task description"
                            multiline={true}
                            numberOfLines={4}
                            value={quickTask.task}
                            onChangeText={(text) => setQuickTask({...quickTask, task: text})}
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

                        <View style={styles.modalButtonContainer}>
                            <TouchableOpacity 
                                style={{...styles.modalButton, backgroundColor: loading ? '#A5D6A7' : '#9C27B0'}}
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
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    checkbox: {
        width: 26,
        height: 26,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: '#9C27B0',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 8,
        marginTop: 12,
        backgroundColor: 'white',
    },
    checkboxDone: {
        backgroundColor: '#9C27B0',
        borderColor: '#9C27B0',
    },
    checkmark: {
        color: 'white',
        fontSize: 15,
        fontWeight: 'bold',
    },
    taskItemDone: {
        opacity: 0.6,
        backgroundColor: '#EDE7F6',
    },
    textDone: {
        textDecorationLine: 'line-through',
        color: '#aaa',
    },
    taskItem: {
        flex: 1,
        backgroundColor: '#F3E5F5',
        borderRadius: 8,
        padding: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#9C27B0',
    },
    taskSubject: {
        fontSize: 14,
        fontWeight: '600',
        color: '#6A1B9A',
        marginBottom: 4,
    },
    taskTitle: {
        fontSize: 13,
        color: '#555',
        marginBottom: 5,
        lineHeight: 18,
    },
    taskDate: {
        fontSize: 12,
        color: '#777',
    },
    noDataText: {
        fontSize: 14,
        color: '#999',
        textAlign: 'center',
        paddingVertical: 15,
        fontStyle: 'italic',
    },
    quickAddButton: {
        backgroundColor: '#9C27B0',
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

export default StudyPlan;