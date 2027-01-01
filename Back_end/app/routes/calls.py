import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app import db
from app.models.user import User
from app.models.call import Call

calls_bp = Blueprint("calls", __name__)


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

    room_id = "FastAid-" + uuid.uuid4().hex

    call = Call(
        doctor_id=user.id,
        patient_name=data.get("patient_name"),
        room_id=room_id,
        call_type=call_type
    )

    db.session.add(call)
    db.session.commit()

    return jsonify({
        "message": "Call created",
        "call_id": call.id,
        "room_id": room_id,
        "room_url": f"https://meet.jit.si/{room_id}",
        "call_type": call_type
    }), 201


@calls_bp.get("/history")
@jwt_required()
def call_history():
    doctor_id = int(get_jwt_identity())

    calls = Call.query.filter_by(
        doctor_id=doctor_id
    ).order_by(Call.created_at.desc()).all()

    return jsonify([
        {
            "id": c.id,
            "patient_name": c.patient_name,
            "room_id": c.room_id,
            "call_type": c.call_type,
            "status": c.status,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "ended_at": c.ended_at.isoformat() if c.ended_at else None
        }
        for c in calls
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

    return jsonify({"message": "Call ended and saved"}), 200