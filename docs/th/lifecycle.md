# SDLC และ STLC ใน Stack Agent

แต่ละเฟสของวงจรพัฒนาซอฟต์แวร์ (SDLC) และวงจรการทดสอบ (STLC) อยู่ตรงไหนใน Stack Agent และเฟสไหนที่ยังไม่มีอะไรรองรับ skill `/stack-agent:sdlc` และ `/stack-agent:stlc` มีแผนที่เดียวกันนี้ไว้ให้ agent ใช้

[English](../lifecycle.md)

## สองวงจร

- **SDLC** คือชีวิตทั้งหมดของซอฟต์แวร์ ตั้งแต่มีคำขอจนเลิกใช้
- **STLC** คืองานทดสอบที่อยู่ข้างใน SDLC เริ่มทันทีที่มีความต้องการ ไม่ต้องรอเขียนโค้ดเสร็จ: V-model จับคู่ทุกเฟสของการพัฒนากับระดับการทดสอบ และ shift-left ดึงการคิดเรื่องทดสอบไปไว้ตั้งแต่ตอนเก็บความต้องการ

| | SDLC | STLC |
| --- | --- | --- |
| ขอบเขต | ชีวิตทั้งหมดของซอฟต์แวร์ | เฉพาะการทดสอบ อยู่ข้างใน SDLC |
| คำถาม | สร้างอะไร สร้างยังไง ปล่อยยังไง | ของที่สร้างถูกไหม และรู้ได้ยังไง |
| ผลลัพธ์ | ซอฟต์แวร์ที่ใช้งานได้ | หลักฐานผ่านหรือไม่ผ่าน และรายงาน |

## เป็นแผนที่ ไม่ใช่ลำดับบังคับ

จำนวนเฟสไม่มีคำตอบที่ถูกตายตัว แต่ละแหล่งแบ่ง SDLC ไว้ 5 ถึง 7 เฟส ส่วน ISO/IEC/IEEE 12207 กำหนดเป็น process ไม่ใช่ phase และไม่บังคับโมเดลใด STLC 6 เฟสด้านล่างเป็นโมเดลที่คนทำงานใช้กันทั่วไป ไม่ใช่มาตรฐานของ ISTQB ซึ่งใช้ 7 กิจกรรมทดสอบ และบอกว่ากิจกรรมทับซ้อนและวนซ้ำได้ Stack Agent ไม่บังคับวิธีทำงานแบบเดียว (ดู [out-of-scope.md](out-of-scope.md) หัวข้อ "วิธีพัฒนาแบบเดียวสำหรับทุกโปรเจค") skill จึงใช้เฉพาะเฟสที่งานนั้นต้องใช้ และไม่เขียนเอกสารแผนหรือเอกสารทดสอบถ้าไม่มีคนขอ

## SDLC

| เฟส | ใน Stack Agent | หลักฐาน |
| --- | --- | --- |
| ความต้องการ | `/stack-agent:challenge-plan` ถามจนแผนชัด, `/stack-agent:write-spec` เขียนเป็น spec, `/stack-agent:glossary` ตกลงคำศัพท์, `/stack-agent:spec-to-checks` เปลี่ยนเป็น check ที่ fail ก่อนเขียนโค้ด | คำตอบของผู้ใช้ spec และ check ใหม่ที่ fail กับโค้ดตอนนี้ |
| ออกแบบ | `.stack-agent/rules.md`, กฎ guard, `/stack-agent:api-map`, `/stack-agent:feature-map`, `/stack-agent:business-flow` สำหรับขั้นตอนธุรกิจที่งานวิ่งผ่าน | guard ผ่าน |
| เขียนโค้ด | `/stack-agent:test-first`, `/stack-agent:build-ticket`, `/stack-agent:add-endpoint`, `/stack-agent:add-migration`, `/stack-agent:safe-refactor`, `/stack-agent:upgrade-dependency`, guard ที่รันหลังแก้ไฟล์ทุกครั้ง | `guard.mjs` ผ่าน |
| ทดสอบ | `/stack-agent:stlc`, `/stack-agent:verify`, Stop hook | verify แบบเต็มผ่าน และมี check ที่จับการเปลี่ยนได้ |
| รีวิว | `/stack-agent:review-change` สำหรับ branch หรือ PR, `/stack-agent:security-review` สำหรับความปลอดภัย, `/stack-agent:sample-review` กับ agent `reviewer` และ `finding-verifier` สำหรับสุ่มตรวจ commit | finding จากการรีวิว และ finding ที่ยืนยันแล้วใน review log |
| ปล่อย | `/stack-agent:pr-body` เขียนคำอธิบาย PR, workflow CI ที่ `/stack-agent:stack-agent-init` เขียนให้ | CI ผ่านบน pull request |
| ดูแล | `/stack-agent:debug`, `/stack-agent:correct`, `/stack-agent:reflect`, `/stack-agent:mine-corrections` | repro ที่แดงก่อนแก้และเขียวหลังแก้ หรือกฎหรือ check ใหม่ |

skill ทางเข้า: `/stack-agent:sdlc`

## STLC

| เฟส | ใน Stack Agent | หลักฐาน |
| --- | --- | --- |
| วิเคราะห์ความต้องการ | `/stack-agent:stlc` เฟส 1 และ `/stack-agent:spec-to-checks` | แต่ละพฤติกรรมเขียนเป็น input กับผลที่คาดไว้ |
| วางแผน | `/stack-agent:stlc` เฟส 2 | อะไรทดสอบ และอะไรไม่ทดสอบพร้อมเหตุผล |
| ออกแบบเคส | `/stack-agent:stlc` เฟส 3 และ `/stack-agent:verify` ที่ขอเคสสำเร็จกับเคสปฏิเสธ | เคสที่ตั้งชื่อแล้ว ครบทั้งสองฝั่งของทุกขีดจำกัด |
| เตรียมสภาพแวดล้อม | `.stack-agent/verify.json` (`server`, `baseUrl`) | รันได้หนึ่งเคสด้วย `--check <name>` |
| รันทดสอบ | `/stack-agent:verify` และขั้น against | รันเต็มผ่าน และมีเคสใหม่ที่จับการเปลี่ยนได้ |
| ปิดรอบ | `/stack-agent:stlc` เฟส 6 | ตาราง พฤติกรรม เคส ผล พร้อม path ของหลักฐาน |

7 กิจกรรมของ ISTQB เทียบได้ดังนี้: planning คู่กับวางแผน, monitoring and control คู่กับการรัน verify ซ้ำระหว่างทำงาน, analysis คู่กับวิเคราะห์ความต้องการ, design คู่กับออกแบบเคส, implementation คู่กับเตรียมสภาพแวดล้อม, execution คู่กับรันทดสอบ, completion คู่กับปิดรอบ

## ช่องว่าง

เรื่องเหล่านี้ยังไม่มี skill เฉพาะ จะเพิ่มก็ต่อเมื่อรันแบบไม่มี plugin แล้วเห็นว่า agent ทำพลาดจริง (ดู [customizing.md](customizing.md) หัวข้อเรื่องการเขียน skill เพื่อแก้พฤติกรรม):

- **ออกแบบเคส:** เลือกเคสด้วยเทคนิค (ขีดจำกัด, input ว่าง, สถานะ) มากกว่าที่ `stlc` ระบุไว้
- **ปิดรอบ:** รายงานที่บอกว่าอะไรยังไม่ได้ทดสอบและความเสี่ยงที่เหลือ มากกว่าที่ `stlc` ระบุไว้

ตอนนี้โยงความต้องการไปหาหลักฐานได้แล้ว: คอลัมน์ `Check` ใน feature map ระบุชื่อ verify check ที่ครอบคลุมฟีเจอร์นั้น และ `feature-map.mjs` จะ fail เมื่อ check ที่ตั้งชื่อไว้หายไป
