import json
import unittest

from flask_jwt_extended import create_access_token

from app import create_app, db
from app.models.user import User


class WaitingRoomTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
                "JWT_SECRET_KEY": "test-secret-for-waiting-room-32-bytes",
                "SECRET_KEY": "test-secret-for-waiting-room-32-bytes",
            }
        )

    def setUp(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.create_all()
            doctor = User(
                full_name="Dr Volunteer",
                email="doctor@example.test",
                phone="9800000001",
                role="doctor",
                password_hash="test",
            )
            staff = User(
                full_name="Hospital Staff",
                email="staff@example.test",
                phone="9800000002",
                role="hospital_staff",
                password_hash="test",
            )
            db.session.add_all([doctor, staff])
            db.session.commit()
            self.doctor_token = create_access_token(identity=str(doctor.id))
            self.staff_token = create_access_token(identity=str(staff.id))
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            db.engine.dispose()

    def _headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    def _create_waiting_call(self):
        response = self.client.post(
            "/api/waiting-room/",
            json={
                "patient_name": "Test Patient",
                "patient_phone": "+977 9800000000",
                "call_type": "video",
            },
        )
        self.assertEqual(response.status_code, 201)
        return response.get_json()["ticket"]

    def test_patient_waits_until_doctor_volunteers_and_gets_same_room(self):
        ticket = self._create_waiting_call()

        patient_status = self.client.get(
            "/api/waiting-room/status",
            headers={"X-Waiting-Ticket": ticket},
        )
        self.assertEqual(patient_status.get_json()["status"], "WAITING")

        queue = self.client.get(
            "/api/waiting-room/",
            headers=self._headers(self.doctor_token),
        )
        self.assertEqual(queue.status_code, 200)
        waiting = queue.get_json()["waiting"]
        self.assertEqual(len(waiting), 1)
        self.assertEqual(waiting[0]["patient_name"], "Test Patient")
        self.assertNotIn("9800000000", json.dumps(waiting))

        volunteer = self.client.post(
            f"/api/waiting-room/{waiting[0]['id']}/volunteer",
            headers=self._headers(self.doctor_token),
        )
        self.assertEqual(volunteer.status_code, 200)
        call = volunteer.get_json()["call"]

        patient_status = self.client.get(
            "/api/waiting-room/status",
            headers={"X-Waiting-Ticket": ticket},
        )
        self.assertEqual(patient_status.get_json()["status"], "ACCEPTED")
        self.assertEqual(
            patient_status.get_json()["call"]["room_id"],
            call["room_id"],
        )

        duplicate = self.client.post(
            f"/api/waiting-room/{waiting[0]['id']}/volunteer",
            headers=self._headers(self.doctor_token),
        )
        self.assertEqual(duplicate.status_code, 409)

    def test_only_doctors_can_view_or_claim_waiting_calls(self):
        self._create_waiting_call()

        unauthenticated = self.client.get("/api/waiting-room/")
        self.assertEqual(unauthenticated.status_code, 401)

        staff_response = self.client.get(
            "/api/waiting-room/",
            headers=self._headers(self.staff_token),
        )
        self.assertEqual(staff_response.status_code, 403)

    def test_ticket_is_required_and_patient_can_cancel_request(self):
        ticket = self._create_waiting_call()

        invalid_ticket = self.client.get(
            "/api/waiting-room/status",
            headers={"X-Waiting-Ticket": "not-the-ticket"},
        )
        self.assertEqual(invalid_ticket.status_code, 404)

        cancelled = self.client.post(
            "/api/waiting-room/status/cancel",
            headers={"X-Waiting-Ticket": ticket},
        )
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.get_json()["status"], "CANCELLED")

        queue = self.client.get(
            "/api/waiting-room/",
            headers=self._headers(self.doctor_token),
        )
        self.assertEqual(queue.get_json()["waiting"], [])
