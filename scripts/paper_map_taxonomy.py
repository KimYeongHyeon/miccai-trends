"""Technique families, specific methods and evidence patterns for the paper map."""
import re


def method(name, pattern, *children):
    return name, pattern, children


TAXONOMY = {
    "모델 구조": (
        method("Transformer", r"\btransformers?\b",
            method("ViT", r"\b(?:ViTs?|vision transformers?)\b"),
            method("Swin", r"\bSwin(?:[- ]?(?:Transformer|UNETR|SMT))?\b",
                method("Swin UNETR", r"\bSwin[- ]UNETR\b")),
            method("UNETR", r"(?<!Swin )(?<!Swin-)\bUNETR\b"),
            method("TransUNet", r"\bTrans[- ]?UNet\b"),
            method("SegFormer", r"\bSegFormer\b"),
            method("DETR", r"\b(?:Deformable[- ]?)?DETR\b|\bdetection transformer\b")),
        method("State Space Model", r"\bstate[- ]space models?\b",
            method("Mamba", r"\bMamba\b",
                method("SegMamba", r"\bSegMamba\b"),
                method("U-Mamba", r"\bU[- ]?Mamba\b"),
                method("UNetMamba", r"\bUNetMamba\b"),
                method("VMamba", r"\bVMamba\b"))),
        method("CNN", r"\b(?:CNNs?|convolutional neural networks?)\b",
            method("ResNet", r"\bResNet(?:[- ]?\d+)?\b"),
            method("DenseNet", r"\bDenseNet(?:[- ]?\d+)?\b"),
            method("ConvNeXt", r"\bConvNeXt\b"),
            method("MobileNet", r"\bMobileNet(?:[ -]?V\d)?\b")),
        method("U-shaped Architecture", r"\bu[- ]shaped (?:architectures?|networks?)\b",
            method("U-Net", r"\bu[- ]?net\b(?!\+\+)",
                method("nnU-Net", r"\bnnU[- ]?Net(?:v2)?\b"),
                method("U-Net++", r"\bu[- ]?net\+\+"),
                method("Attention U-Net", r"\battention[- ]u[- ]?net\b")),
            method("V-Net", r"\bV[- ]Net\b")),
        method("Graph Neural Network", r"\b(?:graph neural networks?|GNNs?)\b",
            method("Graph Convolutional Network", r"\b(?:graph convolutional networks?|GCNs?)\b"),
            method("Graph Attention Network", r"\bgraph attention networks?\b")),
        method("Mixture of Experts", r"\b(?:mixture[- ]of[- ]experts|MoE)\b",
            method("Soft Mixture of Experts", r"\bsoft (?:mixture[- ]of[- ]experts|MoE)\b")),
    ),
    "표현·생성·복원": (
        method("Diffusion", r"\b(?:denoising diffusion|diffusion models?|diffusion probabilistic|diffusion[- ]based)\b",
            method("DDPM", r"\b(?:DDPMs?|denoising diffusion probabilistic models?)\b"),
            method("DDIM", r"\b(?:DDIMs?|denoising diffusion implicit models?)\b"),
            method("Latent Diffusion", r"\blatent diffusion\b",
                method("Stable Diffusion", r"\bstable diffusion\b")),
            method("Score-based Diffusion", r"\b(?:score[- ]based (?:generative|diffusion) models?|score[- ]based diffusion)\b")),
        method("Flow Matching", r"\bflow[- ]matching\b",
            method("Conditional Flow Matching", r"\bconditional flow[- ]matching\b")),
        method("Generative Adversarial Network", r"\b(?:generative adversarial networks?|GANs?)\b",
            method("CycleGAN", r"\bCycle[- ]?GAN\b"),
            method("StyleGAN", r"\bStyleGAN(?:[23])?\b"),
            method("pix2pix", r"\bpix2pix(?:HD)?\b"),
            method("Conditional GAN", r"\b(?:conditional GANs?|cGANs?|conditional generative adversarial networks?)\b")),
        method("Variational Autoencoder", r"\b(?:variational auto[- ]encoders?|VAEs?)\b",
            method("VQ-VAE", r"\bVQ[- ]?VAE(?:[- ]?2)?\b")),
        method("Implicit Neural Representation", r"\bimplicit neural representations?\b",
            method("NeRF", r"\b(?:NeRF|neural radiance fields?)\b"),
            method("Implicit Signed Distance Function", r"\b(?:implicit|neural) signed distance (?:functions?|fields?)\b")),
        method("Gaussian Splatting", r"\bgaussian splatting\b",
            method("3D Gaussian Splatting", r"\b(?:3D[- ]Gaussian Splatting|3DGS)\b")),
        method("Unrolled Optimization", r"\bunroll(?:ed|ing) (?:optimi[sz]ation|reconstruction|network)\b",
            method("Unrolled ADMM", r"\b(?:unrolled ADMM|ADMM[- ]Net)\b"),
            method("Unrolled Primal-Dual", r"\b(?:learned|unrolled) primal[- ]dual\b")),
    ),
    "기반 모델·시스템": (
        method("Segment Anything", r"\bsegment anything(?: model)?\b",
            method("MedSAM", r"\bMedSAM\b",
                method("MedSAM 2", r"\bMedSAM[- ]?2\b")),
            method("SAM 2", r"\bSAM[- ]?2\b"),
            method("SAM-Med3D", r"\bSAM[- ]Med3D\b")),
        method("Language / Vision-Language Model",
            r"\b(?:large language models?|vision[- ]language models?|LLMs?|VLMs?|multimodal LLMs?)\b",
            method("CLIP", r"\bCLIP(?:[- ]based|[- ]pretrained)?\b(?=\s*(?:text|image|model|encoder|embedding|\W|$))",
                method("BioCLIP / BiomedCLIP", r"\b(?:BioCLIP|BiomedCLIP)\b"),
                method("MedCLIP", r"\bMedCLIP\b")),
            method("GPT-4", r"\bGPT[- ]4(?:o|V)?\b"),
            method("LLaVA", r"\bLLaVA(?:[- ]Med)?\b"),
            method("Llama", r"\bLLaMA[- ]?[23](?:\.\d)?\b")),
        method("Agent", r"\b(?:agentic|LLM[- ]agents?|autonomous agents?|intelligent agents?|"
                         r"vision[- ]language agents?|agent[- ]based framework)\b",
            method("Multi-Agent", r"\bmulti[- ]agents?\b"),
            method("Tool-calling Agent", r"\b(?:tool[- ]calling|tool[- ]using|tool[- ]augmented) agents?\b")),
        method("Retrieval-Augmented Generation", r"\bretrieval[- ]augmented generation\b",
            method("GraphRAG", r"\bGraph[- ]?RAG\b")),
        method("Prompt Learning", r"\b(?:prompt learning|prompt tuning|learnable prompts?)\b",
            method("Visual Prompt Tuning", r"\bvisual prompt tuning\b")),
        method("Parameter-Efficient Fine-Tuning", r"\bparameter[- ]efficient fine[- ]?tuning\b",
            method("LoRA", r"\b(?:LoRA|low[- ]rank adaptation)\b",
                method("QLoRA", r"\bQLoRA\b"))),
    ),
    "학습·적응": (
        method("Self-supervised Learning", r"\bself[- ]supervis(?:ed|ion)\b",
            method("Masked Autoencoding", r"\b(?:masked auto[- ]encod(?:er|ing)s?|masked image modeling)\b"),
            method("DINO", r"\bDINO(?:v[23]|[- ]v[23])?\b(?=\s*(?:features?|pretrain|embeddings?|backbone|encoder|\W|$))"),
            method("BYOL", r"\bBYOL\b|\bbootstrap your own latent\b")),
        method("Contrastive Learning", r"\bcontrastive (?:learning|pretraining|loss)\b",
            method("SimCLR", r"\bSimCLR\b"),
            method("MoCo", r"\b(?:MoCo(?:[- ]?v[23])?|momentum contrast)\b"),
            method("InfoNCE", r"\bInfo[- ]?NCE\b")),
        method("Semi-supervised Learning", r"\bsemi[- ]supervis(?:ed|ion)\b",
            method("Mean Teacher", r"\bmean[- ]teacher\b"),
            method("FixMatch", r"\bFixMatch\b"),
            method("Cross Pseudo Supervision", r"\bcross pseudo supervision\b")),
        method("Weakly supervised Learning", r"\b(?:weakly[- ]supervised|weak supervision)\b",
            method("Scribble Supervision", r"\b(?:scribble[- ]based supervision|scribble[- ]supervised|scribble supervision)\b")),
        method("Domain Adaptation", r"\bdomain adaptation\b",
            method("Source-Free Domain Adaptation", r"\b(?:source[- ]free (?:unsupervised )?domain adaptation|SFDA)\b"),
            method("Unsupervised Domain Adaptation", r"\bunsupervised domain adaptation\b"),
            method("Test-Time Adaptation", r"\b(?:test[- ]time adaptation|test[- ]time training)\b")),
        method("Federated Learning", r"\bfederated (?:learning|training)\b",
            method("FedAvg", r"\b(?:FedAvg|federated averaging)\b"),
            method("FedProx", r"\bFedProx\b")),
        method("Knowledge Distillation", r"\b(?:knowledge distillation|teacher[- ]student distillation)\b",
            method("Self-Distillation", r"\bself[- ]distillation\b")),
        method("Reinforcement Learning", r"\breinforcement learning\b",
            method("Deep Q-Network", r"\b(?:DQN|deep Q[- ]networks?)\b"),
            method("Proximal Policy Optimization", r"\bproximal policy optimization\b"),
            method("Actor–Critic", r"\bactor[- ]critic\b")),
        method("Multiple Instance Learning", r"\bmultiple[- ]instance learning\b",
            method("Attention-based MIL", r"\battention[- ]based (?:multiple[- ]instance learning|MIL)\b")),
    ),
}


def rules(nodes, parents=()):
    for name, pattern, children in nodes:
        yield name, re.compile(pattern, re.I), parents
        yield from rules(children, (name, *parents))


RULES = tuple(rule for tree in TAXONOMY.values() for rule in rules(tree))
METHODS = [name for name, _, _ in RULES]
assert len(METHODS) == len(set(METHODS))


def techniques(text):
    matches = set()
    for name, pattern, parents in RULES:
        # CLIP and DINO can name unrelated tools. A case-sensitive spelling is
        # insufficient in all-caps titles, so require the relevant model context.
        if name == "CLIP" and not re.search(
            r"\b(?:CLIP[- ](?:based|pretrained|encoder|model|embedding)|"
            r"CLIP (?:text|image|vision|features?)|(?:pretrained|pre-trained) CLIP|"
            r"contrastive language[- ]image pretraining)\b", text
        ):
            continue
        if name == "DINO" and not re.search(
            r"\b(?:DINOv[23]|DINO[- ]v[23]|self[- ]supervised DINO|DINO self[- ]supervised)\b",
            text, re.I
        ):
            continue
        if pattern.search(text):
            matches.update((name, *parents))
    return matches


def public_taxonomy():
    def public_nodes(nodes):
        return [{"name": name, "children": public_nodes(children)} for name, _, children in nodes]

    return [{"name": category, "nodes": public_nodes(nodes)} for category, nodes in TAXONOMY.items()]
