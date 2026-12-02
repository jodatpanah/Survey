window.createVotePackageDesigner = function () {
    const picker = document.getElementById('vote-package-purpose');
    const wizard = document.getElementById('setFormDetails');
    const readOnlyPurpose = wizard?.hasAttribute('data-vp-purpose-readonly') === true;
    if (!wizard || (!picker && !readOnlyPurpose)) return undefined;
    const source = readOnlyPurpose ? wizard : picker;
    const continueButton = document.getElementById('vp-purpose-continue');
    const cancelButton = document.getElementById('vp-purpose-cancel');
    const registrations = document.getElementById('MaxParticipations');
    const entries = document.getElementById('MaxExamEntries');
    const duration = document.getElementById('TimeLimitInMinutes');
    const negative = document.getElementById('vp-negative-marking');
    const route = document.getElementById('vp-question-route');
    const createQuestionLink = document.querySelector('[data-vp-create-question]');
    const changePurposeButton = document.getElementById('vp-change-purpose');
    if (!registrations || !entries || !duration || !negative || !route || !createQuestionLink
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
    let startQuestionId;
    negative.checked = (source.dataset.negativeMarking || '').toLowerCase() === 'true';
    let savedSettings = settings();

    function isExam() {
        return packageType === 2;
    }

    function settings() {
        const limits = isExam()
            ? { MaxExamEntries: entries.value, TimeLimitInMinutes: duration.valueAsNumber || null }
            : { MaxParticipations: registrations.value };
        return { PackageType: packageType, HasNegativeMarking: isExam() && negative.checked, ...limits };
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
        return isExam() ? entries.reportValidity() && duration.reportValidity() : registrations.reportValidity();
    }

    function syncQuestionLink() {
        const url = new URL(createQuestionLink.href, document.baseURI);
        if (isExam()) url.searchParams.set('examScoring', negative.checked ? 'negative' : 'standard');
        else url.searchParams.delete('examScoring');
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
        document.querySelectorAll('[data-vp-manual-weight]').forEach(element => {
            element.hidden = exam;
        });
        registrations.closest('[data-vp-registration-only]').hidden = exam;
        registrations.disabled = exam;
        entries.disabled = duration.disabled = !exam;
        document.querySelector('[data-vp-current-purpose]').textContent = type?.title ?? 'نامشخص';
        const purposeError = wizard.querySelector('[data-vp-purpose-error]');
        if (purposeError) purposeError.hidden = !!type;
        document.querySelector('[data-vp-title]').textContent = title;
        document.querySelector('[data-vp-finish]').textContent = 'اتمام ' + title;
        document.getElementById('Title').placeholder = 'عنوان ' + title;
        syncQuestionLink();
    }

    function closePicker() {
        picker.remove();
        wizard.hidden = false;
        changePurposeButton.focus();
    }

    function renderSteps(nav, steps, descriptions) {
        nav.classList.add('vp-step-list');
        const editable = !!document.getElementById('HasPackageBeenUsed');
        const tag = editable ? 'button' : 'div';
        const icons = {
            1: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="2.5" fill="currentColor" stroke="none"/>',
            2: '<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 11h18M10 11v3h4v-3"/>',
            3: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/><path d="m15 17 2 2 4-4"/>',
            4: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5"/>',
            5: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 16v-3M12 16V9M16 16V6"/>'
        };
        nav.innerHTML = steps.map((step, index) => `
            <${tag} ${editable ? 'type="button" data-kt-stepper-action="step"' : ''} class="stepper-item vp-step"
                    data-kt-stepper-element="nav" data-original-step="${step}"
                    aria-label="مرحله ${(index + 1).toLocaleString('fa-IR')} از ${steps.length.toLocaleString('fa-IR')}، ${descriptions[step].desc}">
                <span class="vp-step-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">${icons[step] || icons[3]}</svg>
                    <span class="vp-step-number">
                        <span class="vp-step-digit">${(index + 1).toLocaleString('fa-IR')}</span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="m5 12 4 4 10-10"/></svg>
                    </span>
                </span>
                <strong class="vp-step-title">${descriptions[step].desc}</strong>
                <span class="vp-step-status"></span>
                ${index < steps.length - 1 ? '<span class="vp-step-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M20 12H4m6-6-6 6 6 6"/></svg></span>' : ''}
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
            const status = step.querySelector('.vp-step-status');
            if (status) status.textContent = index + 1 === position ? 'مرحله فعلی' : index + 1 < position ? 'تکمیل شده' : 'مرحله ' + (index + 1).toLocaleString('fa-IR');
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

    function selectStart() {
        const options = Array.from(document.querySelectorAll('#drop-items input[name="isStartInPackage"]:enabled'));
        const selected = options.find(input => input.value === startQuestionId)
            ?? options.find(input => input.checked)
            ?? options[0];
        if (selected) {
            selected.checked = true;
            startQuestionId = selected.value;
        }
        return selected?.value;
    }

    function afterQuestionSaved(details, questionId, parentId, configureNow) {
        selectStart();
        if (!configureNow || parentId !== null) return;

        const detail = details.find(item => String(item.voteQuestionId ?? item.voteQuestion?.voteQuestionId) === String(questionId)
            && !getQuestionParentId(item));
        const button = Array.from(document.querySelectorAll('#drop-items .add-confirm-config'))
            .find(item => item.dataset.detailId === String(detail?.votePackageDetailId));
        if (button) {
            $('#kt_modal_add_question').one('hidden.bs.modal', () => button.click());
        }
    }

    function validateExamOptions(question, questionTypeId) {
        if (!isExam() || questionTypeId !== 1) return true;
        const weights = (question?.voteQuestionItemsList ?? []).map(item => Number(item.weight));
        const wrongAnswerWeight = negative.checked ? -1 : 0;
        if (weights.includes(1) && weights.every(weight => weight === 1 || weight === wrongAnswerWeight)) {
            return true;
        }
        Swal.fire({
            text: 'امتیاز گزینه‌های این سؤال با تنظیمات آزمون هم‌خوان نیست. برای ساخت سؤال با امتیازدهی خودکار، «افزودن سؤال جدید» را بزنید.',
            icon: 'warning'
        });
        return false;
    }

    function configureAfterAdd(parentId) {
        return parentId === null && route.value === 'configure';
    }

    function updateRouteChoice(parentId) {
        route.closest('[data-vp-route-control]').hidden = parentId != null;
        route.value = 'later';
    }

    negative.addEventListener('change', syncQuestionLink);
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
            wizard.hidden = true;
            wizard.before(picker);
            document.getElementById('vp-purpose-heading').focus();
        });
        cancelButton.addEventListener('click', closePicker);
    }
    $(document).on('change', '#drop-items input[name="isStartInPackage"]', function () {
        startQuestionId = this.value;
    });

    setupQuestionRouteMap(document.getElementById('kt_modal_condition'));

    return { isExam, settings, updateProgress, hasUnsavedSettings, markSettingsSaved, validateSettings, renderSteps, selectStart, afterQuestionSaved, validateExamOptions, configureAfterAdd, updateRouteChoice };
};

function setupQuestionRouteMap(modal) {
    const map = modal?.querySelector('[data-vp-route-map]');
    if (!map) return;
    const branches = map.querySelector('.vp-route-branches');
    const targets = map.querySelector('.vp-route-targets');
    const search = map.querySelector('input[type="search"]');
    const destinationSelector = 'select[id^="getQuestionList"], select[class*="getQuestionList"], #ElseAnswearQuestion';
    let routes = [];
    let active;
    let frame;

    function node(label, pressed) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vp-route-node';
        button.textContent = label;
        button.setAttribute('aria-pressed', String(pressed));
        return button;
    }

    function branchLabel(select, index) {
        if (select.id === 'ElseAnswearQuestion') return 'مسیر پیش‌فرض';
        const row = select.closest('[data-repeater-item]');
        const values = Array.from(row?.querySelectorAll('select, input:not([type="hidden"])') || [])
            .filter(field => field !== select && !field.matches(destinationSelector) && field.value
                && (!field.matches('select') || !field.selectedOptions[0]?.disabled))
            .map(field => field.matches('select') ? field.selectedOptions[0]?.text.trim() : field.value);
        const title = 'شرط ' + (index + 1).toLocaleString('fa-IR');
        return values.length ? title + ' · ' + values.join('، ') : title;
    }

    function render() {
        const focused = map.contains(document.activeElement) ? document.activeElement.dataset : {};
        routes = Array.from(modal.querySelectorAll(destinationSelector))
            .filter(select => !select.disabled && select.parentElement.getClientRects().length);
        if (!routes.includes(active)) active = routes.find(select => select.id === 'ElseAnswearQuestion') || routes[0];
        const branchNodes = routes.map((select, index) => {
            const button = node(branchLabel(select, index), select === active);
            button.dataset.branch = index;
            const caption = document.createElement('small');
            const selected = select.selectedOptions[0];
            caption.textContent = selected && !selected.disabled && selected.value ? selected.text : 'مقصد انتخاب نشده';
            button.append(caption);
            return button;
        });
        branches.replaceChildren(...branchNodes);
        const term = search.value.trim();
        const options = Array.from(active?.options || []).filter(option =>
            !option.disabled && option.value.trim() && option.value !== 'None' && option.text.includes(term));
        targets.replaceChildren(...options.map(option => {
            const button = node(option.text, option.selected);
            button.dataset.destination = option.value;
            return button;
        }));
        if (!options.length) targets.textContent = term ? 'سؤالی با این عنوان پیدا نشد.' : 'سؤال مقصدی در دسترس نیست.';
        const nextFocus = focused.branch !== undefined ? branches.children[Number(focused.branch)]
            : Array.from(targets.children).find(button => button.dataset.destination === focused.destination);
        nextFocus?.focus({ preventScroll: true });
    }

    function scheduleRender() {
        if (frame) return;
        frame = requestAnimationFrame(() => { frame = null; render(); });
    }

    branches.addEventListener('click', event => {
        const button = event.target.closest('[data-branch]');
        if (!button) return;
        active = routes[Number(button.dataset.branch)];
        search.value = '';
        render();
    });
    targets.addEventListener('click', event => {
        const button = event.target.closest('[data-destination]');
        if (!button || !active?.isConnected || active.disabled) return;
        $(active).val(button.dataset.destination).trigger('change');
        render();
    });
    search.addEventListener('input', render);
    // Repeater rows, option lists and previously saved branches arrive asynchronously.
    const observer = new MutationObserver(records => {
        if (records.some(record => !map.contains(record.target))) scheduleRender();
    });
    $(modal).on('shown.bs.modal', () => {
        active = null;
        search.value = '';
        observer.observe(modal.querySelector('.modal-body'), {
            childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'disabled', 'hidden']
        });
        $(modal).on('change.vpRoute', 'select, input', scheduleRender);
        render();
    }).on('hidden.bs.modal', () => {
        observer.disconnect();
        $(modal).off('change.vpRoute');
        cancelAnimationFrame(frame);
        frame = null;
    });
}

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
