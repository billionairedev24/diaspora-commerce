"""Connection strings for the migration scripts, kept off command lines.

A URL argument may be `env:NAME`: the value is read from that environment variable, so the browser console (console.py)
hands the scripts connection details without putting them in any process's arguments. `psql_args` takes the password
out of a URL and passes it to psql as PGPASSWORD, so `ps` never shows it either.
"""
from __future__ import annotations

import os
import urllib.parse


def resolve(value: str | None) -> str | None:
    if value and value.startswith("env:"):
        name = value[4:]
        if name not in os.environ:
            raise SystemExit("connection %s is not set" % name)
        return os.environ[name]
    return value


def psql_target(url: str) -> tuple[str, dict]:
    """(url without its password, environment with PGPASSWORD) for a psql call."""
    env = dict(os.environ)
    parts = urllib.parse.urlsplit(url)
    if parts.password is None:
        return url, env
    env["PGPASSWORD"] = urllib.parse.unquote(parts.password)
    user = parts.username or ""
    host = parts.hostname or ""
    if ":" in host:
        host = "[%s]" % host
    netloc = "%s@%s%s" % (user, host, ":%d" % parts.port if parts.port else "") if user else host
    return urllib.parse.urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment)), env
