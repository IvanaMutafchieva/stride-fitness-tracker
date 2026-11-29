import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  NavigationContainer,
  DarkTheme,
  useNavigation,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Pedometer } from "expo-sensors";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import {
  clearSession,
  createWorkout,
  deleteWorkout,
  fetchWorkouts,
  loadWorkoutCache,
  loadStepGoal,
  login,
  readSession,
  register,
  saveWorkoutCache,
  saveStepGoal,
  saveSession,
  updateWorkout,
  updateProfile,
  type Session,
} from "./src/api";
import type { ActivityType, RootStackParamList, Workout } from "./src/types";

const C = {
  bg: "#10120F",
  panel: "#191D18",
  card: "#20251E",
  lime: "#CBF36A",
  text: "#F2F4EC",
  muted: "#92998B",
  line: "#30372D",
  red: "#FF7D72",
  white: "#fff",
};
const ACTIVITY_TYPES: ActivityType[] = [
  "Run",
  "Swim",
  "Walk",
  "Strength",
  "Cycling",
  "Other",
];
const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator();
type AppContextType = {
  session: Session | null;
  setSession: (s: Session | null) => void;
  workouts: Workout[];
  loading: boolean;
  refresh: () => Promise<void>;
  add: (w: Workout) => Promise<void>;
  replace: (w: Workout) => Promise<void>;
  remove: (w: Workout) => Promise<void>;
};
const AppContext = createContext<AppContextType>(null as any);
const useApp = () => useContext(AppContext);
const screenOptions = {
  headerStyle: { backgroundColor: C.bg },
  headerTintColor: C.text,
  headerTitleStyle: { fontWeight: "700" as const },
  contentStyle: { backgroundColor: C.bg },
  headerShadowVisible: false,
};
function App() {
  const [session, setSession] = useState<Session | null>(null),
    [workouts, setWorkouts] = useState<Workout[]>([]),
    [loading, setLoading] = useState(false),
    [boot, setBoot] = useState(true);
  const refresh = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const nextWorkouts = await fetchWorkouts();
      setWorkouts(nextWorkouts);
      await saveWorkoutCache(nextWorkouts);
    } catch (e: any) {
      const cachedWorkouts = await loadWorkoutCache();
      if (cachedWorkouts !== null) setWorkouts(cachedWorkouts);
      Alert.alert(
        cachedWorkouts === null ? "Could not refresh" : "Offline copy loaded",
        cachedWorkouts === null
          ? e.message
          : `${e.message}\n\nShowing the last successfully loaded workouts saved on this device.`,
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    readSession()
      .then((s) => setSession(s))
      .finally(() => setBoot(false));
  }, []);
  useEffect(() => {
    if (session) refresh();
    else setWorkouts([]);
  }, [session?.token]);
  const value = useMemo(
    () => ({
      session,
      setSession,
      workouts,
      loading,
      refresh,
      add: async (w: Workout) => {
        const next = [w, ...workouts];
        await saveWorkoutCache(next);
        setWorkouts(next);
      },
      replace: async (w: Workout) => {
        const next = workouts.map((a) => (a.id === w.id ? w : a));
        await saveWorkoutCache(next);
        setWorkouts(next);
      },
      remove: async (w: Workout) => {
        const next = workouts.filter((a) => a.id !== w.id);
        await saveWorkoutCache(next);
        setWorkouts(next);
      },
    }),
    [session, workouts, loading],
  );
  if (boot)
    return (
      <View style={s.center}>
        <ActivityIndicator color={C.lime} />
      </View>
    );
  return (
    <AppContext.Provider value={value}>
      <SafeAreaProvider>
        <NavigationContainer
          theme={{
            ...DarkTheme,
            colors: {
              ...DarkTheme.colors,
              background: C.bg,
              card: C.bg,
              text: C.text,
              border: C.line,
              primary: C.lime,
            },
          }}
        >
          <ExpoStatusBar style="light" />
          {session ? (
            <Stack.Navigator screenOptions={screenOptions}>
              <Stack.Screen
                name="Main"
                component={MainTabs}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="WorkoutDetail"
                component={WorkoutDetail}
                options={{ title: "Workout details" }}
              />
              <Stack.Screen
                name="AddWorkout"
                component={AddWorkout}
                options={({ route }) => ({
                  title: route.params?.id ? "Edit workout" : "New workout",
                  presentation: "modal",
                })}
              />
              <Stack.Screen
                name="EditProfile"
                component={EditProfile}
                options={{ title: "Edit profile", presentation: "modal" }}
              />
            </Stack.Navigator>
          ) : (
            <Stack.Navigator screenOptions={screenOptions}>
              <Stack.Screen
                name="Login"
                component={LoginScreen}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="Register"
                component={RegisterScreen}
                options={{ title: "Create account" }}
              />
            </Stack.Navigator>
          )}
        </NavigationContainer>
      </SafeAreaProvider>
    </AppContext.Provider>
  );
}
function MainTabs() {
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: C.panel,
          borderTopColor: C.line,
          height: 64,
          paddingTop: 8,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: C.lime,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="Today"
        component={HomeScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 18 }}>◉</Text>
          ),
        }}
      />
      <Tabs.Screen
        name="Workouts"
        component={WorkoutList}
        options={{
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 18 }}>▤</Text>
          ),
        }}
      />
        <Tabs.Screen
          name="Insights"
          component={InsightsScreen}
          options={{
            tabBarIcon: ({ color }) => (
              <Text style={{ color, fontSize: 18 }}>▥</Text>
            ),
          }}
        />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 18 }}>◌</Text>
          ),
        }}
      />
    </Tabs.Navigator>
  );
}
function Page({ children }: any) {
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={80}
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
function ScrollPage({ children, refresh, refreshing }: any) {
  return (
    <Page>
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          refresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={refresh}
              tintColor={C.lime}
              colors={[C.lime]}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </Page>
  );
}
function Eyebrow({ children }: any) {
  return <Text style={s.eyebrow}>{children}</Text>;
}
function PrimaryButton({ title, onPress, disabled }: any) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[s.button, disabled && { opacity: 0.55 }]}
    >
      <Text style={s.buttonText}>{title}</Text>
    </Pressable>
  );
}
function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
}: any) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize="none"
      />
    </View>
  );
}
function LoginScreen({ navigation }: any) {
  const { setSession } = useApp();
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async () => {
    setError("");
    if (!username.trim() || password.length < 6) {
      setError("Enter a username and a password with at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      const u = await login(username.trim(), password);
      await saveSession(u);
      setSession(u);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollPage>
      <View style={s.brand}>
        <Text style={s.mark}>S</Text>
        <Text style={s.brandName}>STRIDE</Text>
      </View>
      <Eyebrow>YOUR TRAINING, IN MOTION</Eyebrow>
      <Text style={s.title}>Show up.{"\n"}Get stronger.</Text>
      <Text style={s.body}>A calmer way to track the work you put in.</Text>
      <View style={s.form}>
        <Field
          label="USERNAME OR EMAIL"
          value={username}
          onChangeText={setUsername}
          placeholder="Your DummyJSON username"
        />
        <Field
          label="PASSWORD"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 6 characters"
          secureTextEntry
        />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <PrimaryButton
          title={busy ? "Signing in…" : "Sign in"}
          onPress={submit}
          disabled={busy}
        />
        <Text style={s.hint}>
          Demo login: username emilys · password emilyspass
        </Text>
        <Pressable
          onPress={() => navigation.navigate("Register")}
          style={s.linkRow}
        >
          <Text style={s.body}>New to Stride? </Text>
          <Text style={s.link}>Create an account</Text>
        </Pressable>
      </View>
    </ScrollPage>
  );
}
function RegisterScreen({ navigation }: any) {
  const { setSession } = useApp();
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async () => {
    setError("");
    if (name.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(
        "Password needs 8 characters, one uppercase letter, and one number.",
      );
      return;
    }
    setBusy(true);
    try {
      const u = await register(name, email, password);
      await saveSession(u);
      setSession(u);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollPage>
      <Eyebrow>START YOUR JOURNEY</Eyebrow>
      <Text style={s.title}>Make it{"\n"}your own.</Text>
      <Text style={s.body}>Create a profile to keep your progress close.</Text>
      <View style={s.form}>
        <Field
          label="FULL NAME"
          value={name}
          onChangeText={setName}
          placeholder="Alex Morgan"
        />
        <Field
          label="EMAIL"
          value={email}
          onChangeText={setEmail}
          placeholder="alex@example.com"
          keyboardType="email-address"
        />
        <Field
          label="PASSWORD"
          value={password}
          onChangeText={setPassword}
          placeholder="8+ chars, uppercase & number"
          secureTextEntry
        />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <PrimaryButton
          title={busy ? "Creating…" : "Create account"}
          onPress={submit}
          disabled={busy}
        />
        <Text style={s.hint}>
          Fields are checked before your account is created.
        </Text>
        <Pressable onPress={() => navigation.goBack()} style={s.linkRow}>
          <Text style={s.body}>Already have an account? </Text>
          <Text style={s.link}>Sign in</Text>
        </Pressable>
      </View>
    </ScrollPage>
  );
}
function HomeScreen({ navigation }: any) {
  const { session, workouts, loading, refresh } = useApp();
  const [steps, setSteps] = useState<number | null>(null),
    [pedometer, setPedometer] = useState("Checking step counter…");
  const today = new Date().toDateString();
  const todayWorkouts = workouts.filter(
    (w) => new Date(w.date).toDateString() === today,
  );
  useEffect(() => {
    let active = true;
    let sub: { remove: () => void } | undefined;
    const subscribe = async () => {
      const permission = await Pedometer.requestPermissionsAsync();
      if (!active) return;
      if (!permission.granted) {
        setPedometer("Allow activity access to count steps");
        return;
      }
      const available = await Pedometer.isAvailableAsync();
      if (!active) return;
      if (!available) {
        setPedometer("Step counter is not available on this device");
        return;
      }
      setPedometer("Steps since opening the app");
      sub = Pedometer.watchStepCount((result) => setSteps(result.steps));
    };
    subscribe().catch(() =>
      setPedometer("Step counter is not available on this device"),
    );
    return () => {
      active = false;
      sub?.remove();
    };
  }, []);
  return (
    <ScrollPage refresh={refresh} refreshing={loading}>
      <View style={s.row}>
        <View>
          <Eyebrow>STRIDE / DAILY</Eyebrow>
          <Text style={s.heading}>Good to see you,</Text>
          <Text style={s.heading}>
            {session?.name?.split(" ")[0] || "Athlete"}.
          </Text>
        </View>
        <Pressable
          style={s.avatar}
          onPress={() => navigation.navigate("Profile")}
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          hitSlop={8}
        >
          <Text style={{ color: C.lime, fontWeight: "800" }}>
            {session?.name?.[0] || "A"}
          </Text>
        </Pressable>
      </View>
      <View style={s.hero}>
        <Text style={s.heroLabel}>TODAY'S MOMENTUM</Text>
        <Text style={s.heroNum}>
          {todayWorkouts.length}
          <Text style={s.heroUnit}> sessions</Text>
        </Text>
        <View style={s.progressTrack}>
          <View
            style={[
              s.progressFill,
              { width: `${Math.min(100, todayWorkouts.length * 35)}%` } as any,
            ]}
          />
        </View>
        <Text style={s.heroFoot}>
          {todayWorkouts.length
            ? "Nice work. Keep the rhythm."
            : "One session is a great place to start."}
        </Text>
      </View>
      <View style={s.sectionRow}>
        <Text style={s.section}>Daily movement</Text>
        <Text style={s.muted}>ON DEVICE</Text>
      </View>
      <View style={s.stepCard}>
        <View>
          <Text style={s.stepNumber}>
            {steps === null ? "—" : steps.toLocaleString()}
          </Text>
          <Text style={s.muted}>{pedometer}</Text>
        </View>
        <Text style={{ fontSize: 28 }}>⌁</Text>
      </View>
      <View style={s.sectionRow}>
        <Text style={s.section}>Recent sessions</Text>
        <Pressable onPress={() => navigation.navigate("Workouts")}>
          <Text style={s.link}>See all</Text>
        </Pressable>
      </View>
      {workouts.slice(0, 3).map((w) => (
        <WorkoutCard
          key={w.id}
          workout={w}
          onPress={() =>
            navigation.getParent()?.navigate("WorkoutDetail", { id: w.id })
          }
        />
      ))}
      {!workouts.length && !loading ? (
        <Empty text="No sessions yet. Add your first workout." />
      ) : null}
      <PrimaryButton
        title="＋   Log a workout"
        onPress={() => navigation.getParent()?.navigate("AddWorkout")}
      />
    </ScrollPage>
  );
}
function WorkoutCard({ workout, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={s.workoutCard}>
      <View style={s.workIcon}>
        <Text style={{ color: C.lime, fontSize: 16 }}>↗</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.workTitle} numberOfLines={1}>
          {workout.title}
        </Text>
        <Text style={s.muted}>
          {new Date(workout.date).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}{" "}
          · {workout.duration} min · {workout.activityType ?? "Other"}
        </Text>
      </View>
      <View
        style={[
          s.pill,
          workout.intensity === "Hard" && { backgroundColor: "#3A2723" },
          workout.intensity === "Easy" && { backgroundColor: "#293126" },
        ]}
      >
        <Text style={s.pillText}>{workout.intensity}</Text>
      </View>
    </Pressable>
  );
}
function Empty({ text }: any) {
  return (
    <View style={s.empty}>
      <Text style={s.muted}>{text}</Text>
    </View>
  );
}
function WorkoutList({ navigation }: any) {
  const { workouts, loading, refresh } = useApp();
  const activeWorkouts = workouts.filter((workout) => !workout.completed);
  const completedWorkouts = workouts.filter((workout) => workout.completed);
  const openWorkout = (workout: Workout) =>
    navigation.getParent()?.navigate("WorkoutDetail", { id: workout.id });
  return (
    <ScrollPage refresh={refresh} refreshing={loading}>
      <Eyebrow>YOUR TRAINING LOG</Eyebrow>
      <View style={s.sectionRow}>
        <Text style={s.titleSmall}>Workouts</Text>
        <Pressable
          style={s.addCircle}
          onPress={() => navigation.getParent()?.navigate("AddWorkout")}
        >
          <Text style={{ color: C.bg, fontSize: 23, fontWeight: "700" }}>
            +
          </Text>
        </Pressable>
      </View>
      <Text style={s.body}>Every session moves you forward.</Text>
      <Text style={s.muted}>
        {activeWorkouts.length} IN PROGRESS · {completedWorkouts.length} COMPLETED · PULL DOWN TO REFRESH
      </Text>
      <View style={{ height: 16 }} />
      <Text style={s.section}>In progress</Text>
      {activeWorkouts.map((workout) => (
        <WorkoutCard
          key={workout.id}
          workout={workout}
          onPress={() => openWorkout(workout)}
        />
      ))}
      {!activeWorkouts.length && !loading ? (
        <Empty text="No workouts in progress. Log a session to get started." />
      ) : null}

      <Text style={[s.section, { marginTop: 24 }]}>Completed</Text>
      {completedWorkouts.map((workout) => (
        <WorkoutCard
          key={workout.id}
          workout={workout}
          onPress={() => openWorkout(workout)}
        />
      ))}
      {!completedWorkouts.length && !loading ? (
        <Empty text="Completed sessions will appear here." />
      ) : null}
    </ScrollPage>
  );
}
function InsightsScreen({ navigation }: any) {
  const { workouts } = useApp();
  const [steps, setSteps] = useState<number | null>(null);
  const [stepStatus, setStepStatus] = useState("Checking step counter…");
  const [stepGoal, setStepGoal] = useState(10000);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState("10000");
  const [goalError, setGoalError] = useState("");

  useEffect(() => {
    let active = true;
    let baselineSteps = 0;
    let subscription: { remove: () => void } | undefined;

    const startPedometer = async () => {
      const permission = await Pedometer.requestPermissionsAsync();
      if (!active) return;
      if (!permission.granted) {
        setStepStatus("Allow activity access to see your steps");
        return;
      }

      const available = await Pedometer.isAvailableAsync();
      if (!active) return;
      if (!available) {
        setStepStatus("Step counter is not available on this device");
        return;
      }

      if (Platform.OS === "ios") {
        try {
          const start = new Date();
          start.setHours(0, 0, 0, 0);
          const today = await Pedometer.getStepCountAsync(start, new Date());
          if (!active) return;
          baselineSteps = today.steps;
          setSteps(baselineSteps);
        } catch {
          baselineSteps = 0;
        }
      }

      setStepStatus(
        Platform.OS === "ios"
          ? "Steps today"
          : "Steps since opening the app",
      );
      subscription = Pedometer.watchStepCount((result) => {
        setSteps(baselineSteps + result.steps);
      });
    };

    startPedometer().catch(() =>
      setStepStatus("Step counter is not available on this device"),
    );
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    loadStepGoal().then((savedGoal) => {
      setStepGoal(savedGoal);
      setGoalDraft(String(savedGoal));
    });
  }, []);

  const saveGoal = async () => {
    const value = Number(goalDraft);
    if (!Number.isInteger(value) || value < 1 || value > 100000) {
      setGoalError("Enter a whole-number goal from 1 to 100,000.");
      return;
    }
    try {
      await saveStepGoal(value);
      setStepGoal(value);
      setGoalError("");
      setEditingGoal(false);
    } catch {
      setGoalError("Could not save the step goal. Please try again.");
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const minutes = workouts
      .filter(
        (workout) =>
          workout.completed &&
          new Date(workout.date).toDateString() === date.toDateString(),
      )
      .reduce((sum, workout) => sum + workout.duration, 0);
    return {
      label: date.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 1),
      minutes,
    };
  });
  const weeklyMaximum = Math.max(30, ...week.map((day) => day.minutes));
  const activityTotals = ACTIVITY_TYPES.map((type) => ({
    type,
    minutes: workouts
      .filter(
        (workout) =>
          workout.completed && (workout.activityType ?? "Other") === type,
      )
      .reduce((sum, workout) => sum + workout.duration, 0),
  }));
  const activityMaximum = Math.max(1, ...activityTotals.map((item) => item.minutes));
  return (
    <ScrollPage>
      <Eyebrow>YOUR TRAINING DATA</Eyebrow>
      <Text style={s.titleSmall}>Insights</Text>
      <Text style={s.body}>A look at the work you’ve completed.</Text>

      <View style={s.insightCard}>
        <View style={s.sectionRow}>
          <Text style={s.section}>Steps</Text>
          {editingGoal ? (
            <View style={s.goalEditRow}>
              <TextInput
                value={goalDraft}
                onChangeText={setGoalDraft}
                keyboardType="number-pad"
                maxLength={6}
                selectTextOnFocus
                accessibilityLabel="Daily step goal"
                style={s.goalInput}
              />
              <Pressable onPress={saveGoal} accessibilityRole="button">
                <Text style={s.link}>Save</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setGoalDraft(String(stepGoal));
                  setGoalError("");
                  setEditingGoal(false);
                }}
                accessibilityRole="button"
              >
                <Text style={s.muted}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => {
                setGoalDraft(String(stepGoal));
                setEditingGoal(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Change daily step goal, currently ${stepGoal}`}
            >
              <Text style={s.link}>{stepGoal.toLocaleString()} goal · Edit</Text>
            </Pressable>
          )}
        </View>
        <Text style={s.insightNumber}>
          {steps === null ? "—" : steps.toLocaleString()}
        </Text>
        <Text style={s.muted}>{stepStatus}</Text>
        {goalError ? <Text style={s.error}>{goalError}</Text> : null}
        <View style={s.stepGoalTrack}>
          <View
            style={[
              s.stepGoalFill,
              { width: `${Math.min(100, ((steps ?? 0) / stepGoal) * 100)}%` },
            ]}
          />
        </View>
        <Text style={s.chartFoot}>
          {steps === null
            ? "Connect a device step counter to see progress."
            : `${Math.max(0, stepGoal - steps).toLocaleString()} steps to your goal`}
        </Text>
      </View>

      <View style={s.insightCard}>
        <View style={s.sectionRow}>
          <Text style={s.section}>Training minutes</Text>
          <Text style={s.muted}>LAST 7 DAYS</Text>
        </View>
        <View style={s.chartBars}>
          {week.map((day, index) => (
            <View style={s.chartColumn} key={`${day.label}-${index}`}>
              <Text style={s.chartValue}>{day.minutes || ""}</Text>
              <View style={s.chartBarTrack}>
                <View
                  style={[
                    s.chartBarFill,
                    {
                      height: `${Math.max(5, (day.minutes / weeklyMaximum) * 100)}%`,
                    },
                  ]}
                />
              </View>
              <Text style={s.chartLabel}>{day.label}</Text>
            </View>
          ))}
        </View>
        <Text style={s.chartFoot}>Completed sessions only</Text>
      </View>

      <View style={s.insightCard}>
        <View style={s.sectionRow}>
          <Text style={s.section}>By activity</Text>
          <Text style={s.muted}>COMPLETED MINUTES</Text>
        </View>
        {activityTotals.map((item) => (
          <View style={s.activityRow} key={item.type}>
            <View style={s.activityLabelRow}>
              <Text style={s.activityName}>{item.type}</Text>
              <Text style={s.muted}>{item.minutes} min</Text>
            </View>
            <View style={s.activityTrack}>
              <View
                style={[
                  s.activityFill,
                  { width: `${(item.minutes / activityMaximum) * 100}%` },
                ]}
              />
            </View>
          </View>
        ))}
        {!workouts.some((workout) => workout.completed) ? (
          <Text style={s.chartFoot}>
            Mark a workout complete to add it to your charts.
          </Text>
        ) : null}
      </View>

      <PrimaryButton
        title="＋   Log a workout"
        onPress={() => navigation.getParent()?.navigate("AddWorkout")}
      />
    </ScrollPage>
  );
}

function AddWorkout({ navigation, route }: any) {
  const { workouts, add, replace } = useApp();
  const editing = workouts.find((item) => item.id === route.params?.id);
  const [title, setTitle] = useState(editing?.title ?? ""),
    [activityType, setActivityType] = useState<ActivityType>(
      editing?.activityType ?? "Other",
    ),
    [duration, setDuration] = useState(String(editing?.duration ?? 30)),
    [notes, setNotes] = useState(editing?.notes ?? ""),
    [intensity, setIntensity] = useState<Workout["intensity"]>(
      editing?.intensity ?? "Moderate",
    ),
    [complete, setComplete] = useState(editing?.completed ?? false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const save = async () => {
    setError("");
    const mins = Number(duration);
    if (title.trim().length < 3) {
      setError("Workout name must be at least 3 characters.");
      return;
    }
    if (!Number.isInteger(mins) || mins < 5 || mins > 240) {
      setError("Duration must be a whole number from 5 to 240 minutes.");
      return;
    }
    if (notes.trim().length < 5) {
      setError("Add a short note (at least 5 characters).");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        const updated = {
          ...editing,
          title: title.trim(),
          activityType,
          duration: mins,
          intensity,
          notes: notes.trim(),
          completed: complete,
        };
        const savedWorkout = await updateWorkout(updated);
        await replace(savedWorkout);
      } else {
        const workout = await createWorkout(
          title.trim(),
          activityType,
          mins,
          intensity,
          notes.trim(),
          complete,
        );
        await add(workout);
      }
      navigation.goBack();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollPage>
      <Eyebrow>{editing ? "UPDATE YOUR SESSION" : "RECORD A SESSION"}</Eyebrow>
      <Text style={s.titleSmall}>
        {editing ? "Edit workout" : "Log a workout"}
      </Text>
      <Text style={s.body}>
        {editing
          ? "Update the details from this session."
          : "A few details make progress easier to see."}
      </Text>
      <View style={s.form}>
        <Field
          label="WORKOUT NAME"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Easy morning run"
        />
        <Text style={s.label}>ACTIVITY TYPE</Text>
        <View style={[s.chips, s.chipsWrap]}>
          {ACTIVITY_TYPES.map((type) => (
            <Pressable
              key={type}
              onPress={() => setActivityType(type)}
              style={[s.chip, activityType === type && s.chipOn]}
            >
              <Text
                style={[
                  s.chipText,
                  activityType === type && { color: C.bg },
                ]}
              >
                {type}
              </Text>
            </Pressable>
          ))}
        </View>
        <Field
          label="DURATION · MINUTES"
          value={duration}
          onChangeText={setDuration}
          placeholder="30"
          keyboardType="number-pad"
        />
        <Text style={s.label}>INTENSITY</Text>
        <View style={s.chips}>
          {(["Easy", "Moderate", "Hard"] as const).map((x) => (
            <Pressable
              key={x}
              onPress={() => setIntensity(x)}
              style={[s.chip, intensity === x && s.chipOn]}
            >
              <Text style={[s.chipText, intensity === x && { color: C.bg }]}>
                {x}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.label}>SESSION NOTES</Text>
        <TextInput
          multiline
          value={notes}
          onChangeText={setNotes}
          placeholder="What did you focus on?"
          placeholderTextColor={C.muted}
          style={[s.input, { height: 96, textAlignVertical: "top" }]}
        />
        <View style={s.switchRow}>
          <View>
            <Text style={s.label}>COMPLETED</Text>
            <Text style={s.muted}>Mark this session done</Text>
          </View>
          <Switch
            value={complete}
            onValueChange={setComplete}
            trackColor={{ false: C.line, true: C.lime }}
            thumbColor={C.white}
          />
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <PrimaryButton
          title={busy ? "Saving…" : editing ? "Save changes" : "Save workout"}
          onPress={save}
          disabled={busy}
        />
      </View>
    </ScrollPage>
  );
}
function WorkoutDetail({ route, navigation }: any) {
  const { session, workouts, replace, remove } = useApp();
  const workout = workouts.find((w) => w.id === route.params.id);
  const [busy, setBusy] = useState(false);
  if (!workout)
    return (
      <ScrollPage>
        <Empty text="This workout is no longer in your log." />
      </ScrollPage>
    );
  const toggle = async () => {
    const next = { ...workout, completed: !workout.completed };
    setBusy(true);
    try {
      const savedWorkout = await updateWorkout(next);
      await replace(savedWorkout);
    } catch (e: any) {
      Alert.alert("Update failed", e.message);
    } finally {
      setBusy(false);
    }
  };
  const removeItem = () =>
    Alert.alert(
      "Delete workout?",
      "This removes the session from your training log.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteWorkout(workout);
              await remove(workout);
              navigation.goBack();
            } catch (e: any) {
              Alert.alert("Delete failed", e.message);
            }
          },
        },
      ],
    );
  return (
    <ScrollPage>
      <Eyebrow>WORKOUT / DETAIL</Eyebrow>
      <View style={s.detailOrb}>
        <Text style={{ fontSize: 32, color: C.lime }}>↗</Text>
      </View>
      <Text style={s.titleSmall}>{workout.title}</Text>
      <Text style={s.body}>
        {new Date(workout.date).toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      </Text>
      <View style={s.metrics}>
        <Metric value={`${workout.duration}`} label="MINUTES" />
        <Metric value={workout.intensity} label="INTENSITY" />
        <Metric value={workout.completed ? "Done" : "Open"} label="STATUS" />
      </View>
      <Text style={s.section}>Session notes</Text>
      <Text style={s.body}>{workout.notes}</Text>
      <View style={{ height: 28 }} />
      <PrimaryButton
        title="Edit workout"
        onPress={() => navigation.navigate("AddWorkout", { id: workout.id })}
      />
      <PrimaryButton
        title={
          busy
            ? "Updating…"
            : workout.completed
              ? "Mark as not completed"
              : "Mark as completed"
        }
        onPress={toggle}
        disabled={busy}
      />
      <Pressable onPress={removeItem} style={s.deleteBtn}>
        <Text style={s.deleteText}>Delete workout</Text>
      </Pressable>
    </ScrollPage>
  );
}
function Metric({ value, label }: any) {
  return (
    <View style={s.metric}>
      <Text style={s.metricValue}>{value}</Text>
      <Text style={s.muted}>{label}</Text>
    </View>
  );
}
function ProfileScreen({ navigation }: any) {
  const { session, setSession, workouts } = useApp();
  const logout = () =>
    Alert.alert("Sign out?", "Your session will be cleared from this device.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await clearSession();
          setSession(null);
        },
      },
    ]);
  return (
    <ScrollPage>
      <Eyebrow>YOUR ACCOUNT</Eyebrow>
      <Text style={s.titleSmall}>Profile</Text>
      <View style={[s.profileCard, { marginTop: 22 }]}>
        <View style={s.avatarLarge}>
          <Text style={{ color: C.lime, fontSize: 28, fontWeight: "800" }}>
            {session?.name?.[0] || "A"}
          </Text>
        </View>
        <Text style={s.heading}>{session?.name}</Text>
        <Text style={s.body}>{session?.email}</Text>
      </View>
      <PrimaryButton
        title="Edit profile"
        onPress={() => navigation.getParent()?.navigate("EditProfile")}
      />
      <View style={s.metrics}>
        <Metric value={`${workouts.length}`} label="SESSIONS" />
        <Metric
          value={`${workouts.reduce((n, w) => n + w.duration, 0)}`}
          label="MINUTES"
        />
        <Metric value="Stride" label="MEMBER" />
      </View>
      <Text style={s.section}>About Stride</Text>
      <Text style={s.body}>
        A focused training log that helps you build consistency through small,
        repeatable sessions.
      </Text>
      <View style={{ height: 32 }} />
      <Pressable onPress={logout} style={s.logout}>
        <Text style={s.deleteText}>Sign out</Text>
      </Pressable>
    </ScrollPage>
  );
}
function EditProfile({ navigation }: any) {
  const { session, setSession } = useApp();
  const [name, setName] = useState(session?.name ?? "");
  const [email, setEmail] = useState(session?.email ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError("");
    if (name.trim().length < 2) {
      setError("Name must contain at least 2 characters.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      const updated = await updateProfile(session!, name, email);
      setSession(updated);
      navigation.goBack();
    } catch {
      setError("Could not save your profile. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollPage>
      <Eyebrow>YOUR ACCOUNT</Eyebrow>
      <Text style={s.titleSmall}>Edit profile</Text>
      <Text style={s.body}>Update the name and email shown on your profile.</Text>
      <View style={s.form}>
        <Field
          label="FULL NAME"
          value={name}
          onChangeText={setName}
          placeholder="Alex Morgan"
        />
        <Field
          label="EMAIL"
          value={email}
          onChangeText={setEmail}
          placeholder="alex@example.com"
          keyboardType="email-address"
        />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <PrimaryButton
          title={busy ? "Saving…" : "Save profile"}
          onPress={save}
          disabled={busy}
        />
      </View>
    </ScrollPage>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: 22, paddingTop: 20, paddingBottom: 36 },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 44,
  },
  mark: {
    width: 34,
    height: 34,
    textAlign: "center",
    textAlignVertical: "center",
    backgroundColor: C.lime,
    borderRadius: 11,
    color: C.bg,
    fontSize: 20,
    fontWeight: "900",
    overflow: "hidden",
  },
  brandName: {
    color: C.text,
    fontWeight: "900",
    letterSpacing: 3,
    fontSize: 14,
  },
  eyebrow: {
    color: C.lime,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: 10,
  },
  title: {
    fontSize: 40,
    lineHeight: 44,
    color: C.text,
    fontWeight: "800",
    letterSpacing: -1.3,
  },
  titleSmall: {
    fontSize: 31,
    lineHeight: 37,
    color: C.text,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  heading: { fontSize: 25, lineHeight: 30, color: C.text, fontWeight: "700" },
  body: { fontSize: 14, lineHeight: 21, color: C.muted, marginTop: 8 },
  form: { marginTop: 28 },
  label: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: C.muted,
    marginBottom: 8,
  },
  input: {
    backgroundColor: C.panel,
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 14,
    color: C.text,
    paddingHorizontal: 15,
    paddingVertical: 14,
    fontSize: 15,
  },
  button: {
    backgroundColor: C.lime,
    minHeight: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  buttonText: { color: C.bg, fontSize: 15, fontWeight: "800" },
  error: { color: C.red, marginBottom: 12, fontSize: 13 },
  hint: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 15,
  },
  linkRow: { flexDirection: "row", justifyContent: "center", marginTop: 24 },
  link: { color: C.lime, fontSize: 14, fontWeight: "700" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 23,
  },
  avatar: {
    height: 42,
    width: 42,
    borderRadius: 21,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    backgroundColor: C.lime,
    borderRadius: 24,
    padding: 22,
    marginBottom: 28,
  },
  heroLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.6,
    color: "#303C20",
  },
  heroNum: { fontSize: 43, fontWeight: "900", color: C.bg, marginTop: 8 },
  heroUnit: { fontSize: 16, fontWeight: "700" },
  progressTrack: {
    height: 6,
    backgroundColor: "#A9CD56",
    borderRadius: 6,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: { height: 6, backgroundColor: C.bg, borderRadius: 6 },
  heroFoot: {
    color: "#303C20",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 10,
  },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
  },
  section: { color: C.text, fontSize: 17, fontWeight: "700", marginBottom: 13 },
  muted: { color: C.muted, fontSize: 11, marginTop: 5 },
  insightCard: {
    backgroundColor: C.panel,
    borderRadius: 20,
    padding: 18,
    marginTop: 20,
  },
  goalEditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  goalInput: {
    minWidth: 64,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 9,
    color: C.text,
    fontSize: 13,
    paddingHorizontal: 9,
    paddingVertical: 6,
    textAlign: "center",
  },
  insightNumber: { color: C.text, fontSize: 36, fontWeight: "800" },
  stepGoalTrack: {
    height: 9,
    borderRadius: 9,
    backgroundColor: C.card,
    overflow: "hidden",
    marginTop: 15,
  },
  stepGoalFill: {
    height: "100%",
    backgroundColor: C.lime,
    borderRadius: 9,
  },
  chartFoot: { color: C.muted, fontSize: 11, marginTop: 12 },
  chartBars: {
    height: 150,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginTop: 7,
  },
  chartColumn: { flex: 1, height: "100%", alignItems: "center" },
  chartValue: { height: 18, color: C.muted, fontSize: 9 },
  chartBarTrack: {
    flex: 1,
    width: "72%",
    backgroundColor: C.card,
    borderRadius: 6,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  chartBarFill: {
    width: "100%",
    backgroundColor: C.lime,
    borderRadius: 6,
  },
  chartLabel: { color: C.muted, fontSize: 10, marginTop: 7 },
  activityRow: { marginBottom: 14 },
  activityLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 7,
  },
  activityName: { color: C.text, fontSize: 12, fontWeight: "700" },
  activityTrack: {
    height: 7,
    backgroundColor: C.card,
    borderRadius: 7,
    overflow: "hidden",
  },
  activityFill: { height: "100%", backgroundColor: C.lime, borderRadius: 7 },
  stepCard: {
    borderRadius: 19,
    backgroundColor: C.panel,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 27,
  },
  stepNumber: { fontSize: 34, color: C.text, fontWeight: "800" },
  workoutCard: {
    backgroundColor: C.panel,
    padding: 13,
    borderRadius: 17,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  workIcon: {
    height: 40,
    width: 40,
    borderRadius: 13,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  workTitle: { fontSize: 14, color: C.text, fontWeight: "700" },
  pill: {
    backgroundColor: "#30342B",
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 20,
  },
  pillText: { fontSize: 9, color: C.text, fontWeight: "700" },
  empty: { paddingVertical: 30, alignItems: "center" },
  addCircle: {
    height: 42,
    width: 42,
    borderRadius: 21,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  chips: { flexDirection: "row", gap: 9, marginBottom: 20 },
  chipsWrap: { flexWrap: "wrap" },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 22,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipOn: { backgroundColor: C.lime, borderColor: C.lime },
  chipText: { color: C.muted, fontWeight: "700", fontSize: 12 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  detailOrb: {
    height: 72,
    width: 72,
    borderRadius: 25,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 13,
    marginBottom: 20,
  },
  metrics: {
    flexDirection: "row",
    backgroundColor: C.panel,
    borderRadius: 19,
    padding: 17,
    justifyContent: "space-around",
    marginVertical: 24,
  },
  metric: { alignItems: "center", flex: 1 },
  metricValue: { color: C.text, fontSize: 16, fontWeight: "800" },
  deleteBtn: { alignItems: "center", padding: 18, marginTop: 7 },
  deleteText: { color: C.red, fontWeight: "700", fontSize: 14 },
  profileCard: {
    alignItems: "center",
    backgroundColor: C.panel,
    borderRadius: 21,
    padding: 24,
  },
  avatarLarge: {
    height: 72,
    width: 72,
    borderRadius: 36,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  logout: {
    padding: 16,
    alignItems: "center",
    borderRadius: 15,
    borderColor: C.line,
    borderWidth: 1,
  },
});
export default App;
