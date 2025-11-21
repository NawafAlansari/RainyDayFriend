"""Utilities for loading and tagging Seattle Municipal Code sections."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Iterable, List, Sequence


TAG_KEYWORDS = {
    "adu": [
        "accessory dwelling",
        "adu",
        "dadu",
        "attached accessory dwelling",
        "backyard cottage",
    ],
    "setbacks": [
        "setback",
        "yard",
        "lot coverage",
        "rear yard",
        "front yard",
        "side yard",
    ],
    "permits": [
        "permit",
        "application",
        "inspection",
        "plan review",
        "fee",
    ],
    "trees": [
        "tree",
        "vegetation",
        "canopy",
        "landscape",
        "planting",
    ],
    "parking": [
        "parking",
        "vehicle",
        "stall",
        "garage",
    ],
    "enforcement": [
        "violation",
        "enforcement",
        "penalty",
        "notice of violation",
        "stop work",
    ],
    "height": [
        "height",
        "story",
        "stories",
    ],
    "shoreline": [
        "shoreline",
        "tidelands",
        "waterfront",
    ],
}


def load_sections(data_dir: Path, title_files: Iterable[str]) -> List[Dict]:
    """Flatten the municipal code JSON files into a list of section records."""

    sections: List[Dict] = []
    for file_name in title_files:
        file_path = data_dir / file_name
        if not file_path.is_file():
            continue

        with file_path.open("r", encoding="utf-8") as handle:
            parsed = json.load(handle)

        sections.extend(_flatten_title(parsed))

    return sections


def filter_by_titles(sections: Sequence[Dict], title_numbers: Sequence[int]) -> List[Dict]:
    if not title_numbers:
        return list(sections)
    wanted = {int(num) for num in title_numbers}
    return [section for section in sections if int(section["titleNumber"]) in wanted]


def _flatten_title(title_data: Dict) -> List[Dict]:
    title_number = title_data.get("number")
    title_label = title_data.get("label", f"Title {title_number}")
    root_path = [title_label]
    sections: List[Dict] = []

    def traverse(node: Dict, breadcrumbs: Sequence[str]) -> None:
        if not isinstance(node, dict):
            return

        heading = (node.get("heading") or node.get("title") or "").strip()
        next_breadcrumbs = list(breadcrumbs)
        if heading and heading != breadcrumbs[-1]:
            next_breadcrumbs.append(heading)

        text = node.get("text")
        citation = node.get("citation")
        if isinstance(text, str) and text.strip() and citation:
            normalized_text = " ".join(text.split())
            keywords = _extract_keywords(normalized_text)
            tags = _detect_tags(normalized_text.lower(), " ".join(next_breadcrumbs).lower())
            sections.append(
                {
                    "titleNumber": title_number,
                    "titleLabel": title_label,
                    "citation": str(citation).strip(),
                    "heading": heading,
                    "text": normalized_text,
                    "breadcrumbs": list(next_breadcrumbs),
                    "tags": tags,
                    "keywords": keywords,
                }
            )

        for value in node.values():
            if isinstance(value, list):
                for child in value:
                    traverse(child, next_breadcrumbs)
            elif isinstance(value, dict):
                traverse(value, next_breadcrumbs)

    traverse(title_data, root_path)
    return sections


def _detect_tags(text: str, breadcrumbs: str) -> List[str]:
    tags = set()
    haystack = f"{breadcrumbs} {text}".lower()
    for tag, keywords in TAG_KEYWORDS.items():
        if any(keyword in haystack for keyword in keywords):
            tags.add(tag)
    return sorted(tags)


STOP_WORDS = {
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "from",
    "have",
    "your",
    "what",
    "when",
    "will",
    "need",
    "into",
    "about",
    "does",
    "like",
    "make",
    "they",
    "them",
    "been",
    "you",
    "are",
    "can",
    "how",
    "many",
    "more",
    "than",
    "near",
    "may",
    "such",
    "any",
    "only",
    "each",
}


def _extract_keywords(text: str, max_terms: int = 12) -> List[str]:
    tokens: Dict[str, int] = {}
    current = []
    for char in text.lower():
        if char.isalnum() or char == '.':
            current.append(char)
        else:
            if current:
                token = "".join(current)
                if len(token) > 2 and token not in STOP_WORDS:
                    tokens[token] = tokens.get(token, 0) + 1
                current = []
    if current:
        token = "".join(current)
        if len(token) > 2 and token not in STOP_WORDS:
            tokens[token] = tokens.get(token, 0) + 1

    sorted_terms = sorted(tokens.items(), key=lambda item: item[1], reverse=True)
    return [term for term, _ in sorted_terms[:max_terms]]
