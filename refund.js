/* refund.js — เมนู "คืนเงินประกัน" (ของเรา, 8 ธ.ค. 2569) · หลังบ้าน deposit.js (opt=rfauth/rflist/rfedit/rfreview/rfoverride/rfpay)
 * v2 (11 ธ.ค. 2569): รายการมาจากระบบแม่บ้านทีละหลังตอนแม่บ้านเช็กเอาต์ (ไม่ได้คืนเงินสด)
 * การเงิน (บทบาทเดิม แอดมิน): แก้ช่อง + ติ๊ก "หักค่าประกัน" (ยอด + หมายเหตุบังคับ → ยอดสุทธิ) → "บันทึก · ตรวจแล้ว" ทีละหลัง
 *   → "ส่งต่อทั้งหมด" ของวันนั้น (กดได้เมื่อเช็กเอาต์ครบทุกหลัง + ตรวจแล้วครบ · ส่งทีละหลังไม่ได้)
 * v2 ง: เจ้าของเลือก "คืนเงินผ่านบัญชี" + วันที่โอน + สลิป → หลังบ้าน Check Out อัตโนมัติ (ไม่ออกใบสรุป PDF ตั้งแต่ 12 ธ.ค. 2569) · ไม่เข้าเงื่อนไข (หักค่าประกัน/ยอดไม่ตรง/ไม่มี UID…)
 * เจ้าของ: ไทม์ไลน์ทุกหลังทุกขั้น (แม่บ้านเช็กเอาต์ → การเงินตรวจ → ส่งต่อ → หัวหน้าแม่บ้าน/ผู้จัดการ → เจ้าของโอน → Check Out ใบจอง) ในหน้ารายการ + รายละเอียด
 *   ทำแทนได้ทุกจุด: แก้/ตรวจแทนการเงิน · ส่งต่อทั้งหมดแทน (ข้ามเงื่อนไขเช็กเอาต์ไม่ครบได้ บังคับเหตุผล) · อนุมัติแทนรายหลัง · เปิดฟอร์ม Check Out
 *   = "รอแอดมิน" → การเงินกด "เปิดฟอร์ม Check Out" หรือกด Check Out ที่การ์ดใบจองเอง → ฟอร์มเติมวันที่/บัญชี/ยอด/หมายเหตุ/สลิปให้ (#slipurl) · ผู้จัดการ: ยืนยัน / ไม่ยืนยัน+เหตุผล (ตรวจหลังหัวหน้าแม่บ้านยืนยันในเว็บแม่บ้าน · ทีละขั้นตั้งแต่ 14 ธ.ค. 2569)
 * เจ้าของ: ปุ่มคัดลอก เลขบัญชี/ยอด/ชื่อ → แนบสลิป 1 รูป/บ้าน → ส่งเข้า Lark กลุ่มทวงเงิน · อนุมัติแทนขั้นที่ค้าง (บังคับเหตุผล)
 * เลย 14:00 ของวันรายการแต่ยังไม่ถึงรอเจ้าของ = ป้ายแดง "ติดที่ ..."
 * สิทธิ์ = คอลัมน์ "คืนประกัน" แท็บ userlogin · ใช้ PIN ตอนล็อกอินเว็บจอง (ดัก opt=loginpin แบบ expense.js) ขอ token 30 วันเอง · ล็อกอินด้วยชื่อผู้ใช้/รหัสผ่าน หรือ token หมด = ถาม PIN ในเมนูครั้งเดียว · ถอด = ลบ script นี้ใน index.html */
(function () {
    'use strict';
    if (!window.jQuery) return;
    var $ = window.jQuery;
    var DEMO = /[?&]rf_demo=1/.test(location.search);   // ?rf_demo=1 = ข้อมูลจำลอง ดูหน้าตา (ไม่เรียกหลังบ้าน)
    var TK = 'pl_rf_tok', DATA = null, VIEW = 'list', CUR = null, BUSY = false, SLIP = {}, PAY = {};
    var MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    var ROLE_TH = { admin: 'การเงิน', mgr: 'ผู้จัดการ', owner: 'เจ้าของ' };
    var ST_TH = { 'รอแอดมิน': 'รอการเงิน' };

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function money(n) { return Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 }); }
    function toast(msg, icon) { if (window.Swal) Swal.fire({ toast: true, position: 'top', timer: 2600, showConfirmButton: false, icon: icon || 'success', title: msg }); else alert(msg); }
    function thDay(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + (+m[1] + 543) : (ymd || ''); }
    function house(name) { var h = window.pailayHouse ? window.pailayHouse(name) : { short: name, c: '#dfe7ec' }; return { s: h.s || String(h.short || name).replace(/\s+/g, '').slice(0, 2).toUpperCase(), c: h.c || '#dfe7ec' }; }
    function tok() { if (DEMO) return { t: 'demo', name: 'demo' }; try { var t = JSON.parse(localStorage.getItem(TK) || 'null'); if (t && t.t && t.name === localStorage.getItem('name') && t.exp > Date.now()) return t; } catch (e) {} return null; }
    function saveTok(r) { setTok({ t: r.token, name: r.name || localStorage.getItem('name'), exp: (Number(r.exp) || Date.now() + 864e5) - 60e3 }); }
    // ล็อกอินเว็บจองด้วย PIN สำเร็จ → ขอ token เมนูคืนเงินประกันด้วย PIN เดียวกันเบื้องหลัง (ไม่ต้องใส่ซ้ำ) · ไม่มีสิทธิ์ = เงียบ
    (function () {
        var raw = window.fetch && window.fetch.bind(window); if (!raw) return;
        window.fetch = function (url, opts) {
            var p = raw.apply(window, arguments);
            try {
                var b = opts && opts.body;
                if (!DEMO && b && typeof b.get === 'function' && b.get('opt') === 'loginpin') {
                    var pin = String(b.get('pin') || '');
                    p.then(function (r) { return r.clone().json(); }).then(function (res) {
                        if (!res || res.status !== 'success') return;
                        return raw(scriptUrl, { method: 'POST', body: new URLSearchParams({ opt: 'rfauth', pin: pin, dev: localStorage.getItem('pl_dev') || 'x' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
                            .then(function (r) { return r.json(); }).then(function (r) { if (r && r.status === 'success') { saveTok(r); DATA = null; setTimeout(onShow, 300); } });
                    }).catch(function () {});
                }
            } catch (e) {}
            return p;
        };
    })();
    function setTok(t) { try { if (t) localStorage.setItem(TK, JSON.stringify(t)); else localStorage.removeItem(TK); } catch (e) {} }
    function allowed() { if (DEMO) return true; var v = String(localStorage.getItem('values') || '').toLowerCase(); return v === 'admin' || v === 'owner'; }
    function has(r) { return !!(DATA && DATA.roles && DATA.roles.indexOf(r) >= 0); }
    function call(opt, data) {
        if (DEMO) return new Promise(function (ok) { setTimeout(function () { ok(demo(opt, data || {})); }, 200); });
        var t = tok();
        return fetch(scriptUrl, { method: 'POST', body: new URLSearchParams(Object.assign({ opt: opt, user: localStorage.getItem('name') || '', token: t ? t.t : '' }, data || {})), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
            .then(function (r) { return r.json(); })
            .then(function (r) { if (r && r.code === 'AUTH') { setTok(null); DATA = null; VIEW = 'list'; render(); } return r; });
    }

    var CSS = '.refundflow .rf-top{display:flex;align-items:center;gap:8px;margin-bottom:12px}.refundflow .rf-top h5{margin:0;flex:1;font-weight:700}' +
        '.rf-btn{border:1px solid var(--pl-line);background:var(--pl-card,#fff);color:var(--pl-text);border-radius:12px;padding:9px 14px;font-weight:600;font-size:14px}' +
        '.rf-btn.pri{background:var(--pl-blue);border-color:var(--pl-blue);color:#fff}.rf-btn.ok{background:var(--pl-ok);border-color:var(--pl-ok);color:#fff}.rf-btn.bad{color:var(--pl-bad);border-color:var(--pl-bad)}.rf-btn.block{display:block;width:100%;margin-top:8px}.rf-btn:disabled{opacity:.6}' +
        '.rf-sec{display:inline-block;font-size:13px;font-weight:700;color:var(--pl-muted);margin:14px 0 6px;background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:10px;padding:3px 10px}' +
        '.rf-card{display:flex;gap:10px;align-items:center;background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:16px;padding:12px 14px;margin-bottom:8px;cursor:pointer;box-shadow:var(--pl-shadow)}' +
        '.rf-card.late,.rf-box.late{border-color:var(--pl-bad);border-left:5px solid var(--pl-bad);background:linear-gradient(rgba(229,72,77,.08),rgba(229,72,77,.08)),var(--pl-card,#fff)}' +
        '.rf-dot{flex:none;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;color:#0f2a37}' +
        '.rf-m{flex:1;min-width:0}.rf-m b{display:block;font-size:15px}.rf-m>span{display:block;font-size:12.5px;color:var(--pl-muted)}.rf-amt{text-align:right;font-weight:700;font-size:17px}' +
        '.rf-tag{display:inline-block;font-size:11.5px;font-weight:700;border-radius:8px;padding:1px 7px;margin-right:5px}' +
        '.rf-tag.w{background:#fff1d6;color:#a35a00}.rf-tag.r{background:var(--pl-bad);color:#fff}.rf-tag.ok{background:#dcf5e3;color:#15803d}.rf-tag.i{background:var(--pl-ice);color:var(--pl-blue)}.rf-tag.no{background:#fde8e8;color:var(--pl-bad)}' +
        '.rf-box{background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:18px;padding:16px;margin-bottom:12px}' +
        '.rf-box label{display:block;font-size:13px;font-weight:600;margin:12px 0 5px}.rf-box label:first-child{margin-top:0}' +
        '.rf-box input,.rf-box textarea{width:100%;border:1px solid var(--pl-line);border-radius:12px;padding:10px 12px;font-size:16px;background:var(--pl-card,#fff);color:var(--pl-text)}' +
        '.rf-tb{width:100%}.rf-tb td{padding:6px 0;border-bottom:1px solid var(--pl-line);font-size:14.5px;vertical-align:top}.rf-tb td:first-child{color:var(--pl-muted);width:38%}' +
        '.rf-copy{display:flex;align-items:center;gap:10px;border:1px solid var(--pl-line);border-radius:14px;padding:10px 12px;margin-top:8px}.rf-copy .v{flex:1;min-width:0}.rf-copy .v small{display:block;color:var(--pl-muted);font-size:12px}.rf-copy .v b{font-size:18px;word-break:break-all}' +
        '.rf-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.rf-err{color:var(--pl-bad);font-size:14px;margin-top:10px;font-weight:600}.rf-hint{font-size:12.5px;color:var(--pl-muted);margin-top:8px}' +
        '.rf-slip img{max-width:100%;max-height:320px;border-radius:12px;margin-top:8px;display:block}.rf-log{white-space:pre-wrap;font-size:12.5px;color:var(--pl-muted);margin:0}' +
        '.rf-alert{background:var(--pl-bad);color:#fff;border-radius:14px;padding:10px 14px;margin-bottom:10px;font-weight:600}' +
        '.rf-tb textarea.rf-note{width:100%;border:1px solid var(--pl-line);border-radius:10px;padding:8px 10px;font-size:15px;background:var(--pl-card,#fff);color:var(--pl-text)}' +
        '.rf-empty{text-align:center;color:var(--pl-muted);padding:22px 0;font-size:14px}' +
        '.rf-day{background:var(--pl-card,#fff);border:1px solid var(--pl-line);border-radius:16px;padding:12px 14px;margin-bottom:10px}.rf-day b{font-size:15px}.rf-day .rf-hint{margin-top:4px}' +
        '.rf-ded{display:flex;align-items:center;gap:8px;margin-top:14px;font-weight:600;font-size:14px}.rf-box .rf-ded input{width:20px;height:20px;margin:0}' +
        '.rf-net{display:flex;justify-content:space-between;align-items:center;background:var(--pl-ice);border-radius:12px;padding:10px 12px;margin-top:12px;font-weight:700}.rf-net b{font-size:20px;color:var(--pl-blue)}' +
        '.rf-amt small{display:block;font-size:11.5px;font-weight:600;color:var(--pl-bad)}' +
        '.rf-st{display:flex;gap:3px;margin-top:7px}.rf-st i{flex:1;height:6px;border-radius:3px;background:var(--pl-line,#dfe7ec)}.rf-st i.done{background:#22a35a}.rf-st i.proxy{background:#f08c00}.rf-st i.cur{background:var(--pl-blue)}.rf-st i.bad{background:var(--pl-bad)}.rf-st i.skip{background:#b8c4cc}' +
        '.rf-tl{list-style:none;margin:6px 0 0;padding:0}.rf-tl li{display:flex;gap:10px;padding:6px 0;border-bottom:1px solid var(--pl-line);font-size:14px}.rf-tl li:last-child{border:0}.rf-tl .ic{flex:none;width:24px;text-align:center}.rf-tl .tx{flex:1;min-width:0}.rf-tl small{display:block;color:var(--pl-muted);font-size:12.5px;word-break:break-word}.rf-tl li.cur{font-weight:700;color:var(--pl-blue)}.rf-tl li.wait{color:var(--pl-muted)}.rf-tl li.bad{color:var(--pl-bad);font-weight:700}' +
        '.rf-trow{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--pl-line);cursor:pointer}.rf-trow:last-of-type{border-bottom:0}.rf-trow .h{flex:none;width:92px;font-weight:700;font-size:14px}.rf-trow .b{flex:1;min-width:0}.rf-trow .b small{display:block;font-size:12px;color:var(--pl-muted)}.rf-trow .b .rf-st{margin-top:3px}' +
        '.plh-rf{display:flex;align-items:center;gap:12px;padding:12px 14px;margin:10px 0;cursor:pointer}.plh-rf i{font-size:22px;color:var(--pl-blue)}.plh-rf .m{flex:1}.plh-rf .m b{display:block}.plh-rf .m span{font-size:12.5px;color:var(--pl-muted)}.plh-rf .n{font-size:24px;font-weight:700}' +
        '.plh-rfpair{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0;align-items:stretch}.plh-rfpair>.plh-card{margin:0!important;min-width:0;position:relative;padding:10px 40px 10px 12px}' +
        '.plh-rfpair .plh-cal .top{display:block}.plh-rfpair .plh-cal .top>i,.plh-rfpair>.plh-rf>i{display:none}.plh-rfpair .n{position:absolute;top:8px;right:12px;font-size:20px}.plh-rfpair .m b{font-size:14px}.plh-rfpair .m span{display:block}.plh-rfpair .m span:empty{display:none}' +
        '.plh-rfpair>.plh-rf{display:block}.plh-rfpair>.plh-rf .m span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.plh-rfpair .plh-cal.open{grid-column:1/-1}' +
        '.plh-rf.late{border-color:var(--pl-bad);background:linear-gradient(rgba(229,72,77,.08),rgba(229,72,77,.08)),var(--pl-card,#fff)}.plh-rf.late i,.plh-rf.late .n,.plh-rf.late .m span{color:var(--pl-bad)}';

    /* ---------- ข้อมูลช่วย ---------- */
    function find(id) { var a = DATA ? DATA.items : []; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
    function coWait(x) { return x.status === 'จ่ายแล้ว' && String(x.co || '').indexOf('รอแอดมิน') === 0; }
    function mine(x) {
        if (has('admin') && (x.status === 'รอแอดมิน' || x.status === 'ตีกลับ' || coWait(x))) return true;
        if (has('mgr') && x.status === 'รอตรวจ' && x.hk.res && !x.mgr.res) return true;
        if (has('owner') && x.status === 'รอเจ้าของ') return true;
        return false;
    }
    function tag(x) {
        var t = '';
        if (x.late) t += '<span class="rf-tag r">เลย 14:00 · ติดที่ ' + esc(x.stuck.join(' + ')) + '</span>';
        if (x.coIn) t += '<span class="rf-tag r">💰 โอนเข้าบัญชีบริษัท</span>';
        if (coWait(x)) return t + '<span class="rf-tag ok">จ่ายแล้ว</span><span class="rf-tag w">รอการเงินกด Check Out ในใบจอง</span>';
        if (x.status === 'จ่ายแล้ว') return t + '<span class="rf-tag ok">จ่ายแล้ว' + (/^อัตโนมัติ/.test(x.co || '') ? ' · Check Out อัตโนมัติ' : '') + '</span>';
        if (x.status === 'รอเจ้าของ') return t + '<span class="rf-tag i">รอเจ้าของโอน</span>';
        if (x.status === 'ตีกลับ') return t + '<span class="rf-tag no">ตีกลับ' + (x.fin && x.fin.at ? ' · แก้แล้ว รอส่งต่อ' : '') + '</span>';
        if (x.status === 'รอตรวจ') return t + '<span class="rf-tag w">รอตรวจ · ' + esc(x.stuck.join(' + ')) + '</span>';
        if (x.fin && x.fin.at && (x.status === 'รอแอดมิน')) return t + '<span class="rf-tag ok">☑️ การเงินตรวจแล้ว · รอส่งต่อ</span>';
        return t + '<span class="rf-tag w">' + esc(ST_TH[x.status] || x.status) + '</span>';
    }
    // 14 ธ.ค. 2569: ลูกค้าโอนเงินตอนเช็กอิน (รวมค่าประกัน) เข้าบัญชีบริษัท — ตัวแดง
    function coInLine(x) {
        if (!x.coIn) return '';
        var c = x.coIn;
        return '⚠️ ลูกค้าโอนเงินตอนเช็กอิน (รวมค่าประกัน) เข้าบัญชีบริษัท ' + esc((c.accts || []).join(', ')) + ' ฿' + money(c.amount) +
            (c.total > c.amount ? ' (จากยอดเช็กอินทั้งหมด ฿' + money(c.total) + ')' : '');
    }
    function card(x) {
        var h = house(x.house);
        return '<div class="rf-card' + (x.late ? ' late' : '') + '" data-rf="' + esc(x.id) + '"><div class="rf-dot" style="background:' + h.c + '">' + esc(h.s) + '</div>' +
            '<div class="rf-m"><b>' + esc(x.house) + ' · ' + esc(x.customer || '-') + '</b><span>' + tag(x) + 'เช็กเอาต์ ' + esc(thDay(x.date)) + stepBar(x) + '</span></div><div class="rf-amt">฿' + money(net(x)) + (x.deduct ? '<small>หัก ฿' + money(x.deduct) + '</small>' : '') + '</div></div>';
    }
    function net(x) { return x.net != null ? x.net : Math.max(0, (x.refund || 0) - (x.deduct || 0)); }
    function canFin() { return has('admin') || has('owner'); }   // เจ้าของทำแทนการเงินได้
    function hm(t) { return String(t || '').slice(11, 16); }
    // ไทม์ไลน์ 7 ขั้นของรายการ (สถานะ done / proxy / cur / bad / wait / skip)
    function steps(x) {
        var st = x.status, sent = st !== 'รอแอดมิน' && st !== 'ตีกลับ', finDone = !!(x.fin && x.fin.at) || sent, past = st === 'รอเจ้าของ' || st === 'จ่ายแล้ว';
        var who = function (by, at) { return by ? by + (at ? ' · ' + hm(at) : '') : ''; };
        var rv = function (l, v, ready) { return { l: l, s: v.res === 'ไม่ยืนยัน' ? 'bad' : v.res === 'อนุมัติแทน' ? 'proxy' : v.res || past ? 'done' : st === 'รอตรวจ' && ready ? 'cur' : 'wait', t: v.res ? v.res + ' · ' + who(v.by, v.at) + (v.reason ? ' — ' + v.reason : '') : '' }; };
        var co = String(x.co || '');
        return [
            { l: 'แม่บ้านเช็กเอาต์', s: 'done', t: x.created ? 'ส่งเข้าระบบ ' + hm(x.created) + (x.hkNote ? ' · ' + x.hkNote : '') : '' },
            { l: 'การเงินตรวจ', s: st === 'ตีกลับ' ? 'bad' : finDone ? 'done' : 'cur', t: st === 'ตีกลับ' ? 'ตีกลับโดย ' + x.back.by + ' — ' + x.back.reason : x.fin && x.fin.at ? who(x.fin.by, x.fin.at) + (x.deduct ? ' · หัก ฿' + money(x.deduct) + ' (' + x.dedReason + ')' : '') : '' },
            { l: 'ส่งต่อหัวหน้าแม่บ้าน', s: sent ? (/อนุมัติแทน/.test(x.admin.by) ? 'proxy' : 'done') : finDone && st !== 'ตีกลับ' ? 'cur' : 'wait', t: sent ? who(x.admin.by, x.admin.at) : '' },
            rv('หัวหน้าแม่บ้านตรวจ', x.hk, true), rv('ผู้จัดการตรวจ', x.mgr, !!x.hk.res),
            { l: 'เจ้าของโอน ฿' + money(net(x)), s: st === 'จ่ายแล้ว' ? 'done' : st === 'รอเจ้าของ' ? 'cur' : 'wait', t: x.paid.by ? who(x.paid.by, x.paid.at) + (x.paidAcct ? ' · จาก ' + x.paidAcct : '') : '' },
            { l: 'Check Out ในใบจอง', s: st !== 'จ่ายแล้ว' ? 'wait' : /^รอแอดมิน/.test(co) ? 'cur' : /^ข้าม/.test(co) ? 'skip' : 'done', t: co },
        ];
    }
    function stepBar(x) { return '<div class="rf-st">' + steps(x).map(function (p) { return '<i class="' + p.s + '" title="' + esc(p.l) + '"></i>'; }).join('') + '</div>'; }
    function stepNow(x) { var a = steps(x); for (var i = 0; i < a.length; i++) if (a[i].s === 'cur' || a[i].s === 'bad') return (a[i].s === 'bad' ? '↩ ' : 'ถึง: ') + a[i].l; return x.status === 'จ่ายแล้ว' ? 'เสร็จครบ' : ''; }
    function timeline(x) {
        var IC = { done: '✅', proxy: '⚡', cur: '⏳', bad: '❌', wait: '○', skip: '➖' };
        return '<ul class="rf-tl">' + steps(x).map(function (p) { return '<li class="' + p.s + '"><span class="ic">' + IC[p.s] + '</span><span class="tx">' + esc(p.l) + (p.t ? '<small>' + esc(p.t) + '</small>' : '') + '</span></li>'; }).join('') + '</ul>';
    }

    /* ---------- วาดหน้า ---------- */
    function $body() { return $('main.refundflow .rf-body'); }
    function head(title, back) { $('main.refundflow .rf-top h5').text(title); $('main.refundflow .rf-back').toggle(!!back); }
    function render() {
        var $b = $body(); if (!$b.length) return;
        if (!tok()) return renderPin($b);
        if (!DATA) { head('คืนเงินประกัน'); $b.html('<div class="rf-empty">กำลังโหลด…</div>'); return; }
        if (VIEW === 'detail' && find(CUR)) return renderDetail($b, find(CUR));
        head('คืนเงินประกัน');
        var my = DATA.items.filter(mine), lateOpen = DATA.items.filter(function (x) { return x.late; });
        var h = '<div class="rf-hint" style="margin-top:0">' + esc(DATA.name) + ' · ' + DATA.roles.map(function (r) { return ROLE_TH[r]; }).join(', ') + '</div>';
        if (has('owner') && lateOpen.length) h += '<div class="rf-alert">⚠️ เลย 14:00 ยังไม่ถึงขั้นเจ้าของ ' + lateOpen.length + ' บ้าน — ' + esc(lateOpen.map(function (x) { return x.house + ' (ติดที่ ' + x.stuck.join(' + ') + ')'; }).join(', ')) + '<br><small>เปิดรายการเพื่อ "อนุมัติแทน" หรือตามคนสำรอง</small></div>';
        h += '<div class="rf-push"></div>';
        h += (DATA.days || []).map(dayLine).join('');
        var mgrMine = my.filter(function (x) { return x.status === 'รอตรวจ'; });
        if (has('mgr') && mgrMine.length > 1) h += '<button class="rf-btn ok block" data-act="mgr-all" type="button" style="margin-bottom:6px">✓ ยืนยันทั้งหมด ' + mgrMine.length + ' บ้าน (' + esc(mgrMine.map(function (x) { return x.house; }).join(', ')) + ')</button>';
        h += '<div class="rf-sec">งานของคุณ ' + my.length + '</div>' + (my.length ? my.map(card).join('') : '<div class="rf-empty">ไม่มีรายการรอคุณ</div>');
        var rest = DATA.items.filter(function (x) { return !mine(x); });
        if (rest.length) h += '<div class="rf-sec">รายการทั้งหมด (จ่ายแล้วแสดง 7 วัน)</div>' + rest.map(card).join('');
        $b.html(h);
        paintPush();
    }
    // ไทม์ไลน์ทุกหลังของวัน (ทุกบทบาท · รวมบ้านที่ยังไม่เช็กเอาต์/คืนเงินสด) · การเงิน = ส่งต่อทั้งหมด · เจ้าของ = ส่งต่อแทน/ข้ามเงื่อนไข
    function dayLine(d) {
        var items = DATA.items.filter(function (x) { return x.date === d.date; }), lc = function (s) { return String(s || '').toLowerCase(); };
        var houses = (d.houses || []).slice();
        items.forEach(function (x) { if (!houses.some(function (h) { return lc(h) === lc(x.house); })) houses.push(x.house); });
        var row = function (h) {
            var x = items.filter(function (i) { return lc(i.house) === lc(h); })[0];
            if (x) return '<div class="rf-trow" data-rf="' + esc(x.id) + '"><span class="h">' + esc(h) + '</span><span class="b">' + stepBar(x) + '<small>' + esc(stepNow(x)) + ' · ฿' + money(net(x)) + '</small></span></div>';
            var cash = (d.cash || []).some(function (c) { return lc(c) === lc(h); }), miss = (d.missing || []).some(function (c) { return lc(c) === lc(h); });
            return '<div class="rf-trow" style="cursor:default"><span class="h">' + esc(h) + '</span><span class="b"><div class="rf-st"><i class="' + (cash ? 'done' : 'cur') + '"></i>' + new Array(7).join('<i class="' + (cash ? 'skip' : '') + '"></i>') + '</div><small>' +
                (cash ? 'คืนเงินสดตอนเช็กเอาต์แล้ว (ไม่เข้าโฟลว์)' : miss ? '⏳ แม่บ้านยังไม่เช็กเอาต์' : '⏳ รอรายการจากระบบแม่บ้าน') + '</small></span></div>';
        };
        var h = '<div class="rf-box rf-day"><b>🗓️ ไทม์ไลน์ เช็กเอาต์ ' + esc(thDay(d.date)) + '</b><div class="rf-hint" style="margin-top:2px">' + (houses.length ? houses.length + ' บ้าน' : 'ยังไม่มีบ้าน') + (d.at ? ' · สถานะแม่บ้านอัปเดต ' + esc(String(d.at).slice(11)) : '') + ' · แตะบ้านเพื่อดูรายละเอียด' + (has('owner') ? '/ทำแทน' : '') + '</div>' + houses.map(row).join('');
        if (d.pending && canFin()) {
            var mine = items.filter(function (x) { return x.status === 'รอแอดมิน' || x.status === 'ตีกลับ'; });
            h += '<div class="rf-hint">การเงินตรวจแล้ว ' + mine.filter(function (x) { return x.fin && x.fin.at; }).length + '/' + mine.length + ' · รวมยอดคืน ฿' + money(mine.reduce(function (t, x) { return t + net(x); }, 0)) + '</div>';
        }
        if (d.pending && has('admin') && !has('owner')) {
            h += '<button class="rf-btn pri block" data-sendall="' + esc(d.date) + '" type="button"' + (d.ready ? '' : ' disabled') + '>ส่งต่อทั้งหมด ' + d.pending + ' บ้าน → หัวหน้าแม่บ้าน</button>' +
                (d.ready ? '' : '<div class="rf-hint" style="color:var(--pl-bad)">ยังส่งต่อไม่ได้ — ' + esc(d.why) + '</div>');
        } else if (d.pending && has('owner')) {
            h += d.ready ? '<button class="rf-btn pri block" data-sendall="' + esc(d.date) + '" type="button">ส่งต่อทั้งหมด ' + d.pending + ' บ้าน (ทำแทนการเงิน)</button>'
                : '<div class="rf-hint" style="color:var(--pl-bad)">การเงินยังส่งต่อไม่ได้ — ' + esc(d.why) + '</div><label style="margin-top:10px">⚡ ส่งต่อแทน ข้ามเงื่อนไข (เหตุผล บังคับ)</label><textarea rows="2" class="rf-force-reason" placeholder="เช่น Pailay ลูกค้าขยายเวลา"></textarea>' +
                  '<button class="rf-btn bad block" data-force="' + esc(d.date) + '" type="button">⚡ ส่งต่อ ' + d.pending + ' บ้านที่พร้อมตอนนี้ แทนการเงิน</button>';
        }
        return h + '<div class="rf-err"></div></div>';
    }
    function renderPin($b) {
        head('คืนเงินประกัน');
        $b.html('<div class="rf-box"><label>ใส่ PIN 6 หลักของคุณเพื่อเปิดเมนูคืนเงินประกัน</label><input type="password" inputmode="numeric" maxlength="6" autocomplete="off" class="rf-pin">' +
            '<button class="rf-btn pri block rf-pin-go" type="button">เข้าเมนู</button><div class="rf-err"></div><div class="rf-hint">ใส่ครั้งเดียว จำไว้ในเครื่องนี้ 30 วัน (ครั้งหน้าล็อกอินเว็บจองด้วย PIN จะเข้าให้เอง) · สิทธิ์ตั้งในแท็บ userlogin คอลัมน์ "คืนประกัน"</div></div>');
    }
    function renderDetail($b, x) {
        head('บ้าน ' + x.house, true);
        var h = '<div class="rf-box"><label style="font-size:15px;margin:0">ไทม์ไลน์</label>' + timeline(x) + '</div>' +
            '<div class="rf-box' + (x.late ? ' late' : '') + '">' + tag(x) + '<table class="rf-tb" style="margin-top:8px">' +
            '<tr><td>ลูกค้า</td><td>' + esc(x.customer || '-') + '</td></tr><tr><td>เช็กเอาต์</td><td>' + esc(thDay(x.date)) + '</td></tr>' +
            '<tr><td>ค่าประกัน</td><td>฿' + money(x.deposit) + '</td></tr>' +
            (x.deduct ? '<tr><td>ยอดคืนตั้งต้น</td><td>฿' + money(x.refund) + '</td></tr><tr><td>หักค่าประกัน</td><td style="color:var(--pl-bad)">−฿' + money(x.deduct) + '<br><small>' + esc(x.dedReason) + '</small></td></tr>' : '') +
            '<tr><td>' + (x.deduct ? 'ยอดคืนสุทธิ' : 'ยอดคืน') + '</td><td><b>฿' + money(net(x)) + '</b></td></tr>' +
            (x.coIn ? '<tr><td colspan="2" style="color:var(--pl-bad,#d93025);font-weight:700;width:auto">' + coInLine(x) + '</td></tr>' : '') +
            '<tr><td>ธนาคาร</td><td>' + esc(x.bank || '-') + '</td></tr><tr><td>เลขบัญชี</td><td>' + esc(x.account || '-') + '</td></tr><tr><td>ชื่อบัญชี</td><td>' + esc(x.accName || '-') + '</td></tr>' +
            '<tr><td>ตอนเช็กอิน / เช็กเอาต์</td><td>' + esc(x.ciMethod || '-') + ' / ' + esc(x.coMethod || '-') + (x.hkNote ? '<br><small>แม่บ้าน: ' + esc(x.hkNote) + '</small>' : '') + '</td></tr>' +
            (x.bookingId ? '<tr><td>UID ใบจอง</td><td>' + esc(x.bookingId) + '</td></tr>' : '') +
            '<tr><td>หมายเหตุการเงิน</td><td>' + (noteInline(x) ? '<textarea rows="3" class="rf-in rf-note" data-k="note" placeholder="เช่น ค่าอาหารเช้า 1,100 ชำระแล้ว · หักค่าที่นอนเลอะสี 2,500 — แจ้งเจ้าของ/หัวหน้าแม่บ้าน/ผู้จัดการ">' + esc(noteVal(x)) + '</textarea>' : (x.admin.note ? esc(x.admin.note).replace(/\n/g, '<br>') : '-')) + '</td></tr>' +
            (x.slipUrl ? '<tr><td>สลิปโอนคืน</td><td><a href="' + esc(x.slipUrl) + '" target="_blank" rel="noopener">ดูสลิป</a></td></tr>' : '') + '</table></div>';
        if (coWait(x) && canFin()) h += '<div class="rf-box"><label style="font-size:15px">ยังไม่ได้ Check Out ในใบจอง</label><div class="rf-hint" style="margin-top:0">ระบบไม่ทำให้อัตโนมัติเพราะ: ' + esc(String(x.co).replace(/^รอแอดมิน:\s*/, '')) + '</div>' +
            (x.bookingId ? '<button class="rf-btn pri block" data-act="coform" type="button">เปิดฟอร์ม Check Out (เติมวันที่ บัญชี ยอด สลิป ให้แล้ว)</button><div class="rf-hint">ตรวจ/แก้ยอดแล้วกด "บันทึกข้อมูล" ในฟอร์ม · แล้วกด New PDF Check Out ที่การ์ดใบจองเพื่อออกใบสรุป</div>' : '<div class="rf-hint">ไม่มี UID ใบจอง — หาใบจองเองแล้วกด Check Out</div>') + '</div>';
        if (x.status !== 'จ่ายแล้ว') {
            if (has('owner') && x.status === 'รอเจ้าของ') h += ownerBox(x);
            if (has('mgr') && x.status === 'รอตรวจ' && !x.mgr.res && !x.hk.res) h += '<div class="rf-hint">⏳ รอหัวหน้าแม่บ้านตรวจก่อน แล้วผู้จัดการจึงยืนยันได้</div>';
            if (has('mgr') && x.status === 'รอตรวจ' && x.hk.res && !x.mgr.res) h += '<div class="rf-box"><label>ผู้จัดการตรวจภาพรวม</label><div class="rf-g2"><button class="rf-btn bad" data-act="mgr-no" type="button">✕ ไม่ยืนยัน</button><button class="rf-btn ok" data-act="mgr-ok" type="button">✓ ยืนยัน</button></div>' +
                '<label>เหตุผล (บังคับเมื่อไม่ยืนยัน)</label><textarea rows="2" class="rf-reason"></textarea><div class="rf-err"></div></div>';
            if (has('admin') || (has('owner') && (x.status === 'รอแอดมิน' || x.status === 'ตีกลับ'))) h += adminBox(x);
            if (has('owner') && x.stuck.length && x.status !== 'รอเจ้าของ') h += proxyBox(x);
        }
        $b.html(h);
    }
    // หมายเหตุแอดมิน: กรอบพิมพ์อยู่ใต้ UID ใบจอง (ตอนแอดมินตรวจ รอแอดมิน/ตีกลับ) · คนอื่น/หลังยืนยัน = แสดงข้อความ
    function noteInline(x) { return canFin() && (x.status === 'รอแอดมิน' || x.status === 'ตีกลับ'); }
    function noteVal(x) { return x.admin.note && x.admin.note.indexOf('อนุมัติแทน:') === 0 ? '' : (x.admin.note || ''); }
    // 18 ธ.ค. 2569: การเงินแก้เลขบัญชีแล้วไม่ได้กดบันทึก → ส่งต่อไปเจ้าของเป็นเลขเดิม (Bubble RF261218ed800)
    // ฟอร์มการเงินต่างจากข้อมูลในระบบ = ยังไม่บันทึก → เตือนก่อนออก · โหลดอัตโนมัติ 2 นาทีไม่วาดทับ
    function formVals() { var v = {}; $('main.refundflow .rf-in').each(function () { v[$(this).data('k')] = this.type === 'checkbox' ? (this.checked ? '1' : '') : String($(this).val() || '').trim(); }); return v; }
    var FIN_K = ['refund', 'bank', 'account', 'accName', 'note', 'ded', 'dedAmt', 'dedReason'];
    function finDirty() {
        if (VIEW !== 'detail' || !$('main.refundflow').is(':visible')) return false;
        var x = find(CUR); if (!x) return false;
        var v = formVals(), base = { refund: x.refund, bank: x.bank, account: x.account, accName: x.accName, note: noteVal(x), ded: x.deduct ? '1' : '', dedAmt: x.deduct || '', dedReason: x.dedReason || '' };
        var norm = function (k, val) {   // เทียบแบบเดียวกับที่หลังบ้านเก็บ (เลขบัญชี = ตัวเลขล้วน · ยอดเงิน = ตัวเลข) กันเตือนทั้งที่บันทึกแล้ว
            val = String(val == null ? '' : val).trim();
            if (k === 'account') return val.replace(/\D/g, '');
            if (k === 'refund' || k === 'dedAmt') { var f = parseFloat(val.replace(/[,\s฿]/g, '')); return isNaN(f) || !f ? '' : String(f); }
            return val;
        };
        return FIN_K.some(function (k) { return v[k] !== undefined && norm(k, v[k]) !== norm(k, base[k]); });
    }
    function leaveOk(go) {
        if (!finDirty()) return go();
        var msg = 'แก้ข้อมูลไว้แต่ยังไม่ได้กด "บันทึก" — ถ้าออกตอนนี้ สิ่งที่แก้ (เช่น เลขบัญชี) จะหาย และไม่ถูกส่งต่อ';
        if (window.Swal) Swal.fire({ icon: 'warning', title: 'ยังไม่ได้บันทึก', html: msg, showCancelButton: true, confirmButtonText: 'ออกโดยไม่บันทึก', cancelButtonText: 'กลับไปบันทึก' }).then(function (r) { if (r.isConfirmed) go(); });
        else if (confirm(msg + '\n\nออกโดยไม่บันทึก?')) go();
    }
    function paintDirty() { $('main.refundflow .rf-unsaved').toggle(finDirty()); }
    function adminBox(x) {
        var title = (has('admin') ? '' : '⚡ เจ้าของทำแทนการเงิน: ') + (x.status === 'รอแอดมิน' || x.status === 'ตีกลับ' ? 'การเงินตรวจ แก้ไข แล้วกด "บันทึก · ตรวจแล้ว"' : 'การเงินแก้ไข (แก้แล้วรายการกลับมารอการเงิน — ผลตรวจเดิมถูกล้าง ต้องส่งต่อใหม่)');
        var on = !!x.deduct;
        return '<div class="rf-box"><label style="font-size:15px">' + title + '</label>' +
            '<label>ยอดคืนตั้งต้น (บาท)</label><input class="rf-in rf-calc" data-k="refund" inputmode="decimal" value="' + esc(x.refund) + '">' +
            '<label class="rf-ded"><input type="checkbox" class="rf-in rf-dedon" data-k="ded"' + (on ? ' checked' : '') + '> หักค่าประกัน</label>' +
            '<div class="rf-dedf"' + (on ? '' : ' style="display:none"') + '><label>ยอดเงินที่หัก (บาท)</label><input class="rf-in rf-calc" data-k="dedAmt" inputmode="decimal" value="' + esc(x.deduct || '') + '">' +
            '<label>หมายเหตุที่หัก (บังคับ)</label><textarea rows="2" class="rf-in" data-k="dedReason" placeholder="เช่น ที่นอนเลอะสี ค่าซัก 800">' + esc(x.dedReason || '') + '</textarea></div>' +
            '<div class="rf-net"><span>ยอดคืนสุทธิ</span><b class="rf-netv">฿' + money(net(x)) + '</b></div>' +
            '<label>ธนาคาร</label><input class="rf-in" data-k="bank" value="' + esc(x.bank) + '">' +
            '<label>เลขบัญชี</label><input class="rf-in" data-k="account" inputmode="numeric" value="' + esc(x.account) + '">' +
            '<label>ชื่อบัญชี</label><input class="rf-in" data-k="accName" value="' + esc(x.accName) + '">' +
            (noteInline(x) ? '<div class="rf-hint">หมายเหตุการเงิน พิมพ์ในกรอบใต้ UID ใบจองด้านบน</div>' : '<label>หมายเหตุการเงิน</label><textarea rows="3" class="rf-in" data-k="note">' + esc(noteVal(x)) + '</textarea>') +
            '<div class="rf-unsaved" style="display:none;color:var(--pl-bad);font-weight:600;margin-top:10px">⚠️ ยังไม่ได้บันทึก — กด "บันทึก" ก่อนออกจากหน้านี้</div>' +
            '<div class="rf-g2" style="margin-top:12px"><button class="rf-btn" data-act="save" type="button">บันทึก</button><button class="rf-btn pri" data-act="check" type="button">บันทึก · ตรวจแล้ว ✓</button></div><div class="rf-err"></div>' +
            '<div class="rf-hint">ตรวจแล้วครบทุกหลัง + แม่บ้านเช็กเอาต์ครบ → กด "ส่งต่อทั้งหมด" ที่หน้ารายการ (ส่งทีละหลังไม่ได้)</div></div>';
    }
    function copyRow(label, val, show) { return '<div class="rf-copy"><div class="v"><small>' + label + '</small><b>' + esc(show || val) + '</b></div><button class="rf-btn" data-copy="' + esc(val) + '" type="button">📋 คัดลอก</button></div>'; }
    function ownerBox(x) {
        var s = SLIP[x.id];
        return '<div class="rf-box"><label style="font-size:15px">โอนคืนลูกค้า แล้วแนบสลิป</label>' +
            (x.coIn ? '<div style="color:var(--pl-bad,#d93025);font-weight:700;margin:6px 0 10px">' + coInLine(x) + '</div>' : '') +
            copyRow('เลขบัญชี (' + esc(x.bank) + ')', String(x.account).replace(/\D/g, '')) + copyRow('ยอดเงิน' + (x.deduct ? ' (สุทธิ หักแล้ว ฿' + money(x.deduct) + ')' : ''), String(net(x)), '฿' + money(net(x))) + copyRow('ชื่อบัญชี', x.accName) +
            '<label>คืนเงินผ่านบัญชี (บัญชีที่ใช้โอน)</label><select class="rf-in rf-acct" data-k="acct"><option value="">เลือกบัญชีคืนเงิน</option>' +
            (DATA.banks || []).map(function (b) { return '<option' + (PAY.acct === b ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select>' +
            '<label>วันที่โอน</label><input type="date" class="rf-in rf-pdate" data-k="paydate" value="' + esc(PAY.date || today()) + '">' +
            '<label>สลิปโอน (1 รูป)</label><input type="file" accept="image/*" class="rf-file"><div class="rf-slip">' + (s ? '<img src="' + s + '" alt="สลิป">' : '') + '</div>' +
            '<button class="rf-btn ok block" data-act="pay" type="button"' + (s ? '' : ' disabled') + '>ส่งสลิป + Check Out</button><div class="rf-err"></div>' +
            '<div class="rf-hint">ส่งเข้า Lark กลุ่มทวงเงิน + เก็บสลิปใน Drive + Check Out ในระบบจองให้อัตโนมัติ (ใบสรุป PDF กด New PDF Check Out เองถ้าต้องการ)' + (x.deduct ? ' — <b>รายการนี้มีหักค่าประกัน: ระบบเตรียมข้อมูลรอไว้ ให้การเงินกด Check Out เอง</b>' : '') + ' (อาจใช้เวลาสักครู่)</div></div>';
    }
    function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date()); }
    // ฟอร์ม Check Out ของระบบจอง (#withdrawal) เติมข้อมูลจากรายการที่จ่ายแล้วแต่รอแอดมิน
    function coItem(uid) { var a = DATA ? DATA.items : []; for (var i = 0; i < a.length; i++) if (a[i].bookingId === uid && coWait(a[i])) return a[i]; return null; }
    function fillCo(x) {
        $('#pay_2222').prop('checked', true);
        if (typeof window.typepay4 === 'function') window.typepay4('pay_2222');
        var $f = $('#withdrawal');
        $f.find('#paydate').val(x.paidDate || '');
        var $pl = $f.find('#paylist');
        if (x.paidAcct && !$pl.find('option').filter(function () { return this.value === x.paidAcct; }).length) $pl.append($('<option>').val(x.paidAcct).text(x.paidAcct + ' (ไม่อยู่ในรายการ)'));
        $pl.val(x.paidAcct || '');
        $f.find('#money').val(String(net(x)));
        $f.find('#note').val('คืนเงินประกันผ่านโฟลว์อนุมัติ (' + x.id + ')' + (x.deduct ? ' · หักค่าประกัน ' + x.deduct + ': ' + x.dedReason : ''));
        $f.find('.rf-coslip').remove();
        if (x.slipUrl) $f.find('#slip').closest('.col-12').after('<div class="col-12 mb-1 rf-coslip"><input type="hidden" id="slipurl" value="' + esc(x.slipUrl) + '"><div class="rf-hint" style="margin:0 0 6px">ใช้สลิปที่เจ้าของแนบไว้ (ไม่ต้องอัปโหลดใหม่ · อัปโหลดรูปอื่น = ใช้รูปใหม่แทน)</div><img src="' + esc(x.slipUrl) + '" style="max-width:100%;max-height:260px;border-radius:12px"></div>');
        $f.find('fieldset').first().find('.rf-coinfo').remove();
        $f.find('fieldset').first().prepend('<div class="rf-coinfo rf-alert" style="background:var(--pl-blue)">คืนเงินประกันโฟลว์อนุมัติ · บ้าน ' + esc(x.house) + ' — ' + esc(String(x.co).replace(/^รอแอดมิน:\s*/, 'รอเพราะ ')) + '</div>');
    }
    function proxyBox(x) {
        var steps = [];
        if (x.status === 'รอแอดมิน' || x.status === 'ตีกลับ') steps.push(['admin', 'การเงิน']);
        if (x.status === 'รอตรวจ') { if (!x.hk.res) steps.push(['hk', 'หัวหน้าแม่บ้าน']); else if (!x.mgr.res) steps.push(['mgr', 'ผู้จัดการ']); }
        if (!steps.length) return '';
        return '<div class="rf-box' + (x.late ? ' late' : '') + '"><label style="font-size:15px">⚡ เจ้าของอนุมัติแทน (เมื่อคนในขั้นนั้นลา/หยุด)</label>' +
            '<label>เหตุผล (บังคับ — แสดงในข้อความกลุ่มทวงเงิน)</label><textarea rows="2" class="rf-proxy-reason"></textarea>' +
            '<div class="rf-g2" style="margin-top:10px">' + steps.map(function (s) { return '<button class="rf-btn bad" data-proxy="' + s[0] + '" type="button">อนุมัติแทน' + s[1] + '</button>'; }).join('') + '</div><div class="rf-err"></div></div>';
    }

    /* ---------- โหลด / ตัวเลข ---------- */
    function load(quiet) {
        if (BUSY || !tok()) { badge(); return; }
        BUSY = true;
        call('rflist').then(function (r) {
            BUSY = false;
            if (!r || r.status !== 'success') { if (!quiet && r && r.code !== 'AUTH') $body().html('<div class="rf-empty" style="color:var(--pl-bad)">' + esc((r && r.message) || 'โหลดไม่สำเร็จ') + '</div>'); return; }
            DATA = r; badge(); homeCard();
            if ($('main.refundflow').is(':visible') && !finDirty()) render();   // กำลังแก้ฟอร์มการเงิน → ไม่วาดทับ
        }).catch(function () { BUSY = false; if (!quiet && !DATA) $body().html('<div class="rf-empty" style="color:var(--pl-bad)">ติดต่อหลังบ้านไม่ได้</div>'); });
    }
    function badge() {
        var n = DATA ? DATA.counts.mine : 0, red = DATA && has('owner') && DATA.counts.late;
        $('.pl-badge[data-b=".refundflow"]').text(n || (red ? '!' : '')).toggle(!!(n || red)).css('background', red ? 'var(--pl-bad)' : '');
    }
    function homeCard() {
        var $h = $('main.plhome .plh-body'); if (!$h.length) return;
        if (!allowed()) { $h.find('.plh-rf').remove(); pairUp(); return; }   // การ์ดแสดงตลอดสำหรับแอดมิน/เจ้าของ (ไม่ใช่แค่ตอนมีงาน)
        var n = DATA ? DATA.counts.mine : 0, late = DATA && has('owner') ? DATA.counts.late : 0, sub;
        if (!tok()) sub = 'แตะเพื่อเปิดเมนู (ใส่ PIN ครั้งเดียว)';
        else if (!DATA) sub = 'กำลังโหลด…';
        else if (late) sub = '⚠️ เลย 14:00 ยังไม่ถึงขั้นเจ้าของ ' + late + ' บ้าน — ติดที่ ' + DATA.items.filter(function (x) { return x.late; }).map(function (x) { return x.house + ' (' + x.stuck.join(' + ') + ')'; }).join(', ');
        else if (n) sub = 'รอคุณ ' + n + ' บ้าน · ' + DATA.items.filter(mine).map(function (x) { return x.house; }).join(', ');
        else sub = 'ไม่มีรายการรอคุณ · ทั้งหมด ' + DATA.items.filter(function (x) { return x.status !== 'จ่ายแล้ว'; }).length + ' รายการกำลังดำเนินการ';
        var html = '<div class="plh-card plh-rf' + (late ? ' late' : '') + '" data-go-rf="1"><i class="bi bi-cash-coin"></i><div class="m"><b>คืนเงินประกัน</b><span>' + esc(sub) + '</span></div><div class="n">' + (DATA ? (n || (late ? '!' : '0')) : '–') + '</div></div>';
        var $old = $h.find('.plh-rf'), $stats = $h.find('.plh-stats').first();
        if ($old.length) { $old.slice(1).remove(); $old.first().replaceWith(html); }
        else if ($stats.length) $stats.after(html); else $h.prepend(html);
        pairUp();
    }
    // การ์ดคืนเงินประกันอยู่บรรทัดเดียวกับการ์ดตรวจปฏิทิน: [ปฏิทิน | คืนเงินประกัน] → [VDO | ล็อกรอโอน]
    // ใช้คลาส plh-rfpair (ไม่ใช่ plh-pair) เพราะ calstatus.js หา .plh-pair ตัวแรกไปจัดคู่ VDO/ล็อก
    function pairUp() {
        var $h = $('main.plhome .plh-body'); if (!$h.length) return;
        var $rf = $h.find('.plh-rf').first(), $chk = $h.find('.plh-cal[data-cal="check"]').first(), $w = $h.find('.plh-rfpair');
        $w.find('.plh-pair').each(function () { $(this).insertAfter($(this).closest('.plh-rfpair')); }); // calstatus layout() วางคู่ VDO/ล็อกต่อจากปฏิทิน → ย้ายออกมาไว้ใต้แถวเรา
        if (!$rf.length || !$chk.length) {   // ไม่มีการ์ดปฏิทิน (หรือไม่มีการ์ดเรา) → แตกแถว การ์ดเราเต็มความกว้าง
            $w.each(function () { var $x = $(this); $x.children().insertBefore($x); $x.remove(); });
            return;
        }
        var $one = $w.first();
        if ($one.length && $chk.parent()[0] === $one[0] && $rf.parent()[0] === $one[0] && $one.children().length === 2 && $one.children()[0] === $chk[0]) return;
        if (!$one.length) $one = $('<div class="plh-rfpair"></div>');
        if ($chk.parent()[0] !== $one[0]) $one.insertBefore($chk);   // ปฏิทินอยู่ในแถวเราแล้ว ห้ามแทรกแถวก่อนลูกตัวเอง (HierarchyRequestError)
        $one.prepend($chk).append($rf);
        $w.not($one).each(function () { var $x = $(this); $x.children().insertBefore($x); $x.remove(); });
    }
    /* ---------- แจ้งเตือน Push (v2 ส่วน จ) — sw.js + /api/push (Vercel) · สมัคร = opt=rfpushsub ---------- */
    var PUSH_SYNCED = false;
    function pushOk() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
    function isIos() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
    function standalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
    function swReg() { return navigator.serviceWorker.register('/sw.js'); }
    function b64key(s) { var p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
    function pushState() {
        if (DEMO) return Promise.resolve('off');
        if (!pushOk()) return Promise.resolve(isIos() && !standalone() ? 'ios' : 'no');
        if (Notification.permission === 'denied') return Promise.resolve('denied');
        return swReg().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) { return sub && Notification.permission === 'granted' ? 'on' : 'off'; }).catch(function () { return 'no'; });
    }
    function paintPush() {
        pushState().then(function (st) {
            var H = {
                on: '<div class="rf-hint" style="margin:4px 0 0">🔔 แจ้งเตือนเปิดอยู่บนเครื่องนี้ · <a href="#" data-push="off">ปิด</a></div>',
                off: '<div class="rf-box"><b>🔔 แจ้งเตือนเรื่องคืนเงินประกัน</b><div class="rf-hint" style="margin-top:2px">เด้งเตือนบนเครื่องนี้เมื่อมีงานของคุณ (บ้านเช็กเอาต์ · ส่งต่อ · รอโอน ฯลฯ)</div><button class="rf-btn pri block" data-push="on" type="button">เปิดแจ้งเตือนบนเครื่องนี้</button><div class="rf-err"></div></div>',
                ios: '<div class="rf-box"><b>🔔 อยากได้แจ้งเตือนบน iPhone</b><div class="rf-hint" style="margin-top:2px">กดปุ่ม แชร์ (สี่เหลี่ยมลูกศรขึ้น) → "เพิ่มไปยังหน้าจอโฮม" แล้วเปิดเว็บจากไอคอน Pailay บนหน้าโฮม จะมีปุ่มเปิดแจ้งเตือนตรงนี้ (iOS 16.4 ขึ้นไป)</div></div>',
                denied: '<div class="rf-hint" style="margin:4px 0 0;color:var(--pl-bad)">🔕 เครื่องนี้ปิดแจ้งเตือนของเว็บนี้ไว้ — เปิดได้ที่ ตั้งค่า → การแจ้งเตือน</div>',
                no: '',
            };
            $('main.refundflow .rf-push').html(H[st] || '');
            if (st === 'on' && !PUSH_SYNCED) { PUSH_SYNCED = true; pushSync(); }
        });
    }
    function pushSync() {   // โหลดหน้าแต่ละครั้ง: อัปเดตชื่อ/บทบาทของเครื่องนี้ (เงียบ)
        swReg().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) { if (sub) call('rfpushsub', { sub: JSON.stringify(sub), on: '1' }); }).catch(function () {});
    }
    function pushOn($btn) {
        var $err = $btn.closest('.rf-box').find('.rf-err');
        $btn.prop('disabled', true).text('กำลังเปิด…');
        var fail = function (m) { $err.text(m); $btn.prop('disabled', false).text('เปิดแจ้งเตือนบนเครื่องนี้'); };
        if (DEMO) { toast('(ทดลอง) เปิดแจ้งเตือนแล้ว'); return; }
        Notification.requestPermission().then(function (perm) {   // iPhone: ต้องเรียกทันทีจากการกดปุ่ม
            if (perm !== 'granted') throw new Error('ไม่ได้อนุญาตแจ้งเตือน');
            return Promise.all([swReg(), fetch('/api/push').then(function (r) { return r.json(); })]);
        }).then(function (a) {
            if (!a[1] || !a[1].publicKey) throw new Error((a[1] && a[1].error) || 'ระบบแจ้งเตือนยังไม่พร้อม');
            return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64key(a[1].publicKey) }); });
        }).then(function (sub) { return call('rfpushsub', { sub: JSON.stringify(sub), on: '1' }); })
          .then(function (r) {
              if (!r || r.status !== 'success') throw new Error((r && r.message) || 'บันทึกไม่สำเร็จ');
              PUSH_SYNCED = true; toast(r.sent === false ? 'เปิดแล้ว แต่ส่งทดสอบไม่สำเร็จ: ' + (r.message || '') : 'เปิดแจ้งเตือนแล้ว — ควรเห็นแจ้งเตือนทดสอบ'); paintPush();
          }).catch(function (e) { fail(String(e.message || e)); });
    }
    function pushOff() {
        swReg().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
            if (!sub) return null;
            var j = JSON.stringify(sub);
            return sub.unsubscribe().then(function () { return call('rfpushsub', { sub: j, on: '0' }); });
        }).then(function () { toast('ปิดแจ้งเตือนบนเครื่องนี้แล้ว'); paintPush(); }).catch(function () { paintPush(); });
    }
    function hookLayout() { if (typeof window.plhCalLayout !== 'function' || window.plhCalLayout.rf) return; var prevLayout = window.plhCalLayout; window.plhCalLayout = function () { var r = prevLayout.apply(this, arguments); pairUp(); return r; }; window.plhCalLayout.rf = 1; }   // calstatus.js โหลดหลังไฟล์นี้ → ห่อตอนหน้าโหลดเสร็จ
    function open() {
        var $a = $('nav.navbar .navigate-button[data-target=".refundflow"]').first();
        VIEW = 'list';
        if ($a.length) $a.trigger('click'); else showhidepage('.refundflow, nav');
        $('.pl-sheet').removeClass('show');
    }

    /* ---------- ข้อมูลจำลอง (?rf_demo=1) ---------- */
    var DEMO_ITEMS = null;
    function demo(opt, d) {
        var day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
        var base = function (id, h, st, extra) { return Object.assign({ id: id, date: day, house: h, customer: 'คุณทดสอบ ' + h, deposit: 3000, refund: 3000, bank: 'กสิกรไทย', account: '1234567890', accName: 'นายทดสอบ ใจดี', ciMethod: 'โอนคืน', coMethod: 'โอนโดยแอดมิน', hkNote: '', status: st,
            admin: { by: '', at: '', note: '' }, hk: { res: '', reason: '', by: '', at: '' }, mgr: { res: '', reason: '', by: '', at: '' }, back: { by: '', reason: '' }, paid: { by: '', at: '' }, created: day + ' 10:12', ver: '1', rver: '1', log: 'ระบบแม่บ้าน: สร้างรายการ', late: false, stuck: [] }, extra || {}); };
        if (!DEMO_ITEMS) DEMO_ITEMS = [
            base('D1', 'Bubble Sea', 'รอแอดมิน', { stuck: ['การเงิน'], late: true, deduct: 800, dedReason: 'ที่นอนเลอะสี ค่าซัก', net: 2200, fin: { by: 'อ้อน', at: day + ' 11:20' } }),
            base('D6', 'Sunsea', 'รอแอดมิน', { stuck: ['การเงิน'] }),
            base('D2', 'Pailay', 'รอตรวจ', { admin: { by: 'อ้อน', at: day + ' 13:10', note: '' }, hk: { res: 'ยืนยัน', by: 'หมวย', at: day + ' 13:20', reason: '' }, stuck: ['ผู้จัดการ'] }),
            base('D3', 'Sunrise', 'รอเจ้าของ', { refund: 2500, admin: { by: 'อ้อน', at: day + ' 13:05', note: 'หักแก้วแตก 500' }, hk: { res: 'ยืนยัน', by: 'หมวย', at: '', reason: '' }, mgr: { res: 'อนุมัติแทน', by: 'เมย์', at: '', reason: 'ปรางลา' }, stuck: ['เจ้าของ'] }),
            base('D4', 'Sea Time', 'ตีกลับ', { back: { by: 'ปราง (ผู้จัดการ)', reason: 'เลขบัญชีไม่ตรงกับชื่อ' }, stuck: ['การเงิน'] }),
            base('D5', 'Viewlay', 'จ่ายแล้ว', { paid: { by: 'เมย์', at: day + ' 13:40' }, paidAcct: 'KBank 111', co: 'อัตโนมัติ ' + day + ' 13:41 · ไม่ออกใบสรุป (กด New PDF Check Out เองถ้าต้องการ)' }),
            base('D7', 'Pailay 2', 'จ่ายแล้ว', { bookingId: 'UIDDEMO', deduct: 500, dedReason: 'แก้วแตก', net: 2500, paid: { by: 'เมย์', at: day + ' 13:45' }, paidAcct: 'KBank 111', paidDate: day, slipUrl: 'https://lh3.googleusercontent.com/d/demo', co: 'รอแอดมิน: มีหักค่าประกัน 500 (แก้วแตก)' }),
        ];
        if (opt === 'rflist') {
            var roles = ['admin', 'mgr', 'owner'];
            var c = { admin: 0, mgr: 0, owner: 0, late: 0 };
            DEMO_ITEMS.forEach(function (x) { if (x.status === 'รอแอดมิน' || x.status === 'ตีกลับ') c.admin++; if (x.status === 'รอตรวจ' && x.hk.res && !x.mgr.res) c.mgr++; if (x.status === 'รอเจ้าของ') c.owner++; if (x.late) c.late++; });
            c.mine = c.admin + c.mgr + c.owner;
            return { status: 'success', name: 'ทดลอง', roles: roles, items: DEMO_ITEMS, counts: c, banks: ['KBank 111', 'TTB 222'],
                days: [{ date: day, houses: ['Bubble Sea', 'Sunsea', 'Sea Time', 'Pailay', 'Sunrise', 'Viewlay'], missing: ['Sunsea'], cash: [], waiting: [], unchecked: ['Sunsea', 'Sea Time'], pending: 3, sent: true, ready: false, why: 'แม่บ้านยังเช็กเอาต์ไม่ครบ: Sunsea', at: day + ' 11:42' }] };
        }
        return { status: 'success' };
    }

    /* ---------- รูปสลิป: ย่อก่อนส่ง (ไม่เก็บที่ไหน) ---------- */
    function shrink(file) {
        return new Promise(function (ok, bad) {
            var u = URL.createObjectURL(file), img = new Image();
            img.onload = function () {
                URL.revokeObjectURL(u);
                var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
                c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                ok(c.toDataURL('image/jpeg', 0.82));
            };
            img.onerror = function () { URL.revokeObjectURL(u); bad(new Error('เปิดรูปนี้ไม่ได้')); };
            img.src = u;
        });
    }
    function copyText(t) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
        var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); return Promise.resolve();
    }
    function act($btn, opt, data, okMsg) {
        var $box = $btn.closest('.rf-box'), txt = $btn.text();
        $box.find('.rf-err').text(''); $box.find('button').prop('disabled', true); $btn.text('กำลังบันทึก…');
        return call(opt, data).then(function (r) {
            if (!r || r.status !== 'success') { $box.find('.rf-err').text((r && r.message) || 'ไม่สำเร็จ'); $box.find('button').prop('disabled', false); $btn.text(txt); return false; }
            toast(okMsg); BUSY = false; load(true); return true;
        }).catch(function () { $box.find('.rf-err').text('ติดต่อหลังบ้านไม่ได้ ลองใหม่'); $box.find('button').prop('disabled', false); $btn.text(txt); return false; });
    }

    /* ---------- ติดตั้ง ---------- */
    function ensure() {
        if (!allowed()) { $('nav.navbar [data-target=".refundflow"]').closest('li').remove(); return; }
        if (!$('#rf-css').length) $('head').append('<style id="rf-css">' + CSS + '</style>');
        var $ul = $('nav.navbar .navbar-nav').first();
        if ($ul.length && !$ul.find('[data-target=".refundflow"]').length) {
            var $li = $('<li class="nav-item"><a class="nav-link navigate-button" href="#" data-bs-toggle="collapse" data-bs-target=".navbar-collapse.show" data-target=".refundflow"><i class="bi bi-cash-coin pl-ni"></i>คืนเงินประกัน<span class="pl-badge" data-b=".refundflow"></span></a></li>');
            var $after = $ul.find('[data-target=".vdoqueue"]').closest('li');
            if ($after.length) $after.after($li); else $ul.append($li);
            badge();
        }
        if (!$('main.refundflow').length) {
            var page = '<main class="refundflow mt-5" style="display:none"><div class="container" style="max-width:720px"><div class="rf-top"><button class="rf-btn rf-back" type="button" style="display:none"><i class="bi bi-chevron-left"></i></button><h5>คืนเงินประกัน</h5><button class="rf-btn rf-reload" type="button"><i class="bi bi-arrow-clockwise"></i></button></div><div class="rf-body"></div></div></main>';
            if ($('main.plhome').length) $('main.plhome').first().after(page); else $('body').append(page);
        }
    }
    function onShow() {
        if (!allowed()) return;
        if ($('main.refundflow').is(':visible')) { render(); load(!!DATA); }
        else if ($('main.plhome').is(':visible')) { ensure(); homeCard(); load(true); }
    }
    var prev = window.showhidepage;
    if (typeof prev === 'function') window.showhidepage = function () { var r = prev.apply(this, arguments); ensure(); setTimeout(onShow, 0); return r; };
    new MutationObserver(function () {
        if (!allowed() || !$('main.plhome .plh-body').length) return;
        if (!$('main.plhome .plh-rf').length) { if ($('main.plhome .plh-stats').length) homeCard(); return; }
        var $c = $('main.plhome .plh-cal[data-cal="check"]').first(), $w = $('main.plhome .plh-rfpair');
        if ($c.length ? !$c.parent().is('.plh-rfpair') || $w.find('.plh-pair').length || $w.length > 1 : $w.length) pairUp();   // จัดใหม่เฉพาะเมื่อแถวเพี้ยน (กันวน)
    })
        .observe(document.body, { childList: true, subtree: true });
    $(document).on('click', '.pl-tabbar [data-sheet], .plhome [data-sheet]', function () { setTimeout(function () { $('.pl-sheet-p [data-go=".refundflow"] i').attr('class', 'bi bi-cash-coin'); }, 0); });
    setInterval(function () { if (allowed() && tok() && !document.hidden && $('nav.navbar').is(':visible')) load(true); }, 120000);

    $(function () {
        hookLayout();
        ensure();
        var d = $(document);
        if (pushOk() && !DEMO && allowed()) {
            swReg().catch(function () {});
            navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.pushOpen) { open(); BUSY = false; load(true); } });
        }
        if (/[?&]rf=1/.test(location.search)) {   // แตะแจ้งเตือน (เปิดแอปใหม่) → เข้าเมนูคืนเงินประกัน
            try { history.replaceState(null, '', location.pathname); } catch (e) {}
            var tries = 0, iv = setInterval(function () { if (++tries > 60) return clearInterval(iv); if (allowed() && $('nav.navbar').is(':visible')) { clearInterval(iv); open(); } }, 500);
        }
        d.on('click', 'main.refundflow [data-push="on"]', function () { pushOn($(this)); });
        d.on('click', 'main.refundflow [data-push="off"]', function (e) { e.preventDefault(); pushOff(); });
        d.on('click', '[data-go-rf]', function (e) { e.preventDefault(); open(); });
        d.on('click', 'main.refundflow .rf-card', function () { CUR = $(this).data('rf'); VIEW = 'detail'; render(); window.scrollTo(0, 0); });
        d.on('click', 'main.refundflow .rf-back', function () { leaveOk(function () { VIEW = 'list'; render(); }); });
        d.on('click', 'main.refundflow .rf-reload', function () { leaveOk(function () { BUSY = false; if (VIEW === 'detail') render(); load(false); }); });
        d.on('input change', 'main.refundflow .rf-in', paintDirty);
        window.addEventListener('beforeunload', function (e) { if (finDirty()) { e.preventDefault(); e.returnValue = ''; } });
        d.on('keydown', 'main.refundflow .rf-pin', function (e) { if (e.key === 'Enter') $('main.refundflow .rf-pin-go').trigger('click'); });
        d.on('click', 'main.refundflow .rf-pin-go', function () {
            var pin = String($('main.refundflow .rf-pin').val() || '').replace(/\D/g, ''), $b = $(this);
            if (pin.length !== 6) { $('main.refundflow .rf-err').text('PIN 6 หลัก'); return; }
            $b.prop('disabled', true).text('กำลังตรวจ…');
            call('rfauth', { pin: pin, dev: localStorage.getItem('pl_dev') || 'x' }).then(function (r) {
                if (!r || r.status !== 'success') { $('main.refundflow .rf-err').text((r && r.message) || 'เข้าไม่สำเร็จ'); $b.prop('disabled', false).text('เข้าเมนู'); return; }
                saveTok(r);
                DATA = null; BUSY = false; render(); load(false);
            }).catch(function () { $('main.refundflow .rf-err').text('ติดต่อหลังบ้านไม่ได้'); $b.prop('disabled', false).text('เข้าเมนู'); });
        });
        d.on('click', 'main.refundflow [data-copy]', function () { var v = String($(this).data('copy')); copyText(v).then(function () { toast('คัดลอกแล้ว: ' + v); }); });
        d.on('change', 'main.refundflow .rf-dedon', function () { $('main.refundflow .rf-dedf').toggle(this.checked); $('main.refundflow .rf-calc').first().trigger('input'); });
        d.on('input', 'main.refundflow .rf-calc', function () {
            var v = formVals(), n = function (s) { var f = parseFloat(String(s || '').replace(/[,\s฿]/g, '')); return isNaN(f) ? 0 : f; };
            var r = n(v.refund) - (v.ded ? n(v.dedAmt) : 0);
            $('main.refundflow .rf-netv').text('฿' + money(Math.max(0, r))).css('color', r < 0 ? 'var(--pl-bad)' : '');
        });
        d.on('click', 'main.refundflow [data-act="save"], main.refundflow [data-act="check"]', function () {
            var x = find(CUR); if (!x) return;
            var v = formVals(), check = $(this).data('act') === 'check', $err = $(this).closest('.rf-box').find('.rf-err');
            if (v.ded && !v.dedReason) { $err.text('ติ๊กหักค่าประกันแล้ว ต้องใส่หมายเหตุที่หัก'); return; }
            act($(this), 'rfedit', { id: x.id, ver: x.ver, refund: v.refund, bank: v.bank, account: v.account, accName: v.accName, note: v.note, ded: v.ded, dedAmt: v.dedAmt, dedReason: v.dedReason, check: check ? '1' : '' },
                check ? 'ตรวจแล้ว — กลับไปหน้ารายการเพื่อส่งต่อทั้งหมด' : 'บันทึกแล้ว').then(function (ok) { if (ok && check) { VIEW = 'list'; } });
        });
        d.on('click', 'main.refundflow [data-sendall]', function () {
            var date = String($(this).data('sendall')), $btn = $(this), dd = (DATA.days || []).filter(function (x) { return x.date === date; })[0];
            if (!dd || !dd.ready) return;
            var go = function () { act($btn, 'rfsendall', { date: date }, 'ส่งต่อแล้ว — แจ้งหัวหน้าแม่บ้านตรวจ (แล้วผู้จัดการตรวจต่อ)'); };
            if (window.Swal) Swal.fire({ title: 'ส่งต่อทั้งหมด?', html: 'เช็กเอาต์ ' + esc(thDay(date)) + ' · ' + dd.pending + ' บ้าน<br>หัวหน้าแม่บ้านตรวจก่อน แล้วผู้จัดการตรวจต่อ', showCancelButton: true, confirmButtonText: 'ส่งต่อ', cancelButtonText: 'ยกเลิก' }).then(function (r) { if (r.isConfirmed) go(); });
            else if (confirm('ส่งต่อทั้งหมด ' + dd.pending + ' บ้าน?')) go();
        });
        d.on('click', 'main.refundflow [data-force]', function () {
            var date = String($(this).data('force')), $box = $(this).closest('.rf-box'), reason = String($box.find('.rf-force-reason').val() || '').trim();
            if (!reason) { $box.find('.rf-err').text('พิมพ์เหตุผลก่อน (แสดงในการ์ดกลุ่มทวงเงิน)'); return; }
            act($(this), 'rfsendall', { date: date, force: '1', reason: reason }, 'ส่งต่อแทนแล้ว — แจ้งหัวหน้าแม่บ้านตรวจ');
        });
        d.on('click', 'main.refundflow .rf-trow[data-rf]', function () { CUR = $(this).data('rf'); VIEW = 'detail'; render(); window.scrollTo(0, 0); });
        d.on('click', 'main.refundflow [data-act="mgr-all"]', function () {
            var list = DATA.items.filter(function (x) { return mine(x) && x.status === 'รอตรวจ'; }), $btn = $(this);
            var go = function () {
                $btn.prop('disabled', true);
                var i = 0, fail = [];
                (function next() {
                    if (i >= list.length) { $btn.prop('disabled', false); toast(fail.length ? 'ยืนยันไม่สำเร็จ: ' + fail.join(', ') : 'ยืนยันแล้ว ' + list.length + ' บ้าน', fail.length ? 'error' : 'success'); BUSY = false; load(true); return; }
                    var x = list[i++]; $btn.text('กำลังยืนยัน ' + x.house + ' (' + i + '/' + list.length + ')…');
                    call('rfreview', { id: x.id, ver: x.rver, result: 'ยืนยัน', reason: '' }).then(function (r) { if (!r || r.status !== 'success') fail.push(x.house + ' (' + ((r && r.message) || 'ไม่สำเร็จ') + ')'); next(); })
                        .catch(function () { fail.push(x.house); next(); });
                })();
            };
            var msg = list.map(function (x) { return x.house + ' ฿' + money(net(x)) + (x.deduct ? ' (หัก ' + money(x.deduct) + ')' : ''); }).join('<br>');
            if (window.Swal) Swal.fire({ title: 'ยืนยันทั้งหมด ' + list.length + ' บ้าน?', html: msg, showCancelButton: true, confirmButtonText: 'ยืนยันทั้งหมด', cancelButtonText: 'ยกเลิก' }).then(function (r) { if (r.isConfirmed) go(); });
            else if (confirm('ยืนยันทั้งหมด ' + list.length + ' บ้าน?')) go();
        });
        d.on('click', 'main.refundflow [data-act="mgr-ok"], main.refundflow [data-act="mgr-no"]', function () {
            var x = find(CUR); if (!x) return;
            var no = $(this).data('act') === 'mgr-no', reason = String($(this).closest('.rf-box').find('.rf-reason').val() || '').trim();
            if (no && !reason) { $(this).closest('.rf-box').find('.rf-err').text('ไม่ยืนยัน ต้องพิมพ์เหตุผล'); return; }
            act($(this), 'rfreview', { id: x.id, ver: x.rver, result: no ? 'ไม่ยืนยัน' : 'ยืนยัน', reason: reason }, no ? 'ส่งกลับแอดมินแล้ว' : 'ยืนยันแล้ว');
        });
        d.on('click', 'main.refundflow [data-proxy]', function () {
            var x = find(CUR); if (!x) return;
            var reason = String($(this).closest('.rf-box').find('.rf-proxy-reason').val() || '').trim();
            if (!reason) { $(this).closest('.rf-box').find('.rf-err').text('พิมพ์เหตุผลก่อน (เช่น ปรางลาวันนี้)'); return; }
            act($(this), 'rfoverride', { id: x.id, ver: x.ver, step: $(this).data('proxy'), reason: reason }, 'อนุมัติแทนแล้ว');
        });
        d.on('change', 'main.refundflow .rf-file', function () {
            var f = this.files && this.files[0], x = find(CUR); if (!f || !x) return;
            shrink(f).then(function (data) { SLIP[x.id] = data; render(); }).catch(function (e) { toast(e.message, 'error'); });
        });
        d.on('click', 'main.refundflow [data-act="pay"]', function () {
            var x = find(CUR); if (!x || !SLIP[x.id]) return;
            var $btn = $(this);
            var acct = String($('main.refundflow .rf-acct').val() || ''), pd = String($('main.refundflow .rf-pdate').val() || '');
            if (!acct) { $btn.closest('.rf-box').find('.rf-err').text('เลือกบัญชีที่ใช้โอนคืน'); return; }
            $btn.closest('.rf-box').find('.rf-err').text('');
            var $box = $btn.closest('.rf-box'), txt = $btn.text();
            $box.find('button').prop('disabled', true); $btn.text('กำลังส่ง + Check Out… (20–30 วิ)');
            call('rfpay', { id: x.id, ver: x.ver, slip: SLIP[x.id], acct: acct, paydate: pd }).then(function (r) {
                if (!r || r.status !== 'success') { $box.find('.rf-err').text((r && r.message) || 'ไม่สำเร็จ'); $box.find('button').prop('disabled', false); $btn.text(txt); return; }
                delete SLIP[x.id]; PAY = {};
                var co = String(r.co || ''), auto = /^อัตโนมัติ/.test(co);
                if (window.Swal) Swal.fire({ icon: auto ? 'success' : 'info', title: 'ส่งสลิปเข้ากลุ่มทวงเงินแล้ว', html: auto ? 'Check Out ในระบบจองให้อัตโนมัติแล้ว<br><small>' + esc(co) + '</small>' : 'ยังไม่ Check Out อัตโนมัติ — เตรียมข้อมูล+สลิปรอการเงินกดเอง<br><small>' + esc(co) + '</small>' });
                else toast('ส่งแล้ว · ' + co);
                BUSY = false; load(true);
            }).catch(function () { $box.find('.rf-err').text('ติดต่อหลังบ้านไม่ได้ — โหลดหน้าใหม่ดูสถานะก่อนกดซ้ำ'); $box.find('button').prop('disabled', false); $btn.text(txt); });
        });
        d.on('change', 'main.refundflow .rf-acct', function () { PAY.acct = this.value; });
        d.on('change', 'main.refundflow .rf-pdate', function () { PAY.date = this.value; });
        d.on('click', 'main.refundflow [data-act="coform"]', function () {
            var x = find(CUR); if (!x || !x.bookingId) return;
            $('.idlists').text(x.bookingId); $('#disval').val(String(x.refund || ''));
            $('.backhome').data('target', '.checkout');
            showhidepage('.withdrawal,nav');
            fillCo(x); window.scrollTo(0, 0);
        });
        // กด Check Out ที่การ์ดใบจองเอง → ถ้าใบนี้มีรายการคืนเงินประกันที่รอแอดมิน = เติมให้
        // script.js ปุ่ม .checkoutstatus เรียก stopPropagation → ดักแบบ capture แล้วรอให้ handler เดิมทำงานก่อน
        document.addEventListener('click', function (e) {
            if (!e.target.closest || !e.target.closest('.checkoutstatus')) return;
            $('#withdrawal .rf-coinfo, #withdrawal .rf-coslip').remove();
            setTimeout(function () { var x = coItem($.trim($('.idlists').first().text())); if (x) fillCo(x); }, 0);
        }, true);
        d.on('click', '#pay_1111, #pay_2222', function () { $('#withdrawal .rf-coslip').remove(); });
        d.on('click', '#withdrawal .backhome', function () { $('#withdrawal .rf-coinfo, #withdrawal .rf-coslip').remove(); });
    });
})();
