
"""
AI provider cost estimation service.

Rates are USD per 1 million tokens.
These are configurable reference rates, not live billing data.
"""

import logging

logger = logging.getLogger(__name__)

PRICING = {
    "gemini-3.5-flash-lite": {
        "input": 0.30,
        "output": 2.50
    },
    "openai/gpt-oss-20b": {
        "input": 0.075,
        "output": 0.30
    },
    "qwen2.5:1.5b": {
        "input": 0.0,
        "output": 0.0
    }
}


def estimate_ai_cost(
    provider: str,
    model_name: str,
    prompt_tokens: int | None,
    completion_tokens: int | None
) -> float | None:
    """
    Calculate estimated AI API cost in USD.

    Returns None when token usage or model pricing is unavailable.
    """

    if prompt_tokens is None and completion_tokens is None:
        return None

    provider = provider.strip().lower()
    model_name = model_name.strip().lower()

    pricing = PRICING.get(model_name)

    if pricing is None:
        logger.warning(
            "No pricing configured for provider=%s model=%s",
            provider,
            model_name
        )
        return None

    input_tokens = prompt_tokens or 0
    output_tokens = completion_tokens or 0

    input_cost = (
        input_tokens * pricing["input"] / 1_000_000
    )

    output_cost = (
        output_tokens * pricing["output"] / 1_000_000
    )

    total_cost = input_cost + output_cost

    return round(total_cost, 10)
