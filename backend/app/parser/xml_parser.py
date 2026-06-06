import xml.etree.ElementTree as ET
from pathlib import Path


def clean_text(value):
    if value is None:
        return ""
    return value.strip()


def parse_markup_xml(xml_path: str):
    """
    Reads Bluebeam/Revu style XML markup file and returns list of markup dictionaries.
    """
    path = Path(xml_path)

    if not path.exists():
        raise FileNotFoundError(f"XML file not found: {xml_path}")

    tree = ET.parse(path)
    root = tree.getroot()

    markups = []

    for idx, markup in enumerate(root.findall(".//Markup"), start=1):
        item = {
            "markup_index": idx,
            "checkmark": "",
            "subject": "",
            "item_id": "",
            "label": "",
            "from": "",
            "to": "",
            "circuit_number_raw": "",
            "circuit_sizes": "",
            "voltage": "",
            "conduit_type": "",
            "conduit_size": "",
            "system_marker": "",
            "author": "",
            "layer": "",
            "date": "",
            "measurement_value": "",
            "measurement_unit": "",
            "notes": "",
            "category": "",
            "sheet_series": "",
            "custom_sheet_series": "",
            "matrix_type": "",
            "added_length": "",
            "page_index": "",
            "color": "",
        }

        for child in markup:
            tag = child.tag.strip()
            text = clean_text(child.text)

            if tag == "Checkmark":
                item["checkmark"] = text
            elif tag == "Subject":
                item["subject"] = text
            elif tag == "ITEM-ID":
                item["item_id"] = text
            elif tag == "Label":
                item["label"] = text
            elif tag == "FROM":
                item["from"] = text
            elif tag == "TO":
                item["to"] = text
            elif tag == "CIRCUIT_NUMBER":
                item["circuit_number_raw"] = text
            elif tag == "CIRCUIT_SIZES":
                item["circuit_sizes"] = text
            elif tag == "VOLTAGE":
                item["voltage"] = text
            elif tag == "CONDUIT_TYPE":
                item["conduit_type"] = text
            elif tag == "CONDUIT_SIZE":
                item["conduit_size"] = text
            elif tag == "SYSTEM_MARKER":
                item["system_marker"] = text
            elif tag == "Author":
                item["author"] = text
            elif tag == "Layer":
                item["layer"] = text
            elif tag == "Date":
                item["date"] = text
            elif tag == "Measurement":
                item["measurement_value"] = text
                item["measurement_unit"] = child.attrib.get("unit", "")
            elif tag == "NOTES":
                item["notes"] = text
            elif tag in ["CATEGORY", "CATAGORY"]:
                item["category"] = text
            elif tag == "SHEET_SERIES":
                item["sheet_series"] = text
            elif tag == "CUSTOM_SHEET_SERIES":
                item["custom_sheet_series"] = text
            elif tag == "MATRIX_TYPE":
                item["matrix_type"] = text
            elif tag == "ADDED_LENGTH":
                item["added_length"] = text
            elif tag == "Page_Index":
                item["page_index"] = text
            elif tag == "Color":
                item["color"] = text

        markups.append(item)

    return markups
