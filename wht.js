/* หัก ณ ที่จ่าย 3% (29 ธ.ค. 2569) — เฉพาะใบจองในนามบริษัท · ไม่แก้ script.js · ต่อจาก payplus.js (VAT) / company.js
 *  - สวิตช์ใต้กล่อง VAT (แสดงเมื่อเปิด "ใบจองในนามบริษัท") · ฐาน = ราคาที่พักก่อน VAT ไม่รวมค่าประกัน · หัก = ฐาน × 3%
 *  - ห่อ savepool: ส่ง wht_on/wht_base · ลด overdue (ค่าชำระอีก) เท่ายอดหัก · ไม่ลงรายรับ (หลังบ้าน wht.js แท็บ "หัก ณ ที่จ่าย")
 *  - เปิดแก้ไขใบเดิม → opt=getwht · ปุ่ม "ใบที่รอหนังสือรับรอง" → whtlist / whtmark
 */
(function () {
    'use strict';
    var RATE = 0.03;
    var BOX =
        '<div class="col-12 mb-2 wht-box" style="display:none">' +
        '  <div class="form-check form-switch mb-1">' +
        '    <input class="form-check-input wht-on" type="checkbox" role="switch">' +
        '    <label class="form-check-label fw-semibold">ลูกค้าหัก ณ ที่จ่าย 3%</label></div>' +
        '  <div class="small wht-sum"></div>' +
        '  <button type="button" class="btn btn-sm btn-link p-0 wht-pending">ดูใบที่รอหนังสือรับรอง (50 ทวิ)</button>' +
        '</div>';
    var $box, status = '';
    function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(n) ? 0 : n; }
    function r2(n) { return Math.round(n * 100) / 100; }
    function money(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function comp() { return $('#formpoolvilla .comp-on').is(':checked'); }
    function on() { return !!($box && comp() && $box.find('.wht-on').is(':checked')); }
    function vatMode() { return $('#formpoolvilla input[name=vat-mode]:checked').val() || 'none'; }
    // ฐาน = ราคาที่พักก่อน VAT (ไม่รวมค่าประกัน) · ราคารวม VAT แล้ว → ถอด VAT ออก
    function base(totalall, totalhouse) {
        var b = num(totalall) - num(totalhouse);
        return r2(vatMode() === 'incl' ? b * 100 / 107 : b);
    }
    function api(data) {
        return fetch(scriptUrl, { method: 'POST', body: new URLSearchParams(data), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).then(function (r) { return r.json(); });
    }
    function sum() {
        if (!$box) return;
        var $s = $box.find('.wht-sum');
        if (!on()) return $s.text('');
        var b = base($('#totalall').val(), $('#totalhouse').val()), w = r2(b * RATE);
        $s.html('ฐาน (ก่อน VAT ไม่รวมค่าประกัน) ' + money(b) + ' · หัก 3% <b class="text-danger">-' + money(w) + '</b> → ค่าชำระอีกลดลง ' + money(w) +
            (status === 'ได้รับแล้ว' ? ' · <span class="text-success">ได้รับหนังสือรับรองแล้ว</span>' : ''));
    }
    function show() {
        if (!$box) return;
        var c = comp();
        $box.toggle(c);
        if (!c) $box.find('.wht-on').prop('checked', false);
        sum();
    }
    function reset() { status = ''; if ($box) { $box.find('.wht-on').prop('checked', false); show(); } }

    function pending() {
        api({ opt: 'whtlist' }).then(function (res) {
            var rows = (res && res.list) || [];
            var html = rows.length ? rows.map(function (r) {
                return '<div class="border rounded p-2 mb-1 small d-flex justify-content-between align-items-start gap-2 text-start">' +
                    '<div><b>' + esc(r.customer) + '</b> · ' + esc(r.house) + '<br>เข้าพัก ' + esc(r.checkin) + ' · ยอดหัก ' + money(r.amount) + ' บาท</div>' +
                    '<button type="button" class="btn btn-sm btn-outline-success wht-got" data-uid="' + esc(r.uid) + '">ได้รับแล้ว</button></div>';
            }).join('') : '<div class="text-muted">ไม่มีใบที่รอหนังสือรับรอง</div>';
            Swal.fire({
                title: 'รอหนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)', html: html, confirmButtonText: 'ปิด',
                didOpen: function (el) {
                    $(el).find('.wht-got').on('click', function () {
                        var $b = $(this), uid = $b.data('uid');
                        $b.prop('disabled', true);
                        api({ opt: 'whtmark', uid: uid, received: '1' }).then(function (r) {
                            if (r && r.status === 'success') $b.closest('div.border').remove(); else { $b.prop('disabled', false); alert((r && r.message) || 'ไม่สำเร็จ'); }
                        }).catch(function () { $b.prop('disabled', false); });
                    });
                }
            });
        }).catch(function () { Swal.fire({ icon: 'error', title: 'โหลดรายการไม่สำเร็จ', confirmButtonText: 'ตกลง' }); });
    }

    function load(uid) {
        if (typeof scriptUrl === 'undefined' || !uid) return;
        api({ opt: 'getwht', uid: uid }).then(function (res) {
            if (!res || res.status !== 'success' || !res.data || String($('#houseedit').text()).trim() !== uid) return;
            status = res.data.status || '';
            $box.find('.wht-on').prop('checked', true);
            show();
        }).catch(function () { });
    }

    $(document).ready(function () {
        var $anchor = $('#formpoolvilla .vat-box').first();
        if (!$anchor.length) return;
        $box = $(BOX).insertAfter($anchor);
        $box.on('change', '.wht-on', sum);
        $box.on('click', '.wht-pending', pending);
        $(document).on('change', '#formpoolvilla .comp-on', show);
        $(document).on('input change', '#formpoolvilla input', function () { if (on()) setTimeout(sum, 60); });

        var orig = window.savepool;
        if (typeof orig === 'function') window.savepool = function (itemData) {
            if (itemData && $box) {
                itemData = Object.assign({}, itemData);
                if (on()) {
                    var b = base(itemData.totalall, itemData.totalhouse), w = r2(b * RATE);
                    itemData.wht_on = '1'; itemData.wht_base = String(b);
                    itemData.overdue = String(Math.max(0, r2(num(itemData.overdue) - w)));
                } else itemData.wht_on = '0';
            }
            return orig.call(this, itemData);
        };

        var he = document.getElementById('houseedit');
        if (he) new MutationObserver(function () {
            var uid = String(he.textContent || '').trim();
            reset();
            if (uid) setTimeout(function () { load(uid); }, 600); // หลัง company.js เติมข้อมูลบริษัท
        }).observe(he, { childList: true, characterData: true, subtree: true });
        $(document).on('click', '.navigate-button[data-target=".listpoolvilla"], .card-row', reset);
    });
})();
