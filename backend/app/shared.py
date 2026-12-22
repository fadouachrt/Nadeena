"""Shared FastAPI dependencies for the backend.

Only the plain Supabase service-role client lives here. Auth-specific clients
and current-user resolution belong to ``app.auth.utils``.
"""

import os
from functools import lru_cache

from supabase import Client, create_client


@lru_cache
def get_db() -> Client:
    """Return the shared Supabase service-role client.

    The service key bypasses Row Level Security, so routers must enforce club
    and role checks themselves.
    """
    return create_client(
        os.environ["SUPABASE_URL"],
        os.environ["SUPABASE_SERVICE_KEY"],
    )
