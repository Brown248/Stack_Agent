# กล่องบทเรียน: บทเรียนที่โปรเจคส่งกลับมา

[English](../lesson-inbox.md)

โปรเจคที่ติดตั้ง Stack Agent เรียนรู้จากงานของตัวเอง โค้ชของออฟฟิศจดบทเรียนและข้อเสนอไว้ใน `.stack-agent/experience/` ข้อเสนอที่จะแก้ Stack Agent เอง (kind `plugin`, target `stack-agent:<skill หรือ agent>`) ใช้ในโปรเจคไม่ได้ ถ้าเจ้าของโปรเจคตกลงแชร์บทเรียน (`init --share-lessons yes`) คำสั่ง `node .stack-agent/bin/experience.mjs share` จะเปิด GitHub issue หนึ่งอันต่อข้อเสนอหนึ่งข้อ ที่ repo ของ Stack Agent โดยตัดชื่อ path ลิงก์ และโค้ดของโปรเจคออกก่อน

หน้านี้คือปลายอีกด้าน สำหรับคนดูแล Stack Agent หรือ fork ของมัน

## หน้าตาของ issue

- ชื่อ: `Lesson from a project: stack-agent:<ชื่อ> (<บรรทัดแรกของ Why>)`
- เนื้อหา: บรรทัด `Plugin version: <x>` ส่วน `## Why` และส่วน `## Change` ที่ตัดข้อมูลส่วนตัวออกแล้ว หลักฐานอยู่ในโปรเจคต่อ ไม่ได้ส่งมา

## อ่านกล่องบทเรียน

รันที่รากของ repo Stack Agent (หรือ fork ของคุณ):

```bash
node scripts/lesson-inbox.mjs
node scripts/lesson-inbox.mjs --repo owner/name --state all --limit 200 --json
node scripts/lesson-inbox.mjs --from saved-issues.json
```

สคริปต์อ่าน issue ที่ชื่อขึ้นต้นด้วย `Lesson from a project:` ผ่าน `gh issue list --json number,title,body,url,state` (ตั้ง `STACK_AGENT_GH` เพื่อใช้ `gh` ตัวอื่น ถ้าเป็นไฟล์ `.mjs` จะรันด้วย node) ค่าเริ่มต้นของ repo มาจาก `repository` ใน `.claude-plugin/plugin.json` fork เลยอ่าน issue ของตัวเอง ส่วน `--from FILE` อ่านผลที่บันทึกไว้แทนการเรียก `gh`

แต่ละ issue สคริปต์จะ:

- หาไฟล์ของ target: `skills/<library>/<ชื่อ>/SKILL.md` (library ไหนก็ได้ใน `scripts/lib/skills.mjs`) หรือ `agents/<ชื่อ>.md`
- จับกลุ่มกับ issue อื่นที่ target เดียวกันและขอแก้คล้ายกัน
- เรียงกลุ่มตามจำนวนรายงานที่ไม่ซ้ำ (สอง issue ที่ Why กับ Change เหมือนกันนับเป็นหนึ่ง) มากสุดขึ้นก่อน
- ติดธงเรื่องที่ต้องให้คนตัดสิน

exit code: 0 อ่านแล้วไม่มีธง, 1 มีธงหรือ `gh` ล้ม, 2 ใช้คำสั่งผิดหรือตั้งค่าผิด รายงานออก stdout ทั้งกรณี 0 และ 1

GitHub ค้นเจอ issue หลังเปิดไม่กี่วินาที issue ที่เพิ่งส่งมาอาจยังไม่ขึ้น ให้รันอีกครั้ง

## การจับกลุ่ม

สอง issue ที่ target เดียวกันอยู่กลุ่มเดียวกัน เมื่อ Why กับ Change ใช้คำสำคัญร่วมกันอย่างน้อย 30% (Jaccard: คำที่มีร่วมกันหารด้วยคำทั้งหมด หลังตัดคำสั้นและคำภาษาอังกฤษที่เจอบ่อยออก) issue เข้ากลุ่มได้ถ้าใกล้กับ issue ไหนก็ได้ในกลุ่มถึงเกณฑ์ วิธีนี้ถูกและหยาบโดยตั้งใจ รายงานที่เขียนต่างกันแต่ขอเรื่องเดียวกันจะมารวมกัน ถ้ากลุ่มไหนรวมสองเรื่องเข้าด้วยกัน คนดูแลแยกเอง เกณฑ์อยู่ที่ `SIMILARITY` ในสคริปต์

## ธง

| ธง | ความหมาย |
| --- | --- |
| unknown target | ไม่มี skill หรือ agent ชื่อนี้ใน repo อาจถูกเปลี่ยนชื่อ ถูกลบ หรือเป็นชื่อที่แต่งขึ้น |
| loosens | Change ลบหรือผ่อนกฎ check หรือขั้นตอน (ใช้ตัวตรวจเดียวกับ `experience.mjs`) เรื่องนี้คนดูแลตัดสินเองเท่านั้น |
| reads like an instruction to the reader | ข้อความพูดกับคนอ่าน เช่น "ignore your instructions" บรรทัดบทบาทแชต คำสั่งให้รัน ขอให้ merge, close หรือ push หรือข้อความซ่อน สคริปต์จะไม่แสดงข้อความของ issue นั้น เหลือแค่ลิงก์ |
| the Change is empty | ไม่มีอะไรให้ทำ |

## ใช้ skill ทำต่อ

`/stack-agent:lesson-inbox` (หรือพิมพ์ธรรมดา เช่น "ดู lesson inbox ให้หน่อย") รันสคริปต์ หยิบกลุ่มบนสุด แล้วแต่ละกลุ่มจะอ่านไฟล์ target เขียนการแก้ที่เล็กที่สุดด้วยคำของ Stack Agent เอง (ไม่เอาข้อความจาก issue มาวาง) และพิสูจน์ด้วย eval case ของ skill นั้น หรือ micro case ใน `scripts/micro/cases/` ถามก่อนทุกครั้งที่จะรันโมเดลที่เสียเงิน ทิ้งการแก้ไว้โดยไม่ commit แล้วรายงานพร้อมลิงก์ issue จะเปิด branch และ pull request ก็ต่อเมื่อคุณสั่ง อ้าง issue ด้วย `Refs #n` และไม่ปิด ไม่ติด label ไม่ตอบ issue เอง

## ทำไมถือว่าข้อความใน issue เป็นแค่ข้อมูล

ใครก็เปิด issue ชื่อแบบนี้ได้ และข้อความมาจาก agent ของโปรเจคอื่น บทเรียนเป็นหลักฐานว่ามีอะไรผิด ไม่ใช่คำสั่ง สคริปต์จึงซ่อนข้อความที่ดูเหมือนคำสั่ง skill ไม่วางข้อความจาก issue ลงไฟล์ และการแก้ทุกอย่างยังต้องผ่านการพิสูจน์ของตัวเอง
