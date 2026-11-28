# Core

ตัว Stack Agent เอง: ติดตั้ง พิสูจน์ว่างานใช้ได้จริง แผนที่โค้ด และวงจรที่เปลี่ยนความผิดพลาดซ้ำๆ ให้เป็นกฎ ติดไปกับ plugin

agent ทุกตัวเรียก skill พวกนี้เองได้จากคำขอธรรมดา หรือจะพิมพ์ `/stack-agent:<name>` เองก็ได้

- **[add-endpoint](./add-endpoint/SKILL.md)**: เพิ่ม HTTP endpoint พร้อม contract เทส และแถวใน API map
- **[add-migration](./add-migration/SKILL.md)**: แก้ schema ฐานข้อมูลด้วย migration ที่รันได้จริง
- **[api-map](./api-map/SKILL.md)**: หาว่า endpoint ไหนอยู่ไฟล์ไหน และเรียกอะไรต่อ
- **[apply-lesson](./apply-lesson/SKILL.md)**: ใช้ข้อเสนอของ coach ในออฟฟิศ โดยตรวจหลักฐานก่อน ถ้ามีหลักฐานจริงและไม่ผ่อนอะไร lead ใช้ได้เอง (ค่าเริ่มต้น) ไม่งั้นรอคนอนุมัติ
- **[business-flow](./business-flow/SKILL.md)**: ทำแผนที่ขั้นตอนธุรกิจตั้งแต่ต้นจนจบ และตรวจแผนที่เทียบกับโค้ดและ verify check
- **[correct](./correct/SKILL.md)**: เปลี่ยนความผิดพลาดที่เกิดซ้ำให้เป็นกฎ guard หรือเทส
- **[feature-map](./feature-map/SKILL.md)**: หาว่าสิ่งที่ผู้ใช้ทำอยู่ตรงไหนในโค้ด
- **[lesson-inbox](./lesson-inbox/SKILL.md)**: สำหรับคนดูแล Stack Agent หรือ fork: อ่านบทเรียนที่โปรเจคส่งกลับมาเป็น GitHub issue แล้วเปลี่ยนเรื่องที่เจอบ่อยสุดเป็นการแก้เล็กๆ ที่พิสูจน์แล้ว
- **[mine-corrections](./mine-corrections/SKILL.md)**: ขุดหาคำแก้ที่คนต้องบอก agent ซ้ำๆ ในแชตเก่า
- **[office](./office/SKILL.md)**: ส่งงานใหญ่ให้ทีมทำ ทีมทำงานผ่านกระดานแล้วรายงานกลับพร้อมหลักฐาน
- **[reflect](./reflect/SKILL.md)**: สรุปบทเรียนจาก session ที่พลาด ลงใน skill หรือกฎของ repo
- **[run-evals](./run-evals/SKILL.md)**: ทดสอบว่า skill ที่แก้แล้วยังช่วยได้จริง ด้วยชุด eval
- **[sample-review](./sample-review/SKILL.md)**: สุ่มตรวจ commit ล่าสุด
- **[stack-agent-init](./stack-agent-init/SKILL.md)**: ติดตั้ง Stack Agent ลงใน repo
- **[verify](./verify/SKILL.md)**: พิสูจน์ว่างานใช้ได้กับโปรแกรมจริงก่อนบอกว่าเสร็จ
- **[which-skill](./which-skill/SKILL.md)**: บอกว่าสถานการณ์นี้ควรใช้ skill หรือ flow ไหน
