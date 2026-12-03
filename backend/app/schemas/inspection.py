
from pydantic import BaseModel, ConfigDict, Field, model_validator
from typing import Optional, Literal


class InspectionCreate(BaseModel):
    inspection_type: str = Field(min_length=2, max_length=100)
    input_description: str = Field(min_length=10, max_length=12000)
    laboratory_id: int = Field(gt=0)

    # AI model selection
    selected_models: list[
        Literal["Gemini", "Groq", "Ollama"]
    ] = Field(default_factory=lambda: ["Gemini", "Groq"])

    # Optional custom prompt
    custom_prompt: Optional[str] = Field(
        default=None,
        max_length=10000
    )

    @model_validator(mode="after")
    def validate_model_selection(self):
        if "Gemini" not in self.selected_models:
            raise ValueError(
                "Gemini is required for the initial safety assessment."
            )

        if len(self.selected_models) != len(set(self.selected_models)):
            raise ValueError("Duplicate AI models are not allowed.")

        return self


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

    # Model and prompt audit details
    selected_models: Optional[str] = None
    prompt_snapshot: Optional[str] = None

    laboratory_id: int

    model_config = ConfigDict(from_attributes=True)
