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
  StatusBar,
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
  login,
  readSession,
  register,
  saveSession,
  updateWorkout,
  type Session,
} from "./src/api";
import type { RootStackParamList, Workout } from "./src/types";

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
const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator();
type AppContextType = {
  session: Session | null;
  setSession: (s: Session | null) => void;
  workouts: Workout[];
  loading: boolean;
  refresh: () => Promise<void>;
  add: (w: Workout) => void;
  replace: (w: Workout) => void;
  remove: (w: Workout) => void;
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
      setWorkouts(await fetchWorkouts(session.token));
    } catch (e: any) {
      Alert.alert("Could not refresh", e.message);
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
      add: (w: Workout) => setWorkouts((x) => [w, ...x]),
      replace: (w: Workout) =>
        setWorkouts((x) => x.map((a) => (a.id === w.id ? w : a))),
      remove: (w: Workout) =>
        setWorkouts((x) => x.filter((a) => a.id !== w.id)),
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
          <StatusBar barStyle="light-content" backgroundColor={C.bg} />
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
                options={{ title: "New workout", presentation: "modal" }}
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
        <View style={s.avatar}>
          <Text style={{ color: C.lime, fontWeight: "800" }}>
            {session?.name?.[0] || "A"}
          </Text>
        </View>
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
          · {workout.duration} min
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
        {workouts.length} SESSIONS · PULL DOWN TO REFRESH
      </Text>
      <View style={{ height: 16 }} />
      {workouts.map((w) => (
        <WorkoutCard
          key={w.id}
          workout={w}
          onPress={() =>
            navigation.getParent()?.navigate("WorkoutDetail", { id: w.id })
          }
        />
      ))}
      {!workouts.length && !loading ? (
        <Empty text="Your workout history will show up here." />
      ) : null}
    </ScrollPage>
  );
}
function AddWorkout({ navigation }: any) {
  const { session, add } = useApp();
  const [title, setTitle] = useState(""),
    [duration, setDuration] = useState("30"),
    [notes, setNotes] = useState(""),
    [intensity, setIntensity] = useState<Workout["intensity"]>("Moderate"),
    [complete, setComplete] = useState(false),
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
      const w = await createWorkout(
        session!.token,
        title.trim(),
        mins,
        intensity,
        notes.trim(),
      );
      w.completed = complete;
      add(w);
      navigation.goBack();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollPage>
      <Eyebrow>RECORD A SESSION</Eyebrow>
      <Text style={s.titleSmall}>Log a workout</Text>
      <Text style={s.body}>A few details make progress easier to see.</Text>
      <View style={s.form}>
        <Field
          label="WORKOUT NAME"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Easy morning run"
        />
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
          title={busy ? "Saving…" : "Save workout"}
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
  const [done, setDone] = useState(!!workout?.completed),
    [busy, setBusy] = useState(false);
  if (!workout)
    return (
      <ScrollPage>
        <Empty text="This workout is no longer in your log." />
      </ScrollPage>
    );
  const toggle = async () => {
    const next = { ...workout, completed: !done };
    setBusy(true);
    try {
      await updateWorkout(session!.token, next);
      replace(next);
      setDone(next.completed);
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
              await deleteWorkout(session!.token, workout);
              remove(workout);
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
        <Metric value={done ? "Done" : "Open"} label="STATUS" />
      </View>
      <Text style={s.section}>Session notes</Text>
      <Text style={s.body}>{workout.notes}</Text>
      <View style={{ height: 28 }} />
      <PrimaryButton
        title={
          busy
            ? "Updating…"
            : done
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
function ProfileScreen() {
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
  heading: { fontSize: 25, lineHeight: 30, color: C.text, fontWeight: "750" },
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
  section: { color: C.text, fontSize: 17, fontWeight: "750", marginBottom: 13 },
  muted: { color: C.muted, fontSize: 11, marginTop: 5 },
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
