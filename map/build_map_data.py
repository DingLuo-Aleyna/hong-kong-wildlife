#!/usr/bin/env python3
"""Join the curated animal list to the aggregated wildlife map grids."""

import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
MAP_DIR = Path(__file__).resolve().parent
CURATED_FILE = ROOT / "species_categories_chinese_photos.tsv"
MAP_FILE = MAP_DIR / "wildlife-map.json.gz"
OUTPUT_FILE = MAP_DIR / "curated-species.json.gz"


def main():
    with CURATED_FILE.open(encoding="utf-8-sig", newline="") as source:
        curated_rows = list(csv.DictReader(source, delimiter="\t"))

    with gzip.open(MAP_FILE, "rt", encoding="utf-8") as source:
        wildlife_map = json.load(source)

    species_by_key = {}
    for row in curated_rows:
        key = row["species_key"].strip()
        if not key:
            continue
        species_by_key[key] = {
            "key": key,
            "name": row.get("acceptedScientificName") or row.get("scientificName", ""),
            "chineseName": row.get("chinese_name", ""),
            "group": row.get("animal_group", "其他动物"),
            "class": row.get("class", ""),
            "iucn": row.get("iucnRedListCategory", ""),
            "photo": row.get("photo_url", ""),
            "photoCredit": row.get("photo_credit", ""),
            "photoLicense": row.get("photo_license", ""),
            "inatId": row.get("inat_id", ""),
            "sourceRecords": int(row.get("numberOfOccurrences") or 0),
            "observations": [],
        }

    cells = defaultdict(lambda: {"records": 0, "species": set()})
    for key, observations in wildlife_map["species"].items():
        animal = species_by_key.get(key)
        if not animal:
            continue
        for south, west, year, records in observations:
            animal["observations"].append([south, west, year, records])
            cell = cells[(south, west)]
            cell["records"] += records
            cell["species"].add(key)

    animals = []
    for animal in species_by_key.values():
        if animal["observations"]:
            animals.append(animal)
    animals.sort(key=lambda item: (-item["sourceRecords"], item["chineseName"], item["name"]))

    grid = [
        [south, west, cell["records"], len(cell["species"])]
        for (south, west), cell in cells.items()
    ]
    result = {
        "gridSize": wildlife_map["manifest"]["gridSize"],
        "bounds": wildlife_map["manifest"]["bounds"],
        "geometry": wildlife_map["geometry"],
        "animals": animals,
        "grid": grid,
        "summary": {
            "curatedSpecies": len(species_by_key),
            "mappedCuratedSpecies": len(animals),
            "gridCells": len(grid),
        },
    }
    with gzip.open(OUTPUT_FILE, "wt", encoding="utf-8", compresslevel=9) as output:
        json.dump(result, output, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {OUTPUT_FILE.relative_to(ROOT)} with {len(animals)} mapped species and {len(grid)} cells")


if __name__ == "__main__":
    main()
