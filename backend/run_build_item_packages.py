import json
from pathlib import Path
from collections import defaultdict


INPUT_FILE = "outputs/reports/enriched_markups.json"
OUTPUT_JSON = "outputs/reports/item_packages.json"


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


def unique_preserve_order(values):
    seen = set()
    result = []

    for value in values:
        if value and value not in seen:
            seen.add(value)
            result.append(value)

    return result


def main():
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        markups = json.load(f)

    package_map = {}

    for m in markups:
        item_id = (m.get("item_id") or "").strip()

        # Skip markups without ITEM-ID.
        # Later we can create inferred groups, but first keep it clean.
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

    for key, p in package_map.items():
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

    packages = sorted(
        packages,
        key=lambda x: (x["source"], x["item_id"])
    )

    Path("outputs/reports").mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(packages, f, indent=2)

    print(f"Built ITEM-ID packages: {len(packages)}")
    print(f"Saved: {OUTPUT_JSON}")

    print("\nSample packages:")
    shown = 0
    for p in packages:
        if p["package_type"] in ["conduit_package", "conduit_only", "box_package"]:
            print("-" * 100)
            print("Package:", p["package_key"])
            print("Type:", p["package_type"])
            print("Markup count:", p["markup_count"])
            print("Role counts:", p["role_counts"])
            print("TO values:", p["to_values"])
            print("Circuit groups:", p["circuit_groups"])
            print("Subjects:", p["subjects"][:8])
            shown += 1
            if shown >= 15:
                break


if __name__ == "__main__":
    main()
