"""
Search Nepali news sites that offer a public WordPress search API.

Returns raw articles (title, link, date, excerpt). Deciding what an article is
about and how relevant it is happens in app/analysis/news.py.
"""

import html
import re

from app.config import NEWS_SITES
from app.data_sources.http import get_json
from app.data_sources.planetary_computer import DataSourceError

_TAGS = re.compile(r"<[^>]+>")


def _text(rendered: str) -> str:
    return html.unescape(_TAGS.sub(" ", rendered or "")).replace("\xa0", " ").strip()


def search(term: str, language: str, per_site: int = 50) -> tuple[list[dict], list[str]]:
    """Articles mentioning `term` from every site in that language, plus the names of sites that failed."""
    articles, failed = [], []
    for name, base, lang in NEWS_SITES:
        if lang != language:
            continue
        try:
            rows = get_json(
                f"{base}/wp-json/wp/v2/posts",
                {"search": term, "per_page": per_site, "_fields": "date,link,title,excerpt"},
                what=name,
                timeout=25,
            )
        except DataSourceError:
            failed.append(name)
            continue
        for row in rows if isinstance(rows, list) else []:
            articles.append({
                "title": _text((row.get("title") or {}).get("rendered", "")),
                "excerpt": _text((row.get("excerpt") or {}).get("rendered", ""))[:400],
                "url": row.get("link", ""),
                "date": (row.get("date") or "")[:10],
                "source": name,
                "language": lang,
            })
    return articles, failed
