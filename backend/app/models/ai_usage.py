
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from datetime import datetime

from backend.app.core.database import Base


class AIUsage(Base):
    __tablename__ = "ai_usage"

    id = Column(Integer, primary_key=True, index=True)

    inspection_id = Column(
        Integer,
        ForeignKey("inspections.id"),
        nullable=False,
        index=True
    )

    provider = Column(String(50), nullable=False)
    model_name = Column(String(150), nullable=False)

    prompt_tokens = Column(Integer, nullable=True)
    completion_tokens = Column(Integer, nullable=True)
    total_tokens = Column(Integer, nullable=True)

    estimated_cost_usd = Column(Float, nullable=True)

    call_status = Column(String(30), nullable=False)
    error_type = Column(String(100), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
