# ติว ก.พ. ภาค ก. (Next.js)

แปลงมาจากไฟล์ HTML เดิม เป็น Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4 (ต้องใช้ Node.js 20 ขึ้นไป)

## เริ่มใช้งาน
```bash
npm install
npm run dev        # เปิด http://localhost:3000
```

## Build / Deploy
- `npm run build` → ได้โฟลเดอร์ `out/` (static export) นำไปวางบน Netlify, Cloudflare Pages, GitHub Pages ฯลฯ ได้เลย
- ใช้ Vercel: push ขึ้น GitHub แล้ว import โปรเจกต์ (ลบ `output: "export"` ใน `next.config.mjs` ได้ถ้าต้องการ)
- ถ้าวางใน sub-path (เช่น GitHub Pages) ตั้ง `basePath` ใน `next.config.mjs` และ `NEXT_PUBLIC_BASE_PATH` ให้ตรงกัน

## โครงสร้าง
```
app/layout.tsx        ฟอนต์ Sarabun, metadata, PWA
app/page.tsx          หน้าเดียวของแอป
app/globals.css       Tailwind (@theme: สี/เงา/แอนิเมชัน) + base styles
postcss.config.mjs    เปิดใช้ @tailwindcss/postcss
components/Game.tsx   ตรรกะเกม (หน้าหลัก / ทำข้อสอบ / สรุปผล)
lib/types.ts          ชนิดข้อมูล
lib/storage.ts        localStorage + รวมข้อมูลตอนนำเข้า
lib/fx.ts             เสียง เอฟเฟกต์ สุ่ม
lib/data.ts           โหลด topics/exam/answers แล้วรวมเป็นชุดข้อสอบ
public/data/          topics.json, exam.json (ข้อสอบ ไม่มีเฉลย), answers.json (เฉลย key = n)
data/source/questions.json  ไฟล์ต้นฉบับรวม (2,656 ข้อ)
scripts/split-questions.mjs แยกต้นฉบับเป็น public/data/*
```

## ที่ต่างจากไฟล์ HTML เดิม
- ข้อสอบแยกเป็น `public/data/exam.json` และเฉลย `public/data/answers.json` โหลดตอนเปิดแอป (ไม่ฝังในโค้ด)
- ตัดการซิงก์คลาวด์ (`claude.use`) ออก เพราะใช้ได้เฉพาะใน Claude artifact
  ความคืบหน้าเก็บใน localStorage คีย์เดิม `kp70_game_v1` และสำรอง/นำเข้าไฟล์ JSON ได้เหมือนเดิม
  (นำไฟล์สำรองจากเวอร์ชัน HTML เดิมมา 📥 นำเข้าได้เลย)
- ถ้าต้องการซิงก์ข้ามเครื่อง ต่อ Supabase / Firebase เพิ่มได้ที่ `commit()` ใน `Game.tsx`

## เพิ่ม/แก้ข้อสอบ
แก้ `data/source/questions.json` แล้วรัน `node scripts/split-questions.mjs` โดยแต่ละข้อมีฟิลด์ `n` (id ไม่ซ้ำ), `t` (หัวข้อ), `y` (ปี, 0 = ชุดฝึก), `q`, `o`, `a`, `at`, `s`, `c`
