import os
import re
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config

db = SQLAlchemy()
jwt = JWTManager()


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    db.init_app(app)
    jwt.init_app(app)

    cors_origins = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        re.compile(
            r"^http://(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|"
            r"100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])(?:\.\d{1,3}){2}|"
            r"172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}):3000$"
        ),
    ]
    cors_origins.extend(
        origin.strip()
        for origin in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
        if origin.strip()
    )
    CORS(app, resources={r"/api/*": {"origins": cors_origins}})

    from app.models.user import User
    from app.models.call import Call
    from app.models.call_report import CallReport
    from app.models.emergency import Emergency
    from app.models.waiting_call import WaitingCall
    from app.routes.auth import auth_bp
    from app.routes.calls import calls_bp
    from app.routes.emergencies import emergencies_bp
    from app.routes.waiting_room import waiting_room_bp
    from app.routes.signal import signal_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(calls_bp, url_prefix="/api/calls")
    app.register_blueprint(emergencies_bp, url_prefix="/api/emergencies")
    app.register_blueprint(waiting_room_bp, url_prefix="/api/waiting-room")
    app.register_blueprint(signal_bp, url_prefix="/api/signal")

    os.makedirs("uploads", exist_ok=True)

    with app.app_context():
        db.create_all()

    @app.get("/api/health")
    def health():
        return {
            "status": "ok",
            "message": "FastAid backend is running"
        }

    return app