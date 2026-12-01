
from sqlalchemy import Column, Integer, String, Text, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

from backend.app.core.database import Base


class Chemical(Base):
    __tablename__ = "chemicals"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(150), nullable=False)
    category = Column(String(100), nullable=True)

    quantity = Column(Integer, nullable=False)
    unit = Column(String(30), nullable=False)

    storage_location = Column(String(200), nullable=True)
    hazard_level = Column(String(50), nullable=False)

    expiry_date = Column(Date, nullable=True)
    description = Column(Text, nullable=True)

    laboratory_id = Column(
        Integer,
        ForeignKey("laboratories.id"),
        nullable=False
    )

    created_at = Column(DateTime, default=datetime.utcnow)

    laboratory = relationship("Laboratory")
