# SpeakFlow — Everyday English Fluency Coach

A mobile-first, **zero-billing** web app for practicing everyday spoken and written English using Google's Free Tier Gemini API (`gemini-helium`).

## Features
- **Voice + Text Together:** Tap once to speak (live waveform, timer, Cancel), tap again to send immediately—or type anytime. Audio is sent directly to Gemini for pronunciation, pacing, and phrasing feedback.
- **Chat & Voice-Orb Toggle:** Switch seamlessly between messaging view and a focused animated speaking orb.
- **Gentle Inline Coaching:** Expandable *"More natural way"* tips (`Original -> More natural`, explanation, pronunciation note, and 1-tap Save).
- **Session Scorecards & History:** Fluency and clarity ratings, strengths, pronunciation/tone feedback, grammar takeaway, and Top 3 phrase upgrades saved in History.
- **Saved Phrasebook & Speak-Aloud Flashcards:** Review saved expressions with TTS Listen and flashcard practice.
- **100% Zero-Billing & Private:** Your free Google AI Studio key, sessions, and phrasebook stay locally in your phone's browser (with JSON Export/Import backup).

## Quick Free HTTPS Hosting (Required for Phone Microphone)
Mobile browsers require HTTPS for microphone recording. You can host the built `dist/` folder for **\$0 with no credit card**:

1. **Netlify Drop (30 seconds):** Drag and drop the `dist/` folder onto https://app.netlify.com/drop to get an instant HTTPS URL for your phone.
2. **GitHub Pages (permanent free URL):** Push this folder to a GitHub repo and enable **Settings → Pages → Source: GitHub Actions** (the included `.github/workflows/deploy.yml` deploys automatically).
3. **Cloudflare Pages / Vercel Hobby:** Connect the repo with build command `npm run build` and output directory `dist`.

## Local Development
```bash
npm install
npm run dev
```
