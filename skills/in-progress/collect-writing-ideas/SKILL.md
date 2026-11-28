---
name: collect-writing-ideas
description: Use when the user wants to explore what to write by mining raw fragments into one document, with no structure yet. Use for "collect ideas for a post", "help me find what to write", "ช่วยหาประเด็นที่จะเขียน".
---

# Collect writing fragments before choosing a shape

Writers often outline too early. They fix a structure while they still do not know what they have to say, and the piece comes out thin. This skill does the earlier job: it widens what could be written. It grills the user about their subject and saves what comes up as loose fragments in one file. It does not outline, order, or draft. Choosing a structure is a later job for the user or another skill.

Call the Skill tool with `challenge-plan` first, and follow it: ask a full round of numbered questions with a recommended answer on each, and wait. Here the questions aim to draw out things worth keeping, not to settle a plan. If the subject needs facts you do not hold, call the Skill tool with `source-research` and keep what it finds apart from the user's own words.

## 1. Pick the file

Use the path the user gave. If none was given, ask once where to save the document, and use that file for the session. Read it first if it exists.

Start collecting with the request that opened the session; it often holds a line worth saving.

On the first write, put one H1 with a working title at the top. Nothing else: no metadata, no table of contents, no date. The title may change later.

## 2. Know what counts as a fragment

A fragment is any text that might survive into the final piece. The author must be able to tell what it means. It need not define its terms or make sense to a stranger. The test is whether it is good writing, not whether it is a complete argument.

Fragments can be:

- a sharp sentence with no home yet
- a claim and a one-line reason
- a small story or example: an incident, a piece of code, an imagined case, a comparison
- a half-thought, such as "X feels like Y, work out why"
- a quote, a line of dialogue, an overheard remark
- a group of related observations
- a complaint, a confession, a punchline
- a **leading word**: a short metaphor or coined term that the whole piece can hang on, the way "tracer bullets" or "fog of war" names a pattern

The leading word is the most useful one to find. The right name shapes the structure, the transitions and the title later. When the talk keeps returning to one idea, push the user to coin a word for it.

Take fragments from both sides of the conversation, yours as well as the user's.

## 3. Append as you go

Format:

```markdown
# Working title

A first fragment. It may run to several paragraphs, include lists or code,
or take whatever shape it naturally has.

---

A second fragment.

---

> A quoted line the user wants to keep.

Their reaction to it.
```

Put a `---` line between fragments. The body has no headings and no tags, and fragments stay in the order they arrived.

- Append without asking. Say "adding that" in passing and carry on.
- Read the file again from disk each time before you write, since the user may have changed, moved, or removed fragments in the meantime, and keep whatever they did. Never overwrite the file; append, or edit one fragment in place when asked.
- Treat "cut the last one", "make that sharper" and "merge those two" as instructions to carry out at once.
- Keep the user's own wording. Do not polish it into something they did not say.

## 4. Stop when the user stops

Keep asking rounds while the user is still producing. End when they say they have enough. Read the file back and tell them how many fragments it holds and whether a leading word has appeared. To carry the work into a new session, call the Skill tool with `pass-work`. If the user wants to turn the fragments into a structure, say that is a different job and do not start it here.

## Done when

- The file exists at the agreed path, with one H1 and fragments separated by `---`.
- The opening request was mined for fragments.
- Nothing the user edited was overwritten.
- No outline, ordering or draft was added.

## Report

Give the file path, the fragment count, and the leading word if one emerged. Name any thread the user raised but did not finish.
