from app.rules.river_setbacks import DEFAULT_SETBACK_M, setback_for


def test_major_rivers_get_20_m():
    assert setback_for("Bagmati River")[0] == 20
    assert setback_for("Bishnumati Khola")[0] == 20


def test_label_names_the_matched_river():
    assert setback_for("Nakhu Khola") == (12, "12 m rule for Nakhu")


def test_unknown_or_missing_name_uses_default():
    assert setback_for("Tukucha Khola")[0] == DEFAULT_SETBACK_M
    assert setback_for(None)[0] == DEFAULT_SETBACK_M


def test_matches_whole_words_only():
    # "Salewa" must not match the Sale river rule.
    assert setback_for("Salewa Khola")[0] == DEFAULT_SETBACK_M
