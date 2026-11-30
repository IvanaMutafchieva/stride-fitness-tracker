import * as SecureStore from "expo-secure-store";
import type { ActivityType, Workout } from "./types";

const AUTH_API = "https://dummyjson.com";
const SESSION_KEY = "stride-session";
const ACCOUNT_KEY = "stride-demo-account";
// Versioned cache keys intentionally keep the old DummyJSON-derived sample list
// from being mistaken for records from the configured workouts backend.
const STEP_GOAL_KEY = "stride-step-goal";
const WORKOUTS_API_URL = process.env.EXPO_PUBLIC_WORKOUTS_API_URL?.trim();
const WORKOUTS_API_KEY = process.env.EXPO_PUBLIC_WORKOUTS_API_KEY?.trim();
// MockAPI remains the default until Firebase is configured and selected in .env.
const WORKOUTS_BACKEND =
  process.env.EXPO_PUBLIC_WORKOUTS_BACKEND?.trim().toLowerCase() || "mockapi";
const WORKOUT_CACHE_NAMESPACE =
  WORKOUTS_BACKEND === "firebase" ? "firebase-v1" : "v2";
const WORKOUT_CACHE_INDEX_KEY = `stride-workout-cache-index-${WORKOUT_CACHE_NAMESPACE}`;
const FIREBASE_API_KEY = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
const FIREBASE_DATABASE_URL =
  process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL?.trim();
const FIREBASE_AUTH_CACHE_KEY = "stride-firebase-anon-auth-v1";

export type Session = { token: string; name: string; email: string };
type LocalAccount = {
  token: string;
  name: string;
  email: string;
  password: string;
};
type WorkoutInput = Omit<Workout, "id">;

function workoutCacheKey(id: string) {
  return `stride-workout-${WORKOUT_CACHE_NAMESPACE}-${encodeURIComponent(id)}`;
}

async function findLocalAccount(username: string, password: string) {
  const raw = await SecureStore.getItemAsync(ACCOUNT_KEY);
  if (!raw) return null;
  try {
    const account = JSON.parse(raw) as LocalAccount;
    return [account.email, account.name].some(
      (value) => value.toLowerCase() === username.trim().toLowerCase(),
    ) && account.password === password
      ? account
      : null;
  } catch {
    return null;
  }
}

export async function login(
  username: string,
  password: string,
): Promise<Session> {
  try {
    const response = await fetch(`${AUTH_API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, expiresInMins: 60 }),
    });
    if (response.ok) {
      const user = await response.json();
      return {
        token: user.accessToken || user.token,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
      };
    }
  } catch {
    // Allow the locally registered demo account to sign in without the network.
  }
  const local = await findLocalAccount(username, password);
  if (local)
    return { token: local.token, name: local.name, email: local.email };
  throw new Error(
    "We could not sign you in. Check your credentials and try again.",
  );
}

export async function register(
  name: string,
  email: string,
  password: string,
): Promise<Session> {
  const [firstName, ...rest] = name.trim().split(/\s+/);
  const response = await fetch(`${AUTH_API}/users/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firstName,
      lastName: rest.join(" ") || "Athlete",
      email,
      username: email,
      password,
    }),
  });
  if (!response.ok)
    throw new Error("Account creation failed. Please try again.");
  const user = await response.json();
  const account: LocalAccount = {
    token: `demo-${user.id}`,
    name: name.trim(),
    email,
    password,
  };
  await SecureStore.setItemAsync(ACCOUNT_KEY, JSON.stringify(account));
  return { token: account.token, name: account.name, email };
}

export const saveSession = (session: Session) =>
  SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));

export async function updateProfile(
  session: Session,
  name: string,
  email: string,
): Promise<Session> {
  const updated = { ...session, name: name.trim(), email: email.trim() };
  await saveSession(updated);

  const rawAccount = await SecureStore.getItemAsync(ACCOUNT_KEY);
  if (rawAccount) {
    try {
      const account = JSON.parse(rawAccount) as LocalAccount;
      if (account.token === session.token) {
        account.name = updated.name;
        account.email = updated.email;
        await SecureStore.setItemAsync(ACCOUNT_KEY, JSON.stringify(account));
      }
    } catch {
      // The active profile is still saved even if an old demo account is malformed.
    }
  }

  return updated;
}

export async function readSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export const clearSession = () => SecureStore.deleteItemAsync(SESSION_KEY);

export async function loadStepGoal() {
  const value = Number(await SecureStore.getItemAsync(STEP_GOAL_KEY));
  return Number.isInteger(value) && value > 0 ? value : 10000;
}

export function saveStepGoal(goal: number) {
  return SecureStore.setItemAsync(STEP_GOAL_KEY, String(goal));
}

export async function loadWorkoutCache(): Promise<Workout[] | null> {
  const rawIds = await SecureStore.getItemAsync(WORKOUT_CACHE_INDEX_KEY);
  if (rawIds === null) return null;

  try {
    const ids = JSON.parse(rawIds) as string[];
    const records = await Promise.all(
      ids.map((id) => SecureStore.getItemAsync(workoutCacheKey(id))),
    );
    return records.flatMap((record) => {
      if (!record) return [];
      try {
        return [JSON.parse(record) as Workout];
      } catch {
        return [];
      }
    });
  } catch {
    return null;
  }
}

export async function saveWorkoutCache(workouts: Workout[]) {
  const rawPreviousIds = await SecureStore.getItemAsync(WORKOUT_CACHE_INDEX_KEY);
  let previousIds: string[] = [];
  try {
    previousIds = rawPreviousIds ? (JSON.parse(rawPreviousIds) as string[]) : [];
  } catch {
    previousIds = [];
  }

  const currentIds = workouts.map((workout) => workout.id);
  await Promise.all(
    workouts.map((workout) =>
      SecureStore.setItemAsync(
        workoutCacheKey(workout.id),
        JSON.stringify(workout),
      ),
    ),
  );
  await Promise.all(
    previousIds
      .filter((id) => !currentIds.includes(id))
      .map((id) => SecureStore.deleteItemAsync(workoutCacheKey(id))),
  );
  await SecureStore.setItemAsync(
    WORKOUT_CACHE_INDEX_KEY,
    JSON.stringify(currentIds),
  );
}

function mockWorkoutsEndpoint() {
  if (!WORKOUTS_API_URL) {
    throw new Error(
      "Workout API is not configured. Set EXPO_PUBLIC_WORKOUTS_API_URL and EXPO_PUBLIC_WORKOUTS_API_KEY in a .env file, then restart Expo.",
    );
  }
  if (!WORKOUTS_API_KEY) {
    throw new Error(
      "Workout API key is missing. Set EXPO_PUBLIC_WORKOUTS_API_KEY in the .env file, then restart Expo.",
    );
  }
  return WORKOUTS_API_URL.replace(/\/+$/, "");
}

function mockWorkoutHeaders(json = false) {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    "x-api-key": WORKOUTS_API_KEY!,
  };
}

async function requireOk(response: Response, action: string) {
  if (response.ok) return;
  let detail = "";
  try {
    detail = await response.text();
  } catch {
    // Keep the useful status message when the server has no readable body.
  }
  throw new Error(
    `${action} failed (${response.status})${detail ? `: ${detail}` : ". Check the API URL, key, and resource permissions."}`,
  );
}

const ACTIVITY_TYPES: ActivityType[] = [
  "Run",
  "Swim",
  "Walk",
  "Strength",
  "Cycling",
  "Other",
];
const INTENSITIES: Workout["intensity"][] = ["Easy", "Moderate", "Hard"];

function parseWorkout(payload: any): Workout {
  // MockAPI wraps single-record responses as { data: { ...record } }.
  const record = payload?.data ?? payload;
  if (
    !record ||
    record.id === undefined ||
    typeof record.title !== "string" ||
    !Number.isFinite(Number(record.duration)) ||
    typeof record.completed !== "boolean"
  ) {
    throw new Error(
      "The workout API returned an invalid record. Check that the resource has id, title, duration, completed, activityType, intensity, date, and notes fields.",
    );
  }
  const activityType = ACTIVITY_TYPES.includes(record.activityType)
    ? record.activityType
    : "Other";
  const intensity = INTENSITIES.includes(record.intensity)
    ? record.intensity
    : "Moderate";
  const date = typeof record.date === "string" ? record.date : "";
  return {
    id: String(record.id),
    title: record.title,
    activityType,
    duration: Number(record.duration),
    intensity,
    date: date || new Date().toISOString(),
    notes: typeof record.notes === "string" ? record.notes : "",
    completed: record.completed,
  };
}

function unwrapWorkoutList(payload: any): any[] {
  const records = Array.isArray(payload) ? payload : payload?.data;
  if (!Array.isArray(records)) {
    throw new Error("The workout API list response must be a JSON array.");
  }
  return records;
}

function firebaseDatabaseUrl() {
  if (!FIREBASE_DATABASE_URL) {
    throw new Error(
      "Firebase is selected, but EXPO_PUBLIC_FIREBASE_DATABASE_URL is missing from .env. Add your Realtime Database URL and restart Expo.",
    );
  }
  if (!FIREBASE_API_KEY) {
    throw new Error(
      "Firebase is selected, but EXPO_PUBLIC_FIREBASE_API_KEY is missing from .env. Add your Firebase Web app apiKey and restart Expo.",
    );
  }
  return FIREBASE_DATABASE_URL.replace(/\/+$/, "");
}

type FirebaseAuthCache = {
  idToken: string;
  refreshToken: string;
  expiresAt: number;
};

async function readFirebaseAuthCache(): Promise<FirebaseAuthCache | null> {
  const raw = await SecureStore.getItemAsync(FIREBASE_AUTH_CACHE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as FirebaseAuthCache;
  } catch {
    await SecureStore.deleteItemAsync(FIREBASE_AUTH_CACHE_KEY);
    return null;
  }
}

async function saveFirebaseAuthCache(auth: FirebaseAuthCache) {
  await SecureStore.setItemAsync(FIREBASE_AUTH_CACHE_KEY, JSON.stringify(auth));
  return auth;
}

async function firebaseAuthError(response: Response, action: string) {
  let detail = "";
  try {
    const body = await response.json();
    detail = body?.error?.message ?? body?.error ?? JSON.stringify(body);
  } catch {
    detail = response.statusText;
  }
  return new Error(
    `${action} failed (${response.status})${detail ? `: ${detail}` : ""}`,
  );
}

async function signInFirebaseAnonymously(): Promise<FirebaseAuthCache> {
  firebaseDatabaseUrl(); // Also validates that the API key and URL are set.
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(FIREBASE_API_KEY!)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true }),
    },
  );
  if (!response.ok)
    throw await firebaseAuthError(response, "Firebase anonymous sign-in");
  const data = await response.json();
  return saveFirebaseAuthCache({
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
  });
}

async function refreshFirebaseToken(
  auth: FirebaseAuthCache,
): Promise<FirebaseAuthCache> {
  const response = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(FIREBASE_API_KEY!)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(auth.refreshToken)}`,
    },
  );
  if (!response.ok)
    throw await firebaseAuthError(response, "Refreshing Firebase sign-in");
  const data = await response.json();
  return saveFirebaseAuthCache({
    idToken: data.id_token,
    refreshToken: data.refresh_token || auth.refreshToken,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
  });
}

async function firebaseIdToken(forceRefresh = false): Promise<string> {
  firebaseDatabaseUrl();
  const auth = await readFirebaseAuthCache();
  if (!auth) return (await signInFirebaseAnonymously()).idToken;
  if (!forceRefresh && auth.expiresAt > Date.now() + 60_000)
    return auth.idToken;
  try {
    return (await refreshFirebaseToken(auth)).idToken;
  } catch (error) {
    // If refresh credentials have expired or were revoked, create a new
    // anonymous Firebase identity and continue with the shared demo dataset.
    const refreshWasRejected =
      error instanceof Error &&
      /INVALID_REFRESH_TOKEN|TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND/.test(
        error.message,
      );
    if (!refreshWasRejected) throw error;
    await SecureStore.deleteItemAsync(FIREBASE_AUTH_CACHE_KEY);
    return (await signInFirebaseAnonymously()).idToken;
  }
}

function firebaseRecordUrl(id?: string, token?: string) {
  const root = firebaseDatabaseUrl();
  const path = id
    ? `/workouts/${encodeURIComponent(id)}.json`
    : "/workouts.json";
  return `${root}${path}${token ? `?auth=${encodeURIComponent(token)}` : ""}`;
}

async function firebaseRequest(
  url: string,
  init: RequestInit,
  action: string,
): Promise<Response> {
  let token = await firebaseIdToken();
  let response = await fetch(firebaseRecordUrlFromUrl(url, token), init);
  if (response.status === 401) {
    token = await firebaseIdToken(true);
    response = await fetch(firebaseRecordUrlFromUrl(url, token), init);
  }
  if (!response.ok) throw await firebaseAuthError(response, action);
  return response;
}

function firebaseRecordUrlFromUrl(url: string, token: string) {
  const withoutAuth = url.replace(/([?&])auth=[^&]*/, "$1").replace(/[?&]$/, "");
  const separator = withoutAuth.includes("?") ? "&" : "?";
  return `${withoutAuth}${separator}auth=${encodeURIComponent(token)}`;
}

function firebaseListToWorkouts(payload: any): Workout[] {
  if (payload === null) return [];
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(
      "Firebase returned an unexpected workouts value. Expected an object keyed by workout ID.",
    );
  }
  return Object.entries(payload).map(([id, record]) =>
    parseWorkout({ ...(record as object), id }),
  );
}

function workoutPayload(workout: WorkoutInput) {
  return {
    title: workout.title,
    activityType: workout.activityType ?? "Other",
    duration: workout.duration,
    intensity: workout.intensity,
    date: workout.date,
    notes: workout.notes,
    completed: workout.completed,
  };
}

async function fetchFirebaseWorkouts(): Promise<Workout[]> {
  const url = firebaseRecordUrl();
  const response = await firebaseRequest(url, {}, "Loading Firebase workouts");
  return firebaseListToWorkouts(await response.json());
}

async function createFirebaseWorkout(
  workout: WorkoutInput,
): Promise<Workout> {
  const url = firebaseRecordUrl();
  const response = await firebaseRequest(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(workoutPayload(workout)),
    },
    "Creating Firebase workout",
  );
  const result = await response.json();
  if (typeof result?.name !== "string") {
    throw new Error("Firebase created the workout but did not return its ID.");
  }
  return parseWorkout({ ...workoutPayload(workout), id: result.name });
}

async function updateFirebaseWorkout(workout: Workout): Promise<Workout> {
  const url = firebaseRecordUrl(workout.id);
  const response = await firebaseRequest(
    url,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(workoutPayload(workout)),
    },
    "Updating Firebase workout",
  );
  const saved = await response.json();
  return parseWorkout({ ...(saved ?? workoutPayload(workout)), id: workout.id });
}

async function deleteFirebaseWorkout(workout: Workout): Promise<void> {
  const url = firebaseRecordUrl(workout.id);
  await firebaseRequest(url, { method: "DELETE" }, "Deleting Firebase workout");
}

async function fetchMockApiWorkouts(): Promise<Workout[]> {
  const endpoint = mockWorkoutsEndpoint();
  const response = await fetch(endpoint, { headers: mockWorkoutHeaders() });
  await requireOk(response, "Loading workouts");
  return unwrapWorkoutList(await response.json()).map(parseWorkout);
}

async function createMockApiWorkout(
  title: string,
  activityType: ActivityType,
  duration: number,
  intensity: Workout["intensity"],
  notes: string,
  completed = false,
): Promise<Workout> {
  const endpoint = mockWorkoutsEndpoint();
  const payload: WorkoutInput = {
    title,
    activityType,
    duration,
    intensity,
    date: new Date().toISOString(),
    notes,
    completed,
  };
  const response = await fetch(endpoint, {
    method: "POST",
    headers: mockWorkoutHeaders(true),
    body: JSON.stringify(payload),
  });
  await requireOk(response, "Creating workout");
  return parseWorkout(await response.json());
}

async function updateMockApiWorkout(workout: Workout): Promise<Workout> {
  const endpoint = mockWorkoutsEndpoint();
  const response = await fetch(`${endpoint}/${encodeURIComponent(workout.id)}`, {
    method: "PATCH",
    headers: mockWorkoutHeaders(true),
    body: JSON.stringify({
      title: workout.title,
      activityType: workout.activityType ?? "Other",
      duration: workout.duration,
      intensity: workout.intensity,
      date: workout.date,
      notes: workout.notes,
      completed: workout.completed,
    }),
  });
  await requireOk(response, "Updating workout");
  return parseWorkout(await response.json());
}

async function deleteMockApiWorkout(workout: Workout): Promise<void> {
  const endpoint = mockWorkoutsEndpoint();
  const response = await fetch(`${endpoint}/${encodeURIComponent(workout.id)}`, {
    method: "DELETE",
    headers: mockWorkoutHeaders(),
  });
  await requireOk(response, "Deleting workout");
}

function usesFirebaseWorkoutBackend() {
  if (WORKOUTS_BACKEND !== "firebase" && WORKOUTS_BACKEND !== "mockapi") {
    throw new Error(
      'EXPO_PUBLIC_WORKOUTS_BACKEND must be either "mockapi" or "firebase".',
    );
  }
  return WORKOUTS_BACKEND === "firebase";
}

export async function fetchWorkouts(): Promise<Workout[]> {
  return usesFirebaseWorkoutBackend()
    ? fetchFirebaseWorkouts()
    : fetchMockApiWorkouts();
}

export async function createWorkout(
  title: string,
  activityType: ActivityType,
  duration: number,
  intensity: Workout["intensity"],
  notes: string,
  completed = false,
): Promise<Workout> {
  if (!usesFirebaseWorkoutBackend()) {
    return createMockApiWorkout(
      title,
      activityType,
      duration,
      intensity,
      notes,
      completed,
    );
  }
  const workout: WorkoutInput = {
    title,
    activityType,
    duration,
    intensity,
    date: new Date().toISOString(),
    notes,
    completed,
  };
  return createFirebaseWorkout(workout);
}

export async function updateWorkout(workout: Workout): Promise<Workout> {
  return usesFirebaseWorkoutBackend()
    ? updateFirebaseWorkout(workout)
    : updateMockApiWorkout(workout);
}

export async function deleteWorkout(workout: Workout): Promise<void> {
  return usesFirebaseWorkoutBackend()
    ? deleteFirebaseWorkout(workout)
    : deleteMockApiWorkout(workout);
}
