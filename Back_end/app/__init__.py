import os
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

    CORS(app, resources={
        r"/api/*": {
            "origins": [
                "http://localhost:3000",
                "http://localhost:5173",
            ]
        }
    })

    from app.models.user import User
    from app.models.call import Call
    from app.models.emergency import Emergency
    from app.routes.auth import auth_bp
    from app.routes.calls import calls_bp
    from app.routes.emergencies import emergencies_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(calls_bp, url_prefix="/api/calls")
    app.register_blueprint(emergencies_bp, url_prefix="/api/emergencies")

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