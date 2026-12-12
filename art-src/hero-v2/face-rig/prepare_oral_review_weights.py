"""Explicit numerical-candidate bridge into H05 attach_fitted_oral.

Disposable Blender review ONLY; not artist-authored weights or export input.
Reference replay must be fetched by its exact Git blob SHA (see REFERENCE).
Do not run on another identity, another source stage or an arbitrary fit.
"""
import argparse
import json
import math
from pathlib import Path
from attach_fitted_eyes import BASE, git, parse_obj, sha
from review_oral_pose import load_candidate, PIN

REFERENCE = '2b578282e8cc616a4884a297d392d73d4f90669b'
RECIPE = 'c627aa4e1985f0dc46a69ebfc733bb2e22e24491'
# Raw decimetres: permit float/text serialization noise, not another sculpt.
SOURCE_TOL_DM = 2e-7
FIT_TOL_DM = 2e-7


def compare(actual, expected, tolerance, label):
    if len(actual) != len(expected):
        raise ValueError(label+' count mismatch')
    worst = 0.
    for i,(a,b) in enumerate(zip(actual,expected)):
        if len(a) != 3 or len(b) != 3 or not all(map(math.isfinite,(*a,*b))):
            raise ValueError(label+' invalid coordinate at '+str(i))
        e = math.dist(a,b)
        worst = max(worst,e)
        if e > tolerance:
            raise ValueError(label+' coordinate mismatch at '+str(i))
    return worst


def prepare_review_weights(stage_dir, fit_dir, reference_path, output,
                           *, explicit_review=False):
    if explicit_review is not True:
        raise ValueError('explicit disposable-scene review opt-in required')
    stage_dir,fit_dir,output = map(Path,(stage_dir,fit_dir,output))
    reference = Path(reference_path).read_bytes()
    if git(reference) != REFERENCE:
        raise ValueError('coordinate replay blob pin mismatch')
    ref = json.loads(reference)
    if ref['recipeCommit'] != RECIPE or ref['base'] != BASE:
        raise ValueError('starter recipe mismatch')
    source = (stage_dir/'joined-source.obj').read_bytes()
    stage = json.loads((stage_dir/'receipt.json').read_text())
    fit = json.loads((fit_dir/'receipt.json').read_text())
    digest = sha(source)
    if (stage['baseGitBlob'] != BASE or stage['sourceSha256'] != digest
            or stage['sourceVertices'] != 19158 or stage['bodyIds'] != 13380
            or stage['sourceIdAttribute'] != 'source_id'
            or stage['sourceIdBase'] != 0 or fit['inputSha256'] != digest):
        raise ValueError('authoritative stage/fit receipt mismatch')
    coords,_,_ = parse_obj(source)
    if len(coords) != 19158:
        raise ValueError('full source-order positions required')
    errors = {'source':compare(coords,ref['positions'],SOURCE_TOL_DM,'source')}
    _,candidate = load_candidate()
    result = {'status':'NUMERICAL_CANDIDATE_DISPOSABLE_REVIEW_ONLY',
              'sourceSha256':digest,'referenceBlob':REFERENCE,
              'correctiveBlob':PIN,'recipeCommit':RECIPE}
    for name,key in [('teeth','gumJaw'),('tongue','tongueJaw')]:
        raw = (fit_dir/(name+'.obj')).read_bytes()
        digest = sha(raw)
        if fit['hashes'][name+'.obj'] != digest:
            raise ValueError('fit asset digest mismatch: '+name)
        actual,_,faces = parse_obj(raw)
        expected,expected_faces,weights,keys = candidate[name]
        if faces != expected_faces:
            raise ValueError('fit topology mismatch: '+name)
        errors[name] = compare(actual,expected,FIT_TOL_DM,name)
        # Every non-neutral key covers tissue IDs only; rigid dental weights
        # are independently supplied by attach_fitted_oral's component map.
        tissue_ids = sorted(keys[.25])
        result[key] = {str(i):weights[i] for i in tissue_ids}
        result[name+'Sha256'] = digest
    if len(result['gumJaw']) != 1852 or len(result['tongueJaw']) != 226:
        raise ValueError('incomplete candidate tissue coverage')
    result['maxCoordinateDifferenceDm'] = errors
    # No overwrite of artist weights, even when the caller picks their path.
    with output.open('x',encoding='utf-8') as f:
        json.dump(result,f,indent=2,allow_nan=False)
        f.write('\n')
    return result


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('stage_dir')
    p.add_argument('fit_dir')
    p.add_argument('pinned_reference_json')
    p.add_argument('new_output_json')
    p.add_argument('--disposable-review',action='store_true')
    a = p.parse_args()
    result = prepare_review_weights(a.stage_dir,a.fit_dir,a.pinned_reference_json,
                                    a.new_output_json,
                                    explicit_review=a.disposable_review)
    print(json.dumps({'status':result['status'],
                      'gumCount':len(result['gumJaw']),
                      'tongueCount':len(result['tongueJaw']),
                      'maxCoordinateDifferenceDm':result['maxCoordinateDifferenceDm']}))
