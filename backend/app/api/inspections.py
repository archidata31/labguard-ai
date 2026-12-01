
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

from backend.app.services.budget_service import get_ai_budget_status
from backend.app.schemas.inspection import (
    InspectionCreate,
    InspectionResponse
)

from backend.app.services.cost_service import estimate_ai_cost

from backend.app.services.gemini_service import (
    analyze_lab_safety_with_usage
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
# 1. SAVE AI PROVIDER USAGE TO DATABASE
# --------------------------------------------------

def save_ai_usage(
    db: Session,
    inspection_id: int,
    usage: dict
):
    """
    Save AI provider token usage and estimated cost
    in the ai_usage table.
    """

    provider = usage["provider"]
    model_name = usage["model_name"]

    prompt_tokens = usage.get("prompt_tokens")
    completion_tokens = usage.get("completion_tokens")

    # Calculate estimated AI provider cost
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
        "%s usage saved for inspection %s. Estimated cost: $%s",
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
    """
    Save usage without interrupting AI provider routing
    if database logging fails.
    """

    try:
        save_ai_usage(
            db,
            inspection_id,
            usage
        )

    except Exception:
        db.rollback()

        logger.exception(
            "Failed to save %s usage for inspection %s",
            usage.get("provider"),
            inspection_id
        )


def failed_usage_record(
    provider: str,
    model_name: str,
    error: Exception
) -> dict:
    """
    Build a standard usage record for a failed provider call.
    """

    return {
        "provider": provider,
        "model_name": model_name,
        "prompt_tokens": None,
        "completion_tokens": None,
        "total_tokens": None,
        "estimated_cost_usd": None,
        "call_status": "Failed",
        "error_type": type(error).__name__
    }


# --------------------------------------------------
# 2. DETERMINE VERIFICATION STATUS
# --------------------------------------------------

def determine_verification_status(
    gemini_assessment: dict,
    groq_result: dict | None,
    ollama_result: dict | None
) -> str:

    gemini_risk = gemini_assessment["risk_level"]

    if not groq_result and not ollama_result:
        return "Failed"

    risk_levels = [gemini_risk]

    results = []

    if groq_result:
        results.append(groq_result)

    if ollama_result:
        results.append(ollama_result)

    for result in results:

        if "groq_risk_level" in result:
            risk_levels.append(result["groq_risk_level"])

        if "ollama_risk_level" in result:
            risk_levels.append(result["ollama_risk_level"])

        if result.get("disputed_findings"):
            return "Disagreement"

    if "Unknown" in risk_levels:
        return "Inconclusive"

    if len(set(risk_levels)) > 1:
        return "Disagreement"

    return "Agreed"


# --------------------------------------------------
# 3. CREATE NEW INSPECTION
# --------------------------------------------------

@router.post("/", response_model=InspectionResponse)
def create_inspection(
    inspection: InspectionCreate,
    db: Session = Depends(get_db)
):

    # Check whether laboratory exists

    laboratory = db.query(Laboratory).filter(
        Laboratory.id == inspection.laboratory_id
    ).first()

    if not laboratory:
        raise HTTPException(
            status_code=404,
            detail="Laboratory not found"
        )

    # Create inspection record

    new_inspection = Inspection(
        **inspection.model_dump(),
        status="AI Processing",
        verification_status="Pending",
        models_used="None"
    )

    db.add(new_inspection)
    db.commit()
    db.refresh(new_inspection)
    # --------------------------------------------------
    # CHECK AI BUDGET BEFORE PAID PROVIDER CALLS
    # --------------------------------------------------

    budget_status = get_ai_budget_status(db)

    if not budget_status["budget_available"]:

        logger.warning(
            "AI budget exceeded. Inspection %s will not use paid AI providers.",
            new_inspection.id
        )

        new_inspection.status = "AI Budget Exceeded"
        new_inspection.verification_status = "Not Run"
        new_inspection.verification_result = json.dumps({
            "error": "AI spending budget has been reached.",
            "budget": budget_status,
            "human_review_required": True
        })

        new_inspection.models_used = "None"

        db.commit()
        db.refresh(new_inspection)

        return new_inspection
    # --------------------------------------------------
    # STAGE 1: GEMINI INITIAL ASSESSMENT
    # --------------------------------------------------

    try:

        assessment, gemini_usage = analyze_lab_safety_with_usage(
            inspection.input_description
        )

        # Save Gemini token usage and estimated cost

        save_ai_usage_safely(
            db=db,
            inspection_id=new_inspection.id,
            usage=gemini_usage
        )

        new_inspection.ai_assessment = json.dumps(
            assessment
        )

        new_inspection.models_used = "Gemini"

        db.commit()
        db.refresh(new_inspection)

        logger.info(
            "Gemini assessment completed for inspection %s",
            new_inspection.id
        )

    except Exception as error:

        logger.exception(
            "Gemini assessment failed for inspection %s",
            new_inspection.id
        )

        # Record failed Gemini call

        save_ai_usage_safely(
            db=db,
            inspection_id=new_inspection.id,
            usage=failed_usage_record(
                "Gemini",
                os.getenv(
                    "GEMINI_MODEL",
                    "gemini-3.5-flash-lite"
                ),
                error
            )
        )

        new_inspection.status = "AI Analysis Failed"
        new_inspection.verification_status = "Not Run"

        db.commit()
        db.refresh(new_inspection)

        return new_inspection

    # --------------------------------------------------
    # STAGE 2: GROQ PRIMARY VERIFIER
    # --------------------------------------------------

    groq_result = None
    groq_error = None

    ollama_result = None
    ollama_error = None

    fallback_used = False

    selected_verifier = "Groq"

    routing_reason = (
        "Groq selected as the primary verification provider."
    )

    # Check budget before calling Groq

    budget_status = get_ai_budget_status(db)

    if not budget_status["budget_available"]:

        groq_error = "AIBudgetExceeded"

        fallback_used = True
        selected_verifier = "Ollama"

        routing_reason = (
            "Groq skipped because the AI budget was reached. "
            "Local Ollama fallback selected."
        )

        logger.warning(
            "AI budget reached before Groq verification for inspection %s",
            new_inspection.id
        )

    else:

        try:

            groq_result, groq_usage = verify_lab_assessment_with_usage(
                inspection.input_description,
                assessment
            )

            save_ai_usage_safely(
                db,
                new_inspection.id,
                groq_usage
            )

            logger.info(
                "Groq verification completed for inspection %s",
                new_inspection.id
            )

        except Exception as error:

            groq_error = type(error).__name__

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

            fallback_used = True

            selected_verifier = "Ollama"

            routing_reason = (
                "Groq failed; Ollama was selected as the fallback verifier."
            )

            logger.exception(
                "Groq failed for inspection %s. Triggering Ollama fallback.",
                new_inspection.id
            )

    # --------------------------------------------------
    # STAGE 3: OLLAMA LOCAL FALLBACK
    # --------------------------------------------------

    if fallback_used:

        try:

            ollama_result, ollama_usage = verify_with_ollama_with_usage(
                inspection.input_description,
                assessment
            )

            save_ai_usage_safely(
                db,
                new_inspection.id,
                ollama_usage
            )

            logger.info(
                "Ollama fallback completed for inspection %s",
                new_inspection.id
            )

        except Exception as fallback_error:

            ollama_error = type(fallback_error).__name__

            save_ai_usage_safely(
                db,
                new_inspection.id,
                failed_usage_record(
                    "Ollama",
                    os.getenv(
                        "OLLAMA_MODEL",
                        "qwen2.5:1.5b"
                    ),
                    fallback_error
                )
            )

            logger.exception(
                "Ollama fallback failed for inspection %s",
                new_inspection.id
            )

    # --------------------------------------------------
    # STAGE 4: RECORD PROVIDER AND ROUTING INFORMATION
    # --------------------------------------------------

    verification_record = {

        "groq": groq_result,

        "ollama": ollama_result,

       "provider_status": {
    "gemini": "Success",
    "groq": (
        "Success" if groq_result
        else "Skipped: Budget Exceeded"
        if groq_error == "AIBudgetExceeded"
        else "Failed" if groq_error
        else "Not Run"
    ),
    "ollama": (
        "Success" if ollama_result
        else "Failed" if fallback_used
        else "Not Needed"
    )
},

        "provider_errors": {

            "groq": groq_error,

            "ollama": ollama_error
        },

        "routing": {

            "primary_provider": "Groq",

            "selected_verifier": selected_verifier,

            "fallback_used": fallback_used,

            "routing_reason": routing_reason
        },

        "human_review_required": True
    }

    new_inspection.verification_result = json.dumps(
        verification_record
    )

    successful_models = ["Gemini"]

    if groq_result:
        successful_models.append("Groq")

    if ollama_result:
        successful_models.append("Ollama")

    new_inspection.models_used = ", ".join(
        successful_models
    )

    # --------------------------------------------------
    # STAGE 5: DETERMINISTIC VERIFICATION STATUS
    # --------------------------------------------------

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
# 4. GET ALL INSPECTIONS
# --------------------------------------------------

@router.get("/", response_model=list[InspectionResponse])
def get_inspections(
    db: Session = Depends(get_db)
):

    return db.query(Inspection).order_by(
        Inspection.created_at.desc()
    ).all()


# --------------------------------------------------
# 5. GET INSPECTION BY ID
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
