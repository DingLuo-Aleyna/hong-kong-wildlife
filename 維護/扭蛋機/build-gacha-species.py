"""Build the browser catalogue from the gacha CSV, including file-based previews.

Run from Version2 with python3 維護/扭蛋機/build-gacha-species.py.
"""

import csv
import json
from pathlib import Path


root = Path(__file__).resolve().parents[2]
source = root / "維護/資料庫/gacha_species_database.csv"
destination = root / "扭蛋機/species-data.js"

with source.open(encoding="utf-8-sig", newline="") as handle:
    rows = list(csv.DictReader(handle))

species = [
    {
        "key": row["species_key"].strip(),
        "name": row["chinese_name"].strip() or row["scientific_name"].strip(),
        "scientificName": row["scientific_name"].strip(),
        "photo": row["photo_url"].strip(),
        "introduction": row["animal_introduction_zh"].strip(),
    }
    for row in rows
]

if not species or len({animal["key"] for animal in species}) != len(species):
    raise ValueError("The gacha catalogue must contain unique species keys.")
if any(not animal["key"] or not animal["name"] or not animal["introduction"] for animal in species):
    raise ValueError("Every gacha species needs a key, a name and an introduction.")

destination.write_text(
    "// Generated from gacha_species_database.csv. Run python3 維護/扭蛋機/build-gacha-species.py.\n"
    + "window.GACHA_SPECIES = "
    + json.dumps(species, ensure_ascii=False, separators=(",", ":"))
    + ";\n",
    encoding="utf-8",
)
print(f"Built {len(species)} species in {destination.relative_to(root)}")
