# Circuit Validator

A local review tool for structured electrical markup exports. It parses Bluebeam/Revu-style XML, groups related markups by source and `ITEM-ID`, checks documented consistency rules, and presents the findings in a Next.js interface. A reviewer can inspect the source markups behind each package and export an Excel workbook.

This project demonstrates translating domain rules into a traceable review workflow. A `verified_xml` status means that the implemented checks found no issue in the supplied XML; it is **not** a certification of electrical design, installation, or code compliance.

## Walk through a synthetic example

The included [`demo_synthetic.xml`](backend/samples/demo_synthetic.xml) was written for this demonstration. Its panel, room and item identifiers are invented. It deliberately repeats a conduit markup under one item ID to show an explainable review finding. The grouped circuit token `(2,4,6)N` is kept as a group rather than expanded into unrelated circuit numbers.

Requirements: Python 3, Node.js and npm. The frontend uses port 3002; the API uses port 8002. In separate terminals, from this repository's root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8002
```

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3002`, choose `backend/samples/demo_synthetic.xml`, and upload it. The summary should show **3 markups, 1 source and 1 package**. Open `DEMO-PANEL::DEMO-001` and inspect **Duplicate Component Consistency**: it flags two conduit markups sharing the item ID. The sample also leaves out a ground wire and wire terminators, producing additional review findings. Use **Download Main Page Excel** to generate a workbook in the browser. The package status is `partially_verified_xml`; inspect each rule finding rather than treating a single status as an engineering verdict.

The API is also available at `http://127.0.0.1:8002/docs`. Its upload, summary, packages, package detail and source endpoints return the same processed project. Generated uploads and JSON results are stored locally in ignored backend directories.

## Design

- **Parse and group:** `backend/app/parser/` reads XML fields and retains exact circuit groups. `backend/app/services/xml_processing_service.py` assigns markup roles and groups by source plus item ID.
- **Review rules:** the service checks relationships and metadata, including item-ID consistency, circuit/phase checks, duplicates, connector/terminator values and a conduit-length review flag. The length flag is a prompt for review, not a full voltage-drop calculation.
- **Inspect and export:** `backend/app/main.py` exposes project endpoints. `frontend/app/page.tsx` shows summary and rule details and creates an XLSX report in the browser.
- **Related screens:** the frontend also includes conduit-fill and box-fill calculation screens; their engineering correctness has not been independently certified.

## Scope and limitations

The implementation targets the XML field conventions and validation rules represented in the code. It has no account system or multi-user isolation; the development API permits broad CORS and stores uploaded project files locally. Use it with non-confidential demo data in a local environment. The synthetic fixture is a behavior demonstration, not an accuracy benchmark. Client inputs, measured time savings and successful deployment claims are deliberately absent here.

