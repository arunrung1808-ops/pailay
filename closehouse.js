/* ปิดตารางบ้าน (24 ธ.ค. 2569) — ไม่แก้ script.js · แบบเดียวกับ cancel.js
 *
 * เลือกบ้านแบบเข้าทำใบจอง (การ์ดบ้าน → ฟอร์ม #formpoolvilla) แล้วกดปุ่ม "ปิดตาราง (ไม่ออกใบจอง)" ใต้ปุ่มบันทึก
 *  → Swal: วันเริ่ม/วันออก (ดึงจากฟอร์มถ้ากรอกแล้ว) + เหตุผลบังคับ + รายการที่ปิดอยู่ของบ้านนี้ (กด "เปิดตารางคืน" ได้)
 *  → opt=closehouse / openhouse / closelist (หลังบ้าน closehouse.js)
 *    ตารางนายหน้าลง "ปิด" สีบ้านปกติ · ปฏิทิน Lark Booking 1 สีเทา โน้ต = เหตุผล · วันที่ปิดเลือกจองไม่ได้
 * ใช้ได้เฉพาะใบใหม่ (ซ่อนตอนแก้ไขใบจอง)
 */
(function () {
    'use strict';
    var BUTTON =
        '<div class="col-12 mt-2 close-house-wrap">' +
        '  <button type="button" class="btn btn-outline-secondary w-100 close-house">' +
        '    <i class="bi bi-slash-circle me-1"></i>ปิดตาราง (ไม่ออกใบจอง)' +
        '  </button>' +
        '</div>';

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function house() { return String($('#formpoolvilla .textedit').first().text() || $('#textedit').text() || '').trim(); }
    function currentUid() { return String($('#houseedit').text() || '').trim(); }
    function ymd(v) { var s = String(v || '').trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
    function user() { return localStorage.getItem('name') || ''; }
    function th(d) { var p = String(d).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + (Number(p[0]) + 543) : d; }

    function post(data) {
        return fetch(scriptUrl, { method: 'POST', body: new URLSearchParams(data), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
            .then(function (r) { return r.json(); });
    }

    function listHtml(rows) {
        if (!rows.length) return '';
        return '<div class="text-start mt-3"><div class="fw-semibold mb-1">ปิดตารางอยู่ (บ้านนี้)</div>' + rows.map(function (c) {
            return '<div class="border rounded p-2 mb-1 small d-flex justify-content-between align-items-start gap-2">' +
                '<div>' + th(c.from) + ' → ' + th(c.to) + ' (วันออก)<br><span class="text-muted">' + esc(c.reason) + (c.user ? ' · ' + esc(c.user) : '') + '</span></div>' +
                '<button type="button" class="btn btn-sm btn-outline-success open-house" data-id="' + esc(c.id) + '">เปิดตารางคืน</button></div>';
        }).join('') + '</div>';
    }

    function openDialog() {
        var h = house();
        if (!h) { Swal.fire({ icon: 'warning', title: 'กรุณาเลือกบ้านก่อน', confirmButtonText: 'ตกลง' }); return; }
        var d0 = ymd($('#timestart').val()), d1 = ymd($('#timeend').val());
        post({ opt: 'closelist' }).catch(function () { return { status: 'error' }; }).then(function (res) {
            var rows = ((res && res.list) || []).filter(function (c) { return String(c.house).trim().toLowerCase() === h.toLowerCase(); });
            Swal.fire({
                title: 'ปิดตาราง ' + esc(h),
                html: '<div class="text-start">' +
                    '<label class="form-label mb-0">วันเริ่มปิด (วันแรกที่ปิด)</label><input type="date" id="cls-from" class="form-control mb-2" value="' + d0 + '">' +
                    '<label class="form-label mb-0">วันออก (วันที่เปิดรับจองอีกครั้ง — ไม่นับคืนนี้)</label><input type="date" id="cls-to" class="form-control mb-2" value="' + d1 + '">' +
                    '<label class="form-label mb-0">เหตุผลที่ปิด <span class="text-danger">*</span></label><textarea id="cls-reason" class="form-control" rows="2" placeholder="เช่น ซ่อมบำรุงสระ / เจ้าของเข้าพัก"></textarea>' +
                    '<div class="small text-muted mt-1">ตารางนายหน้าจะลง "ปิด" สีบ้านปกติ · ปฏิทิน Lark ลงสีเทาพร้อมเหตุผล · ไม่ออกใบจอง</div></div>' + listHtml(rows),
                showCancelButton: true, confirmButtonText: 'ปิดตาราง', cancelButtonText: 'ยกเลิก', confirmButtonColor: '#6c757d',
                didOpen: function (el) {
                    $(el).find('.open-house').on('click', function () {
                        var id = $(this).data('id');
                        Swal.fire({ title: 'เปิดตารางคืน?', text: 'ระบบจะคืนค่าช่องในตารางนายหน้าและลบนัดหมายสีเทาใน Lark', icon: 'question', showCancelButton: true, confirmButtonText: 'เปิดตารางคืน', cancelButtonText: 'ไม่' })
                            .then(function (r) { if (r.isConfirmed) run({ opt: 'openhouse', id: id, user: user() }, true); });
                    });
                },
                preConfirm: function () {
                    var from = ymd(document.getElementById('cls-from').value), to = ymd(document.getElementById('cls-to').value);
                    var reason = String(document.getElementById('cls-reason').value || '').trim();
                    if (!from || !to) { Swal.showValidationMessage('กรุณาเลือกวันเริ่มและวันออก'); return false; }
                    if (to <= from) { Swal.showValidationMessage('วันออกต้องหลังวันเริ่ม'); return false; }
                    if (!reason) { Swal.showValidationMessage('กรุณาใส่เหตุผลที่ปิดตาราง'); return false; }
                    return { from: from, to: to, reason: reason };
                }
            }).then(function (r) {
                if (!r.isConfirmed || !r.value) return;
                run({ opt: 'closehouse', house: h, timestart: r.value.from, timeend: r.value.to, reason: r.value.reason, user: user() }, false);
            });
        });
    }

    function run(data, isOpen) {
        Swal.fire({ title: isOpen ? 'กำลังเปิดตาราง…' : 'กำลังปิดตาราง…', allowOutsideClick: false, didOpen: function () { Swal.showLoading(); } });
        post(data).then(function (res) {
            var ok = res && res.status === 'success';
            Swal.fire({ icon: ok ? 'success' : 'error', title: (res && res.message) || 'เกิดข้อผิดพลาด', confirmButtonText: 'ตกลง' }).then(function () {
                if (!ok) return;
                $('#houseedit').text('');
                if (typeof clearForm === 'function') clearForm('formpoolvilla');
                showhidepage('.listpoolvilla,nav');
                if (typeof getdata === 'function') getdata();
            });
        }).catch(function (err) {
            console.error(err);
            Swal.fire({ icon: 'error', title: 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้', confirmButtonText: 'ตกลง' });
        });
    }

    $(document).ready(function () {
        var $save = $('#formpoolvilla .savepool');
        if (!$save.length) return;
        $save.parent().after(BUTTON);
        var $wrap = $('.close-house-wrap');
        function toggle() { $wrap.toggle(!currentUid()); }
        toggle();
        var he = document.getElementById('houseedit');
        if (he) new MutationObserver(toggle).observe(he, { childList: true, characterData: true, subtree: true });
        $(document).on('click', '.close-house', openDialog);
    });
})();
