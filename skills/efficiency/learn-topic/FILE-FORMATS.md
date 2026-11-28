# File formats for a teaching folder

Four small files carry the state of a learner's progress. Keep each one short. Re-read a file from disk before every write, because the user may have edited it.

## MISSION.md

Why the user is learning this. Every choice of lesson traces back to it. One mission per folder; two unrelated topics are two folders.

```md
# Mission: {topic}

## Why
{1-3 sentences: the real-world goal. "Run a half marathon by October", not "get fitter".}

## Success looks like
- {something the user can do and anyone could observe}

## Constraints
- {time, budget, preferred way of learning}

## Out of scope
- {neighbouring topics the user does not want to chase now}
```

If the user cannot say why, ask until they can. A vague mission is worse than none. When the goal moves, update the file after the user agrees, and add a learning record. If the file grows past one screen, it has turned into a plan; cut it.

## GLOSSARY.md

The agreed terms for the topic. The layout matches the one the `glossary` skill uses (call the Skill tool with `glossary` if the folder also needs decision records).

```md
# {Topic} glossary

{One or two sentences on what this glossary covers.}

**Progressive overload**:
Raising the demand on a muscle over time, through load, volume or intensity.
_Avoid_: pushing harder, levelling up
```

- Add a term only after the user has used it correctly. Being told a word is not knowing it.
- Pick one name per idea and list the others under `_Avoid_`.
- Define what the thing is, in one or two sentences, using other glossary terms where you can.
- Group under subheadings when clusters appear. Note any word the wider field uses loosely and how this folder uses it.
- Fix a definition in place when the user's understanding changes. Do not leave stale entries.

## RESOURCES.md

The trusted sources for the topic. Lessons draw knowledge from here and not from memory.

```md
# {Topic} resources

## Knowledge
- [Title, author](https://example.com)
  What it covers. Use for: when to reach for it.

## Wisdom (communities)
- [Name of a forum or group](https://example.com)
  What kind of help it gives. Use for: when to ask there.

## Gaps
- {an area the mission needs and no good source covers yet}
```

- List only sources you opened in this session. A title or link from memory does not go in; put the missing area under `## Gaps`.
- Prefer primary sources, recognised experts and well-moderated communities. Leave out marketing dressed as teaching.
- Every entry has one line saying what it covers and when to use it.
- Remove sources that turn out wrong, shallow, or off-mission.
- If the user does not want communities, write that here so later sessions stop suggesting them.

## learning-records/NNNN-slug.md

A learning record notes what the user now knows, so the next lesson can start at the right level. Create the folder with the first record. Number from the highest existing file plus one.

```md
# {What was learned or established}

{1-3 sentences: what the user showed, and how it changes what to teach next.}
```

A record may add `Status: active` or `Status: superseded by NNNN`, an `Evidence` line (the answer or exercise that showed it), or an `Implications` line. Add them only when they help.

Write a record when:

1. The user showed they can use something non-trivial correctly.
2. The user said they already know something. Record how deep they claim it goes.
3. A wrong belief was corrected. These predict later stumbles.
4. The mission changed because of what they learned. Link `MISSION.md` and update it.

Do not write a record for material that was only covered, for a term that already sits in `GLOSSARY.md`, or as a log of the session. When a later record replaces an earlier one, mark the old one superseded. Do not delete it.
