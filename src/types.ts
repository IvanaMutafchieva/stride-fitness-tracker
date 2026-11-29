export type ActivityType =
  | "Run"
  | "Swim"
  | "Walk"
  | "Strength"
  | "Cycling"
  | "Other";

export type Workout = {
  id: string;
  title: string;
  activityType?: ActivityType;
  duration: number;
  intensity: "Easy" | "Moderate" | "Hard";
  date: string;
  notes: string;
  completed: boolean;
};
export type RootStackParamList = {
  Main: undefined;
  WorkoutDetail: { id: string };
  AddWorkout: { id?: string } | undefined;
  EditProfile: undefined;
  Login: undefined;
  Register: undefined;
};
