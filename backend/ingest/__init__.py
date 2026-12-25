"""
Offline ingestion scripts.

Each script downloads one public dataset ONCE, keeps it as close to the
original as possible, and writes it to backend/data/. The app only ever
reads backend/data/ — it never calls these sources while a plot is open.

Run from the backend folder, e.g.:  python -m ingest.census_2021
"""
