# Ritm Habit Tracker

Ritm is a calm, cross-platform habit tracker built with Expo and React Native. It helps you build routines in small steps, track daily progress, and stay motivated with a clear weekly overview.

## Features

- Create habits with a title, emoji, and optional daily duration
- Edit or delete habits with a press-and-hold menu
- Mark habits as complete for any selected day
- View weekly progress and consecutive-day streaks
- Run an optional countdown timer for each timed habit
- Pause timers and resume them later
- Receive timer completion notifications with sound and haptic feedback
- Switch between light and dark themes
- Choose Russian, English, Ukrainian, or automatic device language
- Store habit data locally on the device with AsyncStorage

## Technology

- Expo SDK
- React Native
- Expo Router
- AsyncStorage
- Expo Notifications
- Expo Haptics
- Expo Localization

## Getting Started

### Prerequisites

- Node.js
- npm
- Expo Go or an Expo development build

### Installation

```bash
npm install
npx expo start
```

After the development server starts, press:

- `a` to open the Android app
- `i` to open the iOS app
- `w` to open the web app

You can also scan the QR code in the terminal with Expo Go.

## Project Structure

```text
src/
  app/          Expo Router screens and layouts
  components/   Reusable UI components
  contexts/     Theme and locale providers
  hooks/        Habit timer logic
  i18n/         Translations and localization helpers
  lib/          Local storage and date helpers
assets/         App icons, splash assets, and notification sounds
App.js          Main habit dashboard
```

## Data and Privacy

Habits, completion history, timer state, theme preference, and language preference are stored locally on the device. The app does not require an account or send habit data to a backend.

## Platform Support

The app supports Android, iOS, and web. Notification and haptic behavior may differ depending on platform permissions and device settings.
