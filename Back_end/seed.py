import os
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash
from app import create_app, db
from app.models.user import User

load_dotenv()

email = os.getenv("DEMO_DOCTOR_EMAIL", "").strip().lower()
password = os.getenv("DEMO_DOCTOR_PASSWORD", "")
if not email or not password:
    raise SystemExit(
        "Set DEMO_DOCTOR_EMAIL and DEMO_DOCTOR_PASSWORD before seeding."
    )

app = create_app()

with app.app_context():
    user = User.query.filter_by(email=email).first()

    if user:
        user.password_hash = generate_password_hash(password)
        user.verification_status = "DEMO_APPROVED"
    else:
        user = User(
            full_name=os.getenv("DEMO_DOCTOR_NAME", "Demo Doctor"),
            email=email,
            phone="9800000000",
            role="doctor",
            specialization="General Medicine",
            hospital_name="FastAid Demo Clinic",
            license_number=None,
            password_hash=generate_password_hash(password),
            verification_status="DEMO_APPROVED"
        )
        db.session.add(user)

    db.session.commit()
    print("Demo doctor account is ready!")
    print("Email:", email)
