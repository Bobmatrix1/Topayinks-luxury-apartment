"""FastAPI dependency providers."""
from __future__ import annotations

from functools import lru_cache

from app.config import Settings, get_settings
from app.db.seed import seed_database
from app.db.store import Store, create_store


@lru_cache(maxsize=1)
def get_store() -> Store:
    settings = get_settings()
    store = create_store(settings)
    seed_database(store, settings)
    return store


def settings_dep() -> Settings:
    return get_settings()
