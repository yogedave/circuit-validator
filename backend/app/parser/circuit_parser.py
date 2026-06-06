import re


def normalize_text(value: str) -> str:
    if value is None:
        return ""
    return " ".join(str(value).replace("\n", " ").replace("\r", " ").split()).strip()


def split_top_level_commas(text: str):
    """
    Split by commas, but do not split commas inside parentheses.

    Example:
    CL2IDFS-(2,4,6)N,(8,10,12)N,20N
    =>
    ["CL2IDFS-(2,4,6)N", "(8,10,12)N", "20N"]
    """
    parts = []
    current = []
    depth = 0

    for ch in text:
        if ch == "(":
            depth += 1
            current.append(ch)
        elif ch == ")":
            depth = max(0, depth - 1)
            current.append(ch)
        elif ch == "," and depth == 0:
            part = "".join(current).strip()
            if part:
                parts.append(part)
            current = []
        else:
            current.append(ch)

    part = "".join(current).strip()
    if part:
        parts.append(part)

    return parts


def extract_prefix_and_body(raw: str):
    """
    Extract source/panel prefix when present.

    Examples:
    CL2IDFS-(2,4,6)N,(8,10,12)N
      -> prefix=CL2IDFS, body=(2,4,6)N,(8,10,12)N

    CL2IDFS-20N,22N,24N
      -> prefix=CL2IDFS, body=20N,22N,24N

    07N-LNP-01 1N,3N
      -> prefix=07N-LNP-01, body=1N,3N
    """
    text = normalize_text(raw)

    if not text or text.upper() == "NONE":
        return "", ""

    # Case: "07N-LNP-01 1N,3N,5N"
    m = re.match(r"^([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)\s+(.+)$", text)
    if m:
        return m.group(1).strip(), m.group(2).strip()

    # Case: "CL2IDFS-(2,4,6)N..." or "CL2IDFS-20N..."
    m = re.match(r"^([A-Za-z][A-Za-z0-9]*[A-Za-z0-9])-(.+)$", text)
    if m:
        return m.group(1).strip(), m.group(2).strip()

    return "", text


def unique_preserve_order(values):
    seen = set()
    result = []

    for v in values:
        v = normalize_text(v)
        if v and v.upper() != "NONE" and v not in seen:
            seen.add(v)
            result.append(v)

    return result


def parse_circuit_number(raw: str, fallback_source: str = ""):
    """
    Parse raw CIRCUIT_NUMBER into:
    - source/panel
    - circuit_groups: exact circuit/group tokens from XML

    Important:
    We intentionally do NOT expand grouped circuits like (2,4,6)N.
    For this validation, exact XML matching is safer.
    """
    raw_clean = normalize_text(raw)
    fallback_source = normalize_text(fallback_source)

    prefix, body = extract_prefix_and_body(raw_clean)
    source = prefix or fallback_source

    circuit_groups = []

    for part in split_top_level_commas(body):
        part = normalize_text(part)

        if not part or part.upper() == "NONE":
            continue

        circuit_groups.append(part)

    return {
        "source_from_circuit_text": prefix,
        "source": source,
        "circuit_groups": unique_preserve_order(circuit_groups),
        "raw": raw_clean,
    }


def group_overlap(groups_a, groups_b):
    groups_a = set(groups_a or [])
    groups_b = set(groups_b or [])
    return sorted(groups_a.intersection(groups_b))
