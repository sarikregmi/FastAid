from datetime import datetime, timezone
from app import db

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(30), nullable=False)
    role = db.Column(db.String(30), nullable=False)
    specialization = db.Column(db.String(100))
    hospital_name = db.Column(db.String(150))
    license_number = db.Column(db.String(100), unique=True)
    password_hash = db.Column(db.String(255), nullable=False)

    verification_status = db.Column(
        db.String(30), nullable=False, default="PENDING"
    )

    created_at = db.Column(
        db.DateTime, default=lambda: datetime.now(timezone.utc)
    )

    def to_dict(self):
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "role": self.role,
            "specialization": self.specialization,
            "hospital_name": self.hospital_name,
            "verification_status": self.verification_status,
            "created_at": self.created_at.isoformat()
        }
