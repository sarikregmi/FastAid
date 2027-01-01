import os
import uuid
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from email_validator import validate_email, EmailNotValidError
from app import db
from app.models.user import User

auth_bp = Blueprint("auth", __name__)

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "pdf"}

def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )

@auth_bp.post("/register")
def register():
    data = request.form

    required = [
        "full_name", "email", "phone", "role",
        "password", "confirm_password"
    ]

    missing = [field for field in required if not data.get(field, "").strip()]

    if missing:
        return jsonify({"error": "Missing fields", "fields": missing}), 400

    if data["password"] != data["confirm_password"]:
        return jsonify({"error": "Passwords do not match"}), 400

    if len(data["password"]) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

    try:
        email = validate_email(data["email"].strip()).normalized.lower()
    except EmailNotValidError:
        return jsonify({"error": "Invalid email address"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 409

    role = data["role"].strip().lower()
    if role not in {"doctor", "nurse", "hospital_staff", "dispatcher"}:
        return jsonify({"error": "Invalid role"}), 400

    license_number = data.get("license_number", "").strip() or None

    if role in {"doctor", "nurse"} and not license_number:
        return jsonify({"error": "Professional license number is required"}), 400

    if license_number and User.query.filter_by(license_number=license_number).first():
        return jsonify({"error": "License number already registered"}), 409

    document = request.files.get("license_document")

    if role in {"doctor", "nurse"}:
        if not document or not document.filename:
            return jsonify({"error": "License document is required"}), 400

        if not allowed_file(document.filename):
            return jsonify({"error": "Only JPG, JPEG, PNG and PDF are allowed"}), 400

    user = User(
        full_name=data["full_name"].strip(),
        email=email,
        phone=data["phone"].strip(),
        role=role,
        specialization=data.get("specialization", "").strip() or None,
        hospital_name=data.get("hospital_name", "").strip() or None,
        license_number=license_number,
        password_hash=generate_password_hash(data["password"]),
        verification_status="PENDING"
    )

    try:
        db.session.add(user)
        db.session.flush()

        if document and document.filename:
            upload_dir = os.path.join(current_app.root_path, "..", "uploads")
            os.makedirs(upload_dir, exist_ok=True)

            extension = document.filename.rsplit(".", 1)[1].lower()
            filename = f"{uuid.uuid4().hex}.{extension}"
            document.save(os.path.join(upload_dir, filename))

        db.session.commit()

        return jsonify({
            "message": "Registration successful. Awaiting verification.",
            "user": user.to_dict()
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Registration failed. Please try again."}), 500


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password"}), 401

    if user.verification_status not in {"APPROVED", "DEMO_APPROVED"}:
        return jsonify({
            "error": "Your account is not approved yet.",
            "verification_status": user.verification_status
        }), 403

    token = create_access_token(identity=str(user.id))

    return jsonify({
        "message": "Login successful",
        "access_token": token,
        "user": user.to_dict()
    }), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify({"user": user.to_dict()}), 200
