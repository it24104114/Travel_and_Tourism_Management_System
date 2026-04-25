"""
seed_knowledge.py — Populate travel_knowledge table with Sri Lanka travel info
for the RAG-powered AI travel assistant.

Usage:
    set OPENAI_API_KEY=sk-...
    set DATABASE_URL=postgresql://user:pass@host:port/db?sslmode=require
    python seed_knowledge.py
"""
import json
import os
import sys
import time

try:
    import openai
    import psycopg2
    from psycopg2.extras import execute_values
except ImportError:
    print("Missing dependencies. Run:  pip install openai psycopg2-binary")
    sys.exit(1)

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# ── Knowledge articles ─────────────────────────────────────────────────────────

KNOWLEDGE = [
    # ── Destinations ────────────────────────────────────────────────────────────
    {
        "title": "Sigiriya Rock Fortress",
        "content": (
            "Sigiriya is a UNESCO World Heritage Site in the Matale District of Sri Lanka. "
            "A massive granite rock plateau rising 200 m above the surrounding plains, "
            "it hosts the ruins of an ancient palace built by King Kashyapa (477–495 AD). "
            "Visitors climb ~1200 steps to reach the summit with panoramic views of forest and paddy fields. "
            "The famous 'Mirror Wall' and ancient frescoes of celestial maidens are highlights. "
            "Best visited in the morning to avoid heat. Entry fee ~USD 30 for foreign tourists. "
            "Nearest town is Dambulla, 20 km away. Ideal for: cultural, history, photography."
        ),
        "metadata": {"category": "destination", "location": "Matale District", "type": "cultural"},
    },
    {
        "title": "Ella — Hill Country Paradise",
        "content": (
            "Ella is a small town in the Badulla District nestled in the tea-covered hills of Sri Lanka's "
            "central highlands at ~1000 m elevation. Famous for the Nine Arch Bridge (iconic colonial railway viaduct), "
            "Little Adam's Peak hike (2–3 hrs, easy), Ella Rock hike (4–5 hrs, moderate), and lush tea plantations. "
            "Average temperature 18–25°C year-round. Popular among backpackers and couples. "
            "Travel by scenic train from Kandy or Colombo — one of the world's most scenic rail journeys. "
            "Budget accommodation from USD 15/night; mid-range USD 40–80/night. "
            "Ideal for: nature, hiking, photography, relaxation, couples."
        ),
        "metadata": {"category": "destination", "location": "Badulla District", "type": "nature"},
    },
    {
        "title": "Mirissa Beach — South Coast Gem",
        "content": (
            "Mirissa is a small beach town on Sri Lanka's south coast, famous for its crescent-shaped beach, "
            "whale watching (blue whales and sperm whales, Nov–Apr), and relaxed nightlife. "
            "The beach is about 800 m long, ideal for swimming and surfing. "
            "Parrot Rock is a short swim or wade to a rocky outcrop with great views. "
            "Whale watching tours depart early morning (5–6 AM), cost USD 35–50/person. "
            "Budget guesthouses from USD 15/night; boutique resorts USD 80–200/night. "
            "Best season: November to April (south-west monsoon avoids this coast). "
            "Ideal for: beach, couples, families, whale watching."
        ),
        "metadata": {"category": "destination", "location": "Matara District", "type": "beach"},
    },
    {
        "title": "Horton Plains National Park",
        "content": (
            "Horton Plains is a UNESCO World Heritage Site located at 2100–2300 m elevation in the central highlands. "
            "Famous for World's End — a sheer cliff with an 870 m drop offering spectacular views (best before 9 AM when clouds roll in). "
            "Baker's Falls is a 20 m waterfall along the circular walking trail (~9.5 km round trip). "
            "The park is home to sambar deer, leopard, purple-faced langur monkeys, and rare birds. "
            "Entry fee ~USD 23 for foreign tourists. Nearest town is Nuwara Eliya (32 km). "
            "Best season: January to April. "
            "Ideal for: nature, hiking, wildlife, photography, adventure."
        ),
        "metadata": {"category": "destination", "location": "Nuwara Eliya District", "type": "nature"},
    },
    {
        "title": "Hikkaduwa Reef Beach",
        "content": (
            "Hikkaduwa is a coastal town on Sri Lanka's south-west coast, 100 km south of Colombo. "
            "Famous for its coral reef (accessible by glass-bottom boat or snorkeling), sea turtles, and surf breaks. "
            "The main beach road has restaurants, surf schools, and guesthouses. "
            "Surfing is best June–September; snorkeling is best November–April. "
            "Turtle hatcheries nearby for conservation experiences. "
            "Budget guesthouses from USD 10/night; mid-range hotels USD 40–90/night. "
            "Easy day trip from Colombo (2 hrs by train). "
            "Ideal for: beach, snorkeling, surfing, wildlife, budget travel."
        ),
        "metadata": {"category": "destination", "location": "Galle District", "type": "beach"},
    },
    {
        "title": "Kandy — Cultural Capital",
        "content": (
            "Kandy is the cultural capital of Sri Lanka and a UNESCO World Heritage city, "
            "situated in the central hills at 500 m elevation, 115 km from Colombo. "
            "The Temple of the Tooth Relic (Sri Dalada Maligawa) is the most sacred Buddhist temple in Sri Lanka. "
            "The annual Esala Perahera festival (July/August) features spectacular elephant processions. "
            "The Kandy Lake and Royal Botanical Gardens at Peradeniya (6 km away) are nearby attractions. "
            "Train journey from Colombo takes 2.5–3 hrs; one of the most scenic in Asia from Ella. "
            "Mid-range hotels USD 40–100/night. "
            "Ideal for: cultural, history, families, religious tourism."
        ),
        "metadata": {"category": "destination", "location": "Kandy District", "type": "cultural"},
    },
    {
        "title": "Yala National Park — Wildlife Safari",
        "content": (
            "Yala National Park is Sri Lanka's most famous national park, located in the south-east. "
            "It has the world's highest density of leopards per square kilometer. "
            "Other wildlife: elephants, sloth bears, crocodiles, spotted deer, peacocks, and 200+ bird species. "
            "Safari jeep tours depart at dawn (5:30–6 AM) and dusk (2:30–3 PM), lasting 3–4 hours. "
            "Cost: entry fee USD 25 + vehicle USD 30 + tracker ~USD 10. "
            "Best season: February to July (park closes in September for maintenance). "
            "Nearest town: Tissamaharama (12 km). "
            "Ideal for: wildlife, photography, adventure, families."
        ),
        "metadata": {"category": "destination", "location": "Southern Province", "type": "wildlife"},
    },
    {
        "title": "Galle Fort — Colonial Heritage",
        "content": (
            "Galle Fort is a UNESCO World Heritage Site, a 16th-century Dutch colonial fortification "
            "on the south-west tip of Sri Lanka. "
            "Inside the fort walls are cobblestone streets, colonial-era buildings, boutique hotels, "
            "art galleries, cafes, and the oldest lighthouse in Asia (built 1848). "
            "The ramparts offer stunning sunset views over the Indian Ocean. "
            "Galle is 125 km south of Colombo (2 hrs by expressway or train). "
            "Boutique hotels inside the fort: USD 80–300/night. Budget options outside: USD 25–60/night. "
            "Best visited year-round; avoid south-west monsoon May–September. "
            "Ideal for: cultural, history, couples, photography, luxury."
        ),
        "metadata": {"category": "destination", "location": "Galle District", "type": "cultural"},
    },
    {
        "title": "Nuwara Eliya — Little England",
        "content": (
            "Nuwara Eliya is Sri Lanka's highest town at 1868 m, nicknamed 'Little England' for its "
            "British colonial architecture, golf courses, and cool climate (10–18°C year-round). "
            "Famous for tea estates — visit Pedro or Mackwoods factory for tours. "
            "Gregory Lake offers boat rides and horse riding. "
            "Strawberry farms sell fresh produce roadside. "
            "The scenic train from Kandy passes through tea country — book in advance. "
            "Best season: January–March (post-monsoon clarity). Foggy June–September. "
            "Mid-range hotels USD 35–80/night; colonial bungalows USD 100–250/night. "
            "Ideal for: nature, tea tourism, couples, relaxation, photography."
        ),
        "metadata": {"category": "destination", "location": "Nuwara Eliya District", "type": "nature"},
    },
    {
        "title": "Colombo — Vibrant Capital City",
        "content": (
            "Colombo is Sri Lanka's commercial capital and largest city, offering a mix of "
            "colonial architecture, modern malls, street food, and ocean views. "
            "Key areas: Pettah (bazaar district), Fort (colonial CBD), Galle Face Green (oceanfront promenade), "
            "Colombo 7/Cinnamon Gardens (upscale dining and embassies). "
            "National Museum, Gangaramaya Temple, and BMICH are must-visit landmarks. "
            "Excellent food scene — kottu roti, hoppers, seafood. "
            "Budget guesthouses: USD 15–30/night; luxury hotels: USD 100–400/night. "
            "Best as a transit point or for 1–2 day city exploration. "
            "Ideal for: city break, food, shopping, nightlife, culture."
        ),
        "metadata": {"category": "destination", "location": "Western Province", "type": "city"},
    },

    # ── Travel information ───────────────────────────────────────────────────────
    {
        "title": "Sri Lanka Visa Requirements",
        "content": (
            "Most nationalities require an Electronic Travel Authorisation (ETA) to enter Sri Lanka. "
            "The ETA costs USD 20–35 per person and is valid for 30 days (extendable to 6 months). "
            "Apply online at eta.gov.lk at least 2–3 days before travel. "
            "Citizens of Singapore, Maldives, and several other SAARC nations may be exempt. "
            "Passport must be valid for at least 6 months beyond your travel dates. "
            "On arrival, visitors may need to show proof of accommodation and return ticket. "
            "Visa on arrival is also available but pre-applying online is strongly recommended. "
            "Free ETA was available in 2023–2024 as a promotional policy — check current status before travelling."
        ),
        "metadata": {"category": "travel_info", "topic": "visa"},
    },
    {
        "title": "Sri Lanka Travel Budget Guide",
        "content": (
            "Budget travel: USD 25–40/day (hostel dorms, local food, buses/trains). "
            "Mid-range: USD 60–120/day (guesthouse or 3-star hotel, tuk-tuks, some tours). "
            "Luxury: USD 200+/day (5-star resorts, private drivers, fine dining). "
            "Transport: train journey Colombo–Ella ~USD 2–5; tuk-tuk rates ~USD 0.5/km; "
            "private car hire ~USD 60–80/day with driver. "
            "Food: local rice-and-curry meal USD 1.50–3; restaurant meal USD 5–15. "
            "Popular tours: Sigiriya entry USD 30, Yala safari USD 60–80, whale watching USD 35–50. "
            "Total 7-day mid-range budget (excluding flights): USD 400–700/person."
        ),
        "metadata": {"category": "travel_info", "topic": "costs"},
    },
    {
        "title": "Best Time to Visit Sri Lanka",
        "content": (
            "Sri Lanka has two distinct monsoon seasons affecting different coasts. "
            "South-west coast (Colombo, Galle, Mirissa, Hikkaduwa): Best December to March. Monsoon May–September. "
            "East coast (Arugam Bay, Trincomalee, Nilaveli): Best May to September. Monsoon November–January. "
            "Hill Country (Kandy, Ella, Nuwara Eliya): Best January to April; misty June–September. "
            "North (Jaffna, Anuradhapura): Best January to April; very hot May–September. "
            "Peak tourist season: December to March (south-west coast is perfect). "
            "Shoulder season: April and October–November offer good weather at lower prices. "
            "Whale watching (blue whales): November to April off Mirissa."
        ),
        "metadata": {"category": "travel_info", "topic": "best_time"},
    },
    {
        "title": "Sri Lanka Travel Safety & Health",
        "content": (
            "Sri Lanka is generally safe for tourists. Petty theft exists in busy areas — keep valuables secure. "
            "Health: no mandatory vaccinations, but Hepatitis A/B, Typhoid, and Rabies vaccines are recommended. "
            "Tap water is not safe to drink — use bottled or filtered water. "
            "Sun protection is essential; UV levels are extreme year-round. "
            "Mosquito repellent needed — dengue fever risk exists. "
            "Emergency numbers: Police 119, Ambulance 110, Tourist Police 1912. "
            "Travel insurance strongly recommended. "
            "Road safety: traffic drives on the left; roads can be chaotic in Colombo. "
            "Political situation is generally stable as of 2024–2026 following 2022 economic recovery."
        ),
        "metadata": {"category": "travel_info", "topic": "safety"},
    },
    {
        "title": "Sri Lanka Currency and Payments",
        "content": (
            "Currency: Sri Lankan Rupee (LKR). As of 2025, approx 300–320 LKR = 1 USD. "
            "ATMs are widely available in Colombo and major towns; rare in rural areas. "
            "Credit cards accepted in most hotels, restaurants, and tourist sites. "
            "Visa and Mastercard are most widely accepted; Amex less so. "
            "Exchange offices at Colombo airport offer competitive rates; avoid hotel exchanges. "
            "Carry some cash for tuk-tuks, local eateries, and small guesthouses. "
            "US dollars and Euros are accepted at many tourist establishments. "
            "Tipping: 10% at restaurants (if no service charge); USD 2–5 per day for drivers/guides."
        ),
        "metadata": {"category": "travel_info", "topic": "currency"},
    },
]


def embed_texts(texts: list[str], client: openai.OpenAI) -> list[list[float]]:
    """Batch embed texts with retry on rate limit."""
    embeddings = []
    batch_size = 10
    for i in range(0, len(texts), batch_size):
        batch = texts[i: i + batch_size]
        while True:
            try:
                resp = client.embeddings.create(
                    model="text-embedding-3-small",
                    input=batch,
                )
                embeddings.extend([e.embedding for e in resp.data])
                break
            except openai.RateLimitError:
                print("  Rate limit hit — waiting 20 s …")
                time.sleep(20)
            except Exception as exc:
                print(f"  Embedding error: {exc}")
                raise
        time.sleep(0.3)  # gentle pacing
    return embeddings


def main():
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        print("ERROR: OPENAI_API_KEY environment variable not set.")
        sys.exit(1)

    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("ERROR: DATABASE_URL environment variable not set.")
        sys.exit(1)

    print(f"Connecting to database …")
    conn = psycopg2.connect(db_url)
    conn.autocommit = False

    print(f"Embedding {len(KNOWLEDGE)} knowledge articles …")
    client = openai.OpenAI(api_key=api_key)
    texts = [f"{k['title']}. {k['content']}" for k in KNOWLEDGE]
    embeddings = embed_texts(texts, client)

    print("Inserting into travel_knowledge …")
    with conn.cursor() as cur:
        # Clear existing data (idempotent re-seed)
        cur.execute("DELETE FROM travel_knowledge")

        rows = [
            (
                KNOWLEDGE[i]["title"],
                KNOWLEDGE[i]["content"],
                embeddings[i],
                json.dumps(KNOWLEDGE[i]["metadata"]),
            )
            for i in range(len(KNOWLEDGE))
        ]

        execute_values(
            cur,
            """
            INSERT INTO travel_knowledge (title, content, embedding, metadata)
            VALUES %s
            """,
            rows,
            template="(%s, %s, %s::vector, %s::jsonb)",
        )

    conn.commit()
    conn.close()
    print(f"Done. {len(KNOWLEDGE)} knowledge articles seeded successfully.")


if __name__ == "__main__":
    main()
