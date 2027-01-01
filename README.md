# FastAid

FastAid is a demonstration emergency-response and OPD application. It connects a
patient with a doctor, supports dispatcher and hospital workflows, and can
prepare call transcripts for a doctor to review. It is a software demo, not a
medical device: AI output is not a diagnosis or treatment advice, and a
qualified doctor must review reports.

## What is in the project

FastAid runs as three separate programs:

```text
Browser (React + TypeScript + Vite)
  ├── /api      -> Main Flask backend on port 5000 -> SQLAlchemy/database
  ├── /ai-api   -> AI Flask service on port 5001 -> Whisper / Ollama
  └── WebRTC    -> Direct browser audio/video; Flask exchanges call setup data
```

### Website

- **React** builds the screens and reusable components.
- **TypeScript** adds static types and is checked with `tsc`.
- **Vite** runs the frontend and builds its production assets. It also proxies
  `/api` to the main backend and `/ai-api` to the AI service.
- **Tailwind CSS** provides utility-based styling; **Lucide React** provides
  icons; **qrcode** creates scannable patient report passes.
- The browser's **WebRTC** APIs carry live audio/video. **STUN** helps browsers
  find a direct network path. The current implementation does not configure a
  TURN relay, so a call can fail on restrictive networks.
- The browser's **MediaRecorder** records patient and doctor audio separately
  after both participants consent.
- `localStorage` and `sessionStorage` hold some browser-side demo state. OPD
  bookings and ambulance requests currently use browser storage rather than
  being shared through the backend database.

### Main backend

- **Python and Flask** expose HTTP/JSON APIs for authentication, calls, waiting
  room, signaling, and emergency workflows.
- **Flask-SQLAlchemy / SQLAlchemy** map Python objects to database tables.
  **SQLite** is the default; `DATABASE_URL` can point to another
  SQLAlchemy-supported database.
- **Flask-JWT-Extended** issues and checks signed login tokens.
- **Werkzeug** hashes passwords; **email-validator** validates registration
  email addresses; **Flask-CORS** limits allowed browser origins.

### AI service

- The AI service is a separate **Flask** application.
- By default, **faster-whisper** runs the NepTrans v4 Whisper model locally.
  **CTranslate2** runs the model; **Hugging Face Hub** supplies the model
  weights; **FFmpeg** decodes audio; **NumPy** prepares audio samples.
- For open-ended triage classification, the service can use **Ollama** with the
  configured Gemma model. Ollama must be installed, running, and have the
  selected model available. It is separate from the FastAid app.
- If `GROQ_API_KEY` is configured, audio transcription uses Groq's hosted
  Whisper API instead of the local Whisper model. This sends audio to Groq.
- The AI service's available endpoints and detailed response shapes are
  documented in [ai-service/API.md](./ai-service/API.md).

The frontend package manifest also lists `@google/genai`, `@jitsi/react-sdk`,
Express, and JSZip, but the current application source does not import them.
They are not the active AI or video-call implementations.

## Run locally

### Requirements

- Node.js and npm
- Python 3 for the backend; **Python 3.14 or older** for the AI service
- FFmpeg for local audio decoding
- Internet access during the initial build to install packages and download the
  default local Whisper model
- Ollama and the configured Gemma model if you want LLM-backed triage

From the repository root:

```sh
./build.sh
./run.sh
```

The site is served at `http://localhost:3000`. The build script installs the
frontend, backend, and AI dependencies and runs the available test suites.
`run.sh` starts the frontend, backend, and AI service. It does not create demo
accounts automatically.

To create or reset the demo accounts, run the seed script from the backend
directory:

```sh
cd Back_end
.venv/bin/python seed.py
```

Demo logins:

| Role | Email | Password |
|---|---|---|
| Doctor | `demo@gmail.com` | `123` |
| Dispatcher | `demo1@email.com` | `123` |
| Hospital staff | `hospital1@email.com` | `123` |

These are development/demo credentials. Do not use them outside a trusted demo
environment. Running the seed script resets the demo accounts' passwords.

### Configuration

The backend reads `Back_end/.env`. Common settings are:

```dotenv
SECRET_KEY=replace-with-a-long-random-secret
JWT_SECRET_KEY=replace-with-a-different-long-random-secret
DATABASE_URL=sqlite:///fastaid.db
CORS_ALLOWED_ORIGINS=http://localhost:3000
```

`DATABASE_URL` and `CORS_ALLOWED_ORIGINS` are optional for a local run. If no
backend `.env` or secret environment variables are present, `run.sh` creates
temporary authentication secrets for that run; use stable secret values for
deployments.

AI-service settings are environment variables:

| Variable | Purpose |
|---|---|
| `OLLAMA_MODEL` | Ollama model for triage; defaults to `gemma4:e4b-it-qat`. |
| `OLLAMA_TAGS_URL` | Ollama model-list endpoint; defaults to localhost port 11434. |
| `OLLAMA_GENERATE_URL` | Ollama generation endpoint; derived from the tags URL by default. |
| `WHISPER_MODEL` | Local Whisper model; defaults to `DontHash/neptrans-v4-ct2`. |
| `WHISPER_MODEL_REVISION` | Model revision; defaults to `v4.0.0` for NepTrans v4. |
| `WHISPER_DEVICE` | Inference device; defaults to CUDA, with CPU/int8 fallback. |
| `GROQ_API_KEY` | Optional server-side key to use Groq instead of local Whisper. |

Keep API keys and secret values out of source control and browser code.

### Testing and checks

```sh
cd Back_end
.venv/bin/python -m unittest discover -v

cd ../Front_end
npm run lint
npm run build

cd ../ai-service
.venv/bin/python -m unittest discover -v
```

## Main workflows

1. **Login and roles:** users sign in with email/password. Doctor/nurse
   registrations require license information; demo users are created by the
   seed script.
2. **Patient/doctor call:** the patient enters the waiting room; a doctor
   claims the request. Browsers exchange WebRTC offer/answer signaling through
   the backend. The backend does not relay the video stream.
3. **Consent and report:** each participant gives recording consent separately.
   The doctor's browser records the two audio streams separately and uploads
   them to the AI service after the call. The doctor reviews and edits the
   transcripts/report, then explicitly saves or approves it.
4. **Patient QR:** after approval, the backend issues a high-entropy report
   pass token. The QR encodes a URL using that token; it is not the raw
   transcript. The pass endpoint returns a report only when the report is
   approved.
5. **Emergency coordination:** doctors and dispatchers can create/coordinate
   emergencies; hospital staff can respond to alerts and reserve a bed through
   the backend API. Hospital alerts are database-backed polling, not push
   notifications. The app does not directly dispatch an ambulance or maintain
   a live hospital bed inventory.
6. **OPD/ambulance demo views:** current booking/request records are stored in
   browser storage, so they are not durable, server-synchronized records.

## AI behavior and limits

### Transcription and doctor notes

- Audio is decoded to mono 16 kHz samples for local Whisper inference.
- The AI service returns detected language, source-language transcript,
  timestamped segments, and English text/translation when the original is
  non-English.
- Patient and doctor recordings remain distinct. Segment timestamps and each
  recording's start offset are used to build a time-ordered merged transcript.
- Full-text formatting only normalizes whitespace, capitalization, and final
  punctuation. It is not intended to rewrite the spoken content.
- The initial note is a transcript template. Medical report fields start as
  `Not confirmed`; AI does not fill them with guessed medical facts.
- The doctor must check the transcript and report. Transcription and
  translation can be wrong.

### Triage

The AI service has a `/api/triage` endpoint. It applies deterministic
English/Nepali phrase and red-flag checks first. If a category is not recognized
by those rules, it can ask Ollama/Gemma for a constrained JSON classification.
The output is validated against allowed categories; this is for intake/routing,
not diagnosis or treatment. The current frontend does not appear to call this
endpoint automatically.

### Privacy and persistence

- With default settings, Whisper inference runs locally. With `GROQ_API_KEY`,
  uploaded audio is sent to Groq for transcription/translation.
- Uploaded audio is temporary and is not stored as a durable backend audio
  record. Transcript and report text can be saved by the main backend after
  doctor review.
- AI note jobs are held in memory and disappear when the AI service restarts.
- WebRTC signaling state is also in memory and is intended for a single
  backend instance.
- Use HTTPS for camera/microphone access from a phone over a network. Browsers
  generally allow those permissions on `localhost`, but not on an ordinary
  insecure LAN HTTP address.

## Repository map

```text
Back_end/     Main Flask API, SQLAlchemy models, and backend tests
Front_end/    React + TypeScript website
ai-service/   Transcription and triage Flask service
Data/         Demo data and supporting project data
build.sh      Install dependencies and run build-time tests
run.sh        Start all three local services
```
