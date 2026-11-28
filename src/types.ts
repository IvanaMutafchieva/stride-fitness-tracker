export type Workout = {
  id: string;
  title: string;
  duration: number;
  intensity: "Easy" | "Moderate" | "Hard";
  date: string;
  notes: string;
  completed: boolean;
  remoteId?: number;
};
export type RootStackParamList = {
  Main: undefined;
  WorkoutDetail: { id: string };
  AddWorkout: undefined;
  Login: undefined;
  Register: undefined;
};
