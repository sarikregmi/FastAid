from datetime import datetime, timezone

from app import db


class CallReport(db.Model):
    __tablename__ = "call_reports"

    id = db.Column(db.Integer, primary_key=True)
    call_id = db.Column(
        db.Integer, db.ForeignKey("call.id"), nullable=False, unique=True, index=True
    )
    patient_transcript = db.Column(db.Text, nullable=False, default="")
    doctor_transcript = db.Column(db.Text, nullable=False, default="")
    merged_transcript = db.Column(db.Text, nullable=False, default="")
    draft_note = db.Column(db.Text, nullable=False, default="")
    ai_draft_note = db.Column(db.Text)
    ai_draft_report = db.Column(db.JSON)
    draft_report = db.Column(db.JSON, nullable=False, default=dict)
    approved_report = db.Column(db.JSON)
    approved_by_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    approved_by_name = db.Column(db.String(120))
    approved_at = db.Column(db.DateTime)
    created_at = db.Column(
        db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    def to_dict(self):
        return {
            "call_id": self.call_id,
            "patient_transcript": self.patient_transcript,
            "doctor_transcript": self.doctor_transcript,
            "merged_transcript": self.merged_transcript,
            "draft_note": self.draft_note,
            "ai_draft_note": self.ai_draft_note,
            "ai_draft_report": self.ai_draft_report,
            "draft_report": self.draft_report,
            "approved_report": self.approved_report,
            "final_report": self.approved_report if self.approved_at else None,
            "approved_by_id": self.approved_by_id,
            "approved_by_name": self.approved_by_name,
            "approved_at": (
                self.approved_at.isoformat() if self.approved_at else None
            ),
            "report_status": "approved" if self.approved_at else "draft",
        }
