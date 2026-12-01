
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

from backend.app.core.database import Base


class Equipment(Base):
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    category = Column(String(100))
    serial_number = Column(String(100), unique=True, nullable=True)
    status = Column(String(50), default="Available")
    description = Column(Text, nullable=True)

    laboratory_id = Column(
        Integer,
        ForeignKey("laboratories.id"),
        nullable=False
    )

    created_at = Column(DateTime, default=datetime.utcnow)

    laboratory = relationship(
        "Laboratory",
        back_populates="equipment"
    )
