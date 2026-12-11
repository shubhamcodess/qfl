"""Check spec/fixtures-attributed.json against the paper's Python attributed digest.

Usage:
    python3 spec/reference/compare_attributed.py PATH/TO/codemode-quiet-faults/harness

For every fixture marked "python_reference": true, this replays the recorded calls
through the paper's AttrGuard (harness/guard_attr.py) and compares its digest with
"expected_digest". qfl adds one line the paper's guard does not print (the TOOL rerun
note, SPEC.md §3.2); it is removed before comparing. Exits non-zero on a mismatch.
"""
import json
import pathlib
import sys

RERUN_NOTE = "Running the same calls again will not change the TOOL lines above."


def main(harness: str) -> int:
    sys.path.insert(0, harness)
    import world  # noqa: E402  (the paper's harness)
    import guard
    import guard_attr

    here = pathlib.Path(__file__).resolve().parents[1]
    fixtures = json.loads((here / "fixtures-attributed.json").read_text(encoding="utf-8"))
    failures = 0
    checked = 0
    for fx in fixtures:
        if not fx.get("python_reference"):
            continue
        world.SCHEMAS.clear()
        for name, schema in fx["schema"].items():
            world.SCHEMAS[name] = {"id": schema.get("id", "id"), "filters": schema.get("filters", []),
                                   "fields": schema.get("fields", {})}
        guard.SCHEMAS = guard_attr.SCHEMAS = world.SCHEMAS
        queues = {}
        for c in fx["calls"]:
            queues.setdefault(c["tool"], []).append(c["response"])

        def make(q):
            def tool(page=1, status=None):  # the fixtures use these two arguments
                return q.pop(0)
            return tool

        g = guard_attr.AttrGuard({name: make(q) for name, q in queues.items()})
        for c in fx["calls"]:
            g.tools[c["tool"]](**c["args"])
        expected = "\n".join(l for l in fx["expected_digest"].split("\n") if l != RERUN_NOTE)
        checked += 1
        if g.digest() != expected:
            failures += 1
            print(f"MISMATCH {fx['name']}\n--- paper\n{g.digest()}\n--- qfl\n{expected}\n")
    print(f"{checked - failures}/{checked} attributed fixtures match the paper's guard_attr.py")
    return 1 if failures else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
