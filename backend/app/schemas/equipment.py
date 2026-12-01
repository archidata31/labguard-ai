
from pydantic import BaseModel, ConfigDict
from typing import Optional


class EquipmentCreate(BaseModel):
    name: str
    category: Optional[str] = None
    serial_number: Optional[str] = None
    status: str = "Available"
    description: Optional[str] = None
    laboratory_id: int


class EquipmentResponse(BaseModel):
    id: int
    name: str
    category: Optional[str] = None
    serial_number: Optional[str] = None
    status: str
    description: Optional[str] = None
    laboratory_id: int

    model_config = ConfigDict(from_attributes=True)
