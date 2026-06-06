import json


INPUT_FILE = "outputs/reports/package_validation_report.json"


def print_package(v):
    print("=" * 120)
    print("Package:", v["package_key"])
    print("Source:", v["source"])
    print("Item ID:", v["item_id"])
    print("Type:", v["package_type"])
    print("Status:", v["status"])
    print("Confidence:", v["confidence"])
    print("TO:", v["to_values"])
    print("Conduit subjects:", v["conduit_subjects"])
    print("Wire/callout subjects:", v["wire_callout_subjects"])
    print("Box subjects:", v["box_subjects"])
    print("Conduit circuits:", v["conduit_circuits"])
    print("Wire/callout circuits:", v["wire_callout_circuits"])
    print("Box circuits:", v["box_circuits"])
    print("Missing:", v["missing_from_related"])
    print("Extra:", v["extra_in_related"])
    print("Green present:", v["green_present"])
    print("Issues:")
    for issue in v["issues"]:
        print(" -", issue)


def main():
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        validations = json.load(f)

    needs_review = [v for v in validations if v["status"] == "needs_review"]
    partial = [v for v in validations if v["status"] == "partially_verified_xml"]

    print(f"Needs review count: {len(needs_review)}")
    for v in needs_review:
        print_package(v)

    print("\n\n")
    print(f"Partially verified count: {len(partial)}")
    for v in partial[:30]:
        print_package(v)


if __name__ == "__main__":
    main()
