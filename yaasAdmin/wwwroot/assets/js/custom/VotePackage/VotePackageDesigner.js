const VotePackageDesigner = (() => {
    const picker = document.getElementById('vote-package-purpose');
    const wizard = document.getElementById('setFormDetails');
    const continueButton = document.getElementById('vp-purpose-continue');
    const attempts = document.getElementById('MaxParticipations');
    const negative = document.getElementById('vp-negative-marking');
    const route = document.getElementById('vp-question-route');
    const createQuestionLink = document.querySelector('[data-vp-create-question]');
    const labels = {
        Exam: 'آزمون',
        Survey: 'نظرسنجی',
        DataCollection: 'جمع‌آوری داده'
    };
    let purpose = '';
    let startQuestionId;
    let savedSettings = {
        FormPurpose: picker.dataset.purpose || '',
        HasNegativeMarking: (picker.dataset.negativeMarking || '').toLowerCase() === 'true',
        MaxParticipations: attempts.value
    };

    function isExam() {
        return purpose === 'Exam';
    }

    function settings() {
        return {
            FormPurpose: purpose,
            HasNegativeMarking: isExam() && negative.checked,
            MaxParticipations: attempts.value
        };
    }

    function hasUnsavedSettings() {
        const current = settings();
        return Object.keys(current).some(key => current[key] !== savedSettings[key]);
    }

    function markSettingsSaved() {
        savedSettings = settings();
    }

    function validateSettings() {
        if (!purpose) return false;
        return !isExam() || attempts.reportValidity();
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

        purpose = selected.value;
        const exam = isExam();
        wizard.dataset.formPurpose = purpose;
        document.querySelectorAll('[data-vp-exam-only]').forEach(element => {
            element.hidden = !exam;
        });
        document.querySelectorAll('[data-vp-manual-weight]').forEach(element => {
            element.hidden = exam;
        });
        attempts.min = exam ? '1' : '0';
        attempts.required = exam;
        if (exam && (!attempts.value || Number(attempts.value) === 0)) attempts.value = '1';
        document.querySelector('[data-vp-current-purpose]').textContent = labels[purpose];
        document.querySelector('[data-vp-title]').textContent = labels[purpose];
        document.querySelector('[data-vp-finish]').textContent = 'اتمام ' + labels[purpose];
        document.getElementById('Title').placeholder = 'عنوان ' + labels[purpose];
        syncQuestionLink();
        picker.hidden = true;
        wizard.hidden = false;
        document.getElementById('vp-change-purpose').focus();
    }

    function renderSteps(nav, steps, descriptions) {
        nav.classList.add('vp-step-list');
        nav.innerHTML = steps.map((step, index) => `
            <button type="button" class="stepper-item vp-step ${index === 0 ? 'current' : ''}"
                    data-kt-stepper-element="nav" data-kt-stepper-action="step" data-original-step="${step}">
                <span class="vp-step-number">${(index + 1).toLocaleString('fa-IR')}</span>
                <span>${step === 3 ? 'سؤال‌ها و مسیر پاسخ' : descriptions[step].desc.trim()}</span>
            </button>
        `).join('');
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

    picker.querySelectorAll('input').forEach(input => {
        if (input.value === picker.dataset.purpose) input.checked = true;
        input.addEventListener('change', () => { continueButton.disabled = false; });
    });
    continueButton.disabled = !picker.querySelector('input:checked');
    negative.checked = (picker.dataset.negativeMarking || '').toLowerCase() === 'true';
    negative.addEventListener('change', syncQuestionLink);
    continueButton.addEventListener('click', openWizard);
    document.getElementById('vp-change-purpose').addEventListener('click', () => {
        wizard.hidden = true;
        picker.hidden = false;
        document.getElementById('vp-purpose-heading').focus();
    });
    $(document).on('change', '#drop-items input[name="isStartInPackage"]', function () {
        startQuestionId = this.value;
    });

    return { isExam, settings, hasUnsavedSettings, markSettingsSaved, validateSettings, renderSteps, selectStart, afterQuestionSaved, validateExamOptions, configureAfterAdd, updateRouteChoice };
})();
