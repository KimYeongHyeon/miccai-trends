"""Render the static paper list from a versioned clustering result."""
import argparse
from collections import Counter
import csv
import json
from pathlib import Path
import re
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


TOPIC_EVIDENCE = {
    "doi:978-3-031-43901-8_40": (
        "we enhance the SwinUNETR with convolutions, which results in a surprisingly stronger backbone, the SwinUNETR-V2, for 3D medical image segmentation",
        "SwinUNETR에 합성곱을 추가해 3D 영상 분할 모델을 설계하고 여러 벤치마크로 평가합니다.",
    ),
    "doi:978-3-031-72114-4_48": (
        "The framework incorporates an efficient non-local transformer block, named ENLTB",
        "U-Net 구조에 장거리 관계를 모델링하는 Transformer 블록을 결합합니다.",
    ),
    "doi:978-3-031-16443-9_4": (
        "we propose the SS-Net for semi-supervised medical image segmentation tasks, via exploring the pixel-level Smoothness and inter-class Separation",
        "반지도 분할에서 픽셀 단위 예측의 매끄러움과 클래스 간 분리를 함께 학습합니다.",
    ),
    "0194-Paper2825": (
        "We propose Conformal Lesion Segmentation (CLS), a model-agnostic post-processing framework for controlling voxel-level false-negative risk.",
        "병변을 놓치는 위험을 복셀 단위로 제어하는 분할 후처리 방법입니다.",
    ),
    "doi:978-3-031-43990-2_1": (
        "only a well-trained source segmentation model and unlabeled target data are available during domain adaptation",
        "원래 학습 데이터 없이 사전 학습된 분할 모델과 라벨 없는 새 영상만 사용합니다.",
    ),
    "doi:978-3-031-43898-1_49": (
        "we propose a prompt-driven Universal Segmentation model (UniSeg) for multi-task medical image segmentation using diverse modalities and domains",
        "프롬프트로 하나의 분할 모델을 여러 영상 종류와 과제에 사용합니다.",
    ),
    "doi:978-3-031-43987-2_13": (
        "improve the segmentation model’s generalizability, we propose a novel approach called the Frequency-mixed Single-source Domain Generalization method",
        "한 출처의 데이터로 학습한 분할 모델이 다른 환경에서도 작동하도록 주파수 정보를 섞습니다.",
    ),
    "doi:978-3-031-16443-9_11": (
        "multimodal brain tumor segmentation that is robust to any combinatorial subset of available modalities",
        "일부 MRI 시퀀스가 빠져도 뇌종양을 분할할 수 있는 모델을 연구합니다.",
    ),
    "doi:978-3-032-05127-1_58": (
        "Reliable polyp segmentation in colonoscopy videos is crucial for early detection and prevention of colorectal cancer.",
        "대장 내시경 영상에서 용종을 분할하며, 영상 프레임 간 정보를 사용해 분할을 보정합니다.",
    ),
    "doi:978-3-032-05325-1_16": (
        "a novel generative framework that models both images and masks through diffusion during training",
        "해부학 아틀라스 기반 분할에 Diffusion을 적용해 영상과 분할 마스크를 함께 모델링합니다.",
    ),
    "0925-Paper5377": (
        "We present SCISSR, a scribble-promptable framework for interactive surgical scene segmentation.",
        "사용자가 그은 선을 입력으로 받아 수술 장면을 분할합니다.",
    ),
    "0645-Paper0644": (
        "a Visual-Linguistic Harmonizer (VLH) that projects image and text representations into a shared latent space",
        "영상과 텍스트 표현을 공통 공간에 맞춰 텍스트 지시를 분할에 활용합니다.",
    ),
    "doi:978-3-031-16443-9_38": (
        "Coronary artery segmentation is a critical yet challenging step in coronary artery stenosis diagnosis.",
        "관상동맥 협착 진단에 필요한 관상동맥 분할을 다룹니다.",
    ),
    "doi:978-3-031-16443-9_21": (
        "aiming at completely relaxing the source data and effectively adapting the pretrained source model to the target domain",
        "이 안저 영상 연구는 원래 학습 데이터 없이 사전 학습된 모델을 새 데이터에 적응시킵니다.",
    ),
    "doi:978-3-031-16440-8_8": (
        "The segmentation of corneal nerves in corneal confocal microscopy (CCM)",
        "각막 공초점 현미경 영상에서 각막 신경을 분할합니다.",
    ),
    "doi:978-3-031-72114-4_69": (
        "a weakly supervised tooth instance segmentation network (WS-TIS) with multi-label learning",
        "3D 치과 모델에서 제한된 라벨로 치아를 하나씩 구분해 분할합니다.",
    ),

    "0228-Paper4831": (
        "thin, tortuous anatomical structures, such as retinal vessels, cerebral vasculature, and facial wrinkles",
        "망막 혈관처럼 가늘고 굽은 구조를 분할하는 연구입니다.",
    ),
    "doi:978-3-030-87193-2_24": (
        "Our method is built upon a continuous diffeomorphic framework, which enforces topology preservation.",
        "분할 결과에서 구조의 연결 관계가 바뀌지 않도록 위상 보존을 적용합니다.",
    ),
    "doi:978-3-032-05141-7_51": (
        "leverages cross-supervision from segment anything models (SAM) and 2D segmentation networks to learn from sparse annotations",
        "일부 영역에만 라벨이 있을 때 SAM과 2D 분할 모델을 함께 학습에 활용합니다.",
    ),
    "doi:978-3-032-04984-1_59": (
        "harnesses Segment Anything Model (SAM)'s capabilities for pseudo-label generation and segmentation network training",
        "SAM이 만든 의사 라벨을 사용해 수동 라벨 없이 분할 모델을 학습합니다.",
    ),
}


def embedded_json(filename, identifier):
    document = (ROOT / filename).read_text()
    match = re.search(fr'<script[^>]*id="{identifier}"[^>]*>(.*?)</script>', document, re.S)
    if not match:
        raise ValueError(f"{filename} is missing {identifier}")
    return json.loads(match[1])


def build_catalog():
    atlas = embedded_json("index.html", "atlas-data")
    current = embedded_json("paper-map.html", "map-data")
    records = {paper["id"]: paper for paper in atlas["papers"]}
    if len(records) != len(current["papers"]) or set(records) != {paper["id"] for paper in current["papers"]}:
        raise ValueError("Literature sources must cover the same papers")
    categories = {
        axis: {entry["id"]: entry["label"].split("(")[0] for entry in atlas["axes"][axis]
               if entry["id"] not in current["tasks"]}
        for axis in ("technique", "clinical")
    }
    category_ids = set().union(*(labels.keys() for labels in categories.values()))
    catalog = []
    for paper in current["papers"]:
        original = records[paper["id"]]
        tags = paper["tags"]
        abstract = "" if original["f"] else original["a"].strip()
        excerpt = ""
        if abstract:
            first_sentence = re.split(r"(?<=[.!?])\s+(?=[A-Z])", abstract, maxsplit=1)[0]
            words = first_sentence.split(maxsplit=24)
            excerpt = " ".join(words[:24]) + ("…" if len(words) > 24 else "")
        row = {key: paper[key] for key in ("id", "title", "year", "url", "tasks")}
        row["categories"] = [key for key in original["c"] if key in category_ids]
        row["abstractExcerpt"] = excerpt
        excerpts = {}
        for name, evidence in tags.items():
            source, quote = evidence["source"], evidence["text"]
            if source == "저자 초록" and quote not in abstract:
                raise ValueError(f"Technique evidence source mismatch: {paper['id']}")
            excerpts.setdefault((source, quote), []).append(name)
        row["techniqueEvidence"] = [[source, quote, names] for (source, quote), names in excerpts.items()]
        if paper["id"] in TOPIC_EVIDENCE:
            quote, explanation = TOPIC_EVIDENCE[paper["id"]]
            if quote not in abstract:
                raise ValueError(f"Topic evidence source mismatch: {paper['id']}")
            row["topicEvidence"] = [quote, explanation]
        catalog.append(row)
    return {"tasks": current["tasks"], "categories": categories, "years": current["years"], "papers": catalog}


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
        if not set(group["representatives"][:3]).intersection(TOPIC_EVIDENCE):
            raise ValueError(f"No verified abstract excerpt among visible papers for topic {i}")
        group["name"] = GROUP_NAMES[i - 1]
        for field in ("examples_at_boundary", "previous_unassigned", "boundary"):
            del group[field]

    source = (ROOT / "scripts/literature-clusters.template.html").read_text()
    marker = "<!-- LITERATURE_DATA -->"
    assert source.count(marker) == 1
    data["catalog"] = build_catalog()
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
