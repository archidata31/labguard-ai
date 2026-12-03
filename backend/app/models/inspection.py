
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

from backend.app.core.database import Base


class Inspection(Base):
    __tablename__ = "inspections"

    id = Column(Integer, primary_key=True, index=True)
    inspection_type = Column(String(100), nullable=False)
    input_description = Column(Text, nullable=False)

    status = Column(String(50), default="Submitted")
    ai_assessment = Column(Text, nullable=True)

    # Independent AI verification
    verification_result = Column(Text, nullable=True)
    verification_status = Column(String(50), default="Pending")
    models_used = Column(String(200), nullable=True)

    # AI model and prompt audit details
    selected_models = Column(Text, nullable=True)
    prompt_snapshot = Column(Text, nullable=True)

    laboratory_id = Column(
        Integer,
        ForeignKey("laboratories.id"),
        nullable=False
    )

    created_at = Column(DateTime, default=datetime.utcnow)

    laboratory = relationship("Laboratory")
