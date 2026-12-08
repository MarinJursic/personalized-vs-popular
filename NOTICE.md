# Data and third-party notices

The [MIT license](LICENSE) covers the original software source by Marin Jursic. The historical recommendation logs come from ZOZO Research's Open Bandit Dataset v1.0, by Yuta Saito, Shunsuke Aihara, Megumi Matsutani and Yusuke Narita. ZOZO distributed the dataset under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The release contains derived aggregates, fitted policy parameters and figures. The source files are downloaded separately from the publisher. [ZOZO data release](https://research.zozo.com/data.html) · [Original paper](https://arxiv.org/abs/2008.07146)

The analysis filters storefront, recommendation position and dates, transforms item-affinity scores, fits policies, and estimates click rates and uncertainty intervals. Item IDs and feature names retain the publisher's anonymous indexing. The source revision and SHA-256 checksums are recorded by the [loader](explorer/data.py) and the versioned result exports.

Development tools and dependencies retain their respective licenses. NumPy performs the numerical calculations. Playwright and Marked support browser verification and PDF production. Matplotlib is optional for regenerating research figures. The dashboard ships without external runtime JavaScript dependencies.

The [software citation](CITATION.cff) identifies this study and the original dataset publication.

The blue shirt and orange backpack in the walkthrough are AI-generated illustrations of anonymous products. The release identifies these items by number. The walkthrough uses a synthesized English voice from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx).
