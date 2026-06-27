from __future__ import annotations

import argparse
import os
import json
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from typing import Any, Callable

from rapidfuzz import fuzz, process


TEAM_AUTO_THRESHOLD = 90
TEAM_REVIEW_THRESHOLD = 75
PLAYER_AUTO_THRESHOLD = 92
PLAYER_REVIEW_THRESHOLD = 80
LEAGUE_AUTO_THRESHOLD = 90
LEAGUE_REVIEW_THRESHOLD = 70
SECOND_CANDIDATE_MARGIN = 5
PROVIDER_NAME = "opta_scoresway"

MOJIBAKE_MARKERS = ("Ã", "â", "Â", "ð")
TEAM_STOPWORDS = {
    "fc",
    "cf",
    "club",
    "deportivo",
    "ud",
    "cd",
    "rc",
    "fk",
    "bk",
    "ifk",
    "if",
    "ik",
    "sv",
    "vfb",
    "vfl",
    "tsg",
    "spvgg",
    "ac",
    "as",
    "the",
}
TEAM_NORMALIZATION_RULES = (
    (r"\band\b", " "),
    (r"\bm'?gladbach\b", "monchengladbach"),
    (r"\bmunich\b", "munchen"),
    (r"\bcologne\b", "koln"),
    (r"\binter milan\b", "internazionale"),
    (r"\bsaint\b", "st"),
    (r"\bsaint-gilloise\b", "sg"),
    (r"\bunion saint gilloise\b", "union sg"),
    (r"\bsj\b", "san jose"),
    (r"\bsporting kc\b", "sporting kansas"),
    (r"\batletico mg\b", "atletico mineiro"),
    (r"\bhamkam\b", "hamarkameratene"),
    (r"\burawa reds\b", "urawa red diamonds"),
)
LEAGUE_NORMALIZATION_RULES = (
    (r"\bbkt\b", ""),
)


@dataclass(frozen=True)
class RepositoryLayout:
    project_root: Path
    league_mapping_path: Path
    all_teams_path: Path
    all_players_path: Path
    team_style_dir: Path
    eventing_root: Path
    output_dir: Path
    overrides_path: Path

    @classmethod
    def from_project_root(cls, project_root: Path) -> "RepositoryLayout":
        scripts_root = project_root / "scripts"
        scraping_root = scripts_root / "scraping"
        data_root = scraping_root / "data"
        return cls(
            project_root=project_root,
            league_mapping_path=scraping_root / "league_mapping.json",
            all_teams_path=scraping_root / "all_teams.json",
            all_players_path=scraping_root / "all_players.json",
            team_style_dir=data_root / "team_style_kpis",
            eventing_root=data_root / "EventingData",
            output_dir=data_root / "entities",
            overrides_path=scripts_root / "analysis" / "entity_resolution_overrides.json",
        )


@dataclass
class CandidateMatch:
    value: str
    score: int
    method: str


@dataclass
class ProviderSnapshot:
    folders: set[str] = field(default_factory=set)
    style_teams_by_folder: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))
    eventing_teams_by_folder: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))
    eventing_players_by_folder_team: dict[str, dict[str, set[str]]] = field(
        default_factory=lambda: defaultdict(lambda: defaultdict(set))
    )


def snapshot_to_payload(snapshot: ProviderSnapshot) -> dict[str, Any]:
    return {
        "folders": sorted(snapshot.folders),
        "style_teams_by_folder": {
            folder: sorted(team_names)
            for folder, team_names in sorted(snapshot.style_teams_by_folder.items())
        },
        "eventing_teams_by_folder": {
            folder: sorted(team_names)
            for folder, team_names in sorted(snapshot.eventing_teams_by_folder.items())
        },
        "eventing_players_by_folder_team": {
            folder: {
                team_name: sorted(player_names)
                for team_name, player_names in sorted(team_map.items())
            }
            for folder, team_map in sorted(snapshot.eventing_players_by_folder_team.items())
        },
    }


def snapshot_from_payload(payload: dict[str, Any]) -> ProviderSnapshot:
    snapshot = ProviderSnapshot()
    snapshot.folders = set(payload.get("folders", []))
    for folder, team_names in (payload.get("style_teams_by_folder") or {}).items():
        snapshot.style_teams_by_folder[folder].update(team_names or [])
    for folder, team_names in (payload.get("eventing_teams_by_folder") or {}).items():
        snapshot.eventing_teams_by_folder[folder].update(team_names or [])
    for folder, team_map in (payload.get("eventing_players_by_folder_team") or {}).items():
        for team_name, player_names in (team_map or {}).items():
            snapshot.eventing_players_by_folder_team[folder][team_name].update(player_names or [])
    return snapshot


def build_snapshot_fingerprint(
    style_selection: dict[str, list[Path]],
    eventing_selection: dict[str, list[Path]],
    requested_season: str | None,
) -> dict[str, Any]:
    return {
        "requested_season": requested_season,
        "style_files": {
            folder: [
                {
                    "path": str(path),
                    "mtime_ns": path.stat().st_mtime_ns,
                    "size": path.stat().st_size,
                }
                for path in paths
            ]
            for folder, paths in sorted(style_selection.items())
        },
        "eventing_files": {
            folder: [
                {
                    "path": str(path),
                    "mtime_ns": path.stat().st_mtime_ns,
                    "size": path.stat().st_size,
                }
                for path in paths
            ]
            for folder, paths in sorted(eventing_selection.items())
        },
    }


def get_snapshot_cache_path(layout: RepositoryLayout, requested_season: str | None) -> Path:
    suffix = requested_season or "all"
    return layout.output_dir / f"provider_snapshot_cache_{suffix}.json"


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def dump_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False, sort_keys=True)


def ensure_overrides(layout: RepositoryLayout) -> dict[str, Any]:
    default_overrides = {"leagues": {}, "teams": {}, "players": {}}
    if not layout.overrides_path.exists():
        dump_json(layout.overrides_path, default_overrides)
        return default_overrides

    loaded = load_json(layout.overrides_path, default_overrides)
    for section in default_overrides:
        loaded.setdefault(section, {})
    return loaded


def maybe_fix_mojibake(text: str) -> str:
    if not text or not any(marker in text for marker in MOJIBAKE_MARKERS):
        return text

    for source_encoding in ("latin1", "cp1252"):
        try:
            repaired = text.encode(source_encoding).decode("utf-8")
            if repaired and repaired != text:
                return repaired
        except (UnicodeEncodeError, UnicodeDecodeError):
            continue

    return text


def strip_accents(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    return "".join(ch for ch in normalized if not unicodedata.combining(ch))


def collapse_spaces(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def normalize_generic(value: str) -> str:
    value = maybe_fix_mojibake(value or "")
    value = value.replace("_", " ").replace("/", " ")
    return collapse_spaces(value)


def normalize_league_name(value: str) -> str:
    value = strip_accents(normalize_generic(value).lower())
    for pattern, replacement in LEAGUE_NORMALIZATION_RULES:
        value = re.sub(pattern, replacement, value)
    return re.sub(r"[^a-z0-9]+", "", value)


def normalize_team_name(value: str) -> str:
    value = strip_accents(normalize_generic(value).lower())
    for pattern, replacement in TEAM_NORMALIZATION_RULES:
        value = re.sub(pattern, replacement, value)
    tokens = [token for token in re.split(r"[^a-z0-9]+", value) if token and token not in TEAM_STOPWORDS]
    return "".join(tokens)


def normalize_player_name(value: str) -> str:
    value = strip_accents(normalize_generic(value).lower())
    value = re.sub(r"[^a-z0-9.\s-]+", " ", value)
    return collapse_spaces(value)


def player_signature(value: str) -> tuple[str, str]:
    normalized = normalize_player_name(value).replace("-", " ")
    tokens = [token for token in normalized.split(" ") if token and token != "."]
    if not tokens:
        return "", ""
    return tokens[0][0], tokens[-1].replace(".", "")


def dedupe(items: list[str]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for item in items:
        cleaned = collapse_spaces(normalize_generic(item))
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            ordered.append(cleaned)
    return ordered


def dedupe_exact(items: list[str]) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for item in items:
        if item and item not in seen:
            seen.add(item)
            ordered.append(item)
    return ordered


def score_candidates(query: str, candidates: list[str], normalizer: Callable[[str], str]) -> list[CandidateMatch]:
    normalized_query = normalizer(query)
    if not normalized_query:
        return []

    exact_matches = [candidate for candidate in candidates if normalizer(candidate) == normalized_query]
    if exact_matches:
        return [CandidateMatch(value=exact_matches[0], score=100, method="exact")]

    results = process.extract(
        normalized_query,
        candidates,
        processor=normalizer,
        scorer=fuzz.WRatio,
        limit=min(5, len(candidates)),
    )
    return [CandidateMatch(value=result[0], score=int(round(result[1])), method="fuzzy") for result in results]


def choose_candidate(
    query: str,
    candidates: list[str],
    normalizer: Callable[[str], str],
    auto_threshold: int,
    review_threshold: int,
) -> tuple[str | None, str | None, list[CandidateMatch]]:
    ranked = score_candidates(query, candidates, normalizer)
    if not ranked:
        return None, None, []

    top = ranked[0]
    second_score = ranked[1].score if len(ranked) > 1 else 0

    if top.score == 100 and top.method == "exact":
        return top.value, "exact", ranked

    if top.score >= auto_threshold and (top.score - second_score) >= SECOND_CANDIDATE_MARGIN:
        return top.value, "fuzzy_auto", ranked

    if top.score >= review_threshold:
        return None, "review", ranked

    return None, None, ranked


def build_source_key(provider: str, *parts: Any) -> str:
    normalized_parts = [str(part) for part in parts if part is not None and str(part) != ""]
    return f"{provider}:{':'.join(normalized_parts)}"


def select_latest_season(values: list[str]) -> str | None:
    if not values:
        return None
    return sorted(values)[-1]


def collect_provider_snapshot(layout: RepositoryLayout, requested_season: str | None = None) -> ProviderSnapshot:
    snapshot = ProviderSnapshot()

    style_files_by_folder: dict[str, dict[str, Path]] = defaultdict(dict)
    for path in sorted(layout.team_style_dir.glob("*.json")):
        match = re.match(r"^(?P<folder>.+)_(?P<season>20\d{2}-20\d{2})\.json$", path.name)
        if not match:
            continue
        style_files_by_folder[match.group("folder")][match.group("season")] = path

    selected_style_files: dict[str, list[Path]] = {}
    for folder, season_paths in style_files_by_folder.items():
        if requested_season:
            selected_paths = [season_paths[requested_season]] if requested_season in season_paths else []
        else:
            selected_paths = [season_paths[season] for season in sorted(season_paths)]
        if not selected_paths:
            continue
        selected_style_files[folder] = selected_paths

    selected_eventing_files: dict[str, list[Path]] = {}
    if layout.eventing_root.exists():
        for folder_path in sorted(layout.eventing_root.iterdir()):
            if not folder_path.is_dir():
                continue

            season_dirs = [path for path in folder_path.iterdir() if path.is_dir()]
            if requested_season:
                selected_season_dirs = [folder_path / requested_season] if (folder_path / requested_season).exists() else []
            else:
                selected_season_dirs = sorted(season_dirs)

            selected_eventing_files[folder_path.name] = [
                match_file
                for season_path in selected_season_dirs
                for match_file in sorted(season_path.glob("*.json"))
                if not match_file.name.startswith("_")
            ]

    cache_path = get_snapshot_cache_path(layout, requested_season)
    fingerprint = build_snapshot_fingerprint(selected_style_files, selected_eventing_files, requested_season)
    cached_payload = load_json(cache_path, None)
    if cached_payload and cached_payload.get("fingerprint") == fingerprint:
        print(f"[entity_resolution] Using cached provider snapshot: {cache_path}")
        return snapshot_from_payload(cached_payload.get("snapshot") or {})

    for folder, selected_paths in selected_style_files.items():
        for selected_path in selected_paths:
            payload = load_json(selected_path, {})
            snapshot.folders.add(folder)
            for team_name in (payload.get("teams") or {}).keys():
                snapshot.style_teams_by_folder[folder].add(str(team_name))

    if not layout.eventing_root.exists():
        return snapshot

    total_eventing_files = sum(len(paths) for paths in selected_eventing_files.values())
    work_items = [
        (folder_name, match_file)
        for folder_name, match_files in sorted(selected_eventing_files.items())
        for match_file in match_files
    ]

    def extract_eventing_aliases(folder_name: str, match_file: Path) -> tuple[str, set[str], dict[str, set[str]]]:
        payload = load_json(match_file, {})
        teams_for_file: set[str] = set()
        players_by_team: dict[str, set[str]] = defaultdict(set)

        for event in payload.get("events") or []:
            team_name = event.get("teamName")
            if not team_name:
                continue

            cleaned_team_name = collapse_spaces(normalize_generic(str(team_name)))
            if not cleaned_team_name:
                continue

            teams_for_file.add(cleaned_team_name)

            player_name = event.get("playerName")
            if player_name:
                cleaned_player_name = collapse_spaces(normalize_generic(str(player_name)))
                if cleaned_player_name:
                    players_by_team[cleaned_team_name].add(cleaned_player_name)

        return folder_name, teams_for_file, players_by_team

    processed_files = 0
    started_at = perf_counter()
    max_workers = min(16, max(4, (os.cpu_count() or 4)))
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = {
            executor.submit(extract_eventing_aliases, folder_name, match_file): (folder_name, match_file)
            for folder_name, match_file in work_items
        }

        for future in as_completed(futures):
            folder_name, teams_for_file, players_by_team = future.result()
            snapshot.folders.add(folder_name)
            snapshot.eventing_teams_by_folder[folder_name].update(teams_for_file)
            for team_name, player_names in players_by_team.items():
                snapshot.eventing_players_by_folder_team[folder_name][team_name].update(player_names)

            processed_files += 1
            if processed_files == 1 or processed_files % 250 == 0 or processed_files == total_eventing_files:
                elapsed = perf_counter() - started_at
                rate = processed_files / elapsed if elapsed > 0 else 0
                remaining = (total_eventing_files - processed_files) / rate if rate > 0 else 0
                print(
                    f"[entity_resolution] Eventing scan {processed_files}/{total_eventing_files} files "
                    f"({rate:.1f}/s, ETA {remaining:.0f}s, workers {max_workers})",
                    flush=True,
                )

    dump_json(
        cache_path,
        {
            "fingerprint": fingerprint,
            "snapshot": snapshot_to_payload(snapshot),
        },
    )
    print(f"[entity_resolution] Provider snapshot cached at {cache_path}")

    return snapshot


def add_entity_alias(entity: dict[str, Any], provider_name: str, alias: str, resolution_status: str) -> None:
    entity["aliases"] = dedupe(entity.get("aliases", []) + [alias])

    source_names = entity.setdefault("source_names", {})
    provider_aliases = source_names.setdefault(provider_name, [])
    source_names[provider_name] = dedupe(provider_aliases + [alias])

    current_status = entity.get("resolution_status", "canonical_primary")
    status_rank = {
        "canonical_primary": 0,
        "exact": 1,
        "fuzzy_auto": 2,
        "manual_override": 3,
    }
    if status_rank.get(resolution_status, 0) >= status_rank.get(current_status, 0):
        entity["resolution_status"] = resolution_status


def review_entry(
    category: str,
    queue: dict[str, list[dict[str, Any]]],
    query: str,
    scope: dict[str, Any],
    candidates: list[CandidateMatch],
    reason: str,
) -> None:
    queue[category].append(
        {
            "query": query,
            "scope": scope,
            "reason": reason,
            "candidates": [
                {"name": candidate.value, "score": candidate.score, "method": candidate.method}
                for candidate in candidates[:5]
            ],
        }
    )


def build_master_entities(
    layout: RepositoryLayout,
    league_filter: str | None = None,
    season: str | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    overrides = ensure_overrides(layout)
    snapshot = collect_provider_snapshot(layout, requested_season=season)

    league_mapping = load_json(layout.league_mapping_path, {}).get("leagues", [])
    all_teams = load_json(layout.all_teams_path, {})
    all_players = load_json(layout.all_players_path, {})

    queue: dict[str, list[dict[str, Any]]] = {"leagues": [], "teams": [], "players": []}
    entities = {"leagues": {}, "teams": {}, "players": {}}
    lookups = {
        "by_entity_uid": {},
        "by_source": {"league": {}, "team": {}, "player": {}},
        "by_legacy_id": {"league": {}, "team": {}, "player": {}},
    }

    canonical_leagues = [league for league in league_mapping if not league_filter or league["id"] == league_filter]
    folder_to_league_id: dict[str, str] = {}
    league_entities_by_id: dict[str, dict[str, Any]] = {}

    for league in canonical_leagues:
        league_id = league["id"]
        canonical_name = collapse_spaces(normalize_generic(league["name"]))
        entity_uid = f"league:{league_id}"
        entity = {
            "entity_uid": entity_uid,
            "type": "league",
            "canonical_name": canonical_name,
            "display_name": canonical_name,
            "source_ids": {
                "fotmob": league_id,
                "fotmob_competition": league.get("fotmob_id"),
            },
            "source_names": {
                "fotmob": [canonical_name],
                PROVIDER_NAME: [],
            },
            "provider_metadata": {PROVIDER_NAME: {"league_folders": []}},
            "aliases": [canonical_name],
            "resolution_status": "canonical_primary",
            "country_code": league.get("country_code"),
        }
        entities["leagues"][entity_uid] = entity
        lookups["by_entity_uid"][entity_uid] = {"type": "league", "canonical_name": canonical_name}
        lookups["by_source"]["league"][build_source_key("fotmob", league_id)] = entity_uid
        lookups["by_legacy_id"]["league"][league_id] = entity_uid
        if league.get("fotmob_id") is not None:
            lookups["by_source"]["league"][build_source_key("fotmob_competition", league["fotmob_id"])] = entity_uid
            lookups["by_legacy_id"]["league"][str(league["fotmob_id"])] = entity_uid
        league_entities_by_id[league_id] = entity

    primary_league_names = {
        league["id"]: collapse_spaces(normalize_generic(league["name"]))
        for league in canonical_leagues
    }
    primary_league_candidates = list(primary_league_names.values())
    league_name_to_id = {value: key for key, value in primary_league_names.items()}

    for folder in sorted(snapshot.folders):
        override_id = overrides["leagues"].get(folder)
        if override_id and override_id in league_entities_by_id:
            league_id = override_id
            folder_to_league_id[folder] = league_id
            entity = league_entities_by_id[league_id]
            add_entity_alias(entity, PROVIDER_NAME, folder, "manual_override")
            entity["provider_metadata"][PROVIDER_NAME]["league_folders"] = dedupe_exact(
                entity["provider_metadata"][PROVIDER_NAME]["league_folders"] + [folder]
            )
            lookups["by_source"]["league"][build_source_key(PROVIDER_NAME, folder)] = entity["entity_uid"]
            continue

        selected_name, status, candidates = choose_candidate(
            folder,
            primary_league_candidates,
            normalize_league_name,
            LEAGUE_AUTO_THRESHOLD,
            LEAGUE_REVIEW_THRESHOLD,
        )
        if not selected_name:
            review_entry("leagues", queue, folder, {"provider": PROVIDER_NAME}, candidates, "league_unresolved")
            continue

        league_id = league_name_to_id[selected_name]
        folder_to_league_id[folder] = league_id
        entity = league_entities_by_id[league_id]
        add_entity_alias(entity, PROVIDER_NAME, folder, status or "exact")
        entity["provider_metadata"][PROVIDER_NAME]["league_folders"] = dedupe_exact(
            entity["provider_metadata"][PROVIDER_NAME]["league_folders"] + [folder]
        )
        lookups["by_source"]["league"][build_source_key(PROVIDER_NAME, folder)] = entity["entity_uid"]

    team_entities_by_league_and_id: dict[tuple[str, int], dict[str, Any]] = {}
    player_entities_by_team_and_id: dict[tuple[str, int], dict[str, Any]] = {}

    for league_id, teams in all_teams.items():
        if league_filter and league_id != league_filter:
            continue

        league_uid = lookups["by_legacy_id"]["league"].get(league_id)
        if not league_uid:
            continue

        for team in teams:
            team_id = int(team["id"])
            canonical_name = collapse_spaces(normalize_generic(team["name"]))
            entity_uid = f"team:{league_id}:{team_id}"
            entity = {
                "entity_uid": entity_uid,
                "type": "team",
                "canonical_name": canonical_name,
                "display_name": canonical_name,
                "league_uid": league_uid,
                "source_ids": {"fotmob": team_id},
                "source_names": {"fotmob": [canonical_name], PROVIDER_NAME: []},
                "provider_metadata": {PROVIDER_NAME: {}},
                "aliases": [canonical_name],
                "resolution_status": "canonical_primary",
            }
            entities["teams"][entity_uid] = entity
            lookups["by_entity_uid"][entity_uid] = {"type": "team", "canonical_name": canonical_name}
            lookups["by_source"]["team"][build_source_key("fotmob", league_id, team_id)] = entity_uid
            lookups["by_legacy_id"]["team"][str(team_id)] = entity_uid
            team_entities_by_league_and_id[(league_id, team_id)] = entity

    for league_id, teams in all_players.items():
        if league_filter and league_id != league_filter:
            continue

        for team_id_str, team_payload in teams.items():
            team_id = int(team_id_str)
            team_uid = lookups["by_legacy_id"]["team"].get(str(team_id))
            league_uid = lookups["by_legacy_id"]["league"].get(league_id)
            if not team_uid or not league_uid:
                continue

            for player in team_payload.get("players") or []:
                player_id = int(player["id"])
                canonical_name = collapse_spaces(normalize_generic(player["name"]))
                entity_uid = f"player:{league_id}:{team_id}:{player_id}"
                entity = {
                    "entity_uid": entity_uid,
                    "type": "player",
                    "canonical_name": canonical_name,
                    "display_name": canonical_name,
                    "league_uid": league_uid,
                    "team_uid": team_uid,
                    "source_ids": {"fotmob": player_id},
                    "source_names": {"fotmob": [canonical_name], PROVIDER_NAME: []},
                    "provider_metadata": {PROVIDER_NAME: {}},
                    "aliases": [canonical_name],
                    "resolution_status": "canonical_primary",
                }
                entities["players"][entity_uid] = entity
                lookups["by_entity_uid"][entity_uid] = {"type": "player", "canonical_name": canonical_name}
                lookups["by_source"]["player"][build_source_key("fotmob", league_id, team_id, player_id)] = entity_uid
                lookups["by_legacy_id"]["player"][str(player_id)] = entity_uid
                player_entities_by_team_and_id[(team_uid, player_id)] = entity

    team_alias_lookup_by_league: dict[str, dict[str, str]] = defaultdict(dict)
    for (league_id, _team_id), entity in team_entities_by_league_and_id.items():
        team_alias_lookup_by_league[league_id][normalize_team_name(entity["canonical_name"])] = entity["entity_uid"]

    for folder, league_id in folder_to_league_id.items():
        provider_team_names = dedupe(
            list(snapshot.style_teams_by_folder.get(folder, set()))
            + list(snapshot.eventing_teams_by_folder.get(folder, set()))
        )
        league_teams = [
            entity
            for (candidate_league_id, _team_id), entity in team_entities_by_league_and_id.items()
            if candidate_league_id == league_id
        ]
        canonical_names = [entity["canonical_name"] for entity in league_teams]
        name_to_entity = {entity["canonical_name"]: entity for entity in league_teams}
        override_map = overrides["teams"].get(league_id, {})

        for provider_team_name in provider_team_names:
            normalized_alias = normalize_team_name(provider_team_name)
            if not normalized_alias:
                continue

            override_team_id = override_map.get(provider_team_name)
            if override_team_id is not None:
                entity = team_entities_by_league_and_id.get((league_id, int(override_team_id)))
                if entity:
                    add_entity_alias(entity, PROVIDER_NAME, provider_team_name, "manual_override")
                    entity["provider_metadata"][PROVIDER_NAME]["league_folder"] = folder
                    lookups["by_source"]["team"][build_source_key(PROVIDER_NAME, league_id, provider_team_name)] = entity["entity_uid"]
                    team_alias_lookup_by_league[league_id][normalized_alias] = entity["entity_uid"]
                    continue

            selected_name, status, candidates = choose_candidate(
                provider_team_name,
                canonical_names,
                normalize_team_name,
                TEAM_AUTO_THRESHOLD,
                TEAM_REVIEW_THRESHOLD,
            )
            if not selected_name:
                review_entry(
                    "teams",
                    queue,
                    provider_team_name,
                    {"league_id": league_id, "league_folder": folder},
                    candidates,
                    "team_unresolved",
                )
                continue

            entity = name_to_entity[selected_name]
            add_entity_alias(entity, PROVIDER_NAME, provider_team_name, status or "exact")
            entity["provider_metadata"][PROVIDER_NAME]["league_folder"] = folder
            lookups["by_source"]["team"][build_source_key(PROVIDER_NAME, league_id, provider_team_name)] = entity["entity_uid"]
            team_alias_lookup_by_league[league_id][normalized_alias] = entity["entity_uid"]

    for folder, teams in snapshot.eventing_players_by_folder_team.items():
        league_id = folder_to_league_id.get(folder)
        if not league_id:
            continue

        player_override_map = overrides["players"].get(league_id, {})
        for raw_team_name, player_aliases in teams.items():
            team_uid = team_alias_lookup_by_league[league_id].get(normalize_team_name(raw_team_name))
            if not team_uid:
                review_entry(
                    "players",
                    queue,
                    raw_team_name,
                    {"league_id": league_id, "league_folder": folder},
                    [],
                    "player_team_unresolved",
                )
                continue

            roster = [
                entity
                for (candidate_team_uid, _player_id), entity in player_entities_by_team_and_id.items()
                if candidate_team_uid == team_uid
            ]
            canonical_names = [entity["canonical_name"] for entity in roster]
            name_to_entity = {entity["canonical_name"]: entity for entity in roster}
            team_id = int(team_uid.split(":")[2])
            override_players_for_team = player_override_map.get(str(team_id), {})

            signature_map: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
            for entity in roster:
                signature_map[player_signature(entity["canonical_name"])].append(entity)

            for player_alias in dedupe(list(player_aliases)):
                if not normalize_player_name(player_alias):
                    continue

                override_player_id = override_players_for_team.get(player_alias)
                if override_player_id is not None:
                    entity = player_entities_by_team_and_id.get((team_uid, int(override_player_id)))
                    if entity:
                        add_entity_alias(entity, PROVIDER_NAME, player_alias, "manual_override")
                        lookups["by_source"]["player"][build_source_key(PROVIDER_NAME, league_id, team_id, player_alias)] = entity["entity_uid"]
                    continue

                signature = player_signature(player_alias)
                if signature in signature_map and len(signature_map[signature]) == 1:
                    entity = signature_map[signature][0]
                    add_entity_alias(entity, PROVIDER_NAME, player_alias, "exact")
                    lookups["by_source"]["player"][build_source_key(PROVIDER_NAME, league_id, team_id, player_alias)] = entity["entity_uid"]
                    continue

                selected_name, status, candidates = choose_candidate(
                    player_alias,
                    canonical_names,
                    normalize_player_name,
                    PLAYER_AUTO_THRESHOLD,
                    PLAYER_REVIEW_THRESHOLD,
                )
                if not selected_name:
                    review_entry(
                        "players",
                        queue,
                        player_alias,
                        {"league_id": league_id, "team_uid": team_uid, "team_name": raw_team_name},
                        candidates,
                        "player_unresolved",
                    )
                    continue

                entity = name_to_entity[selected_name]
                add_entity_alias(entity, PROVIDER_NAME, player_alias, status or "exact")
                lookups["by_source"]["player"][build_source_key(PROVIDER_NAME, league_id, team_id, player_alias)] = entity["entity_uid"]

    for league_entity in entities["leagues"].values():
        folders = league_entity["provider_metadata"][PROVIDER_NAME].get("league_folders", [])
        league_entity["provider_metadata"][PROVIDER_NAME]["primary_league_folder"] = folders[0] if folders else None

    master = {
        "meta": {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "sources": ["fotmob", PROVIDER_NAME],
            "provider_notes": {PROVIDER_NAME: "Opta eventing data collected from Scoresway"},
            "thresholds": {
                "league_auto": LEAGUE_AUTO_THRESHOLD,
                "league_review": LEAGUE_REVIEW_THRESHOLD,
                "team_auto": TEAM_AUTO_THRESHOLD,
                "team_review": TEAM_REVIEW_THRESHOLD,
                "player_auto": PLAYER_AUTO_THRESHOLD,
                "player_review": PLAYER_REVIEW_THRESHOLD,
                "candidate_margin": SECOND_CANDIDATE_MARGIN,
            },
        },
        "entities": entities,
        "lookups": lookups,
    }
    review_payload = {
        "meta": master["meta"],
        "review": queue,
    }
    return master, review_payload


def parse_args() -> argparse.Namespace:
    project_root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(description="Build the master entity dictionary.")
    parser.add_argument("--league", dest="league_id", help="Limit the build to a single internal league id.")
    parser.add_argument("--season", dest="season", help="Use a specific season (YYYY-YYYY) when reading provider data.")
    parser.add_argument("--project-root", dest="project_root", default=str(project_root))
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    layout = RepositoryLayout.from_project_root(Path(args.project_root).resolve())
    master, review = build_master_entities(layout, league_filter=args.league_id, season=args.season)
    dump_json(layout.output_dir / "master_entities.json", master)
    dump_json(layout.output_dir / "review_queue.json", review)
    print(f"Master entities written to {layout.output_dir / 'master_entities.json'}")
    print(f"Review queue written to {layout.output_dir / 'review_queue.json'}")


if __name__ == "__main__":
    main()
