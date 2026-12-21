"""Replay the review stage of a research workflow with fictional agent output."""
import csv
import sys

previous = {("Harbor", "A10")}
# Synthetic examples only. The second record repeats a prior batch.
rows = [
    ("Bay", "B20", "Operations Analyst", "Remote US", "", "open"),
    ("Harbor", "A10", "Analyst", "Atlanta", "65000", "open"),
    ("Bay", "B21", "Risk Analyst", "Atlanta", "71000", "closed"),
    ("Elm", "E10", "Data Analyst", "", "72000", "open"),
    ("Bay", "B20", "Operations Analyst", "Remote US", "", "open"),
]

def review(records, prior):
    seen = set(prior)
    for company, ref, title, location, salary, status in records:
        key = company, ref
        if status == "closed":
            decision = "exclude closed"
        elif not all((company, ref, title, location)) or status != "open":
            decision = "verify manually"
        elif key in seen:
            decision = "exclude duplicate"
        else:
            decision = "review"
            seen.add(key)
        yield company, ref, title, location, salary or "unlisted", decision

if __name__ == "__main__":
    output = list(review(rows, previous))
    assert [row[-1] for row in output] == [
        "review", "exclude duplicate", "exclude closed", "verify manually", "exclude duplicate"
    ]
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["company", "ref", "title", "location", "salary", "decision"])
    writer.writerows(output)
