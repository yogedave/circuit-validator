import json
from pathlib import Path
from html import escape


INPUT_FILE = "outputs/reports/package_validation_report.json"
OUTPUT_HTML = "outputs/reports/package_validation_report.html"


CATEGORY_PRIORITY = [
    "CONDUIT",
    "PULL BOXES",
    "MC CABLE",
    "U.G CONDUIT",
    "WIRE",
    "CALL OUT",
]


def badge(status):
    label = escape(status)

    if status == "verified_xml":
        color = "#166534"
        bg = "#dcfce7"
    elif status == "needs_review":
        color = "#991b1b"
        bg = "#fee2e2"
    elif status == "partially_verified_xml":
        color = "#92400e"
        bg = "#fef3c7"
    elif status in ["box_package", "wire_callout_package"]:
        color = "#1e40af"
        bg = "#dbeafe"
    else:
        color = "#374151"
        bg = "#f3f4f6"

    return f'<span class="badge" style="color:{color};background:{bg};">{label}</span>'


def list_text(items):
    if not items:
        return '<span class="muted">—</span>'
    return "<br>".join(escape(str(x)) for x in items)

def safe_filename(value):
    import re
    value = str(value)
    value = value.replace("::", "__")
    value = re.sub(r"[^A-Za-z0-9_.-]+", "_", value)
    return value + ".html"


def package_link(package_key):
    filename = safe_filename(package_key)
    return f'package_details/{filename}'


def get_primary_category(row):
    """
    Pick best category label for grouping.
    Uses subjects/category context from report.
    """
    package_type = row.get("package_type", "")

    subjects = " ".join(row.get("subjects") or []).upper()
    conduit_subjects = " ".join(row.get("conduit_subjects") or []).upper()
    wire_subjects = " ".join(row.get("wire_callout_subjects") or []).upper()
    box_subjects = " ".join(row.get("box_subjects") or []).upper()

    all_text = f"{subjects} {conduit_subjects} {wire_subjects} {box_subjects}".upper()

    if "U.G" in all_text or "U.G." in all_text or "PVC" in all_text:
        return "U.G CONDUIT"

    if "PULL BOX" in all_text:
        return "PULL BOXES"

    if "MC CABLE" in all_text:
        return "MC CABLE"

    if "CONDUIT" in package_type.upper() or "EMT" in all_text or "O.H" in all_text or "STUB" in all_text:
        return "CONDUIT"

    if "COILPAK" in all_text or package_type == "wire_callout_package":
        if "CALL OUT" in all_text:
            return "CALL OUT"
        return "WIRE"

    if "CALL OUT" in all_text:
        return "CALL OUT"

    return "OTHER"


def get_class_name(row):
    """
    Human-readable class name shown in UI/report.
    """
    category = get_primary_category(row)
    package_type = row.get("package_type", "")

    if category == "CONDUIT":
        return "Conduit Package" if "conduit" in package_type else "Conduit Item"
    if category == "U.G CONDUIT":
        return "Underground Conduit Package"
    if category == "PULL BOXES":
        return "Pull Box / Junction Box"
    if category == "MC CABLE":
        return "MC Cable"
    if category == "WIRE":
        return "Wire / CoilPAK"
    if category == "CALL OUT":
        return "Callout"
    return "Other Markup"


def category_sort_key(row):
    category = get_primary_category(row)

    try:
        priority = CATEGORY_PRIORITY.index(category)
    except ValueError:
        priority = len(CATEGORY_PRIORITY)

    return (
        priority,
        category,
        row.get("source", ""),
        row.get("item_id", ""),
        row.get("package_key", ""),
    )


def render_table(rows, columns_mode="full"):
    if not rows:
        return '<p class="muted">No items found.</p>'

    html = """
    <table>
      <thead>
        <tr>
          <th>Package</th>
          <th>Main Category</th>
          <th>Class Name</th>
          <th>Status</th>
          <th>Green</th>
          <th>Conduit Circuits</th>
          <th>Wire/Callout Circuits</th>
          <th>Box Circuits</th>
          <th>Missing</th>
          <th>Extra</th>
          <th>Issues</th>
        </tr>
      </thead>
      <tbody>
"""

    for r in rows:
        html += f"""
        <tr>
          <td>
            <strong><a href="{package_link(r["package_key"])}">{escape(r["package_key"])}</a></strong><br>
            <span class="small">Source: {escape(r["source"])} | Item: {escape(r["item_id"])}</span>
          </td>
          <td><strong>{escape(get_primary_category(r))}</strong></td>
          <td>{escape(get_class_name(r))}</td>
          <td>{badge(r["status"])}</td>
          <td>{escape(str(r.get("green_present", False)))}</td>
          <td>{list_text(r.get("conduit_circuits"))}</td>
          <td>{list_text(r.get("wire_callout_circuits"))}</td>
          <td>{list_text(r.get("box_circuits"))}</td>
          <td class="issues">{list_text(r.get("missing_from_related"))}</td>
          <td class="issues">{list_text(r.get("extra_in_related"))}</td>
          <td>{list_text(r.get("issues"))}</td>
        </tr>
"""

    html += """
      </tbody>
    </table>
"""
    return html


def main():
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        rows = json.load(f)

    for r in rows:
        r["main_category"] = get_primary_category(r)
        r["class_name"] = get_class_name(r)

    rows_sorted = sorted(rows, key=category_sort_key)

    total = len(rows)
    needs_review = [r for r in rows_sorted if r["status"] == "needs_review"]
    partial = [r for r in rows_sorted if r["status"] == "partially_verified_xml"]
    verified = [r for r in rows_sorted if r["status"] == "verified_xml"]

    category_counts = {}
    for r in rows:
        category = r["main_category"]
        category_counts[category] = category_counts.get(category, 0) + 1

    html = f"""
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Package Validation Report</title>
  <style>
    body {{
      font-family: Arial, sans-serif;
      margin: 24px;
      background: #f8fafc;
      color: #111827;
    }}
    h1, h2, h3 {{
      margin-bottom: 8px;
    }}
    .cards {{
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin: 18px 0 24px;
    }}
    .card {{
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 14px 18px;
      min-width: 150px;
      box-shadow: 0 1px 2px rgba(0,0,0,0.04);
    }}
    .card .num {{
      font-size: 28px;
      font-weight: bold;
      margin-top: 4px;
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      background: white;
      margin-bottom: 28px;
      border: 1px solid #e5e7eb;
    }}
    th, td {{
      border-bottom: 1px solid #e5e7eb;
      padding: 10px;
      text-align: left;
      vertical-align: top;
      font-size: 13px;
    }}
    th {{
      background: #f1f5f9;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: .04em;
    }}
    .badge {{
      padding: 4px 8px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: bold;
      display: inline-block;
      white-space: nowrap;
    }}
    .muted {{
      color: #6b7280;
    }}
    .section {{
      margin-top: 34px;
    }}
    .issues {{
      color: #991b1b;
      font-weight: 500;
    }}
    .small {{
      font-size: 12px;
      color: #6b7280;
    }}
    .note {{
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      border-radius: 10px;
      padding: 12px 14px;
      margin: 12px 0 20px;
      color: #312e81;
    }}
  </style>
</head>
<body>
  <h1>Package Validation Report</h1>
  <div class="small">Strict exact circuit-group matching. Grouped circuits are not treated as equivalent to individual circuits.</div>

  <div class="cards">
    <div class="card"><div>Total packages</div><div class="num">{total}</div></div>
    <div class="card"><div>Verified XML</div><div class="num">{len(verified)}</div></div>
    <div class="card"><div>Needs review</div><div class="num">{len(needs_review)}</div></div>
    <div class="card"><div>Partial</div><div class="num">{len(partial)}</div></div>
  </div>

  <div class="cards">
"""

    for category in CATEGORY_PRIORITY + ["OTHER"]:
        count = category_counts.get(category, 0)
        html += f"""
    <div class="card">
      <div>{escape(category)}</div>
      <div class="num">{count}</div>
    </div>
"""

    html += """
  </div>

  <div class="section">
    <h2>Needs Review</h2>
    <div class="note">These packages have strict circuit-group mismatches or missing required related data. Review these first.</div>
"""
    html += render_table(needs_review)

    html += """
  </div>

  <div class="section">
    <h2>Partially Verified</h2>
    <div class="note">These packages have usable XML relationships but still have warnings like extra circuit groups, missing GREEN callout, or missing TO route.</div>
"""
    html += render_table(partial)

    html += """
  </div>

  <div class="section">
    <h2>Prioritized Package List</h2>
    <div class="note">
      Packages are ordered by your priority categories first:
      CONDUIT, PULL BOXES, MC CABLE, U.G CONDUIT, WIRE, CALL OUT, then remaining categories.
    </div>
"""

    for category in CATEGORY_PRIORITY + ["OTHER"]:
        category_rows = [
            r for r in rows_sorted
            if r["main_category"] == category
            and r["status"] not in ["needs_review", "partially_verified_xml"]
        ]
        if not category_rows:
            continue

        html += f"""
    <h3>{escape(category)} ({len(category_rows)})</h3>
"""
        html += render_table(category_rows)

    html += """
  </div>
</body>
</html>
"""

    Path("outputs/reports").mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_HTML, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"Saved HTML report: {OUTPUT_HTML}")
    print("Open it with:")
    print(f"open {OUTPUT_HTML}")


if __name__ == "__main__":
    main()
