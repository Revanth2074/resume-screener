"""
Lightweight skill-gap detection.
"""
from __future__ import annotations

import re
from typing import Dict, List, Set

ALIASES: Dict[str, List[str]] = {
    "python": ["python", "python3"],
    "java": ["java"],
    "javascript": ["javascript", "js", "es6"],
    "typescript": ["typescript", "ts"],
    "react": ["react", "reactjs", "react.js"],
    "node.js": ["node.js", "nodejs", "node"],
    "express": ["express", "express.js", "expressjs"],
    "django": ["django"],
    "flask": ["flask"],
    "fastapi": ["fastapi"],
    "spring boot": ["spring boot", "spring"],
    "sql": ["sql", "mysql", "postgresql", "postgres", "sql server", "t-sql"],
    "mongodb": ["mongodb", "mongo"],
    "nosql": ["nosql"],
    "aws": ["aws", "amazon web services", "ec2", "s3", "lambda"],
    "gcp": ["gcp", "google cloud", "google cloud platform"],
    "azure": ["azure", "microsoft azure"],
    "docker": ["docker", "containerization"],
    "kubernetes": ["kubernetes", "k8s"],
    "nginx": ["nginx"],
    "pm2": ["pm2"],
    "ci/cd": ["ci/cd", "ci-cd", "continuous integration", "continuous deployment", "jenkins", "github actions"],
    "git": ["git", "github", "gitlab", "version control"],
    "linux": ["linux", "unix", "bash", "shell scripting"],
    "rest api": ["rest api", "restful", "rest apis", "api design"],
    "graphql": ["graphql"],
    "machine learning": ["machine learning", "ml"],
    "deep learning": ["deep learning", "neural network", "neural networks"],
    "nlp": ["nlp", "natural language processing"],
    "llm": ["llm", "large language model", "large language models", "genai", "generative ai"],
    "rag": ["rag", "retrieval augmented generation", "retrieval-augmented generation"],
    "embeddings": ["embeddings", "vector embeddings", "vector database", "vector store"],
    "pandas": ["pandas"],
    "numpy": ["numpy"],
    "tensorflow": ["tensorflow"],
    "pytorch": ["pytorch"],
    "scikit-learn": ["scikit-learn", "sklearn"],
    "html": ["html", "html5"],
    "css": ["css", "css3"],
    "agile": ["agile", "scrum", "kanban"],
    "microservices": ["microservices"],
    "data structures": ["data structures", "dsa", "algorithms"],
    "system design": ["system design"],
    "unit testing": ["unit testing", "test-driven development", "tdd", "pytest", "jest"],
    "c++": ["c++", "cpp"],
    "c#": ["c#", "csharp", ".net"],
    "excel": ["excel", "power bi", "powerbi"],
    "tableau": ["tableau"],
    "communication": ["communication skills", "stakeholder management", "client-facing"],
    "project management": ["project management", "pmp", "jira"],
}

_COMPILED: Dict[str, re.Pattern] = {
    canon: re.compile(
        r"(?<![\w.+#-])(" + "|".join(re.escape(a) for a in aliases) + r")(?![\w-])",
        re.IGNORECASE,
    )
    for canon, aliases in ALIASES.items()
}


def extract_skills(text: str) -> Set[str]:
    """Return the set of canonical skill names found in `text`."""
    found = set()
    for canon, pattern in _COMPILED.items():
        if pattern.search(text):
            found.add(canon)
    return found


def extract_skills_list(text: str) -> List[str]:
    """Return a sorted list of canonical skill names (JSON serializable)."""
    return sorted(list(extract_skills(text)))


def compute_skill_gap(jd_text: str, resume_text: str) -> Dict[str, List[str]]:
    jd_skills = extract_skills(jd_text)
    resume_skills = extract_skills(resume_text)

    matched = sorted(list(jd_skills & resume_skills))
    missing = sorted(list(jd_skills - resume_skills))
    extra = sorted(list(resume_skills - jd_skills))

    return {"matched_skills": matched, "missing_skills": missing, "extra_skills": extra}
