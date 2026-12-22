"""Save a small offline copy of synthetic clinicians from the SMART Health IT FHIR R4 sandbox.

Only the ID and name are kept. Records must carry the sandbox's own Synthea tag,
which leaves out anything another visitor has posted to the public server.

Usage: python3 scripts/snapshot.py
"""
import json
import pathlib
import urllib.parse
import urllib.request

BASE = "https://r4.smarthealthit.org"
IDS = [
    "7be815fb-6326-4163-9747-10cce3ee958e", "cce1f8c1-78b2-4042-94a2-27f8d9faae5f",
    "9f1403b1-03d8-4b93-8203-ce96e3157deb", "713395a6-c0cd-426f-a817-e15e0ce8ee0e",
    "7f81ffc7-c358-4bb8-ad65-cf1f2508b743", "2ee48909-f016-4f03-a7c8-62f525b54269",
    "dcd1d857-7a66-41bf-a779-44d4b1aa0f0b", "5f43d4af-20de-447e-9c8d-c4b39d5fced7",
    "5440ed73-b1b6-4108-b072-20c3b88546d8", "5613b6fb-2c8a-488a-9b70-6e402925d243",
    "2292c45e-c783-4de6-979a-1592949864ab", "39ec1dbb-8acd-4a72-9373-75ca1c23835e",
]


def is_synthea(resource):
    return any(t.get("code", "").startswith("synthea") for t in resource.get("meta", {}).get("tag", []))


def main():
    query = urllib.parse.urlencode({"_id": ",".join(IDS), "_count": len(IDS)})
    request = urllib.request.Request(f"{BASE}/Practitioner?{query}", headers={"Accept": "application/fhir+json"})
    with urllib.request.urlopen(request, timeout=30) as response:
        bundle = json.load(response)

    found = {e["resource"]["id"]: e["resource"] for e in bundle.get("entry", []) if is_synthea(e["resource"])}
    missing = [i for i in IDS if i not in found]
    if missing:
        raise SystemExit(f"Not on the server, or not tagged as synthetic: {', '.join(missing)}")

    people = []
    for i in IDS:
        name = found[i]["name"][0]
        people.append({"id": i, "name": " ".join([*name["given"], name["family"]])})

    out = pathlib.Path(__file__).resolve().parent.parent / "data" / "practitioners.js"
    out.write_text(
        "/* Written by scripts/snapshot.py. Synthetic clinicians, no real people. */\n"
        "(function (root) {\n  const PRACTITIONERS = " + json.dumps(people, indent=2, ensure_ascii=False).replace("\n", "\n  ") + ";\n"
        "  if (typeof module !== 'undefined' && module.exports) module.exports = { PRACTITIONERS };\n"
        "  root.CE = Object.assign(root.CE || {}, { PRACTITIONERS });\n"
        "})(typeof globalThis !== 'undefined' ? globalThis : this);\n", encoding="utf-8")
    print(f"Saved {len(people)} clinicians to {out}")


if __name__ == "__main__":
    main()
