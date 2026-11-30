/* expense.js — เมนู "รายจ่าย / ค่าแรง" (ระบบงานแอดมิน ../pailay-admin) · ของเรา · 30 พ.ย. 2569
 * เปิดระบบแอดมินเต็มจอซ้อนในเว็บจอง: กรอบ iframe → /expense/ (vercel.json rewrite → pailay-admin-web.vercel.app = โดเมนเดียวกัน)
 * - ล็อกอินครั้งเดียว: เข้าเว็บจองด้วย PIN สำเร็จ → ใช้ PIN เดียวกันล็อกอินระบบแอดมินเบื้องหลัง (ถ้า PIN สองระบบตรงกัน)
 *   ไม่ตรง/เข้าด้วยชื่อผู้ใช้ → ถาม PIN แอดมินในกรอบเหมือนเดิม · token แอดมินอยู่ 7 วันนับจากครั้งล่าสุดที่เปิด
 *   PIN ส่งตรงไปหลังบ้านแอดมินเท่านั้น ไม่เก็บไว้ ไม่ผ่านหลังบ้านระบบจอง
 * - ปุ่ม ✕ = ซ่อนกรอบ ไม่ปิดทิ้ง → รายการที่กำลังบันทึกเบื้องหลังทำต่อจนเสร็จ เปิดกลับมาอยู่หน้าเดิม
 * - ไม่ผ่าน showhidepage/getdata ของ script.js (หน้าเว็บจองที่เปิดอยู่ไม่ถูกซ่อน ไม่โหลดข้อมูลใหม่)
 * - ปุ่มย้อนของเครื่อง: ย้อนในหน้าแอดมินก่อน สุดหน้าแรกแล้วจึงปิดกรอบ (ไม่หลุดออกจากเว็บจอง)
 * ถอด = ลบ <script src="expense.js"> ใน index.html (+ vercel.json ถ้าไม่ใช้แล้ว) */
(function () {
    'use strict';
    if (!window.jQuery) return;
    var $ = window.jQuery, T = '.plexpense', SRC = '/expense/', $box = null, frame = null;

    var CSS = '#plExpense{position:fixed;inset:0;z-index:2000;display:none;flex-direction:column;background:var(--pl-bg,#f3f8fd)}' +
        '#plExpense.show{display:flex}' +
        '#plExpense .pe-bar{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 6px) 8px 6px 14px;background:var(--pl-navy,#0a3a68);color:#fff}' +
        '#plExpense .pe-bar b{flex:1;font-weight:600}' +
        '#plExpense .pe-x{width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-size:20px;line-height:1}' +
        '#plExpense iframe{flex:1;width:100%;border:0;background:#fff}';

    function pending() { try { return (frame && frame.contentWindow && frame.contentWindow.adminPending) ? frame.contentWindow.adminPending() : 0; } catch (e) { return 0; } }
    function isOpen() { return !!($box && $box.hasClass('show')); }

    function build() {
        if ($box) return;
        $('<style>').text(CSS).appendTo('head');
        $box = $('<div id="plExpense" role="dialog" aria-modal="true" aria-label="รายจ่าย / ค่าแรง"><div class="pe-bar"><b>รายจ่าย / ค่าแรง</b><button type="button" class="pe-x" aria-label="ปิด กลับเว็บจอง">✕</button></div></div>').appendTo('body');
        $box.on('click', '.pe-x', hide);
    }
    function open() {
        build();
        if (!frame) { // สร้างครั้งแรกตอนกดเมนู (ไม่โหลดล่วงหน้า) แล้วเก็บไว้ตลอด
            frame = document.createElement('iframe');
            frame.src = SRC; frame.title = 'ระบบงานแอดมิน — รายจ่าย / ค่าแรง';
            frame.setAttribute('allow', 'camera');
            $box[0].appendChild(frame);
        }
        $box.addClass('show');
        document.body.style.overflow = 'hidden';
        // ดัน history 1 ขั้น ให้ปุ่มย้อนของเครื่องปิดกรอบแทนการออกจากเว็บจอง (เปิดซ้ำไม่ดันเพิ่ม)
        if (!(history.state && history.state.plexp)) { try { history.pushState({ plexp: 1 }, ''); } catch (e) { } }
        var c = document.querySelector('.navbar-collapse.show');
        if (c && window.bootstrap) bootstrap.Collapse.getOrCreateInstance(c).hide();
        if ($('.pl-sheet').length) $('.pl-sheet').removeClass('show');
    }
    function hide() {
        if (!isOpen()) return;
        var n = pending();
        $box.removeClass('show');
        document.body.style.overflow = '';
        if (n && window.Swal) Swal.fire({ icon: 'info', title: 'ยังบันทึกไม่เสร็จ ' + n + ' รายการ', text: 'ระบบบันทึกต่อเบื้องหลังได้ — อย่าปิดหรือรีเฟรชหน้าเว็บจนกว่าจะเสร็จ ดูสถานะได้ที่เมนู รายจ่าย / ค่าแรง', confirmButtonText: 'เข้าใจแล้ว' });
    }

    /* ---------- ล็อกอินครั้งเดียว ---------- */
    // ui.js ส่ง opt=loginpin ผ่าน fetch → ดักผลตรงนี้ (ไม่แก้ ui.js) · สำเร็จแล้วค่อยลอง PIN เดียวกันกับระบบแอดมิน
    var SKIP = 'adm_sso_skip'; // PIN ไม่ตรงกัน → ไม่ลองซ้ำจนกว่าจะออกจากระบบเว็บจอง (ไม่ให้นับผิดสะสมจนโดนล็อก)
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
    function adminTokenOk() { // token ของระบบแอดมิน (คีย์ tok) ยังไม่หมดอายุ
        var t = lsGet('tok'); if (!t) return false;
        try { var p = JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return p.x * 1000 > Date.now() + 60000; } catch (e) { return false; }
    }
    function adminApi() { // ลิงก์หลังบ้านแอดมินจาก config.js ของระบบแอดมินเอง (ที่เดียว ไม่ซ้ำ)
        return fetch(SRC + 'config.js', { cache: 'no-store' }).then(function (r) { return r.text(); })
            .then(function (s) { var m = /ADMIN_API\s*=\s*'([^']+)'/.exec(s); if (!m) throw new Error('no ADMIN_API'); return m[1]; });
    }
    function adminSso(pin) {
        if (adminTokenOk() || lsGet(SKIP)) return;
        var dev = lsGet('dev'); if (!dev) { dev = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); lsSet('dev', dev); }
        adminApi().then(function (url) {
            return fetchRaw(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'api', fn: 'apiLogin', args: [pin, dev] }) });
        }).then(function (r) { return r.json(); }).then(function (res) {
            if (res && res.ok && res.data && res.data.token) {
                lsSet('tok', res.data.token);
                if (frame && !pending()) try { frame.contentWindow.location.reload(); } catch (e) { } // กรอบเปิดค้างหน้าใส่ PIN อยู่ → โหลดใหม่ให้เข้าเลย
            } else if (res && res.code === 'BAD_PIN') lsSet(SKIP, '1');
        }).catch(function () { });
    }
    var fetchRaw = window.fetch.bind(window);
    window.fetch = function (url, opts) {
        var p = fetchRaw.apply(window, arguments);
        try {
            var b = opts && opts.body;
            if (b && typeof b.get === 'function' && b.get('opt') === 'loginpin') {
                var pin = String(b.get('pin') || '');
                p.then(function (r) { return r.clone().json(); }).then(function (res) { if (res && res.status === 'success') adminSso(pin); }).catch(function () { });
            }
        } catch (e) { }
        return p;
    };

    // ปุ่มย้อนของเครื่อง: ขั้นของหน้าแอดมิน (ในกรอบ) ย้อนก่อน → ถึงขั้นที่ดันไว้ = ปิดกรอบ
    window.addEventListener('popstate', function () { if (isOpen()) hide(); });
    // ออกจากเว็บจอง/รีเฟรชขณะยังบันทึกไม่เสร็จ → เบราว์เซอร์ถามยืนยัน
    window.addEventListener('beforeunload', function (e) { if (pending()) { e.preventDefault(); e.returnValue = ''; return ''; } });

    /* ---------- เมนู ---------- */
    function ensure() {
        var $ul = $('nav.navbar .navbar-nav').first();
        if (!$ul.length || $ul.find('[data-target="' + T + '"]').length) return;
        // class navigate-button = ให้ขึ้นในแผ่น "เมนูทั้งหมด" ของมือถือ (ui.js) · คลิกถูกดักก่อนถึง script.js (ดูด้านล่าง)
        var $li = $('<li class="nav-item"><a class="nav-link navigate-button" href="#" data-target="' + T + '"><i class="bi bi-wallet2 pl-ni"></i>รายจ่าย / ค่าแรง</a></li>');
        var $pos = $ul.find('[data-target=".posorders"]').closest('li');
        if ($pos.length) $pos.after($li); else $ul.append($li);
    }
    // คลิกจากแถบเมนู: ดักแบบ capture ก่อน handler .navigate-button ของ script.js (ซึ่งจะซ่อนหน้าปัจจุบัน + getdata)
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('[data-target="' + T + '"]');
        if (!a) return;
        e.preventDefault(); e.stopPropagation();
        open();
    }, true);
    // ปุ่มในแผ่นเมนูมือถือ (ui.js go → jQuery trigger → script.js → showhidepage) → เปิดกรอบแทนการสลับหน้า
    var prev = window.showhidepage;
    if (typeof prev === 'function') {
        window.showhidepage = function (sel) {
            if (/\.plexpense\b/.test(String(sel))) { open(); return; }
            return prev.apply(this, arguments);
        };
    }
    // ไอคอนในแผ่นเมนูมือถือ (ui.js ไม่รู้จัก .plexpense → แสดงจุด)
    document.addEventListener('click', function (e) {
        if (!(e.target.closest && e.target.closest('[data-sheet="menu"]'))) return;
        setTimeout(function () { $('.pl-sheet-p button[data-go="' + T + '"] i').attr('class', 'bi bi-wallet2'); }, 0);
    });
    $(function () { ensure(); new MutationObserver(ensure).observe(document.body, { childList: true, subtree: false }); });
})();
