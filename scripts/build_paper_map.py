# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["scikit-learn==1.8.0", "umap-learn==0.5.11"]
# ///
"""Build the offline MICCAI paper map from the checked-in atlas."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re

from paper_map_taxonomy import METHODS, public_taxonomy, techniques

ROOT = Path(__file__).resolve().parents[1]
SEED = 42
TASKS = (
    "segmentation", "registration", "classification_detection",
    "enhancement_reconstruction", "longitudinal_prognosis", "virtual_staining",
)
METHOD = re.compile(
    r"\b(?:we\s+(?:first\s+|then\s+|here\s+|further\s+|also\s+)?"
    r"(?:propose|present|introduce|develop|design|devise|use|utilize|employ|"
    r"adopt|leverage|incorporate|integrate|combine|construct|formulate|explore)|"
    r"(?:our|the proposed|this)\s+(?:\w+[-\s]+){0,4}"
    r"(?:model|method|network|framework|approach|architecture|encoder|decoder|module|system)\b"
    r"(?:(?![.!?]).){0,55}\b(?:is based|uses?|utilizes?|employs?|adopts?|leverages?|"
    r"incorporates?|integrates?|combines?|includes?|consists|contains|introduces?))\b",
    re.I,
)
COMPARISON = re.compile(r"\b(?:outperforms?|compared (?:against|with|to)|"
                        r"compar(?:e|es|ing) (?:against|with|to)|"
                        r"than|unlike|as baselines?|as (?:a |the )?comparison)\b", re.I)
def context_sentences(text):
    # Keep original spans. Split only before a probable new English sentence.
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+(?=[A-Z][a-zA-Z-]+\b)", text)
            if s.strip()]


def extract(paper):
    title, abstract = paper["t"], paper["a"]
    source = "본문 대체 텍스트" if paper["f"] else "저자 초록"
    evidence, method_text = {}, []
    for sentence in context_sentences(abstract):
        method = METHOD.search(sentence)
        if not method or len(sentence) > 1000:
            continue
        # Only score text governed by a method verb and preceding any comparison.
        span = COMPARISON.split(sentence[method.start():], maxsplit=1)[0]
        if not COMPARISON.search(sentence[:method.start()]):
            method_text.append(span)
            for name in sorted(techniques(span)):
                evidence.setdefault(name, {"text": sentence, "source": source})
    # A title match is displayed as a separate evidence level, with no inferred role.
    for name in sorted(techniques(COMPARISON.split(title, maxsplit=1)[0])):
        evidence.setdefault(name, {"text": title, "source": "제목"})
    return evidence, method_text


def check_rules():
    def tags(title, abstract):
        return set(extract({"t": title, "a": abstract, "f": False})[0])

    assert {"Agent", "Multi-Agent", "Source-Free Domain Adaptation"} <= tags(
        "Medical Image Segmentation", "We introduce multi-agent source-free domain adaptation.")
    assert "Agent" not in tags("Contrast agent for liver segmentation", "We use a contrast agent.")
    assert "Transformer" not in tags(
        "Medical Image Segmentation", "Our model uses Mamba and outperforms Transformer methods.")
    assert {"Mamba", "State Space Model"} <= tags(
        "SegMamba for 3D Image Segmentation", "Our model uses Mamba and outperforms Transformer methods.")
    assert tags("Medical Image Segmentation", "Transformer methods are widely used.") == set()
    assert tags("TransCT: Dual-Path Transformer for Low Dose Computed Tomography", "") == {"Transformer"}
    assert "Segment Anything" not in tags(
        "SAMConvex for CT registration", "We introduce a spatial aggregation module (SAM).")
    assert "Segment Anything" in tags(
        "Segmentation", "We use the Segment Anything Model for interactive segmentation.")
    assert {"Swin UNETR", "Swin", "Transformer"} <= tags("Swin UNETR for segmentation", "")
    assert {"U-Net", "nnU-Net", "Segment Anything", "MedSAM"} <= tags(
        "Segmentation", "We combine nnU-Net and MedSAM.")
    assert {"Diffusion", "DDPM", "Stable Diffusion", "Latent Diffusion"} <= tags(
        "Reconstruction", "We combine a DDPM and Stable Diffusion.")
    assert "CLIP" not in tags("We clip voxel intensity outliers", "")
    assert "DINO" not in tags("DINO detector for lesion detection", "")


def build():
    import numpy as np
    from sklearn.cluster import KMeans
    from sklearn.feature_extraction.text import TfidfVectorizer
    from umap import UMAP

    index = (ROOT / "index.html").read_text()
    embedded = re.search(r'<script id="atlas-data"[^>]*>(.*?)</script>', index, re.S)
    if not embedded:
        raise ValueError("atlas-data is missing from index.html")
    atlas = json.loads(embedded[1])
    source = sorted(atlas["papers"],
                    key=lambda p: (p["y"], p["id"]))
    if not source or len({p["id"] for p in source}) != len(source):
        raise ValueError("Paper IDs are missing or duplicated")
    check_rules()
    modalities = {entry["id"]: entry["label"] for entry in atlas["axes"]["modality"]}
    papers, document_text = [], []
    for paper in source:
        tags, method = extract(paper)
        for item in tags.values():
            expected = paper["t"] if item["source"] == "제목" else paper["a"]
            if item["text"] not in expected:
                raise ValueError(f"Evidence is not in the source for {paper['id']}")
        if not re.match(r"https?://", paper["u"]):
            raise ValueError(f"Invalid paper link for {paper['id']}")
        text_source = ("제목만" if not paper["a"].strip() else
                       "본문 대체" if paper["f"] else "초록 수록")
        papers.append({"id": paper["id"], "year": paper["y"], "title": paper["t"],
                       "url": paper["u"], "tags": tags, "source": text_source,
                       "tasks": [task for task in TASKS if task in paper["c"]],
                       "modalities": [item for item in modalities if item in paper["c"]]})
        # Method evidence and names outweigh topic and anatomy words in the title.
        features = " ".join("tech_" + re.sub(r"\W+", "_", name.lower()).strip("_") for name in tags)
        document_text.append(" ".join([paper["t"], *method, features, features, features]))

    tfidf = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=2,
                            sublinear_tf=True).fit_transform(document_text)
    # Cluster in the source feature space, before laying out the display.
    groups = KMeans(n_clusters=10, n_init=20, random_state=SEED).fit_predict(tfidf)
    space = UMAP(n_components=3, n_neighbors=18, min_dist=0.12,
                 metric="cosine", random_state=SEED, n_jobs=1).fit_transform(tfidf)
    if not np.isfinite(space).all() or not np.ptp(space, axis=0).all():
        raise ValueError("Map projection is degenerate or contains invalid values")
    space -= (space.max(axis=0) + space.min(axis=0)) / 2
    space /= np.abs(space).max()
    summaries = []
    for group in sorted(set(groups)):
        members = [p for i, p in enumerate(papers) if groups[i] == group]
        counts = Counter(tag for p in members for tag in p["tags"])
        top = counts.most_common(3)
        summaries.append({"id": int(group), "n": len(members), "top": top})
    for paper, position, group in zip(papers, space, groups):
        paper["xyz"] = [round(float(v), 5) for v in position]
        paper["group"] = int(group)

    labels = {entry["id"]: entry["label"] for entry in atlas["axes"]["technique"]}
    if {paper["id"] for paper in papers} != {paper["id"] for paper in atlas["papers"]}:
        raise ValueError("Paper map does not cover the atlas corpus")
    return {"years": atlas["years"], "papers": papers, "groups": summaries,
            "tasks": {task: labels[task].split("(")[0] for task in TASKS},
            "methods": METHODS, "taxonomy": public_taxonomy(), "modalities": modalities, "source": "2026-11-27", "seed": SEED}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "paper-map.html")
    options = parser.parse_args()
    data = build()
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    template = (ROOT / "scripts" / "paper-map.template.html").read_text()
    if template.count("<!-- PAPER_MAP_DATA -->") != 1:
        raise ValueError("Expected exactly one data placeholder")
    logic = (ROOT / "scripts" / "paper-map.analytics.js").read_text()
    if template.count("<!-- PAPER_ANALYTICS_SCRIPT -->") != 1:
        raise ValueError("Expected exactly one analytics script placeholder")
    result = template.replace("<!-- PAPER_MAP_DATA -->", payload).replace(
        "<!-- PAPER_ANALYTICS_SCRIPT -->", logic)
    temporary = options.output.with_suffix(".html.tmp")
    temporary.write_text(result)
    temporary.replace(options.output)
    grouped = Counter(p["source"] for p in data["papers"])
    print(json.dumps({"papers": len(data["papers"]), "sources": grouped,
                      "tagged": sum(bool(p["tags"]) for p in data["papers"]),
                      "groups": [g["n"] for g in data["groups"]]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
