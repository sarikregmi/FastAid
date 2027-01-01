import hashlib
import unittest
from uuid import uuid4

from flask_jwt_extended import create_access_token

from app import create_app, db
from app.models.call import Call
from app.models.call_report import CallReport
from app.models.user import User
from app.models.waiting_call import WaitingCall
from app.routes.signal import clear_signal_room


class CallReportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
                "JWT_SECRET_KEY": "test-secret-for-call-reports-32-bytes",
                "SECRET_KEY": "test-secret-for-call-reports-32-bytes",
            }
        )

    def setUp(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.create_all()
            self.doctor = User(
                full_name="Dr Review",
                email="doctor@example.test",
                phone="9800000001",
                role="doctor",
                password_hash="test",
            )
            self.other_doctor = User(
                full_name="Dr Other",
                email="other@example.test",
                phone="9800000002",
                role="doctor",
                password_hash="test",
            )
            db.session.add_all([self.doctor, self.other_doctor])
            db.session.flush()
            self.room_id = f"FastAid-{uuid4().hex}"
            self.call = Call(
                doctor_id=self.doctor.id,
                patient_name="Test Patient",
                room_id=self.room_id,
                call_type="audio",
            )
            db.session.add(self.call)
            db.session.flush()
            self.ticket = "private-patient-ticket"
            db.session.add(
                WaitingCall(
                    ticket_hash=hashlib.sha256(self.ticket.encode()).hexdigest(),
                    patient_name="Test Patient",
                    patient_phone="9800000000",
                    call_type="audio",
                    status="ACCEPTED",
                    doctor_id=self.doctor.id,
                    call_id=self.call.id,
                )
            )
            db.session.commit()
            self.call_id = self.call.id
            clear_signal_room(self.room_id)
            self.doctor_token = create_access_token(identity=str(self.doctor.id))
            self.other_token = create_access_token(identity=str(self.other_doctor.id))
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            clear_signal_room(self.room_id)
            db.session.remove()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            db.engine.dispose()

    def _doctor_headers(self, token=None):
        return {"Authorization": f"Bearer {token or self.doctor_token}"}

    def test_each_call_side_must_consent_as_its_own_participant(self):
        doctor_consent = self.client.put(
            f"/api/signal/{self.room_id}/consent",
            headers=self._doctor_headers(),
            json={"role": "doctor", "consent": True},
        )
        self.assertEqual(doctor_consent.status_code, 200)
        self.assertEqual(
            doctor_consent.get_json()["consent"],
            {"patient": False, "doctor": True},
        )

        patient_without_ticket = self.client.put(
            f"/api/signal/{self.room_id}/consent",
            json={"role": "patient", "consent": True},
        )
        self.assertEqual(patient_without_ticket.status_code, 403)

        patient_consent = self.client.put(
            f"/api/signal/{self.room_id}/consent",
            headers={"X-Waiting-Ticket": self.ticket},
            json={"role": "patient", "consent": True},
        )
        self.assertEqual(patient_consent.status_code, 200)
        state = self.client.get(f"/api/signal/{self.room_id}").get_json()
        self.assertEqual(state["consent"], {"patient": True, "doctor": True})

        unauthorized_doctor = self.client.put(
            f"/api/signal/{self.room_id}/consent",
            headers=self._doctor_headers(self.other_token),
            json={"role": "doctor", "consent": True},
        )
        self.assertEqual(unauthorized_doctor.status_code, 403)

    def test_doctor_saves_ai_draft_and_approval_without_changing_original_draft(self):
        with self.app.app_context():
            call = db.session.get(Call, self.call_id)
            call.status = "COMPLETED"
            db.session.commit()
        report_fields = {
            "condition": "Not confirmed",
            "urgency": "Not confirmed",
            "what_happened": "Not confirmed",
            "first_aid_given": "Not confirmed",
            "advice": "Not confirmed",
            "go_to_hospital": "Not confirmed",
        }
        save = self.client.post(
            f"/api/calls/{self.call_id}/report/draft",
            headers=self._doctor_headers(),
            json={
                "patient_transcript": "patient words",
                "doctor_transcript": "doctor words",
                "merged_transcript": "00:00 Patient: patient words",
                "draft_note": "AI transcript template",
                "ai_draft_note": "Original AI draft",
                "ai_draft_report": report_fields,
                "draft_report": {**report_fields, "what_happened": "Reviewed event"},
            },
        )
        self.assertEqual(save.status_code, 200)
        self.assertEqual(save.get_json()["report"]["report_status"], "draft")
        with self.app.app_context():
            waiting_call = WaitingCall.query.filter_by(call_id=self.call_id).one()
            waiting_call.report_pass_token = "test-report-pass"
            db.session.commit()
        unapproved_pass = self.client.get(
            "/api/waiting-room/report/test-report-pass"
        )
        self.assertEqual(unapproved_pass.status_code, 404)

        approve = self.client.post(
            f"/api/calls/{self.call_id}/report/approve",
            headers=self._doctor_headers(),
            json={"report": {**report_fields, "what_happened": "Doctor verified event"}},
        )
        self.assertEqual(approve.status_code, 200)
        result = approve.get_json()["report"]
        self.assertEqual(result["report_status"], "approved")
        self.assertEqual(result["approved_by_name"], "Dr Review")
        self.assertTrue(result["approved_at"])
        self.assertEqual(result["ai_draft_report"], report_fields)
        self.assertEqual(result["ai_draft_note"], "Original AI draft")
        self.assertEqual(result["final_report"]["what_happened"], "Doctor verified event")
        report_pass_token = approve.get_json()["patient_report_token"]
        self.assertTrue(report_pass_token)
        patient_pass = self.client.get(
            f"/api/waiting-room/report/{report_pass_token}"
        )
        self.assertEqual(patient_pass.status_code, 200)
        self.assertEqual(
            patient_pass.get_json()["approved_report"]["what_happened"],
            "Doctor verified event",
        )
        self.assertEqual(
            result["draft_report"]["what_happened"],
            "Reviewed event",
        )
        history = self.client.get(
            "/api/calls/history",
            headers=self._doctor_headers(),
        )
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.get_json()[0]["report_status"], "APPROVED")

        duplicate = self.client.post(
            f"/api/calls/{self.call_id}/report/approve",
            headers=self._doctor_headers(),
            json={"report": report_fields},
        )
        self.assertEqual(duplicate.status_code, 409)

    def test_report_is_private_to_assigned_doctor_and_call_must_end(self):
        denied = self.client.get(
            f"/api/calls/{self.call_id}/report",
            headers=self._doctor_headers(self.other_token),
        )
        self.assertEqual(denied.status_code, 404)

        fields = {
            "condition": "Not confirmed",
            "urgency": "Not confirmed",
            "what_happened": "Not confirmed",
            "first_aid_given": "Not confirmed",
            "advice": "Not confirmed",
            "go_to_hospital": "Not confirmed",
        }
        response = self.client.post(
            f"/api/calls/{self.call_id}/report/draft",
            headers=self._doctor_headers(),
            json={"draft_report": fields},
        )
        self.assertEqual(response.status_code, 409)

        with self.app.app_context():
            report = db.session.get(CallReport, 1)
            self.assertIsNone(report)

    def test_empty_report_cannot_be_approved(self):
        with self.app.app_context():
            call = db.session.get(Call, self.call_id)
            call.status = "COMPLETED"
            db.session.commit()
        fields = {
            "condition": "Not confirmed",
            "urgency": "Not confirmed",
            "what_happened": "Not confirmed",
            "first_aid_given": "Not confirmed",
            "advice": "Not confirmed",
            "go_to_hospital": "Not confirmed",
        }
        save = self.client.post(
            f"/api/calls/{self.call_id}/report/draft",
            headers=self._doctor_headers(),
            json={"draft_report": fields},
        )
        self.assertEqual(save.status_code, 200)

        approval = self.client.post(
            f"/api/calls/{self.call_id}/report/approve",
            headers=self._doctor_headers(),
            json={"report": fields},
        )
        self.assertEqual(approval.status_code, 400)
        self.assertIn("Cannot approve an empty report", approval.get_json()["error"])
        self.assertIsNone(approval.get_json().get("report"))
        with self.app.app_context():
            report = CallReport.query.filter_by(call_id=self.call_id).one()
            self.assertIsNone(report.approved_at)


if __name__ == "__main__":
    unittest.main()
