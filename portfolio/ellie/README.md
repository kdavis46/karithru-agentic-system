# Ellie | Customer inquiry routing

Ellie helps visitors choose a resource, understand a service or reach support. The full Zayis v1.3.3 prototype uses 112 scripted answers and a catalog of 73 products. This compact demo uses the original local matching function with six approved FAQ entries and a reduced keyword configuration.

## Try three questions

Run `node demo.js` from this folder or [inspect the code](demo.js). No installation beyond Node.js is needed.

| Visitor asks | Response behavior |
| --- | --- |
| How much is a business dashboard? | Explains what determines scope and price without quoting a fixed fee |
| Can you find my order? | Explains that order records are inaccessible and directs the visitor to support |
| What is the weather? | Requests clarification or suggests human help |

Try `node demo.js "Can I try a dashboard before contacting Zayis?"` to test another approved entry.

## Design choices

The matcher normalizes text, scores words and phrases, and checks confidence before selecting an answer. The demo sends uncertain matches to a fallback. The smaller answer set can change ranking relative to the full site.

The demo runs locally with no generative model, customer records, outbound forms or API calls. The broader prototype also includes product discovery and inquiry intake. A support referral in this example does not create a ticket.
