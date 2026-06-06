import json
from pathlib import Path


INPUT_FILE = "outputs/reports/item_packages.json"
OUTPUT_JSON = "outputs/reports/package_validation_report.json"
OUTPUT_CSV = "outputs/reports/package_validation_report.csv"


def unique_preserve_order(values):
    seen = set()
    result = []

    for value in values:
        if value and value not in seen:
            seen.add(value)
            result.append(value)

    return result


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


def csv_escape(value):
    if value is None:
        return ""

    text = str(value).replace('"', '""')

    if "," in text or "\n" in text or '"' in text:
        return f'"{text}"'

    return text


def main():
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        packages = json.load(f)

    validations = [validate_package(p) for p in packages]

    Path("outputs/reports").mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(validations, f, indent=2)

    headers = [
        "package_key",
        "source",
        "item_id",
        "package_type",
        "status",
        "confidence",
        "markup_count",
        "to_values",
        "conduit_circuits",
        "wire_callout_circuits",
        "box_circuits",
        "missing_from_related",
        "extra_in_related",
        "green_present",
        "issues",
        "conduit_subjects",
        "wire_callout_subjects",
        "box_subjects",
    ]

    with open(OUTPUT_CSV, "w", encoding="utf-8") as f:
        f.write(",".join(headers) + "\n")

        for v in validations:
            row = []
            for h in headers:
                value = v.get(h)

                if isinstance(value, list):
                    value = " | ".join(str(x) for x in value)
                elif isinstance(value, dict):
                    value = json.dumps(value)

                row.append(csv_escape(value))

            f.write(",".join(row) + "\n")

    status_counts = {}
    for v in validations:
        status = v["status"]
        status_counts[status] = status_counts.get(status, 0) + 1

    print(f"Validated packages: {len(validations)}")
    print(f"Saved JSON: {OUTPUT_JSON}")
    print(f"Saved CSV: {OUTPUT_CSV}")

    print("\nStatus counts:")
    for status, count in sorted(status_counts.items(), key=lambda x: x[1], reverse=True):
        print(f"{count:5}  {status}")

    print("\nNeeds review packages:")
    for v in validations:
        if v["status"] == "needs_review":
            print("-" * 100)
            print("Package:", v["package_key"])
            print("Conduit circuits:", v["conduit_circuits"])
            print("Wire/callout circuits:", v["wire_callout_circuits"])
            print("Box circuits:", v["box_circuits"])
            print("Missing:", v["missing_from_related"])
            print("Extra:", v["extra_in_related"])
            print("Issues:", v["issues"])


if __name__ == "__main__":
    main()
