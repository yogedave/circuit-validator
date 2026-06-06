import json
from pathlib import Path
from collections import defaultdict


INPUT_FILE = "outputs/reports/enriched_markups.json"
OUTPUT_JSON = "outputs/reports/source_index.json"


def role_from_markup(markup):
    category = (markup.get("category") or "").upper()
    subject = (markup.get("subject") or "").upper()

    if "CONDUIT" in category or "EMT" in subject or "O.H." in subject or "STUB" in subject:
        return "conduit"

    if "PULL BOX" in category or "PULL BOX" in subject or "JBOX" in subject or "JUNCTION" in subject:
        return "box"

    if "WIRE" in category or "COILPAK" in subject:
        return "wire"

    if "MC CABLE" in category or "MC CABLE" in subject:
        return "mc_cable"

    if "CALL OUT" in category:
        return "callout"

    return "other"


def main():
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        markups = json.load(f)

    source_index = {}

    for m in markups:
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
                "markups": [],
            }

        role = role_from_markup(m)

        source_index[source]["total_markups"] += 1
        source_index[source]["role_counts"][role] += 1

        item_id = m.get("item_id") or ""
        if item_id:
            source_index[source]["item_ids"].add(item_id)

        for cg in m.get("circuit_groups") or []:
            source_index[source]["circuit_groups"].add(cg)

        source_index[source]["markups"].append({
            "markup_index": m.get("markup_index"),
            "subject": m.get("subject"),
            "item_id": m.get("item_id"),
            "from": m.get("from"),
            "to": m.get("to"),
            "category": m.get("category"),
            "role": role,
            "circuit_groups": m.get("circuit_groups"),
            "measurement_value": m.get("measurement_value"),
            "measurement_unit": m.get("measurement_unit"),
        })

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
            "markups": data["markups"],
        })

    clean_index = sorted(clean_index, key=lambda x: x["total_markups"], reverse=True)

    Path("outputs/reports").mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(clean_index, f, indent=2)

    print(f"Built source index for {len(clean_index)} sources")
    print(f"Saved: {OUTPUT_JSON}")

    print("\nTop sources:")
    for s in clean_index[:15]:
        print("-" * 80)
        print("Source:", s["source"])
        print("Total markups:", s["total_markups"])
        print("Role counts:", s["role_counts"])
        print("Item IDs:", s["item_id_count"])
        print("Circuit groups:", s["circuit_group_count"])


if __name__ == "__main__":
    main()
