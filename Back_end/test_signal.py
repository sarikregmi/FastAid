import unittest
from uuid import uuid4

from app import create_app, db
from app.models.call import Call
from app.models.user import User
from app.routes.signal import clear_signal_room


class CallSignalingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
                "JWT_SECRET_KEY": "test-secret-for-signaling-32-bytes",
                "SECRET_KEY": "test-secret-for-signaling-32-bytes",
            }
        )

    def setUp(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.create_all()
            doctor = User(
                full_name="Dr Signal",
                email="doctor@example.test",
                phone="9800000001",
                role="doctor",
                password_hash="test",
            )
            db.session.add(doctor)
            db.session.flush()
            self.room_id = f"FastAid-{uuid4().hex}"
            self.call = Call(
                doctor_id=doctor.id,
                patient_name="Test Patient",
                room_id=self.room_id,
                call_type="video",
            )
            db.session.add(self.call)
            db.session.commit()
            self.call_id = self.call.id
            clear_signal_room(self.room_id)
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            clear_signal_room(self.room_id)
            db.session.remove()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            db.engine.dispose()

    def test_patient_offer_and_matching_doctor_answer_are_shared(self):
        initial = self.client.get(f"/api/signal/{self.room_id}")
        self.assertEqual(initial.status_code, 200)
        self.assertEqual(
            initial.get_json(),
            {
                "offer": None,
                "answer": None,
                "consent": {"patient": False, "doctor": False},
            },
        )

        offer = {"id": "offer-1", "sdp": "v=0\r\n"}
        response = self.client.put(
            f"/api/signal/{self.room_id}/offer",
            json=offer,
        )
        self.assertEqual(response.status_code, 200)

        stale_answer = self.client.put(
            f"/api/signal/{self.room_id}/answer",
            json={"id": "offer-2", "sdp": "v=0\r\n"},
        )
        self.assertEqual(stale_answer.status_code, 409)

        answer = self.client.put(
            f"/api/signal/{self.room_id}/answer",
            json={"id": "offer-1", "sdp": "v=0\r\n"},
        )
        self.assertEqual(answer.status_code, 200)
        state = self.client.get(f"/api/signal/{self.room_id}").get_json()
        self.assertEqual(state["offer"], offer)
        self.assertEqual(state["answer"]["id"], "offer-1")

    def test_invalid_signal_payload_is_rejected(self):
        response = self.client.put(
            f"/api/signal/{self.room_id}/offer",
            json={"id": "bad id", "sdp": "v=0\r\n"},
        )
        self.assertEqual(response.status_code, 400)

        oversized = self.client.put(
            f"/api/signal/{self.room_id}/offer",
            json={"id": "offer-1", "sdp": "x" * 100_001},
        )
        self.assertEqual(oversized.status_code, 400)

    def test_completed_call_no_longer_accepts_signaling(self):
        with self.app.app_context():
            call = db.session.get(Call, self.call_id)
            call.status = "COMPLETED"
            db.session.commit()

        response = self.client.get(f"/api/signal/{self.room_id}")
        self.assertEqual(response.status_code, 404)

        response = self.client.put(
            f"/api/signal/{self.room_id}/offer",
            json={"id": "offer-1", "sdp": "v=0\r\n"},
        )
        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()
