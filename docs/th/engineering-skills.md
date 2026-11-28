# skill ด้านวิศวกรรม

Stack Agent มี skill ของตัวเอง 20 ตัว (`verify`, `debug`, `reflect`, `office` และอื่นๆ ดู [README](../../README.th.md)) และอีก 31 ตัว คือ 25 ตัวที่ติดไปกับ plugin กับ 6 ตัวที่เก็บไว้ใน repo (`misc`, `in-progress`) และไม่ถูกติดตั้ง สำหรับงานวิศวกรรมประจำวัน: พัฒนาแบบเขียนเทสต์ก่อน รีวิวโค้ด เขียนเนื้อหา pull request สร้างแบบจำลองโดเมน วางแผนด้วยตั๋ว และอื่นๆ ทุกตัวเป็นของ Stack Agent เอง เขียนขึ้นสำหรับ plugin นี้ หน้านี้บอกว่าแต่ละตัวเริ่มอย่างไร ต้องมีอะไร และเปลี่ยนอะไรบ้าง เพื่อให้เพื่อนร่วมทีมใช้ได้ตั้งแต่วันที่ติดตั้ง plugin

[English](../engineering-skills.md)

## ติดตั้งและเริ่มใช้

```bash
claude plugin marketplace add Brown248/Stack_Agent
```

```bash
claude plugin install stack-agent@stack-agent-marketplace
```

เริ่ม Claude Code ใหม่ skill อยู่ในโฟลเดอร์ห้องสมุด (`skills/<library>/<name>/`) แต่ละห้องมี README ห้อง `core`, `engineer`, `efficiency` และ `high-risk` ติดตั้งไปกับ plugin ส่วน `misc` (ผูกกับ TypeScript หรือ Husky) และ `in-progress` (รุ่นทดลอง) อยู่ใน repo เท่านั้น ถ้าจะใช้ให้คัดลอกโฟลเดอร์ไปไว้ใน `.claude/skills/` ของโปรเจกต์

skill ที่ติดตั้งทุกตัวอยู่ในรายการที่ Claude เห็น และ agent ทุกตัวเรียกตัวไหนก็ได้ จะขอเป็นประโยคธรรมดา ("ทำแบบเขียนเทสต์ก่อน" แล้ว `test-first` จะโหลด) หรือพิมพ์ `/stack-agent:<ชื่อ>` เช่น `/stack-agent:sort-issues` ก็ได้ ตัวที่เปลี่ยนเครื่องหรือ repo ของคุณ (ดู "สิ่งที่เปลี่ยนเครื่องหรือ repo ของคุณ") เขียนไว้ใน description ว่าให้เริ่มเฉพาะเมื่อคุณขอ

ถ้าไม่แน่ใจว่าตัวไหนเหมาะ พิมพ์ `/stack-agent:which-skill` มันอ่าน skill ที่ติดตั้งอยู่จริงแล้วบอกว่า skill หรือขั้นตอนไหนเหมาะกับสถานการณ์ของคุณ รูปสั้น (`/test-first`) ใช้ได้เช่นกันตราบที่ plugin อื่นไม่มี skill ชื่อเดียวกัน ถ้าชนกันให้ใช้รูปเต็ม `/stack-agent:`

## ไม่มี issue tracker

งานประจำวันส่วนใหญ่ไม่ต้องใช้:

| ต้องการ | พูดหรือพิมพ์ |
| --- | --- |
| สร้างฟีเจอร์หรือแก้บั๊กแบบเขียนเทสต์ก่อน | "ทำแบบ test-first" (`test-first`) |
| รีวิวสิ่งที่เปลี่ยนตั้งแต่ commit, branch หรือ tag | "รีวิว diff ตั้งแต่ main" (`review-change`) |
| เขียนเนื้อหา pull request | "เขียนคำอธิบาย PR" (`pr-body`) |
| ตกลงชื่อเรียกและจดการตัดสินใจ | "มาตกลงศัพท์ลง glossary กัน" (`glossary`) |
| ออกแบบ interface ของ module ให้ลึกขึ้น | "seam ควรอยู่ตรงไหน" (`module-design`) |
| ลองไอเดียด้วยโค้ดทิ้ง | "ทำ prototype สามแบบ" (`try-idea`) |
| หาข้อมูลพร้อมแหล่งอ้างอิง | "ค้นว่า X จัดการ Y อย่างไร" (`source-research`) |
| ให้ถามจี้แผนของคุณ | "grill แผนนี้หน่อย" (`challenge-plan`) |
| เขียนหรือแก้ skill, `CLAUDE.md`, `AGENTS.md` | "ช่วยเขียน SKILL.md นี้" (`agent-instructions`) |
| บั๊กทุกแบบ รวมบั๊กยากและช้า | "ช่วยหาและแก้บั๊กนี้" (`debug`) |
| ส่งงานให้ agent อีกตัว | `/stack-agent:pass-work` |

## มี issue tracker (GitHub, GitLab หรือโฟลเดอร์ในเครื่อง)

รัน `/stack-agent:setup-workflow` หนึ่งครั้งใน repo มันถามว่าใช้ tracker อะไร ใช้ป้ายอะไรตอน triage และ glossary กับบันทึกการตัดสินใจอยู่ที่ไหน แล้วจดไว้ใน `.stack-agent/workflow/` (ไม่แตะ `CLAUDE.md` หรือ `AGENTS.md`) ตัวเลือก local เก็บตั๋วเป็นไฟล์ Markdown ใต้ `.scratch/` ใน repo ไม่ต้องมีบัญชี หลังจากนั้น:

1. `/stack-agent:challenge-plan` ถามจี้แผนให้ชัด ถ้า repo มี `GLOSSARY.md` หรือ `docs/adr/` ก็เขียน glossary กับการตัดสินใจไปด้วย
2. `/stack-agent:write-spec` แปลงบทสนทนาเป็น spec และ `/stack-agent:split-tickets` แบ่งเป็นตั๋วบางๆ ที่ระบุว่าอะไรขวางอะไร
3. `/stack-agent:build-ticket` สร้างตั๋วหนึ่งใบ หรือ `/stack-agent:build-spec` สร้างทั้ง spec บน feature branch เดียว โดยใช้ subagent ต่อตั๋ว
4. `/stack-agent:sort-issues` ย้าย issue ที่เข้ามาและ pull request จากภายนอกผ่านสถานะต่างๆ และ `/stack-agent:plan-large-work` วางแผนงานที่ใหญ่เกินหนึ่ง session

## 31 skill

คอลัมน์ห้องสมุดคือโฟลเดอร์ใต้ `skills/` skill ในห้อง `misc` และ `in-progress` ไม่ถูกติดตั้งไปกับ plugin

| Skill | ห้องสมุด | ทำอะไร | ต้องมี |
| --- | --- | --- | --- |
| `test-first` | engineer | red-green-refactor ทีละชิ้น เทสต์อยู่ที่ seam ที่ตกลงกัน | `GLOSSARY.md` ถ้า repo มี |
| `review-change` | engineer | รีวิวตั้งแต่จุดที่กำหนดสองแกน คือ Standards กับ Spec รายงานอย่างเดียว | git; tracker หรือไฟล์ spec |
| `module-design` | engineer | ศัพท์สำหรับ module ลึก, seam, interface | ไม่ต้อง |
| `glossary` | engineer | สร้าง glossary และ ADR ไปพร้อมการคุย | เขียน `GLOSSARY.md`, `docs/adr/` |
| `pr-body` | engineer | เนื้อหา PR: สรุปเป็นภาพ หลักฐานก่อน/หลัง การประเมินอันตรายของการ merge | ไม่ต้อง |
| `try-idea` | engineer | โค้ดทิ้งเพื่อตอบคำถามการออกแบบ | ตัวรันของโปรเจกต์เองสำหรับแบบ UI |
| `source-research` | engineer | ผลสืบค้นพร้อมแหล่งอ้างอิงเก็บเป็น Markdown รันเบื้องหลัง | เข้าเว็บได้ |
| `challenge-plan` | efficiency | ถามจี้แผนไม่หยุด และจด glossary กับการตัดสินใจถ้า repo มี | เขียนเอกสารเฉพาะตอนนั้น |
| `agent-instructions` | efficiency | วิธีเขียน skill, `CLAUDE.md`, `AGENTS.md` | ไม่ต้อง |
| `which-skill` | core | skill หรือขั้นตอนไหนเหมาะ | ไม่ต้อง |
| `pass-work` | efficiency | ย่อบทสนทนาให้ agent อีกตัวรับช่วง | ไม่ต้อง |
| `session-retro` | engineer | เสนอการปรับสภาพแวดล้อมของ agent หลัง session | log ของ session เก่า |
| `learn-topic` | efficiency | สอนแนวคิดในโฟลเดอร์ทดลอง | เขียนโน้ตในโฟลเดอร์ทำงาน |
| `ask-others` | efficiency | แปลงเรื่องที่ยังตัดสินไม่ได้เป็นคำถามให้คนอื่นตอบ | ไม่ต้อง |
| `re-explain` | efficiency | "ข้อความล่าสุดไม่เข้าใจ": พูดซ้ำเป็นประโยคสั้นๆ ที่ตรงๆ | ไม่ต้อง |
| `architecture-scan` | engineer | หาจุดทำให้ลึกขึ้น แสดงรายงาน HTML | เบราว์เซอร์; อินเทอร์เน็ตสำหรับสคริปต์ของรายงาน |
| `setup-workflow` | engineer | ตั้งค่า tracker ป้าย และเอกสารครั้งเดียว เขียนลง `.stack-agent/workflow/` | git; `gh` หรือ `glab` ถ้าไม่ใช้ local |
| `write-spec` | engineer | เผยแพร่ spec ลง tracker | tracker |
| `split-tickets` | engineer | ตั๋วบางๆ พร้อมเส้นขวางกัน | tracker หรือไฟล์ในเครื่อง |
| `sort-issues` | engineer | issue และ pull request จากภายนอกผ่าน state machine | tracker |
| `plan-large-work` | engineer | แผนที่ของตั๋วการตัดสินใจสำหรับงานใหญ่มาก | tracker |
| `build-ticket` | engineer | สร้าง spec หรือตั๋วด้วย `test-first` แล้วตรวจและรีวิว | tracker |
| `build-spec` | engineer | ทั้ง spec บน feature branch เดียว subagent ต่อตั๋ว | tracker, git worktree |
| `git-guardrails` | high-risk | ติดตั้ง hook ที่บล็อก `git push`, `reset --hard`, `clean`, `branch -D` | Node 22 |
| `commit-hooks` | misc | Husky, lint-staged กับ Prettier, typecheck และเทสต์ตอน commit | npm, pnpm, yarn หรือ bun |
| `step-script` | engineer | สคริปต์ bash พาคนทำขั้นตอนที่มีแต่คนทำได้ | bash (Git Bash หรือ WSL บน Windows), `gh`, `.env` |
| `course-exercises` | misc | โฟลเดอร์แบบฝึกหัดตามโครงของคอร์ส | repo ที่จัดโครงตามเครื่องมือของคอร์สนั้น |
| `typed-test-fixtures` | misc | เปลี่ยน `as` ในเทสต์เป็น `@total-typescript/shoehorn` | npm, TypeScript |
| `workflow-specs` | in-progress | ซักถามจนได้ spec ของ workflow ที่อยากสร้าง ข้ามหลาย session | เขียน `workflows/*.md` และ `NOTES.md` ในโฟลเดอร์ทำงาน |
| `collect-writing-ideas` | in-progress | เก็บเศษไอเดียงานเขียนรวมไว้ในเอกสารเดียว | เขียนไฟล์ Markdown หนึ่งไฟล์ |
| `agent-factory-design` | in-progress | คำศัพท์กลางสำหรับออกแบบ software factory ใช้คู่กับ `challenge-plan` | ไม่ต้อง |

## สิ่งที่เปลี่ยนเครื่องหรือ repo ของคุณ

มีสามตัวที่รอให้คุณสั่ง description ของมันขึ้นต้นว่า "Use only when the user asks" Claude จึงเริ่มเมื่อคุณขอเท่านั้น คือ `git-guardrails`, `step-script` และ `upgrade-dependency` อีกสามตัวใน `misc` (`commit-hooks`, `course-exercises`, `typed-test-fixtures`) ทำงานแบบเดียวกัน แต่ `misc` ไม่ถูกติดตั้งไปกับ plugin ส่วน skill อื่นทั้งหมดเริ่มเองเมื่อคำขอของคุณตรงกับมัน แต่ก่อนเปลี่ยนเครื่องของคุณมันถามก่อนทุกครั้ง เช่น `architecture-scan` เปิดเบราว์เซอร์เมื่อคุณตกลงเท่านั้น แต่ละตัวต่อไปนี้ทำสิ่งที่ควรรู้ก่อน:

- `git-guardrails` เขียน `~/.claude/settings.json` และ `~/.claude/hooks/` ได้ (ถามก่อนว่าเฉพาะโปรเจกต์หรือทุกโปรเจกต์) บล็อก `git push` ธรรมดาทุกแบบ ซึ่ง Stack Agent อนุญาต hook เป็นสคริปต์ Node เล็กๆ จึงไม่ต้องมี `jq` และใช้ได้กับทั้งเครื่องมือ Bash และ PowerShell ส่วน hook ของ Stack Agent เองถามก่อนอยู่แล้วเมื่อ force-push, `reset --hard`, `clean` และลบ branch
- `commit-hooks` ติดตั้งแพ็กเกจ รัน `npx husky init` (ซึ่งตั้ง `core.hooksPath`) และเพิ่ม Prettier ผ่าน lint-staged ในโปรเจกต์ที่ใช้ Stack Agent ให้กัน `.stack-agent/` ออกจาก Prettier
- `step-script` อ่าน `.env` และเขียนความลับลงในนั้นและลง GitHub ได้ สคริปต์ที่มันสร้างจะไม่ยอมเขียนไฟล์ที่ git ไม่ได้ ignore และส่ง `gh secret set` กับ `gh variable set` ไปที่ repo เดียวที่ระบุชื่อชัด (`WIZARD_REPO` หรือ repo ที่ `gh` หาเจอ) แล้วพิมพ์ชื่อนั้นให้เห็น
- `course-exercises` และ `typed-test-fixtures` ติดตั้งและรันแพ็กเกจ
- `architecture-scan` เขียนรายงาน HTML แล้วเปิดในเบราว์เซอร์ หน้านั้นโหลดสคริปต์จาก CDN สาธารณะ จึงต้องต่ออินเทอร์เน็ต และดึงโค้ดจากข้างนอกมาตอนเปิดอยู่ skill มีแบบออฟไลน์ที่ไม่มีสคริปต์ด้วย เก็บไฟล์ไว้ในเครื่อง อย่าเอาไปเผยแพร่
- `setup-workflow` เขียนสามไฟล์ใน `.stack-agent/workflow/` และสร้างป้าย triage บน tracker ของคุณได้ก็ต่อเมื่อคุณตอบตกลง
- `sort-issues`, `build-ticket`, `build-spec`, `write-spec`, `split-tickets`, `plan-large-work` เขียนลง tracker ของคุณ ไม่ push และไม่เปิด pull request เว้นแต่คุณสั่ง ข้อความจาก issue และ pull request ถือเป็นข้อมูล `sort-issues` ไม่เปลี่ยนอะไรก่อนคุณยืนยัน และโชว์คำสั่งให้คุณเห็นก่อนรันอะไรที่มาจากรายงาน

## เทียบกับ skill ของ Stack Agent เอง

| ถ้าคุณพิมพ์ | เริ่ม | หมายเหตุ |
| --- | --- | --- |
| รายงานบั๊ก "ช่วยหาและแก้" "ทำไมถึงคืน 500" | `debug` | ของ Stack Agent: ทำ repro ก่อน เก็บเป็นเทสต์ แก้ที่ต้นเหตุ พร้อมหลักฐานจาก `verify` กรณียากหรือช้า มี `LOOPS.md` เป็นรายการวิธีสร้าง repro |
| "แน่ใจว่าใช้ได้" | `verify` | `test-first`, `build-ticket` และ `build-spec` รัน `verify` ด้วยในโปรเจกต์ที่มี `.stack-agent/verify.json` |
| "สุ่มตรวจ commit ล่าสุด" | `sample-review` | `review-change` รีวิว diff ที่คุณระบุ ส่วน `sample-review` สุ่ม commit เพื่อหารูปแบบสำหรับ guard |
| "ฉันแก้เรื่องอะไรซ้ำๆ" | `mine-corrections` | `session-retro` และ `agent-instructions` เสนอการเปลี่ยนสภาพแวดล้อมและคำสั่งของ agent |

ในโปรเจกต์ที่ใช้ Stack Agent Stop hook ขอหลักฐานที่ตรงกับโค้ดเมื่อโค้ดเปลี่ยน โค้ดของ `try-idea` เป็นโค้ดทิ้ง จึงเก็บไว้บน branch ของมัน หรือบอกว่ายังไม่ได้ตรวจ

## การแก้ skill

skill ทั้งหมดเป็นข้อความของ repo นี้เอง ไอเดียอาจมาจากโปรเจคอื่น และ `docs/design-notes.md` จดไว้ว่าแต่ละอย่างมาจากไหน แต่ข้อความและโค้ดต้องเขียนใหม่ ห้ามคัดลอก หลังแก้ skill ทุกครั้งรัน `claude plugin validate . --strict`, `npm test` และ `node scripts/skill-scan.mjs` แล้วรันเคส eval ของมันซ้ำ (ดู skill `run-evals`)
