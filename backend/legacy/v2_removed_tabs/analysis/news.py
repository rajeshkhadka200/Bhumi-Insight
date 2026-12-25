"""
Local news about the land's neighbourhood.

1. Find the place's names (English and Nepali) from OpenStreetMap.
2. Search Nepali news sites (WordPress search) and, when it answers, GDELT.
3. Keep only articles about land topics, using keywords in the headline and
   summary (English and Nepali): hazards, land and legal, development, market.
4. Mark relevance: "headline" if the place is named in the headline,
   otherwise "mentioned".

Every article keeps its link, date and source. Nothing is summarised or
rewritten here; an AI summary can be added later on top of these articles.

One search is kept per place for 7 days in app/storage collection
"news_searches", so plots in the same neighbourhood share it.
"""

import re
import time

from app.data_sources import gdelt, news_sites, nominatim
from app.data_sources.planetary_computer import DataSourceError
from app.schemas.plot import PlotRequest
from app.schemas.results import Finding, SectionResult, Source
from app.storage import collection

KEEP_SECONDS = 7 * 24 * 3600
MAX_ARTICLES = 40

TOPICS = {
    "hazards": {
        "label": "Floods and landslides",
        "en": ["flood", "inundat", "landslide", "waterlog", "submerg", "erosion", "swept away", "heavy rain", "monsoon"],
        "ne": ["बाढी", "पहिरो", "डुबान", "डुबे", "जलमग्न", "कटान", "भारी वर्षा", "मनसुन"],
    },
    "land": {
        "label": "Land and legal",
        "en": ["encroach", "land dispute", "land grab", "land fraud", "property fraud", "forged deed", "acquisition", "compensation", "court order", "supreme court", "high court", "district court", "squatter",
               "public land", "government land", "guthi", "eviction", "demolish", "land mafia", "landless",
               "riverbank", "river bank", "river corridor"],
        "ne": ["अतिक्रमण", "जग्गा विवाद", "जग्गा ठगी", "किर्ते", "मुआब्जा", "मुआवजा", "अदालत", "सुकुम्बासी", "सार्वजनिक जग्गा",
               "सरकारी जग्गा", "गुठी", "डोजर", "भत्काउ", "हटाउन"],
    },
    "development": {
        "label": "Development and projects",
        # Project words only: plain "road" also matches crime news that names a road.
        "en": ["road construction", "road expansion", "road widening", "road upgrad", "new road", "bridge", "project",
               "under construction", "construction work", "tender", "widening", "blacktop", "flyover", "metro rail", "drainage", "sewer"],
        "ne": ["सडक विस्तार", "सडक निर्माण", "निर्माण कार्य", "पुल", "आयोजना", "ठेक्का", "कालोपत्र", "करिडोर", "ढल"],
    },
    "market": {
        "label": "Land prices",
        "en": ["land price", "land prices", "land rate", "real estate", "property price", "valuation", "plotting", "housing"],
        "ne": ["जग्गाको मूल्य", "जग्गा कारोबार", "घरजग्गा", "जग्गा मूल्यांकन", "जग्गाको मूल्यांकन", "प्लटिङ", "रियल इस्टेट"],  # plain "मूल्यांकन" also means exam marking
    },
}


def _pattern(words: list[str], language: str) -> re.Pattern:
    # English: match at the start of a word, so "flood" finds "floods" but
    # "metro" doesn't find "metropolitan". Nepali words are matched as written.
    body = "|".join(re.escape(w) for w in words)
    return re.compile(rf"\b(?:{body})" if language == "en" else f"(?:{body})", re.IGNORECASE)


_PATTERNS = {(key, lang): _pattern(topic[lang], lang) for key, topic in TOPICS.items() for lang in ("en", "ne")}


def _topics(text: str, language: str) -> list[str]:
    lang = "ne" if language == "ne" else "en"
    return [key for key in TOPICS if _PATTERNS[(key, lang)].search(text)]


def _names(place: dict) -> list[str]:
    return [n for n in (place.get("local"), place.get("local_ne")) if n]


def _search(place: dict) -> dict:
    term_en = place.get("local") or place.get("wider")
    term_ne = place.get("local_ne") or place.get("wider_ne")
    level = "locality" if place.get("local") else "municipality"
    raw, failed = [], []
    if term_en:
        found, bad = news_sites.search(term_en, "en")
        raw += found
        failed += bad
        g = gdelt.search(f'"{term_en}" Nepal')
        if g is None:
            failed.append("GDELT")
        else:
            raw += g
    if term_ne:
        found, bad = news_sites.search(term_ne, "ne")
        raw += found
        failed += bad
    return {"term": term_en, "term_ne": term_ne, "level": level, "raw": raw, "failed": failed, "fetched_at": time.time()}


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:100] or "place"


def analyze(plot: PlotRequest) -> SectionResult:
    c = plot.polygon().centroid
    place = nominatim.place_names(c.y, c.x)
    if not (place.get("local") or place.get("wider")):
        raise DataSourceError("No place name found for this land.")

    store = collection("news_searches")
    key = _slug(f"{place.get('local') or ''}-{place.get('wider') or ''}")
    saved = store.get(key)
    if not saved or time.time() - saved.get("fetched_at", 0) > KEEP_SECONDS or saved.get("failed"):
        fresh = _search(place)
        if not fresh["raw"] and len(fresh["failed"]) >= 2:
            raise DataSourceError("News sites could not be reached.")
        store.put(key, fresh)
        saved = fresh

    names = [n.lower() for n in _names(place)] or [saved["term"].lower()]
    articles, seen = [], set()
    for a in saved["raw"]:
        if not a.get("url") or a["url"] in seen:
            continue
        topics = _topics(f"{a['title']} {a.get('excerpt', '')}", a.get("language", "en"))
        if not topics:
            continue
        seen.add(a["url"])
        in_title = any(n in a["title"].lower() for n in names)
        articles.append({
            "title": a["title"],
            "url": a["url"],
            "date": a["date"],
            "source": a["source"],
            "language": a.get("language", "en"),
            "excerpt": a.get("excerpt", "")[:240],
            "topics": topics,
            "relevance": "headline" if in_title else "mentioned",
        })
    articles.sort(key=lambda a: (a["relevance"] == "headline", a["date"]), reverse=True)
    articles = articles[:MAX_ARTICLES]

    counts = {k: sum(k in a["topics"] for a in articles) for k in TOPICS}

    def about(topic):
        """(named in the headline, only mentioned) for one topic."""
        hits = [a for a in articles if topic in a["topics"]]
        named = sum(a["relevance"] == "headline" for a in hits)
        return named, len(hits) - named

    def plural(n, word):
        return f"{n} {word}{'s' if n != 1 else ''}"

    findings = []
    named, mentioned = about("hazards")
    if named:
        findings.append(Finding(
            level="caution",
            title=f"{plural(named, 'news report')} about floods or landslides in {saved['term']}",
            detail=f"{saved['term']} is named in the headline. {plural(mentioned, 'more report')} mention it in passing. "
                   "Reports describe the area, not this plot.",
            scope="locality", basis="reported", confidence="medium",
        ))
    elif mentioned:
        findings.append(Finding(
            level="info",
            title=f"{plural(mentioned, 'flood or landslide report')} mention {saved['term']}",
            detail="None is mainly about this place. Open them to see whether it was affected.",
            scope="locality", basis="reported", confidence="low",
        ))
    named, mentioned = about("land")
    if named or mentioned:
        findings.append(Finding(
            level="info",
            title=(f"{plural(named, 'report')} about land disputes, encroachment or evictions in {saved['term']}" if named
                   else f"{plural(mentioned, 'report')} about land disputes or evictions mention {saved['term']}"),
            detail="These are about the neighbourhood. They do not mean this plot has a dispute.",
            scope="locality", basis="reported", confidence="low",
        ))

    return SectionResult(
        section="news",
        data={
            "place": saved["term"],
            "place_ne": saved.get("term_ne"),
            "place_level": saved["level"],
            "topics": {k: v["label"] for k, v in TOPICS.items()},
            "counts": counts,
            "articles": articles,
            "unavailable_sources": sorted(set(saved.get("failed", []))),
            "searched_at": time.strftime("%Y-%m-%d", time.localtime(saved["fetched_at"])),
            "summary": None,  # reserved for an AI summary of these articles
        },
        findings=findings,
        sources=[
            Source(name="Onlinekhabar English", url="https://english.onlinekhabar.com/", note="Searched by place name."),
            Source(name="Nepalnews", url="https://nepalnews.com/", note="Searched by the Nepali place name."),
            Source(name="GDELT Project", url="https://www.gdeltproject.org/", note="Worldwide news index, when available."),
            Source(name="OpenStreetMap Nominatim (place names)", url="https://nominatim.org/"),
        ],
    )
