
from pydantic import BaseModel, ConfigDict
from typing import Optional


class LaboratoryCreate(BaseModel):
    name: str
    lab_type: str
    location: Optional[str] = None
    description: Optional[str] = None


class LaboratoryResponse(BaseModel):
    id: int
    name: str
    lab_type: str
    location: Optional[str] = None
    description: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
