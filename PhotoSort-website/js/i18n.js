// ภาษา: ไทย (ค่าเริ่มต้น) / English สำหรับเมนูและหัวข้อหลัก
const D = {
  th: {
    dashboard: 'ภาพรวม', upload: 'อัปโหลดรูป', browse: 'โฟลเดอร์รูป', settings: 'ตั้งค่า', admin: 'หลังบ้าน', help: 'ช่วยเหลือ',
    work: 'งาน', account: 'บัญชี', search: 'ค้นหาอินเด็กโค้ด ตึก ชั้น หรือชื่อไฟล์', signin: 'เข้าสู่ระบบ', signup: 'สมัครสมาชิก', signout: 'ออกจากระบบ',
    start: 'เริ่มใช้งานฟรี', demo: 'ดูตัวอย่างก่อน', notifications: 'การแจ้งเตือน', profile: 'โปรไฟล์', buildings: 'อาคาร 3 มิติ',
  },
  en: {
    dashboard: 'Overview', upload: 'Upload', browse: 'Folders', settings: 'Settings', admin: 'Admin', help: 'Help',
    work: 'Work', account: 'Account', search: 'Search index code, building, floor or file', signin: 'Sign in', signup: 'Create account', signout: 'Sign out',
    start: 'Get started', demo: 'See an example', notifications: 'Notifications', profile: 'Profile', buildings: '3D Buildings',
  },
};
let lang = localStorage.getItem('ps.lang') || 'th';
export const t = k => D[lang][k] ?? D.th[k] ?? k;
export const getLang = () => lang;
export function setLang(l) { lang = l; localStorage.setItem('ps.lang', l); document.documentElement.lang = l; }
document.documentElement.lang = lang;
