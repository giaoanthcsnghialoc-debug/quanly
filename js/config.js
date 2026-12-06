// Địa chỉ API (URL ứng dụng web Apps Script, kết thúc bằng /exec).
// Sau khi triển khai Apps Script, dán URL vào đây rồi đưa lại lên GitHub.
export const API_URLS = {
  PROD: 'https://script.google.com/macros/s/AKfycbw8BckZMDQP_AN1HwgEQpBKF2NYBZX6vef_OPv2YvuigTq7bOWQw0XNnsbLyuF70Rye/exec',   // ví dụ: 'https://script.google.com/macros/s/AKfy.../exec'
  DEMO: 'https://script.google.com/macros/s/AKfycbwaTRmcFbOVQeQ0_bzuThIZiBg23VZpfBp8bnKCf2AxzIaojOF1vmNGDEQVPv5ic7_u/exec'
};

// Trang nằm trong thư mục /demo/ thì dùng DEMO, còn lại dùng PROD.
export const ENV = /\/demo(\/|$)/.test(location.pathname) ? 'DEMO' : 'PROD';
export const API_URL = API_URLS[ENV];
export const APP_VERSION = '0.6.2';
