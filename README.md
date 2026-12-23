# FleetMind
npm install
npm run dev      # http://localhost:5173
npm run build

Demo login: demo@fleetmind.io / fleet123 (demo authentication only).
Real backend: implement `AuthService` in src/AuthContext.tsx and pass it to `AuthProvider`.
New accounts persist for the browser session as salted hashes (HTTPS or localhost; otherwise memory only).
