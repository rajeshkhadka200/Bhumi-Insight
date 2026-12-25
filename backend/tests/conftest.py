import pytest
from fastapi.testclient import TestClient

from app.main import app

# A 33 m square near Thapathali, Kathmandu: [latitude, longitude] corners.
SMALL_PLOT = [[27.6905, 85.3185], [27.6908, 85.3185], [27.6908, 85.3188], [27.6905, 85.3188]]


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def tmp_cache(tmp_path, monkeypatch):
    """Keep test results out of the real cache folder."""
    from app.utils import cache
    monkeypatch.setattr(cache, "CACHE_DIR", tmp_path)
    return tmp_path
