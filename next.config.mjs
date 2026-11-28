// /** @type {import('next').NextConfig} */
// const nextConfig = {
//   // สร้างเป็นไฟล์ static (โฟลเดอร์ out/) นำไปวางที่ไหนก็ได้ ไม่ต้องมีเซิร์ฟเวอร์
//   // ถ้าจะ deploy บน Vercel แบบปกติ ลบบรรทัดนี้ออกได้
//   output: "export",
//   images: { unoptimized: true },
// };
// export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
};
export default nextConfig;