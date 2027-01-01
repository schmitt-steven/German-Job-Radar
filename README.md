# <img src="frontend/public/app-icon.svg" alt="" width="40" height="40" align="top"> German Job Radar

German Job Radar is a desktop app for job seekers in Germany. The goal is an app that collects new postings from several German sources into one deduplicated list, and uses  local AI to sort jobs based on how well they fit your profile. Your profile and jobs stay on your machine.

Still in early development. Currently it searches one job board. The UI is in German.


![German Job Radar preview](/images/preview.png)

## Installation

JDK 25 and Node.js are required. For the desktop builds, you also need Rust and the Tauri system dependencies for your OS.

For development, in two terminals:

```sh
cd backend && ./mvnw spring-boot:run   # API on 127.0.0.1:42420
cd frontend && npm start               # UI on http://localhost:4200
```

Desktop Builds:

```sh
scripts/package-desktop.sh    # jar, jlink runtime & Tauri installer for current OS

scripts/run-jar.sh            # builds the frontend into the jar and runs it
scripts/install-mac.sh        # packages and installs to /Applications, macOS only
```

To run the tests for either frontend or backend:

```sh
cd backend && ./mvnw test
cd frontend && npx ng test
```

## Stack

- Backend: Spring Boot 4, Java 25, SQLite with Flyway
- Frontend: Angular 21, tests with Vitest
- Desktop: Tauri 2 shell around one Spring Boot jar