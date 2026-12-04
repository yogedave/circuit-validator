import json
from pathlib import Path
from app.parser.xml_parser import parse_markup_xml


XML_FILE = "samples/demo_synthetic.xml"
OUTPUT_FILE = "outputs/reports/parsed_markups.json"


def main():
    markups = parse_markup_xml(XML_FILE)

    print(f"Total markups found: {len(markups)}")

    subjects = {}
    categories = {}
    sources = {}

    for m in markups:
        subjects[m["subject"]] = subjects.get(m["subject"], 0) + 1
        categories[m["category"]] = categories.get(m["category"], 0) + 1
        sources[m["from"]] = sources.get(m["from"], 0) + 1

    print("\nTop subjects:")
    for subject, count in sorted(subjects.items(), key=lambda x: x[1], reverse=True)[:20]:
        print(f"{count:5}  {subject}")

    print("\nCategories:")
    for category, count in sorted(categories.items(), key=lambda x: x[1], reverse=True):
        print(f"{count:5}  {category}")

    print("\nTop FROM sources:")
    for source, count in sorted(sources.items(), key=lambda x: x[1], reverse=True)[:20]:
        print(f"{count:5}  {source}")

    Path("outputs/reports").mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(markups, f, indent=2)

    print(f"\nSaved parsed output to: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
