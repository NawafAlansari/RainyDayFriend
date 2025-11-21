#!/usr/bin/env python3
"""
RAG Bridge Script - Connects Node.js to Python RAG retrieval system
Usage: python rag_bridge.py '{"query": "ADU requirements", "top_k": 5}'
"""

import sys
import json
import os
from pathlib import Path

# Add smc_agents to path
sys.path.insert(0, str(Path(__file__).parent.parent / 'smc_agents'))

from retriever import GroundedRetriever

# Paths to data files
DATA_DIR = Path(__file__).parent.parent / 'data' / 'processed'
EMBEDDINGS_PATH = DATA_DIR / 'smc_embeddings.npz'
CHUNKS_PATH = DATA_DIR / 'smc_chunks.jsonl'
SQLITE_PATH = DATA_DIR / 'smc_ground_truth.db'


def search_smc(query, top_k=5, title_number=None, section_prefix=None):
    """
    Search Seattle Municipal Code using RAG retrieval.

    Args:
        query: Search query string
        top_k: Number of results to return
        title_number: Optional SMC title to filter by (22, 23, 25)
        section_prefix: Optional section prefix (e.g., "23.44")

    Returns:
        List of retrieved chunks with citations
    """
    try:
        # Initialize retriever
        retriever = GroundedRetriever(
            embeddings_path=EMBEDDINGS_PATH,
            chunks_path=CHUNKS_PATH,
            sqlite_path=SQLITE_PATH,
        )

        # Search
        results = retriever.search(
            query=query,
            top_k=top_k,
            title_number=title_number,
            section_prefix=section_prefix,
        )

        # Format results
        chunks = []
        for result in results:
            chunks.append({
                'text': result.text,
                'citation': result.full_citation or result.chunk_id,
                'section_heading': result.section_heading or '',
                'score': float(result.score) if hasattr(result, 'score') else 1.0,
                'metadata': result.metadata,
            })

        return {
            'success': True,
            'chunks': chunks,
            'query': query,
            'count': len(chunks),
        }

    except Exception as e:
        return {
            'success': False,
            'error': str(e),
            'query': query,
        }


def main():
    """Main entry point for CLI usage."""
    if len(sys.argv) < 2:
        print(json.dumps({
            'success': False,
            'error': 'No input provided. Usage: python rag_bridge.py \'{"query": "..."}\'',
        }))
        sys.exit(1)

    try:
        # Parse JSON input
        input_data = json.loads(sys.argv[1])

        query = input_data.get('query', '')
        top_k = input_data.get('top_k', 5)
        title_number = input_data.get('title_number')
        section_prefix = input_data.get('section_prefix')

        if not query:
            print(json.dumps({
                'success': False,
                'error': 'Query is required',
            }))
            sys.exit(1)

        # Search
        result = search_smc(
            query=query,
            top_k=top_k,
            title_number=title_number,
            section_prefix=section_prefix,
        )

        # Output JSON
        print(json.dumps(result, ensure_ascii=False))

    except json.JSONDecodeError as e:
        print(json.dumps({
            'success': False,
            'error': f'Invalid JSON input: {str(e)}',
        }))
        sys.exit(1)
    except Exception as e:
        print(json.dumps({
            'success': False,
            'error': str(e),
        }))
        sys.exit(1)


if __name__ == '__main__':
    main()
