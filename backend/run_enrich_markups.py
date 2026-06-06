import json
from pathlib import Path
from app.parser.xml_parser import parse_markup_xml
from app.parser.circuit_parser import parse_circuit_number


SAMPLES_DIR = Path("samples")
OUTPUT_FILE = "outputs/reports/enriched_markups.json"


def find_xml_file():
    xml_files = list(SAMPLES_DIR.glob("*.xml"))

    if not xml_files:
        raise FileNotFoundError("No .xml file found inside samples/ folder")

    if len(xml_files) > 1:
        print("Multiple XML files found. Using the first one:")
        for f in xml_files:
            print(" -", f)

    return str(xml_files[0])


def main():
    xml_file = find_xml_file()
    print(f"Using XML file: {xml_file}")

    markups = parse_markup_xml(xml_file)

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

    Path("outputs/reports").mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(enriched, f, indent=2)

    print(f"\nTotal markups enriched: {len(enriched)}")
    print(f"Saved: {OUTPUT_FILE}")

    print("\nSample circuit-bearing markups:")
    count = 0
    for m in enriched:
        if m["has_circuits"]:
            print("-" * 80)
            print("Index:", m["markup_index"])
            print("Subject:", m["subject"])
            print("ITEM-ID:", m["item_id"])
            print("FROM:", m["from"])
            print("Parsed source:", m["parsed_source"])
            print("Raw circuit:", m["circuit_number_raw"])
            print("Circuit groups:", m["circuit_groups"])
            count += 1
            if count >= 10:
                break


if __name__ == "__main__":
    main()
