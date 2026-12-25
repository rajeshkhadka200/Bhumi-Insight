"""API behaviour, with the analysis replaced by fakes so no network is used."""

from app.analysis import SECTIONS, SectionSpec
from app.data_sources.planetary_computer import DataSourceError
from app.schemas.results import SectionResult
from tests.conftest import SMALL_PLOT


def fake_section(monkeypatch, run):
    monkeypatch.setitem(SECTIONS, "nearby", SectionSpec("Nearby places", run))


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_lists_sections(client):
    ids = [s["id"] for s in client.get("/api/analysis").json()["sections"]]
    assert ids == ["nearby", "elevation", "high_res", "river"]


def test_unknown_section_is_404(client):
    response = client.post("/api/analysis/nope", json={"points": SMALL_PLOT})
    assert response.status_code == 404


def test_outline_outside_valley_is_rejected(client):
    response = client.post("/api/analysis/nearby", json={"points": [[27.0, 85.0], [27.1, 85.0], [27.1, 85.1]]})
    assert response.status_code == 422
    assert response.json()["detail"] == "Every corner must be inside Kathmandu Valley."


def test_crossing_outline_is_rejected(client):
    bowtie = [[27.70, 85.30], [27.701, 85.301], [27.70, 85.301], [27.701, 85.30]]
    response = client.post("/api/analysis/nearby", json={"points": bowtie})
    assert response.status_code == 422
    assert "crosses itself" in response.json()["detail"]


def test_too_few_corners_is_rejected(client):
    response = client.post("/api/analysis/nearby", json={"points": SMALL_PLOT[:2]})
    assert response.status_code == 422


def test_area_over_1_sq_km_is_rejected(client):
    big = [[27.68, 85.30], [27.70, 85.30], [27.70, 85.32], [27.68, 85.32]]
    response = client.post("/api/analysis/nearby", json={"points": big})
    assert response.status_code == 422
    assert "1 km²" in response.json()["detail"]


def test_result_is_cached(client, tmp_cache, monkeypatch):
    calls = []

    def run(plot, key):
        calls.append(key)
        return SectionResult(section="nearby", data={"n": len(calls)}, findings=[], sources=[])

    fake_section(monkeypatch, run)
    first = client.post("/api/analysis/nearby", json={"points": SMALL_PLOT}).json()
    second = client.post("/api/analysis/nearby", json={"points": SMALL_PLOT}).json()
    assert first["data"] == second["data"] == {"n": 1}
    refreshed = client.post("/api/analysis/nearby?refresh=true", json={"points": SMALL_PLOT}).json()
    assert refreshed["data"] == {"n": 2}


def test_data_source_failure_is_502_with_plain_message(client, tmp_cache, monkeypatch):
    def run(plot, key):
        raise DataSourceError("timeout")

    fake_section(monkeypatch, run)
    response = client.post("/api/analysis/nearby", json={"points": SMALL_PLOT})
    assert response.status_code == 502
    assert response.json()["detail"] == "Nearby places data is unavailable right now. Please try again."


def test_unexpected_error_is_500(client, tmp_cache, monkeypatch):
    def run(plot, key):
        raise ValueError("bug")

    fake_section(monkeypatch, run)
    response = client.post("/api/analysis/nearby", json={"points": SMALL_PLOT})
    assert response.status_code == 500


def test_image_names_are_validated(client):
    assert client.get("/api/images/abc/..%2F..%2Fetc.png").status_code == 404
    assert client.get("/api/images/0123456789abcdef/missing.png").status_code == 404


# --- router default labels ----------------------------------------------------------------

def test_router_fills_default_scope_and_basis(client, tmp_cache, monkeypatch):
    from app.analysis import SECTIONS, SectionSpec
    from app.schemas.results import Finding, SectionResult

    def run(plot, key):
        return SectionResult(section="example", data={}, findings=[
            Finding(level="info", title="no labels"),
            Finding(level="info", title="own labels", scope="region", basis="estimate"),
        ])

    monkeypatch.setitem(SECTIONS, "example", SectionSpec("Example", run, scope="parcel", basis="measured"))
    body = client.post("/api/analysis/example", json={"points": SMALL_PLOT}).json()
    assert (body["findings"][0]["scope"], body["findings"][0]["basis"]) == ("parcel", "measured")
    assert (body["findings"][1]["scope"], body["findings"][1]["basis"]) == ("region", "estimate")
