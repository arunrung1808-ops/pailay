/* vdo.js — หน้า "คิว VDO Call" (ของเรา, 6 ธ.ค. 2569) · หลังบ้าน opt=vdolist / vdosave / vdoclose (backend vdo.js)
 * ลงคิว → หลังบ้านส่งข้อความแม่แบบเข้ากลุ่ม Lark "VDO Call จองบ้าน" + เตือนก่อนเวลานัด 30 นาที (ตัวตั้งเวลา vdoTick)
 * เลยเวลานัด 30 นาทีแล้วยังไม่ปิดคิว = แดง (รายการ + การ์ดหน้าแรก + งานด่วน)
 * ถอด = ลบ script นี้ใน index.html · ?vdo_demo=1 = ข้อมูลจำลองทดสอบหน้าตา (ไม่เรียกหลังบ้าน) */
(function () {
    'use strict';
    if (!window.jQuery) return;
    var $ = window.jQuery, DEMO = /[?&]vdo_demo=1/.test(location.search);
    var DATA = null, VIEW = 'list', CUR = null, BUSY = false;
    var CK = 'pl_vdo_cache';
    try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.d && c.d.open) DATA = c.d; } catch (e) {}
    var HOUSES = ['Pailay', 'Viewlay', 'Sea Time', 'SunSea', 'Sunrise', 'Bubble Sea'];
    var DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'], MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function user() { return localStorage.getItem('name') || 'พนักงาน'; }
    function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date()); }
    function addDays(ymd, n) { var p = ymd.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
    function thDay(ymd) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); if (!m) return ymd || '';
        if (ymd === today()) return 'วันนี้';
        if (ymd === addDays(today(), 1)) return 'พรุ่งนี้';
        return DOW[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] + ' ' + (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + (+m[1] + 543);
    }
    function newId() { var b = new Uint8Array(4); window.crypto.getRandomValues(b); return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
    function house(name) { var h = window.pailayHouse ? window.pailayHouse(name) : { short: name, c: '#dfe7ec' }; return { s: h.s || String(h.short || name).replace(/\s+/g, '').slice(0, 2).toUpperCase(), short: h.short, c: h.c }; }
    function toast(msg, icon) { if (window.Swal) Swal.fire({ toast: true, position: 'top', timer: 2600, showConfirmButton: false, icon: icon || 'success', title: msg }); else alert(msg); }
    function call(opt, data) {
        if (DEMO) return new Promise(function (ok) { setTimeout(function () { ok(demo(opt, data || {})); }, 250); });
        return fetch(scriptUrl, { method: 'POST', body: new URLSearchParams(Object.assign({ opt: opt, user: user() }, data || {})), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).then(function (r) { return r.json(); });
    }

    /* ---------- CSS (ของไฟล์นี้) ---------- */
    var CSS = '.vdoqueue .vq-top{display:flex;align-items:center;gap:8px;margin-bottom:12px}.vdoqueue .vq-top h5{margin:0;flex:1;font-weight:700}' +
        '.vq-btn{border:1px solid var(--pl-line);background:var(--pl-card,#fff);color:var(--pl-text);border-radius:12px;padding:9px 14px;font-weight:600;font-size:14px}' +
        '.vq-btn.pri{background:var(--pl-blue);border-color:var(--pl-blue);color:#fff}.vq-btn.bad{color:var(--pl-bad)}.vq-btn.block{display:block;width:100%;margin-top:8px;text-align:center;text-decoration:none}' +
        '.vq-sec{display:inline-block;font-size:13px;font-weight:700;color:var(--pl-muted);margin:14px 0 6px;background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:10px;padding:3px 10px}' +
        '.vq-card{display:flex;gap:10px;align-items:center;background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:16px;padding:12px 14px;margin-bottom:8px;cursor:pointer;box-shadow:var(--pl-shadow)}' +
        '.vq-card.late{border-color:var(--pl-bad);background:linear-gradient(rgba(229,72,77,.08),rgba(229,72,77,.08)),var(--pl-card,#fff);border-left:5px solid var(--pl-bad)}' +
        '.vq-dot{flex:none;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;color:#0f2a37}' +
        '.vq-m{flex:1;min-width:0}.vq-m b{display:block;font-size:15px}.vq-m>span{display:block;font-size:12.5px;color:var(--pl-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.vq-t{text-align:right}.vq-t b{display:block;font-size:17px}.vq-t span{font-size:12px;color:var(--pl-muted)}' +
        '.vq-tag{display:inline-block;font-size:11.5px;font-weight:700;border-radius:8px;padding:1px 7px;margin-right:5px}' +
        '.vq-tag.w{background:#fff1d6;color:#a35a00}.vq-tag.r{background:var(--pl-bad);color:#fff}.vq-tag.ok{background:#dcf5e3;color:#15803d}.vq-tag.off{background:#eef2f4;color:#5b7683}.vq-tag.i{background:var(--pl-ice);color:var(--pl-blue)}' +
        '.vq-form{background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:18px;padding:16px}.vq-form label{display:block;font-size:13px;font-weight:600;margin:12px 0 5px}.vq-form label:first-child{margin-top:0}' +
        '.vq-form input,.vq-form textarea{width:100%;border:1px solid var(--pl-line);border-radius:12px;padding:10px 12px;font-size:16px;background:var(--pl-card,#fff);color:var(--pl-text)}' +
        '.vq-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.vq-chip{border:1px solid var(--pl-line);background:var(--pl-card,#fff);border-radius:20px;padding:6px 12px;font-size:13.5px;color:var(--pl-text)}.vq-chip.on{background:var(--pl-blue);border-color:var(--pl-blue);color:#fff}' +
        '.vq-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.vq-err{color:var(--pl-bad);font-size:14px;margin-top:10px;font-weight:600}.vq-hint{font-size:12.5px;color:var(--pl-muted);margin-top:10px}' +
        '.vq-detail table{width:100%}.vq-detail td{padding:7px 0;border-bottom:1px solid var(--pl-line);font-size:14.5px}.vq-detail td:first-child{color:var(--pl-muted);width:40%}' +
        '.vq-out{display:grid;grid-template-columns:1fr 1fr;gap:10px}.vq-out button{border:2px solid var(--pl-line);background:var(--pl-card,#fff);border-radius:14px;padding:14px 8px;font-size:16px;font-weight:700;color:var(--pl-text)}' +
        '.vq-out button.on[data-out="จอง"]{background:#dcf5e3;border-color:#16a34a;color:#15803d}.vq-out button.on[data-out="ไม่จอง"]{background:#fde8e8;border-color:var(--pl-bad);color:var(--pl-bad)}' +
        '.vq-tag.no{background:#fde8e8;color:var(--pl-bad)}.vq-tag.fu{background:#ffedd5;color:#c2410c}.vq-sec.fu{color:#c2410c;border-color:#fdba74}' +
        '.vq-card.fu{border-color:#fdba74;border-left:5px solid #f97316;background:linear-gradient(rgba(249,115,22,.07),rgba(249,115,22,.07)),var(--pl-card,#fff)}' +
        '.vq-empty{text-align:center;color:var(--pl-muted);padding:22px 0;font-size:14px}' +
        '.plh-vdo{display:flex;align-items:center;gap:12px;padding:12px 14px;margin:10px 0;cursor:pointer}.plh-vdo i{font-size:22px;color:var(--pl-blue)}.plh-vdo .m{flex:1}.plh-vdo .m b{display:block}.plh-vdo .m span{font-size:12.5px;color:var(--pl-muted)}.plh-vdo .n{font-size:24px;font-weight:700}' +
        '.plh-vdo.late{border-color:var(--pl-bad);background:linear-gradient(rgba(229,72,77,.08),rgba(229,72,77,.08)),var(--pl-card,#fff)}.plh-vdo.late i,.plh-vdo.late .n,.plh-vdo.late .m span{color:var(--pl-bad)}';

    /* ---------- วาดหน้า ---------- */
    function tag(q) {
        if (q.status === 'ยกเลิก') return '<span class="vq-tag off">ยกเลิก</span>';
        if (q.follow) return '<span class="vq-tag fu">ติดตาม · อีก ' + q.followLeft + ' วัน</span>';
        if (!q.open) return q.outcome === 'ไม่จอง' ? '<span class="vq-tag no">ไม่จอง</span>' : '<span class="vq-tag ok">' + (q.outcome === 'จอง' ? 'จอง' : 'VDO แล้ว') + '</span>';
        if (q.late) return '<span class="vq-tag r">เลยเวลานัด</span>';
        if (q.date === today()) return '<span class="vq-tag w">วันนี้</span>';
        return '<span class="vq-tag i">รอ</span>';
    }
    function card(q) {
        var h = house(q.house);
        return '<div class="vq-card' + (q.late ? ' late' : '') + (q.follow ? ' fu' : '') + '" data-vq="' + esc(q.id) + '"><div class="vq-dot" style="background:' + h.c + '">' + esc(h.s) + '</div>' +
            '<div class="vq-m"><b>' + esc(q.name) + ' · ' + esc(q.house) + '</b><span>' + tag(q) + esc(q.phone || (q.line ? 'Line ' + q.line : 'ไม่มีเบอร์')) + (q.result ? ' · ' + esc(q.result) : '') + '</span></div>' +
            '<div class="vq-t"><b>' + esc(q.time) + '</b><span>' + esc(thDay(q.date)) + '</span></div></div>';
    }
    function find(id) { var all = DATA ? DATA.open.concat(DATA.follow || [], DATA.closed) : []; for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; return null; }
    function render() {
        var $b = $('main.vdoqueue .vq-body'); if (!$b.length) return;
        if (VIEW === 'form') return renderForm($b);
        if (VIEW === 'result' && R) return renderResult($b);
        if (VIEW === 'detail' && CUR) return renderDetail($b, find(CUR));
        $('main.vdoqueue .vq-top h5').text('คิว VDO Call');
        $('main.vdoqueue .vq-back').hide(); $('main.vdoqueue .vq-new').show();
        if (!DATA) { $b.html('<div class="vq-empty">กำลังโหลด…</div>'); return; }
        var h = DATA.larkReady ? '' : '<div class="alert alert-warning py-2">ยังไม่ได้ตั้งค่าบอท Lark ของกลุ่ม VDO Call — ลงคิวได้ แต่ข้อความจะยังไม่ส่ง (แจ้งเจ้าของ)</div>';
        h += '<div class="vq-sec">รอ VDO Call (' + DATA.open.length + ')' + (DATA.late ? ' · <span style="color:var(--pl-bad)">เลยเวลานัด ' + DATA.late + '</span>' : '') + '</div>';
        h += DATA.open.length ? DATA.open.map(card).join('') : '<div class="vq-empty">ไม่มีคิวค้าง ✓</div>';
        var fl = DATA.follow || [];
        if (fl.length) h += '<div class="vq-sec fu">ติดตามผล · VDO แล้วยังไม่จอง (' + fl.length + ')</div><div class="vq-hint" style="margin:0 0 8px">อยู่ที่นี่ 7 วันหลังปิดคิว และเตือนในกลุ่ม Lark ทุกวัน 10:00 · ลูกค้าจองแล้ว กดการ์ด → "ลูกค้าจองแล้ว"</div>' + fl.map(card).join('');
        if (DATA.closed.length) h += '<div class="vq-sec">ปิดคิวแล้ว (30 วันล่าสุด)</div>' + DATA.closed.map(card).join('');
        $b.html(h);
    }
    function renderDetail($b, q) {
        if (!q) { VIEW = 'list'; return render(); }
        $('main.vdoqueue .vq-top h5').text('คิว VDO Call'); $('main.vdoqueue .vq-back').show(); $('main.vdoqueue .vq-new').hide();
        var lark = q.lark.indexOf('ส่งแล้ว') === 0 ? '✓ ส่ง Lark แล้ว' : q.lark.indexOf('ล้มเหลว') === 0 ? '⚠ ส่ง Lark ไม่สำเร็จ ระบบจะลองใหม่เอง' : 'ยังไม่ได้ส่ง Lark';
        var row = function (k, v) { return '<tr><td>' + k + '</td><td>' + v + '</td></tr>'; };
        $b.html('<div class="vq-form vq-detail"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px"><b style="font-size:18px">' + esc(q.house) + '</b>' + tag(q) + '</div>' +
            '<div class="vq-hint" style="margin:0 0 8px">' + esc(lark) + (q.remind.indexOf('ส่งแล้ว') === 0 ? ' · เตือน 30 นาทีแล้ว' : '') + '</div><table>' +
            row('ผู้ติดต่อ', esc(q.name)) + row('เบอร์โทร', q.phone ? '<a href="tel:' + esc(q.phone) + '">' + esc(q.phone) + '</a>' : '<span style="color:var(--pl-muted)">ไม่ระบุ</span>') + row('ID Line', q.line ? esc(q.line) : '<span style="color:var(--pl-muted)">ไม่ระบุ</span>') + (q.note ? row('หมายเหตุลงคิว', esc(q.note)) : '') +
            row('VDO Call', esc(thDay(q.date)) + ' ' + esc(q.time) + ' น.') + row('สนใจเข้าพัก', esc(thDay(q.stay))) + (q.caller ? row('VDO Call โดย', esc(q.caller)) : '') + (q.outcome ? row('ผลการจอง', esc(q.outcome)) : '') + (q.result ? row(q.status === 'ยกเลิก' ? 'เหตุผลยกเลิก' : 'หมายเหตุ', esc(q.result)) : '') + row('ลงคิวโดย', esc(q.user || '-')) + '</table></div>' +
            (q.phone ? '<a class="vq-btn block" href="tel:' + esc(q.phone) + '"><i class="bi bi-telephone"></i> โทร ' + esc(q.phone) + '</a>' : '') +
            (q.follow ? '<div class="vq-hint" style="color:#c2410c;font-weight:600">ติดตามผลอีก ' + q.followLeft + ' วัน · ระบบเตือนในกลุ่ม Lark ทุกวัน 10:00</div><button class="vq-btn pri block" data-vdo="booked" style="background:#16a34a;border-color:#16a34a">✅ ลูกค้าจองแล้ว</button>' : '') +
            (q.open ? '<button class="vq-btn pri block" data-vdo="done">ยืนยันผล VDO Call</button><button class="vq-btn block" data-vdo="edit">แก้ไข / เลื่อนเวลา</button><button class="vq-btn bad block" data-vdo="cancel">ยกเลิกคิว</button>' : ''));
    }
    var R = null, STAFF = null;
    function loadStaff() {
        if (STAFF || DEMO) { if (DEMO) STAFF = ['บี', 'มด', 'เจน']; return Promise.resolve(STAFF); }
        return call('getcommissionoptions').then(function (r) { STAFF = (r && r.staff || []).filter(function (s) { return s.indexOf('+') === -1; }); return STAFF; }).catch(function () { STAFF = []; return STAFF; });
    }
    function renderResult($b) {
        var q = find(R.id); if (!q) { VIEW = 'list'; return render(); }
        $('main.vdoqueue .vq-top h5').text('ยืนยันผล VDO Call'); $('main.vdoqueue .vq-back').show(); $('main.vdoqueue .vq-new').hide();
        var chips = (STAFF || []).map(function (s) { return '<button type="button" class="vq-chip vq-staff' + (R.caller === s ? ' on' : '') + '" data-staff="' + esc(s) + '">' + esc(s) + '</button>'; }).join('');
        $b.html('<div class="vq-form"><div style="font-weight:700;font-size:16px">' + esc(q.house) + ' · ' + esc(q.name) + '</div><div class="vq-hint" style="margin:2px 0 4px">' + esc(thDay(q.date)) + ' ' + esc(q.time) + ' น.' + (q.phone ? ' · ' + esc(q.phone) : '') + '</div>' +
            '<label>ใครเป็นคน VDO Call *</label>' + (STAFF === null ? '<div class="vq-hint">กำลังโหลดรายชื่อ…</div>' : chips ? '<div class="vq-chips">' + chips + '</div>' : '') +
            '<input class="vq-rin" data-k="caller" maxlength="60" placeholder="เลือกด้านบน หรือพิมพ์ชื่อ" value="' + esc(R.caller) + '">' +
            '<label>ผลการติดต่อ *</label><div class="vq-out"><button type="button" data-out="จอง" class="' + (R.outcome === 'จอง' ? 'on' : '') + '">✅ จอง</button><button type="button" data-out="ไม่จอง" class="' + (R.outcome === 'ไม่จอง' ? 'on' : '') + '">⭕ ไม่จอง</button></div>' +
            '<label>หมายเหตุ</label><input class="vq-rin" data-k="note" maxlength="300" placeholder="เช่น รอโอนมัดจำ / ขอคิดก่อน / ราคาสูงไป" value="' + esc(R.note) + '">' +
            '<div class="vq-hint">กดเสร็จสิ้นแล้วคิวนี้จะถูกปลดออกจากรายการรอ และแจ้งผลเข้ากลุ่ม Lark</div>' +
            '<div class="vq-err"></div><button class="vq-btn pri block vq-finish" type="button">เสร็จสิ้น · ปลดคิว</button></div>');
    }
    function readResult() { $('main.vdoqueue .vq-rin').each(function () { R[$(this).data('k')] = String($(this).val() || '').trim(); }); }
    var F = null;
    function renderForm($b) {
        $('main.vdoqueue .vq-top h5').text(F.edit ? 'แก้ไขคิว VDO Call' : 'ลงคิว VDO Call'); $('main.vdoqueue .vq-back').show(); $('main.vdoqueue .vq-new').hide();
        var chips = HOUSES.map(function (h) { return '<button type="button" class="vq-chip' + (F.house === h ? ' on' : '') + '" data-house="' + esc(h) + '">' + esc(h) + '</button>'; }).join('');
        $b.html('<div class="vq-form">' +
            '<label>ชื่อบ้านพัก *</label><div class="vq-chips">' + chips + '</div><input class="vq-in" data-k="house" maxlength="100" placeholder="เลือกด้านบน หรือพิมพ์ชื่อบ้าน" value="' + esc(F.house) + '">' +
            '<label>เบอร์โทรศัพท์ (ไม่บังคับ)</label><input class="vq-in" data-k="phone" type="tel" inputmode="tel" maxlength="20" placeholder="08xxxxxxxx" value="' + esc(F.phone) + '">' +
            '<label>ID Line (ไม่บังคับ)</label><input class="vq-in" data-k="line" maxlength="60" placeholder="@xxxx หรือ ID Line ลูกค้า" value="' + esc(F.line) + '">' +
            '<label>ชื่อผู้เข้าติดต่อ *</label><input class="vq-in" data-k="name" maxlength="100" value="' + esc(F.name) + '">' +
            '<div class="vq-g2"><div><label>วันที่สะดวก VDO Call *</label><input class="vq-in" data-k="date" type="date" value="' + esc(F.date) + '"></div>' +
            '<div><label>เวลา *</label><input class="vq-in" data-k="time" type="time" step="300" value="' + esc(F.time) + '"></div></div>' +
            '<label>วันที่สนใจเข้าพักจริง *</label><input class="vq-in" data-k="stay" type="date" value="' + esc(F.stay) + '">' +
            '<label>หมายเหตุ (ไม่บังคับ)</label><textarea class="vq-in" data-k="note" rows="2" maxlength="300" placeholder="เช่น ลูกค้าสนใจห้องติดทะเล / ขอโทรหลัง 18:00">' + esc(F.note) + '</textarea>' +
            '<div class="vq-hint">' + (F.edit ? 'ถ้าเปลี่ยนวัน/เวลา ระบบส่งข้อความ "เลื่อนคิว" เข้ากลุ่ม Lark และเตือนก่อน 30 นาทีตามเวลาใหม่' : 'บันทึกแล้วส่งข้อความเข้ากลุ่ม Lark "VDO Call จองบ้าน" ทันที และเตือนอีกครั้งก่อนเวลานัด 30 นาที') + '</div>' +
            '<div class="vq-err"></div><button class="vq-btn pri block vq-save" type="button">' + (F.edit ? 'บันทึกการแก้ไข' : 'ลงคิว + ส่ง Lark') + '</button></div>');
    }
    function readForm() { $('main.vdoqueue .vq-in').each(function () { F[$(this).data('k')] = String($(this).val() || '').trim(); }); }
    function problem() {
        var d = F.phone.replace(/[^\d]/g, '');
        if (!F.house) return 'ใส่ชื่อบ้านพัก';
        if (d.length && (d.length < 9 || d.length > 15)) return 'เบอร์โทรไม่ถูกต้อง (หรือเว้นว่างไว้)';
        if (!F.name) return 'ใส่ชื่อผู้ติดต่อ';
        if (!F.date) return 'เลือกวันที่ VDO Call';
        if (!/^\d{2}:\d{2}$/.test(F.time)) return 'เลือกเวลา VDO Call';
        if (!F.stay) return 'เลือกวันที่สนใจเข้าพัก';
        return '';
    }

    /* ---------- ข้อมูล ---------- */
    function load(quiet) {
        if (BUSY) return; BUSY = true;
        if (!quiet && VIEW === 'list') render();
        call('vdolist').then(function (r) {
            BUSY = false;
            if (r.status !== 'success') { if (!quiet) $('main.vdoqueue .vq-body').html('<div class="vq-empty" style="color:var(--pl-bad)">' + esc(r.message || 'โหลดไม่สำเร็จ') + '</div>'); return; }
            DATA = r; try { localStorage.setItem(CK, JSON.stringify({ t: Date.now(), d: r })); } catch (e) {} badge(); homeCard();
            if ($('main.vdoqueue').is(':visible') && VIEW !== 'form' && VIEW !== 'result') render();
        }).catch(function () { BUSY = false; if (!quiet && !DATA) $('main.vdoqueue .vq-body').html('<div class="vq-empty" style="color:var(--pl-bad)">ติดต่อหลังบ้านไม่ได้</div>'); });
    }
    function badge() { var n = DATA ? DATA.open.length : 0; $('.pl-badge[data-b=".vdoqueue"]').text(n || '').toggle(!!n).css('background', DATA && DATA.late ? 'var(--pl-bad)' : ''); }
    // การ์ดบนหน้าแรก (ต่อจากแถวตัวเลข) + งานด่วน
    function homeCard() {
        var $h = $('main.plhome .plh-body'); if (!$h.length || !DATA) return;
        $h.find('.plh-vdo, .plh-vdo-urgent').remove();
        var n = DATA.open.length, late = DATA.late, td = DATA.open.filter(function (q) { return q.date === today(); }).length;
        var next = DATA.open.filter(function (q) { return !q.late; })[0];
        var sub = late ? '⚠️ เลยเวลานัด ' + late + ' คิว ยังไม่ปิดคิว' : next ? 'คิวถัดไป ' + thDay(next.date) + ' ' + next.time + ' · ' + next.name + ' (' + next.house + ')' : 'ไม่มีคิวค้าง';
        var html = '<div class="plh-card plh-vdo' + (late ? ' late' : '') + '" data-go-vdo="1"><i class="bi bi-camera-video"></i><div class="m"><b>คิว VDO Call รออยู่' + (td ? ' · วันนี้ ' + td : '') + '</b><span>' + esc(sub) + '</span>' + ((DATA.follow || []).length ? '<span style="display:block;color:#c2410c">📋 ติดตามผล (VDO แล้วยังไม่จอง) ' + DATA.follow.length + ' ราย</span>' : '') + '</div><div class="n">' + n + '</div></div>';
        var $stats = $h.find('.plh-stats').first();
        if ($stats.length) $stats.after(html); else $h.prepend(html);
        if (window.plhCalLayout) window.plhCalLayout();
        if (late) {
            var it = '<div class="plh-it plh-vdo-urgent" data-go-vdo="1"><i class="bi bi-camera-video" style="color:var(--pl-bad);font-size:18px"></i><div class="m"><b>คิว VDO Call เลยเวลานัด ' + late + ' คิว</b><span>โทรหาลูกค้าแล้วกด "VDO Call แล้ว" หรือยกเลิกคิว</span></div></div>';
            var $sec = $h.find('.plh-sec b').filter(function () { return $(this).text() === 'งานด่วน'; }).first();
            if ($sec.length) $sec.closest('.plh-sec').next('.plh-card').prepend(it);
            else $h.find('.plh-grid > div').last().append('<div class="plh-sec plh-vdo-urgent"><b>งานด่วน</b></div><div class="plh-card mb-3 plh-vdo-urgent">' + it + '</div>');
        }
    }
    function open() {
        var $a = $('nav.navbar .navigate-button[data-target=".vdoqueue"]').first();
        VIEW = 'list';
        if ($a.length) $a.trigger('click'); else showhidepage('.vdoqueue, nav');
        $('.pl-sheet').removeClass('show');
    }

    /* ---------- ติดตั้ง ---------- */
    function ensure() {
        if (!$('#vq-css').length) $('head').append('<style id="vq-css">' + CSS + '</style>');
        var $ul = $('nav.navbar .navbar-nav').first();
        if ($ul.length && !$ul.find('[data-target=".vdoqueue"]').length) {
            var $li = $('<li class="nav-item"><a class="nav-link navigate-button" href="#" data-bs-toggle="collapse" data-bs-target=".navbar-collapse.show" data-target=".vdoqueue"><i class="bi bi-camera-video pl-ni"></i>คิว VDO Call<span class="pl-badge" data-b=".vdoqueue"></span></a></li>');
            var $after = $ul.find('[data-target=".houseoutsidelist"]').closest('li');
            if ($after.length) $after.after($li); else $ul.append($li);
            badge();
        }
        if (!$('main.vdoqueue').length) {
            var page = '<main class="vdoqueue mt-5" style="display:none"><div class="container" style="max-width:720px"><div class="vq-top"><button class="vq-btn vq-back" type="button" style="display:none"><i class="bi bi-chevron-left"></i></button><h5>คิว VDO Call</h5><button class="vq-btn pri vq-new" type="button"><i class="bi bi-plus-lg"></i> ลงคิว</button></div><div class="vq-body"></div></div></main>';
            if ($('main.plhome').length) $('main.plhome').first().after(page); else $('body').append(page);
        }
    }
    function onShow() {
        if ($('main.vdoqueue').is(':visible')) { if (VIEW !== 'form') { VIEW = VIEW === 'detail' ? 'detail' : 'list'; } render(); load(!!DATA); }
        else if ($('main.plhome').is(':visible')) { if (DATA) homeCard(); load(true); }
    }
    var prev = window.showhidepage;
    if (typeof prev === 'function') window.showhidepage = function () { var r = prev.apply(this, arguments); ensure(); setTimeout(onShow, 0); return r; };
    // หน้าแรกวาดใหม่ (ui.js renderHome แทนที่ .plh-body ทั้งก้อน) → ใส่การ์ดกลับ
    new MutationObserver(function () { if (DATA && $('main.plhome .plh-body').length && !$('main.plhome .plh-vdo').length && $('main.plhome .plh-stats').length) homeCard(); })
        .observe(document.body, { childList: true, subtree: true });
    // เมนูมือถือ (pl-sheet) ใช้ไอคอนกล้อง
    $(document).on('click', '.pl-tabbar [data-sheet], .plhome [data-sheet]', function () { setTimeout(function () { $('.pl-sheet-p [data-go=".vdoqueue"] i').attr('class', 'bi bi-camera-video'); }, 0); });
    setInterval(function () { if (localStorage.getItem('name') && !document.hidden && $('nav.navbar').is(':visible')) load(true); }, 120000);

    $(function () {
        ensure();
        var d = $(document);
        d.on('click', '[data-go-vdo]', function (e) { e.preventDefault(); open(); });
        d.on('click', 'main.vdoqueue .vq-card', function () { CUR = $(this).data('vq'); VIEW = 'detail'; render(); window.scrollTo(0, 0); });
        d.on('click', 'main.vdoqueue .vq-back', function () { VIEW = (VIEW === 'form' && F && F.edit) || VIEW === 'result' ? 'detail' : 'list'; render(); load(true); });
        d.on('click', 'main.vdoqueue .vq-new', function () { F = { id: newId(), edit: false, house: '', phone: '', line: '', note: '', name: '', date: today(), time: '', stay: '' }; VIEW = 'form'; render(); });
        d.on('click', 'main.vdoqueue .vq-chip[data-house]', function () { readForm(); F.house = $(this).data('house'); render(); });
        d.on('click', 'main.vdoqueue [data-vdo="edit"]', function () { var q = find(CUR); if (!q) return; F = { id: q.id, edit: true, house: q.house, phone: q.phone, line: q.line || '', note: q.note || '', name: q.name, date: q.date, time: q.time, stay: q.stay }; VIEW = 'form'; render(); });
        d.on('click', 'main.vdoqueue .vq-save', function () {
            readForm();
            var p = problem(), $btn = $(this);
            if (p) { $('main.vdoqueue .vq-err').text(p); return; }
            $('main.vdoqueue .vq-err').text(''); $btn.prop('disabled', true).text('กำลังบันทึก…');
            call('vdosave', { id: F.id, house: F.house, phone: F.phone, line: F.line, note: F.note, name: F.name, date: F.date, time: F.time, stay: F.stay, edit: F.edit ? '1' : '' }).then(function (r) {
                if (r.status !== 'success') { $('main.vdoqueue .vq-err').text(r.message || 'บันทึกไม่สำเร็จ'); $btn.prop('disabled', false).text(F.edit ? 'บันทึกการแก้ไข' : 'ลงคิว + ส่ง Lark'); return; }
                toast(r.lark === 'sent' ? 'บันทึกแล้ว · ส่ง Lark แล้ว' : r.lark === 'failed' ? 'บันทึกแล้ว · ส่ง Lark ไม่สำเร็จ ระบบจะลองใหม่เอง' : r.lark === 'off' ? 'บันทึกแล้ว (ยังไม่ได้ตั้งค่า Lark)' : 'บันทึกแล้ว', r.lark === 'failed' ? 'warning' : 'success');
                VIEW = F.edit ? 'detail' : 'list'; if (F.edit) CUR = F.id; BUSY = false; render(); load(true);
            }).catch(function () { $('main.vdoqueue .vq-err').text('ติดต่อหลังบ้านไม่ได้ ลองกดใหม่ (ไม่ลงซ้ำ)'); $btn.prop('disabled', false).text(F.edit ? 'บันทึกการแก้ไข' : 'ลงคิว + ส่ง Lark'); });
        });
        d.on('click', 'main.vdoqueue [data-vdo="done"]', function () {
            R = { id: CUR, caller: STAFF && STAFF.indexOf(user()) >= 0 ? user() : '', outcome: '', note: '' }; VIEW = 'result'; render(); window.scrollTo(0, 0);
            if (STAFF === null) loadStaff().then(function () { if (VIEW === 'result') { readResult(); if (!R.caller && STAFF.indexOf(user()) >= 0) R.caller = user(); render(); } });
        });
        d.on('click', 'main.vdoqueue .vq-staff', function () { readResult(); R.caller = $(this).data('staff'); render(); });
        d.on('click', 'main.vdoqueue .vq-out button', function () { readResult(); R.outcome = $(this).data('out'); render(); });
        d.on('click', 'main.vdoqueue .vq-finish', function () {
            readResult();
            var err = !R.caller ? 'เลือกหรือพิมพ์ชื่อพนักงานที่ VDO Call' : !R.outcome ? 'เลือกผล: จอง หรือ ไม่จอง' : '', $btn = $(this);
            if (err) { $('main.vdoqueue .vq-err').text(err); return; }
            $('main.vdoqueue .vq-err').text(''); $btn.prop('disabled', true).text('กำลังบันทึก…');
            call('vdoclose', { id: R.id, status: 'done', caller: R.caller, outcome: R.outcome, result: R.note }).then(function (r) {
                if (r.status !== 'success') { $('main.vdoqueue .vq-err').text(r.message || 'ไม่สำเร็จ'); $btn.prop('disabled', false).text('เสร็จสิ้น · ปลดคิว'); return; }
                toast('ปลดคิวแล้ว · ผล: ' + R.outcome); VIEW = 'list'; R = null; BUSY = false; render(); load(true);
            }).catch(function () { $('main.vdoqueue .vq-err').text('ติดต่อหลังบ้านไม่ได้ ลองกดใหม่'); $btn.prop('disabled', false).text('เสร็จสิ้น · ปลดคิว'); });
        });
        d.on('click', 'main.vdoqueue [data-vdo="booked"]', function () {
            var id = CUR, $btn = $(this), q = find(id); if (!q) return;
            var ask = window.Swal ? Swal.fire({ title: 'ลูกค้าจองแล้ว?', text: q.name + ' · ' + q.house + ' — ปลดออกจากรายการติดตามผล', input: 'text', inputPlaceholder: 'หมายเหตุ (ไม่บังคับ) เช่น โอนมัดจำแล้ว', showCancelButton: true, confirmButtonText: 'ยืนยัน จองแล้ว', cancelButtonText: 'ปิด' }).then(function (x) { return x.isConfirmed ? String(x.value || '').trim() : null; })
                : Promise.resolve(window.confirm('ลูกค้าจองแล้ว?') ? '' : null);
            ask.then(function (note) {
                if (note == null) return;
                $btn.prop('disabled', true);
                call('vdobooked', { id: id, note: note }).then(function (r) {
                    if (r.status !== 'success') { toast(r.message || 'ไม่สำเร็จ', 'error'); $btn.prop('disabled', false); return; }
                    toast('บันทึกแล้ว · ลูกค้าจองแล้ว'); VIEW = 'list'; BUSY = false; render(); load(true);
                }).catch(function () { toast('ติดต่อหลังบ้านไม่ได้', 'error'); $btn.prop('disabled', false); });
            });
        });
        d.on('click', 'main.vdoqueue [data-vdo="cancel"]', function () {
            var st = $(this).data('vdo'), id = CUR, $btn = $(this);
            var ask = window.Swal ? Swal.fire({ title: st === 'cancel' ? 'ยกเลิกคิวนี้?' : 'VDO Call แล้ว', input: 'text', inputPlaceholder: st === 'cancel' ? 'เหตุผล (บังคับ)' : 'ผลการติดต่อ (ไม่บังคับ) เช่น สนใจ รอโอนมัดจำ', showCancelButton: true, confirmButtonText: 'บันทึก', cancelButtonText: 'ปิด',
                inputValidator: function (v) { return st === 'cancel' && !String(v || '').trim() ? 'ต้องใส่เหตุผล' : null; } }).then(function (x) { return x.isConfirmed ? String(x.value || '').trim() : null; })
                : Promise.resolve(window.prompt(st === 'cancel' ? 'เหตุผลที่ยกเลิก' : 'ผลการติดต่อ (ไม่บังคับ)'));
            ask.then(function (res) {
                if (res == null) return;
                $btn.prop('disabled', true);
                call('vdoclose', { id: id, status: st, result: res }).then(function (r) {
                    if (r.status !== 'success') { toast(r.message || 'ไม่สำเร็จ', 'error'); $btn.prop('disabled', false); return; }
                    toast(r.state); VIEW = 'list'; BUSY = false; render(); load(true);
                }).catch(function () { toast('ติดต่อหลังบ้านไม่ได้', 'error'); $btn.prop('disabled', false); });
            });
        });
        if (localStorage.getItem('name')) load(true);
    });

    /* ---------- เดโม (?vdo_demo=1) ---------- */
    var DQ = null;
    function demo(opt, v) {
        var t = today();
        function hm(min) { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(Date.now() + min * 60000)); }
        if (!DQ) DQ = [
            { id: 'd0000001', house: 'Pailay', phone: '0812345678', name: 'คุณมด', date: t, time: hm(-50), stay: addDays(t, 10), status: 'รอ VDO Call', result: '', user: 'แอดมิน', lark: 'ส่งแล้ว', remind: 'ส่งแล้ว' },
            { id: 'd0000002', house: 'Sea Time', phone: '0898765432', name: 'คุณบอย', date: t, time: hm(90), stay: addDays(t, 20), status: 'รอ VDO Call', result: '', user: 'แอดมิน', lark: 'ส่งแล้ว', remind: '' },
            { id: 'd0000004', house: 'SunSea', phone: '0855554444', name: 'คุณเก่ง', date: addDays(t, -2), time: '15:00', stay: addDays(t, 12), status: 'VDO Call แล้ว', result: 'ขอคิดก่อน เทียบราคา', caller: 'บี', outcome: 'ไม่จอง', closedAt: Date.now() - 2 * 86400000, user: 'แอดมิน', lark: 'ส่งแล้ว', remind: 'ส่งแล้ว' },
            { id: 'd0000003', house: 'Viewlay', phone: '0861112222', name: 'คุณแนน', date: addDays(t, -1), time: '11:00', stay: addDays(t, 5), status: 'VDO Call แล้ว', result: 'รอโอนมัดจำ', caller: 'มด', outcome: 'จอง', user: 'แอดมิน', lark: 'ส่งแล้ว', remind: 'ส่งแล้ว' }
        ];
        function pub(q) { var o = JSON.parse(JSON.stringify(q)); o.start = new Date(q.date + 'T' + q.time + ':00+07:00').getTime(); o.open = q.status === 'รอ VDO Call'; o.late = o.open && Date.now() > o.start + 1800000; o.follow = q.status === 'VDO Call แล้ว' && q.outcome === 'ไม่จอง' && Date.now() < (q.closedAt || 0) + 7 * 86400000; o.followLeft = o.follow ? Math.ceil(((q.closedAt || 0) + 7 * 86400000 - Date.now()) / 86400000) : 0; return o; }
        if (opt === 'vdolist') { var all = DQ.map(pub), op = all.filter(function (q) { return q.open; }).sort(function (a, b) { return a.start - b.start; }); return { status: 'success', open: op, follow: all.filter(function (q) { return q.follow; }), closed: all.filter(function (q) { return !q.open && !q.follow; }), late: op.filter(function (q) { return q.late; }).length, larkReady: true }; }
        if (opt === 'vdosave') { var q = DQ.filter(function (x) { return x.id === v.id; })[0]; if (q) Object.assign(q, { house: v.house, phone: v.phone.replace(/[^\d+]/g, ''), line: v.line, note: v.note, name: v.name, date: v.date, time: v.time, stay: v.stay }); else DQ.push({ id: v.id, house: v.house, phone: v.phone.replace(/[^\d+]/g, ''), name: v.name, date: v.date, time: v.time, stay: v.stay, status: 'รอ VDO Call', result: '', user: user(), lark: 'ส่งแล้ว', remind: '' }); return { status: 'success', lark: 'sent' }; }
        if (opt === 'vdoclose') { var c = DQ.filter(function (x) { return x.id === v.id; })[0]; c.status = v.status === 'cancel' ? 'ยกเลิก' : 'VDO Call แล้ว'; c.result = v.result; c.caller = v.caller || ''; c.outcome = v.outcome || ''; c.closedAt = Date.now(); return { status: 'success', state: c.status }; }
        if (opt === 'vdobooked') { var bq = DQ.filter(function (x) { return x.id === v.id; })[0]; bq.outcome = 'จอง'; bq.result = (bq.result ? bq.result + ' · ' : '') + 'เปลี่ยนเป็นจอง' + (v.note ? ' (' + v.note + ')' : ''); return { status: 'success', outcome: 'จอง', lark: 'sent' }; }
        return { status: 'error', message: 'ไม่รู้จัก ' + opt };
    }
})();
