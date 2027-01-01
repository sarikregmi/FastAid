from datetime import datetime, timezone

from app import db


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Emergency(db.Model):
    __tablename__ = "emergencies"

    id = db.Column(db.Integer, primary_key=True)
    created_by_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), nullable=False
    )
    assigned_doctor_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    call_id = db.Column(db.Integer, db.ForeignKey("call.id"), unique=True)
    patient_name = db.Column(db.String(120))
    patient_phone = db.Column(db.String(30))
    location = db.Column(db.String(500))
    condition = db.Column(db.Text, nullable=False, default="Not confirmed")
    critical = db.Column(db.Boolean, nullable=False)
    status = db.Column(db.String(40), nullable=False)
    ambulance_status = db.Column(
        db.String(20), nullable=False, default="NOT_CALLED"
    )
    hospital_name = db.Column(db.String(150))
    hospital_status = db.Column(
        db.String(20), nullable=False, default="NOT_ALERTED"
    )
    hospital_alerted_at = db.Column(db.DateTime)
    hospital_response_deadline_at = db.Column(db.DateTime)
    hospital_attempts = db.Column(db.JSON, nullable=False, default=list)
    bed_reserved = db.Column(db.Boolean, nullable=False, default=False)
    hospital_room = db.Column(db.String(120))
    hospital_map_url = db.Column(db.String(1000))
    draft_report = db.Column(db.JSON, nullable=False, default=dict)
    draft_note = db.Column(db.Text)
    ai_draft = db.Column(db.JSON)
    approved_report = db.Column(db.JSON)
    approved_by_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    approved_by_name = db.Column(db.String(120))
    approved_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    def to_dict(self):
        return {
            "id": self.id,
            "created_by_id": self.created_by_id,
            "assigned_doctor_id": self.assigned_doctor_id,
            "call_id": self.call_id,
            "patient_name": self.patient_name,
            "patient_phone": self.patient_phone,
            "location": self.location,
            "condition": self.condition,
            "critical": self.critical,
            "status": self.status,
            "next_action": (
                "Immediate first aid and ambulance; alert a suitable hospital. "
                "Doctor joins in parallel."
                if self.critical
                else "First aid and doctor call; prepare a fast report."
            ),
            "ambulance_status": self.ambulance_status,
            "hospital_name": self.hospital_name,
            "hospital_status": self.hospital_status,
            "hospital_alerted_at": self._iso(self.hospital_alerted_at),
            "hospital_response_deadline_at": self._iso(
                self.hospital_response_deadline_at
            ),
            "hospital_attempts": self.hospital_attempts or [],
            "bed_reserved": self.bed_reserved,
            "hospital_room": self.hospital_room,
            "hospital_map_url": self.hospital_map_url,
            "draft_report": self.draft_report or {},
            "draft_note": self.draft_note,
            "ai_draft": self.ai_draft,
            "approved_report": self.approved_report,
            "final_report": self.approved_report if self.approved_at else None,
            "approved_by_id": self.approved_by_id,
            "approved_by_name": self.approved_by_name,
            "approved_at": self._iso(self.approved_at),
            "created_at": self._iso(self.created_at),
        }

    @staticmethod
    def _iso(value):
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
