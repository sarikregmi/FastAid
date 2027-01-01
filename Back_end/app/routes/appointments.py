from datetime import datetime, timezone

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from app import db
from app.models.user import User
from app.models.appointment import Appointment

appointments_bp = Blueprint("appointments", __name__)

VALID_STATUSES = {"CONFIRMED", "COMPLETED", "CANCELLED"}


@appointments_bp.post("/")
def create_appointment():
    data = request.get_json(silent=True) or {}

    required = [
        "doctor_id",
        "patient_name",
        "patient_phone",
        "reason",
        "appointment_time"
    ]

    missing = [field for field in required if not data.get(field)]

    if missing:
        return jsonify({"error": "Missing fields", "fields": missing}), 400

    try:
        doctor_id = int(data["doctor_id"])
        appointment_time = datetime.fromisoformat(
            data["appointment_time"].replace("Z", "+00:00")
        )

        if appointment_time.tzinfo:
            appointment_time = appointment_time.astimezone(
                timezone.utc
            ).replace(tzinfo=None)

    except (ValueError, TypeError):
        return jsonify({"error": "Invalid doctor ID or appointment time"}), 400

    if appointment_time <= datetime.now():
        return jsonify({"error": "Appointment must be in the future"}), 400

    doctor = db.session.get(User, doctor_id)

    if not doctor or doctor.role != "doctor":
        return jsonify({"error": "Doctor not found"}), 404

    if doctor.verification_status not in {"APPROVED", "DEMO_APPROVED"}:
        return jsonify({"error": "Doctor is not approved"}), 403

    appointment = Appointment(
        doctor_id=doctor_id,
        patient_name=data["patient_name"].strip(),
        patient_phone=data["patient_phone"].strip(),
        reason=data["reason"].strip(),
        appointment_time=appointment_time
    )

    db.session.add(appointment)
    db.session.commit()

    return jsonify({
        "message": "Appointment booked successfully",
        "appointment": appointment.to_dict()
    }), 201


@appointments_bp.get("/")
@jwt_required()
def get_appointments():
    doctor_id = int(get_jwt_identity())

    doctor = db.session.get(User, doctor_id)

    if not doctor or doctor.role != "doctor":
        return jsonify({"error": "Doctor access required"}), 403

    appointments = Appointment.query.filter_by(
        doctor_id=doctor_id
    ).order_by(Appointment.appointment_time.asc()).all()

    return jsonify({
        "appointments": [a.to_dict() for a in appointments]
    }), 200


@appointments_bp.patch("/<int:appointment_id>/status")
@jwt_required()
def update_appointment_status(appointment_id):
    doctor_id = int(get_jwt_identity())

    doctor = db.session.get(User, doctor_id)

    if not doctor or doctor.role != "doctor":
        return jsonify({"error": "Doctor access required"}), 403

    appointment = db.session.get(Appointment, appointment_id)

    if not appointment or appointment.doctor_id != doctor_id:
        return jsonify({"error": "Appointment not found"}), 404

    data = request.get_json(silent=True) or {}
    status = data.get("status", "").upper()

    if status not in VALID_STATUSES:
        return jsonify({
            "error": "Invalid status",
            "allowed_statuses": sorted(VALID_STATUSES)
        }), 400

    appointment.status = status
    db.session.commit()

    return jsonify({
        "message": "Appointment status updated",
        "appointment": appointment.to_dict()
    }), 200