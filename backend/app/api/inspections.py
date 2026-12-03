
import os
import json
import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.auth import get_current_user

from backend.app.models.inspection import Inspection
from backend.app.models.laboratory import Laboratory
from backend.app.models.ai_usage import AIUsage

from backend.app.schemas.inspection import (
    InspectionCreate,
    InspectionResponse
)

from backend.app.services.budget_service import get_ai_budget_status
from backend.app.services.cost_service import estimate_ai_cost

from backend.app.services.gemini_service import (
    analyze_lab_safety_with_usage,
    DEFAULT_PROMPT
)

from backend.app.services.groq_service import (
    verify_lab_assessment_with_usage
)

from backend.app.services.ollama_service import (
    verify_with_ollama_with_usage
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/inspections",
    tags=["Safety Inspections"],
    dependencies=[Depends(get_current_user)]
)


# --------------------------------------------------
# 1. SAVE AI PROVIDER USAGE
# --------------------------------------------------

def save_ai_usage(
    db: Session,
    inspection_id: int,
    usage: dict
):
    provider = usage["provider"]
    model_name = usage["model_name"]

    prompt_tokens = usage.get("prompt_tokens")
    completion_tokens = usage.get("completion_tokens")

    estimated_cost = estimate_ai_cost(
        provider=provider,
        model_name=model_name,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens
    )

    usage_record = AIUsage(
        inspection_id=inspection_id,
        provider=provider,
        model_name=model_name,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=usage.get("total_tokens"),
        estimated_cost_usd=estimated_cost,
        call_status=usage["call_status"],
        error_type=usage.get("error_type")
    )

    db.add(usage_record)
    db.commit()
    db.refresh(usage_record)

    logger.info(
        "%s usage saved for inspection %s. Cost: $%s",
        provider,
        inspection_id,
        estimated_cost
    )

    return usage_record


def save_ai_usage_safely(
    db: Session,
    inspection_id: int,
    usage: dict
):
    try:
        save_ai_usage(db, inspection_id, usage)

    except Exception:
        db.rollback()
        logger.exception(
            "Could not save %s usage for inspection %s",
            usage.get("provider"),
            inspection_id
        )


def failed_usage_record(
    provider: str,
    model_name: str,
    error: Exception
) -> dict:

    return {
        "provider": provider,
        "model_name": model_name,
        "prompt_tokens": None,
        "completion_tokens": None,
        "total_tokens": None,
        "call_status": "Failed",
        "error_type": type(error).__name__
    }


def skipped_usage_record(
    provider: str,
    model_name: str,
    reason: str
) -> dict:

    return {
        "provider": provider,
        "model_name": model_name,
        "prompt_tokens": 0,
        "completion_tokens": 0,
        "total_tokens": 0,
        "call_status": "Skipped",
        "error_type": reason
    }


# --------------------------------------------------
# 2. VERIFICATION STATUS
# --------------------------------------------------

def determine_verification_status(
    gemini_assessment: dict,
    groq_result: dict | None,
    ollama_result: dict | None
) -> str:

    results = [
        result
        for result in [groq_result, ollama_result]
        if result is not None
    ]

    if not results:
        return "Not Run"

    risk_levels = [
        gemini_assessment.get("risk_level", "Unknown")
    ]

    for result in results:

        risk_key = (
            "groq_risk_level"
            if "groq_risk_level" in result
            else "ollama_risk_level"
        )

        risk = result.get(risk_key)

        if risk:
            risk_levels.append(risk)

        if result.get("disputed_findings"):
            return "Disagreement"

    if "Unknown" in risk_levels:
        return "Inconclusive"

    if len(set(risk_levels)) > 1:
        return "Disagreement"

    return "Agreed"


# --------------------------------------------------
# 3. CREATE INSPECTION
# --------------------------------------------------

@router.post("/", response_model=InspectionResponse)
def create_inspection(
    inspection: InspectionCreate,
    db: Session = Depends(get_db)
):

    laboratory = db.query(Laboratory).filter(
        Laboratory.id == inspection.laboratory_id
    ).first()

    if not laboratory:
        raise HTTPException(
            status_code=404,
            detail="Laboratory not found"
        )

    selected_models = inspection.selected_models
    custom_prompt = (
        inspection.custom_prompt.strip()
        if inspection.custom_prompt
        else None
    )

    # Save the effective instruction snapshot.
    prompt_snapshot = custom_prompt or DEFAULT_PROMPT

    new_inspection = Inspection(
        inspection_type=inspection.inspection_type,
        input_description=inspection.input_description,
        laboratory_id=inspection.laboratory_id,
        selected_models=json.dumps(selected_models),
        prompt_snapshot=prompt_snapshot,
        status="AI Processing",
        verification_status="Pending",
        models_used="None"
    )

    db.add(new_inspection)
    db.commit()
    db.refresh(new_inspection)

    # Provider-level execution status
    provider_status = {
        "gemini": "Not Run",
        "groq": (
            "Pending" if "Groq" in selected_models
            else "Not Selected"
        ),
        "ollama": (
            "Pending" if "Ollama" in selected_models
            else "Not Selected"
        )
    }

    provider_errors = {
        "gemini": None,
        "groq": None,
        "ollama": None
    }

    groq_result = None
    ollama_result = None
    assessment = None

    successful_models = []

    # --------------------------------------------------
    # 4. CHECK BUDGET BEFORE GEMINI
    # --------------------------------------------------

    budget_status = get_ai_budget_status(db)

    if not budget_status["budget_available"]:

        reason = "AIBudgetExceeded"

        provider_status["gemini"] = "Skipped: Budget Exceeded"

        if "Groq" in selected_models:
            provider_status["groq"] = (
                "Skipped: Gemini assessment unavailable"
            )

        if "Ollama" in selected_models:
            provider_status["ollama"] = (
                "Skipped: Gemini assessment unavailable"
            )

        new_inspection.status = "AI Budget Exceeded"
        new_inspection.verification_status = "Not Run"
        new_inspection.models_used = "None"

        new_inspection.verification_result = json.dumps({
            "provider_status": provider_status,
            "provider_errors": provider_errors,
            "budget": budget_status,
            "human_review_required": True,
            "message": (
                "Gemini is required for the initial assessment. "
                "No verification provider could run because the "
                "paid AI budget was exhausted."
            )
        })

        db.commit()
        db.refresh(new_inspection)

        return new_inspection

    # --------------------------------------------------
    # 5. GEMINI INITIAL ASSESSMENT
    # --------------------------------------------------

    try:

        assessment, gemini_usage = analyze_lab_safety_with_usage(
            inspection.input_description,
            custom_prompt
        )

        save_ai_usage_safely(
            db,
            new_inspection.id,
            gemini_usage
        )

        new_inspection.ai_assessment = json.dumps(assessment)

        provider_status["gemini"] = "Success"
        successful_models.append("Gemini")

        db.commit()

        logger.info(
            "Gemini completed inspection %s",
            new_inspection.id
        )

    except Exception as error:

        logger.exception(
            "Gemini failed for inspection %s",
            new_inspection.id
        )

        provider_status["gemini"] = "Failed"
        provider_errors["gemini"] = type(error).__name__

        save_ai_usage_safely(
            db,
            new_inspection.id,
            failed_usage_record(
                "Gemini",
                os.getenv(
                    "GEMINI_MODEL",
                    "gemini-3.5-flash-lite"
                ),
                error
            )
        )

        for provider in ["Groq", "Ollama"]:

            if provider in selected_models:

                key = provider.lower()

                provider_status[key] = (
                    "Skipped: Gemini assessment failed"
                )

        new_inspection.status = "AI Analysis Failed"
        new_inspection.verification_status = "Not Run"

        new_inspection.verification_result = json.dumps({
            "provider_status": provider_status,
            "provider_errors": provider_errors,
            "human_review_required": True
        })

        db.commit()
        db.refresh(new_inspection)

        return new_inspection

    # --------------------------------------------------
    # 6. GROQ VERIFICATION - ONLY WHEN SELECTED
    # --------------------------------------------------

    if "Groq" in selected_models:

        budget_status = get_ai_budget_status(db)

        if not budget_status["budget_available"]:

            provider_status["groq"] = "Skipped: Budget Exceeded"
            provider_errors["groq"] = "AIBudgetExceeded"

        else:

            try:

                groq_result, groq_usage = verify_lab_assessment_with_usage(
                    inspection.input_description,
                    assessment,
                    custom_prompt
                )

                save_ai_usage_safely(
                    db,
                    new_inspection.id,
                    groq_usage
                )

                provider_status["groq"] = "Success"
                successful_models.append("Groq")

            except Exception as error:

                logger.exception(
                    "Groq verification failed for inspection %s",
                    new_inspection.id
                )

                provider_status["groq"] = "Failed"
                provider_errors["groq"] = type(error).__name__

                save_ai_usage_safely(
                    db,
                    new_inspection.id,
                    failed_usage_record(
                        "Groq",
                        os.getenv(
                            "GROQ_MODEL",
                            "openai/gpt-oss-20b"
                        ),
                        error
                    )
                )

    # --------------------------------------------------
    # 7. OLLAMA VERIFICATION - ONLY WHEN SELECTED
    # --------------------------------------------------

    if "Ollama" in selected_models:

        try:

            ollama_result, ollama_usage = verify_with_ollama_with_usage(
                inspection.input_description,
                assessment,
                custom_prompt
            )

            save_ai_usage_safely(
                db,
                new_inspection.id,
                ollama_usage
            )

            provider_status["ollama"] = (
                "Success"
                if ollama_usage["call_status"] == "Success"
                else "Skipped"
            )

            if ollama_usage["call_status"] == "Success":
                successful_models.append("Ollama")

            else:
                provider_errors["ollama"] = (
                    ollama_usage.get("error_type")
                )

        except Exception as error:

            logger.exception(
                "Ollama verification failed for inspection %s",
                new_inspection.id
            )

            provider_status["ollama"] = "Failed"
            provider_errors["ollama"] = type(error).__name__

            save_ai_usage_safely(
                db,
                new_inspection.id,
                failed_usage_record(
                    "Ollama",
                    os.getenv(
                        "OLLAMA_MODEL",
                        "qwen2.5:1.5b"
                    ),
                    error
                )
            )

    # --------------------------------------------------
    # 8. SAVE FINAL VERIFICATION
    # --------------------------------------------------

    verification_record = {
        "groq": groq_result,
        "ollama": ollama_result,
        "provider_status": provider_status,
        "provider_errors": provider_errors,
        "selected_models": selected_models,
        "human_review_required": True,
        "budget": get_ai_budget_status(db)
    }

    new_inspection.verification_result = json.dumps(
        verification_record
    )

    new_inspection.models_used = ", ".join(
        successful_models
    )

    new_inspection.verification_status = (
        determine_verification_status(
            assessment,
            groq_result,
            ollama_result
        )
    )

    new_inspection.status = "Awaiting Human Review"

    db.commit()
    db.refresh(new_inspection)

    return new_inspection


# --------------------------------------------------
# 9. GET ALL INSPECTIONS
# --------------------------------------------------

@router.get("/", response_model=list[InspectionResponse])
def get_inspections(
    db: Session = Depends(get_db)
):

    return db.query(Inspection).order_by(
        Inspection.created_at.desc()
    ).all()


# --------------------------------------------------
# 10. GET AI PROVIDER AUDIT LOG
# --------------------------------------------------

@router.get("/usage")
def get_ai_usage(
    db: Session = Depends(get_db)
):

    records = db.query(AIUsage).order_by(
        AIUsage.created_at.desc()
    ).all()

    return {
        "budget": get_ai_budget_status(db),
        "records": [
            {
                "id": record.id,
                "inspection_id": record.inspection_id,
                "provider": record.provider,
                "model_name": record.model_name,
                "prompt_tokens": record.prompt_tokens,
                "completion_tokens": record.completion_tokens,
                "total_tokens": record.total_tokens,
                "estimated_cost_usd": record.estimated_cost_usd,
                "call_status": record.call_status,
                "error_type": record.error_type,
                "created_at": record.created_at.isoformat()
                if record.created_at else None
            }
            for record in records
        ]
    }


# --------------------------------------------------
# 11. GET CURRENT AI BUDGET
# --------------------------------------------------

@router.get("/budget")
def get_budget(
    db: Session = Depends(get_db)
):

    return get_ai_budget_status(db)


# --------------------------------------------------
# 12. GET INSPECTION BY ID
# --------------------------------------------------

@router.get("/{inspection_id}", response_model=InspectionResponse)
def get_inspection(
    inspection_id: int,
    db: Session = Depends(get_db)
):

    inspection = db.query(Inspection).filter(
        Inspection.id == inspection_id
    ).first()

    if not inspection:
        raise HTTPException(
            status_code=404,
            detail="Inspection not found"
        )

    return inspection
