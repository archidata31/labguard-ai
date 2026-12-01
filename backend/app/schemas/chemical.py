
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional
from datetime import date


class ChemicalCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    category: Optional[str] = None

    quantity: int = Field(ge=0)
    unit: str

    storage_location: Optional[str] = None
    hazard_level: str

    expiry_date: Optional[date] = None
    description: Optional[str] = None

    laboratory_id: int = Field(gt=0)


class ChemicalResponse(BaseModel):
    id: int
    name: str
    category: Optional[str] = None

    quantity: int
    unit: str

    storage_location: Optional[str] = None
    hazard_level: str

    expiry_date: Optional[date] = None
    description: Optional[str] = None

    laboratory_id: int

    model_config = ConfigDict(from_attributes=True)
