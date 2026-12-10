/* =====================================================================
 * การ์ดหน้าแรก: ภาษีขาย / ภาษีซื้อ ประจำเดือน (10 ธ.ค. 2569)
 * - ภาษีขาย = VAT ใบจอง (นับตามเดือนเข้าพัก) · ภาษีซื้อ = VAT รายจ่ายทางบัญชี (หน้ารายจ่าย/ค่าแรง)
 * - หลังบ้าน opt=vatsum (แคช 10 นาที) · แสดงเฉพาะ values = admin/owner · อยู่ใต้แถว [คิว VDO | ล็อกรอโอน]
 * - ถอด = ลบ script นี้ใน index.html · ?vat_demo=1 = ข้อมูลจำลอง
 * ===================================================================== */
(function () {
    var DEMO = /[?&]vat_demo=1/.test(location.search);
    var CK = 'pl_vat_cache', DATA = null, BUSY = false;
    try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.d) DATA = c.d; } catch (e) {}
    var TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    var CSS = '.plh-vatpair{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.plh-vatpair>.plh-card{margin:0!important;min-width:0;display:block;padding:10px 12px}' +
        '.plh-vat b{display:block;font-size:14px}.plh-vat .n{font-size:20px;font-weight:700;margin:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.plh-vat span{display:block;font-size:12px;color:var(--pl-muted)}' +
        '.plh-vat.sale .n{color:#0b7a4b}.plh-vat.buy .n{color:#b45309}';

    function allowed() { if (DEMO) return true; var v = String(localStorage.getItem('values') || '').toLowerCase(); return v === 'admin' || v === 'owner'; }
    function baht(n) { return '฿' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function call() {
        if (DEMO) return Promise.resolve({ status: 'success', data: { ym: '2026-12', sale: { month: 27773.32, year: 28473.32, count: 8 }, buy: { month: 342.02, year: 342.02, count: 2 } } });
        return fetch(scriptUrl, { method: 'POST', body: new URLSearchParams({ opt: 'vatsum', user: localStorage.getItem('name') || '' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).then(function (r) { return r.json(); });
    }
    function one(cls, title, x, unit, mon) {
        if (!x) return '<div class="plh-card plh-vat ' + cls + '"><b>' + title + '</b><div class="n">…</div><span>กำลังโหลด</span></div>';
        if (x.err) return '<div class="plh-card plh-vat ' + cls + '"><b>' + title + '</b><div class="n">–</div><span>อ่านไม่ได้: ' + $('<i>').text(x.err).html() + '</span></div>';
        return '<div class="plh-card plh-vat ' + cls + '"><b>' + title + ' ' + mon + '</b><div class="n">' + baht(x.month) + '</div><span>' + (x.count || 0) + ' ' + unit + ' · ทั้งปี ' + baht(x.year) + '</span></div>';
    }
    function render() {
        var $h = $('main.plhome .plh-body');
        if (!$h.length) return;
        $h.find('.plh-vatpair').remove();
        if (!allowed()) return;
        var mon = '';
        if (DATA && DATA.ym) { var p = DATA.ym.split('-'); mon = TH_M[Number(p[1]) - 1] + ' ' + (Number(p[0]) + 543); }
        var html = '<div class="plh-vatpair">' + one('sale', 'ภาษีขาย', DATA && DATA.sale, 'ใบจอง', mon) + one('buy', 'ภาษีซื้อ', DATA && DATA.buy, 'รายการ', mon) + '</div>';
        var $a = $h.find('.plh-pair').last();
        if (!$a.length) $a = $h.find('.plh-cal, .plh-vdo').last();
        if (!$a.length) $a = $h.find('.plh-stats').first();
        if ($a.length) $a.after(html); else $h.append(html);
    }
    function load() {
        if (BUSY || !allowed()) return; BUSY = true;
        call().then(function (r) { BUSY = false; if (r && r.status === 'success' && r.data) { DATA = r.data; try { localStorage.setItem(CK, JSON.stringify({ t: Date.now(), d: DATA })); } catch (e) {} render(); } }).catch(function () { BUSY = false; });
    }

    var prev = window.showhidepage;
    if (typeof prev === 'function') window.showhidepage = function () { var r = prev.apply(this, arguments); setTimeout(function () { if ($('main.plhome').is(':visible')) { render(); load(); } }, 0); return r; };
    // ui.js วาด .plh-body ใหม่ / calstatus.js จัดแถวใหม่ → ใส่การ์ดกลับและให้อยู่ใต้แถว VDO|ล็อก
    var T = 0;
    new MutationObserver(function () {
        if (T) return;
        T = setTimeout(function () {
            T = 0;
            var $h = $('main.plhome .plh-body'); if (!$h.length || !allowed() || !$h.find('.plh-stats').length) return;
            var $v = $h.find('.plh-vatpair'), $p = $h.find('.plh-pair').last();
            if (!$v.length || ($p.length && $p.next()[0] !== $v[0])) render();
        }, 50);
    }).observe(document.body, { childList: true, subtree: true });
    setInterval(function () { if (localStorage.getItem('name') && !document.hidden && $('main.plhome').is(':visible')) load(); }, 600000);
    $(function () {
        $('head').append('<style>' + CSS + '</style>');
        if ($('main.plhome').is(':visible')) { render(); load(); }
    });
})();
