// Ellie 1.3.3 | Local demonstration with six approved FAQ entries.
// Run with Node.js. No credentials, network access or customer data required.
"use strict";
const createMatcher = function (kw, entries, products, opts) {
  opts = opts || {};
  var TH = kw.thresholds;
  var EXTRA_STOP = ["whats", "hows", "ive", "youre", "id", "theres", "thats", "lets", "isnt", "doesnt", "ill", "wheres", "whos"];
  var stop = {};
  (kw.stopwords || []).concat(EXTRA_STOP).forEach(function (w) { stop[w] = 1; });
  var syn = {};
  var replacements = (kw.phraseReplacements || []).slice();
  Object.keys(kw.synonyms || {}).forEach(function (canon) {
    kw.synonyms[canon].forEach(function (v) {
      if (v.indexOf(" ") >= 0) replacements.push([v, canon]); else syn[v] = canon;
    });
  });
  replacements.sort(function (a, b) { return b[0].length - a[0].length; });

  function clean(text) {
    return String(text || "").toLowerCase().replace(/[‘’`']/g, "").replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function stem(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + "y";
    if (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
    return w;
  }
  function tokens(text) {
    var s = " " + clean(text) + " ";
    replacements.forEach(function (r) {
      var from = " " + r[0] + " ";
      while (s.indexOf(from) >= 0) s = s.replace(from, " " + r[1] + " ");
    });
    var out = [], seen = {};
    s.trim().split(" ").forEach(function (w) {
      if (!w) return;
      if (syn[w]) w = syn[w];
      if (stop[w]) return;
      w = stem(w);
      if (syn[w]) w = syn[w];
      if (stop[w] || seen[w]) return;
      seen[w] = 1; out.push(w);
    });
    return out;
  }

  /* ---- build the phrase index ---- */
  var items = [];   // {kind:"answer"|"system", id, entry|intent, phrases:[{tokens, text}], require:[...]}
  entries.forEach(function (e) {
    var cfg = (kw.entries || {})[e.id] || {};
    var drop = {};
    (cfg.dropTriggers || []).forEach(function (t) { drop[clean(t)] = 1; });
    var raw = [e.question].concat((e.triggers || []).filter(function (t) { return !drop[clean(t)]; }), cfg.phrases || []);
    items.push({ kind: "answer", id: e.id, entry: e, phrases: toPhrases(raw), require: (cfg.requireAny || []).map(function (w) { return tokens(w)[0]; }).filter(Boolean) });
  });
  (kw.systemIntents || []).forEach(function (it) {
    items.push({ kind: "system", id: it.id, intent: it, phrases: toPhrases(it.phrases), require: [] });
  });
  function toPhrases(list) {
    var seen = {}, out = [];
    list.forEach(function (p) {
      var t = tokens(p), txt = clean(p);
      if (!txt || seen[txt]) return; seen[txt] = 1;
      out.push({ tokens: t, text: txt, words: txt.split(" ") });   // a phrase with no content words can still match word-for-word
    });
    return out;
  }
  var df = {}, N = items.length;
  items.forEach(function (it) {
    var seen = {};
    it.phrases.forEach(function (p) { p.tokens.forEach(function (t) { if (!seen[t]) { seen[t] = 1; df[t] = (df[t] || 0) + 1; } }); });
  });
  var maxIdf = Math.log(1 + N);
  function idf(t) { return df[t] ? Math.log(1 + N / df[t]) : maxIdf; }
  var genericShare = TH.genericShare || 0.12;
  function isGeneric(t) { return !!df[t] && df[t] / N > genericShare; }

  function rawOverlap(qWords, p) {
    var set = {}, shared = 0; qWords.forEach(function (w) { set[w] = 1; });
    p.words.forEach(function (w) { if (set[w]) shared++; });
    return shared / (qWords.length + p.words.length - shared);
  }
  function scorePhrase(qTokens, qSet, qWeight, qText, p, qWords) {
    if (qText === p.text) return 1;
    if (!p.tokens.length || !qTokens.length) return 0;
    var shared = 0, pw = 0, specific = false, count = 0;
    for (var i = 0; i < p.tokens.length; i++) { var w = idf(p.tokens[i]); pw += w; if (qSet[p.tokens[i]]) { shared += w; count++; if (!isGeneric(p.tokens[i])) specific = true; } }
    if (!shared) return 0;
    /* Sharing only very common words ("guide", "business") is not evidence. */
    if (!specific) return 0;
    var phraseCov = shared / pw, queryCov = shared / qWeight;
    var s = 0.62 * phraseCov + 0.38 * queryCov;
    if (p.tokens.length === 1 && qTokens.length > 1) s *= 0.9;   // a lone keyword is weaker evidence than a phrase
    if (count === 1 && p.tokens.length > 1 && qTokens.length > 1) s *= 0.75;   // one word in common between two longer phrasings is weak
    /* Small tie-breaker from the literal wording, so "are the tools free" and "what free tools" can be told apart. */
    return Math.min(0.95 * s + 0.04 * rawOverlap(qWords, p), 0.99);
  }

  /* ---- product names ---- */
  var GENERIC = { guide: 1, bundle: 1, collection: 1, "2027": 1, master: 1 };
  var prodIndex = (products || []).map(function (p) {
    var names = [p.title].concat(p.altTitles || []);
    return {
      product: p,
      names: names.map(function (n) { return tokens(n).filter(function (t) { return !GENERIC[t]; }); }).filter(function (t) { return t.length; }),
      summary: tokens(p.summary || "")
    };
  });
  function searchProducts(text, loose) {
    var q = tokens(text).filter(function (t) { return !GENERIC[t]; });
    if (!q.length) return [];
    var qSet = {}; q.forEach(function (t) { qSet[t] = 1; });
    var hits = [];
    prodIndex.forEach(function (pi) {
      var best = 0;
      pi.names.forEach(function (nt) {
        var sharedTokens = nt.filter(function (t) { return qSet[t]; }), shared = sharedTokens.length;
        if (!shared || sharedTokens.every(isGeneric)) return;
        var titleCov = shared / nt.length, queryCov = shared / q.length;
        var s = loose ? (0.5 * titleCov + 0.5 * queryCov) : Math.min(titleCov, 0.4 + 0.6 * queryCov) * (queryCov >= 0.75 ? 1 : 0.8);
        if (s > best) best = s;
      });
      var via = "title";
      if (loose && best < 0.34) {
        var qs = q.filter(function (t) { return !isGeneric(t); });
        var sShared = qs.filter(function (t) { return pi.summary.indexOf(t) >= 0; }).length;
        if (sShared && sShared / q.length >= 0.5) { var bs = 0.3 + 0.1 * sShared / q.length; if (bs > best) { best = bs; via = "summary"; } }
      }
      if (best > 0) hits.push({ product: pi.product, score: best, via: via });
    });
    hits.sort(function (a, b) { return b.score - a.score || (a.product.title < b.product.title ? -1 : 1); });
    return hits;
  }

  function rank(text) {
    var q = tokens(text), qText = clean(text);
    var qSet = {}, qWeight = 0;
    q.forEach(function (t) { qSet[t] = 1; qWeight += idf(t); });
    var scored = [], qWords = qText ? qText.split(" ") : [];
    if (!qText) return { q: q, scored: scored };
    items.forEach(function (it) {
      if (it.require.length && !it.require.some(function (r) { return qSet[r]; })) return;
      var best = 0;
      for (var i = 0; i < it.phrases.length; i++) { var s = scorePhrase(q, qSet, qWeight, qText, it.phrases[i], qWords); if (s > best) best = s; }
      if (best > 0) scored.push({ item: it, score: best });
    });
    scored.sort(function (a, b) { return b.score - a.score || (a.item.id < b.item.id ? -1 : 1); });
    return { q: q, scored: scored };
  }

  /* Returns one of:
     {type:"system", action, id}            a navigation request ("menu", "start over", ...)
     {type:"product", products:[...]}       the message names a product
     {type:"answer", entry, score}          one approved answer, confidently
     {type:"clarify", candidates:[entry]}   several plausible answers: ask which
     {type:"none"}                          not recognised: use the safe fallback  */
  function matchCore(text) {
    var r = rank(text), top = r.scored[0];
    var prod = searchProducts(text, false);
    var topProd = prod[0];
    if (topProd && topProd.score >= TH.product && (!top || top.score < 1 || top.item.kind !== "system")) {
      var same = prod.filter(function (h) { return h.score >= topProd.score - 0.001; });
      return { type: "product", products: same.slice(0, 3).map(function (h) { return h.product; }), score: topProd.score };
    }
    if (!top || top.score < TH.clarify) return { type: "none", q: r.q };
    /* A word-for-word match with a known phrasing always wins. */
    if (top.score >= 0.995) return top.item.kind === "system" ? { type: "system", action: top.item.intent.action, id: top.item.id, score: 1 } : { type: "answer", entry: top.item.entry, score: 1 };
    /* Ambiguity: everything within tieBand of the best score is treated as a tie. */
    var near = r.scored.filter(function (x) { return x.score >= top.score - (TH.tieBand || 0.04); });
    var nearAnswers = near.filter(function (x) { return x.item.kind === "answer"; });
    var runnerUp = r.scored[near.length];
    var gap = top.score - (runnerUp ? runnerUp.score : 0);
    var strong = top.score >= TH.answer || (top.score >= TH.answerWithMargin && gap >= TH.margin);
    function sys(x) { return { type: "system", action: x.item.intent.action, id: x.item.id, score: x.score }; }
    if (strong) {
      if (near.length === 1) return top.item.kind === "system" ? sys(top) : { type: "answer", entry: top.item.entry, score: top.score };
      /* A tie between one approved answer and navigation requests: give the answer, which carries its own next steps. */
      if (nearAnswers.length === 1) return { type: "answer", entry: nearAnswers[0].item.entry, score: nearAnswers[0].score };
      if (!nearAnswers.length) return sys(top);
      return { type: "clarify", candidates: nearAnswers.slice(0, TH.maxClarifyOptions).map(function (x) { return x.item.entry; }), score: top.score };
    }
    var cands = r.scored.filter(function (x) { return x.item.kind === "answer" && x.score >= TH.clarify && x.score >= top.score - 0.2; })
      .slice(0, TH.maxClarifyOptions).map(function (x) { return x.item.entry; });
    if (!cands.length) return top.item.kind === "system" && top.score >= TH.answerWithMargin ? sys(top) : { type: "none", q: r.q };
    if (cands.length === 1 && top.item.kind === "answer" && top.score >= TH.answerWithMargin) return { type: "answer", entry: cands[0], score: top.score };
    return { type: "clarify", candidates: cands, score: top.score };
  }

  function match(text) {
    var r = matchCore(text);
    if (r.type === "system" || r.type === "product" || (r.score || 0) >= TH.answer) return r;
    /* Not confident about a question: check whether the message is simply describing a product. */
    /* Only a match on a product's NAME counts here. A stray word that happens to appear in a product
       description (for example "weather") must not turn an off-topic message into a recommendation. */
    var hits = searchProducts(text, true).filter(function (h) { return h.via === "title" && h.score >= (TH.productLoose || 0.5); });
    if (!hits.length) return r;
    var best = hits.filter(function (h) { return h.score >= hits[0].score - 0.1; }).slice(0, 4);
    return { type: "product", products: best.map(function (h) { return h.product; }), score: hits[0].score, loose: true };
  }

  return { generic: function () { return Object.keys(df).filter(isGeneric); }, tokens: tokens, clean: clean, rank: rank, match: match, searchProducts: searchProducts };
};


const entries = [
  {
    "id": "PRO-001",
    "question": "What products does Zayis sell?",
    "answer": "Zayis offers practical digital guides, bundles, and master collections to help you plan and carry out business and creative projects. What are you trying to accomplish?"
  },
  {
    "id": "PRI-014",
    "question": "How much is a business dashboard?",
    "answer": "Dashboard pricing depends on data sources, complexity, and delivery requirements. Zayis can discuss a scoped project after reviewing your needs."
  },
  {
    "id": "FRE-005",
    "question": "Can I try a dashboard before contacting Zayis?",
    "answer": "Yes. Explore the sample dashboard on our site. It uses illustrative data from a fictional business."
  },
  {
    "id": "BUS-003",
    "question": "What is a business dashboard?",
    "answer": "A Zayis business dashboard turns data into clearer, actionable insights. Dashboards may include multiple pages for metrics, performance, and trends, depending on your needs."
  },
  {
    "id": "ABO-010",
    "question": "Are you a human?",
    "answer": "No. I am Ellie, a scripted website assistant that helps you navigate approved Zayis information and resources."
  },
  {
    "id": "ORD-012",
    "question": "Can you find my order?",
    "answer": "I cannot access order records or payment details. Contact Zayis support using your order number and checkout email."
  }
];
const rules = {
  "thresholds": {
    "_about": "answer: score needed to answer outright. answerWithMargin + margin: lower score accepted when clearly ahead of the runner-up. clarify: below 'answer' but above this, Ellie asks which question was meant. Below 'clarify', Ellie uses the V1.3 fallback wording. tieBand: answers scoring within this distance of the best one count as a tie, and Ellie asks which was meant. genericShare: a word used by more than this share of all answers (for example 'guide') is too common to justify an answer on its own.",
    "answer": 0.74,
    "answerWithMargin": 0.56,
    "margin": 0.14,
    "clarify": 0.45,
    "maxClarifyOptions": 3,
    "product": 0.8,
    "tieBand": 0.04,
    "genericShare": 0.12,
    "productLoose": 0.4
  },
  "stopwords": [
    "a",
    "an",
    "the",
    "is",
    "are",
    "am",
    "was",
    "be",
    "do",
    "does",
    "did",
    "you",
    "your",
    "yours",
    "i",
    "im",
    "my",
    "me",
    "we",
    "our",
    "us",
    "to",
    "of",
    "for",
    "can",
    "could",
    "would",
    "will",
    "should",
    "have",
    "has",
    "had",
    "it",
    "its",
    "this",
    "that",
    "these",
    "those",
    "there",
    "any",
    "some",
    "and",
    "or",
    "in",
    "on",
    "at",
    "with",
    "about",
    "from",
    "by",
    "as",
    "if",
    "so",
    "please",
    "hi",
    "hello",
    "hey",
    "just",
    "really",
    "want",
    "need",
    "like",
    "get",
    "got",
    "know",
    "tell",
    "show",
    "give",
    "zayi",
    "zayis",
    "what",
    "which",
    "who",
    "whom",
    "how",
    "when",
    "where",
    "why",
    "also",
    "too",
    "than",
    "then",
    "them",
    "they",
    "he",
    "she",
    "something",
    "anything",
    "thing",
    "things",
    "one",
    "s",
    "t",
    "ellie",
    "been",
    "not",
    "no",
    "yes",
    "help",
    "use",
    "using",
    "used",
    "stuff",
    "okay",
    "ok"
  ],
  "entries": {
    "PRO-001": {
      "phrases": [
        "what do you sell",
        "what does zayis offer",
        "what products do you have",
        "what kind of guides do you sell",
        "tell me about your products",
        "what guides do you have",
        "what guides do you offer",
        "show me your guides"
      ]
    },
    "PRI-014": {
      "phrases": [
        "how much is a dashboard",
        "dashboard pricing",
        "cost of a business dashboard",
        "price for a custom dashboard",
        "dashboard quote"
      ]
    },
    "FRE-005": {
      "phrases": [
        "try a dashboard",
        "dashboard demo",
        "sample dashboard",
        "see an example dashboard",
        "demo dashboard",
        "can i see a dashboard example"
      ]
    },
    "BUS-003": {
      "phrases": [
        "what is a business dashboard",
        "explain dashboards",
        "what does a dashboard do",
        "business dashboard service",
        "tell me about dashboards"
      ]
    },
    "ABO-010": {
      "phrases": [
        "are you a human",
        "are you a bot",
        "are you ai",
        "is this a real person",
        "am i talking to a robot",
        "are you chatgpt",
        "are you a chatbot",
        "who am i talking to",
        "who are you",
        "what are you"
      ]
    },
    "ORD-012": {
      "phrases": [
        "can you find my order",
        "look up my order",
        "order status",
        "check my order",
        "track my order",
        "find my purchase"
      ]
    }
  }
};
const matcher = createMatcher(rules, entries, []);
for (const question of process.argv.length > 2 ? [process.argv.slice(2).join(" ")] : ["How much is a business dashboard?", "Can you find my order?", "What is the weather?"]) {
  const result = matcher.match(question);
  console.log(question);
  console.log(result.type === "answer" ? result.entry.answer : "Please clarify your question or ask for human support.");
}
