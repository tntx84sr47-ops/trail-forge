"""Evaluate the three #1383 receipts; exit 1 for growth, 2 for invalid evidence."""
import argparse
import json
import sys
import zipfile
from pathlib import Path

MODES = ('idle-control', 'quality-only', 'appearance-only')
FIELDS = ('geometries', 'textures')


def load(source, mode):
    name = 'world-resource-isolation/' + mode + '.json'
    if source.is_file():
        with zipfile.ZipFile(source) as archive:
            return json.loads(archive.read(name))
    return json.loads((source / name).read_text())


def evaluate(source, tolerance):
    results = {}
    for mode in MODES:
        receipt = load(source, mode)
        if receipt['mode'] != mode or receipt['errors']:
            raise ValueError('invalid receipt or browser errors: ' + mode)
        rows = receipt['samples']
        expected = ['initial-high'] + [f'{phase}-{i}' for i in range(1, 5) for phase in ('intermediate', 'restored')]
        if [row['label'] for row in rows] != expected:
            raise ValueError('missing or unordered states: ' + mode)
        first = rows[0]['states'][0]
        restored = []
        for row in rows:
            states = row['states']
            if len(states) != 3:
                raise ValueError('expected three observations: ' + mode)
            for state in states:
                if state['heroArt'] != 0 or state['map'] != first['map'] or state['gear'] != first['gear']:
                    raise ValueError('unmatched scenario: ' + mode)
                for field in FIELDS:
                    if type(state[field]) is not int or state[field] < 0:
                        raise ValueError('invalid counter: ' + field)
                if row['label'].startswith('restored') and (state['quality'] != 'high' or state['look'] != first['look'] or state['heroMeshes'] != first['heroMeshes']):
                    raise ValueError('unmatched restored state: ' + mode)
            if row['label'].startswith('restored'):
                restored.append(states)
        metrics = {}
        for field in FIELDS:
            # Cycle 1 warms caches. Compare all observations thereafter, not just the final sample.
            reference = max(s[field] for s in restored[0])
            peak = max(s[field] for group in restored[1:] for s in group)
            drift = peak - reference
            metrics[field] = {'restored_last_samples': [g[-1][field] for g in restored], 'warmup_max': reference, 'subsequent_max': peak, 'drift': drift, 'pass': drift <= tolerance}
        results[mode] = metrics
    return {'pass': all(m['pass'] for r in results.values() for m in r.values()), 'tolerance': tolerance, 'results': results, 'limits': 'Proposed count-only gate after first restore; not memory bytes, exact ownership, or device performance.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='artifact zip or test-results directory')
    parser.add_argument('--tolerance', type=int, default=8)
    args = parser.parse_args()
    try:
        if args.tolerance < 0:
            raise ValueError('negative tolerance')
        result = evaluate(args.source, args.tolerance)
    except (ValueError, KeyError, TypeError, IndexError, OSError, zipfile.BadZipFile) as exc:
        print(json.dumps({'pass': False, 'invalid_evidence': str(exc)}))
        sys.exit(2)
    print(json.dumps(result, indent=2))
    sys.exit(0 if result['pass'] else 1)
