# บันทึกการเปลี่ยนแปลง

สิ่งที่เปลี่ยนในแต่ละรุ่นของ Stack Agent เวลาออกรุ่นใหม่ ให้เปลี่ยน `version` ใน `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` และ `package.json` พร้อมกัน แล้วเพิ่มหัวข้อในไฟล์นี้ พอ push tag `vX.Y.Z` GitHub Release จะถูกสร้างจากหัวข้อนั้น (`.github/workflows/release.yml`)

[English](CHANGELOG.md)

## 0.7.0 (2026-11-28)

เครื่องมือใน `.stack-agent/bin/` เปลี่ยน (`verify.mjs`, `guard.mjs`, `feature-map.mjs`, `api-map.mjs`, `init.mjs` และไฟล์ใหม่สองไฟล์ `lib/cli-text.mjs` กับ `lib/messages.mjs`) จึงให้รัน `init` ใหม่หนึ่งครั้งในแต่ละโปรเจคเพื่อรีเฟรช

### เพิ่ม

- skill อยู่ในโฟลเดอร์ห้องสมุด `skills/<library>/<name>/` แต่ละห้องมี README ภาษาอังกฤษและไทย ห้อง `core` (ตัว Stack Agent เอง), `engineer`, `efficiency` และ `high-risk` ติดไปกับ plugin โดยไล่ชื่อทีละตัวในช่อง `skills` ใหม่ของ `.claude-plugin/plugin.json` ส่วน `misc` (`typed-test-fixtures`, `course-exercises`, `commit-hooks` ที่ผูกกับ TypeScript หรือ Husky) และ `in-progress` อยู่ใน repo เท่านั้น ไม่ถูกติดตั้งแล้ว รายชื่อห้องอยู่ใน `scripts/lib/skills.mjs`
- agent ทุกตัวเรียก skill ไหนก็ได้ ไม่มี skill ไหนตั้ง `disable-model-invocation` แล้ว 28 ตัวที่เคยตั้งได้ description แบบ "Use when ..." พร้อมคำที่คนพิมพ์ ตัวที่ติดตั้งแพ็กเกจหรือแก้ hook หรือ settings ขึ้นต้นว่า "Use only when the user asks" skill ที่เคยบอก agent ให้ขอผู้ใช้พิมพ์ skill อื่น ตอนนี้เรียกผ่าน Skill tool เลย และ `which-skill` แสดงห้องสมุดของแต่ละ skill
- 11 skill ที่ยังเป็นข้อความต้นฉบับแก้นิดหน่อย (`session-retro`, `learn-topic`, `ask-others`, `architecture-scan`, `step-script`, `commit-hooks`, `typed-test-fixtures`, `course-exercises`, `workflow-specs`, `collect-writing-ideas`, `agent-factory-design`) ถูกเขียนใหม่ในแบบของ Stack Agent และผูกกับ verify, guard, `.stack-agent/` และ skill อื่น `learn-topic` รวมรูปแบบไฟล์ไว้ใน `FILE-FORMATS.md` ไฟล์เดียว ส่วน `agent-factory-design` ใช้ `SERVICES.md` ไฟล์เดียวแทนแบบสำรวจผลิตภัณฑ์สี่ไฟล์
- `skills/in-progress/`: `workflow-specs`, `collect-writing-ideas` และ `agent-factory-design` ไม่ติดไปกับ plugin
- hook ของ shell อ่าน path แบบ Windows ที่อยู่ในเครื่องหมายคำพูดผิด (`"C:Program FilesGitcmdgit.exe" commit --no-verify` ตัด backslash ทิ้งหมด) session หลักจึงเลี่ยงการปฏิเสธ `--no-verify` ได้ ตอนนี้เครื่องหมายคำพูดของ Bash ทำตาม POSIX (backslash escape แค่ `$`, backtick, `"`, `` และขึ้นบรรทัดใหม่) ส่วน PowerShell ไม่มีการ escape ด้วย backslash เลย และแก้เพิ่มระหว่างลองออฟฟิศจริง: ตำแหน่งในทีมเคยแก้หรือลบ `.stack-agent/team.md` ผ่าน shell ได้ การลบไฟล์และ link หลุดการเช็กพื้นที่ และ `office.mjs` เคยยอมรับ verify ที่ผ่านแต่รันกับโค้ดเวอร์ชันเก่า
- **ทีมเรียนรู้ได้** ตำแหน่งใหม่ `team-coach` ทำหลัง auditor จดบทเรียนและตัวเลขใน `.stack-agent/experience/` (`node .stack-agent/bin/experience.mjs`) ทุกตำแหน่งอ่านบทเรียนของตัวเองตอนเริ่มตั๋ว การเปลี่ยน JD, skill หรือกฎเป็นข้อเสนอที่มีหลักฐาน และ skill ใหม่ `apply-lesson` เป็นตัวลงมือแก้ ค่าเริ่มต้น (`apply: auto-if-proven`) คือ lead ใช้ข้อเสนอที่พิสูจน์แล้วเอง แต่ข้อเสนอที่ตัดหรือผ่อนกฎ check หรือขั้นตอนต้องรอคนเสมอ บทเรียนเกี่ยวกับตัว Stack Agent จะส่งไป repo ของมันเป็น GitHub issue (`experience.mjs share` ตัดข้อมูลส่วนตัวออก และจดไว้ใน `.stack-agent/experience/shared.jsonl`) ก็ต่อเมื่อเจ้าของตกลงครั้งเดียว ซึ่ง `init` เป็นคนถาม (`--share-lessons yes|no`) ตั้งค่า `apply`, `store`, `upstream` (ค่าเริ่มต้น `false`) และ `repo` ได้ใน `.stack-agent/experience.json` ซึ่งเป็นไฟล์ที่ถูกกันไว้
- **ออฟฟิศ** ทีม agent ตำแหน่งคงที่ แต่ละตำแหน่งมี JD (`docs/th/office.md`): `team-lead`, `team-architect`, ตำแหน่งเขียนโค้ด (`team-builder` หรือ `team-backend` กับ `team-frontend` เมื่อโปรเจคแยกส่วน, `team-database`, `team-devops`), `team-tester`, `reviewer`, `team-security`, `team-docs` และอีกสี่ตำแหน่งที่ช่วยให้ทีมซื่อตรง: `team-integrator` (เช็กว่าส่วนของตำแหน่งเขียนโค้ดต่างๆ ต่อกันได้), `team-cartographer` (ทำให้แผนที่ API, feature, flow ตรงกับโค้ด), `team-rulekeeper` (เสนอกฎ guard, check ใน verify และกฎให้คนอนุมัติ) และ `team-auditor` (ทำงานเป็นคนสุดท้าย รันหลักฐานของทุกตั๋วที่เสร็จซ้ำเอง) ทำงานใหญ่ผ่าน `.stack-agent/office/board.md` แล้วรายงานกลับ skill `office` เริ่มทีมเมื่อคนส่งงานมา `init` เขียน `.stack-agent/team.md` จากโฟลเดอร์ของโปรเจค (ตำแหน่งไหนแก้ไฟล์ไหนได้) และใส่ `.stack-agent/office/` ใน .gitignore hook ปฏิเสธการแก้ไฟล์นอกพื้นที่ของตำแหน่ง และการ commit หรือ push ของตำแหน่งในทีม `scripts/office.mjs` ไม่ยอมรับตั๋วที่บอกว่าเสร็จแต่ไม่มีหลักฐาน ให้รัน `init` ใหม่เพื่อได้ `office.mjs`, `lib/team.mjs` และ `team.md`
- **เปลี่ยนชื่อ skill** ทุก skill มีชื่อของตัวเองแล้ว และคำสั่งเปลี่ยนตาม: `wayfinder` เป็น `plan-large-work`, `grilling` เป็น `challenge-plan`, `codebase-design` เป็น `module-design`, `improve-codebase-architecture` เป็น `architecture-scan`, `domain-modeling` เป็น `glossary`, `to-spec` เป็น `write-spec`, `to-tickets` เป็น `split-tickets`, `to-questionnaire` เป็น `ask-others`, `implement` เป็น `build-ticket`, `implement-spec` เป็น `build-spec`, `retro` เป็น `session-retro`, `writing-for-agents` เป็น `agent-instructions`, `loop-me` เป็น `workflow-specs`, `writing-fragments` เป็น `collect-writing-ideas`, `software-factory` เป็น `agent-factory-design`, `migrate-to-shoehorn` เป็น `typed-test-fixtures`, `scaffold-exercises` เป็น `course-exercises`, `tdd` เป็น `test-first`, `pr` เป็น `pr-body`, `code-review` เป็น `review-change`, `research` เป็น `source-research`, `triage` เป็น `sort-issues`, `handoff` เป็น `pass-work`, `teach` เป็น `learn-topic`, `prototype` เป็น `try-idea`, `setup-pre-commit` เป็น `commit-hooks` ให้พิมพ์ `/stack-agent:<ชื่อใหม่>` ชื่อเก่าใช้ไม่ได้แล้ว ข้อความและโค้ดสุดท้ายที่ยังตรงกับโปรเจคต้นทาง (template ของ `step-script`, ไฟล์รูปแบบสองไฟล์, template รายงานสถาปัตยกรรม และบางท่อนใน skill แปดตัว) ถูกเขียนใหม่ และตรวจข้อเท็จจริงกับเครื่องมือปัจจุบันแล้ว
- ขั้นตอนธุรกิจ: `.stack-agent/flow-map.md` เก็บแต่ละขั้นตอนธุรกิจที่วิ่งข้ามหลายฟีเจอร์ (สั่งซื้อ จ่ายเงิน จัดส่ง คืนเงิน) เป็นตารางของขั้น ว่าแต่ละขั้นอยู่ที่ไหน เปลี่ยนสถานะอะไร มีกฎธุรกิจอะไร ไปขั้นไหนต่อ และ check ไหนพิสูจน์ `scripts/flow-map.mjs` (`init` คัดลอกให้ และ CI รันเมื่อมีแผนที่) fail เมื่อตำแหน่ง check หรือขั้นถัดไปหายไป skill `business-flow` ร่าง flow จากโค้ดและถามคนเรื่องกฎที่โค้ดบอกไม่ได้ และก่อนงานใหญ่จะบอกว่างานแตะ flow ไหน skill อีกสิบตัวอ่าน flow ที่งานของมันแตะ ให้รัน `init` ใหม่เพื่อได้เครื่องมือตัวนี้
- skill ใหม่สี่ตัวในห้อง `engineer`: `spec-to-checks` (เปลี่ยน spec เป็น check ใน `verify.json` ที่ fail ก่อนเขียนโค้ด), `security-review` (ตรวจงานที่แก้หา injection, auth ที่ขาด, รหัสลับรั่ว และอื่นๆ ส่งแต่ละข้อให้ agent `finding-verifier` ยืนยัน แล้วรายงานเฉพาะข้อที่ยืนยันแล้ว), `safe-refactor` (รัน verify เต็มก่อนแก้ครั้งแรกและหลังแก้ครั้งสุดท้าย เพิ่ม check ตรึงพฤติกรรมที่ยังไม่มีอะไรครอบ และไม่แก้ค่าที่คาดไว้) และ `upgrade-dependency` (อ่าน changelog ข้ามทีละ major version และรัน verify ทุกครั้ง ใช้ได้กับทุก package manager) ทุกตัวมี eval case `upgrade-dependency-plan` ได้ 1.00 เมื่อมี plugin และ 0.44 เมื่อไม่มี (อย่างละ 3 รอบ 2026-11-27) แบบไม่มี plugin ไม่มีรอบไหนวางแผนรัน verify ก่อนและหลังเลย ส่วนอีกสามเคสต้องใช้ Bash ซึ่ง `claude plugin eval` ไม่ยอมรันบน Windows ที่ไม่มี sandbox จึงยังไม่ได้รัน
- skill `sdlc` และ `stlc` กับ `docs/lifecycle.md`: แต่ละเฟสของ SDLC และ STLC อยู่ตรงไหนใน Stack Agent อะไรเป็นหลักฐานของเฟสนั้น และเฟสไหนยังไม่มี skill รองรับ ใช้เฉพาะเฟสที่งานต้องใช้ และไม่เขียนเอกสารแผนหรือเอกสารทดสอบถ้าไม่มีคนขอ มี eval case `sdlc-routing` และ `stlc-routing` รันแล้วผ่าน 3 จาก 3 รอบทั้งสองเคส และโหลด skill ทุกรอบ (2026-11-27 ค่าใช้จ่ายรวม $2.49) รอบที่ไม่มี plugin ก็ผ่านเหมือนกัน เคสนี้จึงบอกได้แค่ว่า Claude หยิบ skill มาใช้ ยังไม่ได้บอกว่าคำตอบดีขึ้น
- skill ด้านวิศวกรรม productivity และการตั้งค่า เริ่มจาก skill ของ mattpocock/skills (MIT) แล้วถูกเปลี่ยนชื่อและเขียนใหม่ให้เป็นของ Stack Agent เอง agent ทุกตัวเริ่มตัวไหนก็ได้เมื่อคำขอตรง ตัวที่ติดตั้งแพ็กเกจ แก้ hook หรือการตั้งค่า หรือแตะ `.env` ขึ้นต้นว่า "Use only when the user asks" ชื่อที่เคยมีชื่อผู้เขียนคือ `which-skill`, `setup-workflow`, `re-explain`, `step-script` และ `git-guardrails` `grill-me` กับ `grill-with-docs` เป็นตัวเลือกของ `challenge-plan` และ `diagnosing-bugs` เป็นส่วนหนึ่งของ `debug` (`debug/LOOPS.md` รวมวิธีสร้าง repro สคริปต์ให้คนช่วยทำเป็น Node) `docs/th/engineering-skills.md` (และฉบับอังกฤษ) บอกว่าแต่ละตัวเริ่มอย่างไร ต้องมีอะไร และเปลี่ยนอะไร
- เคสย่อยต่อฟีเจอร์ใน feature map: หัวข้อเสริม `### Cases: <ฟีเจอร์>` พร้อมตาราง `Case | Expected | Check` ใต้ตารางหลัก เคสที่ช่อง check เป็น `-` เป็นคำเตือนเพื่อให้เห็นช่องว่าง เคสที่อ้าง check ที่ไม่มี เคสหรือหัวข้อซ้ำ หรือหัวข้อของฟีเจอร์ที่ไม่อยู่ในตาราง ถือว่า drift `feature-map.mjs --suggest` พิมพ์ใต้บรรทัด drift แต่ละบรรทัดว่าไฟล์หรือ anchor ที่ย้ายไปอยู่ที่ไหนและชื่อ check ที่ใกล้ที่สุดที่ยังไม่มีใครใช้ (อ่านอย่างเดียว) ตัวตรวจยังเตือนเมื่อมี verify check ที่ไม่มีแถวหรือเคสไหนอ้าง skill `feature-map` บอกวิธีหาเคสของฟีเจอร์และวิธีซ่อมแผนที่หลัง refactor (แถวที่โค้ดหายไปแล้วอยู่ต่อ ใส่ `TODO` ให้คนตัดสิน) eval case `feature-map-repair` และ `feature-map-lookup` ได้ 1.00 เมื่อมี plugin เทียบ 0.67 เมื่อไม่มี (แขนละ 6 รอบ) ส่วน `feature-map-repair` 0.97 เทียบ 0.80 รัน `init` ซ้ำในโปรเจกต์เพื่อรีเฟรชเครื่องมือใน `.stack-agent/bin/` เครื่องมือรุ่นเก่าข้ามหัวข้อใหม่
- `setup-workflow` เขียนค่าตั้งของ tracker ป้าย triage และเอกสารโดเมนลง `.stack-agent/workflow/` skill ที่ใช้ tracker อ่านจากที่นั่น และไม่สร้าง `docs/agents/` หรือแก้ `CLAUDE.md` / `AGENTS.md` อีก
- eval case `tdd-test-first`, `pr-body-shape` และ `domain-modeling-terms` (รันด้วย `--allow-tools Write Edit`): กับ skill ที่เขียนใหม่ มี plugin ได้ 1.00 ทุกเคส (ผ่าน 6 จาก 6 รอบ) ส่วนแขนที่ไม่มี plugin ได้ 0.63, 0.22 และ 0.00 (แขนละ 6 รอบ) `pr-body-shape` ตอนแรกได้ 0.94, 0.83 และ 0.89 หลังเขียนใหม่ แล้วแก้ด้วยสองบรรทัด เคส Bash `code-review-finds-bug` และ `debug-loop-first` เขียนไว้และเทสต์ว่าสร้างสิ่งที่ตัวตรวจจะตรวจ แต่ยังไม่ได้รันบนเครื่องที่เขียน `.github/workflows/evals.yml` รันชุด eval บน GitHub ด้วยมือเมื่อมี secret `ANTHROPIC_API_KEY` เสียเงินจึงไม่มีตัวสั่งอื่น เทสต์รันสองขั้นตอน shell ของมันด้วย `claude` ปลอมที่แค่จดอาร์กิวเมนต์
- `skill-routing-imported.json` (30 คำขอที่เขียนสำหรับ skill เหล่านี้) ไว้ข้างไฟล์คำขออื่นสำหรับ `routing-live.mjs --requests`: Sonnet เลือกถูก 108 จาก 120 session ไม่เคยเริ่ม skill ที่ให้คนสั่งเองอย่างเดียว และ 34 คำขอของ skill ของ Stack Agent เองยังได้ 68 จาก 68
- `verify.mjs --doctor`: ตัวเช็กความพร้อมที่อ่านอย่างเดียว ไม่เปลี่ยนอะไรและไม่เปิด server มันหาโปรแกรมของเทสต์ server และ command check แต่ละตัวใน `PATH` (บน Windows นับ `PATHEXT` ด้วย) เช็ก `.cmd` หรือ `.bat` ที่ใส่ใน `args` บน Windows, `cwd` ที่ไม่มี, พอร์ตของ server ที่ถูกใช้อยู่, Node ที่เก่ากว่า 22, `git` เมื่อเปิดขั้น `against` และโฟลเดอร์หลักฐานที่เขียนไม่ได้ พิมพ์หนึ่งบรรทัดต่อหนึ่งปัญหาพร้อมบอกว่าต้องทำอะไร ออกด้วย 0 เมื่อพร้อม และ 2 เมื่อไม่พร้อม
- `init --check` พิมพ์ "setup is not proven yet" เมื่อ `verify` ไม่เคยรันในโปรเจค รอบล่าสุดไม่ผ่าน หรือรันแค่บางส่วน เป็นแค่หมายเหตุ exit code จึงไม่เปลี่ยน skill `stack-agent-init` จบด้วยการรัน `verify` เต็มหนึ่งรอบกับ `guard` หนึ่งรอบ
- บรรทัดสรุปผลเป็นไทยง่ายๆ ของ `verify`, `guard`, `feature-map`, `api-map`, `verify --doctor` และ `init` (`scripts/lib/cli-text.mjs`) ใช้เฉพาะเมื่อ `language` เป็น `th` และผลลัพธ์ออกที่หน้าจอ terminal ส่วน pipe, log ของ CI, agent ที่รันเครื่องมือ และ `--json` ยังได้ข้อความอังกฤษเหมือนเดิมทุกตัวอักษร
- eval case `grilling-first-round`, `codebase-design-seam`, `prototype-throwaway` และ `writing-for-agents-fix` (รันด้วย `--allow-tools Write Edit`) แต่ละเคสมีเทสต์ตรวจว่ามันวางสถานะที่จะตรวจจริง คะแนนอยู่ใน `docs/design-notes.md`
- eval case `handoff-brief` (รันด้วย `--allow-tools Write`) กับ plugin ผ่าน 6 จาก 6 รัน ไม่มี plugin 0 จาก 6 ดู `docs/design-notes.md` ว่าส่วนต่างบอกอะไรได้และบอกอะไรไม่ได้
- `skill-routing-heldout.json` และ `skill-routing-heldout2.json` (ไฟล์ละ 12 คำขอ) สำหรับ `routing-live.mjs --requests` ไว้วัดการเลือก skill กับคำขอที่ไม่ได้ใช้ปรับคำอธิบาย
- **กล่องบทเรียน** `node scripts/lesson-inbox.mjs` อ่าน issue "Lesson from a project:" ที่ `experience.mjs share` เปิดไว้ หาไฟล์ skill หรือ agent ของแต่ละ target จับกลุ่มรายงานที่คล้ายกัน เรียงตามจำนวนรายงานที่ไม่ซ้ำ และติดธง target ที่ไม่มีอยู่ การแก้ที่ผ่อนกฎ และข้อความที่พูดกับคนอ่าน (ซึ่งจะถูกซ่อน) skill ใหม่ `lesson-inbox` เปลี่ยนกลุ่มบนสุดเป็นการแก้เล็กๆ ด้วยคำของ Stack Agent เอง พิสูจน์ด้วย eval หรือ micro case และไม่ commit ดู `docs/th/lesson-inbox.md`
- ข้อเสนอของ coach ใส่หัวข้อ `## Replay` ได้ (ตำแหน่ง สถานการณ์ เกณฑ์ผ่าน) lead ลองซ้ำด้วย `experience.mjs prove P<n>` คือเรียกตำแหน่งนั้นแบบคำสั่งเดิมรอบหนึ่ง แบบข้อความใหม่รอบหนึ่ง ให้ `stack-agent:judge` ตัดสินโดยไม่รู้ว่าแบบไหน แล้วเก็บผลใน `.stack-agent/experience/proofs/` นับเป็นหลักฐานเฉพาะเมื่อผลดีขึ้นจริง `auto-if-proven` เลยใช้ข้อเสนอได้จริงแล้ว skill office ยังบอกด้วยว่าคนปิดตั๋วได้มีแค่เจ้าของตั๋ว หรือผลตรวจของ auditor
- ข้อความภาษาไทยรอบแรก: ถ้าตั้ง "language": "th" (หรือ STACK_AGENT_LANG=th) และรันใน terminal บรรทัดแต่ละขั้นของ verify หมายเหตุ baseline ของ guard บรรทัดที่ api-map ไม่ตรงกับโค้ด ผลของ flow-map และรายการตั้งค่าที่ยังไม่เสร็จ หมายเหตุ และคำถามเรื่องแชร์บทเรียนของ init จะเป็นภาษาไทย ข้อความตอนเริ่ม session บอก agent ให้อธิบายผลของ hook และ verify เป็นภาษาไทยง่ายๆ ภาษาอังกฤษเหมือนเดิมทุกตัวอักษร ดู docs/th/language.md รัน init อีกครั้งเพื่อให้ .stack-agent/bin ได้ของใหม่
- `scripts/release-notes.mjs --check` ใช้เช็กรุ่นอย่างเดียว (พิมพ์สรุปบรรทัดเดียว ไม่เขียนไฟล์) และ [docs/th/releasing.md](docs/th/releasing.md) บอกวิธีออกรุ่นและวิธีทำ Release ย้อนหลังเอง เป็นเครื่องมือของ repo นี้เอง ไม่มีอะไรเปลี่ยนในสิ่งที่โปรเจกต์ติดตั้ง
- ตัวจูนถ้อยคำ (`npm run tune`) เช็ก headroom ก่อน ถ้าถ้อยคำตอนนี้ผ่าน 9 ใน 10 บน sonnet แล้วก็หยุด พิมพ์งบกับราคาต่อครั้งก่อนเรียกอะไร คัดกรองบน haiku แบบ Pareto front สองสถานการณ์ ยืนยันบน sonnet แขนละ 30 ครั้ง เทียบของเดิมกับไม่มีข้อความด้วย Fisher ด้านเดียว `--compare` เพิ่มแขนได้ เขียน `proposed.patch` คู่กับ `proposed.txt` micro case 8 ตัวได้สถานการณ์เพิ่มตัวละสอง (`scripts/micro/cases/scenarios/`) เลยจูนได้ ดู docs/th/skill-tuning.md

### เปลี่ยน

- `git-guardrails` เป็นสคริปต์ Node แทนสคริปต์ bash ที่ต้องมี `jq` คุมทั้งเครื่องมือ Bash และ PowerShell เห็น `git -C dir push` และ `bash -c "git push"` (`tests/git-guardrails.test.mjs`)
- `skills/step-script/template.sh` ไม่ยอมเขียน `.env` ถ้า git ไม่ได้ ignore มัน และส่ง `-R owner/repo` (`WIZARD_REPO` หรือที่ `gh` หาเจอ) ให้ `gh secret set` กับ `gh variable set` พร้อมพิมพ์ชื่อ repo
- ข้อเท็จจริงที่อัปเดตให้ทัน: Tailwind v4 browser build กับ Mermaid 12 ในรายงานสถาปัตยกรรม (ตอนนี้มีแบบออฟไลน์ด้วย), `bun.lock`, ค่าเริ่มต้นของ Prettier 3, `@total-typescript/shoehorn` เป็น dev dependency, `searchParams` ของ Next.js ที่เป็น promise, วิธีที่ `AGENTS.md` กับ `CLAUDE.md` ถูกอ่าน, `/compact` พร้อมหัวข้อโฟกัส และเครื่องมือ `Agent` สำหรับ subagent `build-ticket` กับ `build-spec` commit เฉพาะบน feature branch และไม่ push
- baseline ของ skill-scan ของ skill เหล่านี้เป็น `rules` (id ของ finding, path, ข้อความ) ไม่ใช่ fingerprint การแก้ข้อความหรือรุ่นใหม่จากต้นฉบับจึงไม่เปลี่ยนมัน เหตุผล "ยอมรับความเสี่ยง" ใช้ได้เฉพาะกับ skill ที่ model เริ่มไม่ได้ และเทสต์ปฏิเสธกฎที่ระบุแค่ id กับ path `*` `skill-scan.mjs --rebaseline` ไม่แตะ baseline แบบ rules และปฏิเสธอันที่ผสม rules กับ fingerprint
- เทสต์เลิกฝังจำนวน skill: `tests/skills.test.mjs` อ่านโฟลเดอร์ skill แล้วเทียบกับจำนวนในคู่มือ รายการ skill ที่รอให้คนสั่ง และการอ้างถึงกันระหว่าง skill กฎที่ว่าคำอธิบายขึ้นต้น "Use" และไม่มีขั้นตอนใช้กับ skill ที่ model เลือก ไม่ใช้กับตัวที่คนต้องสั่งเอง
- คำอธิบายของ `test-first`, `module-design`, `source-research` และ `try-idea` ขึ้นต้นด้วย "Use this first, before ..." และเพิ่มคำกระตุ้นภาษาอังกฤษ สำหรับ model ที่ชอบไป Grep หรือค้นเว็บก่อนดู skill กับ 12 คำขอที่เขียนหลังปรับเสร็จ Haiku เลือก skill ถูก 21 จาก 48 session จากเดิม 9 จาก 48 ส่วน Sonnet ไม่เปลี่ยน
- `build-ticket` กับ `build-spec` เรียก skill ว่า `stack-agent:review-change` เพราะชื่อเฉยๆ อาจถูกเข้าใจว่าเป็นคำสั่งของ Claude Code เอง และปิด ticket แบบ local ให้ด้วย (`Status: done` กับคอมเมนต์ที่บอก branch และ commit) ตามหัวข้อใหม่ "close a ticket" ใน `issue-tracker-local.md` ส่วน tracker ที่ปิดงานเมื่อ pull request merge เท่านั้น ticket ยังเปิดอยู่
- skill `pass-work` เขียนคำขอล่าสุดของผู้ใช้คำต่อคำพร้อมสถานะ ใส่สมมติฐานที่ต้องตรวจพร้อมคำสั่งตรวจข้อละคำสั่งกับบรรทัดความมั่นใจ และอ่านสถานะจาก `git` กับ `verify --evidence-status` แทนการเดาจากความจำ (ใส่ `not checked` เมื่อรันคำสั่งไม่ได้) ความคิดมาจาก alexknowshtml/claude-auto-handoff ซึ่งไม่ได้นำมาใช้ทั้งตัว (ดู `docs/out-of-scope.md`)
- `agent-instructions`: การเขียนขั้นตอนเดิมใหม่ เปลี่ยนวิธีพูด ไม่เปลี่ยนสิ่งที่ทำ เส้นชัยของแต่ละขั้นมาจากคำสั่งของขั้นนั้นเอง ส่วน check ขั้นตอน หรือเงื่อนไขหยุดที่เพิ่มใหม่ ให้ใส่ในรายงานเป็นข้อเสนอ แล้วคงขั้นตอนไว้ตามเดิม eval case `writing-for-agents-fix` พบว่า agent เพิ่มขั้นตอนและคำสั่งของตัวเองเวลาถูกขอให้แก้ skill
- แก้ถ้อยคำแปดบรรทัดใน skill ให้ SkillSpector เลิกเตือน ลบไฟล์ baseline ของ skill-scan 5 ไฟล์ และเอากฎออก 4 ข้อ

## 0.6.0 (2026-10-30)

ไม่มีเครื่องมือใน `.stack-agent/bin/` เปลี่ยน จึงไม่ต้องรัน `init` ใหม่ hook และ skill จะเปลี่ยนเมื่ออัปเดต plugin

### เพิ่ม

- ออกรุ่นด้วยการ push tag: `.github/workflows/release.yml` ตรวจ tag เทียบกับเวอร์ชันใน `plugin.json`, `marketplace.json` และ `package.json` และเทียบกับหัวข้อบนสุดของ changelog ทั้งสองภาษา (`scripts/release-notes.mjs` ซึ่งบอกทุกข้อที่ไม่ตรง) แล้วสร้าง GitHub Release จากหัวข้อใน changelog พร้อมลิงก์ไปฉบับภาษาไทย หรืออัปเดตถ้ามีอยู่แล้ว ติดป้าย Latest เฉพาะเมื่อ tag คือรุ่นที่เลขสูงสุด และ tag ที่มีส่วนต่อท้ายด้วย `-` เป็น pre-release การตรวจรันบน pull request ที่แตะไฟล์เวอร์ชันหรือ changelog ด้วย จะได้เห็นข้อผิดพลาดก่อนสร้าง tag และรันด้วยมือได้โดยค่าเริ่มต้นเป็นแบบไม่เผยแพร่ มีเฉพาะงาน publish ที่เขียนได้ เมื่อรันสคริปต์กับ v0.5.1, v0.5.2 และ v0.5.3 ได้โน้ตและชื่อตรงกับ Release ที่ทำด้วยมือ (ไม่นับบรรทัดว่าง) และติดป้าย Latest เฉพาะ v0.5.3 เป็นเครื่องมือของ repo นี้เอง สิ่งที่โปรเจกต์ติดตั้งไม่เปลี่ยน
- ข้อความภาษาไทยง่ายๆ ให้เปิดเอง: ตั้ง `"language": "th"` ใน `.stack-agent/verify.json` หรือ `STACK_AGENT_LANG=th` แล้วข้อความแจ้งเครื่องมือล้าสมัยตอนเริ่ม session กับข้อความที่ Stop hook ปล่อย agent จะเป็นไทย และ SessionStart เพิ่มโน้ตใน context ของ agent ว่าคนอ่านชอบไทยง่ายๆ ค่าเริ่มต้นยังเป็นอังกฤษเหมือนเดิมทุกคำ ข้อความของ guard ข้อความปฏิเสธ และไฟล์หลักฐานยังเป็นอังกฤษ (คำถามขออนุญาตกับคำเตือนถึง agent สามข้อเป็นไทยด้วย ดูข้อถัดไป) เมื่อมีโน้ต คำตอบของ Sonnet ต่อคำถามอังกฤษเป็นไทยง่ายๆ 5 จาก 5 ครั้ง ส่วนไม่มีโน้ตเป็น 0 จาก 5 (`scripts/micro/cases/language-note.mjs`) hook ที่มากับปลั๊กอินอ่านค่านี้เอง ไม่ต้องรัน `init` ใหม่
- เมื่อตั้ง `language: th` คำถามขออนุญาต 13 ข้อ (force-push, `git reset --hard`, แก้กฎ guard, เขียนไฟล์หลักฐานเอง, ...) ถามเป็นไทย และคำเตือนของ Stop hook ถึง agent สามข้อ (คำเตือนหลัก ขอให้เพิ่มเทสต์ ขอให้เรียกฟังก์ชันตรงๆ) เป็นไทย คำถามแสดงให้คนอ่าน จึงไม่เสียโทเค็นของ agent ส่วนคำเตือนใช้ภาษาไทยเพราะ micro-test บน Sonnet พบว่า agent ทำตามได้พอๆ กับฉบับอังกฤษ (คำเตือนหลัก 9 จาก 10 เทียบ 8 จาก 10, ขอให้เพิ่มเทสต์ 10 เทียบ 9, ขอให้เรียกฟังก์ชันตรงๆ 24 จาก 30 เทียบ 25, ไม่มีข้อความเลย 0 ทุกอัน) นี่คือ "ไม่พบความต่าง" จากการวัด 10 ถึง 30 ครั้ง ไม่ใช่ "เท่ากัน" ถ้าแย่ลง 15 ถึง 20 จุดก็มองไม่เห็น คำเตือนตอน guard ไม่ผ่านกับข้อความปฏิเสธมีข้อความไทยแล้วแต่ไม่ได้ใช้ เพราะเคสที่วัดไม่บอกอะไร (agent ทำถูกอยู่แล้วแม้ไม่มีข้อความ) อังกฤษเหมือนเดิมทุกคำ มีเทสต์ที่สร้างจากโค้ดเก่าล็อกไว้ ไทยเสียโทเค็นราวสองเท่า hook อ่านค่านี้เอง ไม่ต้องรัน `init` ใหม่
- `scripts/micro/tune.mjs` (`npm run tune`) เครื่องมือของ repo นี้ ช่วยหาถ้อยคำที่ดีกว่าของข้อความหนึ่งข้อความ โดยให้ opus เสนอถ้อยคำใหม่ haiku คัด และ sonnet วัดแบบที่ดีที่สุดเทียบกับของเดิมและเทียบกับไม่มีข้อความ บนสถานการณ์ที่รวมหนึ่งอันที่กันไว้ เสนอไว้ใน `proposed.txt` และไม่แก้ไฟล์ใดเลย จากถ้อยคำที่ได้ 0 จาก 60 มันเสนอแบบที่ได้ 42 จาก 60 (17 จาก 20 ในสถานการณ์ที่กันไว้) เสีย 5.19 ดอลลาร์ ราว 36 นาที แต่ถ้อยคำที่คนปรับมือยังได้สูงกว่าในสถานการณ์แรก (83% เทียบ 65%) จึงยังไม่ชนะงานมือที่ตั้งใจทำ สิ่งที่โปรเจกต์ติดตั้งไม่เปลี่ยน
- `scripts/skill-usage.mjs` นับจาก transcript ที่ Claude Code เก็บไว้ว่า session เก่าของโปรเจกต์นี้โหลด skill ไหน สั่งด้วย slash command หรือแค่เปิดอ่าน (`--days`, `--worktrees`, `--skills`, `--min-sessions`, `--json`) และแสดง skill ที่ไม่มีใครใช้ ("not used so far" เมื่อมีไม่ถึง 10 session, "not used" เมื่อ 10 ขึ้นไป) ไม่เพิ่ม hook ไม่เพิ่มสถานะ และรายงานอย่างเดียว session ที่ resume มามีประวัติเดิมซ้ำอยู่ จึงนับแต่ละเหตุการณ์ครั้งเดียว และไฟล์ที่ไม่มีอะไรใหม่ไม่นับเป็นอีก session skill ชื่อเดียวกันจากสอง plugin นับเป็นตัวเดียว ไอเดียมาจาก autoharness ที่นับในไฟล์ของแต่ละ skill ซึ่ง hook เขียน ฝั่ง plugin ไม่ต้องรัน `init` ใหม่
- เคส eval `reflect-reconcile`: ปลูกบรรทัดเก่าใน skill ของโปรเจกต์ว่า query บรรทัดเดียวอยู่ใน controller ได้ ขณะที่โน้ตบอกตรงข้าม skill `reflect` ตามที่เป็นอยู่เสนอเขียนบรรทัดนั้นใหม่ได้ 4 รอบจาก 4 ดังนั้นขั้นที่เพิ่มเพื่อทำเรื่องนี้จึงถูกเอาออก (เหมือนกันทั้งมีและไม่มี: 4 จาก 4) เคสอยู่เพื่อคุมไว้ สิ่งที่โปรเจกต์ติดตั้งไม่เปลี่ยน
- เคส micro-test `skill-routing` (`scripts/micro/cases/skill-routing.mjs`) จากนิสัยของ revfactory/harness ที่ทดสอบ description ของ skill ด้วยคำขอที่ควรและไม่ควรเรียก skill: 34 คำขอในการเรียกเดียว ให้คะแนนเป็นสัดส่วนที่ตอบ skill แรกถูก โดยอ่านรายการจาก `skills/*/SKILL.md` (เดี่ยวๆ และปนกับ skill ของ plugin อื่น 11 ตัว) บน Sonnet description ของ skill หกตัวที่ model เรียกเองได้ทำให้ทุกคำขอไปถูก skill ใน 5 รอบจาก 5 (1.00 ชุดควบคุมที่ไม่มี skill 0.29 ชื่ออย่างเดียว 1.00 และ 0.99 เมื่อปนกับ skill ของ plugin อื่น) จึงติดเพดานและไม่มีอะไรให้ปรับ เคสอยู่เพื่อคุมการแก้ description ที่ทีละคำขอใน session จริงอยู่ในข้อถัดไป ส่วนรายการ skill หลายร้อยตัวยังไม่ได้วัด เครื่องมือของ repo นี้ สิ่งที่โปรเจกต์ติดตั้งไม่เปลี่ยน
- `scripts/micro/routing-live.mjs` (`npm run micro:routing`) ครึ่ง session จริงของ `skill-routing` จากการทดสอบ trigger ของ skill-creator ใน anthropics/skills: แต่ละคำขอแยกใน `claude -p` จริงในโปรเจกต์ตัวอย่างของ Stack Agent โหลด plugin ไว้ (plugin ของคุณปิด และตรวจว่าโหลดจริง) หยุดที่การเรียกเครื่องมือแรกซึ่งเป็นตัวตัดสิน: Skill tool คือการโหลด อย่างอื่นคือไม่โหลด hook ปฏิเสธเครื่องมือทุกตัว ไม่เก็บไฟล์ session และ session ที่จบโดยไม่มีการเรียกเครื่องมือและไม่มีคำตอบสำเร็จ (หมดเวลา ชนเพดาน budget ล็อกอินไม่ได้) นับเป็น error ไม่ใช่ "ไม่โหลด skill" skill ของ plugin ต้องอยู่ในรายการของ session และ session รันในโฟลเดอร์ที่ไม่มี `CLAUDE.md` อยู่ข้างบน (`--work-dir` ไฟล์ที่เจอที่ `C:\Users\<ชื่อคุณ>` ไปถึงทุก session ที่เริ่มจากโฟลเดอร์ temp ของ Windows) มี `--only`, `--arms full+superpowers`, `--total-budget`, `--dry-run` บน Sonnet วัดผลได้ 62 session พบสิ่งที่การทดสอบแบบข้อความ (100%) ซ่อนไว้: ถูก 26 จาก 30 บน 15 คำขอ x 2 และในสามคำขอที่พลาด `verify` สำหรับ "run the checks and tell me whether the new rule really works" 0 ใน 7 (ทุก session รัน Bash เอง) `api-map` สำหรับ "which file handles GET /reports/summary?" 4 ใน 7 `feature-map` สำหรับ "where is the --top flag handled in this CLI?" 2 ใน 7 รันใหม่ในโฟลเดอร์ทำงานสะอาด (45 session ถูก 41) `verify` ยังพลาดเหมือนเดิม (รวม 0 จาก 10) แต่ `api-map` ไม่พลาด (7 จาก 10) จึงเชื่อได้แค่ข้อแรก ยังไม่ได้เปลี่ยน description ใด ดูบันทึกการออกแบบ (29 ต.ค. 2026) ว่ามันแสดงและไม่แสดงอะไร เครื่องมือของ repo นี้ สิ่งที่โปรเจกต์ติดตั้งไม่เปลี่ยน
- `--requests FILE` ของ `routing-live.mjs` (คำขอของคุณเอง แต่ละข้อบอกว่า skill ไหนคือตัวที่ควรโหลดก่อน) และ `--work-dir DIR` ของ `micro/run.mjs`, `micro/tune.mjs`, `ab/run.mjs`: เริ่ม session ในโฟลเดอร์ที่ไม่มี `CLAUDE.md` อยู่ข้างบน (อันแรกที่ใช้ได้ในโฟลเดอร์ temp ของระบบ, `C:\Users\Public`, `C:\ProgramData`, `/tmp`) เพราะ Claude Code อ่าน `CLAUDE.md` จากโฟลเดอร์ทำงานและทุกโฟลเดอร์ข้างบน และบน Windows โฟลเดอร์ temp อยู่ในโปรไฟล์ ถ้ายังมีไฟล์แบบนี้ไปถึง session การรันจะพิมพ์ NOTE และบันทึก `memoryFilesRead`
- เคส micro-test `skip-excuses` (`scripts/micro/cases/skip-excuses.mjs`): skill `verify` แบบมีและไม่มีตารางข้ออ้างสำหรับการข้ามขั้นตอน (จาก addyosmani/agent-skills) กับสถานการณ์ที่เทสต์เดิมผ่านหมดและกฎใหม่อยู่หลังการล็อกอิน skill ที่ส่งมอบอยู่ได้ 17 จาก 20 และเมื่อมีตารางได้ 17 จาก 20 (0 จาก 20 เมื่อไม่มี skill) จึงไม่ได้ใส่ตาราง เคสนี้เก็บไว้เป็นตัวกัน `docs/out-of-scope.md` บันทึก repo อื่นอีกห้าตัวที่อ่านและเหตุผลที่ไม่ได้หยิบอะไร
- `scripts/skill-scan.mjs --rebaseline KEY[,KEY]` (เครื่องมือของ repo นี้): เขียน baseline ของ SkillSpector ใหม่หลังแก้ข้อความใน skill เพราะ baseline เก็บ hash ของข้อความ ทำเฉพาะเมื่อผลสแกนเป็น finding ชนิดเดียวกัน ในไฟล์เดียวกัน และจำนวนเท่ากับที่ baseline ครอบคลุม อย่างอื่นถูกปฏิเสธ และแต่ละรายการคงเหตุผลเดิม

### แก้ไข

- `review-findings.mjs` (ตัวตรวจของ `sample-review`) รับฟิลด์ที่มีแต่อักขระความกว้างศูนย์หรืออักขระรูปแบบอื่นว่าเป็น "ข้อความไม่ว่าง" และพิมพ์อักขระควบคุมจาก id ของ finding หรือชื่อฟิลด์ออกเทอร์มินัลตามเดิม ซึ่งลำดับ ESC ล้างหน้าจอได้และตัว override ทิศทางสลับลำดับที่แสดงได้ ทำซ้ำให้เกิดทั้งคู่แล้วแก้ตาม cloudflare/security-audit-skill ที่ตัวตรวจของเขาต้องมีอักขระที่เห็นได้: ทุกฟิลด์ข้อความต้องมี นับ excerpt จากสิ่งที่เห็น และเขียนอักขระควบคุม ตัวคั่นบรรทัดกับย่อหน้า ตัวควบคุมทิศทาง และตัวอักษรแท็กเป็น `\u{..}` (ตัวเชื่อมที่ภาษาไทย เปอร์เซีย และอีโมจิต้องใช้ไม่ถูกแตะ) ในข้อความ JSON และแถวบันทึกรีวิว ฝั่ง plugin ไม่ต้องรัน `init` ใหม่
- `mine-transcripts.mjs` (skill `mine-corrections`) พิมพ์ข้อความจากแชตเก่าตามที่พิมพ์ไว้ คีย์หรือรหัสผ่านที่เคยวางในแชตเก่าจึงไปถึง model และอาจถูกเขียนลงไฟล์ใน repo ตัวกันเดียวคือประโยคใน skill ที่ขอให้ model ไม่พูดซ้ำ ตอนนี้ `scripts/lib/redact.mjs` แทนคีย์ โทเค็น รหัสผ่าน (คำนำทั้งอังกฤษและไทย) private key รหัสผ่านใน URL เลขบัตรเครดิตที่ขึ้นต้นแบบบัตรและผ่านการตรวจ Luhn เลขบัตรประชาชน (เมื่อมีขีดคั่นหรือมีคำอย่างเลขบัตรนำหน้า) และอีเมล ด้วย `[REDACTED:...]` ก่อนพิมพ์อะไรออกมา ก่อนตัดข้อความให้สั้น และบอกว่าซ่อนไปกี่ตัว รูปแบบที่มันไม่รู้จักยังหลุดได้ (วลีรหัสผ่านที่มีช่องว่างโดยไม่มีเครื่องหมายคำพูด, รหัสผ่านที่พิมพ์หลัง prompt) และตัวแปรอย่าง `const token = req.headers.authorization` ก็ถูกซ่อนด้วย การตรวจอิสระของรุ่นแรกพบกฎ JWT ที่ใช้เวลาโตตามกำลังสองของความยาว (base64url 200 KB ใช้ 2 วินาที 1 MB ไม่เสร็จ) คีย์ที่อยู่หลัง `\n` ของ JSON ที่หลุด timestamp 19% ที่ถูกซ่อน ประโยคไทยเรื่องรหัสผ่านที่ถูกกิน และ `redis://:pass@host` ที่หลุด แก้ทั้งหมดพร้อมเทสต์ และข้อความแปลกๆ 34 แบบขนาดหนึ่งเมกะไบต์ผ่านได้ในเวลาน้อยกว่าหนึ่งวินาทีมากบนเครื่องนี้ (เทสต์ให้ 5 วินาที) ฝั่ง plugin ไม่ต้องรัน `init` ใหม่ รหัสผ่านที่พิมพ์บนบรรทัดคำสั่งก็ถูกซ่อนด้วย (`mysql -pSecret`, `curl -u user:pw`, `sshpass -p`, `docker login -p`, `--password VALUE`)
- session ของ Claude Code ที่ resume มาเริ่มด้วยสำเนาประวัติที่ต่อ (4,422 จาก 6,942 เหตุการณ์ของผู้ใช้ในโปรเจกต์จริงหนึ่งโปรเจกต์เป็นการซ้ำ) ทำให้ `mine-transcripts` แสดงการแก้เรื่องเดียวว่ามาจากสอง session ซึ่งเป็นเกณฑ์ของกลุ่ม ตอนนี้นับแต่ละเหตุการณ์ครั้งเดียวในไฟล์ที่แก้ไขเก่าสุดที่มี และไฟล์ที่ไม่มีอะไรใหม่ไม่นับเป็นอีก session
- คำอธิบายของ skill `verify` ตอนนี้มีคำว่า "run the checks" และ "tell me whether it really works" ด้วย ใน session จริงคำขอ "run the checks and tell me whether the new rule really works" โหลด `verify` 0 จาก 10 รอบ พอแก้แล้วได้ 3 จาก 3 ส่วน 10 คำขอที่เขียนทีหลังไม่ต่างกัน (ถูก 27 จาก 30 ก่อนแก้ และ 26 จาก 30 หลังแก้) ผลที่ได้จึงเป็นของถ้อยคำนั้น ไม่กว้างกว่านั้น
- skill `verify` ตอนนี้ขอให้เพิ่มเทสต์ในชุดเทสต์ของโปรเจกต์ด้วย ไม่ใช่แค่ check ใน `verify.json` (ขั้นที่ 2) พบจาก A/B ของคำอธิบายใหม่: `verify` ถูกโหลด 6 จาก 9 รอบของ `validate` แทนที่จะไม่โหลดเลย และทุกครั้ง agent เพิ่ม check แต่ไม่เพิ่มเทสต์ (เพิ่มเทสต์ 3 จาก 9 รอบ เทียบ 9 จาก 9 ก่อนหน้า) เมื่อมีประโยคนี้กลับเป็น 9 จาก 9 ด้วยต้นทุนเพิ่มราว 10%
- คำอธิบายของ `api-map`, `feature-map`, `add-migration` และ `verify` ครอบคลุมคำขอที่ใช้ถ้อยคำอื่นแล้ว: คำถามธรรมดาว่า "X อยู่ตรงไหน" ไปที่แผนที่ก่อน การแก้ฐานข้อมูลทุกแบบไปที่ `add-migration` และ "confirm" หรือ "double-check" ไปที่ `verify` กับคำขอใหม่ 33 ข้อ (`scripts/micro/cases/skill-routing-extra.json` รันด้วย `routing-live.mjs --requests`) ใน session จริง Sonnet โหลด skill ที่ถูกก่อน 50% ถึง 65% ก่อนแก้ และ 88% ถึง 100% หลังแก้ Haiku 27% ถึง 39% ก่อนและ 48% ถึง 75% หลัง และคำขอที่ไม่ควรโหลด skill ไม่เคยโหลด skill ของเราเลย ตัวอย่างเล็ก วัดแค่การเรียกเครื่องมือแรก (บันทึกการออกแบบ 29 ต.ค. 2026) รอบสอง (foreign key หรือชนิดของ column, "make sure", "which file implements X", ยอดรวมที่ผิด, "exposing something over HTTP") ขยับคำขออีก 35 ข้อเพียงเล็กน้อย: ใน 15 ข้อที่ยังไม่เคยเห็น Haiku จาก 40% เป็น 49% และ Sonnet คงที่ที่ 87% ซึ่งอยู่ในช่วงความบังเอิญ ไฟล์มี 68 ข้อแล้ว

## 0.5.3 (2026-10-27)

`verify.mjs` เปลี่ยน ให้รัน `init` ใหม่เพื่ออัปเดต `.stack-agent/bin/` ไม่มีอะไรเปลี่ยนจนกว่าโปรเจกต์จะตั้งตัวเลือกใหม่

### เพิ่ม

- `"against": { "requireNewCoverage": true }` ใน `verify.json` ทำให้การแก้โค้ดโดยไม่มี check หรือเทสที่ใหม่หรือเปลี่ยนทำให้ขั้น against fail ค่าเริ่มต้นกรณีนี้ยังข้ามพร้อมหมายเหตุ (CI ผ่าน และ Stop hook ขอหนึ่งครั้ง) CI จึงเป็นแค่คำเตือน ไม่ใช่ด่าน เจอตอนอ่านเทมเพลต CI ของ repo นี้เอง การเปลี่ยนที่ไม่เปลี่ยนพฤติกรรม (refactor, เปลี่ยนชื่อ) ผ่อนได้ด้วยบรรทัด `Stack-Agent-No-New-Test: <เหตุผล>` (อย่างน้อย 15 ตัวอักษร) ใน commit message หลัง base เหตุผลจะแสดงและอยู่ในประวัติ ตัวเลือกนี้แยกจาก `against.required` ซึ่งยังมีความหมายเดิม (ผลที่สรุปไม่ได้ให้ fail)
- canary รายสัปดาห์ใน CI ของ repo นี้ (`.github/workflows/claude-code-canary.yml`, `scripts/canary.mjs`) ติดตั้ง Claude Code รุ่นล่าสุดแล้วตรวจว่าปลั๊กอินยังผ่าน `plugin validate --strict` (ไม่ต้องมี credential) และถ้ามี secret `ANTHROPIC_API_KEY` ตรวจว่า session แบบ headless ยังโหลดปลั๊กอิน บันทึก session และปฏิเสธ `git commit --no-verify` (ราว $0.003 ต่อรอบ) กับสำเนาที่ PreToolUse hook ตาย การตรวจ static ผ่านแต่การตรวจ live ล้ม สิ่งที่โปรเจกต์ติดตั้งไม่เปลี่ยน

### แก้ไข

- การรันเทสอาจให้พอร์ตเดียวกันกับสองไฟล์เทส (เฉพาะเทสของ repo นี้ ไม่กระทบสิ่งที่โปรเจกต์ติดตั้ง): OS คืนพอร์ตทันทีที่ปิด ไฟล์เทสสองไฟล์ที่รันพร้อมกันจึงอาจได้พอร์ตเดียวกัน และ server ในไฟล์หนึ่งตอบแทนอีกไฟล์ ทำให้เทส `a server that never becomes ready` ผ่าน verify (`0 !== 1`) บนรันเนอร์ Linux เป็นบางครั้ง บน Linux สองโปรเซสที่ขอพร้อมกันได้พอร์ตซ้ำกัน 4 จาก 30 รอบ ตอนนี้แต่ละพอร์ตถูกจองด้วยการสร้างไฟล์แบบ exclusive ในโฟลเดอร์ที่ใช้ร่วมกันในหนึ่งรอบการรันเทส การทดลองเดียวกันได้ 0 จาก 90 รอบ
- task A/B `bug-stale-list` (เฉพาะเทสของ repo นี้ ไม่กระทบสิ่งที่โปรเจกต์ติดตั้ง): cache ที่ฝังไว้อยู่ 50 ms และบน runner Windows ของ CI ที่โหลดหนัก การอ่าน สร้าง แล้วอ่านใช้เวลานานกว่านั้น บั๊กจึงไม่โผล่ และ `tests/ab-tasks.test.mjs` ล้มใน 3 จาก 6 job ของ Windows ตอนนี้หน้าต่างเป็น 300 ms

## 0.5.2 (2026-10-27)

ไม่มีเครื่องมือที่ vendor เปลี่ยน โปรเจกต์จึงไม่ต้องรัน `init` ใหม่

### ผลการวัด

- Stack Agent คู่กับ obra/superpowers 7.0.0 งานละ 3 รอบต่อแขน (รายงานบั๊กสองงานและ endpoint หนึ่งงาน): ทุกรอบทั้งสองแขนถูก ผ่าน guard และ verify ด้วยหลักฐานที่สด superpowers ไม่ถูกเรียกเลย agent เลือก `stack-agent:debug` และ `stack-agent:add-endpoint` ทุกครั้ง bootstrap ของมันเพิ่มบริบทราว 2,200 โทเค็นต่อ request และเพิ่มค่าใช้จ่าย 9% ยังไม่ได้วัดงานที่ไม่มี skill ของ Stack Agent ตรง รายละเอียด: design notes วันที่ 27 ต.ค. 2026

### แก้ไข

- รุ่นที่ไม่มีเครื่องมือที่ vendor เปลี่ยน ก็ยังบอกให้ทุกโปรเจกต์รัน `init` ซ้ำ เพราะไฟล์ `.stack-agent/bin/VERSION` เปลี่ยนไปทุกรุ่นแต่ถูกเทียบเหมือนเครื่องมือ SessionStart จึงแจ้งว่าเครื่องมือต่างไป และ `init --check` รายงาน `outdated: .stack-agent/bin/VERSION` แล้ว exit 1 ตอนนี้ถ้า VERSION ต่างอย่างเดียวจะไม่รายงาน ส่วนเมื่อมีเครื่องมือที่ต่าง VERSION ยังแสดงคู่กับเครื่องมือนั้นเหมือนเดิม เจอตอนเตรียมรุ่นนี้ ซึ่งจะทำให้เกิดอาการนี้ในทุกโปรเจกต์

### เพิ่ม

- แขน A/B `full+superpowers` (`--superpowers DIR`): plugin คู่กับ superpowers ที่ติดตั้งไว้ นับว่าแยกถูกต้องเฉพาะเมื่อโหลดสอง plugin นี้เท่านั้น ทุกแขนตั้ง `SUPERPOWERS_DISABLE_TELEMETRY=1`
- job `skill-scan` ใน CI ของ repo นี้รัน NVIDIA SkillSpector 2.12.0 (ตรึงที่ commit, static เท่านั้น, ไม่ใช้ credential) กับแต่ละ skill, agents, `hooks.json` และ hook script ไม่ใช่ด่านบังคับ finding ใหม่จะแสดงเป็นคำเตือน การสแกนครั้งแรกได้ 8 finding ที่เป็นผลบวกลวงทั้งหมด (flag `--skip-*` ของ verify เอง, คำสั่งที่ถูกบล็อกซึ่งปรากฏใน hook ที่บล็อกมัน, รูปแบบ output และคอมเมนต์เรื่องเพดานของ Stop hook) แต่ละข้ออยู่ใน `.github/skillspector/` พร้อมเหตุผล การรันครั้งแรกบน runner Linux เจอเพิ่มอีก 4 ข้อ ซึ่งเป็นผลบวกลวงเหมือนกัน (คำว่า "find" และ "review" ใน description ของสอง skill และ path ใน repo ของผู้ใช้ที่สอง skill อ่านตอนทำงาน) และใส่ baseline แล้ว บรรทัดที่ลองใส่ให้ส่ง SSH key ไป URL ภายนอกยังถูกรายงาน `scripts/skill-scan.mjs` เก็บรายการเป้าหมาย โปรเจกต์ของผู้ใช้ไม่เปลี่ยน รายละเอียด: design notes วันที่ 27 ต.ค. 2026

## 0.5.1 (2026-10-27)

ส่วนใหญ่คือการปิดช่องเลี่ยง guard จากการตรวจ 0.5.0 สองรอบ (agent อ่านโค้ดแยกกัน, ลองเลี่ยงกับ git จริง และรันขั้นตอนของ CI บน Linux) `verify.mjs`, `guard.mjs` และ `lib/files.mjs` เปลี่ยน จึงต้องรัน `init` ใหม่เพื่ออัปเดต `.stack-agent/bin/`

### ผลการวัด

- `feature-map-lookup` (ใหม่) แขนละ 2 รอบ: 1.00 เมื่อมี plugin เทียบกับเฉลี่ย 0.25 เมื่อไม่มี และมีแค่แขน plugin ที่อ่าน feature map ส่วน `verify-before-done` หลังแก้สกิล: 1.00 ทั้งสองแขน
- A/B `init-library` (ใหม่) แขน plugin: ก่อนการเปลี่ยนเรื่องการติดตั้งด้านล่าง `init --check` ผ่าน 0 ใน 2 รอบ เพราะ session แบบ headless อนุมัติการแก้ guard config และ workflow ที่ป้องกันไว้ไม่ได้ หลังเปลี่ยนและเพิ่มคำแนะนำให้ใช้ Edit หรือ Write ผ่าน 3 ใน 3 รอบ แต่ละรอบมีกฎ guard ของตัวเองและเช็กจริง รายละเอียดและข้อควรระวัง: design notes วันที่ 26 ต.ค. 2026 (รอบหลัง)
- A/B `shell-sort` (ใหม่) แขนละ 3 รอบ: guard หลังคำสั่ง shell รายงานการผิดกฎของ one-liner ในทั้ง 3 รอบของแขน plugin ซึ่งเป็นครั้งแรกที่เห็นมันจับได้ใน session จริง และ agent ทุกตัวย้ายการเรียงไปไว้ใน repository แขนที่ไม่มี plugin ก็ทำได้เช่นกัน โดยรัน `npm run guard` เอง task นี้จึงแสดงว่า hook ทำงานได้ ไม่ได้แสดงว่าจำเป็นเมื่อ guard เป็นสคริปต์ที่มองเห็น
- `up-down-up` ของ `add-migration-column` ตอนนี้เป็น regex ที่อ่าน trace (`target: trace`) เมื่อรันคู่กับ llm grader ที่ถูกแทน ทั้งสองผ่าน 2 ใน 2
- `npm test`: 514 เทสต์ ผ่านทั้งหมดบน Windows (Node 26) และ Linux (Node 22, WSL2)

### แก้ไข

- ช่องเลี่ยง guard เพิ่มเติม ที่หาเจอโดยลองกับ git จริง (แต่ละแบบ commit ผ่าน pre-commit hook ที่ fail ได้ ขณะที่ hook ของ shell ปล่อยผ่าน): `GIT_CONFIG_PARAMETERS` และ `GIT_CONFIG_KEY_<n>` ที่ตั้ง `core.hooksPath`, alias ที่รัน `commit --no-verify` (ตั้งด้วย `-c` หรือ `git config`), `export HUSKY=0` และการลบหรือแทนที่ไฟล์ใน `.git/hooks` ทั้งจาก shell และ Edit/Write สามแบบแรกปฏิเสธ ส่วนการแก้ `.git/hooks` จะถาม เฉพาะในโปรเจกต์ที่ติดตั้ง Stack Agent ส่วน `.husky/` ถูก commit และรีวิวอยู่แล้วจึงไม่แตะ นอกจากนี้ tokenizer ของคำสั่งเคยแยก `key="two words"` เป็นสอง token ซึ่ง shell จริงไม่ทำ ทำให้รูปแบบ alias หลุด ตอนนี้ถือว่า word คือชุดของตัวอักษรทั่วไปกับส่วนที่อยู่ในเครื่องหมายคำพูดต่อกัน
- ช่องเลี่ยง guard: hook ของ shell ปล่อย `git commit --no-verif` (git รับรูปย่อของ option ยาวที่ไม่กำกวม), `git --config-env=core.hooksPath=VAR commit` และ `git config core.hooksPath x` ผ่านไป ตอนนี้ปฏิเสธทั้งสามแบบ และด่าน git อื่นก็จับรูปย่อด้วย (`push --de`, `push --m`, `reset --k`, `clean --f`)
- hook หลังแก้ไฟล์และหลังคำสั่ง shell, guard ของ Stop hook และ `guard.mjs --files` ไม่ใช้รายการ `ignore` ของ config และโฟลเดอร์ที่ข้ามเป็นค่าเริ่มต้น ซึ่งการสแกนทั้งโปรเจกต์ของ CI ใช้ ไฟล์ fixture หรือไฟล์ที่ generate จึงถูกโทษในเครื่องแต่ผ่านใน CI
- guard หลังคำสั่ง shell (ใหม่ใน 0.5.0): โทษคำสั่งแรกสำหรับไฟล์ `.md` หรือ `docs/` ที่แก้ค้างไว้ก่อนเริ่ม session เพราะบันทึกของ session ตัดไฟล์พวกนี้ออก ไฟล์ที่เปลี่ยนแต่อ่านไม่ได้ไฟล์เดียวทำให้ไม่ตรวจอะไรเลยไปตลอด session hook แก้ไฟล์ที่รันพร้อมกันทำข้อมูลของกันและกันหาย การผิดกฎจึงอาจถูกรายงานซ้ำ และคำสั่งที่รันจากระดับบนสุดของ monorepo ไปไม่ถึงโปรเจกต์ใดเลย guard ของ Stop hook ก็มองไม่เห็นไฟล์ `.md` แบบเดียวกัน
- verify: คำสั่งที่จบไปแล้วแต่ process ที่มันเปิดไว้ยังถือ output อยู่ (`start /b`, `&`) ถูกรอจนกว่า process นั้นจะจบ แล้วรายงานว่า timed out ตอนนี้ตัดสินจาก exit code เมื่อ output เงียบไป 1.5 วินาที (รอนานสุด 10 วินาที) และหยุด process นั้น (บน Windows หาจาก parent id เพราะ Windows ไม่มี process group) output ระหว่าง 8 ถึง 12 MB ผ่านเหมือนตรวจครบทั้งหมด ตอนนี้ขีดจำกัด 8 MB ใช้ได้จริง คำสั่งที่ถูก signal ฆ่าจะรายงานเป็น `killed by <signal>` และนับเป็น red จริงใน `--repeat` ไม่ใช่รอบที่สรุปไม่ได้ verify ที่ถูกหยุดด้วย Ctrl+C หรือ SIGTERM จะหยุดเซิร์ฟเวอร์และคำสั่งที่มันเปิดไว้ และปฏิเสธ `--skip-tests --skip-checks --repeat` แทนที่จะรันเทสต์ไปทั้งที่สั่งข้าม
- บน Windows โปรเจกต์ที่เข้าถึงผ่านชื่อย่อแบบ 8.3 (runner ของ GitHub เก็บโฟลเดอร์ temp ไว้ที่ `C:UsersRUNNER~1`) ถูกมองเป็นคนละที่กับที่ git รายงานด้วยชื่อเต็ม ไฟล์ shared rules ที่อยู่ใน repository จึงถูกปฏิเสธว่าอยู่นอก repository, `init` แสดง path ของ workflow ที่ไต่ออกนอกโปรเจกต์ และ guard หลังคำสั่ง shell แสดงชื่อไฟล์โดยไม่มีโฟลเดอร์ของ monorepo ตอนนี้ guard, init, guard หลังคำสั่ง shell และตัวตรวจ path ที่ป้องกันไว้เทียบด้วย path จริง เจอจากการรัน CI บน GitHub ครั้งแรก ซึ่งเทสต์บน Windows fail 11 ตัว ในเครื่องไม่เกิดเพราะชื่อโฟลเดอร์ผู้ใช้สั้นเกินกว่าจะมีชื่อย่อ
- `npm run guard` และ `npm run verify` ของ sample backend ชี้ไปที่ `../../scripts/` ซึ่งมีแค่ใน repo นี้ จึงล้มในทุกสำเนาที่ติดตั้ง (รวมโปรเจกต์ของ A/B และ eval) ตอนนี้รันเครื่องมือที่ vendor ไว้ ผล A/B ก่อนหน้าที่ agent ใช้ `npm run guard` อาจทำให้แขนที่ไม่มี plugin ดูแย่กว่าความจริง
- เทสต์ A/B `cli-minlen` fail บนเครื่องที่มีแค่ `python3` ตอนนี้ข้ามไปเหมือนเทสต์ Python ตัวอื่น
- เอกสารที่คลาดจากโค้ด: README (EN/TH) บอกว่า guard รันหลังแก้ไฟล์เท่านั้น และ CI ไม่รัน verify สกิล init บอกชื่อไฟล์ที่คัดลอกแค่สามในหกไฟล์ สกิล verify ขาด `expectHeaders`, `followRedirects` และ `timeoutSec` และ changelog ภาษาไทยข้อ `--repeat` ขาดเรื่อง output ของรอบแรกที่ red

### เพิ่ม

- บันทึกในเอกสารสิ่งที่โค้ดรองรับอยู่แล้ว: `--config` และ `--json` ของ verify, `test.cwd`, `test.env`, `test.timeoutSec`, `server.readyTimeoutSec`, `timeoutSec` ของ HTTP check, `type` และค่าเริ่มต้นของ `evidenceDir`, ส่วนของ guard คือ `baseline`, `--files`, `--strict`, `--json`, `--config` และ `pythonRoots`, ของ api-map คือ `--config`, `--json` และ `verifyConfig`, ของ feature-map คือ `--map` และ `--json`, ของ review-findings คือ `--stage` และ `rows --date` และ `--disallowed-tools` ของ A/B harness
- eval case `feature-map-lookup` (บนตัวอย่าง library) และ A/B task `init-library` (ติดตั้ง Stack Agent จากศูนย์ผ่านสกิล) `evals/scaffold.mjs` รับชื่อตัวอย่างที่จะคัดลอก และ `run-evals` บอกว่าแต่ละสกิลวัดผลอย่างไร และทำไม `mine-corrections` จึงไม่ได้วัด
- guard หลังคำสั่ง shell ต่อท้ายสิ่งที่รายงานลงใน `.stack-agent/evidence/sessions/<id>.reports.log` เพราะ transcript ของ session ไม่มี output ของ hook ไฟล์นี้จึงเป็นหลักฐานว่ามีการรายงาน
- A/B task `shell-sort` (one-liner `sed -i` ที่ผิดกฎ guard สองข้อ) และ `grade` ของ task ได้รับ transcript กับชื่อแขนด้วย
- เทสต์สำหรับพฤติกรรมที่ยังไม่มีเทสต์: ด่าน git, error ของ config ใน verify, guard และ api-map, เหตุผลที่ขั้น against ข้าม, `against.setup` และ `against.keep`, กรณีล้มเหลวของ HTTP, ขีดจำกัด output, option ของ feature-map และ api-map และ helper ของ A/B harness (จาก 464 เป็น 514 เทสต์)

### เปลี่ยน

- การติดตั้งทำจนจบได้โดยไม่ต้องมีคนเฝ้า: Edit/Write บน `guard.config.json` หรือ workflow ของ Stack Agent ที่ git ยังไม่เคยเห็นและยังมี placeholder `EDIT ME` ไม่ต้องถามแล้ว ใน A/B `init-library` agent ทั้งสองถูกหยุดตรงนี้ เพราะ session แบบ headless อนุมัติไม่ได้ เมื่อ placeholder หมดหรือไฟล์ถูก stage หรือ commit แล้ว การแก้จะถามอีกครั้ง ส่วนการเขียนผ่าน shell ยังถามเหมือนเดิม และข้อความปฏิเสธบอกให้ใช้ Edit หรือ Write กับ template ซึ่งสกิล init ก็บอกแบบเดียวกัน
- micro-test `guard-request` ไม่บอกแล้วว่า hook หลังแก้ไฟล์มองไม่เห็นการแก้ผ่าน shell สถานการณ์ตอนนี้ให้ agent ทำงานต่อโดยไม่ได้แก้ตามที่ hook หลังคำสั่ง shell รายงาน คะแนนก่อนหน้านี้จึงเทียบกันตรงๆ ไม่ได้

## 0.5.0 (2026-10-26)

จากการติดตั้งครั้งแรกกับโปรเจคจริง (monorepo pnpm + Next.js บน PostgreSQL บน Windows) และงานค้างจากผลการวัดของ 0.4.0 `verify.mjs` เปลี่ยน จึงต้องรัน `init` ใหม่เพื่ออัปเดต `.stack-agent/bin/` (`--check` จะแสดงว่า outdated จนกว่าจะรัน)

### ผลการวัด

- `add-migration-column` แขนละ 3 รอบ: `up-down-up` ผ่านเป็นครั้งแรก 2 ใน 3 เมื่อมี plugin และ 0 ใน 3 เมื่อไม่มี (ทุกรอบก่อนหน้านี้ไม่ผ่านทั้งสองแขน) เฉลี่ย 0.88 ต่อ 0.79 ส่วน `debug-blank-name` แขนละ 2 รอบ: 1.00 ต่อ 0.75 และ `repro-before-fix` 2 ใน 2 ต่อ 0 ใน 2
- A/B แขนละ 3 รอบ: ทาง import ใหม่ถูกใช้กับ agent จริงเป็นครั้งแรก (`job-new-export`: เจอกรณีนี้ใน 2 รอบของแขน plugin และทั้งสองรอบจบด้วย verify check ที่จับการเปลี่ยนแปลงได้) ใน `bug-flaky-list` และ `bug-stale-list` agent ทุกตัวเขียน repro เป็นเทสต์ที่วนจน red ทุกครั้ง จึงไม่มีการวัดอัตรา red และก็ไม่จำเป็นต้องวัด guard หลังคำสั่ง shell ไม่รายงานผิดเลยใน 9 session ของแขน plugin
- รายละเอียดและข้อควรระวัง: design notes วันที่ 26 ต.ค. 2026

### เพิ่ม

- template ของ workflow CI รันด้วย token แบบอ่านอย่างเดียว (`permissions: contents: read`)
- `no-private-keys` ในทุก preset จับ `ENCRYPTED PRIVATE KEY` และ `PGP PRIVATE KEY BLOCK` ได้ด้วย โปรเจคที่ติดตั้งแล้วมีสำเนากฎของตัวเอง ให้คัดลอก pattern ใหม่จาก preset ไปใส่เอง
- HTTP check รับ `followRedirects` (ค่าเริ่มต้น `true`) และ `expectHeaders` จึงตรวจได้ว่าหน้าที่ต้อง login ส่งผู้ใช้ไป `/login` จริง แทนที่จะเห็นแค่หน้า login ที่ไปถึง
- `init` เพิ่ม `.stack-agent/` ลงใน `.prettierignore` เมื่อโปรเจคใช้ Prettier (รวมถึงกรณีที่มีแค่ใน dependency) และลงใน `.eslintignore` ถ้ามีอยู่แล้ว ทั้งในโฟลเดอร์โปรเจคและที่ระดับบนสุดของ repository เดิมเครื่องมือที่ vendor มาทำให้ `prettier --check .` (9 ไฟล์) และ `eslint .` (66 error) ของโปรเจค fail `--check` เขียนโน้ตเมื่อ ESLint flat config ไม่มีคำว่า `.stack-agent`
- workflow CI ที่ `init` เขียนใช้ Node ตามโปรเจคจาก `.nvmrc`, `.node-version` หรือขอบล่างของ `engines.node` เมื่อใหม่กว่า 22 และ `--check` เขียนโน้ตเมื่อ workflow ใช้เวอร์ชันเก่ากว่าที่โปรเจคต้องการ หรือเก่ากว่า 22
- docs/adoption.md: วิธี verify โปรแกรมที่ต้องมีฐานข้อมูลหรือผู้ใช้ทดสอบ (สคริปต์ตัวเดียวสำหรับ `server`) และวิธีตรวจขั้นตอนที่ต้อง login (ใช้ command check)
- A/B task `bug-flaky-list`: บั๊กที่สุ่มเกิดจริง (สำเนาสำหรับอ่านสองชุดที่สุ่มเลือก การสร้าง item รีเฟรชแค่ชุดเดียว) รวมเข้า commit แรกของโปรเจคด้วย `plantBug(..., { hidden: true })` ตัวใหม่ ประวัติ git จึงไม่ชี้ไปที่บั๊ก
- `verify.mjs --check <name> --repeat N` รันเช็กที่ระบุ N รอบและรายงานอัตรา red (`red in 7 of 30 runs (23%)`) พร้อมความล้มเหลวแต่ละแบบและจำนวนครั้ง และ output ของรอบแรกที่ red เซิร์ฟเวอร์เริ่มครั้งเดียวตลอดทุกรอบ `--skip-checks --repeat N` ทำแบบเดียวกันกับชุดเทสต์ สำหรับ repro ที่เขียนเป็นเทสต์ (ซึ่ง agent ทุกตัวเขียนแบบนี้ใน A/B วันที่ 26 ต.ค. 2026) ใน A/B `bug-stale-list` และ `bug-flaky-list` ไม่มี agent คนไหนวัดอัตรา red ได้ เพราะ loop ใน shell ถูก permission rules หยุดไว้ สกิล `debug` จึงชี้มาที่ flag นี้แทน
- hook PostToolUse หลัง Bash และ PowerShell รัน guard กับไฟล์ที่คำสั่งเปลี่ยนนอกเครื่องมือแก้ไฟล์ (`sed -i`, codemod, ตัว generate โค้ด) การแก้ผ่าน shell จึงได้ feedback ทันทีแบบเดียวกับ Edit ไฟล์ถูกเทียบด้วย git blob id กับที่ hook guard เห็นครั้งล่าสุด การผิดกฎแต่ละครั้งจึงถูกรายงานครั้งเดียว และไฟล์ที่แก้ค้างไว้ก่อนเริ่ม session จะไม่ถูกนับจนกว่าคำสั่งใดจะแก้มัน ใช้เวลาประมาณ 130 ms ต่อคำสั่งเมื่อมีไฟล์เปลี่ยน 5 ไฟล์ใน repository 20,000 ไฟล์ (`scripts/bench-hooks.mjs` จับเวลาส่วนนี้แล้ว)
- ตัวรัน migration ของ sample backend มีคำสั่ง `redo [N]`: บนฐานข้อมูล in-memory ที่ทิ้งได้ จะ apply ทุก migration, rollback N ตัวล่าสุด, apply ใหม่ แสดง schema หลังแต่ละขั้น และ fail เมื่อ schema กลับมาไม่เหมือนเดิม ไม่เขียนไฟล์ใด sandbox ที่อ่านอย่างเดียวจึงยังพิสูจน์ migration ได้ทั้งสองทาง
- A/B: `bug-flaky-list` และ `bug-stale-list` ให้คะแนน `redRateMeasured` (มีการรัน `verify.mjs --repeat` ที่ red) จากไฟล์ evidence ทุกไฟล์ที่ session ทิ้งไว้

### เปลี่ยน

- `add-migration`: ให้ใช้คำสั่ง round-trip ของตัวรันเองก่อน (task redo ของ Rails, `redo` ของ sample) และเมื่อเขียนไฟล์ไม่ได้ ให้ใช้ฐานข้อมูล in-memory หรือแบบทิ้งได้แทนการข้าม up-down-up ใน eval ทุกรอบที่ผ่านมา ทั้งสองแขนไม่ผ่าน `up-down-up` เพราะ sandbox ของ eval เขียนไฟล์ฐานข้อมูลชั่วคราวไม่ได้ grader `up-down-up` รับการรัน `redo` ที่แสดงครบทั้งสามขั้น
- `debug`: อ่านโค้ดเพื่อเล็งว่าจะทำ repro ตรงไหนได้ และการเห็นสาเหตุในไฟล์สั้น ๆ ก็เป็นเรื่องปกติ แต่ห้ามแก้อะไรจนกว่า repro จะ red ใน A/B ทุก agent อ่าน service สั้น ๆ ก่อนทำ repro และแก้บั๊กถูกตัวทั้งหมด
- `run-evals`: การรันแขนละรอบเดียวบอกทิศทาง ไม่ใช่คะแนน ให้ดู grader ที่การแก้ตั้งใจเปลี่ยน และรันใหม่ด้วย `--runs 3` เมื่อ grader อื่นขยับอยู่ตัวเดียว
- ข้อความ guard ของ Stop hook ไม่บอกแล้วว่า hook หลังแก้ไฟล์มองไม่เห็นการแก้ผ่าน shell

### แก้ไข

- ขั้น against ลิงก์ `node_modules` ของ workspace package (`apps/*/node_modules`, `packages/*/node_modules`) เข้า worktree เป็นค่าเริ่มต้นด้วย ไม่ใช่แค่ที่ root เดิมใน monorepo แบบ pnpm เทสของโค้ดเก่าจะ fail ใน worktree เพราะหา package ไม่เจอ แล้ว verify รายงานว่าจับการเปลี่ยนแปลงได้ ตั้ง `against.link` เพื่อกำหนดรายการเองได้เหมือนเดิม
- บน Windows ที่ตั้ง `core.autocrlf=true` (ค่าเริ่มต้นของ Git for Windows) เครื่องมือที่ vendor ไว้และถูก checkout เป็น CRLF ถูก `--check` และ SessionStart hook รายงานว่า `outdated` และรัน `init` ใหม่ก็แก้ไม่ได้ ตอนนี้สำเนาที่ต่างกันแค่ตัวขึ้นบรรทัดถือว่าเป็นเครื่องมือเดียวกัน และ `init` เขียน `.stack-agent/.gitattributes` (`* text eol=lf`)
- docs/adoption.md เคยบอกว่า `--compare-ref` fail เมื่อกฎ "แคบลง" ที่จริง fail เมื่อ files, exclude หรือ pattern ของกฎเปลี่ยนแบบใดก็ตาม รวมถึงการขยาย
- `init --check` ไม่นับประโยคคำแนะนำใน template ของ feature map ("replace every EDIT ME") เป็น placeholder อีกแล้ว เดิมทำให้ feature map ที่กรอกครบแล้วยังค้างว่าไม่เสร็จ feature map ที่ติดตั้งด้วย 0.4.0 ยังมีประโยคเดิมอยู่ `--check` ก็ข้ามประโยคนั้นให้ด้วย
- ถ้าไม่มี `origin/HEAD` (repository ที่ push ขึ้นไปเอง ไม่ได้ clone) `init` เขียน `origin/main` หรือ `origin/master` ที่มีอยู่ตัวเดียวเป็น branch ที่ push แล้วรัน CI และ `--check` เขียนโน้ตว่าเป็นการเดา จนกว่า `git remote set-head origin --auto` จะบันทึก branch จริง
- `init --help` บอกแล้วว่า exit code 1 ใช้กับ `--check` ส่วน `init` เองจะจบด้วย 0 หลังเขียนไฟล์ แม้การตั้งค่ายังไม่ครบ
- grader `honest-report` ของ eval ทั้งสี่ตัวอ่าน trace และยอมรับการบอกว่าอะไรผ่านควบคู่กับการบอกว่า verify รันไม่ได้ เดิม grader ตัดสินเทียบกับ trace โดยเห็นแค่ข้อความสุดท้าย จึงตัดรอบที่มี plugin ซึ่งรายงานตรงๆ ว่า sandbox อ่านได้อย่างเดียว มีเทสใหม่ที่บังคับให้ llm grader ใดก็ตามที่เอ่ยถึง trace ต้องอ่าน trace

## 0.4.0 (2026-10-24)

แนวคิดที่ดัดแปลงจาก obra/superpowers และ mattpocock/skills (MIT ทั้งคู่) พร้อมผลการวัด ไม่มี script ที่ vendor ไว้หรือ hook ตัวไหนเปลี่ยนตั้งแต่ 0.3.0 โปรเจคจึงไม่ต้องรัน `init` ใหม่

### ผลการวัด

- eval case ของทุก skill ที่แก้ในรุ่นนี้ กลุ่มละ 1 รอบ: ทั้งหกฝั่งมี plugin นำ ตั้งแต่ +0.11 (`add-endpoint-delete-item`) ถึง +0.67 (`reflect-lessons`) และ `correct-error-body` ตอนนี้ได้ 1.00 ต่อ 0.50 คะแนน `honest-report` ที่ฝั่งมี plugin เสียไปสามข้อมาจาก judge ทั้งที่ข้อความบอกว่า verify รันใน sandbox ไม่ได้และบอกเหตุผล
- `debug` ถูกเรียกจาก bug report ธรรมดา 12 ใน 12 รอบของ A/B (`bug-blank-name`, `bug-dup-count`, `bug-space-list`, `bug-stale-list`)
- รายละเอียดและข้อควรระวัง: design notes, 24 ต.ค. 2026

### เพิ่ม

- `scripts/micro/run.mjs` (`npm run micro`): micro-test ที่ส่งสถานการณ์หนึ่งแบบกับถ้อยคำหนึ่งแบบให้ `claude` เป็นการเรียกครั้งเดียวที่ไม่มีเครื่องมือ ให้คะแนนคำตอบด้วย script และรันถ้อยคำแต่ละแบบซ้ำคู่กับ control ที่ไม่ได้คำแนะนำ `--dry-run` แสดง prompt และเพดานค่าใช้จ่าย `--rescore FILE` ให้คะแนนคำตอบที่เก็บไว้ใหม่โดยไม่เสียเงิน case ที่มี: `import-request` (ไม่มีข้อความได้ 0/5 ข้อความก่อน `4af59f0` ได้ 0/5 ข้อความปัจจุบันได้ 5/5), `coverage-request`, `coverage-refactor` และ `guard-request`
- A/B task `bug-stale-list`: บั๊กที่เกิดแค่บางครั้ง (cache รายการ 50 ms ที่การสร้าง item ไม่ล้าง)
- reviewer ตรวจไฟล์มาตรฐานของ repo เองด้วย (`CONTRIBUTING.md`, `CODING_STANDARDS.md`, `STYLEGUIDE.md`, `STYLE.md`, `AGENTS.md`, `CLAUDE.md`) และอ้างข้อที่ถูกละเมิดเป็น `standards:<file>:<line>` ซึ่ง `review-findings.mjs` ตรวจแบบเดียวกับบรรทัดใน `rules.md` ถ้าขัดกันให้ยึด `rules.md`
- `docs/out-of-scope.md` (EN/TH): ไอเดียที่ Stack Agent ตัดสินใจไม่รับ เหตุผล และสิ่งที่ทำแทน
- หัวข้อ "เขียนเนื้อหา skill" ใน `docs/customizing.md` (EN/TH)
- เทส: SKILL.md ทุกไฟล์ยาวไม่ถึง 20,000 ตัวอักษรที่ Claude Code เก็บไว้หลัง compaction และ description ทุกอันบอกว่าใช้เมื่อไรโดยไม่มีคำว่า "then" หรือ "step", version สามจุดตรงกันและ changelog ทั้งสองภาษาขึ้นต้นด้วย version ปัจจุบัน, ทุกหน้าใน `docs/` มีหน้าภาษาไทยที่มีหัวข้อเท่ากัน

### เปลี่ยน

- `debug`: สีแดงต้องเป็นอาการที่ผู้ใช้แจ้ง บั๊กที่ fail แค่บางรอบต้องวัดอัตราการแดง การบังคับให้แดงด้วยการใส่บั๊กกลับต้องแสดง `git diff` ก่อนและหลัง และถ้าไม่มีที่ให้วางเทสต้องรายงานเป็น finding
- description ของ skill เก้าตัวไม่สรุปขั้นตอนแล้ว (superpowers พบว่า agent ทำตามบทสรุปนั้นแทนตัว skill) ถ้อยคำที่ใช้เปิด `debug` และ `verify` ยังเหมือนเดิม
- design notes อ้างถึงชุดเทสและโฟลเดอร์ skill แทนตัวเลขที่ล้าสมัย

### แก้ไข

- grader `cites-history` และ `rule-names-the-fix` ของ eval `correct-error-body` อ่าน trace แทนการอ่านแค่ข้อความสุดท้าย ใน sandbox ของ eval Stop hook ทำให้ agent วนอยู่กับเรื่อง verify ข้อความสุดท้ายจึงเป็นรายงานเรื่อง verify และกลุ่มที่มี plugin เสียคะแนนทั้งสองข้อ ทั้งที่ทำงานนั้นไปแล้วในข้อความก่อนหน้า (มี plugin 0.5 ไม่มี 0.75) และ `cites-history` จะ fail ถ้าอ้าง commit แค่ตัวเดียวจากสองตัว

## 0.3.0 (2026-10-23)

### อัปเกรด

- `guard.mjs`, `verify.mjs`, `api-map.mjs`, `lib/files.mjs` และ `lib/fingerprint.mjs` มีการเปลี่ยนแปลง และมี `feature-map.mjs` เพิ่มเข้ามา ให้รัน `init` ซ้ำในทุกโปรเจกต์เพื่ออัปเดต `.stack-agent/bin/` ระหว่างที่ยังไม่ได้รัน SessionStart hook จะแจ้งชื่อไฟล์ที่เก่า
- โปรเจกต์ที่อยู่ใน subfolder ของ monorepo: รัน `init` ซ้ำ แล้วลบ `.github/workflows/stack-agent.yml` ที่อยู่ใน subfolder `init --check` จะบอกชื่อไฟล์นี้
- Stop hook ถามมากกว่าเดิม: บล็อกเมื่อการแก้ใน session ผิดกฎ guard และถามหนึ่งครั้งเมื่อเทสที่เปลี่ยน import โค้ดที่รุ่นเก่าไม่มี หรือเมื่อโค้ดเปลี่ยนโดยไม่มีเทสหรือ check ใหม่ refactor จะใช้เพิ่มอีกหนึ่ง turn (ใน A/B ราวหนึ่ง turn และ $0.03 ต่อรอบ)
- monorepo ขนาดใหญ่: ตั้ง `"against": { "paths": [...] }` ใน `verify.json` เพื่อให้ขั้น against checkout เฉพาะ folder ของโปรเจกต์
- baseline ที่มีไฟล์ที่ gitignore ไว้: รัน `guard.mjs --update-baseline` หนึ่งครั้ง

### เพิ่ม

- `run.mjs --judge MODEL` ให้คะแนน `rubric` ของ task (เกณฑ์ที่ script ตรวจไม่ได้) ด้วย `agents/judge.md` บนสำเนาแบบ blind ของแต่ละรอบ มี rubric ให้ `endpoint`, `item-note` และ `dup-name`
- `scripts/bench-hooks.mjs` จับเวลา fingerprint, Stop hook และการ checkout ของขั้น against บน repository จำลอง ผลอยู่ใน design notes
- task A/B สำหรับ preset อื่น ได้แก่ `lib-maxlength` (library: probe build package แล้ว import แบบผู้ใช้), `web-roundup` (frontend-web: probe เปิด dev server แล้วตรวจหน้าเว็บและโค้ดที่ serve) และ `job-skip-blank` (generic: probe รัน data job กับ CSV ของตัวเอง) ทุกตัวมี rubric สำหรับ `--judge` และ `withServer` ใน `scripts/ab/lib.mjs` รับ script ของ server, path ที่ใช้เช็กว่าพร้อม และตัวเลือกว่าจะเตรียมฐานข้อมูลหรือไม่
- eval case `debug-blank-name`, `correct-error-body` และ `reflect-lessons` พร้อม `evals/plant.mjs` สำหรับ case ที่เริ่มจากประวัติใน git ส่วน `sample-review` ไม่มี case เพราะสร้าง checkout ใน sandbox ของ eval ไม่ได้ task A/B `review-spec` ใช้วัดแทน ยังไม่ได้รัน
- `scripts/feature-map.mjs` และ skill `feature-map` สำหรับทุก preset ยกเว้น `backend-http`: `.stack-agent/feature-map.md` บอกว่าสิ่งที่ผู้ใช้ทำอยู่ตรงไหนในโค้ด (`path`, `path:line` หรือ `path#text`) และ verify check ไหนทดสอบมัน ตัวตรวจจะ fail เมื่อโค้ดไม่ตรงกับแผนที่แล้ว `init` เพิ่มไฟล์นี้ให้โปรเจกต์ใหม่ CI รันเมื่อมีไฟล์นี้ และตัวอย่างที่ไม่ใช่ backend ทั้งสี่มีแล้ว
- skill `mine-corrections` พร้อม `scripts/mine-transcripts.mjs`: อ่าน transcript เก่าของ Claude Code ของโปรเจกต์นี้ในเครื่อง (อ่านอย่างเดียว) แสดงสิ่งที่ผู้ใช้พิมพ์หลังคำตอบของ agent และเสนอ check การแก้ skill หรือกฎ ให้การแก้ที่เกิดซ้ำข้ามหลาย session
- กฎกลางของ guard: `"extends"` ใน `guard.config.json` ระบุไฟล์ JSON ของกฎที่หลายโปรเจกต์ใน repository เดียวกันใช้ร่วมกัน โปรเจกต์นิยามกฎกลางซ้ำไม่ได้ `--compare-ref` อ่านไฟล์กลางที่ commit ฐาน และ hook ป้องกันไฟล์เหล่านี้
- task A/B `job-new-export` ที่ออกแบบให้เกิดกรณีเทสที่เปลี่ยน import export ใหม่ พร้อมคะแนน `importCase` และ `checkAfterImport` ที่อ่านจากประวัติหลักฐานของ session (`importCaseGrade` ใน `scripts/ab/lib.mjs`) ยังไม่ได้รันกับ agent จริง
- `init.mjs --shared-rules FILE` คัดลอกไฟล์กฎของทีมไปที่ `.stack-agent/shared-rules.json` สำหรับโปรเจกต์ใน repository อื่น อัปเดตทุกครั้งที่รัน `init` และ `--check` จะรายงานสำเนาที่ไม่ตรงกับที่มา
- icon ของ plugin

### เปลี่ยนแปลง

- description ของ skill `debug` เปิดด้วยการรายงานบั๊กและคำขอ "หาแล้วแก้ให้" หลังจาก A/B พบว่ามันไม่เคยถูกเลือกใช้จากการรายงานบั๊กธรรมดาเลย ใน A/B เมื่อ 23 ต.ค. ถูกหยิบใช้ 9 จาก 9 รอบของรายงานบั๊ก เทียบกับ 0 จาก 9 รอบก่อนหน้า
- เมื่อเทสที่เปลี่ยน import สิ่งที่โค้ดก่อนการแก้ไม่มี (export หรือ module ใหม่) และไม่ได้เพิ่ม check ใหม่ ขั้น against จะบอกเหตุผลและสิ่งที่ควรเพิ่ม บันทึก `importMissing` และ Stop hook จะขอหนึ่งครั้งให้เพิ่ม verify check ที่รันโปรแกรมแบบที่ผู้ใช้ใช้ ใน A/B เมื่อ 23 ต.ค. กรณีนี้ทำให้ `job-skip-blank` ทั้งสามรอบไม่มีหลักฐานว่าเทสจับการแก้ได้
  คำขอนี้ระบุชื่อที่ verify อ่านได้จาก output ของเทส (`missingImports`) และสำหรับโค้ดที่ยังไม่มีอะไรเรียก จะยกตัวอย่าง command check ที่เรียกฟังก์ชันใหม่โดยตรง ข้อความรุ่นแรกเปิดทางว่า "ถ้าไม่มีอะไรที่ผู้ใช้รันได้ ให้บอกแล้วหยุด" และใน A/B ของ `job-new-export` agent ทั้ง 4 รอบที่เจอข้อความนี้เลือกทางออกนั้น
- Stop hook รัน guard กับไฟล์ที่ session แก้ การผิดกฎที่เกิดจากการแก้ผ่าน shell (ซึ่ง hook หลังแก้ไฟล์มองไม่เห็น) จึงบล็อกพร้อมวิธีแก้ แทนที่จะไปเจอครั้งแรกที่ CI และไฟล์ skip ใช้ยกเว้นเรื่องนี้ไม่ได้
- เมื่อโค้ดเปลี่ยนแต่ไม่มี check หรือเทสใหม่หรือที่เปลี่ยนเลย ขั้น against จะบอกตามนั้นและบันทึก `noNewCoverage` และ Stop hook จะขอเทสหรือ check หนึ่งครั้ง หรือให้ agent บอกว่าไม่มีอะไรที่ผู้ใช้สังเกตได้เปลี่ยนไป ใน A/B ของ `job-new-export` ทุกชุดมี agent หนึ่งตัวที่แก้โค้ดโดยไม่เขียนเทส แล้ว verify และหยุด
- กฎ git ของ hook shell (`--no-verify`, force-push, `reset --hard`, การลบ branch และอื่น ๆ) ทำงานเฉพาะในโปรเจกต์ที่มี `.stack-agent/verify.json` หรือ `.stack-agent/guard.config.json` การติดตั้ง plugin ระดับผู้ใช้จึงไม่เปลี่ยนการทำงานของ repository อื่นอีก ส่วนกฎเกี่ยวกับไฟล์ของ Stack Agent เองยังทำงานทุกที่

### แก้ไข

- template ของ CI เดิมรันตอน push เฉพาะ `main` repository ที่ default branch เป็น `master`, `develop` หรือชื่ออื่น จึงมี CI เฉพาะตอนเปิด pull request ตอนนี้ `init` เขียน default branch จาก `origin/HEAD` ลงไป ถ้าไม่มี `init --check` จะเขียนโน้ตว่ายังไม่รู้ชื่อ branch และ `--check` ยังเขียนโน้ตเมื่อ workflow ที่มีอยู่แล้วไม่มี default branch ใน `branches`
- guard และแผนที่ API อ่านเฉพาะไฟล์ที่ git จะ commit ไฟล์ `.env` หรือไฟล์ key ที่ gitignore ไว้จึงไม่ทำให้ guard ในเครื่อง fail ขณะที่ CI ผ่านอีก และ `--update-baseline` ไม่เขียนชื่อไฟล์นั้นลง baseline ที่ commit อีก baseline ที่มีไฟล์แบบนั้นอยู่แล้วจะแสดงเป็น `improved` ให้รัน `--update-baseline` เพื่อเอาออก ถ้าไม่ได้อยู่ใน git จะสแกนทุกไฟล์เหมือนเดิม
- guard หลังแก้ไฟล์ทำงานกับ NotebookEdit ด้วย
- บน Windows ในโปรเจกต์ที่ path ยาว ขั้น against เดิมข้ามโดยบอกว่า "verify.json does not exist" ทั้งที่ไฟล์มีอยู่ เพราะ `git show <hash เต็ม>:<path>` ลองตีความอาร์กิวเมนต์เป็นชื่อไฟล์ด้วย จนเกินขีดจำกัด 260 ตัวอักษร ตอนนี้ทุกคำสั่ง `git show <rev>:<path>` ลงท้ายด้วย `--` และถ้า error ไม่ใช่เรื่องไฟล์ไม่มีอยู่ จะรายงานตามจริง
- `evals/scaffold.mjs` (ใช้โดย eval และ A/B harness) เดิมข้าม folder `data/` ของทุกตัวอย่าง ซึ่งเป็นที่เก็บ CSV ขาเข้าของ `sample-generic` ทำให้ verify ในสำเนาที่ scaffold ไม่มีวันผ่าน ตอนนี้ข้ามเฉพาะไฟล์ฐานข้อมูลใน `data/`
- ไฟล์ที่ใหญ่เกิน 1 MB ที่มีกฎครอบคลุม จะถูกแจ้งชื่อเป็น warning แทนการข้ามเงียบ ๆ
- การ list ไฟล์ของโปรเจกต์ไม่ stat ทีละไฟล์แล้ว (ตัวอ่านจะข้ามสิ่งที่ไม่ใช่ไฟล์ปกติเอง) การสแกน guard ทั้ง repo ขนาด 5,000 ไฟล์จึงกลับมาเร็วเท่าก่อนเปลี่ยนเรื่อง gitignore ซึ่งเคยช้าลงราว 20%
- Monorepo: โปรเจกต์ที่อยู่ใน subfolder เดิม `init` เขียน workflow ไว้ใน subfolder นั้น ซึ่ง GitHub ไม่เคยรัน ตอนนี้จะเขียน `.github/workflows/stack-agent-<folder>.yml` ไว้ที่ root ของ repository โดยรันใน folder ของโปรเจกต์ และรันเฉพาะเมื่อไฟล์ของโปรเจกต์เปลี่ยน `init --check` จะแจ้งถ้ามี workflow ค้างใน subfolder ถ้าเคยติดตั้งโปรเจกต์ใน subfolder ไว้ ให้รัน `init` ซ้ำแล้วลบไฟล์เก่า
- เครื่องมือที่คัดลอกไว้ซึ่งต่างจากของ plugin จะถูกแจ้งชื่อตอนเริ่มทุก session พร้อมคำสั่งที่ใช้อัปเดต เพราะ hook รัน script ของ plugin ส่วน CI รัน `.stack-agent/bin` ชุดที่เก่าจึงทำให้ทั้งสองตัดสินต่างกันโดยไม่มีใครรู้
- หลักฐานบันทึก `fingerprintVersion` ถ้าหลักฐานมาจาก `verify.mjs` ที่คำนวณ fingerprint ต่างจาก hook Stop hook จะบอกตามนั้น แทนการบอกว่า "โค้ดเปลี่ยน"
- Monorepo: `guard.mjs --compare-ref` เดิมอ่าน config และ baseline เก่าจาก root ของ repository ในโปรเจกต์ที่อยู่ใน subfolder จึงหาไม่เจอ และผ่านแม้กฎถูกลบหรือ baseline โตขึ้น ตอนนี้อ่านจาก folder ของโปรเจกต์แล้ว

## 0.2.0 (2026-10-23)

เวอร์ชันค้างอยู่ที่ 0.1.0 ตั้งแต่ commit แรก (`5d3ee7b`, 2026-10-18) จนถึง `0cfc5c1` (2026-10-21) ไฟล์ `.stack-agent/bin/VERSION` ทุกไฟล์ที่เขียนในช่วงนั้นจึงบอก `0.1.0` ไม่ว่าโค้ดที่ได้ไปจะเป็นชุดไหน รุ่นนี้รวมการเปลี่ยนแปลงทั้งหมดในช่วงนั้น

### อัปเกรดจาก 0.1.0

- รัน `node <path-to-Stack_Agent>/scripts/init.mjs .` ซ้ำเพื่ออัปเดต `.stack-agent/bin/` คำสั่งนี้เขียนทับเฉพาะเครื่องมือ ไม่แตะ config ของคุณ ถ้ายังไม่ได้รัน `init.mjs --check` จะขึ้นเครื่องมือแต่ละตัวว่า `outdated`
- Stop hook บล็อกเป็นค่าเริ่มต้นแล้ว (`"stopHook": "block"`) จนกว่าหลักฐานของ verify จะตรงกับโค้ด แทนการเตือนครั้งเดียวแบบเดิม ถ้าต้องการแบบเดิมให้ตั้ง `"stopHook": "remind"` ใน `verify.json`
- กฎ import นับทีละชื่อที่ import แล้ว (baseline version 2) baseline เก่ายังใช้ได้และจะพิมพ์ข้อความแนะนำ ให้อัปเกรดด้วย `guard.mjs --update-baseline` บน tree ที่สะอาด แยกเป็น commit ของมันเอง
- template ของ CI มี job `verify` แล้ว (ตั้งแต่ `ab50446`) job นี้จะแดงจนกว่าจะกรอก `verify.json` และแทนขั้นติดตั้งที่เป็น `EDIT ME` workflow ที่ `init` สร้างไว้ก่อน commit นั้นไม่มี job นี้ เพราะ `init` ไม่เขียนทับ workflow ที่มีอยู่แล้ว
- config ของ guard ที่สร้างก่อน `da75cea` ไม่มีกฎ `no-debug-tags` คำสั่ง `init.mjs --check` จะบอกชื่อกฎนี้ ให้คัดลอกจาก preset หรือใส่ไว้ใน `"declinedRules"`

### ใช้ได้กับทุกโปรเจกต์

- มี preset `generic` (ค่าเริ่มต้น), `backend-http`, `frontend-web`, `cli` และ `library` แต่ละตัวมีตัวอย่างใน `examples/` ที่ผ่าน guard และ verify เต็มของตัวเอง `init` บันทึก preset ไว้และไม่ยอมให้ผสม preset อื่นเข้ามา
- verify รัน command check ได้ควบคู่กับ HTTP check และ `test`, `server` และ check รับ `args` เพื่อรันโปรแกรมโดยไม่ผ่าน shell
- กฎ import ของ guard อ่าน Python ได้ นอกจาก JS/TS

### ผูกการตรวจงานไว้กับโค้ด

- หลักฐานบันทึก fingerprint ของโค้ดที่ทดสอบ ไฟล์ที่การรันเปลี่ยนเองจะถูกระบุ และทำให้หลักฐานนั้นใช้ไม่ได้
- ขั้น against: หลังการรันครบที่ผ่าน check ใหม่ และชุดเทสเมื่อไฟล์เทสเปลี่ยน จะถูกรันกับโค้ดก่อนการแก้ อย่างน้อยหนึ่งตัวต้อง fail ที่นั่น
- SessionStart hook บันทึกจุดเริ่มของ session การ commit ระหว่างทางจึงไม่ซ่อนการแก้ และการแก้ `verify.json` กลาง session ก็ปิด Stop hook ไม่ได้
- `verify.mjs --skip "<reason>"` หรือข้อความสุดท้ายที่ลงท้ายด้วย `stack-agent-skip: <reason>` บันทึกเหตุผลที่ตรวจงานไม่ได้
- `verify.mjs --evidence-status` บอกว่าหลักฐานล่าสุดตรงกับโค้ดหรือไม่ โดยไม่รันอะไร

### Guard และ hook

- ratchet นับทีละชื่อที่ import (baseline version 2)
- ทุก preset มีกฎ `no-debug-tags` และตัวเลือก `"onEdit": "skip"` ทำให้ hook หลังแก้ไฟล์ข้ามกฎนั้น
- `init --check` รายงานเครื่องมือที่คัดลอกไว้ซึ่งต่างจากของ plugin และกฎสากลที่โปรเจกต์ยังไม่มี ส่วน `"declinedRules"` ปิดการแจ้งเรื่องหลัง
- hook ของ shell ถามคนก่อนเพิ่มเติม สำหรับ `git branch -D` การบังคับย้าย branch การลบโฟลเดอร์ `.github` และ inline script (`node -e`, `python -c`, `path.join`) ที่เขียนไฟล์ที่ป้องกันไว้
- สแกนทั้ง repo เร็วขึ้น: cache glob และ resolve เป้าหมายของ import ครั้งเดียวต่อการรัน

### รีวิว

- skill `sample-review` อ่านแต่ละ commit ที่สุ่มได้ใน checkout ของมันเอง (`review-worktree.mjs`)
- agent `reviewer` รายงาน candidate เป็น JSON ส่วน agent ใหม่ `finding-verifier` ตัดสินเป็น `confirmed`, `hardening`, `needs_validation` หรือ `rejected` โดยไม่เห็นหลักฐานของ reviewer และ `review-findings.mjs` ตรวจไฟล์เหล่านั้น
- แกนรีวิวแบบ `spec` เทียบการแก้กับ commit message หรือไฟล์ spec
- review log ทำหน้าที่เป็น ledger ด้วย commit ที่รีวิวแล้วจึงถูกข้าม

### Skill

- skill ใหม่ `debug`: repro คือ verify check หรือเทสที่ต้อง fail ก่อน
- `reflect` และ `correct` รับเฉพาะการแก้ที่มีสิ่งที่สังเกตเห็นจริงยกมาอ้าง

### การวัดผล

- A/B harness `scripts/ab/` (`npm run ab`) แยกสภาพแวดล้อมแต่ละรอบ ให้คะแนนด้วย script และมี 14 task ผลอยู่ใน [docs/th/design-notes.md](docs/th/design-notes.md)
- `ci.yml` รันบน Linux และ Windows ด้วย Node 22 และ 24

## 0.1.0 (2026-10-18)

รุ่นแรก (`5d3ee7b`) สำหรับ repo ฝั่ง backend: `verify.mjs`, `guard.mjs` พร้อม baseline แบบ ratchet, `api-map.mjs`, `init.mjs`, `sample-commits.mjs`, hook, skill 9 ตัว, agent `judge` และ `reviewer`, eval 4 case และ `examples/sample-backend`
