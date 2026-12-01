from pydantic import BaseModel, ConfigDict, Field
from typing import Optional


class InspectionCreate(BaseModel):
    inspection_type: str = Field(min_length=2, max_length=100)
    input_description: str = Field(min_length=10)
    laboratory_id: int = Field(gt=0)


class InspectionResponse(BaseModel):
    id: int
    inspection_type: str
    input_description: str
    status: str
    ai_assessment: Optional[str] = None

    # AI verification details
    verification_result: Optional[str] = None
    verification_status: Optional[str] = None
    models_used: Optional[str] = None

    laboratory_id: int

    model_config = ConfigDict(from_attributes=True)