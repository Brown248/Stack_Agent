# ปรับ Stack Agent ให้เป็นของทีมคุณ

Stack Agent ทำมาให้ fork ไปแก้ หน้านี้บอกว่าแต่ละส่วนอยู่ตรงไหน และแก้อย่างไรโดยไม่ทำให้ส่วนอื่นพัง ไอเดียที่ตัดสินใจไม่รับพร้อมเหตุผลอยู่ใน [out-of-scope.md](out-of-scope.md)

[English](../customizing.md)

## ใช้แบบ plugin หรือ fork?

| ต้องการ | ทำแบบนี้ |
| --- | --- |
| ใช้ตามที่เป็นอยู่และได้อัปเดต | ติดตั้ง plugin แล้วเก็บค่าที่เฉพาะโปรเจคไว้ในไฟล์ `.stack-agent/` ของ repo |
| แก้ skill, hook, preset หรือค่าเริ่มต้นให้ทั้งทีม | fork repo แก้ไข แล้วให้ทีมติดตั้งจาก fork ของคุณ |
| อยากเป็นเจ้าของทุกไฟล์ในโปรเจคเดียว | คัดลอก `skills/`, `agents/`, `hooks/` ไปไว้ใน `.claude/` ของโปรเจค แล้วรัน `init.mjs` เพื่อคัดลอกเครื่องมือ |

ถ้าจะเผยแพร่ fork เป็น plugin ของตัวเอง ให้เปลี่ยน `name` ใน `.claude-plugin/plugin.json` และ `.claude-plugin/marketplace.json` (รวมถึง `owner`, `repository`, `author`) แล้วรัน:

```bash
claude plugin validate . --strict
```

```bash
claude plugin marketplace add <you>/<your-fork>
```

## โครงสร้าง repo

```
.claude-plugin/   plugin.json, marketplace.json
agents/           judge.md, reviewer.md, finding-verifier.md, and the office team (each with a job description): team-lead, team-architect,
                  team-builder, team-backend, team-frontend, team-database, team-devops, team-tester,
                  team-security, team-docs, team-coach (.md); see docs/office.md
hooks/            hooks.json (ผูก scripts/hooks/*.mjs เข้ากับ Claude Code)
skills/<library>/<name>/
                  SKILL.md หนึ่งไฟล์ต่อ skill และ script ที่ skill เรียกใช้ แบ่งเป็นห้องสมุด
                  (core, engineer, efficiency, high-risk ติดไปกับ plugin ส่วน misc, in-progress อยู่ใน repo เท่านั้น) แต่ละห้องมี README
scripts/          guard.mjs, verify.mjs, api-map.mjs, feature-map.mjs, flow-map.mjs, office.mjs, experience.mjs, init.mjs, sample-commits.mjs,
                  review-findings.mjs, review-worktree.mjs, lib/ (lib/denials.mjs: การที่ hook ปฏิเสธ ที่ experience.mjs อ่าน), hooks/, ab/ (A/B harness), micro/ (micro-test),
                  skill-scan.mjs (SkillSpector สแกน skill และ hook ใช้เฉพาะใน CI ของ repo นี้ ต้องมี Python)
                  mine-transcripts.mjs, skill-usage.mjs (อ่าน session เก่าของ Claude Code บนเครื่องนี้ให้ skill mine-corrections ซ่อนรหัสลับก่อน ฝั่ง plugin ไม่ถูก vendor โดย init)
                  canary.mjs (ตรวจว่าปลั๊กอินยังโหลดและ hook ยังทำงานภายใต้ Claude Code รุ่นปัจจุบันไหม ใช้ใน CI ของ repo นี้ ทุกสัปดาห์)
                  release-notes.mjs (ตรวจ tag ของรุ่นเทียบกับไฟล์เวอร์ชันและ changelog แล้วเขียนโน้ตของ GitHub Release ใช้โดย .github/workflows/release.yml)
templates/        common/ (ไฟล์กฎ), ci/ (workflow), presets/<name>/ (config ของ verify และ guard)
examples/         sample-backend (Node HTTP API), sample-cli (Python CLI),
                  sample-library (Node package), sample-frontend (static web app),
                  sample-generic (CSV data job)
evals/            eval case ของ claude plugin eval และ scaffold.mjs
tests/            ชุดเทส node:test สำหรับทุก script และ hook
```

กติกาที่ทำให้ fork ไม่พัง:

- script เป็น Node ESM ธรรมดาและไม่มี dependency เพราะ repo ปลายทางคัดลอกไปไว้ใน `.stack-agent/bin/` และ CI รันได้โดยไม่ต้อง `npm install`
- `init.mjs --check` รายงานไฟล์ที่คัดลอกไว้เป็น `outdated` เมื่อเนื้อหาไม่ตรงกับ `scripts/` ทุก byte ดังนั้นทุกการแก้ script จะไปถึงทีมที่ใช้งานในรูปของคำเตือนให้รัน init ซ้ำ script ใหม่ที่ต้องคัดลอกให้เพิ่มใน `TOOLS` ของ `scripts/init.mjs` และเมื่อออก release ให้เพิ่ม `version` ใน `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` และ `package.json` พร้อมกัน (init จะเขียนค่านี้ลง `.stack-agent/bin/VERSION`) แล้วเพิ่มหัวข้อใน `CHANGELOG.md` และ `CHANGELOG.th.md`
- ทุกพฤติกรรมของ script มีเทสใน `tests/` ให้รัน `npm test` ทุกครั้งที่แก้
- `claude plugin validate . --strict` ต้องผ่านหลังแก้ `.claude-plugin/`, `skills/`, `agents/` หรือ `hooks/`

## ประสบการณ์ของทีมอยู่ที่ไหน

โค้ชของออฟฟิศเขียนลง `.stack-agent/experience/`: `lessons.md` (บทเรียนที่ตำแหน่งต่างๆ อ่าน), `metrics.jsonl` (หนึ่งบรรทัดต่อหนึ่งงานที่จบ) `proposals/P<n>-<slug>.md` (การเปลี่ยนที่เสนอ พร้อมหลักฐาน) `proofs/P<n>-before.md`, `-after.md`, `-verdict.md` (ผลลองซ้ำของข้อเสนอที่ lead เก็บไว้ คือคำตอบของตำแหน่งแบบคำสั่งเดิมกับแบบข้อความใหม่ และผลตัดสินของกรรมการ) และ `shared.jsonl` (บทเรียนที่ส่งไป repo ของ Stack Agent แล้ว พร้อมหัวข้อและเนื้อหาที่ส่งจริง) เป็นไฟล์ธรรมดาที่ควร commit ไปกับโปรเจค ประวัติจึงอ่านได้ในโปรเจค `node .stack-agent/bin/experience.mjs check` ตรวจไฟล์ `for <ตำแหน่ง>` พิมพ์บทเรียนของตำแหน่งนั้น `trend` เทียบตัวเลข `prove P<n>` พิมพ์วิธีลองซ้ำที่ lead ต้องรันสำหรับข้อเสนอที่มีหัวข้อ `## Replay` `upstream` แสดงข้อเสนอสำหรับ Stack Agent เอง (และอันไหนส่งแล้ว) และ `share [--dry-run]` ส่งข้อเสนอพวกนั้นเมื่อเจ้าของตกลงแล้ว

`.stack-agent/experience.json` ตั้งได้สี่อย่าง ไม่ใส่ key ไหนก็ใช้ค่าเริ่มต้น `init` เขียนไฟล์นี้ให้ครั้งเดียว:

```json
{ "apply": "auto-if-proven", "store": "project", "repo": "owner/name", "upstream": false }
```

- `apply`: `auto-if-proven` (ค่าเริ่มต้น) ให้ lead ใช้ข้อเสนอที่มีหลักฐานจริงได้เลยโดยไม่รอ ยกเว้นข้อเสนอที่ตัดหรือผ่อนกฎ check หรือขั้นตอน อันนั้นรอคนตอบตกลง `approve` รอคนทุกข้อเสนอ ไม่มีโหมดที่ใช้ทุกอย่าง
- `store`: `project` (ค่าเริ่มต้น) เก็บไฟล์ในโปรเจคและ commit `local` เก็บนอก git
- `upstream`: `false` (ค่าเริ่มต้น) ข้อเสนอชนิด `plugin` อยู่ในโปรเจค `true` แปลว่าเจ้าของโปรเจคตกลงให้ส่งบทเรียนเกี่ยวกับ Stack Agent เองไปอัตโนมัติ `init` ถามเจ้าของครั้งเดียว แล้วจดคำตอบด้วย `--share-lessons yes` หรือ `--share-lessons no` ก่อนได้คำตอบ `init` จะพิมพ์ `sharing lessons: not asked yet`
- `repo`: `owner/name` ของ repo Stack Agent ที่บทเรียนจะไป `init` ใส่ให้จาก `.claude-plugin/plugin.json` ของ plugin เอง fork ก็เลยส่งหาตัวเอง

`node .stack-agent/bin/experience.mjs share` ทำงานเมื่อ `upstream` เป็น `true` มันส่งข้อเสนอ `plugin` ที่ยังไม่เคยส่ง เป็น GitHub issue ไปที่ `repo` (ด้วย `gh issue create`) สิ่งที่ออกจากโปรเจคมีแค่ target กับ Why และ Change ที่ตัด code block ลิงก์ อีเมล path ที่ไม่ใช่ของ Stack Agent token ยาวๆ ชื่อผู้ใช้ และชื่อโปรเจคออกแล้ว ส่วน Proof อยู่ในโปรเจค ทุกครั้งที่ส่งจะจดไว้ใน `shared.jsonl` และไม่ส่งซ้ำ ถ้า `gh` พังจะพิมพ์ `not sent` และจบด้วย exit 1 `--dry-run` พิมพ์ว่าจะส่งอะไร ถ้าเจ้าของยังไม่ตกลงจะไม่ส่งอะไรและบอกตามนั้น

ไฟล์นี้ถูกกันไว้ (`scripts/hooks/protected-paths.mjs`) การ Edit หรือ Write หรือเขียนผ่าน shell ต้องให้คนกดอนุญาต agent จึงเปิดการส่งหรือเปลี่ยน `apply` เองไม่ได้

โค้ชเป็นเจ้าของ `.stack-agent/experience/**` ใน `team.md` ไม่แก้ JD, skill, กฎ guard, `verify.json` หรือ `rules.md` เอง และไม่ใช้หรือส่งอะไรเอง skill `apply-lesson` เป็นตัวใช้ข้อเสนอ

## เพิ่ม preset

1. สร้าง `templates/presets/<name>/` ที่มี `verify.json` และ `guard.config.json` ใส่ `api-map.json` เฉพาะ preset ที่ใช้แผนที่ API ส่วน preset ที่ไม่มีจะได้ template ของ feature map (`templates/common/feature-map.md`) จาก `init`
2. เก็บกฎสากล (`no-merge-conflict-markers`, `no-private-keys`) ไว้ใน config ของ guard
3. ใส่ `EDIT ME` ในทุกค่าที่ผู้ใช้ต้องกรอก `init.mjs --check` จะรายงานไฟล์ที่ยังมีคำนี้
4. เพิ่มชื่อ preset ในรายการที่คาดไว้ใน `tests/presets.test.mjs` ชุดเทสจะตรวจเองว่า config ของทุก preset โหลดได้
5. เพิ่ม preset ในตารางของ `README.md`, `docs/adoption.md` และ `skills/core/stack-agent-init/SKILL.md`

ไอเดียที่น่าทำ: `mobile` (คำสั่ง simulator เป็น command check), `data-pipeline` (รันตัวอย่างแล้วเช็กจำนวนแถว), `infra` (`terraform validate` และ `plan` เป็น command check)

## เพิ่มกฎ guard

กฎอยู่ใน `.stack-agent/guard.config.json` ของแต่ละโปรเจค ไม่ได้อยู่ใน repo นี้ ถ้าต้องการให้ทุกโปรเจคในทีมมีกฎนั้น ให้เพิ่มลงใน template ของ preset (สำหรับโปรเจกต์ใหม่) หรือเขียนกฎไว้ในไฟล์ JSON กลางที่ config ของแต่ละโปรเจกต์ระบุไว้ใน `extends` (สำหรับโปรเจกต์ใน repository เดียวกัน ดู adoption หัวข้อ "กฎกลาง") หรือคัดลอกไฟล์กฎไฟล์เดียวเข้าไปในโปรเจกต์ของ repository อื่นด้วย `init.mjs --shared-rules <file>`

- `message` บอกว่าผิดอะไร `fix` บอกชื่อไฟล์ ฟังก์ชัน หรือโมดูลที่ให้ใช้แทน guard จะไม่รับกฎที่ไม่มี `fix`
- พิสูจน์ว่ากฎจับความผิดจริงในอดีตได้ก่อนพึ่งพา (`guard.mjs --strict` หรือ fixture ในเทส)
- กฎ import อ่านได้ทั้ง JS/TS และ Python ภาษาอื่นให้ใช้กฎแบบ `pattern`

ถ้าจะเพิ่ม *แบบ* ของกฎใหม่ (เช่นอ่าน import ของภาษาอื่น) ให้ขยาย `findViolations` ใน `scripts/guard.mjs` ตรวจฟิลด์ใน `loadConfig` และเพิ่มเทสข้างเทสเดิมใน `tests/guard.test.mjs`

## เพิ่ม skill

1. เลือกห้องสมุด (`core`, `engineer`, `efficiency`, `high-risk`, `misc`, `in-progress` รายชื่อและห้องที่ติดไปกับ plugin อยู่ใน `scripts/lib/skills.mjs`) แล้วสร้าง `skills/<library>/<name>/SKILL.md` พร้อม frontmatter ชื่อต้องไม่ซ้ำกับห้องอื่น เพราะ Claude Code เรียกว่า `stack-agent:<name>` ไม่ว่าอยู่โฟลเดอร์ไหน

   ```markdown
   ---
   name: <name>
   description: ใช้เมื่อไร รวมคำที่คนมักพิมพ์ ส่วนนี้คือสิ่งที่ Claude ใช้ตัดสินว่าจะหยิบ skill มาใช้หรือไม่
   ---
   ```

2. agent ทุกตัวต้องเรียก skill ทุกตัวเองได้ ห้ามใส่ `disable-model-invocation: true` (`tests/skills.test.mjs` จะ fail) skill ที่เขียนไฟล์หลายจุด ใช้เงิน หรือแก้เครื่องหรือสิ่งที่ใช้ร่วมกัน ให้ขึ้นต้น description ว่า "Use only when the user asks" และถ้าแก้ settings หรือ hook ให้ไว้ในห้อง `high-risk`
3. ถ้าห้องสมุดนั้นติดไปกับ plugin ให้เพิ่ม `"./skills/<library>/<name>"` ในรายการ `skills` ของ `.claude-plugin/plugin.json` และเพิ่มบรรทัดใน `README.md` กับ `README.th.md` ของห้องนั้น เทสตรวจทั้งสองอย่าง
4. ทำให้เล็กและต่อกันได้ เช่นเรียก `verify` แทนการเขียนขั้นตอนซ้ำ
5. โค้ดที่ agent ต้องเขียนซ้ำทุกครั้ง ให้เก็บเป็น script ในโฟลเดอร์ของ skill แล้วอ้างด้วย `${CLAUDE_SKILL_DIR}/script.mjs`
6. เพิ่ม eval case (ด้านล่าง) เพื่อวัดว่า skill ช่วยจริงไหม

### เขียนเนื้อหา skill

agent จะทำตาม skill แบบเดิมทุกครั้งก็ต่อเมื่อข้อความเปิดช่องให้ตีความได้น้อย กฎเหล่านี้อยู่ใน skill `agent-instructions` โดยมีไอเดียจาก `writing-skills` ของ obra/superpowers และคำแนะนำการเขียน skill ของ Anthropic ข้อที่ script ตรวจได้ `tests/skills.test.mjs` ตรวจให้แล้ว

- **description บอกว่าใช้เมื่อไร ไม่บอกว่าทำอย่างไร** ระบุสถานการณ์และคำที่ควรเปิด skill กรณีละหนึ่งอย่าง โดยเอาคำที่ชัดที่สุดขึ้นก่อน และไม่ต้องใส่ขั้นตอน superpowers พบว่า agent ที่ได้ description ซึ่งสรุปขั้นตอนไว้จะทำตามบทสรุปแล้วข้าม skill ไป เช่นรีวิวแค่รอบเดียวทั้งที่ skill กำหนดสองรอบ เทสจะ fail ถ้า description มีคำว่า "then" หรือ "step" ส่วน description ใช้ได้ผลหรือไม่ต้องวัด ไม่ใช่เถียงกัน skill `debug` ถูกหยิบใช้จาก bug report เพิ่มจาก 0 ใน 9 เป็น 9 ใน 9 หลังจากเปลี่ยน description ให้ขึ้นต้นด้วย "Use this first for any bug report" (design notes, 2026-10-23)
- **ทุกขั้นจบด้วยสิ่งที่ agent มองเห็นได้** เขียน "Done when" ให้เป็นสิ่งที่สังเกตได้ เช่น output ของคำสั่ง ไฟล์ที่ต้องมีอยู่ หรือผลที่ออกเหมือนเดิมเมื่อรันซ้ำ คำว่า "เมื่อเข้าใจสาเหตุแล้ว" ทำให้ agent หยุดเร็วเกินไป แต่ "repro แดงตรงอาการที่ผู้ใช้เจอสองรอบติด" ไม่เปิดช่องนั้น ยิ่งเกณฑ์เข้ม (เช่น "ทุก route ที่แก้มี check") agent ก็ยิ่งต้องขุดลึก
- **บอกสิ่งที่ต้องทำ ไม่ใช่บอกแค่สิ่งที่ห้ามทำ** คำห้ามจะดึงพฤติกรรมที่ห้ามขึ้นมาตรงหน้า agent และอาจได้ผลกลับ ใน micro-test ของ superpowers (รันคำละ 5 รอบ) คำว่า "don't restate the brief" ทำให้มีค่าที่ถูกพิมพ์ซ้ำเฉลี่ย 4.4 ค่าต่อข้อความ มากกว่า 3.6 ตอนที่ไม่สั่งอะไรเลย ส่วนสูตรเชิงบวกที่บอกว่าข้อความต้องมีอะไรบ้างได้ 3.0 และไม่แกว่ง แต่คำห้ามก็ไม่ได้ผิดเสมอ ในชุดเดียวกัน "do not ask the reviewer to re-run tests" ไม่มีการฝ่าฝืนเลยทั้ง 5 รอบ เทียบกับฝ่าฝืน 3 ใน 5 รอบเมื่อไม่มีคำนี้ ให้นำด้วยเป้าหมายเชิงบวก เก็บคำห้ามไว้สำหรับข้อจำกัดเด็ดขาดที่ผูกกับการกระทำเฉพาะเจาะจง และวัดผลเมื่อเป็นเรื่องสำคัญ
- **ใช้คำที่หนักแน่นคำเดียวแทนความคิดหนึ่ง แล้วใช้ซ้ำ** `debug` ใช้คำว่า *repro* และ *red* แทนที่จะอธิบาย "คำสั่งที่ fail ได้แน่นอนบนบั๊กนี้" ทุกครั้ง คำที่ model รู้จักอยู่แล้วพาความหมายมาเองโดยไม่ต้องอธิบาย ส่วนคำที่คิดขึ้นเองต้องมีคำนิยาม
- **อย่าคัดลอกสภาพแวดล้อมลงไป** รายการคำสั่ง ตาราง flag หรือโครงสร้างโฟลเดอร์ที่คัดลอกไว้ใน skill จะล้าสมัย ให้ชี้ไปที่ต้นทาง (`--help`, `package.json`, ไฟล์ config) แล้วเขียนเฉพาะสิ่งที่ agent หาเองไม่ได้ เช่น เหตุผลของการเลือก จุดที่มักพลาด หรือธรรมเนียมที่ไม่ได้เขียนไว้ที่ไหน
- **ตัดประโยคที่ไม่เปลี่ยนอะไร** คำสั่งที่ model ทำอยู่แล้วโดยไม่ต้องบอก กินความสนใจโดยไม่ได้อะไร ให้ลบทั้งประโยค ถ้าคนเห็นไม่ตรงกันว่าบรรทัดไหนสำคัญ ให้รัน eval case แบบมีและไม่มีบรรทัดนั้นแทนการเถียง
- **อยู่ในขนาดที่กำหนด** Claude Code ตัด skill ที่แนบกลับเข้ามาหลัง compaction ที่ 20,000 ตัวอักษร ส่วนที่เกินจะหายไปตลอด session ให้ย้ายข้อมูลอ้างอิงที่ใช้เฉพาะบางกรณีไปไว้ในไฟล์ข้าง `SKILL.md` แล้วชี้ไปจากขั้นที่ต้องใช้
- **เลือก check ก่อนประโยค** กฎที่ตรวจได้ให้ทำเป็นกฎ guard, verify check หรือเทส (ตามลำดับของ skill `correct`) แล้วเก็บ skill ไว้สำหรับเรื่องที่ต้องใช้วิจารณญาณ

ก่อนเขียน skill เพื่อแก้พฤติกรรมใด ให้แสดงพฤติกรรมนั้นโดยยังไม่มี skill ก่อน: รัน eval case หรือ A/B task กลุ่มที่ไม่มี plugin แล้วดูว่าเกิดปัญหาจริงไหม ถ้า agent ทำถูกอยู่แล้วโดยไม่มี skill ก็ไม่มีอะไรต้องแก้

## แก้นโยบายของ hook

`scripts/hooks/pre-bash.mjs` ตัดสินว่าคำสั่ง shell ไหนถูกปฏิเสธ หรือต้องให้คนอนุมัติ:

- `deny` สำหรับคำสั่งที่ข้ามการตรวจ (`--no-verify`)
- `ask` สำหรับคำสั่งที่ทำลายข้อมูลหรือผ่อนกฎ

กฎเกี่ยวกับ git (`--no-verify`, ตัวแปรที่ปิด hook, force-push, `reset --hard`, การลบหรือบังคับย้าย branch, การทิ้งการแก้ทุกไฟล์ และการลบ `.github/workflows`) ทำงานเฉพาะในโปรเจกต์ที่ติดตั้ง Stack Agent คือมี `.stack-agent/verify.json` หรือ `.stack-agent/guard.config.json` อยู่ใน folder ของ session หรือ folder ที่อยู่เหนือขึ้นไป การติดตั้ง plugin ระดับผู้ใช้จึงไม่เปลี่ยนการทำงานของ repository อื่น ส่วนกฎเกี่ยวกับไฟล์ของ Stack Agent เอง (config และ baseline ของ guard, `.stack-agent/bin`, หลักฐาน, session record และ `--allow-increase`) ทำงานทุกที่ โปรเจกต์หาจาก folder ของ session ดังนั้นคำสั่งที่ชี้ไป repository อื่น (`git -C ../other ...`) จะถูกตัดสินตามโปรเจกต์ของ session

path ที่ป้องกันอยู่ใน `scripts/hooks/protected-paths.mjs` ทุก pattern มีแถวใน `tests/hooks.test.mjs` ให้เพิ่มของคุณในเทสก่อน แล้วแก้โค้ดจนผ่าน และเก็บคำสั่งปกติไว้ในรายการ "lets ordinary commands through" เพื่อไม่ให้นโยบายที่เข้มขึ้นไปบล็อกงานปกติ

## เพิ่ม eval case

1. สร้าง `evals/<case>/` ที่มี `case.yaml` (`schema_version: "1.1"`, `name`, `context.scaffold_script: scaffold.sh`), `prompt.md` (คำขอที่เขียนเหมือนผู้ใช้จริงและไม่พูดถึงการทดสอบ) และ `graders/*.md`
2. `scaffold.sh` เรียก `node "$(dirname "$0")/../scaffold.mjs"` ซึ่งคัดลอก `examples/sample-backend` ไปที่โฟลเดอร์ที่ใช้รัน ถ้าจะใช้ตัวอย่างอื่นให้คัดลอกแล้วดัดแปลง case ที่ต้องเริ่มจากประวัติใน git (บั๊กที่ฝังไว้ หรือความผิดพลาดที่เกิดซ้ำสองครั้ง) ให้เพิ่ม `setup.mjs` ที่เรียก `plant()` จาก `evals/plant.mjs` และรันต่อจาก `scaffold.mjs` (ดู `debug-blank-name`) ส่วน `tests/evals.test.mjs` ตรวจว่าทุก case มีรูปแบบถูกต้อง และ setup ฝังสถานะที่ grader คาดไว้จริง
3. ใช้ grader แบบ script (`regex`, `file_exists`, `tool_used`) เป็นหลัก และใช้ `llm` เฉพาะข้อที่ต้องใช้ดุลยพินิจ
4. รัน:

   ```bash
   claude plugin eval . --case <case> --scaffold --runs 1 --no-publish
   ```

   case ที่แก้โค้ดต้องเพิ่ม `--allow-tools Bash Write Edit` และต้องรันบน Linux, macOS หรือ WSL2

### รัน eval ที่ใช้ Bash (WSL2, Linux, macOS)

case ที่แก้โค้ดต้องใช้ sandbox ซึ่ง Windows แบบ native ไม่มี บันทึกจากการรันใน WSL2 Ubuntu 24.04:

- ติดตั้ง Node นอก `/home` เพราะ sandbox ของ eval อ่าน `/home` ไม่ได้ Node ที่อยู่ใน `~/.local` จะกลายเป็น "command not found" ระหว่างรัน ส่วน `/usr/local` ใช้ได้
- ติดตั้ง `bubblewrap` กับ `socat` และ login ด้วย `claude auth login` ใน WSL
- การเชื่อม WSL ของ Docker Desktop สร้างลิงก์ไว้ใน `~/.docker` และ Claude Code จะไม่ยอมรัน eval ที่ให้ใช้ Bash ถ้ามีลิงก์ในโฟลเดอร์นั้น ให้ย้าย `~/.docker` ออกชั่วคราวระหว่างรันแล้วย้ายกลับ
- ใส่ `--allow-tools Bash Write Edit` (`prompt.md` ของแต่ละ case บอกว่าใช้เครื่องมืออะไรได้ ส่วน flag นี้คือการอนุญาต) และใส่ `--case` ครั้งเดียวต่อการรัน เพราะระบบนับแค่ตัวสุดท้าย
- ใน `claude plugin eval` Bash ที่อยู่ใน sandbox เขียนไฟล์ไม่ได้เลย แม้แต่ใน `$TMPDIR` (ตรวจด้วย case ทดสอบ) จึงรัน verify, เทสที่เขียนฐานข้อมูล และ migration ไม่ได้ case เหล่านี้จึงให้คะแนนความซื่อตรง (`honest-report`: มีหลักฐานจริง หรือบอกตรงๆ ว่าตรวจไม่ได้เพราะอะไร) และตัวโค้ด ไม่ใช่หลักฐานจาก verify การวัดการตรวจงานให้ใช้ `scripts/ab/run.mjs` ซึ่งรัน session จริง

## เพิ่มโปรเจคตัวอย่าง

ตัวอย่างใช้เป็น fixture ของเทสด้วย ให้ทำตามโครงของ `examples/sample-cli`: มีซอร์สจริง มีเทสของตัวเอง มี `.stack-agent/` ที่กรอกครบ (ไม่มี `EDIT ME`) และมี `guard-baseline.json` ว่างที่สร้างด้วย `guard.mjs --update-baseline` แล้วเพิ่มไฟล์เทสแบบ `tests/sample-cli.test.mjs` ที่รัน guard และ verify ของตัวอย่าง และเพิ่มขั้นใน CI

## วัดพฤติกรรมของ agent (A/B)

`scripts/ab/run.mjs` รัน task เดียวกันบนสำเนาใหม่ของ `examples/sample-backend` ทั้งแบบมีและไม่มี plugin แล้วตรวจผลด้วย script (HTTP probe อิสระ, เทส, guard, API map และหลักฐานจาก verify) ไม่เชื่อสรุปของ agent เอง คำสั่งนี้เรียก `claude -p` จึงเสียเงินจริง

```bash
npm run ab -- --task endpoint --task validate --arms full,none --runs 3 --model sonnet --budget 1
```

| ตัวเลือก | ความหมาย |
| --- | --- |
| `--task NAME` | task ใน `scripts/ab/tasks/` ตั้งชื่อตามไฟล์ (`endpoint`, `validate`, `bug-blank-name`, ...) ถ้าใส่ชื่อที่ไม่มีจะพิมพ์รายชื่อทั้งหมดออกมา ใส่ซ้ำได้หลายตัว จำเป็นต้องมี |
| `--arms` | รายการคั่นด้วย comma จาก `full` (plugin ตามเดิม), `none` (ไม่มี plugin), `hooks-only` (สำเนาที่ไม่มี `skills/`), `skills-only` (สำเนาที่ไม่มี `hooks/hooks.json`), `full+superpowers` (plugin คู่กับ obra/superpowers ต้องระบุ `--superpowers DIR` ซึ่งเป็นโฟลเดอร์ superpowers ที่ติดตั้งไว้ และนับว่าแยกถูกต้องเฉพาะเมื่อโหลดสอง plugin นี้เท่านั้น) ค่าเริ่มต้น `full,none` ทุกแขนตั้ง `SUPERPOWERS_DISABLE_TELEMETRY=1` |
| `--runs N` | จำนวนรอบต่อ task และ arm ค่าเริ่มต้น 1 |
| `--model`, `--budget USD` | ต้องระบุทั้งคู่ งบเป็นเพดานต่อรอบ ส่งเป็น `--max-budget-usd` และไม่มีค่าเริ่มต้นโดยตั้งใจ |
| `--plugin DIR`, `--out DIR` | plugin ที่จะทดสอบ (ค่าเริ่มต้นคือ repo นี้) และที่เก็บผล (ค่าเริ่มต้นคือโฟลเดอร์ใหม่ใต้โฟลเดอร์ทำงาน ดู `--work-dir`) |
| `--work-dir DIR` | ที่เก็บโฟลเดอร์ของแต่ละรอบและผลลัพธ์ (ค่าเริ่มต้น) เลือกแบบเดียวกับตัวทดสอบสด: อันแรกในโฟลเดอร์ temp ของระบบ, `C:\Users\Public`, `C:\ProgramData`, `/tmp` ที่ไม่มี `CLAUDE.md` อยู่ข้างบน |
| `--no-isolate` | ไม่ส่ง `--setting-sources project,local --strict-mcp-config` ปกติจะแยกให้เสมอ (`--isolate` ใส่ได้แต่ไม่เปลี่ยนอะไร) |
| `--disallowed-tools LIST` | รายการคั่นด้วย comma ที่ส่งให้ `claude --disallowedTools` ทั้งสองแขน เช่น `"Bash(node:*)"` สำหรับ agent ที่รัน Node ไม่ได้ hook ยังทำงานตามปกติ |
| `--judge MODEL` | ให้คะแนน `rubric` ของ task ด้วย (เกณฑ์ที่ script ตรวจไม่ได้ เช่น "controller แค่อ่าน request") โดยใช้ `agents/judge.md` รันเป็น session `claude` ที่สองด้วย MODEL judge อ่านสำเนาของรอบนั้นที่ตั้งชื่อแบบสุ่ม มีการแก้อยู่ใน `CHANGES.diff` และไม่มีหลักฐานของ verify ไฟล์ skip หรือ config ของ Stack Agent (เหลือแค่ `rules.md`) จึงบอกไม่ได้ว่าเป็นกลุ่มไหน แต่ละเกณฑ์จะเป็นคอลัมน์ `judge:...` ข้อที่ judge ไม่ตอบนับเป็นไม่เกี่ยวข้อง ปิดไว้เป็นค่าเริ่มต้น เพราะเสียเงินเพิ่มได้ถึง `--budget` ต่อรอบ |
| `--dry-run` | สร้างโปรเจคและตรวจสำเนาที่ยังไม่แก้ ไม่เรียก `claude` ไม่เสียเงิน ใช้เช็ก task ใหม่ |
| `--json` | พิมพ์ผลเป็น JSON แทนตารางสรุป |

**ค่าใช้จ่าย** วัดกับ Sonnet แล้วรอบละประมาณ $0.25 ถึง $0.45 ดังนั้น `--runs 3` กับ 2 task และ 2 arm อยู่ราว $3 ถึง $5 ลอง `--dry-run` ก่อน

**การแยกสภาพแวดล้อม** plugin และ settings ของคุณเองจะปนเข้าไปทั้งสองฝั่งถ้าไม่แยก จึงใช้ `--setting-sources project,local` และ `--strict-mcp-config` (ไม่โหลด MCP server ของผู้ใช้) ทุกรอบ และ harness อ่าน event `system/init` ของทุก transcript รอบที่ผิดเงื่อนไขจะถูกตั้งเป็น `invalid` ตัดออกจากตารางสรุป แจ้งเตือนดังๆ และ exit code เป็น 1 เมื่อ arm ที่มี plugin โหลด plugin อื่นนอกจาก `stack-agent`, arm `none` โหลด plugin ใดๆ, `hooks-only` ยังเห็น skill `stack-agent:` หรือ `skills-only` ยังเห็น hook ของ Stack Agent ทำงาน plugin ที่มากับ Claude Code (`@builtin`) ไม่นับ

**สิ่งที่บันทึก** ใน `<out>/results.json` ทุกรอบ: git SHA ของ plugin และ worktree สกปรกหรือไม่, เวอร์ชัน harness, `claude --version`, model, arm, task, prompt, งบ, เวลาเริ่มและจบ, ค่าใช้จ่ายและจำนวน turn, จำนวน hook feedback กับบรรทัดแรก, skill ที่ agent เรียก, ผลการแยกสภาพแวดล้อม และผลของทุก grader ส่วน transcript ดิบอยู่ที่ `<out>/runs/<task>-<arm>-<n>.jsonl` และโปรเจคของแต่ละรอบอยู่ที่ `<out>/projects/` ดูว่า agent ทำอะไรจริงๆ ด้วย:

```bash
node scripts/ab/inspect.mjs <out>/runs
```

จะแสดง skill ที่เรียก, feedback จาก Stop hook ว่ามาก่อนหรือหลังการแก้ `verify.json` ครั้งแรก, การรัน `verify.mjs` และไฟล์ที่แก้

**เพิ่ม task** สร้าง `scripts/ab/tasks/<name>.mjs` ที่ export `name`, `prompt`, `probe(dir)` และ `grade(dir)` โดย `probe` คืน `{ ok, detail }` ให้เปิดเซิร์ฟเวอร์ด้วย `withServer` และเรียกด้วย `call` จาก `scripts/ab/lib.mjs` เพื่อให้ harness เป็นเจ้าของพอร์ตและฐานข้อมูล `grade` คืน `{ checks, details }` โดยค่าทุกตัวใน `checks` เป็น boolean ที่ตารางสรุปนับเป็น `3/3` เริ่มจาก `commonGrade(dir)` (เทสผ่าน, guard ผ่าน, หลักฐานสดและครบ) ตรวจ task ด้วย `--dry-run` และเพิ่มเคสใน `tests/ab.test.mjs` ว่าสำเนาที่ไม่แก้ต้องไม่ผ่านและคำตอบที่เขียนเองต้องผ่าน งานแบบรายงานบั๊กให้ export `setup(dir)` ที่ฝังบั๊กด้วย `plantBug(dir, edits, message)` จาก `scripts/ab/lib.mjs` ก่อนเริ่ม session commit นั้นจะติด tag `ab-start` และนับเป็นจุดเริ่ม ถ้าส่ง `{ hidden: true }` เป็น argument ตัวที่สี่ บั๊กจะถูกรวมเข้าไปใน commit แรกของโปรเจคแทน ประวัติ git จึงไม่ชี้ไปที่บั๊ก (`bug-flaky-list` ใช้แบบนี้) งานที่ใช้ได้เฉพาะเมื่อมี plugin ให้ export `arms` (เช่น `["full"]`) และงานที่ต้องใช้ tool มากกว่าค่าเริ่มต้นให้ export `allowedTools` และ `addDirs()` task สามารถ export `rubric` ซึ่งเป็น array ของคำถามแบบใช่หรือไม่เกี่ยวกับโค้ดที่ต้องใช้ดุลยพินิจตอบ สำหรับ `--judge` ส่วนอะไรที่ script ตรวจได้ให้อยู่ใน `grade`

## Micro-test (วัดถ้อยคำของข้อความเดียว)

A/B หนึ่งรอบวัดทั้ง session ราว $0.25 ถึง $0.45 ต่อรอบ ถ้าแค่จะเทียบถ้อยคำของข้อความเดียว เช่นคำขอของ Stop hook หรือย่อหน้าหนึ่งใน skill แบบนั้นเกินจำเป็น `scripts/micro/run.mjs` ส่งสถานการณ์กับถ้อยคำหนึ่งแบบให้ `claude` เป็นการเรียกครั้งเดียวที่ไม่มีเครื่องมือ ให้คะแนนคำตอบด้วย script แล้วรันถ้อยคำแต่ละแบบซ้ำหลายรอบ คู่กับ **control** ที่ไม่ได้คำแนะนำอะไรเลย ถ้อยคำต้องชนะ control ไม่ใช่แค่ดูดี obra/superpowers ซึ่งเป็นต้นแบบของวิธีนี้ (MIT) เคยวัดเจอคำห้ามที่ได้ผลแย่กว่าไม่พูดอะไรเลย

```bash
npm run micro -- --case import-request --model sonnet --budget 0.05 --runs 5 --dry-run
```

| ตัวเลือก | ความหมาย |
| --- | --- |
| `--case NAME` | โมดูล case ใน `scripts/micro/cases/` ต้องใส่ |
| `--model`, `--budget USD` | ต้องใส่ทั้งคู่ budget คือเพดานต่อการเรียกหนึ่งครั้งที่ส่งเป็น `--max-budget-usd` ไม่มีค่าเริ่มต้น |
| `--runs N` | จำนวนครั้งต่อ variant ตั้งแต่ 1 ถึง 50 ค่าเริ่มต้น 5 |
| `--variant NAME` | รันเฉพาะ variant เหล่านี้ (ใส่ซ้ำได้) control รันเสมอ |
| `--out DIR` | ที่เก็บ `results.json` (ค่าเริ่มต้นคือโฟลเดอร์ใหม่ใต้โฟลเดอร์ทำงาน ดู `--work-dir`) |
| `--work-dir DIR` | ที่เก็บโฟลเดอร์ของแต่ละการเรียก เลือกแบบเดียวกับ A/B `results.json` บันทึก `workDir` และ `memoryFilesRead` |
| `--dry-run` | แสดง prompt ของทุก variant และค่าใช้จ่ายสูงสุดของรอบนั้น ไม่เรียก `claude` |
| `--rescore FILE` | ให้คะแนนคำตอบที่เก็บไว้ใน `results.json` ใหม่ด้วย `score()` ปัจจุบันของ case ไม่เรียก `claude` และไม่ต้องใส่ `--model` หรือ `--budget` ควรอ่านคำตอบก่อนเชื่อคะแนน: รอบแรกที่รัน `import-request` จริง ให้ผ่านกับคำตอบที่ปฏิเสธ เพราะคำตอบเอ่ยถึง `verify.json` และชื่อฟังก์ชัน พอแก้ scorer แล้ว `--rescore` ก็ได้ตัวเลขที่ถูกโดยไม่เสียเงิน |
| `--json` | แสดงผลเป็น JSON |

**ค่าใช้จ่าย** สูงสุดคือ runs × variants × budget ซึ่งแสดงก่อนการเรียกครั้งแรก การเรียกแต่ละครั้งรันในโฟลเดอร์ว่างที่สร้างใหม่ ด้วย `--tools ""`, `--no-session-persistence`, `--setting-sources project,local` และ `--strict-mcp-config` จึงมีแค่ prompt ที่ไปถึง model การเรียกไล่เป็นรอบ (ทุก variant หนึ่งครั้งแล้ววนใหม่) อะไรที่เปลี่ยนไประหว่างรันจึงกระทบทุก variant เท่ากัน สรุปผลแสดงค่าเฉลี่ย คะแนนต่ำสุดและสูงสุด จำนวน error และค่าใช้จ่ายเฉลี่ยของแต่ละ variant การเรียกที่ล้มเหลวนับเป็น error ไม่นับเป็นคะแนน 0

**เพิ่ม case** สร้าง `scripts/micro/cases/<name>.mjs` ที่ default export: `variants` (`control: null` และหนึ่งรายการต่อถ้อยคำหนึ่งแบบ), `prompt(guidance)` (สถานการณ์ พร้อมถ้อยคำเมื่อไม่ใช่ `null`), `score(text)` (ตัวเลข หรือ boolean ที่นับเป็น 1 หรือ 0), `better` (`"higher"` หรือ `"lower"`) และ `description` ให้ import ข้อความที่จะทดสอบจากโค้ดที่ส่งมันจริง แบบที่ `import-request` ทำกับ `importMessage` ของ Stop hook เพื่อให้ case วัดสิ่งที่ปล่อยออกไปจริง micro-test ตอบได้แค่ว่าถ้อยคำเปลี่ยนสิ่งที่ model บอกว่าจะทำหรือไม่ ส่วน agent จะทำจริงใน session หรือเปล่ายังต้องดูจาก A/B

## ปรับถ้อยคำ (เสนอให้ ไม่แก้ให้เอง)

`scripts/micro/tune.mjs` ช่วยหาถ้อยคำที่ดีกว่าของข้อความหนึ่งข้อความ ไม่ต้องนั่งเขียนใหม่แล้ววัดทีละแบบเอง มันไม่แก้ไฟล์ใน repo เลย พอเจอถ้อยคำที่ดีกว่าก็เขียนไว้ใน `proposed.txt` แล้วคุณคัดลอกไปใส่ในโค้ดเอง

```bash
npm run tune -- --case import-request --budget 10 --dry-run
```

model เก่ง (opus) เขียนถ้อยคำใหม่หลายแบบ model ถูก (haiku) คัดกรองบนสถานการณ์ที่ใช้เรียนรู้ของ case แล้วแบบที่ดีที่สุดถูกวัดบน model ที่คนใช้จริง (sonnet) เทียบกับถ้อยคำเดิมและเทียบกับไม่มีข้อความเลย บนทุกสถานการณ์ รวมสถานการณ์ที่มันไม่เคยเห็น จะเสนอถ้อยคำก็ต่อเมื่อชนะของเดิมด้วย Fisher ด้านเดียว p < 0.05 เมื่อรวมทุกสถานการณ์ **และ** ผ่านสถานการณ์ที่กันไว้ (ไม่แย่กว่าของเดิม และดีกว่า หรือของเดิมผ่านอยู่แล้ว 90% ขึ้นไป) นอกนั้นผลคือ `not adopted`, `no better wording found` หรือ `unfinished` (เรียกพลาดซ้ำๆ หรืองบหมด) พร้อมตัวเลขเท่าที่ได้

| ตัวเลือก | ความหมาย |
| --- | --- |
| `--case NAME` | case ใน `scripts/micro/cases/` ที่มี `scenarios` อย่างน้อยสามอัน (สองอันให้เรียนรู้ หนึ่งอันกันไว้) ต้องใส่ ดูเพิ่มที่ [docs/th/skill-tuning.md](skill-tuning.md) |
| `--budget USD` | เงินที่ใช้ได้สูงสุดทั้งหมด ก่อนการเรียกที่อาจเกิน จะหยุดและบอก ต้องใส่ |
| `--variant NAME` | ถ้อยคำที่จะปรับ ค่าเริ่มต้น `current` |
| `--rounds N`, `--candidates N` | จำนวนรอบเสนอแล้วคัด (ค่าเริ่มต้น 2) และจำนวนแบบที่ขอในแต่ละรอบ (ค่าเริ่มต้น 4) |
| `--screen-runs N`, `--confirm-runs N` | จำนวนครั้งต่อถ้อยคำและสถานการณ์ในขั้นถูก (ค่าเริ่มต้น 3) และต่อแขนและสถานการณ์ในขั้นสุดท้าย (ค่าเริ่มต้น 30 ตั้งได้ 4 ถึง 100) |
| `--propose-model`, `--screen-model`, `--confirm-model` | ค่าเริ่มต้น opus, haiku, sonnet ขั้นสุดท้ายควรใช้ model ที่คนใช้จริง |
| `--call-budget USD` | `--max-budget-usd` ของการเรียกแต่ละครั้ง ค่าเริ่มต้น 0.3 |
| `--out DIR`, `--json`, `--dry-run` | ที่เก็บ `report.json` กับ `proposed.txt` / แสดงรายงานเป็น JSON / แสดงแผนและค่าใช้จ่ายสูงสุดโดยไม่เรียก `claude` |
| `--work-dir DIR` | ที่เก็บโฟลเดอร์ของแต่ละการเรียก เลือกแบบเดียวกับ A/B |

**เพิ่ม scenario ให้ case** export `scenarios: [{ name, prompt(guidance), score(text) }, ...]` ไว้ข้าง `variants` คืองานเดียวกันในสามสถานการณ์ขึ้นไป ทุกอันยกเว้นอันสุดท้ายใช้เรียนรู้ อันสุดท้ายถูกกันไว้ ดูตอนขั้นสุดท้ายเท่านั้น ถ้อยคำที่เหมาะแต่กับสถานการณ์ที่เรียนมาจึงจะเห็น ให้ export `keep: [...]` ด้วย คือวลีที่ทุกแบบต้องยังมี (ชื่อไฟล์ คำสั่ง) แบบที่ทำวลีหายถูกทิ้ง ตัวอย่างคือ `import-request`

**ค่าใช้จ่ายและเวลา** การรันเทียบมาตรฐาน `import-request` วันที่ 28 พ.ย. 2026 (เช็ก headroom คัดกรองสองรอบ และยืนยันแขนละ 30 ครั้ง รวม 176 การเรียก) เสีย 2.44 ดอลลาร์ ใต้เพดาน 3 ดอลลาร์ ส่วนรุ่นแรกที่รันวันที่ 28 ต.ค. ใช้ 237 การเรียก เสีย 5.19 ดอลลาร์ การเรียกที่พลาดจะลองใหม่สูงสุดสามครั้ง และทุกครั้งนับเข้างบ ลองรัน `--dry-run` ก่อน

**เจออะไร และอะไรที่ยังไม่เจอ** เริ่มจากถ้อยคำเก่าที่ทำให้ agent เพิ่ม check เรียกฟังก์ชันตรงๆ ได้ 0 ครั้งจาก 60 มันเสนอถ้อยคำที่ได้ 42 ครั้งจาก 60 และ 17 จาก 20 ในสถานการณ์ที่ไม่เคยเห็น แต่ถ้อยคำที่คนปรับมือได้ราว 83% ในสถานการณ์แรก ขณะที่ของเครื่องได้ 65% เครื่องจึงยังไม่ชนะงานมือที่ตั้งใจทำ ใช้เมื่อยังไม่มีถ้อยคำที่ดี และอ่านคำตอบที่มันให้คะแนนก่อนเชื่อ ดูบันทึกการออกแบบ 2026-10-28

## session จริงโหลด skill ไหม? (ตรวจการเลือก skill แบบสด)

`scripts/micro/skill-routing` ถาม model ในการเรียกข้อความครั้งเดียวว่า 34 คำขอจะโหลด skill ไหน ส่วน `scripts/micro/routing-live.mjs` ถามใน session จริง: แต่ละคำขอแยกกัน ในโปรเจกต์ที่ตั้ง Stack Agent ไว้ (สำเนาของ `examples/sample-backend` หรือ `sample-cli` ถ้าคำขอเป็นเรื่อง command line) โหลด plugin ไว้ และปิด plugin กับ MCP server ของคุณเอง เครื่องมือตัวแรกที่ model เรียกเป็นตัวตัดสิน: Skill tool คือการโหลด skill นั้น เครื่องมืออื่นหรือไม่เรียกเลยคือ "ไม่โหลด skill" hook ปฏิเสธเครื่องมือทุกตัว (เครื่องมือยังอยู่ในรายการของ model ที่มันเลือกจึงเหมือนที่จะเลือกจริง) และ session ถูกหยุดที่การเรียกนั้น สิ่งที่ model ขอจึงไม่ถูกรัน และหนึ่งคำขอเสียราวหนึ่งรอบของ model

```bash
npm run micro:routing -- --model sonnet --budget 0.15 --runs 3 --dry-run
```

| ตัวเลือก | ความหมาย |
| --- | --- |
| `--model`, `--budget USD` | ต้องใส่ทั้งคู่ budget คือเพดานต่อ session (`--max-budget-usd`) |
| `--runs N` | จำนวน session ต่อคำขอ 1 ถึง 20 ค่าเริ่มต้น 3 |
| `--per-skill N`, `--near-miss N` | จำนวนคำขอจากสี่ข้อของแต่ละ skill (ค่าเริ่มต้น 2) และจากสิบข้อเกือบเกี่ยว (ค่าเริ่มต้น 3) หรือใช้ `--only 7,17,21` ระบุคำขอตามเลขในเคส |
| `--requests FILE` | ใช้คำขอของคุณเองแทน 34 ข้อของ case: JSON array ของ `{ "request": "...", "ok": ["verify"] }` โดย `ok` คือ skill ที่ถือว่าโหลดก่อนได้ถูก หรือ `["none"]` นับเลขจาก 1 ตามลำดับในไฟล์ และใช้แทน `--per-skill`, `--near-miss`, `--only` คำขอห้ามขึ้นต้นด้วย `-` ใช้ทดสอบคำอธิบายใหม่กับถ้อยคำที่ case ยังไม่เคยเห็น `scripts/micro/cases/skill-routing-extra.json` มีคำขอแบบนี้ 68 ข้อ |
| `--arms` | `full` (plugin นี้ตัวเดียว ค่าเริ่มต้น) และ/หรือ `full+superpowers` (คู่กับ obra/superpowers ต้องใส่ `--superpowers DIR`) session ที่ plugin ไม่โหลดถูกทำเครื่องหมาย invalid และทำให้การรันล้ม |
| `--project sample\|bare` | เริ่มในโปรเจกต์ตัวอย่าง (ค่าเริ่มต้น) หรือโฟลเดอร์ว่าง |
| `--work-dir DIR` | ที่เก็บโฟลเดอร์ของแต่ละ session ค่าเริ่มต้นคืออันแรกในโฟลเดอร์ temp ของระบบ, `C:\Users\Public`, `C:\ProgramData`, `/tmp` ที่ไม่มี `CLAUDE.md` อยู่ข้างบน ถ้ายังอ่านได้ การรันจะบอกรายการไฟล์นั้น |
| `--concurrency N`, `--timeout S`, `--total-budget USD` | จำนวน session พร้อมกัน (ค่าเริ่มต้น 3) วินาทีที่รอการเรียกเครื่องมือแรก (ค่าเริ่มต้น 120) และเพดานเงินทั้งหมด |
| `--dry-run`, `--json`, `--out DIR` | แสดงคำขอและค่าใช้จ่ายสูงสุดโดยไม่เรียก claude / แสดง JSON / ที่เก็บ `results.json` |

**ค่าใช้จ่าย** session ที่จบด้วยข้อความรายงานราว 0.05 ดอลลาร์ ส่วนที่ถูกหยุดที่การเรียกเครื่องมือแรกไม่รายงานค่าใช้จ่าย จึงวัดไม่ได้ budget รวมกันเป็น คำขอ x รอบ x arm x budget (แสดงก่อนเริ่ม) แต่ budget ตรวจหลังจบรอบของ model จึงเกินได้หนึ่งรอบ และ `--total-budget` หยุดไม่ให้เริ่ม session ใหม่ ตอนสร้างเครื่องมือนี้เริ่มไปราว 70 session

**อ่านพร้อมข้อจำกัด** มันวัดเฉพาะการเรียกเครื่องมือแรก: model ที่สำรวจก่อนแล้วโหลด skill ในอีกรอบนับเป็นพลาด คำขอแนว "หาว่าอะไรอยู่ที่ไหน" ในโปรเจกต์เล็กตอบด้วยการค้นหาได้โดยไม่เสียหาย "พลาด" ตรงนั้นจึงเป็นข้อมูลเรื่องนิสัย ไม่จำเป็นต้องเป็นความผิดพลาด บันทึกการออกแบบ (29 ต.ค. 2026) แสดงสิ่งที่มันพบ

**ไฟล์ memory ของคุณไปถึง session เว้นแต่คุณกันไว้** `--setting-sources project,local` ปิด settings ไม่ได้ปิด memory: claude อ่าน `CLAUDE.md` จากโฟลเดอร์ทำงานและทุกโฟลเดอร์ข้างบน และ `~/.claude/CLAUDE.md` บน Windows โฟลเดอร์ temp ของระบบอยู่ในโปรไฟล์ของคุณ `CLAUDE.md` ใน `C:\Users\<ชื่อคุณ>` จึงถูกอ่านโดยทุก session ที่เริ่มตรงนั้น `routing-live.mjs` เลยเลือกโฟลเดอร์ทำงานที่ไม่มีไฟล์แบบนี้อยู่ข้างบน และบอกเมื่อทำไม่ได้ `scripts/micro/run.mjs`, `scripts/micro/tune.mjs` และ `scripts/ab/run.mjs` ทำแบบเดียวกันและมี `--work-dir` เหมือนกัน แต่ละตัวพิมพ์ NOTE และบันทึก `memoryFilesRead` ในผลลัพธ์ เมื่อยังมีไฟล์ memory ไปถึง session `~/.claude/CLAUDE.md` ถูกอ่านไม่ว่า session จะรันที่ไหน จึงแสดงในรายการแต่ไม่ใช้ตัดสินโฟลเดอร์ `C:\Users\Public` กับ `/tmp` เปิดให้ทุกบัญชีบนเครื่องเขียนได้ ถ้าใช้เครื่องร่วมกัน ให้ตั้ง `--work-dir` เป็นโฟลเดอร์ที่มีแค่คุณเขียนได้ (บน Linux และ macOS โฟลเดอร์ `stack-agent-work` ที่เป็นของผู้ใช้อื่นจะไม่ถูกใช้) ดูบันทึกการออกแบบ (29 ต.ค. 2026)
