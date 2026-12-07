/* =====================================================================
 * การ์ดบนหน้าแรก: สถานะการตรวจปฏิทิน + ล็อกรอโอน (6 ธ.ค. 2569)
 * ข้อมูลมาจาก n8n "ตรวจปฏิทิน ชีท × Lark" (10:00 / 18:00) → หลังบ้าน opt=calstatus
 * ถอด = ลบ script นี้ใน index.html · ?cal_demo=1 = ข้อมูลจำลองทดสอบหน้าตา
 * ===================================================================== */
(function () {
    var DEMO = /[?&]cal_demo=1/.test(location.search);
    var DATA = null, BUSY = false, OPEN = {};
    var CK = 'pl_cal_cache';
    // แสดงทันทีจากข้อมูลที่จำไว้ (ไม่ต้องรอหลังบ้าน) แล้วค่อยอัปเดตเมื่อโหลดเสร็จ
    try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.d) { DATA = c.d; if (!DATA.empty) DATA.ageMin = (DATA.ageMin || 0) + Math.max(0, Math.round((Date.now() - c.t) / 60000)); } } catch (e) {}
    var STALE_MIN = 20 * 60; // ตรวจวันละ 2 รอบ (ห่างสุด 16 ชม.) เกินนี้ = ข้อมูลเก่า

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function call(opt) {
        if (DEMO) return Promise.resolve({ status: 'success', ageMin: 35, round: '10:00', from: '6 ธ.ค. 2569', to: '5 มี.ค. 2570', days: 90, matched: 79, mismatchTotal: 2, lockTotal: 5,
            mismatches: ['Pailay 20 ธ.ค. 2569 — รายเดือน: จอง K.บี | รายปี: ว่าง | Lark: มี', 'SunSea 3 ม.ค. 2570 — รายเดือน: ว่าง | รายปี: ระบายแล้ว | Lark: ไม่มี'],
            locks: ['Bubble Sea 6 ม.ค. 2570 — "ล็อก จูน BB"', 'Pailay 7 ม.ค. 2570 — "ล็อก Line@ Calls"', 'Pailay 8 ม.ค. 2570 — "ล็อก Line@ Calls"', 'Bubble Sea 9 ม.ค. 2570 — "ล็อก Line@"', 'Bubble Sea 10 ม.ค. 2570 — "ล็อก Line@"'], issues: [] });
        return fetch(scriptUrl, { method: 'POST', body: new URLSearchParams({ opt: opt, user: localStorage.getItem('name') || '' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).then(function (r) { return r.json(); });
    }

    var CSS = '.plh-cal{display:block;padding:12px 14px;margin:10px 0;cursor:pointer}.plh-cal .top{display:flex;align-items:center;gap:12px}.plh-cal .top>i{font-size:22px}' +
        '.plh-cal .m{flex:1;min-width:0}.plh-cal .m b{display:block}.plh-cal .m span{font-size:12.5px;color:var(--pl-muted)}.plh-cal .n{font-size:24px;font-weight:700}' +
        '.plh-cal .ls{display:none;margin-top:8px;padding-top:8px;border-top:1px dashed var(--pl-line);font-size:13px}.plh-cal.open .ls{display:block}.plh-cal .ls div{padding:3px 0;word-break:break-word}' +
        '.plh-cal.ok>.top>i,.plh-cal.ok .n{color:#16a34a}.plh-cal.warn{border-color:#f59e0b}.plh-cal.warn>.top>i,.plh-cal.warn .n{color:#d97706}.plh-cal.lock>.top>i,.plh-cal.lock .n{color:var(--pl-blue)}' +
        '.plh-cal.old .m span.age{color:var(--pl-bad)}' +
        '.plh-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0;align-items:stretch}.plh-pair>.plh-card{margin:0!important;min-width:0;position:relative;padding:10px 40px 10px 12px;flex-direction:column;align-items:flex-start;gap:2px}' +
        '.plh-pair>.plh-card .n{position:absolute;top:8px;right:12px}.plh-pair>.plh-card .m span{display:block}.plh-pair .plh-cal .top{display:block}.plh-pair .plh-cal .top>i{display:none}.plh-pair .plh-cal .top .m b{font-size:14px}.plh-pair .n{font-size:20px}.plh-pair>.plh-card .m span:empty{display:none}' +
        '.plh-pair>.plh-vdo>i{display:none}.plh-pair>.plh-vdo .m b{font-size:14px}';

    function ago(min) { return min < 1 ? 'เมื่อสักครู่' : min < 60 ? min + ' นาทีที่แล้ว' : Math.floor(min / 60) + ' ชม.' + (min % 60 ? ' ' + (min % 60) + ' นาที' : '') + 'ที่แล้ว'; }
    function listHtml(arr, total) {
        var h = (arr || []).map(function (s) { return '<div>• ' + esc(s) + '</div>'; }).join('');
        if (total > (arr || []).length) h += '<div>…และอีก ' + (total - arr.length) + ' รายการ (ดูในกลุ่ม Lark ใบจอง)</div>';
        return h;
    }
    function card(key, cls, icon, title, sub, num, body) {
        return '<div class="plh-card plh-cal ' + cls + (OPEN[key] ? ' open' : '') + '" data-cal="' + key + '"><div class="top"><i class="bi ' + icon + '"></i><div class="m"><b>' + title + '</b>' + sub + '</div><div class="n">' + num + '</div></div>' +
            (body ? '<div class="ls">' + body + '</div>' : '') + '</div>';
    }
    function homeCards() {
        var $h = $('main.plhome .plh-body');
        if (!$h.length || !DATA) return;
        $h.find('.plh-cal').remove();
        var html;
        if (DATA.empty) {
            html = card('check', 'old', 'bi-calendar-check', 'สถานะการตรวจปฏิทิน', '<span>ยังไม่มีผลตรวจ (รอรอบ 10:00 / 18:00)</span>', '–', '') +
                card('lock', 'old', 'bi-lock', 'สถานะล็อกรอโอน', '<span>ยังไม่มีผลตรวจ</span>', '–', '');
        } else {
            var old = DATA.ageMin > STALE_MIN;
            var ageTxt = 'ตรวจรอบ ' + esc(DATA.round) + ' · ' + ago(DATA.ageMin);
            var age = old ? '<span class="age">⚠️ ข้อมูลเก่า ตรวจสอบ n8n</span>' : '';
            var mm = DATA.mismatchTotal || 0, iss = (DATA.issues || []).length, ok = !mm && !iss;
            var subA = age;
            var info = '<div style="color:var(--pl-muted)">ช่วง ' + esc(DATA.from) + ' – ' + esc(DATA.to) + ' (' + DATA.days + ' วัน) · ตรงกัน ' + DATA.matched + ' คืน<br>' + ageTxt + '</div>';
            var bodyA = info + (mm ? '<div><b>⚠️ ไม่ตรงกัน ' + mm + ' จุด</b></div>' + listHtml(DATA.mismatches, mm) : '') + (iss ? '<div><b>❗ ข้อสังเกต</b></div>' + DATA.issues.map(function (s) { return '<div>• ' + esc(s) + '</div>'; }).join('') : '');
            var lk = DATA.lockTotal || 0;
            html = card('check', (ok ? 'ok' : 'warn') + (old ? ' old' : ''), ok ? 'bi-calendar-check' : 'bi-calendar-x', 'สถานะการตรวจปฏิทิน · ' + (ok ? 'ตรงกันทั้งหมด' : 'ไม่ตรงกัน ' + mm + ' จุด'), subA, ok ? '✓' : mm, bodyA) +
                card('lock', 'lock' + (old ? ' old' : ''), 'bi-lock', 'สถานะล็อกรอโอน', age, lk, '<div style="color:var(--pl-muted)">' + (lk ? 'รอลูกค้าโอน/ยืนยัน แล้วเปลี่ยนเป็นจองจริงหรือปล่อยวัน' : 'ไม่มีวันที่ล็อกรอโอนในช่วงตรวจ') + '<br>' + ageTxt + '</div>' + listHtml(DATA.locks, lk));
        }
        var $anchor = $h.find('.plh-vdo').first();
        if (!$anchor.length) $anchor = $h.find('.plh-stats').first();
        if ($anchor.length) $anchor.after(html); else $h.prepend(html);
        layout();
    }
    // จัดลำดับ: แถวตัวเลข → การ์ดตรวจปฏิทิน (เต็มแถว) → [คิว VDO Call | ล็อกรอโอน] บรรทัดเดียวกัน
    function layout() {
        var $h = $('main.plhome .plh-body'), $chk = $h.find('.plh-cal[data-cal="check"]').first(), $lock = $h.find('.plh-cal[data-cal="lock"]').first();
        if (!$chk.length || !$lock.length) return;
        var $vdo = $h.find('.plh-vdo').first(), $pair = $h.find('.plh-pair').first();
        if (!$pair.length) $pair = $('<div class="plh-pair"></div>');
        if ($chk.next()[0] !== $pair[0]) $chk.after($pair);
        if ($vdo.length && $vdo.parent()[0] !== $pair[0]) $pair.prepend($vdo);
        if ($lock.parent()[0] !== $pair[0]) $pair.append($lock);
    }
    window.plhCalLayout = layout;
    function load() {
        if (BUSY) return; BUSY = true;
        call('calstatus').then(function (r) { BUSY = false; if (r && r.status === 'success') { DATA = r; try { localStorage.setItem(CK, JSON.stringify({ t: Date.now(), d: r })); } catch (e) {} homeCards(); } }).catch(function () { BUSY = false; });
    }

    var prev = window.showhidepage;
    if (typeof prev === 'function') window.showhidepage = function () { var r = prev.apply(this, arguments); setTimeout(function () { if ($('main.plhome').is(':visible')) { if (DATA) homeCards(); load(); } }, 0); return r; };
    // ui.js renderHome แทนที่ .plh-body ทั้งก้อน → ใส่การ์ดกลับ
    new MutationObserver(function () { if (DATA && $('main.plhome .plh-body').length && !$('main.plhome .plh-cal').length && $('main.plhome .plh-stats').length) homeCards(); })
        .observe(document.body, { childList: true, subtree: true });
    setInterval(function () { if (localStorage.getItem('name') && !document.hidden && $('main.plhome').is(':visible')) load(); }, 300000);

    $(function () {
        $('head').append('<style>' + CSS + '</style>');
        $(document).on('click', '.plh-cal', function () { var k = $(this).data('cal'); OPEN[k] = !OPEN[k]; $(this).toggleClass('open', !!OPEN[k]); });
        if ($('main.plhome').is(':visible')) load();
    });
})();
