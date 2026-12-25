import pytest

from app import config, storage
from app.storage import InvalidIdError, collection


@pytest.fixture(autouse=True)
def tmp_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "STORAGE_DIR", tmp_path)
    collection.cache_clear()
    yield tmp_path
    collection.cache_clear()


def test_put_get_replace_delete(tmp_storage):
    news = collection("news")
    assert news.get("a1") is None
    news.put("a1", {"title": "बाढी in Balkhu", "year": 2023})
    assert news.get("a1") == {"title": "बाढी in Balkhu", "year": 2023}
    assert (tmp_storage / "news" / "a1.json").exists()
    news.put("a1", {"title": "replaced"})
    assert news.get("a1") == {"title": "replaced"}
    assert news.delete("a1") is True
    assert news.delete("a1") is False
    assert news.get("a1") is None


def test_all_lists_documents_and_skips_broken_files(tmp_storage):
    projects = collection("projects")
    assert projects.all() == []
    projects.put("b", {"n": 2})
    projects.put("a", {"n": 1})
    (tmp_storage / "projects" / "broken.json").write_text("{not json")
    assert projects.all() == [{"n": 1}, {"n": 2}]


def test_no_temp_files_left_behind(tmp_storage):
    c = collection("x")
    for i in range(5):
        c.put("doc", {"i": i})
    assert sorted(p.name for p in (tmp_storage / "x").iterdir()) == ["doc.json"]


@pytest.mark.parametrize("bad", ["../etc", "a/b", "", "a b", "x" * 129, ".hidden"])
def test_unsafe_ids_rejected(bad):
    with pytest.raises(InvalidIdError):
        collection("news").get(bad)


def test_unsafe_collection_name_rejected():
    with pytest.raises(InvalidIdError):
        collection("../outside")


def test_unknown_backend(monkeypatch):
    monkeypatch.setattr(config, "STORAGE_BACKEND", "nope")
    with pytest.raises(RuntimeError, match="Unknown BHUMI_STORAGE"):
        storage.collection("news")


def test_new_finding_labels_are_optional():
    from app.schemas.results import Finding, SectionResult

    old = SectionResult(section="nearby", data={}, findings=[Finding(level="info", title="t")])
    assert old.findings[0].scope is None and old.findings[0].basis is None
    labelled = Finding(level="caution", title="t", scope="locality", basis="reported", confidence="low")
    assert labelled.scope == "locality"
    with pytest.raises(ValueError):
        Finding(level="info", title="t", basis="rumour")
