import hashlib
import secrets
import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import update

from app import db
from app.models.call import Call
from app.models.call_report import CallReport
from app.models.user import User
from app.models.waiting_call import WaitingCall

waiting_room_bp = Blueprint("waiting_room", __name__)


def _ticket_hash(ticket):
    return hashlib.sha256(ticket.encode("utf-8")).hexdigest()


def _report_pass_token(waiting_call):
    if not waiting_call.report_pass_token:
        waiting_call.report_pass_token = secrets.token_urlsafe(32)
        db.session.commit()
    return waiting_call.report_pass_token


def _waiting_call_for_ticket():
    ticket = request.headers.get("X-Waiting-Ticket", "")
    if not ticket or len(ticket) > 128:
        return None
    return WaitingCall.query.filter_by(ticket_hash=_ticket_hash(ticket)).first()


def _current_doctor():
    try:
        user_id = int(get_jwt_identity())
    except (TypeError, ValueError):
        return None
    doctor = db.session.get(User, user_id)
    if not doctor or doctor.role != "doctor":
        return None
    return doctor


def _call_data(call, doctor_name):
    return {
        "call_id": call.id,
        "room_id": call.room_id,
        "room_url": f"https://meet.jit.si/{call.room_id}",
        "call_type": call.call_type,
        "doctor_name": doctor_name,
        "patient_name": call.patient_name,
        "description": call.patient_description or "Not confirmed",
    }


def _waiting_calls_in_order():
    return WaitingCall.query.filter_by(status="WAITING").order_by(
        WaitingCall.created_at.asc(), WaitingCall.id.asc()
    ).all()


@waiting_room_bp.post("/")
def create_waiting_call():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object."}), 400

    patient_name = data.get("patient_name")
    if (
        not isinstance(patient_name, str)
        or not 2 <= len(patient_name.strip()) <= 120
    ):
        return jsonify({"error": "patient_name must be 2 to 120 characters."}), 400

    patient_phone = data.get("patient_phone")
    if (
        not isinstance(patient_phone, str)
        or not 7 <= len("".join(character for character in patient_phone if character.isdigit())) <= 15
        or len(patient_phone.strip()) > 30
    ):
        return jsonify({"error": "Enter a valid patient_phone."}), 400

    call_type = data.get("call_type")
    if call_type not in {"audio", "video"}:
        return jsonify({"error": "call_type must be audio or video."}), 400

    description = data.get("description", "Not confirmed")
    if not isinstance(description, str) or len(description.strip()) > 5000:
        return jsonify({"error": "description must be a string of at most 5000 characters."}), 400

    ticket = secrets.token_urlsafe(32)
    waiting_call = WaitingCall(
        ticket_hash=_ticket_hash(ticket),
        report_pass_token=secrets.token_urlsafe(32),
        patient_name=patient_name.strip(),
        patient_phone=patient_phone.strip(),
        description=description.strip() or "Not confirmed",
        call_type=call_type,
    )
    db.session.add(waiting_call)
    db.session.commit()
    return jsonify(
        {
            "ticket": ticket,
            "status": waiting_call.status,
            "created_at": waiting_call.created_at.isoformat(),
        }
    ), 201


@waiting_room_bp.get("/")
@jwt_required()
def list_waiting_calls():
    doctor = _current_doctor()
    if not doctor:
        return jsonify({"error": "Doctor access required."}), 403

    calls = _waiting_calls_in_order()
    return jsonify(
        {
            "waiting": [
                {
                    "id": waiting_call.id,
                    "patient_name": waiting_call.patient_name,
                    "description": waiting_call.description or "Not confirmed",
                    "call_type": waiting_call.call_type,
                    "created_at": waiting_call.created_at.isoformat(),
                    "position": position,
                }
                for position, waiting_call in enumerate(calls, start=1)
            ]
        }
    ), 200


@waiting_room_bp.post("/<int:waiting_call_id>/volunteer")
@jwt_required()
def volunteer_for_call(waiting_call_id):
    doctor = _current_doctor()
    if not doctor:
        return jsonify({"error": "Doctor access required."}), 403

    waiting_call = db.session.get(WaitingCall, waiting_call_id)
    if not waiting_call:
        return jsonify({"error": "Waiting request not found."}), 404
    if waiting_call.status != "WAITING":
        return jsonify({"error": "Another responder already claimed this request."}), 409

    claim = db.session.execute(
        update(WaitingCall)
        .where(
            WaitingCall.id == waiting_call_id,
            WaitingCall.status == "WAITING",
        )
        .values(status="ACCEPTED", doctor_id=doctor.id)
    )
    if claim.rowcount != 1:
        db.session.rollback()
        return jsonify({"error": "Another responder already claimed this request."}), 409

    call = Call(
        doctor_id=doctor.id,
        patient_name=waiting_call.patient_name,
        patient_description=waiting_call.description or "Not confirmed",
        room_id="FastAid-" + uuid.uuid4().hex,
        call_type=waiting_call.call_type,
    )
    db.session.add(call)
    db.session.flush()
    waiting_call.call_id = call.id
    waiting_call.accepted_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify(
        {
            "message": "You volunteered for this call.",
            "call": _call_data(call, doctor.full_name),
        }
    ), 200


@waiting_room_bp.get("/status")
def get_patient_status():
    waiting_call = _waiting_call_for_ticket()
    if not waiting_call:
        return jsonify({"error": "Waiting ticket not found."}), 404

    if waiting_call.status == "WAITING":
        position = next(
            (
                index
                for index, queued_call in enumerate(
                    _waiting_calls_in_order(), start=1
                )
                if queued_call.id == waiting_call.id
            ),
            None,
        )
        return jsonify({"status": "WAITING", "position": position}), 200
    if waiting_call.status == "CANCELLED":
        return jsonify({"status": "CANCELLED"}), 200

    call = db.session.get(Call, waiting_call.call_id)
    if not call:
        return jsonify({"error": "The volunteer call is unavailable."}), 503
    if call.status == "COMPLETED":
        return jsonify({"status": "COMPLETED"}), 200

    doctor = db.session.get(User, waiting_call.doctor_id)
    return jsonify(
        {
            "status": "ACCEPTED",
            "call": _call_data(call, doctor.full_name if doctor else "Doctor"),
        }
    ), 200


@waiting_room_bp.post("/status/cancel")
def cancel_patient_request():
    waiting_call = _waiting_call_for_ticket()
    if not waiting_call:
        return jsonify({"error": "Waiting ticket not found."}), 404
    if waiting_call.status != "WAITING":
        return jsonify({"error": "Only waiting requests can be cancelled."}), 409

    waiting_call.status = "CANCELLED"
    db.session.commit()
    return jsonify({"status": waiting_call.status}), 200


@waiting_room_bp.get("/status/report")
def get_patient_report():
    waiting_call = _waiting_call_for_ticket()
    if not waiting_call:
        return jsonify({"error": "Waiting ticket not found."}), 404
    if not waiting_call.call_id:
        return jsonify({"error": "The doctor call is not available yet."}), 409

    report = CallReport.query.filter_by(call_id=waiting_call.call_id).first()
    if not report or not report.approved_at or not report.approved_report:
        return jsonify({"error": "The doctor has not approved the report yet."}), 409

    call = db.session.get(Call, waiting_call.call_id)
    if not call:
        return jsonify({"error": "The doctor call is unavailable."}), 503

    return jsonify({
        "patient_name": call.patient_name,
        "description": call.patient_description or "Not confirmed",
        "patient_transcript": report.patient_transcript,
        "doctor_transcript": report.doctor_transcript,
        "merged_transcript": report.merged_transcript,
        "approved_report": report.approved_report,
        "approved_by_name": report.approved_by_name,
        "approved_at": report.approved_at.isoformat(),
        "patient_report_token": _report_pass_token(waiting_call),
    }), 200


@waiting_room_bp.get("/report/<string:pass_token>")
def get_report_by_pass(pass_token):
    waiting_call = WaitingCall.query.filter_by(
        report_pass_token=pass_token
    ).first()
    if not waiting_call or not waiting_call.call_id:
        return jsonify({"error": "Patient report pass not found."}), 404

    report = CallReport.query.filter_by(call_id=waiting_call.call_id).first()
    if not report or not report.approved_at or not report.approved_report:
        return jsonify({"error": "The doctor has not approved the report yet."}), 404
    call = db.session.get(Call, waiting_call.call_id)
    if not call:
        return jsonify({"error": "The doctor call is unavailable."}), 404

    return jsonify({
        "patient_name": call.patient_name,
        "description": call.patient_description or "Not confirmed",
        "patient_transcript": report.patient_transcript,
        "doctor_transcript": report.doctor_transcript,
        "merged_transcript": report.merged_transcript,
        "approved_report": report.approved_report,
        "approved_by_name": report.approved_by_name,
        "approved_at": report.approved_at.isoformat(),
    }), 200
