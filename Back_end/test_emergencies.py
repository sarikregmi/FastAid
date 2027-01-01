import unittest
from datetime import datetime, timedelta

from flask_jwt_extended import create_access_token

from app import create_app, db
from app.models.emergency import Emergency, utc_now
from app.models.user import User


class EmergencyWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
                "JWT_SECRET_KEY": "test-secret-for-emergency-workflow-32",
                "SECRET_KEY": "test-secret-for-emergency-workflow-32",
            }
        )

    def setUp(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.create_all()
            users = [
                User(
                    full_name="Dr One",
                    email="doctor@example.test",
                    phone="9800000001",
                    role="doctor",
                    password_hash="test",
                ),
                User(
                    full_name="Dispatcher One",
                    email="dispatcher@example.test",
                    phone="9800000002",
                    role="dispatcher",
                    password_hash="test",
                ),
                User(
                    full_name="Central Staff",
                    email="central@example.test",
                    phone="9800000003",
                    role="hospital_staff",
                    hospital_name="Central Hospital",
                    password_hash="test",
                ),
                User(
                    full_name="Other Staff",
                    email="other@example.test",
                    phone="9800000004",
                    role="hospital_staff",
                    hospital_name="Other Hospital",
                    password_hash="test",
                ),
            ]
            db.session.add_all(users)
            db.session.commit()
            self.doctor_id = users[0].id
            self.tokens = {
                user.role + (str(index) if user.role == "hospital_staff" else ""):
                create_access_token(identity=str(user.id))
                for index, user in enumerate(users)
            }
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            db.engine.dispose()

    def _headers(self, role):
        return {"Authorization": f"Bearer {self.tokens[role]}"}

    def _create_case(self, critical=True, headers=None, extra=None):
        payload = {
            "critical": critical,
            "condition": "chest pain and breathing difficulty",
            "location": "Biratnagar",
        }
        payload.update(extra or {})
        response = self.client.post(
            "/api/emergencies/",
            json=payload,
            headers=headers or self._headers("doctor"),
        )
        return response, response.get_json()["emergency"]["id"] if response.status_code == 201 else None

    def test_create_requires_critical_choice_and_sets_response_path(self):
        for origin in (
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://192.168.1.20:3000",
            "http://100.68.181.144:3000",
        ):
            with self.subTest(origin=origin):
                preflight = self.client.options(
                    "/api/emergencies/",
                    headers={
                        "Origin": origin,
                        "Access-Control-Request-Method": "POST",
                    },
                )
                self.assertEqual(
                    preflight.headers.get("Access-Control-Allow-Origin"),
                    origin,
                )

        missing = self.client.post(
            "/api/emergencies/",
            json={"condition": "Not confirmed"},
            headers=self._headers("doctor"),
        )
        self.assertEqual(missing.status_code, 400)

        standard, _ = self._create_case(critical=False)
        critical, _ = self._create_case(critical=True)
        self.assertEqual(standard.get_json()["emergency"]["status"], "DOCTOR_CALL")
        self.assertEqual(critical.get_json()["emergency"]["status"], "CRITICAL_RESPONSE")

    def test_hospital_alert_acceptance_reserves_bed_and_exposes_green_screen(self):
        _, case_id = self._create_case()
        alert = self.client.post(
            f"/api/emergencies/{case_id}/hospital-alert",
            json={"hospital_name": "Central Hospital"},
            headers=self._headers("doctor"),
        )
        self.assertEqual(alert.status_code, 202)
        emergency = alert.get_json()["emergency"]
        alerted_at = datetime.fromisoformat(emergency["hospital_alerted_at"])
        deadline = datetime.fromisoformat(
            emergency["hospital_response_deadline_at"]
        )
        self.assertEqual(deadline - alerted_at, timedelta(seconds=60))

        transport = self.client.patch(
            f"/api/emergencies/{case_id}/ambulance",
            json={"status": "CALLED"},
            headers=self._headers("doctor"),
        )
        self.assertEqual(
            transport.get_json()["emergency"]["ambulance_status"], "CALLED"
        )

        queue = self.client.get(
            "/api/emergencies/hospital-alerts",
            headers=self._headers("hospital_staff2"),
        )
        self.assertEqual(len(queue.get_json()["alerts"]), 1)

        accepted = self.client.post(
            f"/api/emergencies/{case_id}/hospital-response",
            json={"accepted": True, "room": "ER-2", "map_url": "https://maps.example.test/room"},
            headers=self._headers("hospital_staff2"),
        )
        case = accepted.get_json()["emergency"]
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(case["status"], "BED_RESERVED")
        self.assertTrue(case["bed_reserved"])
        self.assertEqual(case["hospital_room"], "ER-2")

    def test_hospital_timeout_allows_next_hospital(self):
        _, case_id = self._create_case()
        self.client.post(
            f"/api/emergencies/{case_id}/hospital-alert",
            json={"hospital_name": "Central Hospital"},
            headers=self._headers("doctor"),
        )
        with self.app.app_context():
            case = db.session.get(Emergency, case_id)
            case.hospital_response_deadline_at = utc_now() - timedelta(seconds=1)
            db.session.commit()

        expired = self.client.post(
            f"/api/emergencies/{case_id}/hospital-response",
            json={"accepted": True},
            headers=self._headers("hospital_staff2"),
        )
        self.assertEqual(expired.status_code, 409)

        next_alert = self.client.post(
            f"/api/emergencies/{case_id}/hospital-alert",
            json={"hospital_name": "Other Hospital"},
            headers=self._headers("doctor"),
        )
        case = next_alert.get_json()["emergency"]
        self.assertEqual(next_alert.status_code, 202)
        self.assertEqual(case["hospital_name"], "Other Hospital")
        self.assertEqual(case["hospital_attempts"][0]["status"], "TIMED_OUT")

    def test_only_approved_report_becomes_final(self):
        _, case_id = self._create_case()
        draft = {
            "condition": "Not confirmed",
            "urgency": "Not confirmed",
            "what_happened": "Patient report checked by doctor",
            "first_aid_given": "Not confirmed",
            "advice": "Not confirmed",
            "go_to_hospital": "Yes",
        }
        saved = self.client.post(
            f"/api/emergencies/{case_id}/report/draft",
            json={"report": draft, "draft_note": "AI transcript draft"},
            headers=self._headers("doctor"),
        )
        self.assertEqual(saved.status_code, 200)
        self.assertIsNone(saved.get_json()["emergency"]["final_report"])

        early = self.client.post(
            f"/api/emergencies/{case_id}/report/approve",
            json={"report": draft},
            headers=self._headers("doctor"),
        )
        self.assertEqual(early.status_code, 409)

        self.client.post(
            f"/api/emergencies/{case_id}/hospital-alert",
            json={"hospital_name": "Central Hospital"},
            headers=self._headers("doctor"),
        )
        self.client.post(
            f"/api/emergencies/{case_id}/hospital-response",
            json={"accepted": True, "room": "ER-2"},
            headers=self._headers("hospital_staff2"),
        )
        approval = self.client.post(
            f"/api/emergencies/{case_id}/report/approve",
            json={"report": draft},
            headers=self._headers("doctor"),
        )
        approved = approval.get_json()["emergency"]
        self.assertEqual(approval.status_code, 200)
        self.assertEqual(approved["final_report"], draft)
        self.assertEqual(approved["ai_draft"]["what_happened"], draft["what_happened"])
        self.assertEqual(approved["approved_by_name"], "Dr One")
        self.assertTrue(approved["approved_at"])

    def test_doctor_call_can_be_linked_to_dispatcher_created_emergency(self):
        created, case_id = self._create_case(
            headers=self._headers("dispatcher"),
            extra={"doctor_id": self.doctor_id},
        )
        self.assertEqual(created.status_code, 201)
        call = self.client.post(
            "/api/calls/create",
            json={"call_type": "audio", "emergency_id": case_id},
            headers=self._headers("doctor"),
        )
        self.assertEqual(call.status_code, 201)
        self.assertEqual(call.get_json()["emergency_id"], case_id)
        case = self.client.get(
            f"/api/emergencies/{case_id}",
            headers=self._headers("doctor"),
        ).get_json()["emergency"]
        self.assertEqual(case["call_id"], call.get_json()["call_id"])

    def test_other_hospital_cannot_read_or_accept_alert(self):
        _, case_id = self._create_case()
        self.client.post(
            f"/api/emergencies/{case_id}/hospital-alert",
            json={"hospital_name": "Central Hospital"},
            headers=self._headers("doctor"),
        )
        response = self.client.post(
            f"/api/emergencies/{case_id}/hospital-response",
            json={"accepted": True},
            headers=self._headers("hospital_staff3"),
        )
        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()
