import json
import re
from pathlib import Path
from html import escape


VALIDATION_FILE = "outputs/reports/package_validation_report.json"
PACKAGES_FILE = "outputs/reports/item_packages.json"
DETAIL_DIR = Path("outputs/reports/package_details")


def safe_filename(value):
    value = str(value)
    value = value.replace("::", "__")
    value = re.sub(r"[^A-Za-z0-9_.-]+", "_", value)
    return value + ".html"


def list_text(items):
    if not items:
        return '<span class="muted">—</span>'
    return "<br>".join(escape(str(x)) for x in items)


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


def render_markup_table(markups, title):
    if not markups:
        return f"""
        <h2>{escape(title)}</h2>
        <p class="muted">No markups found.</p>
        """

    html = f"""
    <h2>{escape(title)}</h2>
    <table>
      <thead>
        <tr>
          <th>Index</th>
          <th>Role</th>
          <th>Subject</th>
          <th>Category</th>
          <th>FROM</th>
          <th>TO</th>
          <th>Raw Circuit</th>
          <th>Parsed Groups</th>
          <th>Measurement</th>
          <th>Added Length</th>
          <th>Layer</th>
          <th>Color</th>
        </tr>
      </thead>
      <tbody>
    """

    for m in markups:
        measurement = ""
        if m.get("measurement_value") or m.get("measurement_unit"):
            measurement = f'{m.get("measurement_value", "")} {m.get("measurement_unit", "")}'.strip()

        html += f"""
        <tr>
          <td>{escape(str(m.get("markup_index", "")))}</td>
          <td><strong>{escape(str(m.get("role", "")))}</strong></td>
          <td>{escape(str(m.get("subject", "")))}</td>
          <td>{escape(str(m.get("category", "")))}</td>
          <td>{escape(str(m.get("from", "")))}</td>
          <td>{escape(str(m.get("to", "")))}</td>
          <td><code>{escape(str(m.get("circuit_number_raw", "")))}</code></td>
          <td>{list_text(m.get("circuit_groups"))}</td>
          <td>{escape(measurement)}</td>
          <td>{escape(str(m.get("added_length", "")))}</td>
          <td>{escape(str(m.get("layer", "")))}</td>
          <td>{escape(str(m.get("color", "")))}</td>
        </tr>
        """

    html += """
      </tbody>
    </table>
    """

    return html


def render_detail_page(validation, package):
    markups = package.get("markups", [])

    conduit_markups = [m for m in markups if m.get("role") == "conduit"]
    wire_callout_markups = [m for m in markups if m.get("role") in ["wire", "callout", "mc_cable"]]
    box_markups = [m for m in markups if m.get("role") == "box"]
    other_markups = [m for m in markups if m.get("role") not in ["conduit", "wire", "callout", "mc_cable", "box"]]

    html = f"""
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>{escape(validation["package_key"])}</title>
  <style>
    body {{
      font-family: Arial, sans-serif;
      margin: 24px;
      background: #f8fafc;
      color: #111827;
    }}
    a {{
      color: #2563eb;
      text-decoration: none;
    }}
    a:hover {{
      text-decoration: underline;
    }}
    .topbar {{
      margin-bottom: 20px;
    }}
    .summary {{
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 24px;
    }}
    .grid {{
      display: grid;
      grid-template-columns: repeat(3, minmax(180px, 1fr));
      gap: 12px;
    }}
    .field {{
      background: #f8fafc;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 10px;
    }}
    .label {{
      font-size: 12px;
      color: #6b7280;
      margin-bottom: 4px;
      text-transform: uppercase;
      letter-spacing: .04em;
    }}
    .value {{
      font-size: 14px;
      font-weight: 600;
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
    code {{
      background: #f3f4f6;
      padding: 2px 4px;
      border-radius: 4px;
      font-size: 12px;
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
    .issues {{
      color: #991b1b;
      font-weight: 500;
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
  <div class="topbar">
    <a href="../package_validation_report.html">← Back to main report</a>
  </div>

  <h1>Package Detail: {escape(validation["package_key"])}</h1>

  <div class="note">
    Strict exact circuit-group matching is used. For example, <code>43N + 45N</code> does not match <code>(43,45)N</code>.
  </div>

  <div class="summary">
    <h2>Summary</h2>
    <div class="grid">
      <div class="field"><div class="label">Status</div><div class="value">{badge(validation["status"])}</div></div>
      <div class="field"><div class="label">Confidence</div><div class="value">{escape(str(validation["confidence"]))}</div></div>
      <div class="field"><div class="label">Package Type</div><div class="value">{escape(str(validation["package_type"]))}</div></div>

      <div class="field"><div class="label">Source</div><div class="value">{escape(str(validation["source"]))}</div></div>
      <div class="field"><div class="label">Item ID</div><div class="value">{escape(str(validation["item_id"]))}</div></div>
      <div class="field"><div class="label">TO Values</div><div class="value">{list_text(validation.get("to_values"))}</div></div>

      <div class="field"><div class="label">Green Present</div><div class="value">{escape(str(validation.get("green_present")))}</div></div>
      <div class="field"><div class="label">Markup Count</div><div class="value">{escape(str(validation.get("markup_count")))}</div></div>
      <div class="field"><div class="label">Role Counts</div><div class="value"><code>{escape(json.dumps(validation.get("role_counts", {})))}</code></div></div>
    </div>
  </div>

  <div class="summary">
    <h2>Validation Evidence</h2>
    <table>
      <thead>
        <tr>
          <th>Conduit Circuits</th>
          <th>Wire/Callout Circuits</th>
          <th>Box Circuits</th>
          <th>Missing From Related</th>
          <th>Extra In Related</th>
          <th>Issues</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{list_text(validation.get("conduit_circuits"))}</td>
          <td>{list_text(validation.get("wire_callout_circuits"))}</td>
          <td>{list_text(validation.get("box_circuits"))}</td>
          <td class="issues">{list_text(validation.get("missing_from_related"))}</td>
          <td class="issues">{list_text(validation.get("extra_in_related"))}</td>
          <td class="issues">{list_text(validation.get("issues"))}</td>
        </tr>
      </tbody>
    </table>
  </div>

  {render_markup_table(conduit_markups, "Conduit Markups")}
  {render_markup_table(wire_callout_markups, "Wire / Callout / MC Cable Markups")}
  {render_markup_table(box_markups, "Box Markups")}
  {render_markup_table(other_markups, "Other Markups")}

</body>
</html>
"""
    return html


def main():
    with open(VALIDATION_FILE, "r", encoding="utf-8") as f:
        validations = json.load(f)

    with open(PACKAGES_FILE, "r", encoding="utf-8") as f:
        packages = json.load(f)

    package_by_key = {p["package_key"]: p for p in packages}

    DETAIL_DIR.mkdir(parents=True, exist_ok=True)

    generated = 0

    for validation in validations:
        key = validation["package_key"]
        package = package_by_key.get(key)

        if not package:
            continue

        filename = safe_filename(key)
        html = render_detail_page(validation, package)

        with open(DETAIL_DIR / filename, "w", encoding="utf-8") as f:
            f.write(html)

        generated += 1

    print(f"Generated detail pages: {generated}")
    print(f"Saved under: {DETAIL_DIR}")


if __name__ == "__main__":
    main()
