import shutil
import uuid
from pathlib import Path
from urllib.parse import unquote

from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.services.xml_processing_service import process_xml_project, load_project_file, check_item_id_quality


from app.paths import UPLOAD_DIR

app = FastAPI(title="Circuit Validator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    from app.paths import FRONTEND_DIR
    index_path = FRONTEND_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return {
        "message": "Circuit Validator API is running",
        "endpoints": [
            "POST /api/projects/upload",
            "GET /api/projects/{project_id}/summary",
            "GET /api/projects/{project_id}/packages",
            "GET /api/projects/{project_id}/packages/{package_key}",
            "GET /api/projects/{project_id}/sources",
        ],
    }


@app.post("/api/projects/upload")
async def upload_project(
    file: UploadFile = File(...),
    force: bool = Form(False),
):
    if not file.filename.lower().endswith(".xml"):
        raise HTTPException(status_code=400, detail="Only XML files are supported right now")

    project_id = str(uuid.uuid4())
    saved_path = UPLOAD_DIR / f"{project_id}_{file.filename}"

    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        preflight = check_item_id_quality(saved_path)
        
        # Always process the project so the calculator can immediately access it
        result = process_xml_project(saved_path, project_id)
        result["project_id"] = project_id
        result["preflight"] = preflight
        
        if preflight["has_bad_item_ids"] and not force:
            result["requires_confirmation"] = True
            result["message"] = "Some markups have empty or NONE ITEM-ID values. Please review before continuing."
        else:
            result["requires_confirmation"] = False
            
        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process XML: {str(e)}")


@app.get("/api/projects/{project_id}/summary")
def get_summary(project_id: str):
    try:
        return load_project_file(project_id, "summary.json")
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Project not found")


@app.get("/api/projects/{project_id}/packages")
def get_packages(project_id: str, status: str = None):
    try:
        packages = load_project_file(project_id, "package_validation_report.json")
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Project not found")

    if status:
        packages = [p for p in packages if p.get("status") == status]

    return {
        "count": len(packages),
        "packages": packages,
    }



@app.get("/api/projects/{project_id}/item-packages")
def get_item_packages(project_id: str):
    try:
        packages = load_project_file(project_id, "item_packages.json")
        return {
            "count": len(packages),
            "packages": packages,
        }
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Project not found")


@app.get("/api/projects/{project_id}/packages/{package_key:path}")
def get_package_detail(project_id: str, package_key: str):
    package_key = unquote(package_key)

    try:
        validations = load_project_file(project_id, "package_validation_report.json")
        packages = load_project_file(project_id, "item_packages.json")
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Project not found")

    validation = next((v for v in validations if v.get("package_key") == package_key), None)
    package = next((p for p in packages if p.get("package_key") == package_key), None)

    if not validation or not package:
        raise HTTPException(status_code=404, detail="Package not found")

    return {
        "validation": validation,
        "package": package,
    }


@app.get("/api/projects/{project_id}/sources")
def get_sources(project_id: str):
    try:
        return load_project_file(project_id, "source_index.json")
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Project not found")


from app.paths import FRONTEND_DIR
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR)), name="frontend")
