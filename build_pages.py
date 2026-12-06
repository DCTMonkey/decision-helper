"""Build the static website and its image manifest for GitHub Pages."""

import argparse
import json
from pathlib import Path
from shutil import copyfile

from server import ROOT, assets


def build(output: Path) -> None:
    manifest = assets()
    groups = [manifest['pointers'], *manifest['dice'].values(), *manifest['coin'].values()]
    if any(not group for group in groups):
        raise SystemExit('Missing images: add a pointer, all six dice faces, and both coin faces.')

    output.mkdir(exist_ok=False)
    for name in ('index.html', 'style.css', 'app.js'):
        copyfile(ROOT / name, output / name)

    for group in groups:
        for name in group:
            target = output / name
            target.parent.mkdir(parents=True, exist_ok=True)
            copyfile(ROOT / name, target)

    manifest_json = json.dumps(manifest, ensure_ascii=False, indent=2)
    (output / 'assets.json').write_text(manifest_json + '\n', encoding='utf-8')
    (output / 'assets.js').write_text(
        f'window.initialAssets = {manifest_json};\nwindow.assetManifest = "./assets.json";\n',
        encoding='utf-8',
    )


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', nargs='?', type=Path, default=Path('_site'))
    build(parser.parse_args().output)
