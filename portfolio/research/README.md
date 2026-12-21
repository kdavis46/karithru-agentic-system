# AI-assisted research | From postings to a review queue

I use this workflow to compare job opportunities across repeated research batches. Listings can appear on multiple sites, disappear between searches or leave pay and location unclear. Rechecking every listing by hand makes it easy to miss those differences.

**The AI work** is finding postings, extracting requirements from unstructured descriptions and flagging unsupported claims. I review the source links and decide what to pursue. The public demo uses fictional employers and a simplified export to keep personal records private.

## One-minute walkthrough

A previous batch already contains Harbor A10. The next batch includes the same job, two copies of Bay B20, a closed role and a posting with no location.

| Input | Review decision | Reason |
| --- | --- | --- |
| Bay B20, open, US remote | Review | Salary stays unlisted |
| Harbor A10, open | Exclude | Already seen in a previous batch |
| Bay B21, closed | Exclude | No longer accepting applications |
| Elm E10, open | Verify manually | Work location missing |
| Bay B20, repeated | Exclude | Duplicate in this batch |

[View the CSV](example.csv) · [Inspect the Python replay](review.py)

Run `python3 review.py` from this folder. The script replays the checks on five sample records and asserts the expected decisions. It works offline. The live search and language-model step are separate.

## Reusable agent instructions

> Use the supplied role criteria and previously reviewed records. Find the employer's original posting for each candidate. Extract employer, requisition ID, title, location, remote restrictions, posted compensation, source URL and status. Include evidence for any mandatory qualification. Keep unknowns explicit. Compare employer and requisition ID against previous results and this batch. Flag uncertain matches for manual review. Return a structured table and explain exclusions. Stop before contacting anyone or submitting anything.

## Quality review

Open the original link, confirm eligibility and compare mandatory requirements with the source text. Record the review date because a posting can change after extraction. Keep excluded identifiers for the next batch. For a live deployment, measure duplicate rate, incorrect extractions and time spent reviewing each batch.
