/* larkcal.js (ของเรา, 10 ธ.ค. 2569) — กล่อง "ปฏิทิน Lark" ในฟอร์มบ้านในเครือ (#formpoolvilla) ใต้กล่องลงตารางนายหน้า
 * แอดมินกำหนดเองครั้งเดียวตอนกรอกใบจอง: หัวข้อนัดหมาย (ไอคอน 💵 🐷 ฯลฯ + ชื่อบ้าน) · โน้ต · ไฟล์แนบ (ใบกำกับภาษี ฯลฯ)
 * สีตามบ้าน + รูปใบจอง + รายละเอียดลูกค้า/ยอด = หลังบ้านใส่ให้ (backend larkcal.js)
 * ส่งผ่านการห่อ savepool: lk_enabled · lk_title · lk_note · lk_files (JSON base64) · lk_remove (JSON id ไฟล์เดิมที่ลบ)
 * ช่องทุกช่องไม่มี id (ไม่เข้า getFormData/checkvalue) · ถอด = ลบ script ใน index.html
 */
(function () {
    var HOUSES = [ // ต้องตรงกับ backend LKC_.HOUSES (SunSea2 = Sunrise มาก่อน)
        { re: /sun\s*sea\s*2|sun\s*rise|surise/i, name: 'Sunrise', color: '#d136d1' },
        { re: /pailay|ไปเล/i, name: 'Pailay', color: '#14c0ff' },
        { re: /view\s*lay|วิวเล/i, name: 'Viewlay', color: '#34c724' },
        { re: /sea\s*ti/i, name: 'SeaTime', color: '#ff8800' },
        { re: /sun\s*sea/i, name: 'SunSea', color: '#ffc60a' },
        { re: /bubble/i, name: 'Bubble Sea', color: '#f76964' }
    ];
    var ICONS = [['💵', 'ขอใบกำกับภาษี/บิล'], ['🐷', 'อาหารเช้า'], ['⚠️', 'ระวัง/ข้อสังเกต'], ['💐', 'ลูกค้าเก่า'], ['🎂', 'วันเกิด']];
    var MAX_MB = 15;
    var st = { touched: false, uid: '', had: false, files: [], remove: [], loading: '' };

    var BOX = '' +
        '<fieldset class="border rounded p-4 mb-4 me-1 ms-1 shadow-sm row lkc-box">' +
        '  <legend class="float-none w-auto px-3">ปฏิทิน Lark</legend>' +
        '  <div class="col-12 mb-2 d-flex align-items-center gap-2">' +
        '    <div class="form-check form-switch m-0"><input class="form-check-input lkc-on" type="checkbox" role="switch" checked></div>' +
        '    <span class="lkc-on-label">ให้ระบบลงปฏิทิน Booking 1 อัตโนมัติ</span>' +
        '  </div>' +
        '  <div class="lkc-body">' +
        '    <div class="col-12 mb-1 d-flex flex-wrap gap-1 lkc-icons"></div>' +
        '    <div class="col-12 mb-2">' +
        '      <div class="input-group">' +
        '        <span class="input-group-text lkc-dot" title="สีนัดหมาย (ตามบ้าน)">●</span>' +
        '        <div class="form-floating flex-grow-1">' +
        '          <input class="form-control lkc-title" type="text" placeholder="หัวข้อนัดหมาย" maxlength="120">' +
        '          <label>หัวข้อนัดหมาย (ต้องมีชื่อบ้าน)</label>' +
        '        </div>' +
        '      </div>' +
        '    </div>' +
        '    <div class="col-12 mb-2">' +
        '      <div class="form-floating">' +
        '        <textarea class="form-control lkc-note" placeholder="โน้ต" style="height:96px"></textarea>' +
        '        <label>โน้ตในปฏิทิน</label>' +
        '      </div>' +
        '      <div class="small text-muted mt-1">เช่น ขอใบกำกับภาษี · แถมข้าวต้ม 20 ท่าน 08:00 น. · เปิด 4 ห้องนอน (ปิดห้อง 3) · ขึ้นบรรทัดใหม่ได้</div>' +
        '    </div>' +
        '    <div class="col-12 mb-1">' +
        '      <label class="form-label small mb-1">แนบไฟล์ในนัดหมาย (ไม่บังคับ · PDF/รูป หลายไฟล์ได้ รวมไม่เกิน ' + MAX_MB + ' MB)</label>' +
        '      <input class="form-control lkc-files" type="file" multiple accept="application/pdf,image/*">' +
        '      <div class="lkc-old small mt-1"></div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="col-12 small text-muted mt-1 lkc-hint"></div>' +
        '</fieldset>';

    function $b() { return $('#formpoolvilla .lkc-box'); }
    function houseText() { return String($('#textedit').text() || $('#formpoolvilla legend.textedit').first().text() || '').trim(); }
    function house() { var t = houseText(); for (var i = 0; i < HOUSES.length; i++) if (HOUSES[i].re.test(t)) return HOUSES[i]; return null; }
    function on() { return $b().find('.lkc-on').prop('checked'); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function hint() {
        var h = house(), $h = $b().find('.lkc-hint');
        if (!on()) {
            $h.text(st.uid && !st.had
                ? 'ใบนี้ระบบยังไม่เคยลงปฏิทิน (อาจลงมือไว้) — เปิดสวิตช์ถ้าต้องการให้ระบบลงใหม่ แล้วลบนัดหมายเดิมในปฏิทินเอง'
                : (st.had ? 'ปิดแล้ว: บันทึกแล้วระบบจะลบนัดหมายที่ลงไว้ออกจากปฏิทิน' : 'ปิดอยู่: ระบบจะไม่ลงปฏิทิน (ต้องลงเอง)'));
            return;
        }
        $h.text((st.had ? 'แก้ไขใบจอง = ระบบลบนัดหมายเดิมแล้วลงใหม่ตามข้อมูลล่าสุด · ' : '') +
            'ระบบใส่สีบ้าน ' + (h ? h.name : '') + ' + รูปใบจอง + ชื่อลูกค้า/เบอร์/ยอด/ลิงก์ PDF ให้เอง ลงทุกคืน 14:00–23:30');
    }
    function paint() {
        var h = house(), $box = $b();
        $box.find('.lkc-dot').css('color', h ? h.color : '#999');
        $box.find('.lkc-body').toggle(on());
        if (on() && !st.touched && h && !$box.find('.lkc-title').val()) $box.find('.lkc-title').val(h.name);
        var $o = $box.find('.lkc-old').empty();
        st.files.forEach(function (f) {
            var gone = st.remove.indexOf(f.id) >= 0;
            $o.append('<div class="d-flex align-items-center gap-2"><span style="' + (gone ? 'text-decoration:line-through;color:#999' : '') + '">📎 ' + esc(f.name) +
                '</span><a href="#" class="lkc-rm" data-id="' + esc(f.id) + '">' + (gone ? 'เอาคืน' : 'ลบ') + '</a></div>');
        });
        if (st.loading) $o.append('<div class="text-muted">' + esc(st.loading) + '</div>');
        hint();
    }
    function reset() {
        st = { touched: false, uid: '', had: false, files: [], remove: [], loading: '' };
        var $box = $b();
        $box.find('.lkc-on').prop('checked', true);
        $box.find('.lkc-title,.lkc-note,.lkc-files').val('');
        paint();
    }
    function load(uid) {
        st.uid = uid; st.loading = 'กำลังโหลดข้อมูลปฏิทินเดิม…';
        $b().find('.lkc-on').prop('checked', false);
        paint();
        fetch(scriptUrl, { method: 'POST', body: new URLSearchParams({ opt: 'getlarkcal', uid: uid }) })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (String($('#houseedit').text()).trim() !== uid) return;
                var d = (res && res.data) || {};
                st.loading = ''; st.had = !!d.has; st.files = d.files || [];
                var $box = $b();
                if (d.title) { $box.find('.lkc-title').val(d.title); st.touched = true; }
                if (d.note) $box.find('.lkc-note').val(d.note);
                $box.find('.lkc-on').prop('checked', !!d.has);
                paint();
            })
            .catch(function () { st.loading = 'โหลดข้อมูลปฏิทินเดิมไม่ได้ (บันทึกได้ตามปกติ)'; paint(); });
    }

    function validate() {
        if (!$b().length || !$b().is(':visible') || !on()) return '';
        var h = house(), t = String($b().find('.lkc-title').val() || '').trim();
        if (st.loading && st.uid) return 'รอโหลดข้อมูลปฏิทิน Lark เดิมสักครู่';
        if (!t) return 'กรุณาใส่หัวข้อนัดหมายในกล่อง "ปฏิทิน Lark"';
        if (h && !h.re.test(t)) return 'หัวข้อนัดหมายต้องมีชื่อบ้าน "' + h.name + '" (ระบบตรวจปฏิทินอ่านชื่อบ้านจากหัวข้อ)';
        var size = 0, fl = $b().find('.lkc-files')[0].files || [];
        for (var i = 0; i < fl.length; i++) size += fl[i].size;
        if (size > MAX_MB * 1024 * 1024) return 'ไฟล์แนบปฏิทินรวมเกิน ' + MAX_MB + ' MB';
        return '';
    }
    function readFiles() {
        var fl = Array.prototype.slice.call(($b().find('.lkc-files')[0] || {}).files || []);
        return Promise.all(fl.map(function (f) {
            return new Promise(function (ok, bad) {
                var r = new FileReader();
                r.onload = function () { ok({ name: f.name, type: f.type || 'application/octet-stream', data: String(r.result).replace(/^data:[^,]*,/, '') }); };
                r.onerror = function () { bad(new Error('อ่านไฟล์ ' + f.name + ' ไม่ได้')); };
                r.readAsDataURL(f);
            });
        }));
    }
    function payload(files) {
        if (!$b().length) return {};
        if (!on()) return { lk_enabled: '0' };
        return { lk_enabled: '1', lk_title: String($b().find('.lkc-title').val() || '').trim(), lk_note: String($b().find('.lkc-note').val() || '').trim(),
            lk_files: JSON.stringify(files || []), lk_remove: JSON.stringify(st.remove) };
    }

    function inject() {
        if ($b().length) return true;
        var $cal = $('#formpoolvilla .cal-box').first();
        if (!$cal.length) return false;
        $(BOX).insertAfter($cal);
        var $i = $b().find('.lkc-icons');
        ICONS.forEach(function (x) { $i.append('<button type="button" class="btn btn-sm btn-outline-secondary lkc-ic" data-ic="' + x[0] + '">' + x[0] + ' ' + x[1] + '</button>'); });
        reset();
        return true;
    }

    $(document).ready(function () {
        var tries = 0;
        (function wait() { if (!inject() && ++tries < 40) setTimeout(wait, 250); })();

        $(document).on('change', '.lkc-box .lkc-on', paint);
        $(document).on('input', '.lkc-box .lkc-title', function () { st.touched = true; });
        $(document).on('click', '.lkc-box .lkc-ic', function () {
            var $t = $b().find('.lkc-title'), ic = $(this).data('ic');
            $t.val(ic + String($t.val() || '').replace(/^\s+/, '')); st.touched = true; $t.focus();
        });
        $(document).on('click', '.lkc-box .lkc-rm', function (e) {
            e.preventDefault();
            var id = String($(this).data('id')), i = st.remove.indexOf(id);
            if (i >= 0) st.remove.splice(i, 1); else st.remove.push(id);
            paint();
        });

        document.addEventListener('click', function (e) {
            var btn = e.target.closest && e.target.closest('.savepool');
            if (!btn) return;
            var err = validate();
            if (err) { e.preventDefault(); e.stopImmediatePropagation(); Swal.fire({ icon: 'warning', title: err, confirmButtonText: 'ตกลง' }); }
        }, true);

        var orig = window.savepool;
        if (typeof orig === 'function') window.savepool = function (itemData) {
            var self = this;
            if (!$b().length || !on()) return orig.call(self, Object.assign({}, itemData, payload([])));
            readFiles().then(function (files) { orig.call(self, Object.assign({}, itemData, payload(files))); })
                .catch(function (err) { Swal.fire({ icon: 'error', title: err.message, confirmButtonText: 'ตกลง' }); });
        };

        // บ้านเปลี่ยน (คลิกการ์ดบ้าน/เปลี่ยนบ้าน) → สี + หัวข้อเริ่มต้น
        var te = document.getElementById('textedit');
        if (te) new MutationObserver(function () {
            var h = house(), $t = $b().find('.lkc-title');
            if (h && st.touched) { // หัวข้อพิมพ์เองแล้ว แต่ชื่อบ้านเดิม → เปลี่ยนชื่อบ้านในหัวข้อ
                var t = String($t.val() || '');
                if (!h.re.test(t)) { var o = HOUSES.filter(function (x) { return x !== h && x.re.test(t); })[0]; if (o) $t.val(t.replace(o.re, h.name)); }
            } else if (h) $t.val(h.name);
            paint();
        }).observe(te, { childList: true, characterData: true, subtree: true });

        // แก้ไขใบจอง → ดึงหัวข้อ/โน้ต/ไฟล์เดิม · ใบใหม่ → ค่าเริ่มต้น
        var he = document.getElementById('houseedit');
        if (he) new MutationObserver(function () {
            var uid = String(he.textContent || '').trim();
            reset();
            if (uid) load(uid);
        }).observe(he, { childList: true, characterData: true, subtree: true });
        $(document).on('click', '.navigate-button[data-target=".listpoolvilla"]', function () { if (!String($('#houseedit').text()).trim()) reset(); });
        $(document).on('click', '.card-row', function () { if (!String($('#houseedit').text()).trim()) reset(); }); // เริ่มใบใหม่ = ค่าเริ่มต้น
    });
})();
