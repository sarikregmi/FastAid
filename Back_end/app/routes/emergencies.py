from datetime import timedelta
from urllib.parse import urlsplit

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import func

from app import db
from app.models.emergency import Emergency, utc_now
from app.models.user import User

emergencies_bp = Blueprint("emergencies", __name__)
REPORT_FIELDS = (
    "condition",
    "urgency",
    "what_happened",
    "first_aid_given",
    "advice",
    "go_to_hospital",
)


def _current_user():
    try:
        user_id = int(get_jwt_identity())
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


def _json_object():
    payload = request.get_json(silent=True)
    return payload if isinstance(payload, dict) else None


def _case_for_user(case_id, user):
    case = db.session.get(Emergency, case_id)
    if case is None:
        return None
    if user.role == "dispatcher":
        return case
    if user.role == "doctor" and user.id in {
        case.created_by_id,
        case.assigned_doctor_id,
    }:
        return case
    if (
        user.role == "hospital_staff"
        and user.hospital_name
        and case.hospital_name
        and user.hospital_name.casefold() == case.hospital_name.casefold()
    ):
        return case
    return None


def _report_values(value):
    if not isinstance(value, dict):
        return None, "report must be an object."
    report = {}
    for field in REPORT_FIELDS:
        item = value.get(field, "")
        if not isinstance(item, str) or len(item) > 5000:
            return None, (
                f"report.{field} must be a string of at most 5000 characters."
            )
        report[field] = item.strip() or "Not confirmed"
    return report, None


def _expire_hospital_alert(case, now):
    if (
        case.hospital_status == "WAITING"
        and case.hospital_response_deadline_at
        and case.hospital_response_deadline_at <= now
    ):
        case.hospital_status = "TIMED_OUT"
        case.status = "NEEDS_NEXT_HOSPITAL"
        return True
    return False


@emergencies_bp.post("/")
@jwt_required()
def create_emergency():
    user = _current_user()
    if not user or user.role not in {"doctor", "dispatcher"}:
        return jsonify({"error": "Doctor or dispatcher access required."}), 403

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object."}), 400
    critical = data.get("critical")
    if not isinstance(critical, bool):
        return jsonify({"error": "critical must be true or false."}), 400

    fields = {
        "patient_name": 120,
        "patient_phone": 30,
        "location": 500,
    }
    clean = {}
    for field, max_length in fields.items():
        value = data.get(field)
        if value is not None and (
            not isinstance(value, str) or len(value.strip()) > max_length
        ):
            return jsonify(
                {"error": f"{field} must be a string of at most {max_length} characters."}
            ), 400
        clean[field] = value.strip() if isinstance(value, str) else None

    condition = data.get("condition", "Not confirmed")
    if not isinstance(condition, str) or len(condition) > 5000:
        return jsonify(
            {"error": "condition must be a string of at most 5000 characters."}
        ), 400

    assigned_doctor = user if user.role == "doctor" else None
    requested_doctor_id = data.get("doctor_id")
    if requested_doctor_id is not None:
        if user.role != "dispatcher":
            return jsonify({"error": "Only dispatchers can choose another doctor."}), 403
        try:
            requested_doctor_id = int(requested_doctor_id)
        except (TypeError, ValueError):
            return jsonify({"error": "doctor_id must be an integer."}), 400
        assigned_doctor = db.session.get(User, requested_doctor_id)
        if not assigned_doctor or assigned_doctor.role != "doctor":
            return jsonify({"error": "Doctor not found."}), 404

    emergency = Emergency(
        created_by_id=user.id,
        assigned_doctor_id=assigned_doctor.id if assigned_doctor else None,
        patient_name=clean["patient_name"],
        patient_phone=clean["patient_phone"],
        location=clean["location"],
        condition=condition.strip() or "Not confirmed",
        critical=critical,
        status="CRITICAL_RESPONSE" if critical else "DOCTOR_CALL",
        draft_report={field: "Not confirmed" for field in REPORT_FIELDS},
    )
    db.session.add(emergency)
    db.session.commit()
    return jsonify({"emergency": emergency.to_dict()}), 201


@emergencies_bp.get("/")
@jwt_required()
def list_emergencies():
    user = _current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404
    if user.role == "dispatcher":
        cases = Emergency.query.order_by(Emergency.created_at.desc()).all()
    elif user.role == "doctor":
        cases = Emergency.query.filter(
            (Emergency.created_by_id == user.id)
            | (Emergency.assigned_doctor_id == user.id)
        ).order_by(Emergency.created_at.desc()).all()
    else:
        return jsonify({"error": "Dispatcher or doctor access required."}), 403
    return jsonify({"emergencies": [case.to_dict() for case in cases]}), 200


@emergencies_bp.get("/hospital-alerts")
@jwt_required()
def hospital_alerts():
    user = _current_user()
    if not user or user.role != "hospital_staff" or not user.hospital_name:
        return jsonify({"error": "Hospital staff access required."}), 403

    now = utc_now()
    alerts = Emergency.query.filter_by(
        hospital_status="WAITING",
    ).filter(
        func.lower(Emergency.hospital_name) == user.hospital_name.casefold()
    ).all()
    changed = False
    for case in alerts:
        changed = _expire_hospital_alert(case, now) or changed
    if changed:
        db.session.commit()
    return jsonify(
        {
            "alerts": [
                case.to_dict()
                for case in alerts
                if case.hospital_status == "WAITING"
            ]
        }
    ), 200


@emergencies_bp.get("/<int:case_id>")
@jwt_required()
def get_emergency(case_id):
    user = _current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404
    case = _case_for_user(case_id, user)
    if not case:
        return jsonify({"error": "Emergency not found."}), 404
    if case.approved_at:
        return jsonify({"error": "Approved emergency cannot be reassigned."}), 409
    if _expire_hospital_alert(case, utc_now()):
        db.session.commit()
    return jsonify({"emergency": case.to_dict()}), 200


@emergencies_bp.patch("/<int:case_id>/doctor")
@jwt_required()
def assign_doctor(case_id):
    user = _current_user()
    if not user or user.role != "dispatcher":
        return jsonify({"error": "Dispatcher access required."}), 403
    case = db.session.get(Emergency, case_id)
    if not case:
        return jsonify({"error": "Emergency not found."}), 404
    data = _json_object()
    if data is None:
        return jsonify({"error": "Send a JSON object."}), 400
    try:
        doctor_id = int(data.get("doctor_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "doctor_id must be an integer."}), 400
    doctor = db.session.get(User, doctor_id)
    if not doctor or doctor.role != "doctor":
        return jsonify({"error": "Doctor not found."}), 404
    case.assigned_doctor_id = doctor.id
    db.session.commit()
    return jsonify({"emergency": case.to_dict()}), 200


@emergencies_bp.patch("/<int:case_id>/ambulance")
@jwt_required()
def update_ambulance(case_id):
    user = _current_user()
    if not user or user.role not in {"doctor", "dispatcher"}:
        return jsonify({"error": "Doctor or dispatcher access required."}), 403
    case = _case_for_user(case_id, user)
    if not case:
        return jsonify({"error": "Emergency not found."}), 404
    data = _json_object()
    if data is None:
        return jsonify({"error": "Send a JSON object."}), 400
    status = data.get("status")
    allowed = {"NOT_CALLED", "CALLED", "OWN_VEHICLE", "NOT_NEEDED"}
    if status not in allowed:
        return jsonify(
            {"error": "Invalid ambulance status.", "allowed": sorted(allowed)}
        ), 400
    case.ambulance_status = status
    db.session.commit()
    return jsonify({"emergency": case.to_dict()}), 200


@emergencies_bp.post("/<int:case_id>/hospital-alert")
@jwt_required()
def alert_hospital(case_id):
    user = _current_user()
    if not user or user.role not in {"doctor", "dispatcher"}:
        return jsonify({"error": "Doctor or dispatcher access required."}), 403
    case = _case_for_user(case_id, user)
    if not case:
        return jsonify({"error": "Emergency not found."}), 404

    data = _json_object()
    if data is None:
        return jsonify({"error": "Send a JSON object."}), 400
    hospital_name = data.get("hospital_name")
    if not isinstance(hospital_name, str) or not hospital_name.strip():
        return jsonify({"error": "hospital_name is required."}), 400
    hospital_name = hospital_name.strip()
    if len(hospital_name) > 150:
        return jsonify({"error": "hospital_name is too long."}), 400

    now = utc_now()
    _expire_hospital_alert(case, now)
    if case.hospital_status == "WAITING":
        return jsonify(
            {
                "error": (
                    "Wait for the current hospital response or its 60-second timeout."
                )
            }
        ), 409
    if case.hospital_status == "ACCEPTED":
        return jsonify({"error": "A hospital already accepted this emergency."}), 409
    attempts = list(case.hospital_attempts or [])
    if case.hospital_name and case.hospital_status in {"DECLINED", "TIMED_OUT"}:
        attempts.append(
            {
                "hospital_name": case.hospital_name,
                "status": case.hospital_status,
                "alerted_at": Emergency._iso(case.hospital_alerted_at),
            }
        )
    case.hospital_attempts = attempts
    case.hospital_name = hospital_name
    case.hospital_status = "WAITING"
    case.hospital_alerted_at = now
    case.hospital_response_deadline_at = now + timedelta(seconds=60)
    case.status = "HOSPITAL_ALERTED"
    case.bed_reserved = False
    case.hospital_room = None
    case.hospital_map_url = None
    db.session.commit()
    return jsonify(
        {
            "message": "Hospital alert queued for staff review.",
            "alert_delivery": (
                "Hospital staff must poll /api/emergencies/hospital-alerts."
            ),
            "emergency": case.to_dict(),
        }
    ), 202


@emergencies_bp.post("/<int:case_id>/hospital-response")
@jwt_required()
def hospital_response(case_id):
    user = _current_user()
    if not user or user.role != "hospital_staff" or not user.hospital_name:
        return jsonify({"error": "Hospital staff access required."}), 403
    case = db.session.get(Emergency, case_id)
    if (
        not case
        or case.hospital_name is None
        or case.hospital_name.casefold() != user.hospital_name.casefold()
    ):
        return jsonify({"error": "Emergency alert not found."}), 404
    if case.hospital_status != "WAITING":
        return jsonify({"error": "This hospital alert is no longer waiting."}), 409

    now = utc_now()
    if _expire_hospital_alert(case, now):
        db.session.commit()
        return jsonify({"error": "The 60-second hospital response window expired."}), 409

    data = _json_object()
    if data is None:
        return jsonify({"error": "Send a JSON object."}), 400
    accepted = data.get("accepted")
    if not isinstance(accepted, bool):
        return jsonify({"error": "accepted must be true or false."}), 400
    if accepted:
        room = data.get("room")
        map_url = data.get("map_url")
        if room is not None and (
            not isinstance(room, str) or len(room.strip()) > 120
        ):
            return jsonify(
                {"error": "room must be a string of at most 120 characters."}
            ), 400
        if map_url is not None:
            if not isinstance(map_url, str) or len(map_url) > 1000:
                return jsonify(
                    {"error": "map_url must be a URL of at most 1000 characters."}
                ), 400
            parsed_url = urlsplit(map_url)
            if parsed_url.scheme != "https" or not parsed_url.netloc:
                return jsonify(
                    {"error": "map_url must be an HTTPS URL."}
                ), 400
        case.hospital_status = "ACCEPTED"
        case.status = "BED_RESERVED"
        case.bed_reserved = True
        case.hospital_room = (
            room.strip()
            if isinstance(room, str) and room.strip()
            else "Not confirmed"
        )
        case.hospital_map_url = map_url
    else:
        case.hospital_status = "DECLINED"
        case.status = "NEEDS_NEXT_HOSPITAL"
    db.session.commit()
    return jsonify({"emergency": case.to_dict()}), 200


@emergencies_bp.post("/<int:case_id>/report/draft")
@jwt_required()
def save_report_draft(case_id):
    user = _current_user()
    case = db.session.get(Emergency, case_id)
    if (
        not user
        or user.role != "doctor"
        or not case
        or case.assigned_doctor_id != user.id
    ):
        return jsonify({"error": "Assigned doctor access required."}), 404
    if case.approved_at:
        return jsonify({"error": "Approved report cannot be changed."}), 409

    data = _json_object()
    if data is None:
        return jsonify({"error": "Send a JSON object."}), 400
    report, error = _report_values(data.get("report"))
    if error:
        return jsonify({"error": error}), 400
    draft_note = data.get("draft_note", "")
    if not isinstance(draft_note, str) or len(draft_note) > 10000:
        return jsonify(
            {"error": "draft_note must be a string of at most 10000 characters."}
        ), 400
    case.draft_report = report
    case.draft_note = draft_note.strip() or None
    db.session.commit()
    return jsonify({"emergency": case.to_dict()}), 200


@emergencies_bp.post("/<int:case_id>/report/approve")
@jwt_required()
def approve_report(case_id):
    user = _current_user()
    case = db.session.get(Emergency, case_id)
    if (
        not user
        or user.role != "doctor"
        or not case
        or case.assigned_doctor_id != user.id
    ):
        return jsonify({"error": "Assigned doctor access required."}), 404
    if case.approved_at:
        return jsonify({"error": "Report has already been approved."}), 409
    if not case.bed_reserved:
        return jsonify({"error": "A hospital must accept and reserve a bed first."}), 409

    data = _json_object()
    if data is None:
        return jsonify({"error": "Send a JSON object."}), 400
    report, error = _report_values(data.get("report"))
    if error:
        return jsonify({"error": error}), 400
    case.ai_draft = dict(case.draft_report or {})
    case.approved_report = report
    case.approved_by_id = user.id
    case.approved_by_name = user.full_name
    case.approved_at = utc_now()
    case.status = "REPORT_APPROVED"
    db.session.commit()
    return jsonify({"emergency": case.to_dict()}), 200
