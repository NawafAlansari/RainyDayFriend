"""Scenario sampling utilities for synthetic conversations."""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Dict, List, Sequence


@dataclass
class SamplerConfig:
    titles: List[int]
    include_tags: List[str] = field(default_factory=list)
    exclude_tags: List[str] = field(default_factory=list)
    shapes: List[str] = field(default_factory=lambda: ["qa", "misunderstanding", "escalation"])
    min_turns: int = 2
    max_turns: int = 4
    support_range: tuple[int, int] = (1, 2)
    misunderstanding_chance: float = 0.35


@dataclass
class Scenario:
    address: Dict
    persona: str
    resident_goal: str
    shape: str
    turn_count: int
    primary_section: Dict
    supporting_sections: List[Dict]
    misunderstanding: str | None


PERSONAS = [
    "Homeowner planning a renovation after kids moved out",
    "Duplex landlord preparing for tenant improvements",
    "Community gardener stewarding a shared lot",
    "First-time buyer trying to understand zoning limits",
    "Small developer evaluating a corner lot project",
    "Neighbor advocating for tree preservation on their block",
]

RESIDENT_GOALS = [
    "understand what is allowed before submitting permits",
    "avoid costly mistakes or enforcement actions",
    "make sure the project complies with neighborhood character",
    "figure out timelines and paperwork for the project",
    "clarify setbacks and height so they can finalize design plans",
]

MISUNDERSTANDINGS = [
    "Resident misinterprets an exception and thinks it is a universal rule.",
    "Resident confuses Title 23 land use rules with building code requirements.",
    "Resident believes previous permit history still applies after zoning changes.",
    "Resident assumes tree removal is allowed without considering exceptional tree rules.",
    "Resident reads an outdated blog and quotes obsolete parking minimums.",
]

SHAPE_DESCRIPTIONS = {
    "qa": "Straightforward Q&A with light clarification.",
    "misunderstanding": "Conversation surfaces a misconception that the assistant corrects.",
    "escalation": "Resident needs step-by-step guidance ending with permit or next actions.",
}


def sample_scenario(
    sections: Sequence[Dict],
    addresses: Sequence[Dict],
    rng: random.Random,
    config: SamplerConfig,
) -> Scenario:
    """Sample a single scenario respecting configuration choices."""

    pool = _filter_sections(sections, config)
    if not pool:
        raise ValueError("No sections available matching the requested filters.")

    primary_section = rng.choice(pool)

    support_min, support_max = config.support_range
    support_count = rng.randint(max(0, support_min), max(support_min, support_max))
    other_sections = [section for section in pool if section is not primary_section]
    supporting_sections = rng.sample(other_sections, k=min(len(other_sections), support_count)) if other_sections else []

    persona = rng.choice(PERSONAS)
    goal = rng.choice(RESIDENT_GOALS)

    available_shapes = config.shapes or list(SHAPE_DESCRIPTIONS.keys())
    shape = rng.choice(available_shapes)

    misunderstanding = None
    if shape == "misunderstanding" or rng.random() < config.misunderstanding_chance:
        misunderstanding = rng.choice(MISUNDERSTANDINGS)

    turn_count = rng.randint(max(2, config.min_turns), max(config.min_turns, config.max_turns))

    address = rng.choice(addresses)

    return Scenario(
        address=address,
        persona=persona,
        resident_goal=goal,
        shape=shape,
        turn_count=turn_count,
        primary_section=primary_section,
        supporting_sections=supporting_sections,
        misunderstanding=misunderstanding,
    )


def _filter_sections(sections: Sequence[Dict], config: SamplerConfig) -> List[Dict]:
    filtered: List[Dict] = []
    include = {tag.lower() for tag in config.include_tags}
    exclude = {tag.lower() for tag in config.exclude_tags}
    titles = {int(title) for title in config.titles} if config.titles else None

    for section in sections:
        if titles and int(section["titleNumber"]) not in titles:
            continue

        tags = {tag.lower() for tag in section.get("tags", [])}
        if include and not (tags & include):
            continue
        if exclude and (tags & exclude):
            continue

        filtered.append(section)

    return filtered
