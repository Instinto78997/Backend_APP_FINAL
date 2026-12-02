## Ejecutar
1. Inicia PostgreSQL y el API desde Backend con npm run dev.
2. En esta carpeta ejecuta npm start para la vista web.
3. Para Android: npm run build, npx cap sync android, luego entra en android y ejecuta .\gradlew.bat assembleDebug.
4. APK: android\app\build\outputs\apk\debug\app-debug.apk.

## Fotos
La app captura con @capacitor/camera, optimiza a calidad 72 y 1280px, y envía JPEG por multipart/form-data. Acepta 1–3 fotos y exige 2 para severidad crítica.
