# Stride Fitness Tracker

A React Native fitness tracking MVP for logging workouts, reviewing sessions, and seeing daily step count when the device supports a pedometer.

## Functional Guide

**Purpose:** Stride helps a user record training sessions and build consistency.

**Features:** Login and registration screens, protected app navigation, a workout dashboard, a workout list with pull-to-refresh, workout details, workout creation, editable completion status, delete, profile summary, and an on-device step counter.

**User flow:** Sign in or create an account. The dashboard shows recent sessions, daily workout activity, and step count. Open Workouts to browse the session list, pull down to refresh it, select a session for details, or use the plus button to log a workout. The detail view can toggle completion or delete a session. Profile shows account and training totals and provides sign out.

## Requirements covered

- Two composed navigators: a native stack and bottom tabs; more than five reachable screens.
- List-to-detail navigation passes the workout ID as a route parameter.
- Login, registration, protected authenticated screens, logout, and session persistence with Expo SecureStore.
- External REST API reads and create/update/delete requests through DummyJSON.
- Pull-to-refresh, loading indicators, and network error feedback.
- Validated account and workout forms, multiple field types, keyboard avoidance, safe areas, and status bar configuration.
- Native pedometer feature using Expo Sensors.

## Run locally

Install Node.js LTS (22.13 or newer), then from this directory run:

```sh
npm install
npx expo start
```

Open the project in Expo Go for UI preview, or use a development build for native pedometer support. Expo Go on Android does not include the activity-recognition permission needed by the pedometer. Sensor availability depends on the device and it may not be available in a simulator.

Demo login: `emilys` / `emilyspass` (DummyJSON sample credentials).

## API and demo limitations

The app uses DummyJSON (`dummyjson.com`) for sample authentication and workout-like list data. DummyJSON's write endpoints simulate POST, PUT, and DELETE responses; server changes are not permanently stored. Newly registered demo accounts are cached securely on the device so they can sign in again, and they are not real production accounts. This project is an exam MVP scaffold, not a production service. Replace the demo API with a durable backend and production authentication before real-world use.

## Android APK

To create a distributable APK, configure an EAS project and replace the placeholder project ID in `app.json`, then run `eas build -p android --profile preview`. Add the build artifact link here after the build completes.

## Exam submission follow-up

Use a public Git repository and add at least five meaningful commits across at least three different days as you develop and refine the app. Add the final APK link above and submit the repository in the Regular Exam section by 15:59 on December 8, 2026. Commit history should reflect actual development work.
