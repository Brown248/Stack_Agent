# HTML report format

The report is a single HTML file written to the OS temp folder. Two scripts come from jsDelivr: the Tailwind CSS v4 browser build (`@tailwindcss/browser@4`; 4.3.5 was the newest release on 2026-11-27) and Mermaid 12 (`mermaid@12`; 12.3.0 on the same date). Pin the major version only, so the page picks up fixes. With no network the page renders unstyled and the diagrams stay as source text, so the end of this file has a version with no scripts.

Tailwind's own docs say the browser build is for development and not for production. A report that is thrown away after reading is that kind of use. Do not load `https://cdn.tailwindcss.com`: it still serves Tailwind v3 (3.4.17), and the v4 class names below do not all exist there.

Draw graphs (who calls whom, what depends on what, a sequence of requests) with Mermaid. Draw shapes Mermaid handles poorly, such as interface-versus-implementation size or stacked layers, with plain divs or a small inline SVG. A report with only one kind of picture reads like a template; vary it per candidate.

## Page skeleton

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{repo}}: deepening candidates, {{date}}</title>
  <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
  <style type="text/tailwindcss">
    @theme {
      --color-ink: #1c1917;
      --color-paper: #fafaf9;
      --color-accent: #4338ca;
      --color-leak: #b91c1c;
      --color-warn: #b45309;
    }
  </style>
  <style>
    /* What utility classes cannot express. Plain values: Tailwind emits a theme
       variable only when some class uses it. */
    .seam-line { border-left: 2px dashed #1c1917; }
    .leak-edge { color: #b91c1c; font-weight: 600; }
    .deep-box { border: 4px solid #1c1917; }
  </style>
  <script type="module">
    import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@12/dist/mermaid.esm.min.mjs";
    mermaid.initialize({ startOnLoad: true, securityLevel: "strict", theme: "base" });
  </script>
</head>
<body class="bg-paper text-ink antialiased">
  <div class="mx-auto max-w-4xl px-4 py-10 sm:px-8">
    <header class="mb-10 border-b pb-6"><!-- repo, date, legend --></header>
    <div id="cards" class="grid gap-8"><!-- one <article> per candidate --></div>
    <aside id="pick-first" class="mt-12"><!-- top recommendation --></aside>
  </div>
</body>
</html>
```

Keep `securityLevel: "strict"`: Mermaid then refuses HTML inside labels and disables click handlers. Loosen it only for a label you typed yourself, never for a name taken from an issue, a commit message, or a file. Escape every path, identifier, and snippet before it goes into the page (`&`, `<`, `>`, `"`).

## Header

The repo, the date, the area scanned, and a legend in one line: plain border = module, dashed line = seam, red label = leak, heavy border = deep module. Then the cards. No preamble.

## One card per candidate

Each candidate is one `<article>`. The picture should explain the problem before the text does; the text uses `module-design` words only.

- **Title**: the change, stated as an action ("Fold rate lookup into the Rental pricing module").
- **Badges**: strength (`Strong` in the accent color, `Worth exploring` in amber, `Speculative` in grey) and the dependency kind (`in-process`, `local-substitutable`, `ports & adapters`, `mock`).
- **Files**: monospace list, each path one that exists.
- **Before and after**: two pictures in a two-column grid (`grid sm:grid-cols-2 gap-4`), stacking on narrow screens.
- **Problem** and **Change**: one sentence each.
- **Wins**: a few short bullets naming locality, leverage, or what tests gain.
- **ADR note**: when a decision record is involved, a single line in an amber-bordered box.

A picture that needs a paragraph of explanation is the wrong picture. Draw a different one.

## Picture types

Choose per candidate.

**Call graph (Mermaid).** Shows a request bouncing through many small modules. Mark the leaking edge with a dotted arrow and a red class.

```html
<figure class="rounded border bg-white p-3">
  <pre class="mermaid">
    flowchart TD
      R[ReturnController] --> I[InspectTool]
      I --> F[FeeCalculator]
      F -. reads rates .-> P[(PricingTable)]
      classDef leak stroke:#b91c1c,stroke-width:2px
      class F,P leak
  </pre>
  <figcaption class="mt-2 text-xs text-stone-500">before</figcaption>
</figure>
```

A sequence diagram works when the point is the number of hops, for example four requests that become one.

**Size bars (divs).** Two bars per module: interface height and implementation height. A shallow module has bars of nearly equal height; a deep one has a short interface bar over a tall implementation bar.

**Layer stack (divs).** One horizontal band per layer a call passes through. Before: many thin bands that each forward the call. After: one thick band that does the work.

**Nested boxes (divs or SVG).** Before: a tree of separate boxes. After: one heavy-bordered box with the former parts drawn faint inside it.

## Look

- Reads like a printed design note, not a monitoring screen: plenty of white space, one accent color, red only for leaks, amber only for warnings.
- Keep each picture short enough (about 300px) that before and after sit next to each other on a laptop screen.
- Label modules in small capitals (`text-xs uppercase tracking-wide`) so the pictures read as diagrams rather than as UI.
- No scripts other than the two above. The page is for reading; it needs no buttons or state.

## Top recommendation

A single wider card at the end: the candidate to start with, one sentence on why it goes first, and an anchor link back to its card.

## Wording

Short, plain sentences in `module-design` terms.

- **Say:** module, interface, implementation, depth, deep, shallow, seam, adapter, leverage, locality.
- **Do not substitute:** "component" or "service" for module, "API" or "signature" for interface, "boundary" for seam, "layer" or "wrapper" for a module.

Sentences in the right register:

- "The Rental pricing module is shallow: callers pass in every rate it needs."
- "Late-fee rules leak out of the seam into the return controller."
- "One adapter today; a second (a fake rate source for tests) would make this seam real."

State each win so a reader can check it: "locality: a change to late fees touches one module", "leverage: three callers share one interface". Phrases such as "cleaner" or "more maintainable" give the reader nothing to check, so leave them out, along with hedges and warm-up sentences.

## Version without scripts

Use this when jsDelivr cannot be reached or the user asks for no external scripts. Write plain HTML with one inline `<style>` block and no `<script>`. Keep every card field, show badges as colored `<span>` text, and keep the top recommendation. Swap each picture for one of:

- A two-column `<table>`: before on the left and after on the right, each a nested `<ul>` of modules, with the leaking call marked `LEAK`.
- A `<pre>` sketch:

```
before                         after
ReturnController               [ Rental pricing        ]
  -> InspectTool               [  inspection, fees,    ]
    -> FeeCalculator           [  rate lookup inside   ]
       ~~leak~~> PricingTable
```

Add one line to the header saying the pictures are plain text because the scripts could not be loaded.
