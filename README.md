# Stride Fitness Tracker

A React Native fitness tracking MVP for logging workouts, reviewing sessions, and seeing daily step count when the device supports a pedometer.

## Functional Guide

### Project Overview

**Application Name:** Stride Fitness Tracker

**Application Category / Topic:** Fitness and workout tracking.

**Main Purpose:** Stride is a mobile training log for recording activities such as running, swimming, walking, strength training, and cycling. It helps users review their sessions, track completion, see workout trends, and monitor daily steps against a personal goal. This is an educational MVP; its visible login is a demo flow rather than production account authentication.

### User Access & Permissions

#### Guest (Not Authenticated)

- **Available screens:** Login and Register.
- **Available actions:** Sign in or create a demo account.
- Guests cannot open the workout tabs, profile, or other internal screens until a session is present.

#### Authenticated User

- **Main sections / tabs:** Today, Workouts, Insights, and Profile.
- **Details screens:** Workout Details, New/Edit Workout, and Edit Profile.
- **Create / Edit / Delete actions:** Create a workout, edit its fields, mark it complete or incomplete, and delete it after confirmation. Users can also edit the name and email shown in their profile and change their saved daily step goal.

### Authentication & Session Handling

#### Authentication Flow

1. On app start, Stride reads a saved session from Expo SecureStore and shows a loading indicator while it checks.
2. If a saved session is found, Stride shows the authenticated app; if not, it shows Login and Register. Session restoration reads the saved local session and does not make a new login request.
3. Login sends the credentials to DummyJSON. If the request fails, Stride can check a locally registered demo account. On success, the session is saved in SecureStore and the main app opens. Registration sends a simulated user-creation request to DummyJSON, then saves the demo account and session locally.
4. Logout asks for confirmation, clears the saved session, and returns the user to the authentication screens.

#### Session Persistence

- The app stores the session with Expo SecureStore, not AsyncStorage.
- At restart, Stride reads that session and automatically opens the main app when it is present. Logout removes the saved session.
- The local registered demo account is kept separately so it can be used by the demo login fallback.

### Navigation Structure

#### Root Navigation Logic

The root native stack conditionally shows either the Login/Register stack or the authenticated stack. The authenticated stack contains the main tab navigator plus Workout Details, the New/Edit Workout modal, and the Edit Profile modal.

#### Main Navigation

The authenticated app has four bottom-tab sections: **Today**, **Workouts**, **Insights**, and **Profile**.

#### Nested Navigation

The bottom-tab navigator is hosted inside the authenticated native stack. Workout Details and the workout/profile edit forms are stack screens presented above the tabs; the workout and profile forms use modal presentation.

### List → Details Flow

#### List / Overview Screen

The Workouts screen shows workouts in separate **In progress** and **Completed** groups. Each workout card shows its title, date, duration, activity type, and intensity. Users can pull down to refresh, tap a card to open its details, or use the plus button to log a session. Today shows recent workouts and a link to the full list.

#### Details Screen

The user opens Workout Details by tapping a workout card on Today or Workouts. Stride passes the workout ID as a route parameter, finds that workout in the loaded list, and displays its date, duration, intensity, completion state, and notes. From Details the user can edit, toggle completion, or delete the workout.

### Data Source & Backend

#### Backend Type

The current local and EAS preview configuration uses **Firebase Realtime Database** for workout records. Firebase Anonymous Authentication supplies the ID token used to authorize database requests; this is separate from the visible Stride demo login. The app also contains a MockAPI adapter that can be selected through configuration, but the Firebase APK uses Firebase. Firebase client configuration is supplied through environment variables and must not be committed in `.env`.

### Data Operations (CRUD)

Workout records contain a title, activity type, duration in minutes, intensity, date, notes, and completion status. The Firebase adapter converts Firebase's ID-keyed record object into the workout list used by the app.

#### Read (GET)

Stride fetches workouts when the authenticated app loads and when the user pulls down to refresh Today or Workouts. Records appear in the dashboard, workout list, details, profile totals, and Insights.

#### Create (POST)

The user opens New Workout from the plus button or a Log a Workout button, enters the workout details, and saves. Stride sends the new record to Firebase, receives its generated ID, and then adds the saved record to the app list.

#### Update / Delete (Mutation)

Editing a workout or changing its completion status sends a PATCH request. Deleting a workout sends a DELETE request after the user confirms. The visible list and local cache update after the server request succeeds.

### Forms & Validation

#### Forms Used

- **Login:** username/email and password.
- **Register:** name, email, and password.
- **New/Edit Workout:** title, activity type, duration, intensity, notes, and completed switch.
- **Edit Profile:** name and email.
- **Daily Step Goal:** a whole-number goal.

#### Validation Rules

- **Login username:** required; **login password:** at least 6 characters.
- **Registration name:** at least 2 characters; **email:** must match a basic email format.
- **Registration password:** at least 8 characters, including at least one uppercase letter and one number.
- **Workout title:** at least 3 characters; **duration:** a whole number from 5 to 240 minutes; **notes:** at least 5 characters.
- **Profile name:** at least 2 characters; **profile email:** must match a basic email format.
- **Daily step goal:** a whole number from 1 to 100,000.

### 10. Native Device Features

#### Used Native Feature(s)

Stride uses the device pedometer through Expo Sensors.

#### Usage Description

The Today screen displays steps counted since the app was opened. Insights displays steps today on iOS and steps since opening the app on Android, along with progress toward the saved daily goal. The app requests activity permission and explains when permission is denied or the device does not provide a pedometer. Sensor readings require a supported physical device; an emulator may not provide them.

### 11. Typical User Flow

1. Open Stride. The app restores a saved session or shows Login and Register.
2. Sign in with the demo account or register a demo profile. The authenticated tabs appear.
3. From Today or Workouts, open the workout form, choose an activity and intensity, enter duration and notes, and save. The workout is stored in Firebase.
4. Pull down on Workouts to refresh, tap a workout for details, then edit it, mark it complete, or delete it. Visit Insights to review completed workout charts and step-goal progress, or Profile to edit profile details or sign out.

### 12. Error & Edge Case Handling

- **Authentication errors:** Login and registration validation appears in the form. Failed login or account-creation requests display an error; the local demo-account fallback is available for login when the network login request fails.
- **Network or data errors:** Workout loading shows a loading indicator. If fetching from the backend fails, Stride loads the last successfully fetched workout list from SecureStore when available and displays an alert explaining that the offline copy is shown. Create, edit, and delete errors are shown without treating a failed server mutation as successful. Offline edits are not queued for later synchronization.
- **Empty or missing data:** The dashboard and workout groups display helpful empty messages when there are no sessions. Workout Details shows a message if its workout is no longer in the loaded list. The pedometer displays a status message if permission is denied or a sensor is unavailable.

## Requirements covered

- Two composed navigators: a native stack and bottom tabs; more than five reachable screens.
- List-to-detail navigation passes the workout ID as a route parameter.
- Login, registration, protected authenticated screens, logout, and session persistence with Expo SecureStore.
- Workout records are read from a configured external REST API; create, update, and delete requests are sent to that API.
- Pull-to-refresh, loading indicators, and network error feedback.
- Validated account and workout forms, multiple field types, keyboard avoidance, safe areas, and status bar configuration.
- Native pedometer feature using Expo Sensors.

## Run locally

Install Node.js LTS (22.13 or newer), copy `.env.example` to `.env`, and configure the selected workout backend. The default is MockAPI (`EXPO_PUBLIC_WORKOUTS_BACKEND=mockapi`) at `https://api.mockapi.com/workouts`. To select Firebase Realtime Database, set `EXPO_PUBLIC_WORKOUTS_BACKEND=firebase`, `EXPO_PUBLIC_FIREBASE_API_KEY`, and `EXPO_PUBLIC_FIREBASE_DATABASE_URL`; enable Firebase Anonymous Authentication and publish rules that allow authenticated access to `/workouts`. The adapter maps Firebase's ID-keyed object to the app's workout list. Then from this directory run:

```sh
npm install
npx expo start
```

After changing `.env`, restart Expo so it reloads the `EXPO_PUBLIC_*` values. Firebase and MockAPI client keys are included in the mobile app bundle and are visible to app users; use demo data only. Do not commit `.env`.

Open the project in Expo Go for UI preview, or use a development build for native pedometer support. Expo Go on Android does not include the activity-recognition permission needed by the pedometer. Sensor availability depends on the device and it may not be available in a simulator.

Demo login: `emilys` / `emilyspass` (DummyJSON sample credentials).

## API and demo limitations

Workout list and CRUD operations use the selected backend. MockAPI is the default and uses `EXPO_PUBLIC_WORKOUTS_API_URL` plus `EXPO_PUBLIC_WORKOUTS_API_KEY`. Firebase Realtime Database uses `EXPO_PUBLIC_FIREBASE_DATABASE_URL` and `EXPO_PUBLIC_FIREBASE_API_KEY`, with a separate anonymous Firebase Auth token for database rules. SecureStore keeps the last successfully loaded list as an offline copy; successful server responses remain the source of truth. If the API is unavailable, the app displays that saved copy and reports the connection error. Login and registration still use DummyJSON plus a local demo-account fallback; they are not production authentication. Client keys are bundled with the app, so use demo records only and do not treat those keys as secrets.

## Android APK


[View the Stride Fitness Tracker v1.0.0 release and download the Android APK](https://github.com/IvanaMutafchieva/stride-fitness-tracker/releases/tag/v1.0.0)

The release page contains the Firebase-connected APK under **Assets**. To build a newer Android preview APK, run `npx eas build --platform android --profile preview` from this project folder.

## Exam submission follow-up

Use a public Git repository and add at least five meaningful commits across at least three different days as you develop and refine the app. Add the final APK link above and submit the repository in the Regular Exam section by 15:59 on December 8, 2026. Commit history should reflect actual development work.
