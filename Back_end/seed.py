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

staff_email = "demo1@email.com"
staff_password = "123"
staff = User.query.filter_by(email=staff_email).first()
if staff:
    staff.password_hash = generate_password_hash(staff_password)
    staff.role = "dispatcher"
    staff.verification_status = "DEMO_APPROVED"
else:
    staff = User(
        full_name="Demo Dispatcher",
        email=staff_email,
        phone="9800000002",
        role="dispatcher",
        specialization="Emergency Dispatch",
        hospital_name=None,
        license_number=None,
        password_hash=generate_password_hash(staff_password),
        verification_status="DEMO_APPROVED",
    )
    db.session.add(staff)

db.session.commit()
print("Demo dispatcher account is ready!")
print("Email:", staff_email)

hospital_email = "hospital1@email.com"
hospital_password = "123"
hospital = User.query.filter_by(email=hospital_email).first()
if hospital:
    hospital.password_hash = generate_password_hash(hospital_password)
    hospital.role = "hospital_staff"
    hospital.full_name = "Demo Hospital Staff"
    hospital.hospital_name = "City General Hospital"
    hospital.verification_status = "DEMO_APPROVED"
else:
    hospital = User(
        full_name="Demo Hospital Staff",
        email=hospital_email,
        phone="9800000003",
        role="hospital_staff",
        hospital_name="City General Hospital",
        password_hash=generate_password_hash(hospital_password),
        verification_status="DEMO_APPROVED",
    )
    db.session.add(hospital)

db.session.commit()
print("Demo hospital account is ready!")
print("Email:", hospital_email)
