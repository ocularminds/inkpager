// App entry. Order matters: App Check (native) before any Firebase use, then the background push handler,
// both before the router mounts (React Native Firebase).
import './src/security/appcheck';
import './src/push/background';
import 'expo-router/entry';
