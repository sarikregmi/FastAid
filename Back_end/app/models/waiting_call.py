from datetime import datetime, timezone

from app import db


class WaitingCall(db.Model):
    __tablename__ = "waiting_calls"

    id = db.Column(db.Integer, primary_key=True)
    ticket_hash = db.Column(db.String(64), unique=True, nullable=False, index=True)
    report_pass_token = db.Column(db.String(64), unique=True, index=True)
    patient_name = db.Column(db.String(120), nullable=False)
    patient_phone = db.Column(db.String(30), nullable=False)
    description = db.Column(db.Text, nullable=False, default="Not confirmed")
    call_type = db.Column(db.String(20), nullable=False)
    status = db.Column(db.String(20), nullable=False, default="WAITING", index=True)
    doctor_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    call_id = db.Column(db.Integer, db.ForeignKey("call.id"), unique=True)
    created_at = db.Column(
        db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    accepted_at = db.Column(db.DateTime)
