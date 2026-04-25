from datetime import datetime
from typing import List, Optional
import json
import os

import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression

# ── AI / pgvector deps (graceful if not yet installed) ─────────────────────────
try:
    import openai
    import psycopg2
    from psycopg2.extras import RealDictCursor
    import httpx
    _AI_DEPS = True
except ImportError:
    _AI_DEPS = False

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

app = FastAPI(title="Tourism AI + Finance ML Service", version="1.0.0")


class FraudTransaction(BaseModel):
    transaction_id: int | None = None
    amount: float = Field(gt=0)
    frequency_per_hour: float = Field(ge=0)
    hour_of_day: int = Field(ge=0, le=23)
    user_history_avg: float = Field(gt=0)


class FraudScoreRequest(BaseModel):
    transactions: List[FraudTransaction]


class RevenuePoint(BaseModel):
    month_index: int = Field(ge=0)
    revenue: float


class RevenueForecastRequest(BaseModel):
    history: List[RevenuePoint] = Field(min_length=3)
    forecast_horizon_months: int = Field(default=1, ge=1, le=24)


class SegmentPoint(BaseModel):
    customer_id: int
    total_spend: float = Field(ge=0)
    bookings_count: float = Field(ge=0)
    avg_order_value: float = Field(ge=0)


class SegmentRequest(BaseModel):
    customers: List[SegmentPoint] = Field(min_length=3)
    clusters: int = Field(default=3, ge=2, le=8)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


@app.post("/fraud/score")
def fraud_score(payload: FraudScoreRequest) -> dict:
    rows = payload.transactions
    features = np.array(
        [[r.amount, r.frequency_per_hour, r.hour_of_day, r.user_history_avg] for r in rows],
        dtype=float,
    )

    contamination = 0.1 if len(rows) >= 10 else max(0.01, min(0.3, 1 / max(len(rows), 1)))
    model = IsolationForest(random_state=42, contamination=contamination)
    model.fit(features)

    raw_scores = -model.score_samples(features)
    min_s = float(np.min(raw_scores))
    max_s = float(np.max(raw_scores))
    norm_scores = np.zeros_like(raw_scores) if np.isclose(max_s, min_s) else (raw_scores - min_s) / (max_s - min_s)

    flags = model.predict(features)
    results = []
    for i, tx in enumerate(rows):
        score = float(np.clip(norm_scores[i], 0.0, 1.0))
        reasons = []
        if tx.amount > tx.user_history_avg * 2:
            reasons.append("amount_spike")
        if tx.frequency_per_hour > 3:
            reasons.append("high_velocity")
        if tx.hour_of_day <= 4:
            reasons.append("odd_hour")
        if flags[i] == -1 and not reasons:
            reasons.append("isolation_forest_outlier")

        results.append(
            {
                "transaction_id": tx.transaction_id,
                "risk_score": round(score, 4),
                "is_blocked": bool(score >= 0.8),
                "flagged_features": reasons,
            }
        )

    return {"model": "IsolationForest", "count": len(results), "results": results}


@app.post("/insights/forecast")
def forecast(payload: RevenueForecastRequest) -> dict:
    history = sorted(payload.history, key=lambda p: p.month_index)
    x = np.array([[p.month_index] for p in history], dtype=float)
    y = np.array([p.revenue for p in history], dtype=float)

    model = LinearRegression()
    model.fit(x, y)

    next_indices = [history[-1].month_index + i for i in range(1, payload.forecast_horizon_months + 1)]
    preds = model.predict(np.array([[i] for i in next_indices], dtype=float))

    fitted = model.predict(x)
    residual_std = float(np.std(y - fitted)) if len(y) > 1 else 0.0

    results = []
    for idx, pred in zip(next_indices, preds):
        results.append(
            {
                "month_index": int(idx),
                "predicted_revenue": round(float(pred), 2),
                "lower_bound": round(float(pred - 1.96 * residual_std), 2),
                "upper_bound": round(float(pred + 1.96 * residual_std), 2),
            }
        )

    return {
        "model": "LinearRegression",
        "slope": float(model.coef_[0]),
        "intercept": float(model.intercept_),
        "forecast": results,
    }


@app.post("/insights/segment")
def segment(payload: SegmentRequest) -> dict:
    customers = payload.customers
    data = np.array(
        [[c.total_spend, c.bookings_count, c.avg_order_value] for c in customers],
        dtype=float,
    )

    k = min(payload.clusters, len(customers))
    model = KMeans(n_clusters=k, n_init=10, random_state=42)
    labels = model.fit_predict(data)

    assignments = []
    for i, customer in enumerate(customers):
        assignments.append({"customer_id": customer.customer_id, "segment": int(labels[i])})

    centers = [
        {
            "segment": i,
            "center": {
                "total_spend": round(float(center[0]), 2),
                "bookings_count": round(float(center[1]), 2),
                "avg_order_value": round(float(center[2]), 2),
            },
        }
        for i, center in enumerate(model.cluster_centers_)
    ]

    return {"model": "KMeans", "clusters": k, "assignments": assignments, "centers": centers}


# ══════════════════════════════════════════════════════════════════════════════
# AI TRAVEL ASSISTANT  (OpenAI GPT-4o-mini + pgvector RAG)
# Required env vars:
#   OPENAI_API_KEY  — OpenAI secret key
#   DATABASE_URL    — PostgreSQL connection string
#                     e.g. postgresql://user:pass@host:port/db?sslmode=require
#   WEATHER_API_KEY — weatherapi.com free-tier key (optional)
# ══════════════════════════════════════════════════════════════════════════════

# ── Pydantic models ────────────────────────────────────────────────────────────

class ConversationTurn(BaseModel):
    role: str          # "user" or "assistant"
    content: str


class AIChatRequest(BaseModel):
    session_id: str = Field(alias="sessionId", min_length=1, max_length=120)
    user_id: Optional[int] = Field(None, alias="userId")
    message: str = Field(min_length=1, max_length=2000)
    conversation_history: List[ConversationTurn] = Field(default=[], alias="conversationHistory")

    model_config = {"populate_by_name": True}


class AIChatResponse(BaseModel):
    text: str
    intent: str
    structured_data: Optional[dict] = Field(None, alias="structuredData")
    quick_actions: List[str] = Field(default=[], alias="quickActions")

    model_config = {"populate_by_name": True}


# ── Database helpers ───────────────────────────────────────────────────────────

def _get_db():
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL environment variable is not set")
    return psycopg2.connect(url, cursor_factory=RealDictCursor)


def _embed(text: str) -> list:
    client = openai.OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    resp = client.embeddings.create(model="text-embedding-3-small", input=text[:8000])
    return resp.data[0].embedding


def rag_search(query: str, limit: int = 4) -> list:
    """Cosine-similarity search on travel_knowledge. Returns [] on any failure."""
    if not _AI_DEPS:
        return []
    try:
        embedding = _embed(query)
        conn = _get_db()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT title, content, metadata,
                           1 - (embedding <=> %s::vector) AS similarity
                    FROM travel_knowledge
                    ORDER BY embedding <=> %s::vector
                    LIMIT %s
                    """,
                    (embedding, embedding, limit),
                )
                return [dict(r) for r in cur.fetchall()]
        finally:
            conn.close()
    except Exception:
        return []


# ── OpenAI tool definitions ────────────────────────────────────────────────────

_AI_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_destinations",
            "description": (
                "Search travel destinations from the database that match the user's "
                "budget, interests, and group type. Always call this before recommending destinations."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "budget_usd": {
                        "type": "number",
                        "description": "Maximum total budget per person in USD",
                    },
                    "interests": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Interests: beach, nature, cultural, adventure, hiking, wildlife",
                    },
                    "duration_days": {
                        "type": "integer",
                        "description": "Trip duration in days",
                    },
                    "group_type": {
                        "type": "string",
                        "enum": ["solo", "couple", "family", "group"],
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_hotels",
            "description": "Search available accommodation packages for a destination",
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string", "description": "City or region name"},
                    "max_price_per_night": {
                        "type": "number",
                        "description": "Maximum price per night in USD",
                    },
                },
                "required": ["destination"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_activities",
            "description": "Get available trips and activities for a destination",
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string", "description": "City or region name"},
                    "activity_type": {
                        "type": "string",
                        "description": "Type: beach, adventure, cultural, nature, wildlife",
                    },
                },
                "required": ["destination"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_itinerary",
            "description": (
                "Generate a detailed day-by-day travel itinerary for the user. "
                "Call this when the user asks for an itinerary or trip plan."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string"},
                    "days": {"type": "integer", "minimum": 1, "maximum": 30},
                    "budget_usd": {"type": "number", "description": "Total budget in USD"},
                    "preferences": {"type": "string", "description": "User preferences"},
                    "group_type": {
                        "type": "string",
                        "description": "solo, couple, family, or group",
                    },
                },
                "required": ["destination", "days"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get current weather for a destination",
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string"},
                    "month": {
                        "type": "string",
                        "description": "Month name for seasonal context",
                    },
                },
                "required": ["destination"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_travel_info",
            "description": (
                "Get travel information: visa requirements, safety, costs, "
                "best time to visit, currency, health tips"
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string"},
                    "topic": {
                        "type": "string",
                        "description": "visa | safety | costs | best_time | local_tips | currency | health",
                    },
                },
                "required": ["destination"],
            },
        },
    },
]


# ── Tool handlers ──────────────────────────────────────────────────────────────

def _tool_search_destinations(args: dict) -> dict:
    budget = args.get("budget_usd", 9999)
    duration = args.get("duration_days")
    try:
        conn = _get_db()
        try:
            with conn.cursor() as cur:
                conditions = ["t.status = 'ACTIVE'"]
                params: list = []
                if budget:
                    conditions.append("t.price <= %s")
                    params.append(float(budget))
                if duration:
                    conditions.append("t.duration_days <= %s")
                    params.append(int(duration) + 2)
                where = " AND ".join(conditions)
                cur.execute(
                    f"""
                    SELECT t.trip_id, t.trip_name, t.description, t.location,
                           t.duration_days, t.price, t.difficulty, t.image_url,
                           tc.category_name AS category
                    FROM trips t
                    LEFT JOIN trip_categories tc ON t.category_id = tc.category_id
                    WHERE {where}
                    ORDER BY t.price ASC
                    LIMIT 6
                    """,
                    params,
                )
                rows = cur.fetchall()
                return {"destinations": [dict(r) for r in rows], "count": len(rows)}
        finally:
            conn.close()
    except Exception as exc:
        return {"destinations": [], "error": str(exc)}


def _tool_search_hotels(args: dict) -> dict:
    destination = args.get("destination", "")
    max_price = args.get("max_price_per_night", 9999)
    try:
        conn = _get_db()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT package_id, package_name, description,
                           base_price, duration, image_url
                    FROM tour_packages
                    WHERE status = 'ACTIVE'
                      AND base_price <= %s
                      AND (package_name ILIKE %s OR description ILIKE %s)
                    ORDER BY base_price ASC
                    LIMIT 5
                    """,
                    (float(max_price) * 30, f"%{destination}%", f"%{destination}%"),
                )
                rows = cur.fetchall()
                if not rows:
                    # Fallback: top affordable packages regardless of destination
                    cur.execute(
                        """
                        SELECT package_id, package_name, description,
                               base_price, duration, image_url
                        FROM tour_packages
                        WHERE status = 'ACTIVE' AND base_price <= %s
                        ORDER BY base_price ASC LIMIT 5
                        """,
                        (float(max_price) * 30,),
                    )
                    rows = cur.fetchall()
                return {"hotels": [dict(r) for r in rows], "count": len(rows)}
        finally:
            conn.close()
    except Exception as exc:
        return {"hotels": [], "error": str(exc)}


def _tool_get_activities(args: dict) -> dict:
    destination = args.get("destination", "")
    activity_type = args.get("activity_type", "")
    try:
        conn = _get_db()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT t.trip_id, t.trip_name, t.description, t.location,
                           t.duration_days, t.price, t.difficulty,
                           tc.category_name AS category
                    FROM trips t
                    LEFT JOIN trip_categories tc ON t.category_id = tc.category_id
                    WHERE t.status = 'ACTIVE'
                      AND (
                          t.location ILIKE %s OR t.trip_name ILIKE %s
                          OR tc.category_name ILIKE %s OR t.description ILIKE %s
                      )
                    ORDER BY t.price ASC
                    LIMIT 8
                    """,
                    (
                        f"%{destination}%",
                        f"%{destination}%",
                        f"%{activity_type}%",
                        f"%{activity_type}%",
                    ),
                )
                rows = cur.fetchall()
                return {"activities": [dict(r) for r in rows], "count": len(rows)}
        finally:
            conn.close()
    except Exception as exc:
        return {"activities": [], "error": str(exc)}


def _tool_generate_itinerary(args: dict) -> dict:
    destination = args.get("destination", "the destination")
    days = int(args.get("days", 3))
    budget_usd = args.get("budget_usd", 500)
    preferences = args.get("preferences", "")
    group_type = args.get("group_type", "solo")

    # Ground the itinerary with real activities from DB
    activities_result = _tool_get_activities({"destination": destination})
    activity_names = [
        a.get("trip_name", "") for a in activities_result.get("activities", [])
    ]
    activity_context = (
        ", ".join(activity_names[:8]) if activity_names else "local sightseeing"
    )

    prompt = f"""Create a detailed {days}-day travel itinerary for {destination}.
Traveler: {group_type}. Budget: USD {budget_usd} total.
Preferences: {preferences or "general sightseeing"}.
Activities available in our system: {activity_context}

Return ONLY valid JSON matching this exact structure (no markdown):
{{
  "destination": "{destination}",
  "days": {days},
  "budget_usd": {budget_usd},
  "estimated_cost_usd": <number>,
  "itinerary": [
    {{
      "day": 1,
      "title": "Day title",
      "morning": "morning activity",
      "afternoon": "afternoon activity",
      "evening": "evening plan",
      "accommodation": "accommodation suggestion",
      "estimated_day_cost": <number>
    }}
  ],
  "travel_tips": ["tip1", "tip2"],
  "best_time_to_visit": "...",
  "transportation": "..."
}}"""

    try:
        client = openai.OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        resp = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
            max_tokens=1500,
        )
        return json.loads(resp.choices[0].message.content)
    except Exception as exc:
        return {
            "destination": destination,
            "days": days,
            "itinerary": [],
            "error": str(exc),
        }


def _tool_get_weather(args: dict) -> dict:
    destination = args.get("destination", "")
    month = args.get("month", "")
    api_key = os.getenv("WEATHER_API_KEY")
    if not api_key:
        return {
            "destination": destination,
            "month": month,
            "note": "Weather API key not configured. Add WEATHER_API_KEY env var.",
        }
    try:
        resp = httpx.get(
            "http://api.weatherapi.com/v1/current.json",
            params={"key": api_key, "q": destination, "aqi": "no"},
            timeout=8.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            loc = data.get("location", {})
            cur = data.get("current", {})
            return {
                "destination": loc.get("name", destination),
                "country": loc.get("country", ""),
                "temp_c": cur.get("temp_c"),
                "temp_f": cur.get("temp_f"),
                "condition": cur.get("condition", {}).get("text", ""),
                "humidity": cur.get("humidity"),
                "wind_kph": cur.get("wind_kph"),
                "month_context": month,
            }
        return {
            "destination": destination,
            "note": f"Weather service returned HTTP {resp.status_code}",
        }
    except Exception as exc:
        return {"destination": destination, "note": f"Weather unavailable: {exc}"}


def _tool_get_travel_info(args: dict) -> dict:
    destination = args.get("destination", "")
    topic = args.get("topic", "general")
    results = rag_search(f"{destination} {topic} travel", limit=4)
    if results:
        return {
            "destination": destination,
            "topic": topic,
            "knowledge_base": results,
            "source": "rag",
        }
    return {
        "destination": destination,
        "topic": topic,
        "note": "No specific knowledge base entry. Use general training knowledge.",
        "source": "general",
    }


# ── Tool dispatcher ────────────────────────────────────────────────────────────

_TOOL_HANDLERS = {
    "search_destinations": _tool_search_destinations,
    "search_hotels": _tool_search_hotels,
    "get_activities": _tool_get_activities,
    "generate_itinerary": _tool_generate_itinerary,
    "get_weather": _tool_get_weather,
    "get_travel_info": _tool_get_travel_info,
}


def _dispatch(name: str, args: dict) -> str:
    handler = _TOOL_HANDLERS.get(name)
    if handler:
        return json.dumps(handler(args), default=str)
    return json.dumps({"error": f"Unknown tool: {name}"})


# ── User preferences ───────────────────────────────────────────────────────────

def _load_prefs(user_id: int) -> dict:
    try:
        conn = _get_db()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT preferences FROM user_ai_preferences WHERE user_id = %s",
                    (user_id,),
                )
                row = cur.fetchone()
                return dict(row["preferences"]) if row else {}
        finally:
            conn.close()
    except Exception:
        return {}


def _save_prefs(user_id: int, prefs: dict) -> None:
    try:
        conn = _get_db()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO user_ai_preferences (user_id, preferences, updated_at)
                    VALUES (%s, %s, NOW())
                    ON CONFLICT (user_id) DO UPDATE
                        SET preferences = %s, updated_at = NOW()
                    """,
                    (user_id, json.dumps(prefs), json.dumps(prefs)),
                )
            conn.commit()
        finally:
            conn.close()
    except Exception:
        pass


# ── System prompt ──────────────────────────────────────────────────────────────

_SYSTEM = """You are an expert AI travel assistant for a Sri Lanka travel and tourism platform.

Your capabilities:
- Recommend destinations, hotels, and activities based on user preferences
- Generate detailed day-by-day itineraries using the generate_itinerary tool
- Answer questions about visa, weather, safety, costs, and best time to visit
- Guide users through the booking process
- Personalize recommendations based on past conversation preferences

Rules:
- Always call search_destinations before recommending any specific destinations
- Only recommend places that appear in the database search results
- If budget or trip duration is unclear, ask a clarifying question before calling tools
- Provide cost estimates in USD
- Be friendly, concise, and helpful
- For weather questions always call get_weather
- For visa/safety/travel info always call get_travel_info
{user_prefs_section}{rag_section}
Today's date: {today}
"""


def _intent_from_tool(tool_name: Optional[str], message: str) -> str:
    mapping = {
        "generate_itinerary": "ITINERARY",
        "search_destinations": "TRIP_RECOMMENDATION",
        "get_activities": "TRIP_RECOMMENDATION",
        "search_hotels": "HOTEL_RECOMMENDATION",
        "get_weather": "WEATHER",
        "get_travel_info": "TRAVEL_INFO",
    }
    if tool_name and tool_name in mapping:
        return mapping[tool_name]
    msg = message.lower()
    if any(w in msg for w in ["book", "booking", "reservation"]):
        return "BOOKING_HELP"
    if any(w in msg for w in ["complain", "complaint", "issue", "refund"]):
        return "COMPLAINT"
    return "FAQ"


def _quick_actions(intent: str) -> List[str]:
    return {
        "ITINERARY": [
            "Adjust the budget",
            "Show me hotels",
            "Book this trip",
            "Change trip duration",
        ],
        "TRIP_RECOMMENDATION": [
            "Plan a 3-day itinerary",
            "Tell me about hotels",
            "Check the weather",
            "What activities are available?",
        ],
        "HOTEL_RECOMMENDATION": [
            "Show cheapest option",
            "What's included?",
            "Book this hotel",
        ],
        "WEATHER": [
            "Best time to visit?",
            "What should I pack?",
            "Recommend a trip for this weather",
        ],
        "TRAVEL_INFO": [
            "What's the visa cost?",
            "Is it safe to travel?",
            "What's the local currency?",
        ],
        "BOOKING_HELP": ["How do I pay?", "Can I cancel?", "Contact support"],
        "COMPLAINT": ["View my tickets", "Talk to support", "Raise a complaint"],
        "FAQ": ["Recommend me a trip", "Help with booking", "Weather and visa info"],
    }.get(intent, ["Recommend me a trip", "Help with booking", "Weather and visa info"])


# ── /ai/chat endpoint ──────────────────────────────────────────────────────────

@app.post("/ai/chat", response_model=AIChatResponse)
def ai_chat(request: AIChatRequest) -> AIChatResponse:
    """AI-powered travel assistant using OpenAI GPT-4o-mini + function calling."""

    _unavailable = AIChatResponse(
        text=(
            "AI assistant is temporarily unavailable. "
            "I can still help with trip recommendations, booking guidance, and travel FAQs."
        ),
        intent="FAQ",
        structured_data=None,
        quick_actions=["Recommend me a trip", "Help with booking", "Travel info"],
    )

    if not _AI_DEPS:
        return _unavailable

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        return _unavailable

    # ── Load user context ──────────────────────────────────────────────────────
    user_prefs: dict = {}
    if request.user_id:
        user_prefs = _load_prefs(request.user_id)

    # ── RAG context ────────────────────────────────────────────────────────────
    rag_hits = rag_search(request.message, limit=3)
    rag_section = ""
    if rag_hits:
        lines = [f"- {h['title']}: {h['content'][:300]}" for h in rag_hits]
        rag_section = "\n\nRelevant knowledge base:\n" + "\n".join(lines)

    prefs_section = ""
    if user_prefs:
        prefs_section = f"\n\nUser preferences from past sessions: {json.dumps(user_prefs)}"

    system_prompt = _SYSTEM.format(
        user_prefs_section=prefs_section,
        rag_section=rag_section,
        today=datetime.utcnow().strftime("%Y-%m-%d"),
    )

    # ── Build messages (last 10 turns) ─────────────────────────────────────────
    messages: list = [{"role": "system", "content": system_prompt}]
    for turn in request.conversation_history[-10:]:
        messages.append({"role": turn.role, "content": turn.content})
    messages.append({"role": "user", "content": request.message})

    client = openai.OpenAI(api_key=api_key)

    # ── Function-calling loop (max 5 rounds) ───────────────────────────────────
    structured_data: Optional[dict] = None
    last_tool: Optional[str] = None

    for _ in range(5):
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=messages,
            tools=_AI_TOOLS,
            tool_choice="auto",
            max_tokens=1200,
            temperature=0.7,
        )
        choice = response.choices[0]
        msg = choice.message

        if choice.finish_reason == "tool_calls" and msg.tool_calls:
            messages.append(msg)
            for tc in msg.tool_calls:
                last_tool = tc.function.name
                args = json.loads(tc.function.arguments)
                result_str = _dispatch(last_tool, args)
                parsed = json.loads(result_str)

                # Cache structured data for frontend card rendering
                if last_tool == "generate_itinerary" and "itinerary" in parsed:
                    structured_data = {"type": "itinerary", "data": parsed}
                elif last_tool == "search_destinations" and parsed.get("destinations"):
                    structured_data = {"type": "destinations", "data": parsed["destinations"]}
                elif last_tool == "search_hotels" and parsed.get("hotels"):
                    structured_data = {"type": "hotels", "data": parsed["hotels"]}

                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "content": result_str,
                    }
                )
        else:
            # ── Final response ─────────────────────────────────────────────────
            final_text = (
                msg.content
                or "I can help you plan your perfect Sri Lanka trip. What destination interests you?"
            )
            intent = _intent_from_tool(last_tool, request.message)

            # Best-effort preference extraction after itinerary/destination searches
            if request.user_id and last_tool in ("search_destinations", "generate_itinerary"):
                try:
                    pref_resp = client.chat.completions.create(
                        model="gpt-4o-mini",
                        messages=[
                            {
                                "role": "user",
                                "content": (
                                    f'Extract user travel preferences from: "{request.message}"\n'
                                    'Return only JSON: {"interests":[],"budget_range":"",'
                                    '"preferred_group_type":"","preferred_destinations":[]}'
                                ),
                            }
                        ],
                        response_format={"type": "json_object"},
                        max_tokens=200,
                    )
                    new_prefs = json.loads(pref_resp.choices[0].message.content)
                    merged = {**user_prefs, **{k: v for k, v in new_prefs.items() if v}}
                    _save_prefs(request.user_id, merged)
                except Exception:
                    pass

            return AIChatResponse(
                text=final_text,
                intent=intent,
                structured_data=structured_data,
                quick_actions=_quick_actions(intent),
            )

    return AIChatResponse(
        text="I had trouble processing that request. Please try rephrasing.",
        intent="FAQ",
        structured_data=None,
        quick_actions=["Try a different question", "Help with booking", "Contact support"],
    )
