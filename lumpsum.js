/* ราคาเหมา (22 ธ.ค. 2569) — ทางเลือกในกล่อง "ราคาต่อคืน" ของฟอร์มลงบันทึกการจอง (#formpoolvilla)
 *
 * - สวิตช์ "ราคาเหมา (ไม่แยกราคาต่อคืน)" + ช่อง "ราคาเหมารวม" (ไม่มี id → getFormData/checkvalue/removeinvalid ไม่แตะ)
 * - เปิดแล้ว: ซ่อนช่องคืนที่ 1..n ของ script.js แต่ยังเติมค่าให้ (หารเท่า เศษไปคืนสุดท้าย) → ยอดรวม/ชีท/ค่าคอม/แม่บ้านทำงานเดิม
 * - ห่อ savepool ส่ง lump_enabled / lump_total → หลังบ้าน lumpsum.js เก็บแท็บ "ราคาเหมา" → PDF ราคา/ต่อคืน = "50,000/2 คืน"
 * - เปิดแก้ไขใบจอง (#houseedit มี UID) → opt=getlump ดึงสถานะเดิม · ใบใหม่ → ปิดสวิตช์
 * - ถอด = ลบ <script src="lumpsum.js"> ใน index.html
 */
(function () {
    'use strict';
    var BOX =
        '<div class="col-12 mb-2 lump-box">' +
        '  <div class="form-check form-switch mb-1">' +
        '    <input class="form-check-input lump-on" type="checkbox" role="switch">' +
        '    <label class="form-check-label">ราคาเหมา (ไม่แยกราคาต่อคืน)</label></div>' +
        '  <div class="lump-fields" style="display:none">' +
        '    <div class="form-floating mb-1"><input class="form-control lump-total" type="text" inputmode="decimal" placeholder="ราคาเหมารวม"><label>ราคาเหมารวมทุกคืน (บาท)</label></div>' +
        '    <div class="small text-muted lump-note"></div>' +
        '  </div>' +
        '</div>';

    var $box, busy = false;
    function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(n) ? 0 : n; }
    function fmt(n) { return Number(n).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,'); }
    function money(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
    function on() { return !!($box && $box.find('.lump-on').is(':checked')); }
    function $nights() { return $('#formpoolvilla .nights .night-input'); }

    // หารราคาเหมาลงช่องคืนที่ 1..n (บาทเต็ม · เศษไปคืนสุดท้าย) แล้วให้ script.js คำนวณยอดรวมใหม่
    function spread() {
        if (!on() || busy) return;
        var $n = $nights(), n = $n.length, total = num($box.find('.lump-total').val());
        $box.find('.lump-note').text(n ? (total > 0 ? 'พัก ' + n + ' คืน · ใบจองแสดง "' + money(total) + '/' + n + ' คืน"' : '') : 'เลือกวันเข้า–ออกก่อน');
        if (!n) return;
        var per = Math.floor(total / n), last = Math.round((total - per * (n - 1)) * 100) / 100;
        busy = true;
        try {
            $n.each(function (i) { this.value = total > 0 ? fmt(i === n - 1 ? last : per) : ''; });
            $n.first().trigger('input');
        } finally { busy = false; }
    }
    function show() {
        var o = on();
        $box.find('.lump-fields').toggle(o);
        $('#formpoolvilla .nights').toggle(!o);
        if (o) {
            if (!num($box.find('.lump-total').val())) { // เปิดครั้งแรก: ตั้งต้นจากผลรวมราคาต่อคืนที่กรอกไว้
                var s = 0; $nights().each(function () { s += num(this.value); });
                if (s > 0) $box.find('.lump-total').val(money(s));
            }
            spread();
        }
    }
    function reset() {
        if (!$box) return;
        $box.find('.lump-on').prop('checked', false);
        $box.find('.lump-total').val('');
        $box.find('.lump-note').text('');
        $box.find('.lump-fields').hide();
        $('#formpoolvilla .nights').show();
    }
    function load(uid) {
        if (typeof scriptUrl === 'undefined' || !uid) return;
        fetch(scriptUrl, { method: 'POST', body: new URLSearchParams({ opt: 'getlump', uid: uid }) })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (!res || res.status !== 'success' || !res.data || String($('#houseedit').text()).trim() !== uid) return;
                $box.find('.lump-on').prop('checked', true);
                var s = 0; $nights().each(function () { s += num(this.value); });
                $box.find('.lump-total').val(money(s > 0 ? s : res.data.total)); // ยอดจริงในใบ = ผลรวมคืน
                show();
            })
            .catch(function () { });
    }

    $(document).ready(function () {
        var $nightsBox = $('#formpoolvilla .nights');
        if (!$nightsBox.length) return;
        $box = $(BOX).insertBefore($nightsBox);
        $box.on('change', '.lump-on', show);
        $box.on('input', '.lump-total', spread);
        $box.on('change', '.lump-total', function () { var v = num(this.value); if (v > 0) this.value = money(v); });
        // จำนวนคืนเปลี่ยน → script.js สร้างช่องคืนใหม่ → หารใหม่
        new MutationObserver(function () { if (on()) setTimeout(spread, 0); }).observe($nightsBox[0], { childList: true });

        // ตรวจก่อนบันทึก (capture ทำงานก่อน handler jQuery ของปุ่ม)
        document.addEventListener('click', function (e) {
            var btn = e.target.closest && e.target.closest('.savepool');
            if (!btn || !on()) return;
            if (!(num($box.find('.lump-total').val()) > 0)) {
                e.preventDefault(); e.stopImmediatePropagation();
                Swal.fire({ icon: 'warning', title: 'กรุณาใส่ราคาเหมารวม', confirmButtonText: 'ตกลง' });
            }
        }, true);

        var orig = window.savepool;
        if (typeof orig === 'function') window.savepool = function (itemData) {
            var o = on(), s = 0;
            if (o) $nights().each(function () { s += num(this.value); });
            return orig.call(this, Object.assign({}, itemData, { lump_enabled: o ? '1' : '0', lump_total: o ? String(s) : '' }));
        };

        var he = document.getElementById('houseedit');
        if (he) new MutationObserver(function () {
            var uid = String(he.textContent || '').trim();
            reset();
            if (uid) setTimeout(function () { load(uid); }, 300); // รอ script.js เติมราคาต่อคืนเดิมก่อน
        }).observe(he, { childList: true, characterData: true, subtree: true });
        $(document).on('click', '.navigate-button[data-target=".listpoolvilla"], .card-row', reset);
    });
})();
