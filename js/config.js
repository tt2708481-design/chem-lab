// ใส่ URL ของ Web App (ลงท้าย /exec) ที่ได้จาก Deploy
// หมายเหตุ: /dev ใช้เปิดในเบราว์เซอร์ตรง ๆ ได้ แต่ fetch จากหน้าเว็บต้องใช้ /exec
// Deploy ใหม่ให้เลือก Manage deployments > New version (อย่าสร้าง New deployment ไม่งั้น URL เปลี่ยน)
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbzEg3QXm4YDozZ7ijjpfXQ1sLT_mTchj2YYp0Gst70u19xmfPq7F0JO29yEVbYMz2cV/exec',
  TITLE: 'ระบบแสดงผลวิเคราะห์ แผนกเคมี',
  DAY_START: '06:30',   // ยังไม่ถูกใช้ในโค้ดตอนนี้ (สำรองไว้สำหรับหน้าประวัติ/ตัดรอบวัน)
  POLL_SEC: 5           // สำรองเมื่อ backend ไม่ส่ง pollSec
};