"""Refresh the marked sections of the standalone game. Needs Python 3 only."""
from base64 import b64encode
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[1]
game = root / 'meridian.html'
source = root / 'features'
html = game.read_text()
original = html
# Play the supplied master directly from the game. Keep the tour out of
# the looping score list so its playback clock can drive the camera.
start, end = '<audio id="tourScore" preload="none" src="data:audio/mpeg;base64,', '"></audio>'
assert html.count(start) == 1
before, after = html.split(start)
track = root / 'music' / '25-Emerald-Canopy-Skyward.mp3'
html = before + start + b64encode(track.read_bytes()).decode('ascii') + end + after.split(end, 1)[1]
# Keep the offline player self-contained. Do not retain an extra copy of
# the looping game soundtrack. The timed cinematic tour has its own audio.
start, end = '<!-- Meridian music begin -->', '<!-- Meridian music end -->'
assert html.count(start) == html.count(end) == 1
tracks = []
for title in ['Cosmic_Loneliness', 'Cosmic_Threshold', 'Echoes_of_Orbit', 'Empty_Orbit',
              'Signal_Decay', 'Stellar_Horizon', 'Stellar_Solitude', 'Hyperdrive_Grand_Prix']:
    files = list((root / 'music').glob(title + '_*.mp3'))
    if len(files) != 1:
        sys.exit(f'Expected one music/{title}_*.mp3, found {len(files)}')
    encoded = b64encode(files[0].read_bytes()).decode('ascii')
    tracks.append(f'<script type="audio/mpeg" id="cue-{title}">{encoded}</script>')
html = html.split(start)[0] + '\n'.join([start, *tracks, end]) + html.split(end)[1]
# Include the small atlas camera plans in the standalone file. Existing
# external walks keep their file picker for editing and playback.
start, end = '/* Meridian shots begin */', '/* Meridian shots end */'
assert html.count(start) == html.count(end) == 1
plans = (root / 'tools' / 'shots' / f'{biome}-{view}.json'
         for biome in ('forest', 'jungle', 'snow', 'swamp')
         for view in ('ground', 'vista'))
shots = {p.stem: json.loads(p.read_text()) for p in plans}
encoded = json.dumps(shots, separators=(',', ':'), allow_nan=False).replace('<', '\\u003c')
html = html.split(start)[0] + start + encoded + end + html.split(end)[1]
for section, files in [('styles', sorted(source.glob('*.css'))),
                       ('systems', [source / 'core.js'] + sorted(p for p in source.glob('*.js') if p.name != 'core.js'))]:
    start = '/* Meridian ' + section + ' begin */'
    end = '/* Meridian ' + section + ' end */'
    assert html.count(start) == html.count(end) == 1
    body = ''.join('\n// ' + p.name + '\n' + p.read_text().rstrip() + '\n' if p.suffix == '.js'
                   else '\n' + p.read_text() for p in files)
    assert '</script' not in body.lower() and '</style' not in body.lower()
    html = html.split(start)[0] + start + body + end + html.split(end)[1]
if '--check' in sys.argv:
    if html != original:
        sys.exit('Run python3 tools/pack.py to refresh meridian.html')
elif html != original:
    game.write_text(html)
