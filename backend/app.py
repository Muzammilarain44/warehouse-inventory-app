"""
Professional Warehouse Asset & Inventory Management System — Flask REST API.

Run:  python app.py        (http://127.0.0.1:5000)
The SQLite database and uploads folder are created automatically on startup.
"""
import os
import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.utils import secure_filename

from database import db_cursor, init_db

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.environ.get("WAREHOUSE_UPLOAD_DIR", os.path.join(BASE_DIR, "uploads"))
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
MAX_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB
ASSET_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\-_/\. ]{0,63}$")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_IMAGE_BYTES
CORS(app)  # allow the React dev server (different port) to call this API

os.makedirs(UPLOAD_DIR, exist_ok=True)
init_db()


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def now_utc():
    return datetime.now(timezone.utc)


def iso(dt):
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def error(message, status=400):
    return jsonify({"success": False, "error": message}), status


def row_to_asset(row):
    created = row["created_at"]
    return {
        "id": row["id"],
        "asset_id": row["asset_id"],
        "category": row["category"],
        "image_path": row["image_path"],
        "image_url": f"/uploads/{row['image_path']}" if row["image_path"] else None,
        "date_added": created[:10] if created else None,
        "created_at": created,
        "updated_at": row["updated_at"],
    }


def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


def looks_like_image(file_storage, ext):
    """Check the file signature so a renamed non-image cannot slip through."""
    head = file_storage.stream.read(16)
    file_storage.stream.seek(0)
    if ext in ("jpg", "jpeg"):
        return head.startswith(b"\xff\xd8\xff")
    if ext == "png":
        return head.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == "webp":
        return head[:4] == b"RIFF" and head[8:12] == b"WEBP"
    return False


def save_image(file_storage):
    """Validate + save an uploaded image. Returns (filename, error_response)."""
    if file_storage is None or file_storage.filename == "":
        return None, None  # photograph is optional
    if not allowed_file(file_storage.filename):
        return None, error(
            "Invalid image type. Only JPG, JPEG, PNG and WEBP are allowed.", 415
        )
    ext = file_storage.filename.rsplit(".", 1)[1].lower()
    if not looks_like_image(file_storage, ext):
        return None, error("The uploaded file is not a valid image.", 415)
    safe = secure_filename(file_storage.filename)
    filename = f"{uuid.uuid4().hex}_{safe}"
    file_storage.save(os.path.join(UPLOAD_DIR, filename))
    return filename, None


def remove_image(filename):
    if filename:
        path = os.path.join(UPLOAD_DIR, os.path.basename(filename))
        if os.path.isfile(path):
            os.remove(path)


def validate_fields(asset_id, category):
    if not asset_id:
        return "Asset ID is required."
    if not ASSET_ID_PATTERN.match(asset_id):
        return (
            "Asset ID may contain letters, numbers, spaces, hyphens, "
            "underscores, slashes and dots (max 64 characters)."
        )
    if not category:
        return "Asset category is required."
    if len(category) > 80:
        return "Asset category must be 80 characters or fewer."
    return None


def fetch_asset(asset_pk):
    with db_cursor() as cur:
        cur.execute("SELECT * FROM assets WHERE id = ?", (asset_pk,))
        return cur.fetchone()


# --------------------------------------------------------------------------- #
# Error handlers
# --------------------------------------------------------------------------- #
@app.errorhandler(RequestEntityTooLarge)
def handle_too_large(_e):
    return error("Image is too large. Maximum size is 8 MB.", 413)


@app.errorhandler(404)
def handle_404(_e):
    return error("Resource not found.", 404)


@app.errorhandler(500)
def handle_500(_e):
    return error("Internal server error. Please try again.", 500)


# --------------------------------------------------------------------------- #
# Routes
# --------------------------------------------------------------------------- #
@app.get("/api/health")
def health():
    return jsonify({"success": True, "status": "ok"})


@app.get("/uploads/<path:filename>")
def uploaded_file(filename):
    return send_from_directory(UPLOAD_DIR, os.path.basename(filename))


@app.get("/api/assets")
def list_assets():
    """All assets. Optional: ?category=  ?q=  ?sort=newest|oldest|asset_id"""
    category = (request.args.get("category") or "").strip()
    q = (request.args.get("q") or "").strip()
    sort = (request.args.get("sort") or "newest").strip().lower()
    order = {
        "newest": "created_at DESC, id DESC",
        "oldest": "created_at ASC, id ASC",
        "asset_id": "asset_id COLLATE NOCASE ASC",
    }.get(sort, "created_at DESC, id DESC")

    sql = "SELECT * FROM assets WHERE 1=1"
    params = []
    if category:
        sql += " AND category = ? COLLATE NOCASE"
        params.append(category)
    if q:
        sql += " AND (asset_id LIKE ? OR category LIKE ?)"
        params += [f"%{q}%", f"%{q}%"]
    sql += f" ORDER BY {order}"

    with db_cursor() as cur:
        cur.execute(sql, params)
        assets = [row_to_asset(r) for r in cur.fetchall()]
    return jsonify({"success": True, "count": len(assets), "assets": assets})


@app.post("/api/assets")
def create_asset():
    asset_id = (request.form.get("asset_id") or "").strip()
    category = (request.form.get("category") or "").strip()
    problem = validate_fields(asset_id, category)
    if problem:
        return error(problem, 422)

    filename, err = save_image(request.files.get("image"))
    if err:
        return err

    stamp = iso(now_utc())
    try:
        with db_cursor(commit=True) as cur:
            cur.execute(
                "INSERT INTO assets (asset_id, category, image_path, created_at, updated_at)"
                " VALUES (?, ?, ?, ?, ?)",
                (asset_id, category, filename, stamp, stamp),
            )
            new_id = cur.lastrowid
    except sqlite3.IntegrityError:
        remove_image(filename)
        return error(f"Asset ID '{asset_id}' already exists. Use a unique Asset ID.", 409)

    return (
        jsonify(
            {
                "success": True,
                "message": "Asset added successfully.",
                "asset": row_to_asset(fetch_asset(new_id)),
            }
        ),
        201,
    )


@app.get("/api/assets/search")
def search_assets():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify({"success": True, "count": 0, "assets": []})
    with db_cursor() as cur:
        cur.execute(
            "SELECT * FROM assets WHERE asset_id LIKE ? OR category LIKE ?"
            " ORDER BY created_at DESC, id DESC",
            (f"%{q}%", f"%{q}%"),
        )
        assets = [row_to_asset(r) for r in cur.fetchall()]
    return jsonify({"success": True, "count": len(assets), "assets": assets})


@app.get("/api/assets/<int:asset_pk>")
def get_asset(asset_pk):
    row = fetch_asset(asset_pk)
    if row is None:
        return error("Asset not found.", 404)
    return jsonify({"success": True, "asset": row_to_asset(row)})


@app.put("/api/assets/<int:asset_pk>")
def update_asset(asset_pk):
    row = fetch_asset(asset_pk)
    if row is None:
        return error("Asset not found.", 404)

    asset_id = (request.form.get("asset_id") or row["asset_id"]).strip()
    category = (request.form.get("category") or row["category"]).strip()
    problem = validate_fields(asset_id, category)
    if problem:
        return error(problem, 422)

    filename, err = save_image(request.files.get("image"))
    if err:
        return err
    new_image = filename if filename else row["image_path"]

    try:
        with db_cursor(commit=True) as cur:
            cur.execute(
                "UPDATE assets SET asset_id = ?, category = ?, image_path = ?,"
                " updated_at = ? WHERE id = ?",
                (asset_id, category, new_image, iso(now_utc()), asset_pk),
            )
    except sqlite3.IntegrityError:
        remove_image(filename)
        return error(f"Asset ID '{asset_id}' already exists. Use a unique Asset ID.", 409)

    if filename and row["image_path"] and row["image_path"] != filename:
        remove_image(row["image_path"])

    return jsonify(
        {
            "success": True,
            "message": "Asset updated successfully.",
            "asset": row_to_asset(fetch_asset(asset_pk)),
        }
    )


@app.delete("/api/assets/<int:asset_pk>")
def delete_asset(asset_pk):
    row = fetch_asset(asset_pk)
    if row is None:
        return error("Asset not found.", 404)
    with db_cursor(commit=True) as cur:
        cur.execute("DELETE FROM assets WHERE id = ?", (asset_pk,))
    remove_image(row["image_path"])
    return jsonify({"success": True, "message": "Asset deleted successfully."})


@app.get("/api/categories")
def list_categories():
    with db_cursor() as cur:
        cur.execute(
            "SELECT category, COUNT(*) AS total FROM assets"
            " GROUP BY category COLLATE NOCASE ORDER BY category COLLATE NOCASE"
        )
        categories = [
            {"name": r["category"], "count": r["total"]} for r in cur.fetchall()
        ]
    return jsonify({"success": True, "count": len(categories), "categories": categories})


@app.get("/api/dashboard/stats")
def dashboard_stats():
    week_ago = iso(now_utc() - timedelta(days=7))
    with db_cursor() as cur:
        cur.execute("SELECT COUNT(*) AS c FROM assets")
        total_assets = cur.fetchone()["c"]
        cur.execute("SELECT COUNT(DISTINCT category COLLATE NOCASE) AS c FROM assets")
        total_categories = cur.fetchone()["c"]
        cur.execute("SELECT COUNT(*) AS c FROM assets WHERE created_at >= ?", (week_ago,))
        recently_added = cur.fetchone()["c"]
        cur.execute("SELECT * FROM assets ORDER BY created_at DESC, id DESC LIMIT 5")
        latest = [row_to_asset(r) for r in cur.fetchall()]
    return jsonify(
        {
            "success": True,
            "stats": {
                "total_assets": total_assets,
                "total_categories": total_categories,
                "recently_added_assets": recently_added,
                "recent_window_days": 7,
            },
            "latest_assets": latest,
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="127.0.0.1", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
