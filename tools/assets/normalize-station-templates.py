"""Scale authored generic GLBs to the station renderer's 100-unit radius."""
from argparse import ArgumentParser
from copy import deepcopy
from pathlib import Path
import json
import math
import struct

ROOT = Path(__file__).resolve().parents[2]
REFERENCE_PORTS = {
    "generic-fortress": "rook",
    "generic-refinery": "torchwell",
    "generic-biosphere": "shepherd",
    "generic-trade-port": "helix",
    "generic-observatory": "nacre",
    "generic-shipyard": "argent",
    "generic-gasworks": "torchwell",
    "generic-resort": "haven",
    "generic-data-relay": "helix",
    "generic-stockade": "blackglass",
    "generic-quarantine": "haven",
    "generic-garrison": "gatehouse-twelve",
}
MODEL_RADIUS = 100.0
SCALED_SOCKET_FIELDS = (
    "clearWidth", "clearHeight", "clearInwardLength", "clearOutwardLength", "measuredDeckRelief", "floorHeight",
)


def station_family(station_id):
    return station_id.removesuffix("-alt").removesuffix("-gamma")


def scaled(values, factor):
    return [round(value * factor, 6) for value in values]


def normalize(station_id):
    path = ROOT / "assets/models/stations" / (station_id + ".glb")
    report_path = ROOT / "authoring/models/stations" / station_id / "model-report.json"
    report = json.loads(report_path.read_text())
    radius = report["sourceRadius"]
    if not math.isfinite(radius) or radius <= 0:
        raise ValueError(f"{station_id} has an invalid source radius")
    factor = MODEL_RADIUS / radius

    before = path.read_bytes()
    magic, version, size, json_size, kind = struct.unpack_from("<4sIII4s", before)
    if (magic, version, size, kind) != (b"glTF", 2, len(before), b"JSON"):
        raise ValueError(f"{path} is not a GLB 2.0 container")
    json_end = 20 + json_size
    doc = json.loads(before[20:json_end])
    asset_meta = doc["asset"].setdefault("extras", {})

    sockets = deepcopy(report["sockets"])
    for socket in sockets:
        socket["position"] = scaled(socket["position"], factor)
        for field in SCALED_SOCKET_FIELDS:
            if field in socket:
                socket[field] = round(socket[field] * factor, 6)

    if "stationTemplateRadius" not in asset_meta:
        for scene in doc["scenes"]:
            children = scene["nodes"]
            scene["nodes"] = [len(doc["nodes"])]
            doc["nodes"].append({
                "name": "Station scale",
                "scale": [factor] * 3,
                "children": children,
            })
        by_name = {node.get("name"): node for node in doc["nodes"]}
        for socket in sockets:
            extras = by_name[socket["name"]].setdefault("extras", {})
            extras.update({key: value for key, value in socket.items() if key != "name"})
        asset_meta["stationTemplateRadius"] = MODEL_RADIUS
        asset_meta["stationAuthoringRadius"] = radius
        payload = json.dumps(doc, separators=(",", ":")).encode()
        payload += b" " * (-len(payload) % 4)
        binary = before[json_end:]
        path.write_bytes(struct.pack(
            "<4sIII4s", b"glTF", 2, 20 + len(payload) + len(binary), len(payload), b"JSON"
        ) + payload + binary)
    elif (asset_meta["stationTemplateRadius"], asset_meta["stationAuthoringRadius"]) != (MODEL_RADIUS, radius):
        raise ValueError(f"{station_id} has conflicting scale metadata. Re-export the Blender source first.")

    camera = dict(report["camera"])
    for field in ("eye", "target"):
        camera[field] = scaled(camera[field], factor)
    camera["orthographicWidth"] = round(camera["orthographicWidth"] * factor, 6)
    report["bytes"] = path.stat().st_size
    report["coordinateUnits"] = "Top-level coordinates use authoring units. Runtime coordinates use the normalized GLB."
    report["runtime"] = {
        "radius": MODEL_RADIUS,
        "comparisonLocation": REFERENCE_PORTS[station_family(station_id)],
        "scaleFromAuthoring": factor,
        "boundsMin": scaled(report["boundsMin"], factor),
        "boundsMax": scaled(report["boundsMax"], factor),
        "camera": camera,
        "sockets": sockets,
    }
    report_path.write_text(json.dumps(report, indent=2) + "\n")
    print(f"{station_id}: {radius:g} source radius, {MODEL_RADIUS:g} exported radius")


if __name__ == "__main__":
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("station", nargs="*", metavar="STATION",
                     help="Generic station ID. Omit to normalize every template.")
    args = cli.parse_args()
    unknown = sorted(station for station in set(args.station) if station_family(station) not in REFERENCE_PORTS)
    if unknown:
        cli.error(f"unknown station {unknown[0]!r}. Choose a template or its -alt or -gamma layout.")
    for variant in args.station or REFERENCE_PORTS:
        normalize(variant)
