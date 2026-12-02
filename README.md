# InspectaApp
Aplicación Android de inspecciones con evidencias. Ionic, Angular standalone, TypeScript y Capacitor.

Inspector: Henry Menendez. Carné: 202302200. Sufijo de código: 2200.
API local: http://192.168.1.163:3000/api. Cambia src/environments/environment.ts si cambia la IP Wi-Fi de esta PC.
Cuenta local: configura SEED_EMAIL y SEED_PASSWORD en .env. No versionamos los valores locales.

## Ejecutar
1. Inicia PostgreSQL y el API desde Backend con npm run dev.
2. En esta carpeta ejecuta npm start para la vista web.
3. Para Android: npm run build, npx cap sync android, luego entra en android y ejecuta .\gradlew.bat assembleDebug.
4. APK: android\app\build\outputs\apk\debug\app-debug.apk.

El móvil y la PC deben compartir la misma red Wi-Fi. Para producción usa HTTPS y cambia src/environments/environment.prod.ts.

## Fotos
La app captura con @capacitor/camera, optimiza a calidad 72 y 1280px, y envía JPEG por multipart/form-data. Acepta 1–3 fotos y exige 2 para severidad crítica.
