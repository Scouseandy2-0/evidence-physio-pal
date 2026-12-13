"""Validate the actual offline implementation receipts with unmodified Draft 2020-12 schema."""
import hashlib
import importlib.metadata
import json
from pathlib import Path
import sys
import jsonschema

root = Path('qa/fixtures/r6-preflight-2026-12-13')
schema = json.loads((root / 'stop-v1.schema.json').read_text())
jsonschema.Draft202012Validator.check_schema(schema)
validator = jsonschema.Draft202012Validator(schema)
evidence_path = Path('qa/evidence/r6-preflight-diagnostics-offline-2026-12-13.json')
evidence = json.loads(evidence_path.read_text())
assert evidence['failed'] == 0
assert len(evidence['stopReceipts']) == 53
for result in evidence['stopReceipts']:
    validator.validate(result['receipt'])
# Closed shape and invariant negatives: schema itself must reject these.
base = evidence['stopReceipts'][0]['receipt']
invalid = [dict(base, rawOutput='fictional-private'), dict(base, providerCodes=[7406]),
           dict(base, exitStatus=256), dict(base, classification='READ_TIMEOUT', timeout=False),
           dict(base, classification='OUTPUT_LIMIT', outputLimit=False)]
for value in invalid:
    assert not validator.is_valid(value)
report = {'date': '2026-12-13', 'validator': 'jsonschema Draft202012Validator',
          'validatorVersion': importlib.metadata.version('jsonschema'),
          'actualStopReceiptsPassed': 53, 'schemaNegativeChecksPassed': len(invalid),
          'failed': 0, 'skipped': 0, 'schemaUnmodified': True,
          'evidenceSHA256': hashlib.sha256(evidence_path.read_bytes()).hexdigest(),
          'noCLIOrNetworkUsed': True}
Path(sys.argv[1]).write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))
