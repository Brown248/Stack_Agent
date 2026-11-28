# Engineer

งานโค้ดประจำวัน ตั้งแต่ spec ไปจนถึง pull request ที่ merge แล้ว ติดไปกับ plugin

agent ทุกตัวเรียก skill พวกนี้เองได้จากคำขอธรรมดา หรือจะพิมพ์ `/stack-agent:<name>` เองก็ได้

- **[architecture-scan](./architecture-scan/SKILL.md)**: หา module ที่ควรปรับให้ลึกขึ้น แสดงเป็นรายงาน HTML
- **[build-spec](./build-spec/SKILL.md)**: ทำทั้ง spec บน branch เดียว ใช้ subagent ต่อ ticket
- **[build-ticket](./build-ticket/SKILL.md)**: ทำ ticket เดียวแบบเขียนเทสก่อน ตรวจ แล้วส่งรีวิว
- **[debug](./debug/SKILL.md)**: แก้บั๊กโดยเริ่มจาก repro ที่ทำให้ fail ได้ก่อน
- **[glossary](./glossary/SKILL.md)**: ตกลงคำศัพท์ของโปรเจคใน glossary และบันทึกการตัดสินใจ
- **[module-design](./module-design/SKILL.md)**: ออกแบบ module ให้ลึก: interface เล็ก รอยต่อชัด
- **[plan-large-work](./plan-large-work/SKILL.md)**: วางแผนงานใหญ่เกินหนึ่ง session เป็นแผนที่ของ ticket ที่ต้องตัดสินใจ
- **[pr-body](./pr-body/SKILL.md)**: เขียนคำอธิบาย PR: สรุปเป็นภาพ หลักฐาน และความเสี่ยงตอน merge
- **[review-change](./review-change/SKILL.md)**: รีวิว branch หรือ PR เทียบกับ spec และมาตรฐานโค้ด
- **[safe-refactor](./safe-refactor/SKILL.md)**: จัดโครงโค้ดใหม่ และพิสูจน์ด้วยผลรันก่อนกับหลังว่าการทำงานไม่เปลี่ยน
- **[sdlc](./sdlc/SKILL.md)**: บอกว่างานอยู่เฟสไหนของ SDLC และอะไรเป็นหลักฐานของแต่ละเฟส
- **[security-review](./security-review/SKILL.md)**: ตรวจงานที่แก้หาปัญหาความปลอดภัย รายงานเฉพาะข้อที่ยืนยันแล้ว
- **[session-retro](./session-retro/SKILL.md)**: ทบทวน session แล้วเสนอสิ่งที่ควรปรับในสภาพแวดล้อมของ agent
- **[setup-workflow](./setup-workflow/SKILL.md)**: ตั้งค่า issue tracker, label สำหรับ triage และเอกสารโดเมน
- **[sort-issues](./sort-issues/SKILL.md)**: คัด issue และ PR จากคนนอกเข้าสถานะ triage
- **[source-research](./source-research/SKILL.md)**: ค้นจากแหล่งทางการ แล้วบันทึกพร้อมอ้างอิง
- **[spec-to-checks](./spec-to-checks/SKILL.md)**: เปลี่ยน spec เป็น check ที่ fail ก่อนเริ่มเขียนโค้ด
- **[split-tickets](./split-tickets/SKILL.md)**: แตก spec หรือแผนเป็น ticket เล็กๆ ที่บอกว่าอะไรรออะไร
- **[step-script](./step-script/SKILL.md)**: เขียนสคริปต์ที่พาคนทำงานที่มีแต่คนทำได้ทีละขั้น
- **[stlc](./stlc/SKILL.md)**: วางแผนทดสอบงานหนึ่งชิ้น และสรุปผลทดสอบ
- **[test-first](./test-first/SKILL.md)**: ทำฟีเจอร์หรือแก้บั๊กแบบเขียนเทสก่อน (red-green-refactor)
- **[try-idea](./try-idea/SKILL.md)**: ตอบคำถามด้านดีไซน์ด้วยโค้ดทิ้งได้
- **[upgrade-dependency](./upgrade-dependency/SKILL.md)**: อัปเกรด dependency ทีละเวอร์ชัน รัน verify ทั้งก่อนและหลัง
- **[write-spec](./write-spec/SKILL.md)**: เปลี่ยนบทสนทนาให้เป็น spec บน issue tracker
