"""Render the static paper list from a versioned clustering result."""
import argparse
from collections import Counter
import csv
import json
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
GROUP_NAMES = (
    "영상 분할 모델 설계와 검증",
    "얇은 해부 구조 분할과 연결성 보존",
    "U-Net과 다른 모델 구조의 결합",
    "반지도 학습과 예측 일관성",
    "약지도 학습과 병변 분할의 불확실성",
    "적은 라벨로 학습하는 영상 분할",
    "원본 학습 데이터 없이 새 영상에 적응",
    "프롬프트 기반 분할과 모델 재사용",
    "다른 촬영 환경으로의 일반화",
    "여러 MRI 시퀀스를 활용한 뇌종양 분할",
    "대장 내시경 용종 분할",
    "뇌 MRI와 해부학 아틀라스 기반 분할",
    "수술 영상 분할과 사용자 입력",
    "텍스트·시각 프롬프트 기반 분할",
    "혈관·심혈관 구조 분할",
    "안저 영상의 도메인 적응",
    "망막·각막 등 안구 구조 분할",
    "3D 치과 스캔의 치아 분할",
)


def csv_value(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assignment", type=Path)
    options = parser.parse_args()
    data = json.loads(options.assignment.read_text())
    groups = {g["id"]: g for g in data["groups"]}
    papers = {p["id"]: p for p in data["papers"]}
    assert len(papers) == len(data["papers"]) == 1090
    assert list(groups) == list(range(1, 19))
    assert all(urlparse(p["url"]).scheme == "https" and urlparse(p["url"]).netloc
               for p in papers.values())
    assert all(p["group"] in groups for p in papers.values())
    assert sum(p["previous_unassigned"] for p in papers.values()) == 718
    assert all(not p["boundary"] or p["alternative_group"] in (set(groups) - {p["group"]})
               for p in papers.values())
    counts = Counter(p["group"] for p in papers.values())
    for i, group in groups.items():
        assert group["n"] == counts[i]
        assert all(papers[id]["group"] == i for id in group["representatives"])
        group["name"] = GROUP_NAMES[i - 1]
        for field in ("examples_at_boundary", "previous_unassigned", "boundary"):
            del group[field]

    source = (ROOT / "scripts/literature-clusters.template.html").read_text()
    marker = "<!-- LITERATURE_DATA -->"
    assert source.count(marker) == 1
    data["papers"] = [{key: p[key] for key in ("id", "title", "year", "url", "group")} for p in papers.values()]
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    (ROOT / "literature-clusters.html").write_text(source.replace(marker, payload))
    columns = ("id", "title", "year", "url", "group", "group_name")
    with (ROOT / "literature-clusters.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        for paper in papers.values():
            row = {**paper, "group_name": groups[paper["group"]]["name"]}
            writer.writerow({column: csv_value(row[column]) for column in columns})
    print(f'{len(papers)} assigned, {len(groups)} groups, {sum(p["boundary"] for p in papers.values())} boundary cases')


if __name__ == "__main__":
    main()
