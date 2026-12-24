/* Free VIP (24 ธ.ค. 2569) — ไม่แก้ script.js · แบบเดียวกับ walkin.js / lumpsum.js
 *
 * ฟอร์มลงบันทึกการจอง (บ้านในเครือ): สวิตช์ "Free VIP (ไม่มีค่าใช้จ่ายใดๆ)" เหนือกล่องราคาต่อคืน
 *  - เปิด: ราคาต่อคืน/ค่าประกัน = 0 (ช่องล็อก) · ซ่อนช่องทางชำระเงิน/มัดจำ · ไม่ต้องกรอกค่าคอม
 *  - บันทึก: ห่อ window.savepool บังคับยอดทุกช่อง = 0 และรายรับ 1 แถว ช่องทาง "Free VIP (ไม่มีค่าใช้จ่าย)" ยอด 0 ไม่แบ่งมัดจำ
 *    ตารางนายหน้า/ปฏิทิน Lark/PDF ออกตามปกติ (PDF หัว "BOOKING CONFIRMATION · FREE VIP")
 *  - commission.js ถาม window.pailayFreeVip() → ข้ามการตรวจ/ส่งค่าคอม (comm_enabled=0)
 *  - เปิดแก้ไขใบเดิม → opt=getfreevip ดึงสถานะ
 */
(function () {
    'use strict';
    var MARK = 'Free VIP (ไม่มีค่าใช้จ่าย)';
    var ZERO = ['totalroom', 'totalfood', 'totalbed', 'totalanimal', 'totalhouse', 'totalall', 'overdue'];
    var BOX =
        '<div class="col-12 mb-2 fvip-box">' +
        '  <div class="form-check form-switch mb-1">' +
        '    <input class="form-check-input fvip-on" type="checkbox" role="switch">' +
        '    <label class="form-check-label fw-semibold">Free VIP (ไม่มีค่าใช้จ่ายใดๆ)</label></div>' +
        '  <div class="small text-muted fvip-note" style="display:none">ราคา/มัดจำ/ค่าประกันเป็น 0 ทั้งหมด · ไม่มีค่าคอม · ออกใบจอง ตารางนายหน้า และปฏิทิน Lark ตามปกติ</div>' +
        '</div>';
    var $box;
    function on() { return !!($box && $box.find('.fvip-on').is(':checked')); }
    function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    window.pailayFreeVip = on; // commission.js

    function $nights() { return $('#formpoolvilla .nights .night-input'); }
    function apply() {
        if (!on()) return;
        var $n = $nights();
        $n.each(function () { this.value = '0'; });
        if ($n.length) $n.first().trigger('input');
        $('#totalhouse').val('0').trigger('input');
    }
    function show() {
        var o = on();
        $box.find('.fvip-note').toggle(o);
        $nights().prop('readonly', o);
        $('#totalhouse').prop('readonly', o);
        // ซ่อนช่องทางชำระเงิน/มัดจำ (ไม่มีเงินเข้า)
        $('#formpoolvilla #pay_1, #formpoolvilla #pay_2').closest('.col-6').toggle(!o);
        $('#formpoolvilla #deposit1').closest('.col-6').toggle(!o);
        if (o) {
            $('.lump-box .lump-on:checked').prop('checked', false).trigger('change'); // ราคาเหมา + Free VIP ใช้พร้อมกันไม่ได้
            $('.lump-box').hide();
            apply();
        } else {
            $('.lump-box').show();
        }
    }
    function reset() {
        if (!$box) return;
        $box.find('.fvip-on').prop('checked', false);
        show();
    }
    function load(uid) {
        if (typeof scriptUrl === 'undefined' || !uid) return;
        fetch(scriptUrl, { method: 'POST', body: new URLSearchParams({ opt: 'getfreevip', uid: uid }) })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (!res || res.status !== 'success' || res.data !== true || String($('#houseedit').text()).trim() !== uid) return;
                $box.find('.fvip-on').prop('checked', true);
                show();
            })
            .catch(function () { });
    }

    $(document).ready(function () {
        var $anchor = $('#formpoolvilla .lump-box');
        if (!$anchor.length) $anchor = $('#formpoolvilla .nights');
        if (!$anchor.length) return;
        $box = $(BOX).insertBefore($anchor);
        $box.on('change', '.fvip-on', show);
        // จำนวนคืนเปลี่ยน → ช่องคืนถูกสร้างใหม่ → ตั้ง 0 ใหม่
        var nb = $('#formpoolvilla .nights')[0];
        if (nb) new MutationObserver(function () { if (on()) setTimeout(function () { $nights().prop('readonly', true); apply(); }, 0); }).observe(nb, { childList: true });

        var orig = window.savepool;
        if (typeof orig === 'function') window.savepool = function (itemData) {
            if (on() && itemData) {
                itemData = Object.assign({}, itemData);
                Object.keys(itemData).forEach(function (k) { if (/^night_/.test(k)) itemData[k] = '0'; });
                ZERO.forEach(function (k) { itemData[k] = '0'; });
                delete itemData.pay_1; delete itemData.deposit1; delete itemData.slip;
                itemData.pay_2 = MARK;
                itemData.deposit2 = 'ไม่แบ่งมัดจำ';
                itemData.paydate = today();
                itemData.paytotal = '0';
                itemData.paylist = '';
                itemData.freevip = '1';
            }
            return orig.call(this, itemData);
        };
        // ตรวจช่องบังคับ: ไม่ต้องเลือกช่องทางชำระ/มัดจำตอน Free VIP
        var chk = window.checkvalue;
        if (typeof chk === 'function') window.checkvalue = function (formData, excludeFields) {
            var ex = excludeFields || [];
            if (on()) ex = ex.concat(['pay_1', 'pay_2', 'deposit1', 'deposit2', 'paytotal', 'paylist', 'paydate', 'slip', 'overdue']);
            return chk.call(this, formData, ex);
        };

        var he = document.getElementById('houseedit');
        if (he) new MutationObserver(function () {
            var uid = String(he.textContent || '').trim();
            reset();
            if (uid) setTimeout(function () { load(uid); }, 400);
        }).observe(he, { childList: true, characterData: true, subtree: true });
        $(document).on('click', '.navigate-button[data-target=".listpoolvilla"], .card-row', reset);
    });
})();
