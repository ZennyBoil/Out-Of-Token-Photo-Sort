// ===== ตั้งค่าเว็บ =====
// 1) firebase: วางค่าจาก Firebase Console > Project settings > Your apps > Web app
//    ถ้าเว้นว่าง (apiKey = '') เว็บจะทำงานแบบ "โหมดเดโม" เก็บข้อมูลในเบราว์เซอร์นี้เท่านั้น
// 2) botApi: URL ของ LINE bot (FastAPI) ที่เปิดผ่าน ngrok เช่น https://xxxx.ngrok-free.app
//    ถ้าตั้งไว้ เว็บจะส่งรูปให้ AI ของ bot ช่วยจำแนก ถ้าไม่ตั้งจะใช้ตัวแยกสำรองในเบราว์เซอร์
export const CONFIG = {
  appName: 'PhotoSort',
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  },
  botApi: {
    baseUrl: '',
    apiKey: '',
    useAsStorage: false, // true = เก็บ/อ่านรูปจากคลังเดียวกับ LINE bot (รูปจาก LINE โผล่ในเว็บทันที)
  },
  // แอดมิน: โหมดเดโม = ผู้ใช้คนแรกที่สมัคร, โหมด Firebase = ตั้ง role: "admin" ใน Firestore Console (คู่มือข้อ 5)
  maintenance: false,
};

// ให้ผู้ใช้ตั้งค่า bot API จากหน้า ตั้งค่า ได้โดยไม่ต้องแก้ไฟล์
try {
  const o = JSON.parse(localStorage.getItem('ps.botApi') || 'null');
  if (o?.baseUrl) CONFIG.botApi = o;
} catch {}

export const isFirebase = () => !!CONFIG.firebase.apiKey;
