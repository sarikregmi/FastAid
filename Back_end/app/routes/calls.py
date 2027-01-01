import secrets
import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app import db
from app.models.user import User
from app.models.call import Call
from app.models.call_report import CallReport
from app.models.emergency import Emergency
from app.models.waiting_call import WaitingCall
from app.routes.signal import clear_signal_room

calls_bp = Blueprint("calls", __name__)
REPORT_FIELDS = (
    "condition",
    "urgency",
    "what_happened",
    "first_aid_given",
    "advice",
    "go_to_hospital",
)


def _call_for_doctor(call_id):
    try:
        identity = get_jwt_identity()
        if identity is None:
            return None
        doctor_id = int(identity)
    except (TypeError, ValueError):
        return None
    doctor = db.session.get(User, doctor_id)
    if not doctor or doctor.role != "doctor":
        return None
    return Call.query.filter_by(id=call_id, doctor_id=doctor.id).first()


def _report_values(value):
    if not isinstance(value, dict):
        return None, "report must be an object containing the six review fields."
    report = {}
    for field in REPORT_FIELDS:
        content = value.get(field, "Not confirmed")
        if not isinstance(content, str) or len(content) > 5000:
            return None, f"report.{field} must be a string of at most 5000 characters."
        report[field] = content.strip() or "Not confirmed"
    return report, None


def _patient_report_token(call_id):
    waiting_call = WaitingCall.query.filter_by(call_id=call_id).first()
    if not waiting_call:
        return None
    if not waiting_call.report_pass_token:
        waiting_call.report_pass_token = secrets.token_urlsafe(32)
        db.session.commit()
    return waiting_call.report_pass_token


@calls_bp.post("/create")
@jwt_required()
def create_call():
    user = db.session.get(User, int(get_jwt_identity()))

    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json() or {}
    call_type = data.get("call_type", "video").lower()

    if call_type not in ["video", "audio"]:
        return jsonify({"error": "Invalid call type"}), 400

    emergency = None
    emergency_id = data.get("emergency_id")
    if emergency_id is not None:
        if user.role != "doctor":
            return jsonify({"error": "Doctor access required to join an emergency."}), 403
        try:
            emergency_id = int(emergency_id)
        except (TypeError, ValueError):
            return jsonify({"error": "emergency_id must be an integer."}), 400
        emergency = db.session.get(Emergency, emergency_id)
        if not emergency:
            return jsonify({"error": "Emergency not found."}), 404
        if emergency.call_id is not None:
            return jsonify({"error": "A call is already linked to this emergency."}), 409
        if emergency.assigned_doctor_id not in {None, user.id}:
            return jsonify({"error": "Emergency is assigned to another doctor."}), 403
        emergency.assigned_doctor_id = user.id

    room_id = "FastAid-" + uuid.uuid4().hex

    call = Call(
        doctor_id=user.id,
        patient_name=data.get("patient_name")
        or (emergency.patient_name if emergency else None),
        patient_description=(
            data.get("description")
            or (emergency.condition if emergency else "Not confirmed")
        ).strip(),
        room_id=room_id,
        call_type=call_type
    )

    db.session.add(call)
    if emergency:
        db.session.flush()
        emergency.call_id = call.id
    db.session.commit()

    response = {
        "message": "Call created",
        "call_id": call.id,
        "room_id": room_id,
        "room_url": f"https://meet.jit.si/{room_id}",
        "call_type": call_type
    }
    if emergency:
        response["emergency_id"] = emergency.id
    return jsonify(response), 201


@calls_bp.get("/history")
@jwt_required()
def call_history():
    doctor_id = int(get_jwt_identity())

    calls = (
        db.session.query(Call, CallReport)
        .outerjoin(CallReport, CallReport.call_id == Call.id)
        .filter(Call.doctor_id == doctor_id)
        .order_by(Call.created_at.desc())
        .all()
    )

    return jsonify([
        {
            "id": call.id,
            "patient_name": call.patient_name,
            "room_id": call.room_id,
            "call_type": call.call_type,
            "status": call.status,
            "created_at": call.created_at.isoformat() if call.created_at else None,
            "ended_at": call.ended_at.isoformat() if call.ended_at else None,
            "report_status": (
                "APPROVED" if report and report.approved_at
                else "DRAFT" if report
                else "NOT STARTED"
            ),
        }
        for call, report in calls
    ]), 200


@calls_bp.post("/<int:call_id>/end")
@jwt_required()
def end_call(call_id):
    doctor_id = int(get_jwt_identity())

    call = Call.query.filter_by(
        id=call_id,
        doctor_id=doctor_id
    ).first()

    if not call:
        return jsonify({"error": "Call not found"}), 404

    call.status = "COMPLETED"
    call.ended_at = datetime.now(timezone.utc)
    db.session.commit()
    clear_signal_room(call.room_id)

    return jsonify({"message": "Call ended and saved"}), 200


@calls_bp.get("/<int:call_id>/report")
@jwt_required()
def get_call_report(call_id):
    call = _call_for_doctor(call_id)
    if not call:
        return jsonify({"error": "Call not found."}), 404
    call_details = {
        "patient_name": call.patient_name,
        "description": call.patient_description or "Not confirmed",
    }
    report = CallReport.query.filter_by(call_id=call.id).first()
    if report is None:
        return jsonify(
            {
                **call_details,
                "call_id": call.id,
                "patient_transcript": "",
                "doctor_transcript": "",
                "merged_transcript": "",
                "draft_note": "",
                "ai_draft_note": None,
                "ai_draft_report": None,
                "draft_report": {field: "Not confirmed" for field in REPORT_FIELDS},
                "approved_report": None,
                "final_report": None,
                "approved_by_id": None,
                "approved_by_name": None,
                "approved_at": None,
                "report_status": "draft",
            }
        ), 200
    result = report.to_dict()
    result.update({
        "patient_name": call.patient_name,
        "description": call.patient_description or "Not confirmed",
        "patient_report_token": (
            _patient_report_token(call.id) if report.approved_at else None
        ),
    })
    return jsonify(result), 200


@calls_bp.post("/<int:call_id>/report/draft")
@jwt_required()
def save_call_report_draft(call_id):
    call = _call_for_doctor(call_id)
    if not call:
        return jsonify({"error": "Call not found."}), 404
    if call.status != "COMPLETED":
        return jsonify({"error": "End the call before saving its report."}), 409
    report = CallReport.query.filter_by(call_id=call.id).first()
    if report and report.approved_at:
        return jsonify({"error": "Approved report cannot be changed."}), 409

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object."}), 400
    values, error = _report_values(data.get("draft_report"))
    if error:
        return jsonify({"error": error}), 400
    ai_values = None
    if "ai_draft_report" in data:
        ai_values, error = _report_values(data["ai_draft_report"])
        if error:
            return jsonify({"error": f"ai_{error}"}), 400

    text_fields = (
        "patient_transcript",
        "doctor_transcript",
        "merged_transcript",
        "draft_note",
        "ai_draft_note",
    )
    checked_text = {}
    for field in text_fields:
        value = data.get(field, "")
        if field == "ai_draft_note" and value is None:
            value = ""
        if not isinstance(value, str) or len(value) > 100_000:
            return jsonify(
                {"error": f"{field} must be a string of at most 100000 characters."}
            ), 400
        checked_text[field] = value

    if report is None:
        report = CallReport(call_id=call.id)
        db.session.add(report)
    for field, value in checked_text.items():
        if field != "ai_draft_note" or report.ai_draft_note is None:
            setattr(report, field, value)
    if ai_values is not None and report.ai_draft_report is None:
        report.ai_draft_report = ai_values
    report.draft_report = values
    db.session.commit()
    return jsonify({"report": report.to_dict()}), 200


@calls_bp.post("/<int:call_id>/report/approve")
@jwt_required()
def approve_call_report(call_id):
    doctor = db.session.get(User, int(get_jwt_identity()))
    call = _call_for_doctor(call_id)
    if not doctor or not call:
        return jsonify({"error": "Call not found."}), 404
    if call.status != "COMPLETED":
        return jsonify({"error": "End the call before approving its report."}), 409
    report = CallReport.query.filter_by(call_id=call.id).first()
    if not report:
        return jsonify({"error": "Save a draft before approving it."}), 409
    if report.approved_at:
        return jsonify({"error": "Report has already been approved."}), 409

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object."}), 400
    approved, error = _report_values(data.get("report"))
    if error:
        return jsonify({"error": error}), 400
    has_verified_detail = any(
        value.casefold() != "not confirmed" for value in approved.values()
    )
    has_review_material = any(
        value.strip()
        for value in (
            report.patient_transcript,
            report.doctor_transcript,
            report.merged_transcript,
            report.draft_note,
        )
    )
    if not has_verified_detail and not has_review_material:
        return jsonify(
            {
                "error": (
                    "Cannot approve an empty report. Add a verified report detail "
                    "or save transcript/review notes first."
                )
            }
        ), 400

    report.approved_report = approved
    report.approved_by_id = doctor.id
    report.approved_by_name = doctor.full_name
    report.approved_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({
        "report": report.to_dict(),
        "patient_report_token": _patient_report_token(call.id),
    }), 200