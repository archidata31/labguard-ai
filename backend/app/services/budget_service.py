
"""
AI budget monitoring service.

Tracks accumulated estimated AI provider costs
and checks whether the configured budget is available.
"""
import os
import logging

from dotenv import load_dotenv
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.models.ai_usage import AIUsage

load_dotenv()

logger = logging.getLogger(__name__)


# Maximum estimated AI spending in USD.
# Can be changed through the .env file.
AI_BUDGET_USD = float(
    os.getenv("AI_BUDGET_USD", "0.01")
)


def get_ai_budget_status(db: Session) -> dict:
    """
    Calculate accumulated AI spending and remaining budget.
    """

    total_spent = (
        db.query(
            func.coalesce(
                func.sum(AIUsage.estimated_cost_usd),
                0.0
            )
        )
        .filter(AIUsage.call_status == "Success")
        .scalar()
    )

    total_spent = float(total_spent or 0.0)

    remaining_budget = max(
        0.0,
        AI_BUDGET_USD - total_spent
    )

    budget_exceeded = total_spent >= AI_BUDGET_USD

    status = {
        "budget_limit_usd": AI_BUDGET_USD,
        "total_spent_usd": round(total_spent, 10),
        "remaining_budget_usd": round(remaining_budget, 10),
        "budget_exceeded": budget_exceeded,
        "budget_available": not budget_exceeded
    }

    logger.info(
        "AI budget status: spent=$%s, limit=$%s, remaining=$%s",
        status["total_spent_usd"],
        status["budget_limit_usd"],
        status["remaining_budget_usd"]
    )

    return status


def is_ai_budget_available(db: Session) -> bool:
    """
    Return True if the configured AI budget has not been reached.
    """

    budget_status = get_ai_budget_status(db)

    return budget_status["budget_available"]
