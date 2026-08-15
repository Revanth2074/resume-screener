"""
Similarity + weighted ranking logic.

Combines L2-normalized embedding cosine similarity with deterministic skill overlap score.
"""
from __future__ import annotations
from typing import List, Tuple
import numpy as np

def rank_by_weighted_score(
    jd_embedding: np.ndarray,
    resume_embeddings: np.ndarray,
    skill_scores: List[float],
    semantic_weight: float = 0.7,
    skill_weight: float = 0.3,
    top_n: int = 5,
) -> List[Tuple[int, float, float, float]]:
    """Return [(candidate_index, overall_score, similarity_score, skill_score), ...]
    sorted descending, truncated to top_n.
    
    Overall Score = (semantic_weight * sim_score) + (skill_weight * skill_score)
    """
    sim_scores = resume_embeddings @ jd_embedding  # (N,) dot product = cosine sim
    
    # Ensure weights sum to 1.0
    total_w = semantic_weight + skill_weight
    if total_w <= 0:
        w_sem, w_skill = 0.7, 0.3
    else:
        w_sem, w_skill = semantic_weight / total_w, skill_weight / total_w
    
    overall_scores = []
    for idx, sim in enumerate(sim_scores):
        sk = skill_scores[idx] if idx < len(skill_scores) else 0.0
        # Normalizing sim score from [-1, 1] to [0, 1] for safety
        sim_norm = max(0.0, float(sim))
        overall = (w_sem * sim_norm) + (w_skill * sk)
        overall_scores.append(overall)
    
    overall_array = np.array(overall_scores)
    order = np.argsort(-overall_array)
    results = []
    for i in order:
        idx = int(i)
        results.append((
            idx,
            float(overall_scores[idx]),
            float(sim_scores[idx]),
            float(skill_scores[idx])
        ))
    return results
