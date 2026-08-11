import json
from pathlib import Path
from collections import defaultdict

from app.parser.xml_parser import parse_markup_xml
from app.parser.circuit_parser import parse_circuit_number
from app.paths import PROJECTS_DIR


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

    # Explicitly exclude stubs and sleeves from being classified as conduits/boxes/wires
    if "STUB" in category or "STUB" in subject or "SLEEVE" in category or "SLEEVE" in subject:
        return "other"

    if "CONDUIT" in category or "EMT" in subject or "O.H." in subject:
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
        item_id_raw = (m.get("item_id") or "").strip()

        if not item_id_raw:
            continue

        # Strip common extension suffixes like -EXT, -EXTENTION, -EXTENSION, _EXT, _EXTENTION, _EXTENSION (case-insensitive)
        import re
        item_id = re.sub(r'[-_](?:EXT|EXTENTION|EXTENSION)$', '', item_id_raw, flags=re.IGNORECASE)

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
            "item_id": m.get("item_id"),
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
            "conductor_sizes": m.get("conductor_sizes"),
            "voltage": m.get("voltage"),
            "conduit_type": m.get("conduit_type"),
            "conduit_size": m.get("conduit_size"),
            "coupling": m.get("coupling"),
            "connectors": m.get("connectors"),
            "terminators": m.get("terminators"),
            "detailed_length_ft": m.get("detailed_length_ft"),
            "rounded_length": m.get("rounded_length"),
            "multiplier": m.get("multiplier"),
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


def is_ground_markup(markup):
    subject = (markup.get("subject") or "").upper()
    category = (markup.get("category") or "").upper()
    if "GREEN" in subject or "GRD" in subject or "GROUND" in subject:
        return True
    import re
    if re.search(r"\b#?\d+G\b", subject):
        return True
    return False


def collect_circuits_by_role(package, roles):
    circuits = []

    for m in package.get("markups", []):
        if m.get("role") in roles:
            for cg in m.get("circuit_groups") or []:
                circuits.append(cg)

    return unique_preserve_order(circuits)


def collect_active_circuits_by_role(package, roles):
    circuits = []

    for m in package.get("markups", []):
        if m.get("role") in roles and not is_ground_markup(m):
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


def check_green_present(package, conduit_circuits):
    """
    Check if a GREEN ground wire exists in the package and matches the conduit circuits.
    Returns (is_matched, green_markups, green_circuits)
    """
    green_markups = []
    for m in package.get("markups", []):
        if is_ground_markup(m):
            green_markups.append(m)

    if not green_markups:
        return False, [], []

    green_circuits = []
    for gm in green_markups:
        for cg in gm.get("circuit_groups") or []:
            green_circuits.append(cg)
    green_circuits = unique_preserve_order(green_circuits)

    # If conduit has no circuits, any green wire is accepted
    if not conduit_circuits:
        return True, green_markups, green_circuits

    sorted_conduit = sorted(conduit_circuits)
    for gm in green_markups:
        gm_circuits = gm.get("circuit_groups") or []
        if sorted(gm_circuits) == sorted_conduit:
            return True, green_markups, green_circuits

    return False, green_markups, green_circuits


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
    active_wire_callout_circuits = collect_active_circuits_by_role(package, ["wire", "callout", "mc_cable"])
    box_circuits = collect_circuits_by_role(package, ["box"])

    active_related_circuits = unique_preserve_order(active_wire_callout_circuits + box_circuits)

    missing_from_related = [
        c for c in conduit_circuits
        if c not in active_related_circuits
    ]

    extra_in_related = [
        c for c in active_related_circuits
        if c not in conduit_circuits
    ]

    green_present, green_markups, green_circuits = check_green_present(package, conduit_circuits)

    issues = []

    if has_conduit and not conduit_circuits:
        issues.append("Conduit exists but has no circuit groups")

    if has_conduit and not (has_wire or has_callout or has_mc_cable or has_box):
        issues.append("Conduit has no related wire/callout/cable/box item in same ITEM-ID package")

    if has_conduit and missing_from_related:
        missing_str = ", ".join(missing_from_related)
        issues.append(f"Missing active wire/cable markup for conduit circuit(s): {missing_str}")

    if has_conduit and extra_in_related:
        extra_str = ", ".join(extra_in_related)
        issues.append(f"Related wire/cable markups contain extra circuit(s) not in conduit: {extra_str}")

    if has_conduit and not green_markups:
        c_str = ", ".join(conduit_circuits) if conduit_circuits else "None"
        issues.append(f"No GREEN ground wire/callout found for conduit circuit(s): {c_str}")
    elif has_conduit and not green_present:
        g_str = ", ".join(green_circuits) if green_circuits else "None"
        c_str = ", ".join(conduit_circuits) if conduit_circuits else "None"
        issues.append(f"Ground circuit mismatch: GREEN wire has circuit(s) [{g_str}] but conduit requires [{c_str}]")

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
        "wire_callout_circuits": active_wire_callout_circuits,
        "box_circuits": box_circuits,
        "missing_from_related": missing_from_related,
        "extra_in_related": extra_in_related,
        "green_present": green_present,
        "status": status,
        "confidence": confidence,
        "issues": issues,
    }


def clean_real_value(value):
    text = (value or "").strip()
    if not text or text.upper() == "NONE":
        return ""
    return text


def apply_item_id_consistency_validation(item_packages, validation_report):
    """
    Independent validation layer:
    For the same package key / ITEM-ID group, FROM should be consistent.
    TO should also be consistent when real TO values are present.

    Important:
    TO = NONE / empty is ignored for TO consistency because wire/callout rows often have TO=NONE.
    Example valid TO set:
      01PB01, NONE, NONE -> consistent because only one real TO exists.

    Example invalid TO set:
      01PB01, 01PB02, NONE -> inconsistent because two real TO values exist.
    """
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package_key = v.get("package_key")
        package = package_by_key.get(package_key)

        if not package:
            updated.append(v)
            continue

        raw_from_values = []
        real_from_values = []
        raw_to_values = []
        real_to_values = []

        affected_markups = []

        for m in package.get("markups", []):
            from_value = (m.get("from") or "").strip()
            to_value = (m.get("to") or "").strip()

            raw_from_values.append(from_value)
            raw_to_values.append(to_value)

            clean_from = clean_real_value(from_value)
            clean_to = clean_real_value(to_value)

            if clean_from:
                real_from_values.append(clean_from)

            if clean_to:
                real_to_values.append(clean_to)

            affected_markups.append({
                "markup_index": m.get("markup_index"),
                "role": m.get("role"),
                "subject": m.get("subject"),
                "category": m.get("category"),
                "from": from_value,
                "to": to_value,
                "circuit_number_raw": m.get("circuit_number_raw"),
                "circuit_groups": m.get("circuit_groups") or [],
                "layer": m.get("layer"),
            })

        raw_from_values = unique_preserve_order(raw_from_values)
        real_from_values = unique_preserve_order(real_from_values)
        raw_to_values = unique_preserve_order(raw_to_values)
        real_to_values = unique_preserve_order(real_to_values)

        from_consistent = len(real_from_values) <= 1
        to_consistent = len(real_to_values) <= 1

        consistency_issues = []

        if not from_consistent:
            consistency_issues.append("Same ITEM-ID package has multiple real FROM values")

        if not to_consistent:
            consistency_issues.append("Same ITEM-ID package has multiple real TO values")

        if consistency_issues:
            consistency_status = "needs_review"
        else:
            consistency_status = "verified"

        v = dict(v)
        v["item_id_consistency"] = {
            "status": consistency_status,
            "from_consistent": from_consistent,
            "to_consistent": to_consistent,
            "raw_from_values": raw_from_values,
            "real_from_values": real_from_values,
            "raw_to_values": raw_to_values,
            "real_to_values": real_to_values,
            "issues": consistency_issues,
            "affected_markups": affected_markups,
        }

        updated.append(v)

    return updated


def apply_pull_box_node_validation(item_packages, validation_report):
    """
    Pull boxes are node/junction items.

    They should not be validated only inside their own ITEM-ID package.
    Instead, a pull box is verified by checking whether any conduit package
    from the same source has TO value equal to the pull box ITEM-ID.

    Strict exact circuit-group matching is preserved:
    43N + 45N does NOT match (43,45)N.
    """
    validations_by_key = {
        v.get("package_key"): v
        for v in validation_report
    }

    conduit_validations = [
        v for v in validation_report
        if v.get("package_type") in ["conduit_package", "conduit_only"]
    ]

    updated = []

    for v in validation_report:
        if v.get("package_type") != "box_package":
            updated.append(v)
            continue

        source = v.get("source")
        pull_box_item_id = v.get("item_id")
        pull_box_circuits = v.get("box_circuits") or []

        connected_conduits = []

        for conduit in conduit_validations:
            if conduit.get("source") != source:
                continue

            to_values = conduit.get("to_values") or []

            if pull_box_item_id in to_values:
                connected_conduits.append({
                    "package_key": conduit.get("package_key"),
                    "item_id": conduit.get("item_id"),
                    "conduit_subjects": conduit.get("conduit_subjects") or [],
                    "conduit_circuits": conduit.get("conduit_circuits") or [],
                    "status": conduit.get("status"),
                })

        connected_conduit_circuits = []
        for conduit in connected_conduits:
            for circuit in conduit.get("conduit_circuits") or []:
                connected_conduit_circuits.append(circuit)

        connected_conduit_circuits = unique_preserve_order(connected_conduit_circuits)

        missing_from_connected_conduits = [
            c for c in pull_box_circuits
            if c not in connected_conduit_circuits
        ]

        extra_from_connected_conduits = [
            c for c in connected_conduit_circuits
            if c not in pull_box_circuits
        ]

        v = dict(v)
        v["connected_conduits"] = connected_conduits
        v["connected_conduit_circuits"] = connected_conduit_circuits
        v["missing_from_connected_conduits"] = missing_from_connected_conduits
        v["extra_from_connected_conduits"] = extra_from_connected_conduits

        if not pull_box_circuits:
            v["status"] = "box_package"
            v["confidence"] = "medium"
            v["issues"] = ["Pull box has no circuit groups"]
            v["missing_from_related"] = []
            v["extra_in_related"] = []

        elif not connected_conduits:
            v["status"] = "unlinked_pull_box_needs_review"
            v["confidence"] = "low"
            v["issues"] = [
                "No connected conduit found with same source and TO equal to this pull box ITEM-ID"
            ]
            v["missing_from_related"] = pull_box_circuits
            v["extra_in_related"] = []

        elif missing_from_connected_conduits:
            v["status"] = "needs_review_pull_box"
            v["confidence"] = "low"
            v["issues"] = [
                "Pull box circuit groups are not fully covered by connected conduit packages"
            ]
            v["missing_from_related"] = missing_from_connected_conduits
            v["extra_in_related"] = extra_from_connected_conduits

        else:
            v["status"] = "verified_pull_box"
            v["confidence"] = "high"
            v["issues"] = [
                "Pull box circuit groups are covered by connected conduit package(s)"
            ]

            # For verified pull boxes, do not show pull-box circuits as generic extras.
            v["missing_from_related"] = []
            v["extra_in_related"] = []

        updated.append(v)

    return updated


def is_bad_item_id(value):
    text = (value or "").strip()
    return text == "" or text.upper() == "NONE"


def check_item_id_quality(xml_file_path):
    """
    Lightweight preflight check before full project processing.
    Flags markups where ITEM-ID is empty or NONE for key categories:
    1. Conduit (EMT, UG CONDUIT, ENT, etc.)
    2. Wire (Coilpak, Barrels, etc.)
    3. MC Cables
    4. Pull Boxes
    """
    markups = parse_markup_xml(str(xml_file_path))

    bad_items = []

    for m in markups:
        item_id = m.get("item_id") or ""

        if is_bad_item_id(item_id):
            role = role_from_markup(m)
            subject_upper = (m.get("subject") or "").upper()
            
            sub_category = None
            if role == "conduit" or "ENT" in subject_upper or "UG CONDUIT" in subject_upper:
                sub_category = "Conduit"
            elif role == "wire" or "COILPAK" in subject_upper or "BARRELS" in subject_upper:
                sub_category = "Wire"
            elif role == "mc_cable" or "MC" in subject_upper:
                sub_category = "MC Cable"
            elif role == "box" or "PULL BOX" in subject_upper:
                sub_category = "Pull Box"

            if sub_category:
                bad_items.append({
                    "markup_index": m.get("markup_index"),
                    "subject": m.get("subject"),
                    "item_id": item_id,
                    "from": m.get("from"),
                    "to": m.get("to"),
                    "category": m.get("category"),
                    "circuit_number_raw": m.get("circuit_number_raw"),
                    "layer": m.get("layer"),
                    "measurement_value": m.get("measurement_value"),
                    "measurement_unit": m.get("measurement_unit"),
                    "color": m.get("color"),
                    "sub_category": sub_category,
                })

    return {
        "total_markups": len(markups),
        "bad_item_id_count": len(bad_items),
        "has_bad_item_ids": len(bad_items) > 0,
        "bad_item_id_items": bad_items,
    }


def normalize_metadata_text(value):
    return (value or "").strip()


def normalize_conduit_size(value):
    """
    Normalize conduit sizes for comparison.
    Examples:
    1" -> 1
    1.0" -> 1
    1.25" -> 1.25
    1 1/4" -> 1.25
    1-1/4" -> 1.25
    3/4" -> 0.75
    """
    import re
    from fractions import Fraction

    text = normalize_metadata_text(value)
    if not text:
        return ""

    text = text.replace('"', '').replace("IN", "").strip()
    text = text.replace("-", " ")
    text = " ".join(text.split())

    try:
        # Mixed number: 1 1/4
        if " " in text and "/" in text:
            whole, frac = text.split(" ", 1)
            value_float = float(whole) + float(Fraction(frac))
            return f"{value_float:g}"

        # Fraction only: 3/4
        if "/" in text:
            return f"{float(Fraction(text)):g}"

        # Decimal / whole number
        m = re.search(r"\d+(?:\.\d+)?", text)
        if m:
            return f"{float(m.group(0)):g}"

    except Exception:
        return text.upper()

    return text.upper()


def extract_conduit_size_from_subject(subject):
    import re

    text = normalize_metadata_text(subject)

    # Common examples:
    # O.H. - 1"-EMT
    # O.H.  - 1 1/4"-EMT
    # O.H. - 3/4"-EMT
    # U.G. - 1"-PVC
    # 3/4" STUB DOWN
    m = re.search(r'(\d+\s+\d+/\d+|\d+-\d+/\d+|\d+/\d+|\d+(?:\.\d+)?)\s*"', text)
    if not m:
        return ""

    return m.group(1).replace("-", " ").strip() + '"'


def extract_conduit_type_from_subject(subject):
    text = normalize_metadata_text(subject).upper()

    known_types = ["EMT", "PVC", "RMC", "IMC", "FMC", "LFMC"]

    for t in known_types:
        if t in text:
            return t

    return ""


def normalize_awg(value):
    """
    #10/2 -> #10
    #10 AWG -> #10
    10 AWG -> #10
    """
    import re

    text = normalize_metadata_text(value).upper()
    if not text:
        return ""

    m = re.search(r"#?\s*(\d+)", text)
    if not m:
        return ""

    return f"#{m.group(1)}"


def extract_awg_from_subject(subject):
    return normalize_awg(subject)


def normalize_voltage(value):
    import re

    text = normalize_metadata_text(value).upper()
    if not text or text == "NONE":
        return ""

    m = re.search(r"(\d{2,4})\s*V", text)
    if not m:
        return ""

    return f"{m.group(1)}V"


def validate_subject_metadata_for_markup(markup):
    """
    Validates whether Subject text agrees with structured XML fields.

    CURRENT LOCKED SCOPE:
    1. CATEGORY = CONDUIT / U.G CONDUIT:
       - Subject conduit size must match CONDUIT_SIZE
       - Subject conduit type must match CONDUIT_TYPE

    2. CATEGORY = WIRE:
       - Subject conductor size must match CONDUCTOR_SIZES

    Important:
    - VOLTAGE is intentionally ignored for now.
    - MC CABLE is intentionally ignored for now.
    - This validation is independent from circuit validation.
    """
    category = (markup.get("category") or "").upper().strip()
    subject = markup.get("subject") or ""

    checks = []
    issues = []

    def add_check(field, subject_value, xml_value, normalized_subject, normalized_xml):
        if not xml_value or str(xml_value).strip().upper() == "NONE":
            return

        match = normalized_subject == normalized_xml and normalized_subject != ""

        check = {
            "field": field,
            "subject_value": subject_value,
            "xml_value": xml_value,
            "normalized_subject_value": normalized_subject,
            "normalized_xml_value": normalized_xml,
            "match": match,
        }

        checks.append(check)

        if not match:
            issues.append(
                f"Subject {field} value '{subject_value or 'NOT FOUND'}' does not match XML {field} value '{xml_value}'"
            )

    # CONDUIT / U.G CONDUIT only
    if category in ["CONDUIT", "U.G CONDUIT"]:
        subject_size = extract_conduit_size_from_subject(subject)
        xml_size = markup.get("conduit_size") or ""
        add_check(
            "CONDUIT_SIZE",
            subject_size,
            xml_size,
            normalize_conduit_size(subject_size),
            normalize_conduit_size(xml_size),
        )

        subject_type = extract_conduit_type_from_subject(subject)
        xml_type = markup.get("conduit_type") or ""
        add_check(
            "CONDUIT_TYPE",
            subject_type,
            xml_type,
            subject_type.upper(),
            normalize_metadata_text(xml_type).upper(),
        )

    # WIRE and MC CABLE
    elif category in ["WIRE", "MC CABLE"]:
        subject_awg = extract_awg_from_subject(subject)
        xml_awg = markup.get("conductor_sizes") or ""
        add_check(
            "CONDUCTOR_SIZES",
            subject_awg,
            xml_awg,
            normalize_awg(subject_awg),
            normalize_awg(xml_awg),
        )

    else:
        return {
            "status": "not_applicable",
            "subject": subject,
            "checks": [],
            "issues": [],
        }

    if issues:
        status = "needs_review"
    elif checks:
        status = "verified"
    else:
        status = "not_applicable"

    return {
        "status": status,
        "subject": subject,
        "checks": checks,
        "issues": issues,
    }


def apply_subject_metadata_consistency_validation(item_packages, validation_report):
    """
    Independent validation layer at package level.
    Aggregates per-markup Subject vs XML structured field checks.
    """
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package = package_by_key.get(v.get("package_key"))

        if not package:
            updated.append(v)
            continue

        markup_results = []
        issues = []

        for m in package.get("markups", []):
            result = validate_subject_metadata_for_markup(m)

            if result["status"] == "not_applicable":
                continue

            row = {
                "markup_index": m.get("markup_index"),
                "role": m.get("role"),
                "category": m.get("category"),
                "subject": m.get("subject"),
                "item_from": m.get("from"),
                "item_to": m.get("to"),
                "circuit_number_raw": m.get("circuit_number_raw"),
                "checks": result["checks"],
                "issues": result["issues"],
                "status": result["status"],
            }

            markup_results.append(row)

            for issue in result["issues"]:
                issues.append(f"Markup #{m.get('markup_index')}: {issue}")

        if issues:
            status = "needs_review"
        elif markup_results:
            status = "verified"
        else:
            status = "not_applicable"

        v = dict(v)
        v["subject_metadata_consistency"] = {
            "status": status,
            "issues": issues,
            "markup_results": markup_results,
        }

        updated.append(v)

    return updated


def extract_wire_id_number(subject):
    """
    Extract ID# number from wire subject.

    Example:
    #10/2 CoilPAK, A+N, 120V, BLACK+WHITE, ID#0 -> 0
    """
    import re

    text = subject or ""
    match = re.search(r"\bID#\s*(\d+)\b", text, flags=re.IGNORECASE)

    if not match:
        return None

    return int(match.group(1))


def normalize_wire_subject_base(subject):
    """
    Remove trailing/embedded ID# number from Subject so that same wire family can be grouped.

    Example:
    #10/2 CoilPAK, A+N, 120V, BLACK+WHITE, ID#0
    ->
    #10/2 CoilPAK, A+N, 120V, BLACK+WHITE
    """
    import re

    text = (subject or "").strip()
    text = re.sub(r"\s*,?\s*ID#\s*\d+\b", "", text, flags=re.IGNORECASE)
    text = " ".join(text.split())
    return text


def apply_wire_id_sequence_validation(item_packages, validation_report):
    """
    Independent validation layer:
    For CATEGORY = WIRE rows whose Subject contains ID#<number>,
    validate that ID numbers are continuous per package + wire subject family.

    Rules:
    - If one item exists, expected sequence is [0]
    - If many exist, expected sequence is [0,1,2,...]
    - No missing IDs
    - No duplicate IDs
    - WIRE rows without ID# are ignored
    """
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package = package_by_key.get(v.get("package_key"))

        if not package:
            updated.append(v)
            continue

        family_map = {}

        for m in package.get("markups", []):
            category = (m.get("category") or "").upper().strip()
            subject = m.get("subject") or ""

            if category not in ["WIRE", "MC CABLE"]:
                continue

            wire_id = extract_wire_id_number(subject)

            if wire_id is None:
                continue

            family_base = normalize_wire_subject_base(subject)

            if family_base not in family_map:
                family_map[family_base] = []

            family_map[family_base].append({
                "markup_index": m.get("markup_index"),
                "role": m.get("role"),
                "category": m.get("category"),
                "subject": subject,
                "wire_id": wire_id,
                "from": m.get("from"),
                "to": m.get("to"),
                "circuit_number_raw": m.get("circuit_number_raw"),
                "circuit_groups": m.get("circuit_groups") or [],
                "layer": m.get("layer"),
            })

        family_results = []
        all_issues = []

        for family_base, rows in family_map.items():
            actual_ids = [r["wire_id"] for r in rows]
            sorted_actual_ids = sorted(actual_ids)

            max_id = max(sorted_actual_ids) if sorted_actual_ids else -1
            expected_ids = list(range(0, max_id + 1)) if max_id >= 0 else []

            duplicate_ids = sorted([
                x for x in set(actual_ids)
                if actual_ids.count(x) > 1
            ])

            missing_ids = [
                x for x in expected_ids
                if x not in actual_ids
            ]

            starts_at_zero = 0 in actual_ids if actual_ids else False

            issues = []

            if not starts_at_zero:
                issues.append("Wire ID sequence must start at ID#0")

            if duplicate_ids:
                issues.append(
                    "Duplicate wire ID number(s): " + ", ".join(f"ID#{x}" for x in duplicate_ids)
                )

            if missing_ids:
                issues.append(
                    "Missing wire ID number(s): " + ", ".join(f"ID#{x}" for x in missing_ids)
                )

            if issues:
                status = "needs_review"
            else:
                status = "verified"

            for issue in issues:
                all_issues.append(f"{family_base}: {issue}")

            family_results.append({
                "wire_family": family_base,
                "status": status,
                "actual_ids": sorted_actual_ids,
                "expected_ids": expected_ids,
                "missing_ids": missing_ids,
                "duplicate_ids": duplicate_ids,
                "affected_markups": rows,
                "issues": issues,
            })

        if all_issues:
            status = "needs_review"
        elif family_results:
            status = "verified"
        else:
            status = "not_applicable"

        v = dict(v)
        v["wire_id_sequence_consistency"] = {
            "status": status,
            "issues": all_issues,
            "family_results": family_results,
        }

        updated.append(v)

    return updated


def extract_subject_phase(subject):
    """
    Extract A+N / B+N / C+N from WIRE/MC CABLE subject.
    Supports explicit tags (A+N), parenthesized tags (-(C)), or standard phase color codes.
    """
    import re

    text = subject or ""
    
    # 1. Look for explicit A+N / B+N / C+N
    match = re.search(r"\b([ABC]\+N)\b", text, flags=re.IGNORECASE)
    if match:
        return match.group(1).upper()

    # 2. Look for -(A), -(B), -(C) or (A), (B), (C) phase tags
    match = re.search(r"\(([ABC])\)|[-_]([ABC])\b", text, flags=re.IGNORECASE)
    if match:
        letter = match.group(1) or match.group(2)
        return f"{letter.upper()}+N"

    # 3. Fallback to standard 120/208V color-coding phase indicators
    upper_text = text.upper()
    if "BLACK+WHITE" in upper_text or "BLACK" in upper_text:
        return "A+N"
    if "RED+WHITE" in upper_text or "RED" in upper_text:
        return "B+N"
    if "BLUE+WHITE" in upper_text or "BLUE" in upper_text:
        return "C+N"

    return ""


def extract_numeric_circuits_from_text(circuit_text):
    """
    Extract numeric circuit numbers from circuit text.

    Examples:
    16N -> [16]
    13N,14N -> [13,14]
    (13N,14N) -> [13,14]

    This intentionally extracts numbers only.
    """
    import re

    text = circuit_text or ""
    matches = re.findall(r"\d+", text)
    return [int(x) for x in matches]


def expected_phase_for_circuit_number(circuit_number):
    """
    Circuit phase mapping:
    1,2   -> A+N
    3,4   -> B+N
    5,6   -> C+N
    7,8   -> A+N
    9,10  -> B+N
    11,12 -> C+N
    and so on.
    """
    if circuit_number <= 0:
        return ""

    position = ((circuit_number - 1) % 6) + 1

    if position in [1, 2]:
        return "A+N"

    if position in [3, 4]:
        return "B+N"

    if position in [5, 6]:
        return "C+N"

    return ""


def apply_wire_phase_circuit_validation(item_packages, validation_report):
    """
    Independent validation layer:
    For CATEGORY = WIRE rows whose Subject contains A+N / B+N / C+N,
    validate that CIRCUIT_NUMBER maps to the same phase group.

    WIRE rows without A+N/B+N/C+N are ignored.
    Non-WIRE rows are ignored.
    """
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package = package_by_key.get(v.get("package_key"))

        if not package:
            updated.append(v)
            continue

        checked_markups = []
        all_issues = []

        for m in package.get("markups", []):
            category = (m.get("category") or "").upper().strip()

            if category not in ["WIRE", "MC CABLE"]:
                continue

            subject = m.get("subject") or ""
            subject_phase = extract_subject_phase(subject)

            if not subject_phase:
                continue

            circuit_raw = m.get("circuit_number_raw") or ""
            groups = m.get("circuit_groups") or []
            if not groups and circuit_raw:
                groups = [circuit_raw]

            if not groups:
                continue

            circuit_results = []
            markup_issues = []
            all_circuit_numbers = []

            for group in groups:
                group_circuits = extract_numeric_circuits_from_text(group)
                if not group_circuits:
                    continue

                all_circuit_numbers.extend(group_circuits)
                group_matches = []
                group_results = []

                for circuit_number in group_circuits:
                    expected_phase = expected_phase_for_circuit_number(circuit_number)
                    match = subject_phase == expected_phase
                    group_matches.append(match)

                    group_results.append({
                        "circuit_number": circuit_number,
                        "subject_phase": subject_phase,
                        "expected_phase": expected_phase,
                        "match": match,
                    })

                circuit_results.extend(group_results)

                # If none of the circuits in the group match the subject phase, report an issue for the group
                if not any(group_matches):
                    circuits_str = ", ".join(map(str, group_circuits))
                    markup_issues.append(
                        f"Subject phase {subject_phase} does not match grouped circuit ({circuits_str})."
                    )

            if not circuit_results:
                continue

            status = "needs_review" if markup_issues else "verified"

            for issue in markup_issues:
                all_issues.append(f"Markup #{m.get('markup_index')}: {issue}")

            checked_markups.append({
                "markup_index": m.get("markup_index"),
                "status": status,
                "subject": subject,
                "subject_phase": subject_phase,
                "circuit_number_raw": circuit_raw,
                "circuit_numbers": all_circuit_numbers,
                "circuit_results": circuit_results,
                "issues": markup_issues,
                "from": m.get("from"),
                "to": m.get("to"),
                "layer": m.get("layer"),
                "circuit_groups": m.get("circuit_groups") or [],
            })

        if all_issues:
            status = "needs_review"
        elif checked_markups:
            status = "verified"
        else:
            status = "not_applicable"

        v = dict(v)
        v["wire_phase_circuit_consistency"] = {
            "status": status,
            "issues": all_issues,
            "checked_markups": checked_markups,
        }

        updated.append(v)

    return updated


def apply_duplicate_component_validation(item_packages, validation_report):
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package_key = v.get("package_key")
        package = package_by_key.get(package_key)

        if not package:
            updated.append(v)
            continue

        role_counts = package.get("role_counts", {})
        conduit_count = role_counts.get("conduit", 0)
        box_count = role_counts.get("box", 0)
        mc_cable_count = role_counts.get("mc_cable", 0)

        issues = []
        if conduit_count > 1:
            issues.append(f"Multiple conduit markups ({conduit_count}) share the same ITEM-ID package")
        if box_count > 1:
            issues.append(f"Multiple pull box markups ({box_count}) share the same ITEM-ID package")
        if mc_cable_count > 1:
            issues.append(f"Multiple MC cable markups ({mc_cable_count}) share the same ITEM-ID package")

        if issues:
            status = "needs_review"
        else:
            status = "verified"

        v = dict(v)
        v["duplicate_component_consistency"] = {
            "status": status,
            "issues": issues,
            "conduit_count": conduit_count,
            "box_count": box_count,
            "mc_cable_count": mc_cable_count,
        }
        updated.append(v)

    return updated


def apply_connector_specification_validation(item_packages, validation_report):
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package = package_by_key.get(v.get("package_key"))

        if not package:
            updated.append(v)
            continue

        checked_markups = []
        all_issues = []

        for m in package.get("markups", []):
            role = m.get("role")
            category = (m.get("category") or "").upper().strip()

            is_mc = (role == "mc_cable" or category == "MC CABLE")
            is_conduit = (role == "conduit" or "CONDUIT" in category)

            if not is_mc and not is_conduit:
                continue

            connectors = (m.get("connectors") or "").strip()
            markup_issues = []
            expected = ""

            if is_mc:
                expected = "40 AST"
                if connectors.upper() != "40 AST":
                    markup_issues.append(f"MC Cable requires static connector value '40 AST' (found '{connectors or 'NONE'}')")
            elif is_conduit:
                expected = "2"
                if connectors != "2":
                    markup_issues.append(f"Conduit requires static connector value '2' (found '{connectors or 'NONE'}')")

            if markup_issues:
                status = "needs_review"
                all_issues.extend([f"Markup #{m.get('markup_index')}: {x}" for x in markup_issues])
            else:
                status = "verified"

            checked_markups.append({
                "markup_index": m.get("markup_index"),
                "status": status,
                "role": "mc_cable" if is_mc else "conduit",
                "subject": m.get("subject"),
                "connectors": connectors,
                "expected": expected,
                "issues": markup_issues,
            })

        if all_issues:
            status = "needs_review"
        elif checked_markups:
            status = "verified"
        else:
            status = "not_applicable"

        v = dict(v)
        v["connector_specification_consistency"] = {
            "status": status,
            "issues": all_issues,
            "checked_markups": checked_markups,
        }
        updated.append(v)

    return updated


def extract_conductor_count(subject):
    """
    Extract conductor count from Subject string.
    Looks for size/conductors pattern (e.g. 12/2 -> 2, 10/8 -> 8).
    Defaults to 1 if no slash is found and it is a wire/mc cable.
    """
    import re
    text = subject or ""
    match = re.search(r"(?:^|[^0-9])\d+/(\d+)(?:[^0-9]|$)", text)
    if match:
        return int(match.group(1))
    return 1


def safe_int(value, default=0):
    if not value:
        return default
    try:
        return int(float(str(value).strip()))
    except (ValueError, TypeError):
        return default


def apply_terminator_specification_validation(item_packages, validation_report):
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package = package_by_key.get(v.get("package_key"))

        if not package:
            updated.append(v)
            continue

        checked_markups = []
        all_issues = []

        for m in package.get("markups", []):
            role = m.get("role")
            category = (m.get("category") or "").upper().strip()

            is_mc = (role == "mc_cable" or category == "MC CABLE")
            is_wire = (role == "wire" or category == "WIRE")

            if not is_mc and not is_wire:
                continue

            subject = m.get("subject") or ""
            subject_upper = subject.upper()
            is_mc = (role == "mc_cable" or category == "MC CABLE" or "MC CABLE" in subject_upper)
            is_wire = (
                not is_mc and (
                    role in ["wire", "callout"] or 
                    category in ["WIRE", "CALL OUT"] or 
                    "WIRE" in subject_upper or 
                    "COILPAK" in subject_upper or
                    re.search(r"#\d+", subject) is not None
                )
            )

            if not is_mc and not is_wire:
                continue

            conductors = extract_conductor_count(subject)

            # Rule:
            # - MC Cable: expected = conductors * 2 + 2
            # - Wire: expected = conductors * 2
            if is_mc:
                expected = (conductors * 2) + 2
            else:
                expected = conductors * 2

            terminators_raw = m.get("terminators")
            terminators_val = safe_int(terminators_raw, default=0)

            markup_issues = []
            if terminators_val != expected:
                label = "MC Cable" if is_mc else "Wire"
                markup_issues.append(
                    f"{label} (conductors={conductors}) requires expected terminators={expected} "
                    f"(found '{terminators_raw or 'NONE'}')"
                )

            if markup_issues:
                status = "needs_review"
                all_issues.extend([f"Markup #{m.get('markup_index')}: {x}" for x in markup_issues])
            else:
                status = "verified"

            checked_markups.append({
                "markup_index": m.get("markup_index"),
                "status": status,
                "role": "mc_cable" if is_mc else "wire",
                "subject": subject,
                "conductors": conductors,
                "terminators": terminators_raw,
                "expected": expected,
                "issues": markup_issues,
            })

        if all_issues:
            status = "needs_review"
        elif checked_markups:
            status = "verified"
        else:
            status = "not_applicable"

        v = dict(v)
        v["terminator_specification_consistency"] = {
            "status": status,
            "issues": all_issues,
            "checked_markups": checked_markups,
        }
        updated.append(v)

    return updated


def extract_conduit_length(markup):
    """
    Extract conduit length in feet.
    Priority:
    1. rounded_length
    2. detailed_length_ft
    3. measurement_value
    """
    for field in ["rounded_length", "detailed_length_ft", "measurement_value"]:
        val = (markup.get(field) or "").strip()
        if val:
            try:
                cleaned = "".join(c for c in val if c.isdigit() or c == ".")
                if cleaned:
                    return float(cleaned)
            except (ValueError, TypeError):
                continue
    return 0.0


def apply_conduit_length_voltage_drop_validation(item_packages, validation_report, threshold_ft=90.0):
    package_by_key = {
        p.get("package_key"): p
        for p in item_packages
    }

    updated = []

    for v in validation_report:
        package = package_by_key.get(v.get("package_key"))

        if not package:
            updated.append(v)
            continue

        conduit_markups = []
        flagged_markups = []

        for m in package.get("markups", []):
            role = m.get("role")
            category = (m.get("category") or "").upper().strip()
            subject = (m.get("subject") or "").strip()
            subject_upper = subject.upper()

            # Skip stubs and sleeves
            if "STUB" in category or "STUB" in subject_upper or "SLEEVE" in category or "SLEEVE" in subject_upper:
                continue

            is_conduit = (role == "conduit" or "CONDUIT" in category or "EMT" in subject_upper or "O.H." in subject_upper)
            if not is_conduit:
                continue

            length_ft = extract_conduit_length(m)
            is_flagged = length_ft > threshold_ft

            info = {
                "markup_index": m.get("markup_index"),
                "item_id": m.get("item_id") or package.get("item_id") or "NONE",
                "subject": subject,
                "from": m.get("from") or package.get("source") or "NONE",
                "to": m.get("to") or "NONE",
                "circuit_number_raw": m.get("circuit_number_raw") or "NONE",
                "circuit_groups": m.get("circuit_groups") or [],
                "rounded_length": m.get("rounded_length") or "",
                "detailed_length_ft": m.get("detailed_length_ft") or "",
                "length_ft": length_ft,
                "threshold_ft": threshold_ft,
                "exceeds_threshold": is_flagged,
                "status": "needs_voltage_drop_review" if is_flagged else "verified",
            }
            conduit_markups.append(info)
            if is_flagged:
                flagged_markups.append(info)

        if flagged_markups:
            status = "needs_voltage_drop_review"
            issues = [
                f"Conduit #{c['markup_index']} ('{c['item_id']}') length {c['length_ft']:.1f} ft exceeds {threshold_ft} ft threshold (Requires Voltage Drop Review)"
                for c in flagged_markups
            ]
        elif conduit_markups:
            status = "verified"
            issues = []
        else:
            status = "not_applicable"
            issues = []

        v = dict(v)
        v["voltage_drop_review"] = {
            "status": status,
            "threshold_ft": threshold_ft,
            "flagged_count": len(flagged_markups),
            "total_conduits": len(conduit_markups),
            "flagged_conduits": flagged_markups,
            "checked_conduits": conduit_markups,
            "issues": issues,
        }
        updated.append(v)

    return updated


def process_xml_project(xml_file_path, project_id, output_root=None):
    if output_root is None:
        project_dir = PROJECTS_DIR / project_id
    else:
        project_dir = Path(output_root) / project_id
    project_dir.mkdir(parents=True, exist_ok=True)

    enriched_markups = enrich_markups(xml_file_path)
    source_index = build_source_index(enriched_markups)
    item_packages = build_item_packages(enriched_markups)
    validation_report = [validate_package(p) for p in item_packages]
    validation_report = apply_pull_box_node_validation(item_packages, validation_report)
    validation_report = apply_item_id_consistency_validation(item_packages, validation_report)
    validation_report = apply_subject_metadata_consistency_validation(item_packages, validation_report)
    validation_report = apply_wire_id_sequence_validation(item_packages, validation_report)
    validation_report = apply_wire_phase_circuit_validation(item_packages, validation_report)
    validation_report = apply_duplicate_component_validation(item_packages, validation_report)
    validation_report = apply_connector_specification_validation(item_packages, validation_report)
    validation_report = apply_terminator_specification_validation(item_packages, validation_report)
    validation_report = apply_conduit_length_voltage_drop_validation(item_packages, validation_report)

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
    item_id_consistency_counts = {}
    subject_metadata_consistency_counts = {}
    wire_id_sequence_consistency_counts = {}
    wire_phase_circuit_consistency_counts = {}
    duplicate_component_consistency_counts = {}
    connector_specification_consistency_counts = {}
    terminator_specification_consistency_counts = {}
    voltage_drop_review_counts = {}
    role_counts = {}
    category_counts = {}

    for v in validation_report:
        status_counts[v["status"]] = status_counts.get(v["status"], 0) + 1
        package_type_counts[v["package_type"]] = package_type_counts.get(v["package_type"], 0) + 1

        consistency_status = (v.get("item_id_consistency") or {}).get("status", "not_checked")
        item_id_consistency_counts[consistency_status] = item_id_consistency_counts.get(consistency_status, 0) + 1

        subject_status = (v.get("subject_metadata_consistency") or {}).get("status", "not_checked")
        subject_metadata_consistency_counts[subject_status] = subject_metadata_consistency_counts.get(subject_status, 0) + 1

        wire_id_status = (v.get("wire_id_sequence_consistency") or {}).get("status", "not_checked")
        wire_id_sequence_consistency_counts[wire_id_status] = wire_id_sequence_consistency_counts.get(wire_id_status, 0) + 1

        wire_phase_status = (v.get("wire_phase_circuit_consistency") or {}).get("status", "not_checked")
        wire_phase_circuit_consistency_counts[wire_phase_status] = wire_phase_circuit_consistency_counts.get(wire_phase_status, 0) + 1

        dup_status = (v.get("duplicate_component_consistency") or {}).get("status", "not_checked")
        duplicate_component_consistency_counts[dup_status] = duplicate_component_consistency_counts.get(dup_status, 0) + 1

        conn_status = (v.get("connector_specification_consistency") or {}).get("status", "not_checked")
        connector_specification_consistency_counts[conn_status] = connector_specification_consistency_counts.get(conn_status, 0) + 1

        term_status = (v.get("terminator_specification_consistency") or {}).get("status", "not_checked")
        terminator_specification_consistency_counts[term_status] = terminator_specification_consistency_counts.get(term_status, 0) + 1

        vd_status = (v.get("voltage_drop_review") or {}).get("status", "not_checked")
        voltage_drop_review_counts[vd_status] = voltage_drop_review_counts.get(vd_status, 0) + 1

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
        "item_id_consistency_counts": item_id_consistency_counts,
        "subject_metadata_consistency_counts": subject_metadata_consistency_counts,
        "wire_id_sequence_consistency_counts": wire_id_sequence_consistency_counts,
        "duplicate_component_consistency_counts": duplicate_component_consistency_counts,
        "connector_specification_consistency_counts": connector_specification_consistency_counts,
        "terminator_specification_consistency_counts": terminator_specification_consistency_counts,
        "voltage_drop_review_counts": voltage_drop_review_counts,
        "role_counts": role_counts,
        "category_counts": category_counts,
        "top_sources": source_index[:10],
    }


def save_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def load_project_file(project_id, filename, output_root=None):
    if output_root is None:
        path = PROJECTS_DIR / project_id / filename
    else:
        path = Path(output_root) / project_id / filename

    if not path.exists():
        raise FileNotFoundError(f"Project file not found: {path}")

    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)
