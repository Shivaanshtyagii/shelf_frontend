"""Run python3 scripts/import-exams.py ../ShelfHub_Education_Filters.xlsx from frontend."""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile


def explore_rows(workbook):
    with ZipFile(workbook) as archive:
        sheets = ET.fromstring(archive.read("xl/workbook.xml")).findall(".//{*}sheet")
        index = next(i for i, sheet in enumerate(sheets, 1) if sheet.get("name").strip() == "Explore")
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            shared = ["".join(item.itertext()) for item in ET.fromstring(archive.read("xl/sharedStrings.xml"))]
        sheet = ET.fromstring(archive.read(f"xl/worksheets/sheet{index}.xml"))
        for row in sheet.findall(".//{*}row")[1:]:
            values = {}
            for cell in row.findall("{*}c"):
                column = cell.get("r").rstrip("0123456789")
                if column in ("A", "B", "C"):
                    value = shared[int(cell.findtext("{*}v"))] if cell.get("t") == "s" else "".join(cell.itertext())
                    values[column] = value.strip()
            yield (values.get(key, "") for key in "ABC")


catalog = {}
subjects = topics = None
for exam, subject, topic in explore_rows(sys.argv[1]):
    # Blank parent cells continue the previous merged group.
    if exam:
        subjects = catalog.setdefault(exam, {})
        topics = None
    if subject:
        topics = None if subject.endswith("(verify)") else subjects.setdefault(subject, [])
    if topic and topics is not None and topic not in topics:
        topics.append(topic)

output = Path(__file__).resolve().parents[1] / "src/features/listings/exams.json"
output.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(catalog), "exams,", sum(map(len, catalog.values())), "subject entries")
