"""
Similarity + ranking logic.

Kept deliberately separate from embeddings.py (single responsibility: this
module only does vector math + ordering, it never touches parsing/network).
"""
from __future__ import annotations

from typing import List, Tuple

import numpy as np


def rank_by_similarity(
    jd_embedding: np.ndarray,
    resume_embeddings: np.ndarray,
    top_n: int,
) -> List[Tuple[int, float]]:
    """Return [(candidate_index, similarity_score), ...] sorted descending,
    truncated to top_n. Embeddings are assumed L2-normalized (see
    embeddings.py), so a dot product IS the cosine similarity.
    """
    scores = resume_embeddings @ jd_embedding  # (N,) dot product = cosine sim
    order = np.argsort(-scores)  # descending
    top_n = min(top_n, len(order))
    return [(int(i), float(scores[i])) for i in order[:top_n]]
