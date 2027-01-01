# Emergency workflow API

Most routes below require a JWT. Patient waiting/status and call-signaling
routes use private ticket or room IDs instead. A doctor or dispatcher creates
and coordinates an emergency; hospital staff can see alerts sent to their
registered hospital. The `critical` boolean must come from the triage/dispatcher
decision. Location, phone, and condition are saved when available.

The backend runs on port `5000`; the AI service remains on port `5001`.
For LAN testing, run the backend with `HOST=0.0.0.0` and open the Vite frontend
using this machine's LAN address on port `3000`. Vite proxies `/api` to the
backend on port `5000`. Browser microphone and camera access requires HTTPS
outside localhost; configure a trusted HTTPS endpoint before testing from
another device. Debug mode is off unless `FLASK_DEBUG=1`. Do not use weak demo
credentials outside a trusted development network.

## Patient call waiting list

1. `POST /api/waiting-room/` accepts `patient_name`, `patient_phone`, and
   `call_type` (`audio` or `video`). It returns a private `ticket`; the patient
   polls `GET /api/waiting-room/status` with the `X-Waiting-Ticket` header.
2. An authenticated doctor polls `GET /api/waiting-room/`. The queue is oldest
   first and does not expose patient phone numbers.
3. `POST /api/waiting-room/<id>/volunteer` lets the doctor claim one request
   and creates its call room. Only one doctor can claim a request. The patient's
   status changes to `ACCEPTED` and returns the same room details.
4. The patient can cancel a waiting request with
   `POST /api/waiting-room/status/cancel` and the same ticket header.
5. After a doctor volunteers, the browser peers exchange WebRTC offers and
   answers through `GET /api/signal/<room_id>` and
   `PUT /api/signal/<room_id>/offer|answer`. The room ID grants access to this
   signaling data and must be kept private. Signaling state is held in one
   backend process; this implementation is for a single-instance demo and uses
   STUN only, so calls may fail on networks that require a TURN relay.
6. During the call, each participant must separately check consent. The
   doctor's browser records the remote patient audio and local doctor audio as
   separate files only while both consent flags are true. At call end, those
   temporary files are submitted to the AI note job; the doctor can replay
   each recording, correct transcripts and report fields, save a draft, and
   explicitly approve the final report. Original audio is not stored by the
   backend; doctor-approved report and transcript text are stored per call.
   The AI transcription service must be running on port `5001`; Vite proxies
   `/ai-api` to it during local development.

1. `POST /api/emergencies/` with `critical`, `condition`, and optional
   `patient_name`, `patient_phone`, `location`, and dispatcher `doctor_id`.
   Critical cases return `CRITICAL_RESPONSE`; other cases return `DOCTOR_CALL`.
2. Link the doctor call with `POST /api/calls/create` and `emergency_id`.
   Update transport using `PATCH /api/emergencies/<id>/ambulance` with
   `CALLED`, `OWN_VEHICLE`, `NOT_CALLED`, or `NOT_NEEDED`.
3. `POST /api/emergencies/<id>/hospital-alert` with `hospital_name` queues an
   alert for 60 seconds. Hospital staff poll `GET /api/emergencies/hospital-alerts`
   and answer using `POST /api/emergencies/<id>/hospital-response` with
   `accepted: true` or `false`. A declined or timed-out alert can be followed
   by an alert to the next hospital. Acceptance reserves the bed; optional
   `room` and HTTPS `map_url` are returned for the green-screen view.
4. The assigned doctor saves a draft at
   `POST /api/emergencies/<id>/report/draft` and approves it at
   `POST /api/emergencies/<id>/report/approve`. `final_report` is `null` until
   approval. The approved record stores the draft, doctor name, and time.

Hospital alert delivery is a database-backed polling queue, not a push
notification. This backend does not call an ambulance or provide a hospital
directory/bed inventory; the dispatcher and hospital staff integrations must
perform those actions and report their results through these routes.
