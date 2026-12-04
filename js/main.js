// สลับหน้าใน index.html: ?d=รหัส → แดชบอร์ด/TV, #input → หน้ากรอก, ไม่มีทั้งคู่ → เลือกแผนก
(function () {
  const $ = id => document.getElementById(id);
  function show() {
    const inp = location.hash === '#input', code = new URLSearchParams(location.search).get('d');
    $('vInput').hidden = !inp; $('vHome').hidden = inp || !!code; $('app').hidden = inp || !code;
    if (inp) ChemInput.enter();
  }
  window.addEventListener('hashchange', show); show();
})();