// อ่านข้อมูลอุปกรณ์ของผู้ใช้จากเบราว์เซอร์ (ใช้บันทึกประวัติการเข้าสู่ระบบ)
// หมายเหตุ: เบราว์เซอร์อ่าน IP address เองไม่ได้ ของจริงให้ Cloud Function บันทึก IP จากฝั่งเซิร์ฟเวอร์
export function deviceInfo() {
  const ua = navigator.userAgent;
  const browser = /Line\//i.test(ua) ? 'LINE (ในแอป)' : /Edg\//.test(ua) ? 'Microsoft Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Google Chrome' : /Safari\//.test(ua) ? 'Safari' : 'อื่นๆ';
  const ver = (ua.match(/(?:Edg|OPR|Firefox|Chrome|Version)\/(\d+)/) || [])[1] || '';
  const os = /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'ไม่ทราบ';
  const type = /iPad|Tablet/.test(ua) ? 'แท็บเล็ต' : /Mobi|iPhone|Android/.test(ua) ? 'มือถือ' : 'คอมพิวเตอร์';
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
  return {
    browser: browser + (ver ? ' ' + ver : ''), os, type,
    screen: `${screen.width}×${screen.height}`,
    lang: navigator.language || '', tz,
    ua,
  };
}
export const deviceLabel = d => d ? `${d.type} · ${d.os} · ${d.browser}` : 'ไม่ทราบ';
