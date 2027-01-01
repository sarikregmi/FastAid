import re
from threading import Lock

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app import db
from app.models.call import Call
from app.models.user import User
from app.routes.waiting_room import _waiting_call_for_ticket

signal_bp = Blueprint("signal", __name__)

_rooms = {}
_rooms_lock = Lock()
_SIGNAL_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_MAX_SDP_LENGTH = 100_000


def clear_signal_room(room_id):
    with _rooms_lock:
        _rooms.pop(room_id, None)


def _is_open_call(room_id):
    call = Call.query.filter_by(room_id=room_id).first()
    return call is not None and call.status != "COMPLETED"


def _empty_room():
    return {
        "offer": None,
        "answer": None,
        "consent": {"patient": False, "doctor": False},
    }


@signal_bp.get("/<room_id>")
def read_signal(room_id):
    if not _is_open_call(room_id):
        clear_signal_room(room_id)
        return jsonify({"error": "This call is not open."}), 404

    with _rooms_lock:
        room = _rooms.get(room_id, _empty_room())
        return jsonify(room)


@signal_bp.put("/<room_id>/consent")
@jwt_required(optional=True)
def update_recording_consent(room_id):
    data = request.get_json(silent=True)
    if (
        not isinstance(data, dict)
        or data.get("role") not in {"patient", "doctor"}
        or not isinstance(data.get("consent"), bool)
    ):
        return jsonify({"error": "Send role and a boolean consent value."}), 400

    call = Call.query.filter_by(room_id=room_id).first()
    if not call or call.status == "COMPLETED":
        return jsonify({"error": "This call is not open."}), 404

    role = data["role"]
    if role == "doctor":
        try:
            identity = get_jwt_identity()
            if identity is None:
                raise ValueError
            doctor_id = int(identity)
        except (TypeError, ValueError):
            return jsonify({"error": "Doctor sign-in is required."}), 401
        doctor = db.session.get(User, doctor_id)
        if not doctor or doctor.role != "doctor" or call.doctor_id != doctor.id:
            return jsonify({"error": "Assigned doctor access required."}), 403
    else:
        waiting_call = _waiting_call_for_ticket()
        if (
            waiting_call is None
            or waiting_call.call_id != call.id
            or waiting_call.status != "ACCEPTED"
        ):
            return jsonify({"error": "Patient call ticket is required."}), 403

    with _rooms_lock:
        room = _rooms.setdefault(room_id, _empty_room())
        room["consent"][role] = data["consent"]
        return jsonify({"consent": dict(room["consent"])}), 200


@signal_bp.put("/<room_id>/<kind>")
def write_signal(room_id, kind):
    if kind not in {"offer", "answer"}:
        return jsonify({"error": "Signal type must be offer or answer."}), 404
    if not _is_open_call(room_id):
        clear_signal_room(room_id)
        return jsonify({"error": "This call is not open."}), 404

    data = request.get_json(silent=True)
    if (
        not isinstance(data, dict)
        or not isinstance(data.get("id"), str)
        or not _SIGNAL_ID.fullmatch(data["id"])
        or not isinstance(data.get("sdp"), str)
        or not data["sdp"].strip()
        or len(data["sdp"]) > _MAX_SDP_LENGTH
    ):
        return jsonify({"error": "Send a valid id and SDP."}), 400

    entry = {"id": data["id"], "sdp": data["sdp"]}
    with _rooms_lock:
        if kind == "offer":
            room = _rooms.setdefault(room_id, _empty_room())
            room["offer"] = entry
            room["answer"] = None
        else:
            offer = _rooms.get(room_id, {}).get("offer")
            if not offer or offer["id"] != entry["id"]:
                return jsonify({"error": "That offer is out of date."}), 409
            _rooms[room_id]["answer"] = entry

    return jsonify({"ok": True}), 200
