// Keep the Jalali date picker and the minute-precision time input separate in the UI.
window.vpPackageSchedule = (function () {
    const fields = ['Start', 'Expire'];
    function ascii(value) {
        return String(value ?? '').replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776))
            .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).trim();
    }
    function datePart(value) {
        const match = ascii(value).match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?=$|[\sT])/);
        if (!match) return '';
        const [, year, month, day] = match;
        if (+month < 1 || +month > 12 || +day < 1 || +day > 31) return '';
        return year + '/' + month.padStart(2, '0') + '/' + day.padStart(2, '0');
    }
    function timePart(value) {
        const match = ascii(value).match(/(?:^|[\sT])(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?/i);
        if (!match) return '';
        let hour = Number(match[1]);
        const minute = Number(match[2]);
        if (match[3]) {
            if (hour < 1 || hour > 12) return '';
            hour = hour % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
        }
        return hour <= 23 && minute <= 59 ? String(hour).padStart(2, '0') + ':' + match[2] : '';
    }
    // A native time control can display AM/PM according to the browser locale.
    // Use a locale-independent HH:mm text control instead.
    function normalizeTimeInput(input) {
        const digits = ascii(input.value).replace(/[^0-9]/g, '').slice(0, 4);
        const formatted = digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits;
        if (input.value !== formatted) input.value = formatted;
    }
    function initialize() {
        fields.forEach(prefix => {
            const date = document.getElementById(prefix + 'DateTimePersian');
            const time = document.getElementById(prefix + 'Time');
            if (!date || !time) return;
            const saved = document.getElementById(prefix + 'DateTime')?.value;
            const embeddedTime = timePart(date.value);
            // The Persian date-time is returned in the same format as the submitted value.
            // Its embedded time takes precedence over default or separately rendered times.
            if (embeddedTime) time.value = embeddedTime;
            else if (!time.value) time.value = timePart(saved);
            time.addEventListener('input', () => normalizeTimeInput(time));
            time.addEventListener('blur', () => {
                const value = ascii(time.value);
                if (/^\d{1,2}:\d{2}$/.test(value)) {
                    const normalized = timePart(value);
                    if (normalized) time.value = normalized;
                }
            });
            const normalizedDate = datePart(date.value);
            if (normalizedDate) date.value = normalizedDate;
        });
    }
    function combined(prefix) {
        const date = datePart(document.getElementById(prefix + 'DateTimePersian')?.value);
        const time = ascii(document.getElementById(prefix + 'Time')?.value);
        return date && /^([01]\d|2[0-3]):[0-5]\d$/.test(time || '') ? date + ' ' + time : '';
    }
    function values() {
        const start = combined('Start');
        const expire = combined('Expire');
        return { StartDateTimePersian: start, ExpireDateTimePersian: expire,
            StartDateTime: start, ExpireDateTime: expire };
    }
    function validate() {
        const start = combined('Start');
        const expire = combined('Expire');
        if (!start || !expire || expire <= start) {
            Swal.fire({
                text: !start || !expire ? 'تاریخ و ساعت آغاز و پایان فرم را کامل وارد کنید.'
                    : 'تاریخ و ساعت پایان باید بعد از تاریخ و ساعت آغاز باشد.',
                icon: 'warning'
            });
            return false;
        }
        return true;
    }
    return { initialize, values, validate };
})();

window.createVotePackageDesigner = function () {
    const picker = document.getElementById('vote-package-purpose');
    const pickerHost = document.getElementById('vp-purpose-host');
    const wizard = document.getElementById('setFormDetails');
    const readOnlyPurpose = wizard?.hasAttribute('data-vp-purpose-readonly') === true;
    if (!wizard || (!picker && !readOnlyPurpose)) return undefined;
    const source = readOnlyPurpose ? wizard : picker;
    const continueButton = document.getElementById('vp-purpose-continue');
    const cancelButton = document.getElementById('vp-purpose-cancel');
    const registrations = document.getElementById('MaxParticipations');
    const entries = document.getElementById('MaxExamViews');
    const duration = document.getElementById('TimeLimitInMinutes');
    const entriesLimited = document.getElementById('MaxExamViews-limited');
    const durationLimited = document.getElementById('TimeLimitInMinutes-limited');
    const examLimits = [
        { input: entries, toggle: entriesLimited },
        { input: duration, toggle: durationLimited }
    ];
    const createQuestionLink = document.querySelector('[data-vp-create-question]');
    const changePurposeButton = document.getElementById('vp-change-purpose');
    if (!registrations || !entries || !duration || !entriesLimited || !durationLimited || !createQuestionLink
        || (!readOnlyPurpose && (!continueButton || !cancelButton || !changePurposeButton))) {
        return undefined;
    }

    const types = {
        1: { purpose: 'Survey', title: 'نظرسنجی' },
        2: { purpose: 'Exam', title: 'آزمون' },
        3: { purpose: 'DataCollection', title: 'جمع‌آوری داده' }
    };
    const options = picker ? Array.from(picker.querySelectorAll('input[name="PackageType"]')) : [];
    const savedCode = Number(source.dataset.packageType);
    let packageType = Object.prototype.hasOwnProperty.call(types, savedCode) ? savedCode : null;
    window.vpPackageSchedule.initialize();
    let savedSettings = settings();
    // Existing exams with the legacy flag require a settings save to reset it.
    if (readOnlyPurpose && isExam()) {
        savedSettings.HasNegativeMarking = (source.dataset.negativeMarking || '').toLowerCase() === 'true';
    }

    function isExam() {
        return packageType === 2;
    }

    function limitValue(input, toggle) {
        return toggle.checked ? input.valueAsNumber : 0;
    }

    function syncExamLimits() {
        examLimits.forEach(({ input, toggle }) => {
            const active = isExam() && toggle.checked;
            toggle.disabled = !isExam();
            input.disabled = !active;
            input.required = active;
            input.closest('[data-vp-limit-value]').hidden = !active;
            toggle.closest('.vp-limit-card').querySelector('[data-vp-limit-unlimited]').hidden = active;
        });
    }

    function settings() {
        const limits = isExam()
            ? {
                MaxExamViews: limitValue(entries, entriesLimited),
                TimeLimitInMinutes: limitValue(duration, durationLimited)
            }
            : { MaxParticipations: registrations.value };
        return { PackageType: packageType, HasNegativeMarking: false, ...limits, ...window.vpPackageSchedule.values() };
    }

    function hasUnsavedSettings() {
        const current = settings();
        return Object.keys(current).some(key => current[key] !== savedSettings[key]);
    }

    function markSettingsSaved() {
        savedSettings = settings();
    }

    function validateSettings() {
        if (!packageType) {
            if (readOnlyPurpose) {
                Swal.fire({ text: 'نوع فرم از اطلاعات ذخیره‌شده دریافت نشد. صفحه را دوباره بارگذاری کنید.', icon: 'warning' });
            }
            return false;
        }
        if (!window.vpPackageSchedule.validate()) return false;
        if (!isExam()) return registrations.reportValidity();
        return examLimits.every(({ input, toggle }) => !toggle.checked
            || input.reportValidity());
    }

    function syncQuestionLink() {
        const url = new URL(createQuestionLink.href, document.baseURI);
        // All form types use the original manual question scoring.
        url.searchParams.delete('examScoring');
        createQuestionLink.href = url.href;
    }

    function openWizard() {
        const selected = picker.querySelector('input:checked');
        if (!selected) return;

        const selectedType = Number(selected.value);
        if (!Object.prototype.hasOwnProperty.call(types, selectedType)) return;
        const changed = !wizard.dataset.formPurpose || selectedType !== packageType;
        packageType = selectedType;
        applyPurpose();
        closePicker();
        if (changed) wizard.dispatchEvent(new Event('vp:purposechange'));
    }

    function applyPurpose() {
        const type = types[packageType];
        const title = type?.title ?? 'فرم';
        const exam = isExam();
        wizard.dataset.formPurpose = type?.purpose ?? '';
        document.querySelectorAll('[data-vp-exam-only]').forEach(element => {
            element.hidden = !exam;
        });
        registrations.closest('[data-vp-registration-only]').hidden = exam;
        registrations.disabled = exam;
        syncExamLimits();
        const purposeError = wizard.querySelector('[data-vp-purpose-error]');
        if (purposeError) purposeError.hidden = !!type;
        document.querySelector('[data-vp-title]').textContent = type?.title ?? (readOnlyPurpose ? 'فرم (نوع نامشخص)' : 'فرم');
        document.querySelector('[data-vp-finish]').textContent = 'اتمام ' + title;
        document.getElementById('Title').placeholder = 'عنوان ' + title;
        syncQuestionLink();
    }

    function closePicker() {
        // Detach the purpose cards entirely while the wizard is active.
        picker.hidden = true;
        picker.remove();
        if (pickerHost) pickerHost.hidden = true;
        wizard.hidden = false;
        changePurposeButton.focus();
    }

    function showPicker() {
        wizard.hidden = true;
        picker.hidden = false;
        // A dedicated sibling outside the wizard prevents the cards from
        // ever appearing inside a cached step or below the question list.
        if (pickerHost) {
            pickerHost.hidden = false;
            pickerHost.replaceChildren(picker);
        } else {
            wizard.before(picker);
        }
        picker.querySelector('#vp-purpose-heading')?.focus();
    }

    function renderSteps(nav, steps, descriptions) {
        nav.classList.add('vp-step-list');
        const editable = !!document.getElementById('HasPackageBeenUsed');
        const tag = editable ? 'button' : 'div';
        nav.innerHTML = steps.map((step, index) => `
            <${tag} ${editable ? 'type="button" data-kt-stepper-action="step"' : ''} class="stepper-item vp-step"
                    data-kt-stepper-element="nav" data-original-step="${step}"
                    aria-label="مرحله ${(index + 1).toLocaleString('fa-IR')} از ${steps.length.toLocaleString('fa-IR')}، ${descriptions[step].desc}">
                <span class="vp-step-marker" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="m5 12 4 4 10-10"/></svg>
                </span>
                <span class="vp-step-index">مرحله ${(index + 1).toLocaleString('fa-IR')}</span>
                <strong class="vp-step-title">${descriptions[step].desc}</strong>
            </${tag}>
        `).join('');
        nav.firstElementChild?.classList.add('current');
        updateProgress(1);
    }

    function updateProgress(position) {
        const steps = wizard.querySelectorAll('.vp-step');
        steps.forEach((step, index) => {
            if (index + 1 === position) step.setAttribute('aria-current', 'step');
            else step.removeAttribute('aria-current');
            step.classList.toggle('vp-complete', index + 1 < position);
            // Keep the visual state and accessible stage label in sync.
            const title = step.querySelector('.vp-step-title')?.textContent ?? '';
            const state = index + 1 === position ? 'مرحله فعلی' : index + 1 < position ? 'مرحله قبلی' : 'مرحله بعدی';
            step.setAttribute('aria-label', 'مرحله ' + (index + 1).toLocaleString('fa-IR') + ' از ' + steps.length.toLocaleString('fa-IR') + '، ' + title + '، ' + state);
        });
        // Keep the active step visible on narrow screens without scrolling the page.
        const active = steps[position - 1];
        const nav = active?.closest('.vp-step-list');
        if (nav && nav.clientWidth > 0 && nav.scrollWidth > nav.clientWidth) {
            const item = active.getBoundingClientRect();
            const viewport = nav.getBoundingClientRect();
            const offset = item.left < viewport.left ? item.left - viewport.left - 4
                : item.right > viewport.right ? item.right - viewport.right + 4 : 0;
            if (offset) nav.scrollBy({ left: offset, behavior: 'instant' });
        }
    }

    examLimits.forEach(({ toggle }) => toggle.addEventListener('change', syncExamLimits));
    syncExamLimits();
    if (readOnlyPurpose) {
        applyPurpose();
        wizard.hidden = false;
    } else {
        options.forEach(input => {
            input.checked = Number(input.value) === packageType;
            input.addEventListener('change', () => { continueButton.disabled = false; });
        });
        continueButton.disabled = !picker.querySelector('input:checked');
        continueButton.addEventListener('click', openWizard);
        changePurposeButton.addEventListener('click', () => {
            options.forEach(input => { input.checked = Number(input.value) === packageType; });
            continueButton.textContent = 'تأیید نوع فرم';
            cancelButton.hidden = false;
            showPicker();
        });
        cancelButton.addEventListener('click', closePicker);
    }
    return { isExam, settings, updateProgress, hasUnsavedSettings, markSettingsSaved, validateSettings, renderSteps };
};

(function (window, $) {
    'use strict';

    // ============================================================================
    // VotePackage Graph - Cytoscape.js
    // ============================================================================

    let votePackageGraphCy = null;

    function getVotePackageGraphRequestToken() {
        return $('input[name="__RequestVerificationToken"]').val();
    }

    function setVotePackageGraphLoading(isLoading) {
        if (isLoading) {
            $('#votePackageGraphLoading').removeClass('d-none');
            $('#votePackageGraph').addClass('d-none');
            $('#votePackageGraphEmpty').removeClass('d-flex').addClass('d-none');
        } else {
            $('#votePackageGraphLoading').addClass('d-none');
        }
    }

    function showEmptyVotePackageGraph() {
        $('#votePackageGraph').addClass('d-none');
        $('#votePackageGraphEmpty').removeClass('d-none').addClass('d-flex');
        $('#votePackageGraphInfiniteAlert').addClass('d-none');
        $('#votePackageGraphInfiniteCount').text('0');
        $('#votePackageGraphUnreachableAlert').addClass('d-none');
        $('#votePackageGraphUnreachableCount').text('0');
    }

    function showVotePackageGraphContainer() {
        $('#votePackageGraphEmpty').removeClass('d-flex').addClass('d-none');
        $('#votePackageGraph').removeClass('d-none');
    }

    function destroyVotePackageGraph() {
        if (votePackageGraphCy) {
            votePackageGraphCy.destroy();
            votePackageGraphCy = null;
        }

        $('#votePackageGraph').empty();
    }

    function findUnreachableVotePackageGraphNodeIds(graphData) {
        const nodes = graphData?.nodes ?? [];
        const edges = graphData?.edges ?? [];

        const allNodeIds = nodes.map(function (node) {
            return String(node.id ?? node.votePackageDetailId);
        });

        const startNodeIds = nodes
            .filter(function (node) {
                return node.isStart === true;
            })
            .map(function (node) {
                return String(node.id ?? node.votePackageDetailId);
            });

        const adjacency = new Map();

        allNodeIds.forEach(function (nodeId) {
            adjacency.set(nodeId, []);
        });

        edges.forEach(function (edge) {
            const source = String(edge.source);
            const target = String(edge.target);

            if (!adjacency.has(source)) {
                adjacency.set(source, []);
            }

            adjacency.get(source).push(target);
        });

        const reachableNodeIds = new Set();
        const stack = [...startNodeIds];

        while (stack.length > 0) {
            const currentNodeId = stack.pop();

            if (reachableNodeIds.has(currentNodeId)) {
                continue;
            }

            reachableNodeIds.add(currentNodeId);

            const nextNodeIds =
                adjacency.get(currentNodeId) ?? [];

            nextNodeIds.forEach(function (nextNodeId) {
                if (!reachableNodeIds.has(nextNodeId)) {
                    stack.push(nextNodeId);
                }
            });
        }

        return new Set(
            allNodeIds.filter(function (nodeId) {
                return !reachableNodeIds.has(nodeId);
            })
        );
    }

    function buildVotePackageGraphElements(graphData) {
        const unreachableNodeIds =
            findUnreachableVotePackageGraphNodeIds(graphData);

        const nodes = (graphData?.nodes ?? []).map(function (node) {
            const nodeId =
                String(node.id ?? node.votePackageDetailId);

            const isInfiniteTrap =
                node.isInfiniteTrap === true;

            const isUnreachable =
                unreachableNodeIds.has(nodeId);

            const label = node.label ?? '';

            return {
                data: {
                    id: nodeId,
                    votePackageDetailId: node.votePackageDetailId,
                    voteQuestionId: node.voteQuestionId,
                    label: label,
                    displayLabel: (() => {
                        const statusPrefix = isUnreachable
                            ? '⛔ '
                            : (isInfiniteTrap ? '⚠ ' : '');

                        return `${statusPrefix}${label}`;
                    })(),
                    orderIndex: node.orderIndex,
                    questionTypeCode: node.questionTypeCode ?? '',
                    questionTypeTitle: node.questionTypeTitle ?? '',
                    isStart: node.isStart === true,
                    isActive: node.isActive === true,
                    isInfiniteTrap: isInfiniteTrap,
                    infiniteTrapCycleNumbers: node.infiniteTrapCycleNumbers ?? [],
                    isUnreachable: isUnreachable
                },
                classes: [
                    node.isStart === true ? 'start-node' : 'normal-node',
                    node.isActive === false ? 'inactive-node' : '',
                    isInfiniteTrap ? 'infinite-trap-node' : '',
                    isUnreachable ? 'unreachable-node' : ''
                ].filter(Boolean).join(' ')
            };
        });

        const edges = (graphData?.edges ?? []).map(function (edge) {
            return {
                data: {
                    id: String(edge.id ?? ('edge-' + edge.votePackageDetailGraphId)),
                    source: String(edge.source),
                    target: String(edge.target),
                    isDefault: edge.isDefault === true,
                    allOfItemsChosenCondition: edge.allOfItemsChosenCondition,
                    lowerLimitNumericCondition: edge.lowerLimitNumericCondition,
                    upperLimitNumericCondition: edge.upperLimitNumericCondition,
                    lowerLimitDateCondition: edge.lowerLimitDateCondition,
                    upperLimitDateCondition: edge.upperLimitDateCondition,
                    conditionItems: edge.conditionItems ?? []
                },
                classes: edge.isDefault === true
                    ? 'default-edge'
                    : 'conditional-edge'
            };
        });

        return nodes.concat(edges);
    }

    function updateVotePackageGraphInfiniteTrapAlert(graphData) {
        const count = Number(graphData?.infiniteTrapCount ?? 0);

        if (graphData?.hasInfiniteTrap === true && count > 0) {
            $('#votePackageGraphInfiniteCount').text(count);
            $('#votePackageGraphInfiniteAlert')
                .removeClass('d-none');
        } else {
            $('#votePackageGraphInfiniteCount').text('0');
            $('#votePackageGraphInfiniteAlert')
                .addClass('d-none');
        }
    }

    function updateVotePackageGraphUnreachableAlert(graphData) {
        const unreachableNodeIds =
            findUnreachableVotePackageGraphNodeIds(graphData);

        const count =
            unreachableNodeIds.size;

        if (count > 0) {
            $('#votePackageGraphUnreachableCount').text(count);

            $('#votePackageGraphUnreachableAlert')
                .removeClass('d-none');
        } else {
            $('#votePackageGraphUnreachableCount').text('0');

            $('#votePackageGraphUnreachableAlert')
                .addClass('d-none');
        }
    }

    function escapeVotePackageGraphHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function formatVotePackageGraphDate(value) {
        if (!value) {
            return '';
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return escapeVotePackageGraphHtml(value);
        }

        try {
            return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(date);
        } catch {
            return escapeVotePackageGraphHtml(value);
        }
    }

    function buildVotePackageGraphEdgeConditionHtml(data) {
        if (data.isDefault === true) {
            return `
            <div class="alert alert-primary mb-0 text-start" dir="rtl">
                <div class="fw-bold mb-1">
                    <i class="fas fa-random me-1"></i>
                    مسیر پیش‌فرض
                </div>
                <div>
                    در سایر حالات، مسیر به سوال مقصد ادامه پیدا می‌کند.
                </div>
            </div>
        `;
        }

        const conditionParts = [];

        const conditionItems = Array.isArray(data.conditionItems)
            ? data.conditionItems
            : [];

        const itemTitles = conditionItems
            .map(function (item) {
                return item?.voteQuestionItemTitle
                    ?? item?.dataSourceItemTitle
                    ?? null;
            })
            .filter(function (title) {
                return title != null && String(title).trim() !== '';
            });

        if (itemTitles.length > 0) {
            const modeText = data.allOfItemsChosenCondition === true
                ? 'همه گزینه‌های زیر انتخاب شوند'
                : 'حداقل یکی از گزینه‌های زیر انتخاب شود';

            const itemsHtml = itemTitles
                .map(function (title) {
                    return `<li>${escapeVotePackageGraphHtml(title)}</li>`;
                })
                .join('');

            conditionParts.push(`
            <div class="mb-3">
                <div class="fw-bold mb-2">${modeText}:</div>
                <ul class="mb-0 pe-5">
                    ${itemsHtml}
                </ul>
            </div>
        `);
        }

        const lowerNumeric = data.lowerLimitNumericCondition;
        const upperNumeric = data.upperLimitNumericCondition;

        if (lowerNumeric != null || upperNumeric != null) {
            let numericText = '';

            if (lowerNumeric != null && upperNumeric != null) {
                numericText =
                    `مقدار پاسخ بین <strong>${escapeVotePackageGraphHtml(lowerNumeric)}</strong> و ` +
                    `<strong>${escapeVotePackageGraphHtml(upperNumeric)}</strong> باشد.`;
            } else if (lowerNumeric != null) {
                numericText =
                    `مقدار پاسخ بزرگ‌تر یا مساوی <strong>${escapeVotePackageGraphHtml(lowerNumeric)}</strong> باشد.`;
            } else {
                numericText =
                    `مقدار پاسخ کوچک‌تر یا مساوی <strong>${escapeVotePackageGraphHtml(upperNumeric)}</strong> باشد.`;
            }

            conditionParts.push(`
            <div class="mb-3">
                <div class="fw-bold mb-1">شرط عددی:</div>
                <div>${numericText}</div>
            </div>
        `);
        }

        const lowerDate = data.lowerLimitDateCondition;
        const upperDate = data.upperLimitDateCondition;

        if (lowerDate || upperDate) {
            let dateText = '';

            if (lowerDate && upperDate) {
                dateText =
                    `تاریخ پاسخ بین <strong>${formatVotePackageGraphDate(lowerDate)}</strong> و ` +
                    `<strong>${formatVotePackageGraphDate(upperDate)}</strong> باشد.`;
            } else if (lowerDate) {
                dateText =
                    `تاریخ پاسخ از <strong>${formatVotePackageGraphDate(lowerDate)}</strong> به بعد باشد.`;
            } else {
                dateText =
                    `تاریخ پاسخ تا <strong>${formatVotePackageGraphDate(upperDate)}</strong> باشد.`;
            }

            conditionParts.push(`
            <div class="mb-3">
                <div class="fw-bold mb-1">شرط تاریخ:</div>
                <div>${dateText}</div>
            </div>
        `);
        }

        if (conditionParts.length === 0) {
            conditionParts.push(`
            <div class="text-muted">
                برای این مسیر شرط قابل نمایشی ثبت نشده است.
            </div>
        `);
        }

        return `
        <div class="alert alert-danger mb-0 text-start" dir="rtl">
            <div class="fw-bold mb-3">
                <i class="fas fa-code-branch me-1"></i>
                مسیر شرطی
            </div>
            ${conditionParts.join('')}
        </div>
    `;
    }

    function renderVotePackageGraph(graphData) {
        destroyVotePackageGraph();

        const elements = buildVotePackageGraphElements(graphData);
        const nodeCount = (graphData?.nodes ?? []).length;

        if (nodeCount === 0) {
            showEmptyVotePackageGraph();
            return;
        }

        if (typeof cytoscape !== 'function') {
            Swal.fire({
                text: 'کتابخانه نمایش گراف بارگذاری نشده است.',
                icon: 'warning',
                buttonsStyling: false,
                confirmButtonText: 'بستن',
                customClass: { confirmButton: 'btn btn-primary' }
            });
            return;
        }

        showVotePackageGraphContainer();
        updateVotePackageGraphInfiniteTrapAlert(graphData);
        updateVotePackageGraphUnreachableAlert(graphData);

        const graphFontFamily =
            window.getComputedStyle(document.body).fontFamily
            || 'Tahoma, sans-serif';

        const startNodeIds = (graphData.nodes ?? [])
            .filter(function (node) { return node.isStart === true; })
            .map(function (node) { return String(node.id ?? node.votePackageDetailId); });

        votePackageGraphCy = cytoscape({
            container: document.getElementById('votePackageGraph'),

            elements: elements,

            minZoom: 0.25,
            maxZoom: 2.5,
            wheelSensitivity: 0.9,

            style: [
                {
                    selector: 'node',
                    style: {
                        'shape': 'round-rectangle',

                        'width': 180,
                        'height': 62,

                        'background-color': '#ffffff',

                        'border-width': 1.5,
                        'border-color': '#e4e7ec',
                        'border-style': 'solid',

                        'label': 'data(displayLabel)',
                        'font-size': 11,
                        'font-weight': 600,
                        'font-family': graphFontFamily,

                        'color': '#344054',

                        'text-wrap': 'ellipsis',
                        'text-max-width': 155,
                        'text-valign': 'center',
                        'text-halign': 'center',

                        'line-height': 1.45,

                        'padding': '8px',

                        'shadow-blur': 14,
                        'shadow-color': '#101828',
                        'shadow-opacity': 0.08,
                        'shadow-offset-x': 0,
                        'shadow-offset-y': 4,

                        'overlay-opacity': 0
                    }
                },
                {
                    selector: 'node.start-node',
                    style: {
                        'background-color': '#ecfdf3',
                        'border-color': '#12b76a',
                        'border-width': 2.5,
                        'color': '#027a48',
                        'shadow-color': '#12b76a',
                        'shadow-opacity': 0.12
                    }
                },
                {
                    selector: 'node.infinite-trap-node',
                    style: {
                        'background-color': '#fffaeb',
                        'border-color': '#f79009',
                        'border-width': 2.5,
                        'border-style': 'solid',
                        'color': '#b54708',
                        'shadow-color': '#f79009',
                        'shadow-opacity': 0.14
                    }
                },
                {
                    selector: 'node.unreachable-node',
                    style: {
                        'background-color': '#f8f9fb',
                        'border-color': '#98a2b3',
                        'border-width': 2,
                        'border-style': 'dashed',
                        'color': '#667085',
                        'opacity': 0.92,
                        'shadow-opacity': 0.04
                    }
                },
                {
                    selector: 'node.inactive-node',
                    style: {
                        'opacity': 0.5
                    }
                },
                {
                    selector: 'node:selected',
                    style: {
                        'border-color': '#175cd3',
                        'border-width': 3,
                        'shadow-color': '#1570ef',
                        'shadow-opacity': 0.18,
                        'shadow-blur': 18
                    }
                },
                {
                    selector: 'node.graph-hover',
                    style: {
                        'border-color': '#84adff',
                        'border-width': 2.5,
                        'shadow-color': '#1570ef',
                        'shadow-opacity': 0.16,
                        'shadow-blur': 18
                    }
                },
                {
                    selector: 'edge',
                    style: {
                        'width': 2,
                        'curve-style': 'bezier',
                        'line-color': '#d0d5dd',
                        'target-arrow-color': '#98a2b3',
                        'target-arrow-shape': 'triangle',
                        'arrow-scale': 1.05,
                        'opacity': 0.9,
                        'overlay-opacity': 0
                    }
                },
                {
                    selector: 'edge.default-edge',
                    style: {
                        'line-style': 'dashed',
                        'line-color': '#2e90fa',
                        'target-arrow-color': '#2e90fa'
                    }
                },
                {
                    selector: 'edge.conditional-edge',
                    style: {
                        'line-style': 'solid',
                        'line-color': '#f04438',
                        'target-arrow-color': '#f04438'
                    }
                },
                {
                    selector: 'edge.graph-hover',
                    style: {
                        'width': 4,
                        'opacity': 1,
                        'arrow-scale': 1.25
                    }
                }
            ],

            // layout: {
            //     name: 'breadthfirst',
            //     directed: true,
            //     roots: startNodeIds.length > 0 ? startNodeIds : undefined,
            //     circle: false,
            //     grid: false,
            //     spacingFactor: 1.35,
            //     padding: 40,
            //     animate: false,
            //     maximal: true
            // }
            layout: {
                name: 'breadthfirst',
                directed: true,

                roots: startNodeIds.length > 0
                    ? startNodeIds
                    : undefined,

                circle: false,
                grid: false,

                spacingFactor: 1.1,
                padding: 30,

                animate: false,

                maximal: false
            }
        });

        votePackageGraphCy.nodes().forEach(function (node) {
            const pos = node.position();

            node.position({
                x: pos.y,
                y: pos.x
            });
        });

        votePackageGraphCy.fit(undefined, 40);

        votePackageGraphCy.on('mouseover', 'node', function (event) {
            const node = event.target;

            node.addClass('graph-hover');

            const connectedEdges =
                node.connectedEdges();

            connectedEdges.addClass('graph-hover');

            document.getElementById('votePackageGraph').style.cursor =
                'pointer';
        });

        votePackageGraphCy.on('mouseout', 'node', function (event) {
            const node = event.target;

            node.removeClass('graph-hover');

            const connectedEdges =
                node.connectedEdges();

            connectedEdges.removeClass('graph-hover');

            document.getElementById('votePackageGraph').style.cursor =
                'default';
        });

        votePackageGraphCy.on('mouseover', 'edge', function (event) {
            event.target.addClass('graph-hover');

            document.getElementById('votePackageGraph').style.cursor =
                'pointer';
        });

        votePackageGraphCy.on('mouseout', 'edge', function (event) {
            event.target.removeClass('graph-hover');

            document.getElementById('votePackageGraph').style.cursor =
                'default';
        });

        votePackageGraphCy.on('tap', 'node', function (event) {
            const node = event.target;
            const data = node.data();

            const title = data.label || 'سوال';
            const typeTitle = data.questionTypeTitle || '-';
            const isInfiniteTrap = data.isInfiniteTrap === true;
            const isUnreachable = data.isUnreachable === true;

            const infiniteTrapCycles = Array.isArray(data.infiniteTrapCycleNumbers)
                ? data.infiniteTrapCycleNumbers
                : [];

            const infiniteTrapHtml = isInfiniteTrap
                ? `
                <div class="alert alert-warning mt-4 mb-0 text-start" dir="rtl">
                    <div class="fw-bold mb-1">
                        <i class="fas fa-exclamation-triangle me-1"></i>
                        هشدار حلقه بی‌نهایت
                    </div>
                    <div>
                        این سوال عضو حلقه بی‌نهایت است
                        ${infiniteTrapCycles.length > 0
                    ? `(شماره حلقه: ${infiniteTrapCycles.join('، ')})`
                    : ''}.
                    </div>
                </div>
            `
                : '';

            const unreachableHtml = isUnreachable
                ? `
                <div class="alert alert-secondary mt-4 mb-0 text-start" dir="rtl">
                    <div class="fw-bold mb-1">
                        <i class="fas fa-eye-slash me-1"></i>
                        سوال غیرقابل دسترس
                    </div>
                    <div>
                        از سوال شروع هیچ مسیری به این سوال وجود ندارد؛
                        بنابراین در روند فعلی پرسشنامه نمایش داده نمی‌شود.
                    </div>
                </div>
            `
                : '';

            Swal.fire({
                title: escapeVotePackageGraphHtml(title),
                html: `
                <div class="text-start" dir="rtl">
                    <div>
                        <strong>نوع سوال:</strong>
                        ${escapeVotePackageGraphHtml(typeTitle)}
                    </div>
                    ${infiniteTrapHtml}
                    ${unreachableHtml}
                </div>
            `,
                icon: 'info',
                buttonsStyling: false,
                confirmButtonText: 'بستن',
                customClass: { confirmButton: 'btn btn-primary' }
            });
        });


        votePackageGraphCy.on('tap', 'edge', function (event) {
            const edge = event.target;
            const data = edge.data();

            const sourceNode =
                votePackageGraphCy.getElementById(
                    String(data.source));

            const targetNode =
                votePackageGraphCy.getElementById(
                    String(data.target));

            const sourceTitle =
                sourceNode && sourceNode.length > 0
                    ? sourceNode.data('label')
                    : '-';

            const targetTitle =
                targetNode && targetNode.length > 0
                    ? targetNode.data('label')
                    : '-';

            Swal.fire({
                title: data.isDefault === true
                    ? 'جزئیات مسیر پیش‌فرض'
                    : 'جزئیات مسیر شرطی',
                html: `
                <div class="text-start" dir="rtl">
                    <div class="mb-2">
                        <strong>از سوال:</strong>
                        ${escapeVotePackageGraphHtml(sourceTitle)}
                    </div>

                    <div class="mb-4">
                        <strong>به سوال:</strong>
                        ${escapeVotePackageGraphHtml(targetTitle)}
                    </div>

                    ${buildVotePackageGraphEdgeConditionHtml(data)}
                </div>
            `,
                icon: data.isDefault === true
                    ? 'info'
                    : 'warning',
                buttonsStyling: false,
                confirmButtonText: 'بستن',
                customClass: {
                    confirmButton: 'btn btn-primary'
                },
                width: 650
            });
        });

        setTimeout(function () {
            if (votePackageGraphCy) {
                votePackageGraphCy.resize();
                const currentZoom = votePackageGraphCy.zoom();
                votePackageGraphCy.zoom(currentZoom * 1.25);
                votePackageGraphCy.center();
            }
        }, 100);
    }

    function loadVotePackageGraph() {
        const votePackageId = Number($('#VotePackageId').val() || $('#VotePackageIdGET').val());

        if (!votePackageId || votePackageId <= 0) {
            showEmptyVotePackageGraph();
            return;
        }

        setVotePackageGraphLoading(true);
        destroyVotePackageGraph();

        $.ajax({
            type: 'POST',
            dataType: 'json',
            url: '/VotePackageDetailGraph/GetVotePackageGraph',
            data: {
                votePackageId: votePackageId
            },
            beforeSend: function (xhr) {
                const token = getVotePackageGraphRequestToken();
                if (token) {
                    xhr.setRequestHeader('RequestVerificationToken', token);
                }
            },
            success: function (response) {
                setVotePackageGraphLoading(false);

                if (!response?.success) {
                    const errorMessage =
                        response?.operationErrors?.[0]?.description ??
                        response?.validationErrors?.[0]?.errorMessage ??
                        response?.message ??
                        'خطا در دریافت گراف سوالات.';

                    showEmptyVotePackageGraph();

                    Swal.fire({
                        text: errorMessage,
                        icon: 'warning',
                        buttonsStyling: false,
                        confirmButtonText: 'بستن',
                        customClass: { confirmButton: 'btn btn-primary' }
                    });

                    return;
                }

                renderVotePackageGraph(response.data);
            },
            error: function () {
                setVotePackageGraphLoading(false);
                showEmptyVotePackageGraph();

                Swal.fire({
                    text: 'خطا در دریافت گراف سوالات. لطفاً با ادمین سیستم تماس بگیرید.',
                    icon: 'error',
                    buttonsStyling: false,
                    confirmButtonText: 'بستن',
                    customClass: { confirmButton: 'btn btn-primary' }
                });
            }
        });
    }

    $(document).on('click', '#btn_show_vote_package_graph', function () {
        loadVotePackageGraph();
    });

    $(document).on('click', '#btn_fit_vote_package_graph', function () {
        if (!votePackageGraphCy) {
            return;
        }

        votePackageGraphCy.resize();
        const currentZoom = votePackageGraphCy.zoom();
        votePackageGraphCy.zoom(currentZoom * 0.8);
        votePackageGraphCy.center();
    });

    $('#kt_modal_vote_package_graph').on('shown.bs.modal', function () {
        if (!votePackageGraphCy) {
            return;
        }

        votePackageGraphCy.resize();
        const currentZoom = votePackageGraphCy.zoom();
        votePackageGraphCy.zoom(currentZoom * 0.8);
        votePackageGraphCy.center();
    });

    $('#kt_modal_vote_package_graph').on('hidden.bs.modal', function () {
        destroyVotePackageGraph();
        $('#votePackageGraphLoading').addClass('d-none');
        $('#votePackageGraphEmpty').removeClass('d-flex').addClass('d-none');
        $('#votePackageGraphInfiniteAlert').addClass('d-none');
        $('#votePackageGraphInfiniteCount').text('0');
        $('#votePackageGraphUnreachableAlert').addClass('d-none');
        $('#votePackageGraphUnreachableCount').text('0');
        $('#votePackageGraph').removeClass('d-none');
    });

    window.VotePackageGraph = {
        load: loadVotePackageGraph,
        render: renderVotePackageGraph,
        destroy: destroyVotePackageGraph
    };

})(window, jQuery);
