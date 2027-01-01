from datetime import datetime, timezone
from app import db


class Appointment(db.Model):
    __tablename__ = "appointments"

    id = db.Column(db.Integer, primary_key=True)

    doctor_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    patient_name = db.Column(db.String(120), nullable=False)
    patient_phone = db.Column(db.String(30), nullable=False)
    reason = db.Column(db.Text, nullable=False)

    appointment_time = db.Column(db.DateTime, nullable=False)

    status = db.Column(
        db.String(20),
        nullable=False,
        default="PENDING"
    )

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    doctor = db.relationship("User", backref="appointments")

    def to_dict(self):
        return {
            "id": self.id,
            "doctor_id": self.doctor_id,
            "patient_name": self.patient_name,
            "patient_phone": self.patient_phone,
            "reason": self.reason,
            "appointment_time": self.appointment_time.isoformat(),
            "status": self.status,
            "created_at": self.created_at.isoformat()
        }