from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from urllib.parse import urlencode


API_BASE_URL = "https://www.fotmob.com/api/data"


def build_api_url(endpoint: str, **params: Any) -> str:
    query = urlencode({key: value for key, value in params.items() if value is not None})
    return f"{API_BASE_URL}/{endpoint}?{query}" if query else f"{API_BASE_URL}/{endpoint}"


def write_json_mapping(path: str | Path, payload: dict[str, Any], *, require_non_empty: bool = False) -> bool:
    output_path = Path(path)
    if require_non_empty and not payload:
        print(f"Refusing to overwrite {output_path} with an empty payload.")
        return False

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=4, ensure_ascii=False)
    return True


def should_fetch_file(path: str | Path, *, force: bool = False, min_size: int = 1000) -> bool:
    if force:
        return True

    output_path = Path(path)
    return not output_path.exists() or output_path.stat().st_size <= min_size


def merge_mapping(target: dict[str, Any], payload: Any) -> None:
    if isinstance(payload, dict):
        target.update(payload)


def extract_table_groups(payload: dict[str, Any]) -> dict[str, Any]:
    table = payload.get("table")
    if isinstance(table, dict):
        return {key: value for key, value in table.items() if value}

    tables = payload.get("tables")
    if isinstance(tables, list):
        for table_container in tables:
            if not isinstance(table_container, dict):
                continue
            nested_table = table_container.get("table")
            if isinstance(nested_table, dict):
                extracted = {key: value for key, value in nested_table.items() if value}
                if extracted:
                    return extracted

    return {}


def has_non_empty_section(payload: dict[str, Any], *section_names: str) -> bool:
    return any(isinstance(payload.get(section_name), list) and len(payload[section_name]) > 0 for section_name in section_names)
