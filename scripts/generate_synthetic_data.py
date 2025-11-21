"""LLM-powered synthetic conversation generator for RainyDayFriend."""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import random
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, Iterable, List, Sequence
from uuid import uuid4

try:
    from dotenv import load_dotenv
except ImportError as exc:
    raise SystemExit("python-dotenv is required. Install it with `pip install python-dotenv`.") from exc

try:
    from openai import OpenAI
except ImportError as exc:
    raise SystemExit("openai is required. Install it with `pip install openai`.") from exc

try:
    from tqdm import tqdm
except ImportError as exc:
    raise SystemExit("tqdm is required. Install it with `pip install tqdm`.") from exc

from synthetic_catalog import load_sections
from synthetic_sampler import SamplerConfig, sample_scenario


BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
DEFAULT_OUTPUT = BASE_DIR / "server" / "data" / "conversations.json"
ADDRESS_FILE = DATA_DIR / "seattle_addresses.json"
TITLE_FILES = ["title22.json", "title23.json"]

NEIGHBORHOOD_COORDS = {
    "Capitol Hill": {"lat": 47.6155, "lon": -122.3207},
    "Ballard": {"lat": 47.6684, "lon": -122.3826},
    "Fremont": {"lat": 47.6512, "lon": -122.3503},
    "Queen Anne": {"lat": 47.6343, "lon": -122.3565},
    "Wallingford": {"lat": 47.6612, "lon": -122.3339},
    "University District": {"lat": 47.6613, "lon": -122.3134},
    "Green Lake": {"lat": 47.6802, "lon": -122.3349},
    "West Seattle": {"lat": 47.5594, "lon": -122.3867},
    "Beacon Hill": {"lat": 47.5790, "lon": -122.3117},
    "Magnolia": {"lat": 47.6396, "lon": -122.3998},
}


@dataclass
class GeneratorConfig:
    model: str
    count: int
    titles: List[int]
    include_tags: List[str]
    exclude_tags: List[str]
    shapes: List[str]
    min_turns: int
    max_turns: int
    max_context: int
    misunderstanding_chance: float
    support_range: tuple[int, int]
    batch_size: int
    dry_run: bool
    sleep: float
    checkpoint_path: Path | None


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate synthetic conversations grounded in SMC Titles 22 & 23.")
    parser.add_argument("--count", type=int, default=40, help="Number of conversations to generate.")
    parser.add_argument("--model", default=os.getenv("OPENAI_MODEL", "gpt-4o-mini"), help="OpenAI chat model.")
    parser.add_argument("--titles", nargs="*", type=int, default=[22, 23], help="SMC title numbers to sample from.")
    parser.add_argument("--include-tags", nargs="*", default=[], help="Only use sections with these tags.")
    parser.add_argument("--exclude-tags", nargs="*", default=[], help="Skip sections with these tags.")
    parser.add_argument("--shapes", nargs="*", default=["qa", "misunderstanding", "escalation"], help="Conversation shapes to sample.")
    parser.add_argument("--min-turns", type=int, default=2, help="Minimum turns (user+assistant counts as two).")
    parser.add_argument("--max-turns", type=int, default=4, help="Maximum turns per conversation.")
    parser.add_argument("--max-context", type=int, default=int(os.getenv("SYNTHETIC_CONTEXT_SECTIONS", "4")), help="Max sections of context to inject.")
    parser.add_argument("--misunderstanding", type=float, default=0.35, help="Base chance of adding a misunderstanding arc.")
    parser.add_argument("--support-range", nargs=2, type=int, default=[1, 2], help="Range of supporting sections per conversation.")
    parser.add_argument("--batch-size", type=int, default=5, help="Parallel conversations to run at once.")
    parser.add_argument("--sleep", type=float, default=0.0, help="Seconds to sleep between batches for rate limiting.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Destination JSON file.")
    parser.add_argument("--env", type=Path, default=BASE_DIR / "server" / ".env", help="Path to env file with OPENAI_API_KEY.")
    parser.add_argument("--checkpoint-path", type=Path, default=None, help="Optional path for incremental checkpoint writes.")
    parser.add_argument("--dry-run", action="store_true", help="Skip OpenAI calls and stub responses.")
    return parser.parse_args()


def load_addresses(file_path: Path) -> List[Dict]:
    with file_path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def jitter_coords(address_record: Dict) -> Dict:
    base = NEIGHBORHOOD_COORDS.get(address_record["neighborhood"])
    if not base:
        return {
            "lat": 47.6062 + (random.random() - 0.5) * 0.05,
            "lon": -122.3321 + (random.random() - 0.5) * 0.05,
        }
    return {
        "lat": round(base["lat"] + (random.random() - 0.5) * 0.01, 6),
        "lon": round(base["lon"] + (random.random() - 0.5) * 0.01, 6),
    }


def synthesize_property_data(address_record: Dict) -> Dict:
    neighborhood = address_record["neighborhood"]
    zoning_map = {
        "Capitol Hill": "LR1",
        "Ballard": "SF 5000",
        "Fremont": "SF 5000",
        "Queen Anne": "LR2",
        "Wallingford": "SF 5000",
        "University District": "MR",
        "Green Lake": "SF 5000",
        "West Seattle": "NR3",
        "Beacon Hill": "SF 5000",
        "Magnolia": "SF 7200",
    }
    lot_sizes = [3600, 4000, 4500, 5000, 5400, 6000, 7200]
    lot_sqft = random.choice(lot_sizes)

    return {
        "address": address_record["full"],
        "parcelNumber": f"SYN-{random.randint(0, 999_999):06d}",
        "lotSizeSqFt": lot_sqft,
        "lotSizeAcres": round(lot_sqft / 43560, 3),
        "zoneClassification": zoning_map.get(neighborhood, "SF 5000"),
        "propertyType": "Single Family Residential",
        "jurisdiction": "SEATTLE",
    }


def random_start_timestamp() -> str:
    now = time.time()
    start = random.uniform(now - 5 * 24 * 3600, now)
    return datetime.fromtimestamp(start, tz=timezone.utc).isoformat()


def build_context_block(section: Dict) -> str:
    breadcrumbs = " > ".join(section.get("breadcrumbs", []))
    heading = section.get("heading") or "Untitled"
    return "\n".join([
        f"Citation: SMC {section['citation']}",
        f"Heading: {heading}",
        f"Context: {breadcrumbs}" if breadcrumbs else "Context: (root)",
        f"Text: {section['text'][:1000]}"
    ])


def build_prompt_messages(scenario, config: GeneratorConfig, context_sections: Sequence[Dict]):
    system_instructions = (
        "You are a Seattle permitting specialist helping residents interpret Titles 22 and 23."
        " Use only the provided excerpts. Cite sections as 'SMC {section}'."
        " Encourage compliance, note uncertainties, and keep tone friendly."
    )

    shape_notes = {
        "qa": "Provide direct answers with light clarification.",
        "misunderstanding": "Surface the resident's misconception and gently correct it before summarizing.",
        "escalation": "Guide the resident step-by-step toward permits, next actions, or referrals.",
    }

    context_text = "\n\n".join(build_context_block(section) for section in context_sections)

    user_prompt = (
        f"Resident persona: {scenario.persona}.\n"
        f"Project goal: {scenario.resident_goal}.\n"
        f"Address: {scenario.address['full']} (Neighborhood: {scenario.address['neighborhood']}).\n"
        f"Conversation shape: {shape_notes.get(scenario.shape, 'Standard Q&A')}.\n"
        f"Target turns (user+assistant messages): {scenario.turn_count}.\n"
    )

    if scenario.misunderstanding:
        user_prompt += f"Resident misconception to address: {scenario.misunderstanding}\n"

    user_prompt += (
        "\nRelevant Seattle Municipal Code excerpts:\n"
        f"{context_text}\n"
        "\nInstructions:\n"
        "1. Produce a multi-turn conversation with alternating user and assistant messages.\n"
        "2. Ground every factual statement in the excerpts.\n"
        "3. Include citations (SMC xx.xx.xxx) in assistant replies.\n"
        "4. If information is missing, clearly say what else the resident must check.\n"
        "5. Return your answer as JSON with this shape: {\"messages\": [{\"role\": \"user|assistant\", \"content\": \"...\"}]}."
    )

    return [
        {"role": "system", "content": system_instructions},
        {"role": "user", "content": user_prompt},
    ]


async def call_openai(client: OpenAI, messages: List[Dict], model: str, dry_run: bool) -> Dict:
    if dry_run:
        return {
            "messages": [
                {"role": "user", "content": "[dry-run] Placeholder resident question."},
                {"role": "assistant", "content": "[dry-run] Assistant references SMC 00.00.000."}
            ]
        }

    response = await asyncio.to_thread(
        client.chat.completions.create,
        model=model,
        temperature=0.6,
        max_tokens=900,
        messages=messages,
    )

    first_choice = response.choices[0]
    content = first_choice.message.content if first_choice.message else ""
    try:
        parsed = json.loads(content)
        if isinstance(parsed, dict) and "messages" in parsed:
            return parsed
    except json.JSONDecodeError:
        pass

    # fallback: wrap plain text response into single assistant reply
    return {
        "messages": [
            {"role": "assistant", "content": content}
        ]
    }


def extract_citations(text: str, context_sections: Sequence[Dict]) -> List[str]:
    lower = text.lower()
    citations = []
    for section in context_sections:
        citation = section["citation"].lower()
        if citation in lower or f"smc {citation}" in lower:
            citations.append(f"SMC {section['citation']}")
    return citations or [f"SMC {context_sections[0]['citation']}"]


def format_conversation(raw_convo: Dict, scenario, context_sections: Sequence[Dict]) -> Dict:
    messages = []
    start_ts = random_start_timestamp()
    base_dt = datetime.fromisoformat(start_ts)

    for idx, message in enumerate(raw_convo.get("messages", [])):
        timestamp = (base_dt + timedelta(seconds=idx * 45)).isoformat()
        role = message.get("role", "assistant")
        entry = {
            "role": role,
            "content": message.get("content", ""),
            "timestamp": timestamp,
        }
        if role == "assistant":
            entry["citations"] = extract_citations(entry["content"], context_sections)
        messages.append(entry)

    extracted_topics = scenario.primary_section.get("tags") or []

    return {
        "conversation_id": str(uuid4()),
        "timestamp": start_ts,
        "address": {
            "full": scenario.address["full"],
            "parsed": {
                "street": scenario.address["street"],
                "neighborhood": scenario.address["neighborhood"],
            },
            "geocode": jitter_coords(scenario.address),
        },
        "messages": messages,
        "extracted_topics": extracted_topics,
        "propertyData": synthesize_property_data(scenario.address),
        "scenario_shape": scenario.shape,
        "retrieved_sections": [
            {
                "citation": f"SMC {section['citation']}",
                "heading": section.get("heading"),
                "context": section.get("breadcrumbs", []),
                "text": section["text"][:800],
            }
            for section in context_sections
        ],
    }


async def generate_batch(client: OpenAI, client_config: GeneratorConfig, items: Sequence) -> List[Dict]:
    results = []
    for scenario, context_sections in items:
        messages = build_prompt_messages(scenario, client_config, context_sections)
        try:
            raw = await call_openai(client, messages, client_config.model, client_config.dry_run)
            formatted = format_conversation(raw, scenario, context_sections)
            results.append(formatted)
        except Exception as error:
            print(f"⚠️  Failed to generate conversation for {scenario.address['full']}: {error}")
            continue
    return results


async def main_async(client: OpenAI, config: GeneratorConfig, addresses: Sequence[Dict], sections: Sequence[Dict]):
    rng = random.Random()
    sampler_config = SamplerConfig(
        titles=config.titles,
        include_tags=config.include_tags,
        exclude_tags=config.exclude_tags,
        shapes=config.shapes,
        min_turns=config.min_turns,
        max_turns=config.max_turns,
        support_range=config.support_range,
        misunderstanding_chance=config.misunderstanding_chance,
    )

    conversations: List[Dict] = []
    progress = tqdm(total=config.count, desc="Generating", unit="conv")
    try:
        for start in range(0, config.count, config.batch_size):
            batch_size = min(config.batch_size, config.count - start)
            batch_items = []
            for _ in range(batch_size):
                scenario = sample_scenario(sections, addresses, rng, sampler_config)
                context_sections = [scenario.primary_section] + scenario.supporting_sections
                context_sections = context_sections[: config.max_context]
                batch_items.append((scenario, context_sections))

            batch_results = await generate_batch(client, config, batch_items)
            conversations.extend(batch_results)
            progress.update(len(batch_results))
            write_checkpoint(conversations, config.checkpoint_path)

            if config.sleep > 0 and start + batch_size < config.count:
                await asyncio.sleep(config.sleep)
    finally:
        progress.close()

    return conversations


def ensure_client(env_path: Path) -> OpenAI:
    if env_path.is_file():
        load_dotenv(env_path)

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise SystemExit("OPENAI_API_KEY is required. Set it in the environment or .env file.")

    return OpenAI(api_key=api_key)


def save_conversations(conversations: Sequence[Dict], output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as handle:
        json.dump(conversations, handle, indent=2)
        handle.write("\n")


def write_checkpoint(conversations: Sequence[Dict], checkpoint_path: Path | None) -> None:
    if not checkpoint_path:
        return
    try:
        save_conversations(conversations, checkpoint_path)
    except Exception as error:
        print(f"⚠️  Failed to write checkpoint to {checkpoint_path}: {error}")


def summarize(conversations: Sequence[Dict]) -> str:
    totals: Dict[str, int] = {}
    for convo in conversations:
        shape = convo.get("scenario_shape", "unknown")
        totals[shape] = totals.get(shape, 0) + 1
    summary = ["Conversation shape distribution:"]
    for shape, count in sorted(totals.items(), key=lambda item: item[1], reverse=True):
        summary.append(f"  - {shape}: {count}")
    return "\n".join(summary)


def main() -> None:
    args = parse_args()
    client = ensure_client(args.env)

    checkpoint_path = args.checkpoint_path
    if checkpoint_path is None:
        checkpoint_suffix = args.output.suffix + '.partial'
        checkpoint_path = args.output.with_suffix(checkpoint_suffix)

    generator_config = GeneratorConfig(
        model=args.model,
        count=args.count,
        titles=args.titles,
        include_tags=args.include_tags,
        exclude_tags=args.exclude_tags,
        shapes=args.shapes,
        min_turns=args.min_turns,
        max_turns=args.max_turns,
        max_context=args.max_context,
        misunderstanding_chance=args.misunderstanding,
        support_range=(args.support_range[0], args.support_range[1]),
        batch_size=args.batch_size,
        dry_run=args.dry_run,
        sleep=args.sleep,
        checkpoint_path=checkpoint_path,
    )

    addresses = load_addresses(ADDRESS_FILE)
    sections = load_sections(DATA_DIR, TITLE_FILES)

    conversations = asyncio.run(main_async(client, generator_config, addresses, sections))
    save_conversations(conversations, args.output)
    if checkpoint_path and checkpoint_path.exists():
        try:
            checkpoint_path.unlink()
        except OSError:
            pass

    print(f"Generated {len(conversations)} conversations. Saved to {args.output}.")
    print(summarize(conversations))


if __name__ == "__main__":
    main()
