#!/usr/bin/env python3
"""Offline NLP enrichment for RainyDayFriend analytics.

Run this script to process `server/data/conversations_*.json`, extract richer
insights with HuggingFace models, and persist them to
`server/data/analytics_nlp.json`. The Express analytics endpoint (or any other
consumer) can then read that JSON instead of recomputing heavy NLP at request
time.

Recommended environment (Apple Silicon friendly):

```
python3 -m venv .venv && source .venv/bin/activate
pip install --upgrade pip
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu
pip install transformers sentence-transformers bertopic hdbscan keybert scikit-learn pandas
```

Usage:

```
python3 scripts/build_nlp_features.py \
  --conversations server/data/conversations_500.json \
  --output server/data/analytics_nlp.json
```
"""

from __future__ import annotations

import argparse
import json
import os
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import numpy as np

try:
    from transformers import pipeline
except ImportError as exc:  # pragma: no cover
    raise SystemExit("transformers is required. Install via `pip install transformers`.") from exc

try:
    from sentence_transformers import SentenceTransformer, util as st_util
except ImportError as exc:  # pragma: no cover
    raise SystemExit(
        "sentence-transformers is required. Install via `pip install sentence-transformers`."
    ) from exc

try:
    from keybert import KeyBERT
except ImportError as exc:  # pragma: no cover
    raise SystemExit("KeyBERT is required. Install via `pip install keybert`.") from exc

try:
    from bertopic import BERTopic
except ImportError as exc:  # pragma: no cover
    raise SystemExit("BERTopic is required. Install via `pip install bertopic`.") from exc


BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
DEFAULT_CONV = BASE_DIR / "server" / "data" / "conversations.json"
DEFAULT_OUT = BASE_DIR / "server" / "data" / "analytics_nlp.json"
TITLE_FILES = [DATA_DIR / "title22.json", DATA_DIR / "title23.json"]

QUESTION_LABELS = [
    "eligibility",
    "process",
    "requirements",
    "definition",
    "timeline",
    "fees",
    "appeal",
]

CONFUSION_TERMS = [
    "confusing",
    "not sure",
    "don't understand",
    "not clear",
    "unclear",
    "lost",
    "explain again",
    "hard to understand",
    "can you clarify",
]

MEASUREMENT_REGEX = re.compile(
    r"\b\d{1,3}(?:,\d{3})*(?:\.\d+)?\s?(?:square\s?feet|sqft|feet|foot|ft|inch|inches|in|stories|story|units|days|weeks|months)\b",
    re.IGNORECASE,
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build advanced NLP analytics")
    parser.add_argument("--conversations", type=Path, default=DEFAULT_CONV)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--sample", type=int, default=None, help="Limit number of conversations (debug).")
    parser.add_argument(
        "--device",
        default=os.getenv("TORCH_DEVICE", "mps"),
        help="torch device for models (mps|cpu|cuda)",
    )
    return parser.parse_args()


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_conversations(path: Path, sample: int | None) -> list[dict]:
    conversations = load_json(path)
    if sample:
        return conversations[:sample]
    return conversations


def flatten_sections() -> dict[str, str]:
    sections: dict[str, str] = {}
    for file_path in TITLE_FILES:
        if not file_path.is_file():
            continue
        title_data = load_json(file_path)
        _traverse_sections(title_data, sections)
    return sections


def _traverse_sections(node: Any, out: dict[str, str]) -> None:
    if isinstance(node, dict):
        citation = node.get("citation")
        text = node.get("text")
        if citation and text:
            out[f"SMC {citation}"] = " ".join(text.split())
        for value in node.values():
            if isinstance(value, list):
                for child in value:
                    _traverse_sections(child, out)
            elif isinstance(value, dict):
                _traverse_sections(value, out)


def build_models(device: str):
    device_arg = _pipeline_device_arg(device)

    sentiment_pipe = pipeline(
        "sentiment-analysis",
        model="cardiffnlp/twitter-roberta-base-sentiment-latest",
        device=device_arg,
    )
    ner_pipe = pipeline(
        "token-classification",
        model="dslim/bert-base-NER",
        aggregation_strategy="simple",
        device=device_arg,
    )
    zero_shot = pipeline("zero-shot-classification", model="facebook/bart-large-mnli", device=device_arg)
    keybert_model = KeyBERT("all-MiniLM-L6-v2")
    embedder = SentenceTransformer("all-MiniLM-L6-v2", device=device)
    topic_model = BERTopic(embedding_model="all-MiniLM-L6-v2", verbose=False)

    return {
        "sentiment": sentiment_pipe,
        "ner": ner_pipe,
        "intent": zero_shot,
        "keywords": keybert_model,
        "embedder": embedder,
        "topics": topic_model,
    }


def _pipeline_device_arg(device: str):
    device = (device or "cpu").lower()
    if device.startswith("cuda"):
        return 0
    if device == "mps":
        return "mps"
    return -1


def classify_question(text: str, zero_shot) -> tuple[str, float]:
    if not text.strip():
        return ("other", 0.0)
    result = zero_shot(text, QUESTION_LABELS, multi_label=False)
    return result["labels"][0], float(result["scores"][0])


def detect_sentiment(text: str, sentiment_pipe) -> str:
    if not text.strip():
        return "neutral"
    sentiment = sentiment_pipe(text[:512])[0]["label"].lower()
    if sentiment.startswith("pos"):
        return "positive"
    if sentiment.startswith("neg"):
        return "negative"
    return "neutral"


def extract_entities(text: str, ner_pipe) -> list[dict]:
    if not text.strip():
        return []
    return ner_pipe(text)


def extract_measurements(text: str) -> list[str]:
    return [match.strip() for match in MEASUREMENT_REGEX.findall(text)]


def extract_keyphrases(text: str, keybert_model) -> list[str]:
    if not text.strip():
        return []
    try:
        phrases = keybert_model.extract_keywords(
            text,
            keyphrase_ngram_range=(2, 3),
            use_mmr=True,
            stop_words="english",
            top_n=3,
        )
    except ValueError:
        return []
    return [phrase for phrase, _ in phrases]


def compute_citation_similarity(conversations, embedder, section_map) -> dict:
    cache: dict[str, Any] = {}
    scores: list[float] = []

    def get_section_embedding(citation: str):
        if citation not in cache:
            text = section_map.get(citation)
            if not text:
                return None
            cache[citation] = embedder.encode(text, convert_to_tensor=True)
        return cache[citation]

    for conv in conversations:
        for msg in conv.get("messages", []):
            if msg.get("role") != "assistant" or not msg.get("citations"):
                continue
            text = msg.get("content", "").strip()
            if not text:
                continue
            msg_emb = embedder.encode(text, convert_to_tensor=True)
            section_embs = [get_section_embedding(cit) for cit in msg["citations"]]
            section_embs = [emb for emb in section_embs if emb is not None]
            if not section_embs:
                continue
            sims = st_util.cos_sim(msg_emb, section_embs)[0].cpu().numpy()
            scores.append(float(np.max(sims)))

    if not scores:
        return {"average": 0.0, "high": 0, "medium": 0, "low": 0, "total": 0}

    arr = np.array(scores)
    return {
        "average": float(np.mean(arr)),
        "high": int(np.sum(arr >= 0.7)),
        "medium": int(np.sum((arr >= 0.4) & (arr < 0.7))),
        "low": int(np.sum(arr < 0.4)),
        "total": len(scores),
    }


def aggregate_topics(documents: list[str], topic_model: BERTopic) -> list[dict]:
    if not documents:
        return []
    topics, _ = topic_model.fit_transform(documents)
    info = topic_model.get_topic_info()
    top_rows = info.head(6).to_dict(orient="records")
    results = []
    for row in top_rows:
        if row.get("Topic") == -1:
            continue
        words = [w.strip() for w in str(row.get("Representation", "")).split(",")]
        sample = topic_model.get_representative_docs(row["Topic"])[:1]
        results.append(
            {
                "topic": row.get("Name") or f"Topic {row['Topic']}",
                "count": int(row.get("Count", 0)),
                "keywords": words[:5],
                "example": sample[0] if sample else None,
            }
        )
    return results


def main() -> None:
    args = parse_args()

    conversations = load_conversations(args.conversations, args.sample)
    if not conversations:
        raise SystemExit("No conversations found. Generate data first.")

    section_map = flatten_sections()
    models = build_models(args.device)

    sentiment_counts = Counter()
    question_counts = Counter()
    question_conf = defaultdict(list)
    confusion_topics = Counter()
    confusion_examples: list[dict] = []
    measurement_samples: set[str] = set()
    entity_counts = Counter()
    keyphrase_counts = Counter()
    conversation_patterns = Counter()
    documents_for_topics: list[str] = []

    for conv in conversations:
        user_messages = [msg.get("content", "") for msg in conv.get("messages", []) if msg.get("role") == "user"]
        if not user_messages:
            continue

        first_question = user_messages[0]
        label, score = classify_question(first_question, models["intent"])
        question_counts[label] += 1
        question_conf[label].append(score)

        documents_for_topics.append(first_question)

        turns = len(conv.get("messages", []))
        if turns <= 2:
            conversation_patterns["single_turn"] += 1
        elif turns <= 4:
            conversation_patterns["multi_turn"] += 1
        else:
            conversation_patterns["deep_dive"] += 1

        confused_here = False
        confusion_excerpt = None

        for text in user_messages:
            sentiment = detect_sentiment(text, models["sentiment"])
            sentiment_counts[sentiment] += 1

            if any(term in text.lower() for term in CONFUSION_TERMS):
                confused_here = True
                if not confusion_excerpt:
                    confusion_excerpt = text if len(text) < 200 else f"{text[:197]}..."

            for measurement in extract_measurements(text):
                if len(measurement_samples) < 30:
                    measurement_samples.add(measurement)

            for entity in extract_entities(text, models["ner"]):
                entity_counts[entity["entity_group"]] += 1

            for phrase in extract_keyphrases(text, models["keywords"]):
                keyphrase_counts[phrase] += 1

        if confused_here:
            confusion_topics.update(conv.get("extracted_topics", ["other"]))
            if confusion_excerpt and len(confusion_examples) < 8:
                confusion_examples.append(
                    {
                        "conversation_id": conv.get("conversation_id"),
                        "excerpt": confusion_excerpt,
                    }
                )

    topic_summary = aggregate_topics(documents_for_topics, models["topics"])
    citation_stats = compute_citation_similarity(conversations, models["embedder"], section_map)

    output = {
        "question_types": format_distribution(question_counts, len(conversations), "type", question_conf),
        "sentiment": format_distribution(sentiment_counts, sum(sentiment_counts.values()), "label"),
        "conversation_patterns": format_distribution(conversation_patterns, len(conversations), "pattern"),
        "confusion": {
            "count": int(sum(confusion_topics.values())),
            "topics": format_distribution(confusion_topics, max(1, sum(confusion_topics.values())), "topic")[:5],
            "examples": confusion_examples,
        },
        "entities": format_distribution(entity_counts, sum(entity_counts.values()), "entity"),
        "measurements": sorted(measurement_samples)[:5],
        "key_phrases": [
            {"phrase": phrase, "count": count} for phrase, count in keyphrase_counts.most_common(10)
        ],
        "topics": topic_summary,
        "citation_similarity": citation_stats,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as handle:
        json.dump(output, handle, indent=2)
        handle.write("\n")

    print(f"✅ NLP analytics saved to {args.output}")


def format_distribution(counter: Counter, total: int, label_key: str, confidence_map=None) -> list[dict]:
    if total <= 0:
        return []
    items = []
    for label, count in counter.most_common():
        entry = {
            label_key: label,
            "count": int(count),
            "percentage": round((count / total) * 100, 1),
        }
        if confidence_map and label in confidence_map and confidence_map[label]:
            entry["avg_confidence"] = round(100 * (sum(confidence_map[label]) / len(confidence_map[label])), 1)
        items.append(entry)
    return items


if __name__ == "__main__":  # pragma: no cover
    main()
