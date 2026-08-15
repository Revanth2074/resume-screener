"""Database setup with PostgreSQL support and an explicit local fallback."""
import os
import logging
# pyrefly: ignore [missing-import]
from sqlalchemy import create_engine
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import sessionmaker, declarative_base

logger = logging.getLogger("uvicorn")

# Set DATABASE_REQUIRED=true in deployed environments to fail fast instead of
# silently switching to SQLite when PostgreSQL is unavailable.
PG_URL = os.environ.get("DATABASE_URL", "").strip()
SQLITE_URL = "sqlite:///./resume_screener.db"
DATABASE_REQUIRED = os.environ.get("DATABASE_REQUIRED", "false").lower() == "true"

def get_engine():
    """Connect to configured PostgreSQL, or use local SQLite for development."""
    if not PG_URL:
        if DATABASE_REQUIRED:
            raise RuntimeError("DATABASE_REQUIRED is true but DATABASE_URL is not configured.")
        logger.warning("DATABASE_URL is not configured. Using local SQLite database.")
        return create_engine(SQLITE_URL, connect_args={"check_same_thread": False}), "SQLite (Fallback)"
    try:
        engine = create_engine(PG_URL, pool_pre_ping=True, connect_args={"connect_timeout": 5})
        # Test connection
        with engine.connect() as conn:
            logger.info("Connected successfully to PostgreSQL database.")
            return engine, "PostgreSQL"
    except Exception as e:
        if DATABASE_REQUIRED:
            raise RuntimeError("PostgreSQL connection failed while DATABASE_REQUIRED is true.") from e
        logger.warning("PostgreSQL connection unavailable (%s). Falling back to local SQLite database.", e)
        engine = create_engine(SQLITE_URL, connect_args={"check_same_thread": False})
        return engine, "SQLite (Fallback)"

engine, DB_TYPE = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    """FastAPI Dependency for database sessions."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
