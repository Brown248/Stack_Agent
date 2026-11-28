# การออกรุ่น Stack Agent

วิธีออกรุ่นของ repo นี้ รุ่นหนึ่งคือ tag `vX.Y.Z` ที่ push ขึ้นไป `.github/workflows/release.yml` จะตรวจ tag ด้วย `scripts/release-notes.mjs` แล้วสร้าง GitHub Release ให้ (เผยแพร่เลย ไม่ใช่ draft) ของชุดนี้ใช้กับ repo นี้เท่านั้น `init` ไม่ได้ก๊อปไปใส่ในโปรเจกต์

[English](../releasing.md)

## ขั้นตอนออกรุ่น

1. ใน pull request ให้ตั้ง `version` เป็นเลขเดียวกันใน `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` และ `package.json`
2. ใน pull request เดียวกัน เปลี่ยนหัวข้อ `## Unreleased` ใน `CHANGELOG.md` เป็น `## X.Y.Z (YYYY-MM-DD)` และเปลี่ยน `## ยังไม่ออกรุ่น` ใน `CHANGELOG.th.md` แบบเดียวกัน หัวข้อภาษาอังกฤษจะกลายเป็นข้อความของ Release เลยเขียนให้เป็นแบบที่อยากให้ขึ้นบน GitHub
3. เช็กก่อน push: `node scripts/release-notes.mjs --check` (เอา tag จาก `plugin.json`) workflow ก็รันเช็กเดียวกันนี้บนทุก pull request ที่แตะไฟล์เวอร์ชันหรือ changelog
4. พอ merge แล้วและ CI เขียว ให้ติด tag ที่ commit ที่ merge แล้ว push tag:

   ```bash
   git tag -a vX.Y.Z -m "Stack Agent X.Y.Z" && git push origin vX.Y.Z
   ```

จากนั้น workflow จะตรวจ tag อีกรอบกับไฟล์ ณ tag นั้น แล้วสร้าง Release ชื่อ `Stack Agent X.Y.Z` ที่มีหัวข้อจาก changelog และลิงก์ไป changelog ภาษาไทย ณ tag นั้น จะติดป้าย Latest เฉพาะตอนที่ tag เป็นเลขสูงสุดในบรรดา tag ทั้งหมด และ tag ที่มี `-` ต่อท้าย (`v1.0.0-rc.1`) จะเป็น pre-release ถ้ามี Release นั้นอยู่แล้ว จะอัปเดตข้อความ ชื่อ และป้ายแทน

ต้อง push tag เอง ถ้าให้ workflow push tag ด้วย `GITHUB_TOKEN` ของมันเอง จะไม่มี workflow อื่นทำงานต่อ เลยจะไม่มี Release

## ถ้าเช็กไม่ผ่าน

`release-notes.mjs` จะจบด้วย exit 1 และบอกทุกจุดที่ไม่ตรง: ไฟล์เวอร์ชันที่เลขไม่ตรง changelog ที่หัวข้อรุ่นล่าสุดเป็นเลขอื่น หรือหัวข้อที่ไม่มีเนื้อหา ส่วน tag หรือ option ที่เขียนผิดรูปจะเป็น exit 2 ให้แก้ไฟล์ใน pull request ใหม่ ถ้า push tag ไปผิด commit แล้ว ให้ลบ tag ก่อน (`git push origin :refs/tags/vX.Y.Z`) แล้วค่อยติด tag ที่ commit ที่แก้แล้ว

## ทำ Release ย้อนหลังหรือทำใหม่

รัน workflow เอง: Actions, `release`, Run workflow แล้วใส่ `tag` (เช่น `v0.5.3`) ค่าเริ่มต้น `dry_run` เปิดอยู่ คือแค่เช็กแล้วพิมพ์ข้อความออกมา พร้อมบอกว่าจะเป็น Latest หรือ pre-release ไหม ปิด `dry_run` เพื่อสร้าง Release จริง หรืออัปเดตถ้ามีอยู่แล้ว workflow ใช้สคริปต์ตัวล่าสุดเสมอ และอ่านไฟล์ของ tag ด้วย `--ref` เลยเช็ก tag เก่าที่ออกก่อนมีสคริปต์นี้ได้

ดูข้อความของ tag ไหนก็ได้ในเครื่อง: `node scripts/release-notes.mjs --ref vX.Y.Z --tag vX.Y.Z`
