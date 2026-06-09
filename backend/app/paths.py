import sys
from pathlib import Path

# Determine if running inside PyInstaller bundle (frozen)
IS_FROZEN = getattr(sys, 'frozen', False)

if IS_FROZEN:
    # PyInstaller temporary extraction folder
    BUNDLE_ROOT = Path(sys._MEIPASS)
    ROOT = BUNDLE_ROOT
    
    # Persistent storage folder next to the executable
    EXE_DIR = Path(sys.executable).resolve().parent
    STORAGE_DIR = EXE_DIR / "storage"
    UPLOAD_DIR = STORAGE_DIR / "uploads"
    PROJECTS_DIR = STORAGE_DIR / "projects"
    OUTPUTS_DIR = EXE_DIR / "outputs"
    FRONTEND_DIR = BUNDLE_ROOT / "frontend_dist"
else:
    # Development paths relative to backend root
    ROOT = Path(__file__).resolve().parent.parent
    STORAGE_DIR = ROOT / "app" / "storage"
    UPLOAD_DIR = ROOT / "uploads"
    PROJECTS_DIR = STORAGE_DIR / "projects"
    OUTPUTS_DIR = ROOT / "outputs"
    FRONTEND_DIR = ROOT.parent / "frontend" / "out"

# Ensure persistent directories exist
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
