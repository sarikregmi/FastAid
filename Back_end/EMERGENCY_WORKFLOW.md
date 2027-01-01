# Emergency workflow API

All routes below require a JWT. A doctor or dispatcher creates and coordinates
an emergency; hospital staff can see alerts sent to their registered hospital.
The `critical` boolean must come from the triage/dispatcher decision. Location,
phone, and condition are saved when available.

The backend runs on port `5000`; the AI service remains on port `5001`.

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
