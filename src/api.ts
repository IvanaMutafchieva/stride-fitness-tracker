import * as SecureStore from "expo-secure-store";
import type { Workout } from "./types";
const API = "https://dummyjson.com";
const SESSION_KEY = "stride-session";
const ACCOUNT_KEY = "stride-demo-account";
export type Session = { token: string; name: string; email: string };

type LocalAccount = {
  token: string;
  name: string;
  email: string;
  password: string;
};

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
    const response = await fetch(`${API}/auth/login`, {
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
  const response = await fetch(`${API}/users/add`, {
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

export async function fetchWorkouts(token: string): Promise<Workout[]> {
  const response = await fetch(
    `${API}/todos?limit=12&select=id,todo,completed,userId`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok)
    throw new Error(
      "Could not load workouts. Check your connection and refresh.",
    );
  const data = await response.json();
  return data.todos.map((item: any, index: number) => ({
    id: String(item.id),
    remoteId: item.id,
    title: item.todo,
    duration: [25, 35, 45, 30, 50][index % 5],
    intensity: ["Moderate", "Hard", "Easy"][index % 3] as Workout["intensity"],
    date: new Date(Date.now() - index * 86400000).toISOString(),
    notes: "Keep a steady pace and focus on good form.",
    completed: item.completed,
  }));
}

export async function createWorkout(
  token: string,
  title: string,
  duration: number,
  intensity: Workout["intensity"],
  notes: string,
) {
  const response = await fetch(`${API}/todos/add`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ todo: title, completed: false, userId: 1 }),
  });
  if (!response.ok)
    throw new Error("Could not save this workout. Please try again.");
  const data = await response.json();
  return {
    id: String(data.id),
    remoteId: data.id,
    title,
    duration,
    intensity,
    date: new Date().toISOString(),
    notes,
    completed: false,
  } as Workout;
}

export async function updateWorkout(token: string, workout: Workout) {
  const response = await fetch(
    `${API}/todos/${workout.remoteId || workout.id}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        todo: workout.title,
        completed: workout.completed,
      }),
    },
  );
  if (!response.ok) throw new Error("Could not update workout.");
}

export async function deleteWorkout(token: string, workout: Workout) {
  const response = await fetch(
    `${API}/todos/${workout.remoteId || workout.id}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) throw new Error("Could not delete workout.");
}
