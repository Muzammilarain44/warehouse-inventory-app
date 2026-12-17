"""API tests — run from backend/:  python -m pytest tests/ -q
(uses a throwaway database + uploads folder, never touches real data)"""
import io
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

_tmp = tempfile.mkdtemp()
os.environ["WAREHOUSE_DB_PATH"] = os.path.join(_tmp, "test.db")
os.environ["WAREHOUSE_UPLOAD_DIR"] = os.path.join(_tmp, "uploads")

import pytest  # noqa: E402

from app import app  # noqa: E402

# 1x1 transparent PNG
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000a49444154789c6360000000020001e221bc33000000"
    "0049454e44ae426082"
)


@pytest.fixture()
def client():
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def add(client, asset_id="WH-001", category="Electronics", image=True):
    data = {"asset_id": asset_id, "category": category}
    if image:
        data["image"] = (io.BytesIO(PNG), "photo.png")
    return client.post("/api/assets", data=data, content_type="multipart/form-data")


def test_full_crud_search_and_stats(client):
    # create with photograph + automatic timestamp
    r = add(client)
    assert r.status_code == 201
    asset = r.get_json()["asset"]
    assert asset["asset_id"] == "WH-001"
    assert asset["image_url"].startswith("/uploads/")
    assert asset["created_at"] and asset["date_added"] == asset["created_at"][:10]

    # duplicate Asset ID rejected (case-insensitive)
    assert add(client, asset_id="wh-001").status_code == 409

    # validation
    assert client.post("/api/assets", data={"category": "X"}).status_code == 422
    bad = client.post(
        "/api/assets",
        data={"asset_id": "WH-002", "category": "X",
              "image": (io.BytesIO(b"not an image"), "evil.png")},
        content_type="multipart/form-data",
    )
    assert bad.status_code == 415

    # list / get / search / categories / stats
    assert client.get("/api/assets").get_json()["count"] == 1
    assert client.get(f"/api/assets/{asset['id']}").status_code == 200
    assert client.get("/api/assets/99999").status_code == 404
    assert client.get("/api/assets/search?q=WH-0").get_json()["count"] == 1
    assert client.get("/api/assets/search?q=zzz").get_json()["count"] == 0
    cats = client.get("/api/categories").get_json()["categories"]
    assert cats == [{"name": "Electronics", "count": 1}]
    stats = client.get("/api/dashboard/stats").get_json()
    assert stats["stats"]["total_assets"] == 1
    assert stats["stats"]["total_categories"] == 1
    assert stats["latest_assets"][0]["asset_id"] == "WH-001"

    # uploaded image is actually served
    assert client.get(asset["image_url"]).status_code == 200

    # update
    r = client.put(
        f"/api/assets/{asset['id']}",
        data={"asset_id": "WH-001", "category": "IT Equipment"},
        content_type="multipart/form-data",
    )
    assert r.status_code == 200
    assert r.get_json()["asset"]["category"] == "IT Equipment"

    # delete
    assert client.delete(f"/api/assets/{asset['id']}").status_code == 200
    assert client.get("/api/assets").get_json()["count"] == 0
    assert client.delete(f"/api/assets/{asset['id']}").status_code == 404
