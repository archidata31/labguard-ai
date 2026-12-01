
from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime

from backend.app.core.database import Base


class Laboratory(Base):
    __tablename__ = "laboratories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    lab_type = Column(String(100), nullable=False)
    location = Column(String(200))
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    equipment = relationship(
        "Equipment",
        back_populates="laboratory",
        cascade="all, delete-orphan"
    )
