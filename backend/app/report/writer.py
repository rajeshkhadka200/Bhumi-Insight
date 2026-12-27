import json
import logging
import re

from app.data_sources import gemini
from app.data_sources.planetary_computer import DataSourceError

log = logging.getLogger("bhumi.report")

PROMPT_VERSION = "1"
MAX_CHARS = {"conclusion": 650, "path": 750, "risk": 220}
MAX_RISKS = 5

NE_DIGITS = "०१२३४५६७८९"
_TO_ASCII = str.maketrans(NE_DIGITS, "0123456789")


def ne_digits(value) -> str:
    """12.5 → "१२.५"; 1074 → "१,०७४"."""
    if isinstance(value, float) and not value.is_integer():
        text = f"{value:,.1f}"
    else:
        text = f"{int(round(value)):,}"
    return text.translate(str.maketrans("0123456789", NE_DIGITS))


SYSTEM = """तपाईं BHUMI-insights को जग्गा रिपोर्ट लेख्ने सहायक हुनुहुन्छ।
नियमहरू:
- सरल, शुद्ध नेपाली भाषामा लेख्नुहोस्; आम मानिसले बुझ्ने गरी।
- दिइएका तथ्यहरू मात्र प्रयोग गर्नुहोस्। नयाँ अंक, ठाउँको नाम, मिति वा दाबी नथप्नुहोस्।
- अंकहरू नेपाली अंकमा (०-९) र तथ्यमा दिइएजस्तै लेख्नुहोस्; आफैं गणना वा गोलाई नगर्नुहोस्।
- "status" ले निर्णय गर्छ: "buried" = खोला जमिनमुनि पुरिएर जग्गाबाट बग्छ, "visible" = खोला देखिने गरी जग्गाबाट बग्छ, "none" = जग्गाभित्र खोला भेटिएन।
- "corridor_area_sqm" अनुमान मात्र हो (नक्साको रेखाको दुवैतर्फ ५ मिटरको पट्टी); यसलाई "अनुमानित" भनेर लेख्नुहोस्।
- खोलाको नक्सा स्वयंसेवीहरूले बनाएको हो, नापी गरिएको होइन; पक्का निर्णयअघि नापी वा स्थानीय निकायसँग जाँच गर्न सुझाव दिन सकिन्छ।
- तथ्यमा नभएको कुरा (जस्तै खोलाको चौडाइ) थाहा छैन भनेर स्पष्ट लेख्नुहोस्, अनुमान नगर्नुहोस्।"""

SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "conclusion": {"type": "STRING"},
        "path": {"type": "STRING"},
        "risks": {"type": "ARRAY", "items": {"type": "STRING"}},
    },
    "required": ["conclusion", "path", "risks"],
}


def _prompt(basic: dict, river: dict) -> str:
    facts = {
        "location": basic.get("location"),
        "elevation_m": basic["elevation_m"],
        "land_area_sqm": basic["area_sqm"],
        "river": {k: v for k, v in river.items() if k != "drawing"},
    }
    has_river = river["status"] != "none"
    task = (
        """तलका तथ्यबाट JSON लेख्नुहोस्:
- "conclusion": २-३ वाक्य। पहिलो वाक्यमा स्पष्ट भन्नुहोस् कि चयन गरिएको जग्गाभित्र ऐतिहासिक खोला छ, र त्यो जमिनमुनि पुरिएको छ कि देखिन्छ।
- "path": ३-५ वाक्य। जग्गा वरिपरि ५०० मिटरभित्र खोला कुन दिशाबाट आउँछ र कुन दिशातर्फ जान्छ, जग्गाभित्र कति लम्बाइमा बग्छ, कुन दिशाबाट जग्गामा पस्छ र कुन दिशाबाट निस्कन्छ, र अनुमानित कति क्षेत्रफल (र जग्गाको कति प्रतिशत) ओगट्छ।
- "risks": ३-५ छोटा बुँदा, जग्गामुनि वा जग्गाबाट खोला बग्दा हुन सक्ने सम्भावित जोखिम (जस्तै जमिन भासिने, पानी पस्ने/चुहिने, बाढी, भूकम्पमा माटो कमजोर हुने, घर बनाउन अनुमति वा कानुनी सीमाको समस्या)। प्रत्येक बुँदा एक वाक्यको।"""
        if has_river
        else """तलका तथ्यबाट JSON लेख्नुहोस्:
- "conclusion": २-३ वाक्यको सकारात्मक निष्कर्ष: उपलब्ध विश्लेषणअनुसार चयन गरिएको जग्गाभित्र ऐतिहासिक खोलाको उपस्थिति भेटिएन। नजिकको खोला कति मिटर र कुन दिशामा छ भन्ने तथ्य छ भने उल्लेख गर्नुहोस्।
- "path": खाली स्ट्रिङ ""।
- "risks": खाली सूची []।"""
    )
    return f"{task}\n\nतथ्यहरू:\n{json.dumps(facts, ensure_ascii=False, indent=1)}"


def _allowed_numbers(basic: dict, river: dict) -> set[str]:
    """Every number the model may use: each value in the facts, as written in any reasonable rounding."""
    found = set()

    def walk(v):
        if isinstance(v, bool) or v is None:
            return
        if isinstance(v, (int, float)):
            for text in {f"{v}", f"{round(v)}", f"{v:.1f}", f"{float(v):g}"}:
                found.add(text.rstrip("0").rstrip(".") if "." in text else text)
        elif isinstance(v, str):
            found.update(re.findall(r"\d+(?:\.\d+)?", v.translate(_TO_ASCII)))
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk({**basic, "river": {k: v for k, v in river.items() if k != "drawing"}})
    found.update({"500", "5", "10"})  # the radius and the assumed strip, both stated in the facts' rules
    return found


def _numbers_ok(text: str, allowed: set[str]) -> bool:
    for n in re.findall(r"\d[\d,]*(?:\.\d+)?", text.translate(_TO_ASCII)):
        n = n.replace(",", "")
        n = n.rstrip("0").rstrip(".") if "." in n else n
        if n not in allowed:
            return False
    return True


# ---------- Fixed wording (used when Gemini is unavailable, or a part fails the checks) ----------

def fixed_text(river: dict) -> dict:
    status = river["status"]
    if status == "none":
        near = ""
        if river.get("nearest_m") is not None and river.get("nearest_direction"):
            near = (f" सबैभन्दा नजिकको खोला जग्गाबाट करिब {ne_digits(river['nearest_m'])} मिटर "
                    f"{river['nearest_direction']['ne']} दिशामा छ।")
        return {
            "conclusion": "उपलब्ध विश्लेषणअनुसार चयन गरिएको जग्गाभित्र ऐतिहासिक खोलाको उपस्थिति भेटिएन।" + near
            + " खोलाको कारणले हुने जोखिम यस जग्गामा देखिँदैन।",
            "path": "",
            "risks": [],
        }
    land = river["on_land"]
    kind = "जमिनमुनि पुरिएको अवस्थामा" if status == "buried" else "देखिने गरी"
    conclusion = (f"चयन गरिएको जग्गाभित्र ऐतिहासिक खोला {kind} बग्छ। "
                  f"खोलाको रेखा जग्गाभित्र करिब {ne_digits(land['length_m'])} मिटर लम्बाइमा पर्छ।")
    parts = []
    nearby = river.get("nearby")
    if nearby:
        parts.append(f"जग्गा वरिपरि {ne_digits(river['radius_m'])} मिटरभित्र खोला {nearby['comes_from']['ne']} दिशाबाट आउँछ र "
                     f"{nearby['goes_towards']['ne']} दिशातर्फ जान्छ (यस घेराभित्र जम्मा करिब {ne_digits(nearby['length_m'])} मिटर)।")
    enters = f"जग्गाको {land['enters']['ne']} भागबाट पस्छ" if land["enters"]["on_edge"] else f"जग्गाको {land['enters']['ne']} भागभित्रै सुरु हुन्छ"
    leaves = f"{land['leaves']['ne']} भागबाट निस्कन्छ" if land["leaves"]["on_edge"] else f"{land['leaves']['ne']} भागभित्रै टुंगिन्छ"
    parts.append(f"खोला {enters} र {leaves}।")
    parts.append(f"रेखाको दुवैतर्फ ५ मिटरको पट्टी मान्दा यसले अनुमानित {ne_digits(land['corridor_area_sqm'])} वर्ग मिटर "
                 f"(जग्गाको करिब {ne_digits(land['corridor_share_pct'])} प्रतिशत) ओगट्छ। खोलाको वास्तविक चौडाइ नक्सामा छैन।")
    risks = [
        "पुरिएको खोलामाथिको माटो खुकुलो हुन सक्छ, जसले गर्दा जमिन भासिने वा घरमा चिरा पर्ने जोखिम हुन्छ।",
        "भारी वर्षामा पानी बढ्दा जग्गामा पानी पस्ने, जमिनमुनि ओसिलो हुने वा बाढीको जोखिम हुन्छ।",
        "भूकम्पको बेला पानी भएको कमलो माटो कमजोर हुन सक्छ।",
        "खोला किनारको तोकिएको सीमाले घर बनाउने अनुमति वा कानुनी प्रक्रियामा असर पार्न सक्छ।",
    ]
    if status == "visible":
        risks[0] = "खोला किनारको माटो कटान हुँदा जग्गाको भाग बग्ने वा कमजोर हुने जोखिम हुन्छ।"
    return {"conclusion": conclusion, "path": " ".join(parts), "risks": risks}


def write(basic: dict, river: dict) -> dict:
    """{conclusion, path, risks, written_by: {conclusion: "gemini"|"fixed", …}, model}."""
    fixed = fixed_text(river)
    has_river = river["status"] != "none"
    written_by = {"conclusion": "fixed", "path": "fixed", "risks": "fixed"}
    if not gemini.available():
        return {**fixed, "written_by": written_by, "model": None}
    try:
        answer = gemini.generate_json(SYSTEM, _prompt(basic, river), SCHEMA)
    except DataSourceError as exc:
        log.warning("Gemini unavailable, using fixed wording: %s", exc)
        return {**fixed, "written_by": written_by, "model": None}

    allowed = _allowed_numbers(basic, river)
    out = dict(fixed)

    conclusion = str(answer.get("conclusion", "")).strip()
    if conclusion and len(conclusion) <= MAX_CHARS["conclusion"] and _numbers_ok(conclusion, allowed):
        out["conclusion"], written_by["conclusion"] = conclusion, "gemini"

    if has_river:
        path = str(answer.get("path", "")).strip()
        if path and len(path) <= MAX_CHARS["path"] and _numbers_ok(path, allowed):
            out["path"], written_by["path"] = path, "gemini"
        risks = [str(r).strip() for r in answer.get("risks") or [] if str(r).strip()]
        if 2 <= len(risks) <= MAX_RISKS and all(len(r) <= MAX_CHARS["risk"] and _numbers_ok(r, allowed) for r in risks):
            out["risks"], written_by["risks"] = risks, "gemini"
    else:
        written_by["path"] = written_by["risks"] = "none"

    rejected = [k for k, v in written_by.items() if v == "fixed"]
    if rejected:
        log.info("Gemini text replaced by fixed wording for: %s", ", ".join(rejected))
    from app.config import GEMINI_MODEL

    return {**out, "written_by": written_by, "model": GEMINI_MODEL}
