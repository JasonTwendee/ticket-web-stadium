#!/usr/bin/env python3
"""Validate the post-execution QA verdict block in a phase tracker.

The tracker must contain a QA verdict section produced from ticket AC plus
the PR diff. Structure-only mode checks the block exists with the required
fields. ``--require-pass`` additionally gates phase completion: only a PASS
verdict is accepted, FAIL/BLOCKED must be fixed and re-verified.
``--phase`` narrows the check to one phase section so a PASS from an earlier
phase cannot satisfy a later one.
"""

import argparse
import json
import re
import sys
from pathlib import Path

QA_BLOCK_RE = re.compile(r"<!--\s*codexminimal:qa\s*(.*?)-->", re.DOTALL | re.IGNORECASE)


def check(pattern: str, text: str, message: str, errors: list[str]) -> None:
    if not re.search(pattern, text, re.IGNORECASE | re.MULTILINE):
        errors.append(message)


def slice_phase(text: str, phase: str) -> str | None:
    heading = re.compile(
        rf"^(#{{1,6}})\s*{re.escape(phase)}\b.*$",
        re.IGNORECASE | re.MULTILINE,
    )
    match = heading.search(text)
    if not match:
        return None
    level = len(match.group(1))
    next_heading = re.compile(rf"^#{{1,{level}}}\s+\S", re.MULTILINE).search(
        text, match.end()
    )
    end = next_heading.start() if next_heading else len(text)
    return text[match.start() : end]


def validate_machine_block(text: str, errors: list[str]) -> str | None:
    match = QA_BLOCK_RE.search(text)
    if not match:
        return None

    raw = match.group(1).strip()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        errors.append(f"QA machine block is invalid JSON: {exc}")
        return ""

    if not isinstance(data, dict):
        errors.append("QA machine block must be a JSON object")
        return ""

    verdict = str(data.get("verdict") or "").upper()
    if verdict not in {"PASS", "FAIL", "BLOCKED"}:
        errors.append("QA machine block verdict must be PASS, FAIL, or BLOCKED")

    coverage = data.get("ac_coverage")
    if not isinstance(coverage, dict):
        errors.append("QA machine block ac_coverage must be an object")
    else:
        covered = coverage.get("covered")
        total = coverage.get("total")
        missing = coverage.get("missing")
        if not isinstance(covered, int) or not isinstance(total, int):
            errors.append("QA machine block ac_coverage needs integer covered and total")
        elif covered > total:
            errors.append("QA machine block ac_coverage covered cannot exceed total")
        elif verdict == "PASS" and covered != total:
            errors.append("QA machine block PASS requires covered == total")
        if not isinstance(missing, list):
            errors.append("QA machine block ac_coverage.missing must be a list")
        elif verdict == "PASS" and missing:
            errors.append("QA machine block PASS requires an empty ac_coverage.missing")

    for key in ("affected_flows", "edge_cases", "test_gaps"):
        if not isinstance(data.get(key), list):
            errors.append(f"QA machine block {key} must be a list")

    gaps = data.get("test_gaps")
    if verdict == "PASS" and isinstance(gaps, list) and gaps:
        errors.append("QA machine block PASS cannot have test_gaps")

    changes = data.get("required_changes")
    if verdict in {"FAIL", "BLOCKED"}:
        if not isinstance(changes, list) or not changes:
            errors.append("QA machine block FAIL/BLOCKED requires required_changes")

    return verdict


def validate_tracker(text: str, errors: list[str]) -> str:
    block_verdict = validate_machine_block(text, errors)
    if block_verdict is not None:
        return block_verdict

    check(
        r"^#{1,4}\s*QA verdict",
        text,
        "tracker is missing a 'QA verdict' section",
        errors,
    )
    match = re.search(
        r"verdict\s*[:\-]\s*(PASS|FAIL|BLOCKED)",
        text,
        re.IGNORECASE,
    )
    if not match:
        errors.append("tracker QA verdict must state PASS, FAIL, or BLOCKED")
        return ""
    check(
        r"a\.?c[\s\-]*coverage",
        text,
        "tracker QA verdict is missing AC-coverage (ticket AC vs code)",
        errors,
    )
    check(
        r"affected flows?",
        text,
        "tracker QA verdict is missing affected flows",
        errors,
    )
    check(
        r"(error[\s\-]*prone|edge cases?)",
        text,
        "tracker QA verdict is missing error-prone edge cases",
        errors,
    )
    check(
        r"(test|evidence) gaps?",
        text,
        "tracker QA verdict is missing test gaps",
        errors,
    )
    return match.group(1).upper()


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate tracker QA verdict.")
    parser.add_argument("--tracker", required=True, help="Path to tracker markdown file")
    parser.add_argument(
        "--require-pass",
        action="store_true",
        help="Exit non-zero unless the verdict is PASS",
    )
    parser.add_argument(
        "--phase",
        default="",
        help="Validate only the section for this phase, such as 'Phase 2'",
    )
    args = parser.parse_args()

    path = Path(args.tracker)
    if not path.is_file():
        print(f"FAIL: tracker file not found: {path}")
        return 1
    text = path.read_text(encoding="utf-8")
    if not text.strip():
        print(f"FAIL: tracker file is empty: {path}")
        return 1

    scope = text
    if args.phase:
        section = slice_phase(text, args.phase)
        if section is None:
            print(f"FAIL: tracker has no section for {args.phase}")
            return 1
        scope = section

    errors: list[str] = []
    verdict = validate_tracker(scope, errors)
    for error in errors:
        print(f"FAIL: {error}")
    if errors:
        return 1

    if args.require_pass and verdict != "PASS":
        print(f"FAIL: QA verdict is {verdict}; fix and re-verify, do not advance")
        return 1

    label = f"{args.phase} " if args.phase else ""
    print(f"QA verdict is valid: {label}{verdict or 'stated'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
