"""Build site/src/data/paper.json from the paper repository.

Usage: python3 -I site/scripts/extract-paper.py PATH/TO/codemode-quiet-faults

Reads the paper's harness (seeded world, tasks, faults) and its recorded runs,
and writes the small JSON file the site ships. Run it again when the paper's
results change; the output is committed so the site build needs no Python.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

paper = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(paper / "harness"))
import world  # noqa: E402

out = Path(__file__).resolve().parent.parent / "src" / "data" / "paper.json"
commit = subprocess.run(["git", "-C", str(paper), "rev-parse", "--short", "HEAD"],
                        capture_output=True, text=True).stdout.strip()


def load(rel):
    return [json.loads(line) for line in open(paper / rel)]


def pair(rows, case):
    picked = {}
    for arm in ("code", "code_attrdigest"):
        r = next(x for x in rows if x["case"] == case and x["arm"] == arm)
        picked[arm] = {k: r[k] for k in ("model", "arm", "case", "outcome", "final", "turns", "transcript")}
    return picked


def flagged(rows, model, arm):
    faulty = [r for r in rows if r["model"] == model and r["arm"] == arm and r["fault"] is not None]
    return {"flagged": sum(r["outcome"] == "flagged" for r in faulty), "of": len(faulty)}


r2a = load("results/round2/r2A-gemma4_e4b.jsonl")
r2b_g = load("results/round2/r2B-gemma4_e4b.jsonl")
r2b_q = load("results/round2/r2B-qwen3_4b.jsonl")
r2d_q = load("results/round2/phase-d/r2D-qwen3_4b.jsonl")

w = world.build_world(7)
data = {
    "source": {"repo": "shubhamcodess/codemode-quiet-faults", "commit": commit},
    "page_size": world.PAGE,
    "schemas": world.SCHEMAS,
    "world": w,
    "tasks": world.TASKS,
    "faults": world.FAULTS,
    "truth": world._truth(w),
    "tool_doc": world.TOOL_DOC,
    "results": [
        {"model": "gemma4:e4b", "plain": flagged(r2b_g, "gemma4:e4b", "code"),
         "safe": flagged(r2b_g, "gemma4:e4b", "code_safedigest"),
         "attributed": flagged(r2a, "gemma4:e4b", "code_attrdigest")},
        {"model": "qwen3:4b", "plain": flagged(r2b_q, "qwen3:4b", "code"),
         "safe": flagged(r2b_q, "qwen3:4b", "code_safedigest"),
         "attributed": flagged(r2d_q, "qwen3:4b", "code_attrdigest")},
    ],
    "recorded": {c: pair(r2d_q, c) for c in ("s7-t7-trunc", "s7-t2-empty", "s7-t5-dup", "s7-t6-rename", "s7-t5-null", "s7-t8-unit")},
}
# Tracebacks in the transcripts name a path on the author's machine; keep only the file name.
for p in data["recorded"].values():
    for run in p.values():
        for m in run["transcript"]:
            m["content"] = re.sub(r'File "[^"]*/(harness/[^"]+)"', r'File "\1"', m["content"])

out.write_text(json.dumps(data, indent=1) + "\n")

# Pages the Python harness serves under each fault, so test/world.test.ts can
# check the JavaScript port against them.
FIXTURE_FAULTS = [None, {"type": "trunc", "tool": "list_invoices"}, {"type": "empty", "tool": "list_invoices"},
                  {"type": "dup", "tool": "list_invoices"},
                  {"type": "rename", "tool": "list_invoices", "field": "amount", "new": "amount_due"},
                  {"type": "null", "tool": "list_invoices", "field": "amount"},
                  {"type": "unit", "tool": "list_invoices"}, {"type": "scale", "tool": "list_invoices"},
                  {"type": "trunc", "tool": "list_products"}, {"type": "dup", "tool": "list_tickets"},
                  {"type": "rename", "tool": "list_tickets", "field": "priority", "new": "prio"}]
pages = []
for f in FIXTURE_FAULTS:
    tools = world.make_tools(w, f)
    for name, args in (("list_invoices", {"status": "unpaid"}), ("list_invoices", {}),
                       ("list_products", {}), ("list_tickets", {"status": "open"}), ("list_customers", {})):
        for pg in (1, 2, 3, 4):
            pages.append({"fault": f, "tool": name, "args": {**args, "page": pg},
                          "response": tools[name](**args, page=pg)})
fx = Path(__file__).resolve().parent.parent / "test" / "fixtures" / "world-pages.json"
fx.parent.mkdir(parents=True, exist_ok=True)
fx.write_text(json.dumps(pages) + "\n")
print(fx, len(pages), "pages")
print(out, out.stat().st_size, "bytes; source commit", commit)
for r in data["results"]:
    print(r)
for c, p in data["recorded"].items():
    print(c, p["code"]["outcome"], "->", p["code_attrdigest"]["outcome"])
