/* =====================================================================
 * ตัวเลขแจ้งเตือนบนไอคอนแอปหน้าโฮม (9 ธ.ค. 2569) — Badging API
 * รวมตัวเลขแดงของเมนู (ค้างชำระ / Check In / VDO / ออเดอร์อาหาร / คืนเงินประกัน)
 * ใช้ได้เมื่อ "เพิ่มลงหน้าจอโฮม" แล้ว (iOS 16.4+) และอนุญาตการแจ้งเตือนครั้งแรก
 * อัปเดตเมื่อเปิดแอป/แอปทำงานอยู่ (ยังไม่ใช่ push ตอนปิดแอป) · ถอด = ลบ script นี้
 * ===================================================================== */
(function () {
    if (!('setAppBadge' in navigator)) return;
    var STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    var last = -1;
    function count() {
        var n = 0;
        $('nav.navbar .pl-badge[data-b]').each(function () {
            var t = $.trim($(this).text()); if (!t) return;
            var v = parseInt(t, 10); n += isNaN(v) ? 1 : v; // "!" = 1
        });
        return n;
    }
    function apply() {
        if (!localStorage.getItem('name')) { if (last !== 0) { last = 0; try { navigator.clearAppBadge(); } catch (e) {} } return; }
        var n = count(); if (n === last) return; last = n;
        try { n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {}
    }
    // iOS ต้องขอสิทธิ์แจ้งเตือนก่อนจึงแสดงเลขบนไอคอน (ขอครั้งเดียว ตอนกดครั้งแรกหลังล็อกอิน)
    function ask() {
        if (!STANDALONE || !('Notification' in window) || Notification.permission !== 'default' || localStorage.getItem('pl_badge_asked') || !localStorage.getItem('name')) return;
        localStorage.setItem('pl_badge_asked', '1');
        try { Notification.requestPermission().then(apply); } catch (e) {}
    }
    $(function () {
        $(document).on('click', ask);
        setInterval(apply, 5000);
        document.addEventListener('visibilitychange', function () { if (document.hidden) { last = -1; apply(); } else apply(); });
        window.addEventListener('pagehide', apply);
        setTimeout(apply, 3000);
    });
})();
