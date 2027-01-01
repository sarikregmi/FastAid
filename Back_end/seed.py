import os
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash
from app import create_app, db
from app.models.user import User

load_dotenv()
app = create_app()

with app.app_context():
    email = os.getenv("DEMO_DOCTOR_EMAIL")
    password = os.getenv("DEMO_DOCTOR_PASSWORD")

    user = User.query.filter_by(email=email).first()

    if user:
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
