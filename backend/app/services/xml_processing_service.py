import json
from pathlib import Path
from collections import defaultdict

from app.parser.xml_parser import parse_markup_xml
from app.parser.circuit_parser import parse_circuit_number


def unique_preserve_order(values):
    seen = set()
    result = []

    for value in values:
        if value and value not in seen:
            seen.add(value)
            result.append(value)

    return result


def role_from_markup(markup):
    category = (markup.get("category") or "").upper()
    subject = (markup.get("subject") or "").upper()

    if "CONDUIT" in category or "EMT" in subject or "O.H." in subject or "STUB" in subject:
        return "conduit"

    if "PULL BOX" in category or "PULL BOX" in subject or "JBOX" in subject or "JUNCTION" in subject:
        return "box"

    if "MC CABLE" in category or "MC CABLE" in subject:
        return "mc_cable"

    if "WIRE" in category or "COILPAK" in subject:
        return "wire"

    if "CALL OUT" in category:
        return "callout"

    return "other"


def enrich_markups(xml_file_path):
    markups = parse_markup_xml(str(xml_file_path))
    enriched = []

    for m in markups:
        parsed = parse_circuit_number(
            m.get("circuit_number_raw", ""),
            fallback_source=m.get("from", "")
        )

        item = dict(m)
        item["parsed_source"] = parsed["source"]
        item["source_from_circuit_text"] = parsed["source_from_circuit_text"]
        item["circuit_groups"] = parsed["circuit_groups"]
        item["has_circuits"] = len(parsed["circuit_groups"]) > 0

        enriched.append(item)

    return enriched


def build_source_index(enriched_markups):
    source_index = {}

    for m in enriched_markups:
        source = m.get("parsed_source") or m.get("from") or "UNKNOWN"

        if not source or source.upper() == "NONE":
            source = "NONE"

        if source not in source_index:
            source_index[source] = {
                "source": source,
                "total_markups": 0,
                "role_counts": defaultdict(int),
                "item_ids": set(),
                "circuit_groups": set(),
            }

        role = role_from_markup(m)

        source_index[source]["total_markups"] += 1
        source_index[source]["role_counts"][role] += 1

        item_id = m.get("item_id") or ""
        if item_id:
            source_index[source]["item_ids"].add(item_id)

        for cg in m.get("circuit_groups") or []:
            source_index[source]["circuit_groups"].add(cg)

    clean_index = []

    for source, data in source_index.items():
        clean_index.append({
            "source": source,
            "total_markups": data["total_markups"],
            "role_counts": dict(data["role_counts"]),
            "item_id_count": len(data["item_ids"]),
            "item_ids": sorted(data["item_ids"]),
            "circuit_group_count": len(data["circuit_groups"]),
            "circuit_groups": sorted(data["circuit_groups"]),
        })

    return sorted(clean_index, key=lambda x: x["total_markups"], reverse=True)


def build_item_packages(enriched_markups):
    package_map = {}

    for m in enriched_markups:
        item_id = (m.get("item_id") or "").strip()

        if not item_id:
            continue

        source = m.get("parsed_source") or m.get("from") or "UNKNOWN"
        if not source:
            source = "UNKNOWN"

        package_key = f"{source}::{item_id}"

        if package_key not in package_map:
            package_map[package_key] = {
                "package_key": package_key,
                "source": source,
                "item_id": item_id,
                "to_values": [],
                "subjects": [],
                "categories": [],
                "role_counts": defaultdict(int),
                "circuit_groups": [],
                "markups": [],
            }

        role = role_from_markup(m)

        package_map[package_key]["to_values"].append(m.get("to") or "")
        package_map[package_key]["subjects"].append(m.get("subject") or "")
        package_map[package_key]["categories"].append(m.get("category") or "")
        package_map[package_key]["role_counts"][role] += 1

        for cg in m.get("circuit_groups") or []:
            package_map[package_key]["circuit_groups"].append(cg)

        package_map[package_key]["markups"].append({
            "markup_index": m.get("markup_index"),
            "role": role,
            "subject": m.get("subject"),
            "category": m.get("category"),
            "from": m.get("from"),
            "to": m.get("to"),
            "circuit_number_raw": m.get("circuit_number_raw"),
            "circuit_groups": m.get("circuit_groups"),
            "measurement_value": m.get("measurement_value"),
            "measurement_unit": m.get("measurement_unit"),
            "added_length": m.get("added_length"),
            "layer": m.get("layer"),
            "color": m.get("color"),
        })

    packages = []

    for _, p in package_map.items():
        p["to_values"] = unique_preserve_order([x for x in p["to_values"] if x])
        p["subjects"] = unique_preserve_order(p["subjects"])
        p["categories"] = unique_preserve_order(p["categories"])
        p["circuit_groups"] = unique_preserve_order(p["circuit_groups"])
        p["role_counts"] = dict(p["role_counts"])
        p["markup_count"] = len(p["markups"])

        has_conduit = p["role_counts"].get("conduit", 0) > 0
        has_wire = p["role_counts"].get("wire", 0) > 0
        has_callout = p["role_counts"].get("callout", 0) > 0
        has_box = p["role_counts"].get("box", 0) > 0
        has_mc_cable = p["role_counts"].get("mc_cable", 0) > 0

        if has_conduit and (has_wire or has_callout or has_box or has_mc_cable):
            p["package_type"] = "conduit_package"
        elif has_box:
            p["package_type"] = "box_package"
        elif has_wire or has_callout:
            p["package_type"] = "wire_callout_package"
        elif has_mc_cable:
            p["package_type"] = "mc_cable_package"
        elif has_conduit:
            p["package_type"] = "conduit_only"
        else:
            p["package_type"] = "other"

        packages.append(p)

    return sorted(packages, key=lambda x: (x["source"], x["item_id"]))


def collect_circuits_by_role(package, roles):
    circuits = []

    for m in package.get("markups", []):
        if m.get("role") in roles:
            for cg in m.get("circuit_groups") or []:
                circuits.append(cg)

    return unique_preserve_order(circuits)


def has_subject_keyword(package, keyword):
    keyword = keyword.upper()

    for m in package.get("markups", []):
        subject = (m.get("subject") or "").upper()
        if keyword in subject:
            return True

    return False


def get_subjects_by_role(package, roles):
    subjects = []

    for m in package.get("markups", []):
        if m.get("role") in roles:
            subjects.append(m.get("subject") or "")

    return unique_preserve_order(subjects)


def validate_package(package):
    role_counts = package.get("role_counts", {})

    has_conduit = role_counts.get("conduit", 0) > 0
    has_wire = role_counts.get("wire", 0) > 0
    has_callout = role_counts.get("callout", 0) > 0
    has_box = role_counts.get("box", 0) > 0
    has_mc_cable = role_counts.get("mc_cable", 0) > 0

    conduit_circuits = collect_circuits_by_role(package, ["conduit"])
    wire_callout_circuits = collect_circuits_by_role(package, ["wire", "callout", "mc_cable"])
    box_circuits = collect_circuits_by_role(package, ["box"])

    related_material_circuits = unique_preserve_order(wire_callout_circuits + box_circuits)

    missing_from_related = [
        c for c in conduit_circuits
        if c not in related_material_circuits
    ]

    extra_in_related = [
        c for c in related_material_circuits
        if c not in conduit_circuits
    ]

    green_present = has_subject_keyword(package, "GREEN")

    issues = []

    if has_conduit and not conduit_circuits:
        issues.append("Conduit exists but has no circuit groups")

    if has_conduit and not (has_wire or has_callout or has_mc_cable or has_box):
        issues.append("Conduit has no related wire/callout/cable/box item in same ITEM-ID package")

    if has_conduit and missing_from_related:
        issues.append("Exact circuit-group mismatch: some conduit circuit groups are missing from related wire/callout/box items")

    if has_conduit and extra_in_related:
        issues.append("Exact circuit-group mismatch: related items contain circuit groups not present in conduit")

    if has_conduit and not green_present:
        issues.append("No GREEN wire/callout found in same ITEM-ID package")

    to_values = package.get("to_values") or []
    only_to_none = len(to_values) == 0 or all((v or "").upper() == "NONE" for v in to_values)

    if has_conduit and only_to_none:
        issues.append("TO is NONE or missing; PDF geometry needed for route proof")

    geometry_only_issue = "TO is NONE or missing; PDF geometry needed for route proof"

    if has_conduit:
        hard_issues = [x for x in issues if x != geometry_only_issue]

        if not hard_issues:
            status = "verified_xml"
            confidence = "high"
        elif missing_from_related:
            status = "needs_review"
            confidence = "low"
        else:
            status = "partially_verified_xml"
            confidence = "medium"

    elif has_box:
        status = "box_package"
        confidence = "medium"
    elif has_wire or has_callout or has_mc_cable:
        status = "wire_callout_package"
        confidence = "medium"
    else:
        status = "not_applicable"
        confidence = "low"

    return {
        "package_key": package.get("package_key"),
        "source": package.get("source"),
        "item_id": package.get("item_id"),
        "package_type": package.get("package_type"),
        "markup_count": package.get("markup_count"),
        "role_counts": role_counts,
        "to_values": to_values,
        "subjects": package.get("subjects") or [],
        "conduit_subjects": get_subjects_by_role(package, ["conduit"]),
        "wire_callout_subjects": get_subjects_by_role(package, ["wire", "callout", "mc_cable"]),
        "box_subjects": get_subjects_by_role(package, ["box"]),
        "conduit_circuits": conduit_circuits,
        "wire_callout_circuits": wire_callout_circuits,
        "box_circuits": box_circuits,
        "missing_from_related": missing_from_related,
        "extra_in_related": extra_in_related,
        "green_present": green_present,
        "status": status,
        "confidence": confidence,
        "issues": issues,
    }


def process_xml_project(xml_file_path, project_id, output_root="app/storage/projects"):
    project_dir = Path(output_root) / project_id
    project_dir.mkdir(parents=True, exist_ok=True)

    enriched_markups = enrich_markups(xml_file_path)
    source_index = build_source_index(enriched_markups)
    item_packages = build_item_packages(enriched_markups)
    validation_report = [validate_package(p) for p in item_packages]

    summary = build_summary(enriched_markups, source_index, item_packages, validation_report)

    save_json(project_dir / "enriched_markups.json", enriched_markups)
    save_json(project_dir / "source_index.json", source_index)
    save_json(project_dir / "item_packages.json", item_packages)
    save_json(project_dir / "package_validation_report.json", validation_report)
    save_json(project_dir / "summary.json", summary)

    return {
        "project_id": project_id,
        "summary": summary,
    }


def build_summary(enriched_markups, source_index, item_packages, validation_report):
    status_counts = {}
    package_type_counts = {}
    role_counts = {}
    category_counts = {}

    for v in validation_report:
        status_counts[v["status"]] = status_counts.get(v["status"], 0) + 1
        package_type_counts[v["package_type"]] = package_type_counts.get(v["package_type"], 0) + 1

    for m in enriched_markups:
        role = role_from_markup(m)
        role_counts[role] = role_counts.get(role, 0) + 1

        category = m.get("category") or "UNKNOWN"
        category_counts[category] = category_counts.get(category, 0) + 1

    return {
        "total_markups": len(enriched_markups),
        "total_sources": len(source_index),
        "total_packages": len(item_packages),
        "status_counts": status_counts,
        "package_type_counts": package_type_counts,
        "role_counts": role_counts,
        "category_counts": category_counts,
        "top_sources": source_index[:10],
    }


def save_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def load_project_file(project_id, filename, output_root="app/storage/projects"):
    path = Path(output_root) / project_id / filename

    if not path.exists():
        raise FileNotFoundError(f"Project file not found: {path}")

    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)
