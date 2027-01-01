import copy
import glob
import json
import os
import shutil
import sys

SOURCE = sys.argv[1]
TARGET = sys.argv[2]


def signed_area(vertices):
    total = 0.0
    count = len(vertices)
    for index in range(count):
        x0, y0 = vertices[index]
        x1, y1 = vertices[(index + 1) % count]
        total += x0 * y1 - x1 * y0
    return total / 2


def reverse_shape(shape):
    shape["v"] = list(reversed(shape["v"]))
    inn = list(reversed(shape["i"]))
    out = list(reversed(shape["o"]))
    shape["i"] = out
    shape["o"] = inn


def orient_value(value):
    if not isinstance(value, dict) or "v" not in value:
        return
    if signed_area(value["v"]) < 0:
        reverse_shape(value)
    if isinstance(value.get("i"), list) and value["i"] and isinstance(value["i"][0], list):
        pass


def orient_ks(ks):
    if not isinstance(ks, dict):
        return
    key = ks.get("k")
    if isinstance(key, dict):
        orient_value(key)
    elif isinstance(key, list):
        for entry in key:
            if isinstance(entry, dict) and "s" in entry:
                for value in entry["s"]:
                    orient_value(value)


def orient_shapes(items):
    # why: Super Motion clips a matted layer to the nonzero union of its matte's paths, so mixed winding directions punch holes.
    for item in items:
        kind = item.get("ty")
        if kind == "sh":
            orient_ks(item.get("ks"))
        elif kind == "gr":
            orient_shapes(item.get("it", []))


def orient_layers(layers):
    for layer in layers:
        if layer.get("ty") == 4:
            orient_shapes(layer.get("shapes", []))


def normalize_property(node):
    # why: bodymovin 4.5 keyframe lists carry no animated flag, and Super Motion reads such lists as constants.
    if isinstance(node, dict):
        key = node.get("k")
        if isinstance(key, list) and key and isinstance(key[0], dict) and "t" in key[0] and node.get("a") != 1:
            node["a"] = 1
        for value in node.values():
            normalize_property(value)
    elif isinstance(node, list):
        for value in node:
            normalize_property(value)


def strip_gradient(items):
    # why: Super Motion refuses gradient highlights and merge modes other than merge; velato draws neither, so the reference never shows them.
    for item in items:
        kind = item.get("ty")
        if kind in ("gf", "gs"):
            item.pop("h", None)
            item.pop("a", None)
        elif kind == "mm" and item.get("mm") != 1:
            item["mm"] = 1
        elif kind == "gr":
            strip_gradient(item.get("it", []))


def normalize(path):
    data = json.load(open(path))
    # why: Super Motion refuses non-normal layer blend modes; over the near-black backdrop difference reads as normal.
    # why: the fframes reference ignores layer time remap, so the migrated files play linearly too.
    for layer in data.get("layers", []):
        layer.pop("bm", None)
        layer.pop("tm", None)
        if layer.get("ty") == 4:
            strip_gradient(layer.get("shapes", []))
    for asset in data.get("assets", []):
        for layer in asset.get("layers", []):
            layer.pop("bm", None)
            layer.pop("tm", None)
            if layer.get("ty") == 4:
                strip_gradient(layer.get("shapes", []))
    assets = {asset.get("id"): asset for asset in data.get("assets", []) if "layers" in asset}
    matte_sources = [layer for layer in data.get("layers", []) if layer.get("td") == 1]
    for asset in assets.values():
        matte_sources += [layer for layer in asset.get("layers", []) if layer.get("td") == 1]
    for layer in matte_sources:
        orient_layers([layer])
        if layer.get("ty") == 0 and layer.get("refId") in assets:
            orient_layers(assets[layer["refId"]]["layers"])
    normalize_property(data)
    return data


os.makedirs(TARGET, exist_ok=True)
for source in sorted(glob.glob(os.path.join(SOURCE, "*.json"))):
    name = os.path.basename(source)
    if name in ("popuga.json", "pelican.json", "spektacled_owl.json"):
        continue
    data = normalize(source)
    with open(os.path.join(TARGET, name), "w") as out:
        json.dump(data, out, separators=(",", ":"))
    print("normalized", name)
