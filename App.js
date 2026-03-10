import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { InventoryProvider } from './src/context/SaveProfile';
import { FirebaseAuthProvider, FirebaseAuthContext } from './src/context/FirebaseAuthContext';
import { Ionicons } from '@expo/vector-icons';
import Constant from 'expo-constants';
import { useContext } from 'react';
import { ActivityIndicator, View } from 'react-native';

import Login from './src/screens/Login';
import Register from './src/screens/Register';
import Dashboard from './src/screens/Dashboard';
import Exam from './src/screens/Exam';
import Planner from './src/screens/Planner';
import Profile from './src/screens/Profile';
import CreateProfile from './src/screens/CreateProfile';
import EditProfile from './src/screens/EditProfile';
import Timetable from './src/screens/Timetable';
import StudyPlan from './src/screens/StudyPlan';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const AuthStack = createNativeStackNavigator();
const ProfileStack = createNativeStackNavigator();
const TimetableStack = createNativeStackNavigator();
const PlannerStack = createNativeStackNavigator();

const AuthStackScreen = () => {
  return (
    <AuthStack.Navigator
      screenOptions={{
        headerShown: false,
        animationEnabled: true,
      }}
    >
      <AuthStack.Screen name="Login" component={Login} />
      <AuthStack.Screen name="Register" component={Register} />
    </AuthStack.Navigator>
  );
}

const ProfileStackScreen = () => {
  return (
    <ProfileStack.Navigator>
      <ProfileStack.Screen name="Profile" component={Profile} />
      <ProfileStack.Screen name="CreateProfile" component={CreateProfile} />
      <ProfileStack.Screen name="EditProfile" component={EditProfile} />
    </ProfileStack.Navigator>
  )
}

const TimetableStackScreen = () => {
  return (
    <TimetableStack.Navigator>
      <TimetableStack.Screen name="Timetable" component={Timetable} />
      <TimetableStack.Screen name="Exam" component={Exam} />
    </TimetableStack.Navigator>
  )
}

const PlannerStackScreen = () => {
  return (
    <PlannerStack.Navigator>
      <PlannerStack.Screen name="Planner" component={Planner} />
      <PlannerStack.Screen name="StudyPlan" component={StudyPlan} />
    </PlannerStack.Navigator>
  )
}

const AppStackScreen = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        tabBarStyle: {
          paddingBottom: Constant.statusBarHeight > 20 ? 20 : 10,
          height: Constant.statusBarHeight > 20 ? 80 : 60,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={Dashboard}
        options={{
          tabBarIcon: ({ color }) => (
            <Ionicons name="home" size={24} color={color} />
          )
        }}
      />
      <Tab.Screen
        name="Timetable"
        component={TimetableStackScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Ionicons name="calendar" size={24} color={color} />
          ),
          headerShown: false
        }}
      />
      <Tab.Screen
        name="Planner"
        component={PlannerStackScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Ionicons name="document-text" size={24} color={color} />
          ),
          headerShown: false
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Ionicons name="person" size={24} color={color} />
          ),
          headerShown: false
        }}
      />
    </Tab.Navigator>
  );
}

const RootNavigator = () => {
  const { user, loading } = useContext(FirebaseAuthContext);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? <AppStackScreen /> : <AuthStackScreen />}
    </NavigationContainer>
  );
}

const App = () => {
  return (
    <FirebaseAuthProvider>
      <InventoryProvider>
        <RootNavigator />
      </InventoryProvider>
    </FirebaseAuthProvider>
  );
}

export default App;


