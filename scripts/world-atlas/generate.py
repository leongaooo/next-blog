"""从 Natural Earth 110m 陆地数据生成点阵世界地图。

输入：scripts/world-atlas/land-110m.json（world-atlas@2，TopoJSON，54KB）
输出：data/worldAtlas.ts（点阵 + 海岸线，Int16 定点 base64）

用法：python3 scripts/world-atlas/generate.py
"""

import base64
import json
import math
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'land-110m.json')
TARGET = os.path.join(ROOT, 'data', 'worldAtlas.ts')

LAT_MIN, LAT_MAX = -58, 80
DOT_STEP = 1.7
COAST_TOLERANCE = 0.18
PIXEL_W, PIXEL_H = 1440, 720


def load_polygons():
    data = json.load(open(SOURCE))
    transform = data['transform']
    sx, sy = transform['scale']
    tx, ty = transform['translate']

    def arc_points(arc):
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append((x * sx + tx, y * sy + ty))
        return points

    arcs = [arc_points(arc) for arc in data['arcs']]
    geometry = data['objects']['land']['geometries'][0]
    polygons = []
    for polygon in geometry['arcs']:
        rings = []
        for ring in polygon:
            points = []
            for index in ring:
                arc = arcs[index] if index >= 0 else arcs[~index][::-1]
                points.extend(arc if not points else arc[1:])
            rings.append(points)
        polygons.append(rings)
    return polygons


def build_mask(polygons):
    from PIL import Image, ImageDraw

    mask = Image.new('L', (PIXEL_W, PIXEL_H), 0)
    draw = ImageDraw.Draw(mask)
    for rings in polygons:
        for ring in rings:
            pixels = [
                ((lon + 180) / 360 * PIXEL_W, (90 - lat) / 180 * PIXEL_H) for lon, lat in ring
            ]
            if len(pixels) > 2:
                draw.polygon(pixels, fill=255)
    return mask


def sample_dots(mask):
    dots = []
    lat = LAT_MIN
    while lat <= LAT_MAX:
        lon = -180
        while lon < 180:
            x = (lon + 180) / 360 * PIXEL_W
            y = (90 - lat) / 180 * PIXEL_H
            if mask.getpixel((int(x), int(y))) > 0:
                dots.append((round(lon, 2), round(lat, 2)))
            lon += DOT_STEP
        lat += DOT_STEP
    return dots


def segment_distance(point, start, end):
    ax, ay = start
    bx, by = end
    px, py = point
    dx, dy = bx - ax, by - ay
    length = dx * dx + dy * dy
    if length == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / length))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def simplify(points, tolerance):
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        best = 0
        best_at = -1
        for k in range(i + 1, j):
            distance = segment_distance(points[k], points[i], points[j])
            if distance > best:
                best = distance
                best_at = k
        if best > tolerance and best_at > 0:
            keep[best_at] = True
            stack.append((i, best_at))
            stack.append((best_at, j))
    return [point for point, flag in zip(points, keep) if flag]


def build_coast(polygons):
    coast = []
    for rings in polygons:
        for ring in rings:
            if len(ring) < 4:
                continue
            points = ring[:-1] if ring[0] == ring[-1] else ring
            # 南极洲整块不要，避免画面底部出现一条横向冰盖
            if max(point[1] for point in points) < LAT_MIN + 1:
                continue
            simplified = simplify(points, COAST_TOLERANCE)
            if len(simplified) < 2:
                continue
            simplified.append(simplified[0])
            # TopoJSON 在 ±180 处会横贯全图，按经度跳变切段
            run = [simplified[0]]
            for point in simplified[1:]:
                if abs(point[0] - run[-1][0]) > 6:
                    if len(run) > 1:
                        coast.append(run)
                    run = [point]
                else:
                    run.append(point)
            if len(run) > 1:
                coast.append(run)
    return coast


def encode_ints(values):
    raw = struct.pack('<%dh' % len(values), *values)
    return base64.b64encode(raw).decode('ascii')


def main():
    polygons = load_polygons()
    mask = build_mask(polygons)
    dots = sample_dots(mask)
    coast = build_coast(polygons)

    dot_values = []
    for lon, lat in dots:
        dot_values.extend((int(round(lon * 10)), int(round(lat * 10))))

    segment_values = []
    for line in coast:
        for (lon1, lat1), (lon2, lat2) in zip(line, line[1:]):
            segment_values.extend(
                (
                    int(round(lon1 * 10)),
                    int(round(lat1 * 10)),
                    int(round(lon2 * 10)),
                    int(round(lat2 * 10)),
                )
            )

    body = f"""// 由 scripts/world-atlas/generate.py 生成，不要手改。
// 数据源：Natural Earth 110m（world-atlas@2 TopoJSON，公有领域）
// 点阵步长 {DOT_STEP}°，海岸线简化容差 {COAST_TOLERANCE}°，裁剪纬度 {LAT_MIN}°–{LAT_MAX}°。
// 数值为定点整数：经纬度 × 10。

export const ATLAS_DOT_COUNT = {len(dots)}
export const ATLAS_SEGMENT_COUNT = {len(segment_values) // 4}

// 每两个 Int16 是一颗陆地点：[lon×10, lat×10]
export const ATLAS_DOTS = '{encode_ints(dot_values)}'

// 每四个 Int16 是一条海岸线段：[lon1×10, lat1×10, lon2×10, lat2×10]
export const ATLAS_COAST = '{encode_ints(segment_values)}'
"""
    os.makedirs(os.path.dirname(TARGET), exist_ok=True)
    with open(TARGET, 'w') as handle:
        handle.write(body)
    print('dots', len(dots), 'segments', len(segment_values) // 4)
    print('wrote', TARGET, round(os.path.getsize(TARGET) / 1024, 1), 'KB')


if __name__ == '__main__':
    main()