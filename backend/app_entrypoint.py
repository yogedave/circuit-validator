import sys
from pathlib import Path

# Force PyInstaller to bundle libraries used by scripts
import pandas
import openpyxl
import numpy

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--enrich-markups":
        import run_enrich_markups
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_enrich_markups.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--build-source-index":
        import run_build_source_index
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_build_source_index.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--build-item-packages":
        import run_build_item_packages
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_build_item_packages.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--validate-packages":
        import run_validate_packages
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_validate_packages.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--inspect-validation-issues":
        import run_inspect_validation_issues
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_inspect_validation_issues.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--generate-package-detail-pages":
        import run_generate_package_detail_pages
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_generate_package_detail_pages.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--generate-html-report":
        import run_generate_html_report
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_generate_html_report.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--parse-xml":
        import run_parse_xml
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_parse_xml.main()
    elif len(sys.argv) > 1 and sys.argv[1] == "--test-circuit-parser":
        import run_test_circuit_parser
        sys.argv = [sys.argv[0]] + sys.argv[2:]
        run_test_circuit_parser.main()
    elif len(sys.argv) > 2 and sys.argv[1] == "--run-script":
        script_path = Path(sys.argv[2])
        script_code = script_path.read_text(encoding="utf-8")
        sys.argv = [sys.argv[0]] + sys.argv[3:]
        exec(script_code, globals(), globals())
    else:
        import uvicorn
        from app.main import app
        uvicorn.run(app, host="127.0.0.1", port=8000)
