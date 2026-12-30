# Orbit Health Tracker

A space-themed app that tracks food, activity, sleep, weight and lab results. Your data stays on your phone. The only thing sent out is a meal photo, and only when you choose to use Google Gemini to read it.

## Files

Keep every file at the top level of the repository, not inside a folder.

| File | Purpose |
|---|---|
| `index.html` | The app |
| `health-rules.js` | Calorie burn formula and lab result rules |
| `lab-reader.js` | Reads lab reports on the phone |
| `meal-photo.js` | Sends a cropped meal photo to Google Gemini and reads the answer |
| `sw.js` | Offline support. Raise the version number on every change |
| `manifest.json`, `icon-192.png`, `icon-512.png` | Install details |
| `pdf.min.mjs`, `pdf.worker.min.mjs` | PDF reading (pdf.js, Apache 2.0) |
| `tesseract.min.js`, `ocr-worker.min.js`, `tesseract-core-*.wasm.js`, `eng.traineddata.gz` | Photo reading (Tesseract.js, Apache 2.0) |

## Notes

- Never put your Gemini key in this repository. Enter it in the app, under Settings.
- The lab result rules have not been reviewed by a clinician. Get them reviewed before anyone else uses the app.
- Use Settings, Export backup now and then. Backups include lab results, so store them safely.
- Orbit supports healthy habits. It does not diagnose or replace your doctor.
