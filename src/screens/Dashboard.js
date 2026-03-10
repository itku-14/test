import React, { useContext, useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, TextInput, Platform } from "react-native";
import { SaveProfile } from "../context/SaveProfile";
import DateTimePicker from '@react-native-community/datetimepicker';
import { addDoc, collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { FirebaseAuthContext } from "../context/FirebaseAuthContext";

const Dashboard = ({navigation}) => {
    const { state, dispatch } = useContext(SaveProfile);
    const { user } = useContext(FirebaseAuthContext);
    const [upcomingExams, setUpcomingExams] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [quickTask, setQuickTask] = useState({ subject: '', task: '', dueDate: new Date() });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedFilter, setSelectedFilter] = useState('today');
    const tasks = state.tasks || [];
    const schedule = state.schedule || [];

    // Today's date string "YYYY-MM-DD" in local time (avoids UTC timezone issues)
    const todayStr = (() => {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    })();

    // Compute date ranges for week/month filters
    const getEndDate = () => {
        const end = new Date();
        if (selectedFilter === 'week') {
            end.setDate(end.getDate() + 7);
        } else if (selectedFilter === 'month') {
            end.setMonth(end.getMonth() + 1);
        }
        end.setHours(23, 59, 59, 999);
        return end;
    };

    const rangeEnd = getEndDate();
    const rangeStart = new Date(); rangeStart.setHours(0, 0, 0, 0);

    const filteredTasks = tasks.filter(task => {
        if (selectedFilter === 'today') return task.dueDate === todayStr;
        const d = new Date(task.dueDate);
        return d >= rangeStart && d <= rangeEnd;
    });

    const filteredExams = (state.exams || []).filter(exam => {
        if (selectedFilter === 'today') return exam.date === todayStr;
        const d = new Date(exam.date);
        return d >= rangeStart && d <= rangeEnd;
    }).sort((a, b) => new Date(a.date) - new Date(b.date));

    // Keep upcomingExams for backward compat (not used when filter active)
    useEffect(() => {
        const calculateUpcomingExams = () => {
            if (state.exams && state.exams.length > 0) {
                const now = new Date();
                const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
                const upcoming = state.exams
                    .filter(exam => {
                        const examDate = new Date(exam.date);
                        return examDate >= now && examDate <= sevenDaysFromNow;
                    })
                    .sort((a, b) => new Date(a.date) - new Date(b.date));
                setUpcomingExams(upcoming);
            } else {
                setUpcomingExams([]);
            }
        };
        calculateUpcomingExams();
    }, [state.exams]);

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
            };

            // Save to Firestore (onSnapshot listener in SaveProfile.js will update state automatically)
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

    const handleDateChange = (event, selectedDate) => {
        if (Platform.OS === 'android') {
            setShowDatePicker(false);
        }
        if (selectedDate) {
            setQuickTask({ ...quickTask, dueDate: selectedDate });
        }
    };

    const handleDeleteClass = async (classId) => {
        Alert.alert(
            "Delete Class",
            "Are you sure you want to delete this class and its associated exams?",
            [
                { text: "Cancel", onPress: () => {} },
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
                            // Delete from Firestore
                            if (user) {
                                await deleteDoc(doc(db, 'tasks', taskId));
                            }
                            // Delete from local state
                            const idToDelete = String(taskId);
                            dispatch({ type: 'DELETE_TASK', payload: idToDelete });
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

    const handleDeleteExam = async (examId) => {
        if (!examId) {
            Alert.alert("Error", "Cannot delete exam - no ID found");
            return;
        }
        Alert.alert(
            "Delete Exam",
            "Are you sure you want to delete this exam?",
            [
                { text: "Cancel", onPress: () => {} },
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

    return (
        <ScrollView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Study Sync</Text>
                <Text style={styles.dateText}>{new Date().toLocaleDateString('en-US', { 
                    weekday: 'long',  
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                })}</Text>
            </View>

            {/* Time Filter Tabs */}
            <View style={styles.filterContainer}>
                {[
                    { key: 'today', label: 'Today' },
                    { key: 'week', label: 'This Week' },
                    { key: 'month', label: 'This Month' },
                ].map(f => (
                    <TouchableOpacity
                        key={f.key}
                        style={[styles.filterTab, selectedFilter === f.key && styles.filterTabActive]}
                        onPress={() => setSelectedFilter(f.key)}
                    >
                        <Text style={[styles.filterTabText, selectedFilter === f.key && styles.filterTabTextActive]}>
                            {f.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Next Class Card */}
            <View style={styles.card}>
                <Text style={styles.cardTitle}>
                    📚 Classes{selectedFilter === 'today' ? ' — Today' : selectedFilter === 'week' ? ' — This Week' : ''}
                </Text>
                {(() => {
                    const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
                    const todayDayName = DAY_NAMES[new Date().getDay()];

                    // Calculate next occurrence of a given day name
                    const getNextOccurrence = (dayName) => {
                        const targetIdx = DAY_NAMES.indexOf(dayName);
                        const today = new Date(); today.setHours(0,0,0,0);
                        const todayIdx = today.getDay();
                        const diff = (targetIdx - todayIdx + 7) % 7;
                        const next = new Date(today);
                        next.setDate(today.getDate() + diff);
                        return next;
                    };

                    const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7); weekEnd.setHours(23,59,59,999);

                    let displayedClasses = schedule;
                    if (selectedFilter === 'today') {
                        displayedClasses = schedule.filter(cls => cls.day === todayDayName);
                    } else if (selectedFilter === 'week') {
                        const today = new Date(); today.setHours(0,0,0,0);
                        displayedClasses = schedule.filter(cls => {
                            const next = getNextOccurrence(cls.day);
                            return next >= today && next <= weekEnd;
                        }).sort((a, b) => getNextOccurrence(a.day) - getNextOccurrence(b.day));
                    }

                    return displayedClasses.length > 0 ? (
                        <View>
                            {displayedClasses.map((cls, index) => {
                                const nextDate = getNextOccurrence(cls.day);
                                const isToday = cls.day === todayDayName;
                                return (
                                    <View key={cls.id || index} style={styles.nextClassContent}>
                                        <View style={styles.classHeaderRow}>
                                            <View style={{flex: 1}}>
                                                <Text style={styles.classSubject}>{cls.subject}</Text>
                                                <Text style={styles.classDay}>
                                                    📅 {cls.day}{isToday ? ' (Today)' : ` — ${nextDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`}
                                                </Text>
                                                <Text style={styles.classRoom}>Room: {cls.room || 'TBA'}</Text>
                                                <Text style={styles.classTime}>⏰ {cls.startTime} - {cls.endTime}</Text>
                                                {cls.classNumber && <Text style={styles.classNumber}>Class #: {cls.classNumber}</Text>}
                                            </View>
                                            <TouchableOpacity 
                                                style={styles.deleteButton}
                                                onPress={() => handleDeleteClass(cls.id)}
                                            >
                                                <Text style={styles.deleteButtonText}>🗑️</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    ) : (
                        <Text style={styles.noDataText}>
                            {selectedFilter === 'today' ? `No classes on ${todayDayName}` : 'No classes added yet'}
                        </Text>
                    );
                })()}

            </View>

            {/* Filtered Exams Section */}
            <View style={styles.card}>
                <Text style={styles.cardTitle}>
                    📝 Exams {selectedFilter === 'today' ? '— Today' : selectedFilter === 'week' ? '— This Week' : '— This Month'}
                </Text>
                {filteredExams.length > 0 ? (
                    <View>
                        {filteredExams.map((exam, index) => (
                            <View key={exam.id || index} style={styles.examItem}>
                                <View style={styles.examHeaderRow}>
                                    <View style={{flex: 1}}>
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
                            </View>
                        ))}
                    </View>
                ) : (
                    <Text style={styles.noDataText}>
                        No exams{selectedFilter === 'today' ? ' today' : selectedFilter === 'week' ? ' this week' : ' this month'}
                    </Text>
                )}
            </View>

            <View style={styles.card}>
                <Text style={styles.cardTitle}>
                    🎯 Tasks {selectedFilter === 'today' ? '— Today' : selectedFilter === 'week' ? '— This Week' : '— This Month'}
                </Text>
                {filteredTasks.length > 0 ? (
                    <View>
                        {filteredTasks.map((task, index) => (
                            <View key={task.id || index} style={styles.taskItemContainer}>
                                <View style={styles.taskItem}>
                                    <Text style={styles.taskSubject}>{task.subject}</Text>
                                    <Text style={styles.taskTitle}>{task.title}</Text>
                                    <Text style={styles.examDate}>📅 {new Date(task.dueDate).toLocaleDateString()}</Text>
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
                    <Text style={styles.noDataText}>
                        No tasks due{selectedFilter === 'today' ? ' today' : selectedFilter === 'week' ? ' this week' : ' this month'}
                    </Text>
                )}
            </View>

            {/* Quick Add Button */}
            <TouchableOpacity 
                style={styles.quickAddButton}
                onPress={() => setShowModal(true)}
            >
                <Text style={styles.quickAddText}>➕ Quick Add Task</Text>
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
                        <Text style={styles.modalTitle}>Quick Add Task</Text>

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
    nextClassContent: {
        backgroundColor: '#E3F2FD',
        borderRadius: 8,
        padding: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#2196F3',
    },
    classHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    classSubject: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1976D2',
        marginBottom: 8,
    },
    classDay: {
        fontSize: 13,
        color: '#666',
        marginBottom: 5,
        fontWeight: '500',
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
    classNumber: {
        fontSize: 13,
        color: '#666',
        marginTop: 5,
    },
    examItem: {
        backgroundColor: '#FFF3E0',
        borderRadius: 8,
        padding: 12,
        marginBottom: 10,
        borderLeftWidth: 4,
        borderLeftColor: '#FF9800',
    },
    examHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    examSubject: {
        fontSize: 14,
        fontWeight: '600',
        color: '#E65100',
        marginBottom: 5,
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
    taskItemContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 10,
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
        marginBottom: 5,
    },
    taskTitle: {
        fontSize: 13,
        color: '#555',
        marginBottom: 5,
        lineHeight: 18,
    },
    noDataText: {
        fontSize: 14,
        color: '#999',
        textAlign: 'center',
        paddingVertical: 15,
        fontStyle: 'italic',
    },
    filterContainer: {
        flexDirection: 'row',
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 4,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 3,
        elevation: 2,
    },
    filterTab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 9,
        alignItems: 'center',
    },
    filterTabActive: {
        backgroundColor: '#4CAF50',
        shadowColor: '#4CAF50',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 3,
    },
    filterTabText: {
        fontSize: 13,
        fontWeight: '500',
        color: '#888',
    },
    filterTabTextActive: {
        color: 'white',
        fontWeight: '700',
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
        color: 'white',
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
    },
    deleteButtonText: {
        fontSize: 18,
    },
});

export default Dashboard;