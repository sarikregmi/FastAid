from datetime import datetime, timezone
from app import db


class Call(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    doctor_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    patient_name = db.Column(db.String(120))
    patient_description = db.Column(db.Text, nullable=False, default="Not confirmed")
    room_id = db.Column(db.String(150), unique=True, nullable=False)
    call_type = db.Column(db.String(20), nullable=False)
    status = db.Column(db.String(20), default="ONGOING")
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    ended_at = db.Column(db.DateTime, nullable=True)