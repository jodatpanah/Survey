
/*$('#MobileNumberEnterByUser').text(toPersianDigits(mobileValue));*/

var votePackageBox = document.getElementById('votePackageBox');
var StructureId = $('#StructureId').val();
var SurveyTypeId = $('#SurveyTypeId').val();
var qrTypeId = $('#qrTypeId').val();
var ProcessTypeId;

var votePackageIdData;
var votePackageReferenceId;
var VotePackageId;
var MobileNumber;
var QuestionTypeId;
var VotePackageTitle;
var VotePackagegoodByeMessage;
var VotePackageTitleMain = ' سامانه نظرسنجی شرکت یاس ارغوانی';
var votePackageDetailId;
var TopInformation;
var RequestQRType;

var typeLoad = $('#typeLoad').val();

var MandatoryLogin;
var SMSId;
var VoterLoginMethodType;
var ProcessCount = $('#ProcessTypeCount').val();
var isWaitForOTP = false

let currentComposition = null;

let compositionInstanceCounter = 0;

const TIMER_DURATION = 120; // 2 minutes
const FULL_DASH_ARRAY = 283;
const DISPLAY_CONTENT_TYPE_ID = 14;

// Client-only features: no storage, URL or refresh changes.
let clientQuestionRequests = 0;
let clientAutoAdvanceTimeout = null;
let clientFirstQuestionLoaded = false;

function clientPackageType() {
    return Number(document.getElementById('PackageType')?.value) || 1;
}

function clientCancelAutoAdvance() {
    window.clearTimeout(clientAutoAdvanceTimeout);
    clientAutoAdvanceTimeout = null;
}

function clientIsSingleChoice() {
    if (Number($('#QuestionTypeIdthis').val()) !== 1) return false;
    const $details = $('#DetailsQuestion');
    if ($details.find('input[name="voteQuestionItem"][type="radio"]').length) return true;
    return $details.find('.mobile-combo-container').attr('data-selection-mode') === 'single';
}

function clientQuestionVisible() {
    return !$('#votePackageBox').hasClass('d-none');
}

function clientScheduleAutoAdvance() {
    clientCancelAutoAdvance();
    if (!clientIsSingleChoice() || !clientQuestionVisible() ||
        clientQuestionRequests || clientExamTimer.isExpired()) return;
    const detailId = $('#votePackageDetailId').val();
    clientAutoAdvanceTimeout = window.setTimeout(function () {
        clientAutoAdvanceTimeout = null;
        if (!clientQuestionRequests && !clientExamTimer.isExpired() &&
            clientQuestionVisible() && clientIsSingleChoice() &&
            $('#votePackageDetailId').val() === detailId) {
            $('#nextBtn').click();
        }
    }, 300);
}

function clientBeginQuestionRequest() {
    clientCancelAutoAdvance();
    clientQuestionRequests++;
}

function clientEndQuestionRequest() {
    clientQuestionRequests = Math.max(0, clientQuestionRequests - 1);
    if (!clientQuestionRequests && clientExamTimer.isExpired()) clientFinishExpiredExam();
}

function clientExamNumber(id) {
    const raw = document.getElementById(id)?.value;
    if (raw == null || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function clientExamCountText(value) {
    return value == null ? 'نامشخص' : toFarsiNumber(value);
}

function clientExamLimitText(value, unit) {
    return value == null ? 'نامشخص' : value === 0 ? 'نامحدود' : toFarsiNumber(value) + ' ' + unit;
}

function clientRenderExamIntro() {
    if (clientPackageType() !== 2) return;
    $('[data-exam-total]').text(clientExamCountText(clientExamNumber('ExamQuestionCount')));
    $('[data-exam-duration]').text(clientExamLimitText(clientExamNumber('TimeLimitInMinutes'), 'دقیقه'));
    $('[data-exam-entries]').text(clientExamLimitText(clientExamNumber('MaxExamEntries'), 'مرتبه'));
}

function clientHasAnswerValue(value) {
    return value != null && (typeof value !== 'string' || value.trim() !== '');
}

function clientHasRecordedAnswer(answer) {
    return !!answer && (
        clientHasAnswerValue(answer.ValueString) ||
        clientHasAnswerValue(answer.ValueNumeric) ||
        clientHasAnswerValue(answer.ValueDateTime) ||
        clientHasAnswerValue(answer.ValueDateTimePersian) ||
        clientHasAnswerValue(answer.DataSourceItemId) ||
        (Array.isArray(answer.VoteAnswerDetailQuestionItem) &&
            answer.VoteAnswerDetailQuestionItem.some(item => clientHasAnswerValue(item?.VoteQuestionItemId)))
    );
}

// Count distinct main questions, not visits or repeated composition instances.
// A composition is answered when at least one of its children has an answer.
function clientRenderExamSummary() {
    if (clientPackageType() !== 2) return;
    const answeredIds = new Set();
    allAnswerList.forEach(step => {
        if (!step || step.isDisplayContent || Number(step.QuestionTypeId) === DISPLAY_CONTENT_TYPE_ID) return;
        const id = getStepQuestionId(step);
        if (!Number.isFinite(id) || id <= 0) return;
        const answers = Array.isArray(step.VoteAnswerDetailDtos) ? step.VoteAnswerDetailDtos : [];
        let answered = answers.some(clientHasRecordedAnswer);
        if (Number(step.QuestionTypeId) === 13) {
            answered = answered || answers.some(answer =>
                (compositionQuestionFiles.get(getCompositionFileKey(id, answer.VotePackageDetailId, answer.RepeatIndex)) || []).length > 0);
        } else if (step.IsFileQuestion || Number(step.QuestionTypeId) === FILE_UPLOAD_TYPE_ID) {
            answered = (getFileQuestionFiles(id) || []).length > 0;
        }
        if (answered) answeredIds.add(id);
    });
    const answered = answeredIds.size;
    const reportedTotal = clientExamNumber('ExamQuestionCount');
    const total = reportedTotal != null && reportedTotal >= answered ? reportedTotal : null;
    $('.exam-confirm-stats [data-exam-total]').text(clientExamCountText(total));
    $('[data-exam-answered]').text(clientExamCountText(answered));
    $('[data-exam-unanswered]').text(clientExamCountText(total == null ? null : total - answered));
}

function clientShowConfirmation() {
    clientRenderExamSummary();
    $('#votePackageBox').addClass('d-none');
    $('.ConfirmTosentSurveyBox').removeClass('d-none');
    $('.DataBox').removeClass('height85').addClass('height350');
    $('.dataFirsPage').removeClass('slide-up');
    $('.MobileTopData').addClass('topheight800');
}

function clientFinishExpiredExam() {
    if (!clientExamTimer.isExpired()) return;
    clientCancelAutoAdvance();
    $('#DetailsQuestion .combo-sheet.active .sheet-close').trigger('click');
    $('#imgModal').removeClass('is-open');
    clientShowConfirmation();
    $('[data-client-form-end-title]').text('پایان زمان آزمون');
    $('.confirm-survey-title').text('زمان آزمون به پایان رسیده است');
    $('.confirm-survey-description, .confirm-survey-note, #backToPackage').addClass('d-none');
    $('[data-exam-expired-message]').prop('hidden', false);
}

const clientExamTimer = (function () {
    let deadline = null;
    let tickTimeout = null;
    let expired = false;

    function clearTick() {
        // Use recursive timeouts: this script already defines clearInterval() for OTP.
        if (tickTimeout !== null) window.clearTimeout(tickTimeout);
        tickTimeout = null;
    }

    function render(seconds) {
        const minutes = Math.floor(seconds / 60);
        const value = String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
        const state = seconds === 0 ? 'expired' : seconds <= 60 ? 'critical' : seconds <= 300 ? 'warning' : 'normal';
        $('[data-exam-timer]').each(function () {
            this.hidden = false;
            this.dataset.state = state;
            $(this).find('.exam-timer-value').text(toFarsiNumber(value));
        });
    }

    function tick() {
        clearTick();
        if (deadline === null || expired) return;
        const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        render(seconds);
        if (!seconds) {
            expired = true;
            clearTick();
            clientCancelAutoAdvance();
            clientFinishExpiredExam();
        } else {
            tickTimeout = window.setTimeout(tick, 250);
        }
    }

    function start() {
        if (clientPackageType() !== 2 || deadline !== null) return;
        const rawDuration = document.getElementById('TimeLimitInMinutes')?.value;
        const duration = Number(rawDuration);
        // The API uses an explicit zero for unlimited exam duration.
        if (rawDuration?.trim() !== '' && rawDuration != null && duration === 0) return;
        if (rawDuration == null || rawDuration.trim() === '' || !Number.isFinite(duration) || duration < 0) {
            showAlert('مدت زمان آزمون معتبر نیست.');
            return;
        }
        deadline = Date.now() + duration * 60000;
        tick();
    }

    function stop() {
        clearTick();
        deadline = null;
        expired = false;
        $('[data-exam-timer]').prop('hidden', true);
    }

    function isExpired() {
        return expired || (deadline !== null && Date.now() >= deadline);
    }

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) tick();
    });

    return { start, stop, isExpired };
})();

$(document).on('change.clientAutoAdvance', '#DetailsQuestion input[type="radio"][name="voteQuestionItem"]', function (event) {
    if (event.originalEvent && this.checked) clientScheduleAutoAdvance();
});


const voteQuestionFiles =
    new Map();

const compositionQuestionFiles =
    new Map();


function getCompositionFileKey(
    parentDetailId,
    detailId,
    repeatIndex
) {

    return [
        Number(parentDetailId),
        Number(detailId),
        Number(repeatIndex)
    ].join(':');

}

const filePreviewUrls =
    new Map();


function isImageFile(
    file
) {

    if (!file) {
        return false;
    }


    if (
        file.type &&
        file.type.startsWith(
            'image/'
        )
    ) {
        return true;
    }


    return /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i
        .test(
            file.name || ''
        );

}


function getFilePreviewUrl(
    file
) {

    if (
        !file ||
        !isImageFile(file)
    ) {
        return null;
    }


    if (
        filePreviewUrls.has(
            file
        )
    ) {

        return filePreviewUrls.get(
            file
        );

    }


    const previewUrl =
        URL.createObjectURL(
            file
        );


    filePreviewUrls.set(
        file,
        previewUrl
    );


    return previewUrl;

}


function revokeFilePreviewUrl(
    file
) {

    if (
        !file ||
        !filePreviewUrls.has(file)
    ) {
        return;
    }


    const previewUrl =
        filePreviewUrls.get(
            file
        );


    URL.revokeObjectURL(
        previewUrl
    );


    filePreviewUrls.delete(
        file
    );

}

function getCompositionRepeatIndex(
    $element
) {

    const $instance =
        $element.closest(
            '.composition-repeat-instance'
        );


    if (
        !$instance.length
    ) {
        return 1;
    }


    const repeatIndex =
        $instance
            .parent()
            .children(
                '.composition-repeat-instance'
            )
            .index(
                $instance
            )
        +
        1;


    return repeatIndex > 0
        ? repeatIndex
        : 1;

}


function getCompositionFileContext(
    $upload
) {

    const parentDetailId =
        Number(
            $('#votePackageDetailId')
                .val()
        );


    const detailId =
        Number(
            $upload.data(
                'detail-id'
            )
        );


    const repeatIndex =
        getCompositionRepeatIndex(
            $upload
        );


    return {

        parentDetailId:
            parentDetailId,

        detailId:
            detailId,

        repeatIndex:
            repeatIndex,

        key:
            getCompositionFileKey(
                parentDetailId,
                detailId,
                repeatIndex
            )

    };

}

function getFileSignature(
    file
) {

    if (!file) {
        return '';
    }


    return [
        file.name,
        file.size,
        file.type,
        file.lastModified
    ].join('|');

}


function getFileMetadata(
    file
) {

    return {

        Name:
            file.name,

        Size:
            file.size,

        Type:
            file.type,

        LastModified:
            file.lastModified,

        Signature:
            getFileSignature(
                file
            )

    };

}


function getFileQuestionFiles(
    detailId
) {

    return (
        voteQuestionFiles.get(
            Number(
                detailId
            )
        )
        ||
        []
    );

}

const FILE_UPLOAD_TYPE_ID = 15; // موقت - بعداً از Backend

var zoomSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="11" cy="11" r="7"></circle>
  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
  <line x1="11" y1="8" x2="11" y2="14"></line>
  <line x1="8" y1="11" x2="14" y2="11"></line>
</svg>`;

$(document).ready(function () {
    const otpInputs = document.querySelectorAll('.otp-input'); // کلاس inputهای OTP رو بذار
    otpInputs[0]?.addEventListener('paste', function (e) {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').trim();
        const digits = pastedData.replace(/\D/g, ''); // فقط عدد
        otpInputs.forEach((input, index) => {
            if (digits[index]) {
                input.value = toPersianDigits(digits[index]);
            }
        });
        // focus بره روی آخرین خونه پر شده
        const lastIndex = Math.min(digits.length - 1, otpInputs.length - 1);
        if (lastIndex >= 0) otpInputs[lastIndex].focus();
    });



    const mobileSpan = document.getElementById('MobileNumberEnterByUser');
    if (mobileSpan) {
        new MutationObserver(() => {
            const t = mobileSpan.textContent;
            const p = toPersianDigits(t);
            if (t !== p) mobileSpan.textContent = p;
        }).observe(mobileSpan, { childList: true, characterData: true, subtree: true });
    }
    const timerLabel = document.getElementById('base-timer-label');
    if (timerLabel) {
        new MutationObserver(() => {
            const t = timerLabel.textContent;
            const p = toPersianDigits(t);
            if (t !== p) timerLabel.textContent = p;
        }).observe(timerLabel, { childList: true, characterData: true, subtree: true });
    }
    document.getElementById('MobileNumber').placeholder = toPersianDigits('9121234567');

    // Get token from meta tag (or localStorage/sessionStorage)
    const token = $('#JWT').val();

    // Set up AJAX defaults to include Authorization header
    if (token) {
        $.ajaxSetup({
            beforeSend: function (xhr) {
                xhr.setRequestHeader('Authorization', 'Bearer ' + token);
            }
        });
    }


    //if ('OTPCredential' in window) {
    //    const ac = new AbortController();

    //    document.getElementById('verifyOtpBtn')?.addEventListener('click', () => ac.abort(), { once: true });


    //    navigator.credentials.get({ otp: { transport: ['sms'] }, signal: ac.signal })
    //        .then(otp => {
    //            const hidden = document.getElementById('otpHidden');
    //            const single = document.getElementById('CodeOtp');

    //            if (hidden) {
    //                document.querySelectorAll('.otp-input').forEach((inp, i) => {
    //                    inp.value = toPersianDigits(otp.code[i] || '');
    //                });
    //                hidden.value = otp.code;
    //            } else if (single) {
    //                single.value = otp.code;
    //            }
    //        })
    //        .catch(err => {
    //            if (err.name === 'AbortError') return;
    //            console.error('❌ OTP error:', err);
    //        });


    //}

    ProcessTypeIdYaas = $("#ProcessTypeIdYaas").val();

    $(".HaveAnimation  ").addClass('start-animation')
    if (ProcessCount == 0) {
        ProcessTypeId = 0;
        $('.DataBox').addClass("animationShow", 500, "easeOutBounce");
        $(".card-selectServices").addClass('d-none');
        if (typeLoad !== '3') {//برای نظرسنجی های نوع غیر پیامک
        }
        VotePackageId = $('#VotePackageId').val();
        if (MandatoryLogin == true) {
            $(".LoginStep1").removeClass('d-none');
            $('.DataBox').removeClass('height400');
            $('#card-container').removeClass("height400");
        }
    }
    else if (ProcessCount == 1) {


        ProcessTypeId = $('#ProcessTypeIdFirst').val();



        VotePackageId = null;
    }
    else {
        $('.DataBox').removeClass('height400');
        $('#card-container').removeClass("height400");
    }



});

let idleTimeout;
function resetIdleTimer(displayedTimeOut) {
    if (!isWaitForOTP) {
        clearTimeout(idleTimeout);
        idleTimeout = setTimeout(() => {
            window.location.href = '/Home/ShowTerminal'; // Replace with your target URL

        }, displayedTimeOut * 1000); // 60000 milliseconds = 1 minute
    } else clearTimeout(idleTimeout);
}

let otpTimeout;

function changeWaitForOTP(isWait) {
    isWaitForOTP = isWait
    DisplayTimeOut = $('#DisplayTimeOut').val();

    if (isWaitForOTP) {
        otpTimeout = setTimeout(() => {
            isWaitForOTP = false

            resetIdleTimer(DisplayTimeOut)

        }, TIMER_DURATION * 1000);
    }

    resetIdleTimer(DisplayTimeOut)
}

function cancelOtpTimeout() {
    clearTimeout(otpTimeout)
}


EndSurvey();
function InformationOfVP() {
    let PersonnelFullname = $('#FullName').val();
    RequestQRType = $('#qrTypeId').val();
    var RequestQRTypeText;
    RequestQRTypeText = "";
    PersonnelFullname = PersonnelFullname;
    if (typeLoad == 2) {
        $('.TopInformation').append('<span class="info">' + PersonnelFullname + '</span>');
        $('.TopInformation').append('<span class="RequestQRType">' + RequestQRTypeText + '</span>');
    }
}

switch (typeLoad) {
    case '2':
        MandatoryLogin = $('#VotePackageIsLoginMandatory').val();
        InformationOfVP();
        loadVotepackage();
        break;

    case '3':  // Separate case for '3'
    case '4':  // Separate case for '4'
        MandatoryLogin = $('#VotePackageIsLoginMandatory').val();
        SMSId = $('#SMSId').val();
        VotePackageId = $('#VotePackageId').val();
        votePackageReferenceId = $('#VotePackageReferenceId').val();
        $('.DataBox').addClass("animationShow", 500, "easeOutBounce");
        $(".card-selectServices").addClass('d-none');
        $(".LoginStep1").removeClass('d-none');
        $('.DataBox').removeClass('height400');
        $('#card-container').removeClass("height400");
        InformationOfVP();
        loadVotepackage();
        break;

    case '5':
        MandatoryLogin = $('#VotePackageIsLoginMandatory').val();
        DisplayTimeOut = $('#DisplayTimeOut').val();
        InformationOfVP();
        $('.page_body').addClass("KioskMode");
        resetIdleTimer(DisplayTimeOut)

        window.onload = function () {
            document.addEventListener('mousemove', function () { resetIdleTimer(DisplayTimeOut) });
            document.addEventListener('keydown', function () { resetIdleTimer(DisplayTimeOut) });
            resetIdleTimer(DisplayTimeOut);
        };
        break;
}
function backToHomeBranch() {

    window.location.replace("/home/ShowTerminal");
}

function loadVotepackage(mandatoryLogin) {
    const votePackageData = getVotePackageData();
    votePackageReferenceId = votePackageData.VotePackageReferenceId;
    $(".text1 span").empty();
    $(".wellcomeMsg").empty();
    $(".goodbyeMsg").empty();

    const formattedWelcomeMessage = votePackageData.WelcomeMessage.replace(/\n/g, '<br>');
    $(".wellcomeMsg").append(formattedWelcomeMessage + ' ');

    const votePackageTitle = toFarsiNumber(votePackageData.Title);
    $('.TopInformation').append('<span class="info">' + votePackageTitle + '</span>');

    $('.survey-mobile-login-package-title')
        .text(votePackageTitle);

    $('.survey-welcome-title')
        .text(votePackageTitle);

    VotePackageTitle = votePackageTitle;

    $('#LoginSurveyTitle').text(VotePackageTitle || '');

    $('.survey-question-header-title')
        .text(votePackageTitle);

    VotePackagegoodByeMessage = votePackageData.GoodByeMessage;
    MandatoryLogin = votePackageData.IsLoginMandatory;

    if (ProcessCount == 1) {
        $(".card-selectServices").addClass('d-none');
    }

    if (MandatoryLogin === true) {
        $(".LoginStep1").removeClass('d-none');
        window.addEventListener("load", () => {
            timeLabel.innerHTML = formatTime(TIMER_DURATION);
        });
    } else {
        forstarterVotepackage("NoMandatory");
    }
}
function getVotePackageData() {
    // Read from data attribute instead of value
    const input = document.getElementById('vote-package-data');
    if (!input) {
        //console.error("#vote-package-data input not found");
        return null;
    }

    // Get from data attribute
    const jsonStr = input.getAttribute('data-vote-package');
    if (!jsonStr || jsonStr === 'null') return null;

    try {
        return JSON.parse(jsonStr);
    } catch (e) {
        //console.error("Failed to parse JSON from data attribute:", jsonStr, e);
        return null;
    }
}

function getServicesCode(Code) {
    ProcessTypeId = Code;
    VotePackageId = null;

    $('.DataBox').addClass("animationShow", 500, "easeOutBounce");
    $(".card-selectServices").addClass('d-none');
    loadVotepackage();

    if (MandatoryLogin == true) {
        $(".LoginStep1").removeClass('d-none');
        $('.DataBox').removeClass('height400');
        $('#card-container').removeClass("height400");
    } else {
        $('.DataBox').removeClass('height400');
        $('#card-container').removeClass("height400");
    }
}
function LoadMore() {
    $('.DataBox').addClass('height400');
    $('#card-container').addClass("height400");
    $('.loadMoreTitle').addClass("d-none");
}
function StartSurvey() {
    $('#StartForm').addClass('d-none');
    $('#FormSurvey').removeClass('d-none');
}
function endOfSurvey() {
    $('#endPage').removeClass('d-none');
    $('#FormSurvey').addClass('d-none');

}
function AcceptCode() {
    $('.loginForm').addClass('d-none');
    $('#StartForm').removeClass('d-none');

}

//تایید نهایی نظرسنجی
function ConfirmTosentSurveyBtn() {
    clientCancelAutoAdvance();
    if (clientQuestionRequests) {
        if (clientExamTimer.isExpired()) showAlert('درخواست قبلی هنوز در حال پردازش است. پس از پایان آن دوباره تلاش کنید.');
        return;
    }

    const $button =
        $('#ConfirmSurveyBtn');


    if (
        $button.hasClass(
            'is-loading'
        )
    ) {
        return;
    }


    FinalSaveAllAnswerList();

}

function EndSurvey() {
    setTimeout(
        function () {
            window.history.pushState("object or string", "Title", "/Home/Survey");
        }, 1000);
}


function UpdateIsDeraftVoteAnswer() {
    clientCancelAutoAdvance();
    clientExamTimer.stop();

    $('.ConfirmTosentSurveyBox').addClass('d-none');
    $('.EndText').removeClass('d-none');
    $('.dataFirsPage').removeClass('slide-up');
    $('.DataBox').removeClass('height85');
    $('body').removeClass('slide-up');
    $('.DataBox ').addClass('d-none');
    $('.dataFirsPage').empty();
    $('.dataFirsPage').addClass('EndPage');
    $('.dataFirsPage').prepend('<div class="MobileTopData animationShow "><figure class="ServicesImage" ><img class="mellat192" src="/images/logo/logo-yaas.png"></figure><div class="form-title StartPage" id="signup"><h2 class="text1 animatTop"><img class="mellat32" src="/images/mellat32.png"></h2> <h1 class="text3 ">' + VotePackageTitle + '</h1></div></div > ');

    $('.TopInformation ').empty();
    $('.text3').empty();
    $('#backToHomeBranch').removeClass('d-none');
    const fallbackGoodbye = clientPackageType() === 2 ? 'آزمون شما با موفقیت ثبت شد.'
        : clientPackageType() === 3 ? 'اطلاعات شما با موفقیت ثبت شد.' : 'از مشارکت شما در نظرسنجی سپاسگزاریم.';
    var formattedgoodByeMessage = String(VotePackagegoodByeMessage || fallbackGoodbye).replace(String.fromCharCode(10), '<br>');
    $('.dataFirsPage ').append('<div class="EndText HaveAnimation ">' + formattedgoodByeMessage + '</div > ');


}
function DeactiveLastBtns() {

    const $confirmBtn =
        $('#ConfirmSurveyBtn');


    $confirmBtn
        .addClass(
            'disabled is-loading'
        )
        .attr(
            'aria-disabled',
            'true'
        );


    if (
        $confirmBtn
            .find(
                '.confirm-survey-spinner'
            )
            .length === 0
    ) {

        $confirmBtn.append(`

            <span
                class="confirm-survey-spinner"
                aria-hidden="true">
            </span>

        `);

    }


    $('#backToPackage')
        .addClass(
            'disabled'
        );

}

function ActiveLastBtns() {

    const $confirmBtn =
        $('#ConfirmSurveyBtn');


    $confirmBtn
        .removeClass(
            'disabled is-loading'
        )
        .removeAttr(
            'aria-disabled'
        );


    $confirmBtn
        .find(
            '.confirm-survey-spinner'
        )
        .remove();


    $('#backToPackage')
        .removeClass(
            'disabled'
        );

}

$(".tb-next").click(function () {
    let cur = $(this).closest("#tabArea").find(".tab-pan.active");
    if (jQuery(cur).next().length > 0) {
        $(".tb-prev").removeClass("hide");
        jQuery(".tab-pan").removeClass("active");
        jQuery(cur).next().addClass("active");
    }
    if (jQuery(cur).next().next().length === 0) {
        $(".tb-next").addClass("hide");
        $(".submitbtn").removeClass("hide");
    }
});

$(".tb-prev").click(function () {
    let cur = $(this).closest("#tabArea").find(".tab-pan.active");
    if (jQuery(cur).prev().length > 0) {
        $(".submitbtn").addClass("hide");
        $(".tb-next").removeClass("hide");
        jQuery(".tab-pan").removeClass("active");
        jQuery(cur).prev().addClass("active");
    }
    if (jQuery(cur).prev().prev().length === 0) {
        $(".tb-prev").addClass("hide");
    }
});

class Timer {
    constructor(duration, onTick, onComplete) {
        this.duration = duration;
        this.remainingTime = duration;
        this.startTime = null;
        this.timerId = null;
        this.onTick = onTick;
        this.onComplete = onComplete;
        this.isPaused = false;
    }

    start(withReset = true) {
        if (this.timerId) return;

        if (withReset) {
            this.reset();
        }

        this.startTime = Date.now();

        this.timerId = setInterval(() => {
            if (this.isPaused || !this.timerId) return;

            const elapsedTime = Math.floor((Date.now() - this.startTime) / 1000);
            this.remainingTime = Math.max(0, this.duration - elapsedTime);

            if (this.onTick) {
                this.onTick(this.remainingTime);
            }

            if (this.remainingTime <= 0) {
                this.stop();
                if (this.onComplete) {
                    this.onComplete();
                }
            }
        }, 1000);
    }

    stop() {
        if (this.timerId) {
            clearInterval(this.timerId);
            this.timerId = null;
        }
    }

    pause() { this.isPaused = true; }

    resume() { this.isPaused = false; }

    reset() {
        this.stop();
        this.remainingTime = this.duration;
        this.startTime = null;
        this.isPaused = false;

        if (this.onTick) {
            this.onTick(this.remainingTime);
        }
    }
}

var progressBar = document.getElementById("base-timer-progress-remaining");
var timeLabel = document.getElementById("base-timer-label");
var timerRoot = document.querySelector(".otp-timer-neo");
var timerBox = document.querySelector(".base-timer");

const countdownTimer = new Timer(
    TIMER_DURATION,
    function (remainingTime) {
        if (!progressBar || !timeLabel) return;

        timeLabel.innerHTML = formatTime(remainingTime);

        var progressPercent = (remainingTime / TIMER_DURATION) * 100;
        progressBar.style.width = progressPercent + "%";

        if (timerRoot) {
            timerRoot.classList.remove("is-warning", "is-danger");

            if (remainingTime <= 20 && remainingTime > 10) {
                timerRoot.classList.add("is-warning");
            } else if (remainingTime <= 10 && remainingTime > 0) {
                timerRoot.classList.add("is-danger");
            }
        }
    },
    function () {
        clearOtpInputs()

        $("#textotpCodeBox").removeClass("hidden");

        if (timerBox) {
            timerBox.classList.add("hidden");
        }
    }
);




function sendOtpCode() {

    if (
        !validateMobileNumber()
    ) {
        return;
    }


    const currentNumber =
        String(
            MobileNumber || ''
        )
            .replace(/\D/g, '')
            .trim();


    const oldNumber =
        String(
            OldNumber || ''
        )
            .replace(/\D/g, '')
            .trim();


    const isSameNumber =
        oldNumber !== '' &&
        oldNumber === currentNumber;


    // شماره تغییر نکرده
    // و OTP قبلی هنوز زمان دارد
    if (
        isSameNumber &&
        countdownTimer.remainingTime > 0
    ) {

        $('.LoginStep1')
            .addClass('d-none');

        $('.LoginStep2')
            .removeClass('d-none');


        $('#MobileNumberEnterByUser')
            .html(
                MobileNumber
            );


        $('.alertFild')
            .html('');


        $('.base-timer')
            .removeClass('hidden');


        closeNumberPad();

        return;
    }


    // اگر شماره عوض شده،
    // OTP جدید درخواست شود
    if (
        !isSameNumber
    ) {

        clearOtpInputs();

        countdownTimer.reset();


        if (
            typeLoad === '5'
        ) {

            changeWaitForOTP(
                true
            );

        }

    }


    $('#MobileNumberEnterByUser')
        .html(
            MobileNumber
        );


    startWebOtpListener();

    sendOtpCodeSms(
        1
    );


    $('#MobileNumber')
        .css(
            'border',
            'none'
        );


    $('.base-timer__path-remaining.arc')
        .css(
            'color',
            '#2cc570'
        );


    closeNumberPad();
}

var mobile;
var mobileNew;
//function validateMobileNumber() {


//    mobile = $('#MobileNumber').val();
//    mobile = (mobile * 1).toString();
//    mobile = "98" + mobile;
//    MobileNumber = mobile.replace(/\D/g, '').trim();
//    const regexp = /^989\d{9}$/;


//    $('#MobileNumber').css("border-bottom", "1px solid #ccc");
//    $('.alertFild').html('');

//    if (MobileNumber === "") {
//        $('.alertFild').html(' شماره موبایل را وارد نمایید.').show(500);
//        $('#MobileNumber').css("border", "3px solid #fd282869").show(500);
//        return false;
//    }

//    if (!regexp.test(MobileNumber)) {
//        $('#MobileNumber').css("border", "3px solid #fd282869").show(500);
//        $('.alertFild').html('شماره وارد شده معتبر نمی باشد.').show(500);
//        return false;
//    }
//    return true;
//}
function validateMobileNumber() {
    let raw = toLatinDigits(($('#MobileNumber').val() || '').trim());
    mobile = (raw * 1).toString();
    mobile = "98" + mobile;
    MobileNumber = mobile.replace(/\D/g, '').trim();
    const regexp = /^989\d{9}$/;

    $('#MobileNumber').css("border-bottom", "1px solid #ccc");
    $('.alertFild').html('');

    if (MobileNumber === "") {
        $('.alertFild').html(' شماره موبایل را وارد نمایید.').show(500);
        $('#MobileNumber').css("border", "3px solid #fd282869").show(500);
        return false;
    }

    if (!regexp.test(MobileNumber)) {
        $('#MobileNumber').css("border", "3px solid #fd282869").show(500);
        $('.alertFild').html('شماره وارد شده معتبر نمی باشد.').show(500);
        return false;
    }
    return true;
}


$(document).on(
    'click',
    '#sendOtpBtn',
    function (event) {

        event.preventDefault();


        if (
            $(this).prop('disabled')
        ) {
            return;
        }


        sendOtpCode();
    }
);

function sendOtpCodeSms(VoterLoginMethodType) {

    $.ajax({

        type: "POST",

        dataType: "JSON",

        url: "/Home/SendOtp",

        data: {

            FirstName: "",

            LastName: "",

            GenderId: "",

            MobileNo:
                toLatinDigits(
                    MobileNumber
                ),

            CustomerNo: "",

            LastVerificationCode: "",

            LastVerificationCodeSendDateTime: "",

            VerificationCodeSendCount: "",

            LastWrongLoginDateTime: "",

            LastWrongLoginCount: "",

            EnteredOtp: "",

            VoterLoginMethod:
                VoterLoginMethodType,

            TrackingCode:
                $("#TrackingCode").val()
        },

        beforeSend: function (xhr) {
            const token =
                getJwtToken();

            if (token) {

                xhr.setRequestHeader(
                    'Authorization',
                    'Bearer ' + token
                );

            }

            setSendOtpLoading(
                true
            );

        },

        success: function (data) {

            if (data.success) {

                // صفحه ورود شماره مخفی شود
                $(".LoginStep1")
                    .addClass("d-none");


                // صفحه OTP نمایش داده شود
                $(".LoginStep2")
                    .removeClass("d-none");


                // بخش تایمر نمایش داده شود
                $(".base-timer")
                    .removeClass("hidden");


                // دکمه ارسال مجدد فعلاً مخفی باشد
                $("#textotpCodeBox")
                    .addClass("hidden");


                // چون OTP جدید واقعاً ارسال شده،
                // تایمر باید از ابتدا شروع شود
                countdownTimer.reset();
                countdownTimer.start();


                // پاک کردن خطا
                $(".alertFild")
                    .html("");


                // نمایش شماره‌ای که OTP برای آن ارسال شده
                $("#MobileNumberEnterByUser")
                    .html(
                        MobileNumber
                    );

            }
            else {

                const errorDescription =
                    data?.operationErrors?.[0]?.description
                    ??
                    "ارسال کد با خطا مواجه شد.";


                $(".alertFild")
                    .html(
                        errorDescription
                    );


                $("#MobileNumberEnterByUser")
                    .html(
                        MobileNumber
                    );


                const resultError =
                    data?.operationErrors?.[0]?.code;


                switch (resultError) {

                    case 7:

                        showAlert(
                            errorDescription
                        );

                        break;


                    case 19:

                        showAlert(
                            errorDescription
                        );

                        break;


                    default:

                        showAlert(
                            errorDescription
                        );

                        break;
                }
            }
        },


        error: function (
            jqXHR,
            textStatus,
            errorThrown
        ) {

            console.error(
                "SendOtp Error:",
                {
                    status:
                        jqXHR.status,

                    response:
                        jqXHR.responseJSON,

                    responseText:
                        jqXHR.responseText,

                    textStatus:
                        textStatus,

                    errorThrown:
                        errorThrown
                }
            );


            showAlert(
                "خطا ! لطفا با ادمین سیستم تماس بگیرید"
            );
        },
        complete: function () {

            setSendOtpLoading(
                false
            );

        }

    });
}


let webOtpController = null;

function startWebOtpListener() {

    if (
        !('OTPCredential' in window) ||
        !navigator.credentials
    ) {
        return;
    }


    // اگر listener قبلی وجود دارد، لغوش کن
    if (webOtpController) {
        webOtpController.abort();
    }


    webOtpController =
        new AbortController();


    navigator.credentials.get({

        otp: {
            transport: ['sms']
        },

        signal:
            webOtpController.signal

    })
        .then(function (otp) {

            if (
                !otp ||
                !otp.code
            ) {
                return;
            }


            const code =
                String(otp.code)
                    .replace(/\D/g, '');


            const otpInputs =
                document.querySelectorAll(
                    '.otp-input'
                );


            otpInputs.forEach(
                function (
                    input,
                    index
                ) {

                    input.value =
                        code[index]
                            ? toPersianDigits(
                                code[index]
                            )
                            : '';

                }
            );


            // فوکوس روی آخرین input
            if (
                otpInputs.length
            ) {

                const lastIndex =
                    Math.min(
                        code.length - 1,
                        otpInputs.length - 1
                    );


                if (
                    lastIndex >= 0
                ) {
                    otpInputs[
                        lastIndex
                    ].focus();
                }

            }


            // اگر خواستی بعد از پر شدن
            // خودکار تایید هم انجام شود:
            /*
            if (
                code.length ===
                otpInputs.length
            ) {

                setTimeout(
                    function () {
                        VerifiedOtp();
                    },
                    300
                );

            }
            */

        })
        .catch(
            function (error) {

                if (
                    error.name ===
                    'AbortError'
                ) {
                    return;
                }


                console.log(
                    'WebOTP:',
                    error
                );

            }
        );
}

function SendAgain() {

    $('#textotpCodeBox').addClass("hidden");
    $('.base-timer').removeClass("hidden");
    $('.base-timer__path-remaining.arc').css('color', '#49cf67');
    // Reset the timer
    //countdownTimer.reset();

    //// Restart the timer
    //countdownTimer.start();

    if (typeLoad === '5') {
        changeWaitForOTP(true)
    }

    // Clear any previous OTP input
    $('#otpInput').val('');
    startWebOtpListener();
    sendOtpCodeSms(1);
}



// Utility function to format time
function formatTime(time) {
    const minutes = Math.floor(time / 60);
    const seconds = time % 60;

    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}





function clearInterval() {
    count = 0;
}

function display(val) {
    if (val < 10) {
        val = "0" + val;
    }
    else if (val == 10) {

    }
    $(".display").text(val);
}

var voterReferenceId;

function VerifiedOtp() {

    var CodeOtp =
        getOtpValue();


    if (
        CodeOtp === ""
    ) {

        $('.alertFild')
            .html(
                'کد ارسال شده را وارد نمایید.'
            );

        return;
    }


    var $verifyButton =
        $('#verifyOtpBtn');


    // جلوگیری از چند کلیک
    if (
        $verifyButton.prop('disabled')
    ) {
        return;
    }


    // حالت Loading
    $verifyButton
        .prop(
            'disabled',
            true
        )
        .html(`
            <span
                class="spinner-border spinner-border-sm"
                role="status"
                aria-hidden="true">
            </span>

            <span class="ms-2">
                در حال بررسی...
            </span>
        `);


    $.ajax({

        type: "POST",

        dataType: "JSON",

        url: "/Home/VerifyOtp",

        data: {

            MobileNumber:
                MobileNumber,

            EnteredOtp:
                toLatinDigits(
                    CodeOtp
                ),

            VoteRequestSmsId:
                ''
        },


        success: function (data) {

            if (
                data.success
            ) {

                forstarterVotepackage();

                voterReferenceId =
                    data.data;

            }
            else {

                showAlert(
                    data.operationErrors?.[0]?.description
                    ||
                    'کد وارد شده صحیح نمی‌باشد.'
                );

            }


            closeNumberPad();

        },


        error: function (
            jqXHR,
            textStatus,
            errorThrown
        ) {

            console.error(
                'VerifyOtp Error:',
                {
                    status:
                        jqXHR.status,

                    response:
                        jqXHR.responseJSON,

                    textStatus:
                        textStatus,

                    errorThrown:
                        errorThrown
                }
            );


            showAlert(
                'خطا! لطفا با ادمین سیستم تماس بگیرید'
            );

        },


        complete: function () {

            // برگشت دکمه از Loading
            $verifyButton
                .prop(
                    'disabled',
                    false
                )
                .html(
                    'تایید کد'
                );


            if (
                typeLoad === '5'
            ) {

                isWaitForOTP =
                    false;

                cancelOtpTimeout();

            }

        }

    });

}


function setSendOtpLoading(
    isLoading
) {

    const $button =
        $('#sendOtpBtn');


    $button
        .prop(
            'disabled',
            isLoading
        )
        .toggleClass(
            'is-loading',
            isLoading
        )
        .attr(
            'aria-busy',
            isLoading
                ? 'true'
                : 'false'
        );
}
function showAlert(textAlert) {
    $('.alert').addClass("show");
    $('.alert').removeClass("hide");
    $('.alert').addClass("showAlert");
    $('.alert .msg').empty();
    $('.alert .msg').append(textAlert);

    setTimeout(function () {
        $('.alert').removeClass("show");
        $('.alert').addClass("hide");
    }, 5000);
}


$('.close-btn').click(function () {
    $('.alert').removeClass("show");
    $('.alert').addClass("hide");

});
var OldNumber = null;

function editNumber() {

    // شماره‌ای که OTP برای آن ارسال شده
    OldNumber =
        String(
            MobileNumber
            ||
            $('#MobileNumberEnterByUser').text()
            ||
            ''
        )
            .replace(/\D/g, '')
            .trim();


    $('.LoginStep2')
        .addClass('d-none');

    $('.LoginStep1')
        .removeClass('d-none');

    $('.alertFild')
        .html('');

}

function forstarterVotepackage(statusMandatory) {
    clientRenderExamIntro();
    if (statusMandatory == 'NoMandatory') {
        setTimeout(function () {

            $(".LoginStep1").removeClass('Opacity1');
            $(".DataBox ").removeClass('start-animation');
            $(".DataBox ").removeClass('animationShow');
        }, 0);

        setTimeout(function () {


            $('.LoginStep2').addClass('d-none');
            $('.LoginStep1').addClass('d-none');
            $(".LoginStep1").addClass('Opacity0');
            $('.DataBox').addClass('animationShow');
            $('.DataBox').addClass('start-animation');
            $('.starterVotepackage').removeClass('d-none');
        }, 0);

    } else {
        setTimeout(function () {

            $(".LoginStep1").removeClass('Opacity1');
            $(".DataBox ").removeClass('start-animation');
            $(".DataBox ").removeClass('animationShow');
        }, 0);

        setTimeout(function () {

            $('.LoginStep2').addClass('d-none');
            $('.LoginStep1').addClass('d-none');
            $(".LoginStep1").addClass('Opacity0');
            $('.DataBox').addClass('animationShow');
            $('.DataBox').addClass('start-animation');
            $('.starterVotepackage').removeClass('d-none');
        }, 1200);

    }
}

let isPreviousQuestionLoading = false;


function setPreviousButtonLoading(
    isLoading
) {

    const $previousBtn =
        $('#previousBtn');


    $previousBtn
        .toggleClass(
            'is-loading',
            isLoading
        );


    if (
        isLoading
    ) {

        $previousBtn
            .prop(
                'disabled',
                true
            );

    }
    else {

        /*
         * اگر روی سوال اول هستیم
         * همچنان غیرفعال بماند
         */
        $previousBtn
            .prop(
                'disabled',
                currentStep <= 0
            );

    }

}

function StartVotePackage() {
    if (clientFirstQuestionLoaded || clientQuestionRequests || clientExamTimer.isExpired()) return;
    clientBeginQuestionRequest();

    $('#content').css("opacity", "1");
    $('.starterVotepackage').addClass('d-none');
    $('#votePackageBox').removeClass('d-none');
    $('#votePackageBox').addClass('slide-up');
    $('.DataBox ').addClass('height85');
    $('.StartPage').addClass('slide-up');
    $('.dataFirsPage').addClass('slide-up');
    $('#backToHomeBranch').addClass('d-none');
    const VotePackageReferenceIdFromSMS = $('#VotePackageReferenceId').val();

    $.ajax({
        type: "POST",
        dataType: 'JSOn',
        url: '/Home/FirstQuestion',
        data: {
            votePackageId: votePackageIdData,
            votePackageReferenceId: VotePackageReferenceIdFromSMS || votePackageReferenceId
        },

        success: function (data) {
            if (data?.success === false || !data?.data?.voteQuestion) {
                clientRestoreWelcome();
                showAlert(data?.operationErrors?.[0]?.description || data?.validationErrors?.[0]?.description || "اطلاعات اولین سوال دریافت نشد.");
                return;
            }

            updateEstimatedProgress(
                data?.data?.estimatedProgress
            );
            GetTypeQuestionAndLoadDetails(data)
            setTextareaRowsByMaxLength();

            $("#questionText").empty();
            $("#questionText").append(' ' + data.data.voteQuestion.title + ' ');

            $("#infoQuestion").empty();
            var infoQuestion = data.data.voteQuestion.validationMessage;
            if (infoQuestion !== null) {
                $("#infoQuestion").append(' ' + data.data.voteQuestion.validationMessage + ' ');
            }

            $("#isMandatory").val('' + data.data.isMandatory + '');

            var thisQuestionNuber = currentStep + 1;
            thisQuestionNuber = toFarsiNumber(thisQuestionNuber);
            $(".CounterQuestion").empty();
            $(".CounterQuestion").append('' + thisQuestionNuber + '');

            var isMandatorySetStar = $('#isMandatory').val();

            if (
                isMandatorySetStar == "true" &&
                Number(data.data.voteQuestionTypeId) !==
                DISPLAY_CONTENT_TYPE_ID
            ) {

                $(".isMandatoryQuestion")
                    .removeClass('d-none');

            } else {

                $(".isMandatoryQuestion")
                    .addClass('d-none');
            }
            clientFirstQuestionLoaded = true;
            // Start once after first question is rendered.
            clientExamTimer.start();
        },
        error: function () {
            clientRestoreWelcome();
            showAlert('خطا در دریافت اطلاعات اولین سوال. دوباره تلاش کنید.');
        },
        complete: clientEndQuestionRequest
    });

}

function clientRestoreWelcome() {
    $('.starterVotepackage').removeClass('d-none');
    $('#votePackageBox').addClass('d-none').removeClass('slide-up');
    $('.DataBox').removeClass('height85');
    $('.StartPage, .dataFirsPage').removeClass('slide-up');
}

function getDisplayContentData(questionData) {

    const voteQuestion =
        questionData?.voteQuestion || {};

    const description =
        voteQuestion.description
        ?? questionData?.description
        ?? '';

    const medias =
        questionData?.voteQuestionMedias
        ?? voteQuestion?.voteQuestionMedias
        ?? [];

    return {
        description: description,
        medias: Array.isArray(medias)
            ? medias
            : []
    };
}


function renderDisplayContent(questionData, $container) {

    const displayContent =
        getDisplayContentData(questionData);

    const $wrapper = $(`
        <div class="survey-display-content"></div>
    `);


    // ===============================
    // متن
    // ===============================

    if (
        displayContent.description &&
        displayContent.description.trim()
    ) {

        const $description = $(`
            <div class="survey-display-content-text"></div>
        `);

        $description.text(
            displayContent.description
        );

        $wrapper.append(
            $description
        );
    }


    // ===============================
    // تصاویر
    // ===============================

    const medias =
        [...displayContent.medias]
            .sort(function (a, b) {

                return (
                    Number(a.orderIndex || 0)
                    -
                    Number(b.orderIndex || 0)
                );

            });


    medias.forEach(
        function (media) {

            if (!media?.imageUrl) {
                return;
            }


            const $media = $(`
                <figure class="survey-display-content-media">

                    <div class="survey-display-content-image-wrap">

                        <img
                            class="survey-display-content-image"
                            alt=""
                        />

                        <span class="survey-display-content-zoom">
                            ${zoomSvg}
                        </span>

                    </div>

                </figure>
            `);


            $media
                .find('.survey-display-content-image')
                .attr(
                    'src',
                    media.imageUrl
                );


            if (
                media.caption &&
                media.caption.trim()
            ) {

                const $caption = $(`
                    <figcaption
                        class="survey-display-content-caption"
                    ></figcaption>
                `);

                $caption.text(
                    media.caption
                );

                $media.append(
                    $caption
                );
            }


            $wrapper.append(
                $media
            );

        }
    );


    $container.append(
        $wrapper
    );
}

$(document).on(
    'click',
    '.survey-display-content-image-wrap',
    function (e) {

        e.preventDefault();
        e.stopPropagation();


        const src =
            $(this)
                .find(
                    '.survey-display-content-image'
                )
                .attr('src');


        if (!src) {
            return;
        }


        $('#imgModalSrc')
            .attr(
                'src',
                src
            );


        $('#imgModal')
            .addClass(
                'is-open'
            );
    }
);

//گرفتن کد سوال در پکیج و لود در قسمت جزییات نوع سوال
function GetTypeQuestionAndLoadDetails(data) {
    clientCancelAutoAdvance();

    QuestionTypeId = data.data.voteQuestionTypeId;

    const isDisplayContent =
        Number(QuestionTypeId) ===
        DISPLAY_CONTENT_TYPE_ID;


    $('.TextNext').text(
        clientPackageType() === 3 ? 'ادامه' : isDisplayContent ? 'بعدی' : 'ذخیره و بعدی'
    );

    //QuestionTypeId = 12
    $('#DetailsQuestion').empty();
    $('#votePackageDetailId').empty();
    $('#votePackageDetailId').val(data.data.votePackageDetailId);
    $("#QuestionTypeIdthis").val(data.data.voteQuestionTypeId);
    $("#displayType").val(data.data.displayType);
    $("#isMandatory").val('');
    $("#isMandatory").val(data.data.isMandatory);
    votePackageDetailId = $('#votePackageDetailId').val(data.data.votePackageDetailId)
    $('#DetailsQuestion')
        .removeClass('composition-mode');

    switch (QuestionTypeId) {

        //انتخابی
        case 1:
            if (data.data.displayType == 2) {
                var items = data.data.voteQuestionItemDtoList || [];
                var questionTitle = data.data.title || "انتخاب کنید";
                var uniqueId = data.data.voteQuestionId || Math.floor(Math.random() * 10000);
                var selectionMode = data.data.upperLimitChosenCount > 1 ? "multiple" : "single";
                var isMultiple = data.data.upperLimitChosenCount > 1;
                var maxSelection = data.data.upperLimitChosenCount || "";
                var minSelection = data.data.lowerLimitChosenCount || "";
                var closeOnSelect = !isMultiple;
                var searchable = true;

                var placeholderText = isMultiple
                    ? "جستجو و انتخاب گزینه‌ها..."
                    : "جستجو و انتخاب گزینه...";

                var html = `
                <div class="mobile-combo-container"
                     id="container-${uniqueId}"
                     data-selection-mode="${selectionMode}"
                     data-max-selection="${maxSelection}"
                     data-min-selection="${minSelection}"
                     data-close-on-select="${closeOnSelect}"
                     data-searchable="${searchable}">
         

                    <div class="combo-trigger" id="trigger-${uniqueId}">
                        <span class="trigger-text" id="triggerText-${uniqueId}">${placeholderText}</span>
                        <span class="combo-arrow"></span>
                    </div>

                    <div class="combo-overlay" id="overlay-${uniqueId}"></div>

                    <div class="combo-sheet" id="sheet-${uniqueId}">
                        <div class="sheet-header">
                            <div class="sheet-handle"></div>

                            <div class="sheet-title-row">
                                <span class="sheet-title">${questionTitle}</span>
                                <button type="button" class="sheet-close" id="close-${uniqueId}">&times;</button>
                            </div>

                            ${searchable ? `
                            <div class="sheet-search-wrapper">
                                <input type="text"
                                       id="search-${uniqueId}"
                                       class="sheet-search-input"
                                       placeholder="${isMultiple ? 'چند گزینه را جستجو کنید...' : 'گزینه را جستجو کنید...'}"
                                       autocomplete="off">
                            </div>` : ""}

                            <div class="selection-hint" id="hint-${uniqueId}" style="display:none;"></div>
                        </div>

                        <div class="sheet-body">
                            <ul class="sheet-list" id="list-${uniqueId}">`;

                for (var i = 0; i < items.length; i++) {
                    html += `
                        <li class="sheet-option"
                            data-value="${items[i].voteQuestionItemId}"
                            data-label="${items[i].title}">
                            <div class="option-check ${isMultiple ? 'is-checkbox' : 'is-radio'}"></div>
                            <div class="option-info">
                                <span class="option-title">${items[i].title}</span>
                                ${items[i].imageUrl ? `<div class="option-image-wrapper"><img class="option-image" src="${items[i].imageUrl}" alt="${items[i].title}"><span class="option-zoom-icon">${zoomSvg}</span></div>` : ''}
                            </div>
                        </li>`;

                }

                html += `
                            </ul>
                            <div class="empty-state" id="empty-${uniqueId}" style="display:none;">موردی یافت نشد</div>
                        </div>
                    </div>

                    <div class="combo-tags" id="tags-${uniqueId}"></div>

                    <input type="hidden"
                           name="Answers[${uniqueId}].Value"
                           id="hidden-${uniqueId}"
                           class="combo-hidden-value" />
                </div>`;

                $('#DetailsQuestion').append(html);
                initMobileCombobox(uniqueId);
            } else {
                $('.LimitDataDetails').empty();

                if (data.data.upperLimitChosenCount > 1) {
                    for (var option = 0; option < data.data.voteQuestionItemDtoList.length; option++) {
                        var item = data.data.voteQuestionItemDtoList[option];
                        var imgSrc = item.imageUrl;
                        var titleHtml = item.title ? item.title : '';

                        $('#DetailsQuestion').append(
                            '<div class="inputGroup checkbox">' +
                            '<input class="multiType" id="voteQuestionItem' + option + '" name="voteQuestionItem" value="' + item.voteQuestionItemId + '" type="checkbox" />' +
                            '<label for="voteQuestionItem' + option + '">' +
                            titleHtml +
                            (imgSrc ?
                                '<div class="vote-option-image-wrapper">' +
                                '<img class="vote-option-image" src="' + imgSrc + '" alt="" />' +
                                '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                '</div>' : '') +
                            '</label>' +
                            '</div>'
                        );
                    }
                } else {
                    for (var option = 0; option < data.data.voteQuestionItemDtoList.length; option++) {
                        var item = data.data.voteQuestionItemDtoList[option];
                        var imgSrc = item.imageUrl;
                        var titleHtml = item.title ? item.title : '';

                        $('#DetailsQuestion').append(
                            '<div class="inputGroup">' +
                            '<input id="voteQuestionItem' + option + '" name="voteQuestionItem" value="' + item.voteQuestionItemId + '" type="radio" />' +
                            '<label for="voteQuestionItem' + option + '">' +
                            titleHtml +
                            (imgSrc ?
                                '<div class="vote-option-image-wrapper">' +
                                '<img class="vote-option-image" src="' + imgSrc + '" alt="" />' +
                                '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                '</div>' : '') +
                            '</label>' +
                            '</div>'
                        );
                    }
                }




                $('.LimitDataDetails').append('<input id="voteQuestionItemMin" value="' + data.data.lowerLimitChosenCount + '" type="hidden" /> <input id="voteQuestionItemMax" value="' + data.data.upperLimitChosenCount + '" type="hidden" />')
            }

            break;
        case 2:

            break;
        //عددی
        case 3:
            $('#DetailsQuestion').append('<div class="FormInputs"><input class="inputFild" min="' + data.data.lowerLimitNumericValue + '" max="' + data.data.upperLimitNumericValue + '" type="number" placeholder="ورود عدد"  onkeydown="if(event.keyCode == 13) eventHandlerFunc(event)" id="getNumber" name="getNumber" /><div class="material-form__focus-animation"></div><p class="error-text hidden">'
                + data.data.voteQuestion.validationMessage + '</p></div>');
            break;
        //تشریحی
        case 4: {

            const maxLength =
                Number(
                    data.data.stringMaxLength
                );


            const validationMessage =
                data.data.voteQuestion
                    ?.validationMessage
                ??
                '';


            let answerControl = '';


            if (
                maxLength <= 50
            ) {

                answerControl = `
            <input
                class="inputFild"
                type="text"
                placeholder=""
                id="textAreaDec"
                name="textAreaDec"
                maxlength="${maxLength}"
                autocomplete="off"
                oninput="CountContentChar(this, ${maxLength})"
                onkeydown="if(event.keyCode == 13) eventHandlerFunc(event)"
            />
        `;

            }
            else {

                answerControl = `
            <textarea
                class="inputFildText"
                placeholder=""
                rows="4"
                id="textAreaDec"
                name="textAreaDec"
                maxlength="${maxLength}"
                oninput="CountContentChar(this, ${maxLength})"
                onkeydown="if(event.keyCode == 13) eventHandlerFunc(event)"
            ></textarea>
        `;

            }


            $('#DetailsQuestion')
                .append(`
            <div class="FormInputs">

                ${answerControl}

                <div class="material-form__focus-animation">
                </div>

                <p class="error-text hidden">
                    ${validationMessage}
                </p>

            </div>
        `);


            $('#DetailsQuestion')
                .append(`
            <div id="charCount">
                ${maxLength} / 0
            </div>
        `);


            break;
        }

        //تاریخی
        case 5:

            $('#DetailsQuestion').append('<div class="FormInputs"><input class="inputFild" type="text" placeholder="انتخاب تاریخ"  data-jdp data-jdp-min-date="'
                + data.data.lowerLimitDateValue + '" data-jdp-max-date="' + data.data.upperLimitDateValue + '" data-jdp-only-date id="getDate" /><div class="material-form__focus-animation"></div><p class="error-text hidden">'
                + data.data.voteQuestion.validationMessage + '</p></div>');

            break;

        //ورودی معتبر
        case 6:
            $('#DetailsQuestion').append('<div class="FormInputs"><input class="inputFild"  type="text" pattern="'
                + data.data.voteQuestion.inputPatternList.pattern + '" placeholder="' + data.data.voteQuestion.inputPatternList.title + '" onkeydown="if(event.keyCode == 13) eventHandlerFunc(event)" id="textAreaDec" onkeydown="myFunction()" /><div class="material-form__focus-animation"></div><p class="error-text hidden">'
                + data.data.voteQuestion.validationMessage + '</p></div>');

            break;

        //star
        case 10:

            if (data.data.upperLimitNumericValue == 3) {
                $('#DetailsQuestion').append('<div class= "starRating" ><div class="stars"><form class="flex-row-revers" action=""><input class="star star-3"  value="3" id="star-3" type="radio" name="star" /><label class="star star-3" for="star-3"></label><input class="star star-2"  value="2" id="star-2" type="radio" name="star" /><label class="star star-2" for="star-2"></label><input class="star star-1"  value="1" id="star-1" type="radio" name="star" /><label class="star star-1" for="star-1"></label></form></div></div > ');
            }


            if (data.data.upperLimitNumericValue == 5) {
                $('#DetailsQuestion').append('<div class= "starRating" ><div class="stars"><form class="flex-row-revers" action=""><input class="star star-5" id="star-5" value="5" type="radio" name="star" /><label class="star star-5" for="star-5"></label><input class="star star-4" id="star-4" value="4" type="radio" name="star" /><label class="star star-4" for="star-4"></label><input class="star star-3"  value="3" id="star-3" type="radio" name="star" /><label class="star star-3" for="star-3"></label><input class="star star-2"  value="2" id="star-2" type="radio" name="star" /><label class="star star-2" for="star-2"></label><input class="star star-1"  value="1" id="star-1" type="radio" name="star" /><label class="star star-1" for="star-1"></label></form></div></div > ');
            }

            break;
        //range
        case 11:
            var ToFaUpperLimitNumericValue = toFarsiNumber(data.data.upperLimitNumericValue);
            var ToFaLowerLimitNumericValue = toFarsiNumber(data.data.lowerLimitNumericValue);
            $('#DetailsQuestion').append('<div class="Rangeslider"><span class="range-slider "><input dir="ltr" class="slider" id="rangevalueInput" data-default-unset="true" value="" min="'
                + data.data.lowerLimitNumericValue + '" max="'
                + data.data.upperLimitNumericValue + '" name="rangeslider" type="range" oninput="updateSlider(this)"><span class="slider-container"><span class="bar persian-digits"><span style="width: 0%;"></span></span><span class="bar-btn" style="left: 0%;"><span></span></span></span></span><div class="minMaxNumber"><div class="minnumber">'
                + ToFaUpperLimitNumericValue + '</div> <div class="maxnumber">'
                + ToFaLowerLimitNumericValue + '</div></div></div><span class="alertRageSlider"></span>');

            break;

        // case 12: combo box با قابلیت multi-select و سرچ
        case 12:
            var items = data.data.dataSourceItemDtoList || [];
            var questionTitle = data.data.title || "انتخاب کنید";
            var uniqueId = data.data.voteQuestionId || Math.floor(Math.random() * 10000);
            var selectionMode = (data.data.selectionMode || "single").toLowerCase();
            var isMultiple = data.data.upperLimitChosenCount > 1;
            var maxSelection = data.data.upperLimitChosenCount || "";
            var minSelection = data.data.lowerLimitChosenCount || "";
            var closeOnSelect = !isMultiple;
            var searchable = true;

            var placeholderText = isMultiple
                ? "جستجو و انتخاب گزینه‌ها..."
                : "جستجو و انتخاب گزینه...";

            var html = `
                <div class="mobile-combo-container"
                     id="container-${uniqueId}"
                     data-selection-mode="${selectionMode}"
                     data-max-selection="${maxSelection}"
                     data-min-selection="${minSelection}"
                     data-close-on-select="${closeOnSelect}"
                     data-searchable="${searchable}">
         

                    <div class="combo-trigger" id="trigger-${uniqueId}">
                        <span class="trigger-text" id="triggerText-${uniqueId}">${placeholderText}</span>
                        <span class="combo-arrow"></span>
                    </div>

                    <div class="combo-overlay" id="overlay-${uniqueId}"></div>

                    <div class="combo-sheet" id="sheet-${uniqueId}">
                        <div class="sheet-header">
                            <div class="sheet-handle"></div>

                            <div class="sheet-title-row">
                                <span class="sheet-title">${questionTitle}</span>
                                <button type="button" class="sheet-close" id="close-${uniqueId}">&times;</button>
                            </div>

                            ${searchable ? `
                            <div class="sheet-search-wrapper">
                                <input type="text"
                                       id="search-${uniqueId}"
                                       class="sheet-search-input"
                                       placeholder="${isMultiple ? 'چند گزینه را جستجو کنید...' : 'گزینه را جستجو کنید...'}"
                                       autocomplete="off">
                            </div>` : ""}

                            <div class="selection-hint" id="hint-${uniqueId}" style="display:none;"></div>
                        </div>

                        <div class="sheet-body">
                            <ul class="sheet-list" id="list-${uniqueId}">`;

            for (var i = 0; i < items.length; i++) {
                html += `
                        <li class="sheet-option"
                            data-value="${items[i].dataSourceItemId}"
                            data-label="${items[i].title}">

                            <div class="option-check ${isMultiple ? 'is-checkbox' : 'is-radio'}"></div>

                            <div class="option-info">
                                <span class="option-title">${items[i].title}</span>
                                ${items[i].imageUrl ? `<div class="option-image-wrapper"><img class="option-image" src="${items[i].imageUrl}" alt="${items[i].title}"><span class="option-zoom-icon">${zoomSvg}</span></div>` : ''}
                            </div>
                        </li>`;
            }

            html += `
                            </ul>
                            <div class="empty-state" id="empty-${uniqueId}" style="display:none;">موردی یافت نشد</div>
                        </div>
                    </div>

                    <div class="combo-tags" id="tags-${uniqueId}"></div>

                    <input type="hidden"
                           name="Answers[${uniqueId}].Value"
                           id="hidden-${uniqueId}"
                           class="combo-hidden-value" />
                </div>`;

            $('#DetailsQuestion').append(html);
            initMobileCombobox(uniqueId);
            break;
        case 13:

            renderComposition(
                data.data
            );

            break;

        case 14:

            renderDisplayContent(
                data.data,
                $('#DetailsQuestion')
            );

            break;

        case FILE_UPLOAD_TYPE_ID:

            renderFileQuestion(
                data
            );

            break;

        default:
    }
}


function renderComposition(
    composition
) {

    if (!composition) {
        return;
    }


    const children =
        Array.isArray(
            composition.children
        )
            ? composition.children
            : [];


    currentComposition = {

        parent:
            composition,

        children:
            [...children],

        isInLoop:
            composition.isInLoop === true
            ||
            String(
                composition.isInLoop
            ).toLowerCase() === 'true'

    };


    currentComposition.children.sort(
        function (a, b) {

            return (
                Number(a.orderIndex || 0)
                -
                Number(b.orderIndex || 0)
            );

        }
    );


    compositionInstanceCounter =
        0;


    $('#DetailsQuestion')
        .empty();


    $('#DetailsQuestion')
        .append(`

            <div class="composition-repeat-shell">

                ${currentComposition.isInLoop
                ? `
                            <div class="composition-repeat-top">

                                <div>
                                    <div class="composition-repeat-top-title">
                                        موارد ثبت‌شده
                                    </div>

                                    <div class="composition-repeat-top-subtitle">
                                        هر مورد را می‌توانید باز کرده و ویرایش کنید.
                                    </div>
                                </div>

                                <div class="composition-repeat-counter">
                                    <span id="composition-repeat-count">۱</span>
                                    مورد
                                </div>

                            </div>
                          `
                : ''
            }


                <div
                    id="composition-repeat-list"
                    class="composition-repeat-list">
                </div>


                 ${currentComposition.isInLoop
            ? `
                            <div
                                id="composition-repeat-actions"
                                class="composition-repeat-actions">

                                <button
                                    type="button"
                                    id="addCompositionInstanceBtn"
                                    class="composition-add-btn">

                                    <span class="composition-add-icon">
                                        +
                                    </span>

                                    <span>
                                        افزودن مورد دیگر
                                    </span>

                                </button>

                            </div>`

                : ''
            }

            </div>

        `);


    addCompositionInstance();
}

function restoreCompositionInstanceAnswers(
    $instance,
    initialAnswers
) {

    if (
        !$instance ||
        !$instance.length ||
        !Array.isArray(initialAnswers) ||
        initialAnswers.length === 0
    ) {
        return;
    }


    initialAnswers.forEach(
        function (answer) {

            if (!answer) {
                return;
            }


            const detailId =
                answer.VotePackageDetailId
                ??
                answer.votePackageDetailId;


            if (!detailId) {
                return;
            }


            const $question =
                $instance.find(
                    '.composition-question[data-detail-id="'
                    +
                    detailId
                    +
                    '"]'
                );


            if (!$question.length) {
                return;
            }


            const questionType =
                Number(
                    $question.attr(
                        'data-question-type'
                    )
                );


            const instanceKey =
                $question.attr(
                    'data-instance-key'
                )
                ||
                $instance.attr(
                    'data-instance-key'
                );


            const valueString =
                answer.ValueString
                ??
                answer.valueString
                ??
                '';


            const valueNumeric =
                answer.ValueNumeric
                ??
                answer.valueNumeric;


            const valueDate =
                answer.ValueDateTimePersian
                ??
                answer.valueDateTimePersian
                ??
                answer.ValueDateTime
                ??
                answer.valueDateTime
                ??
                '';


            const dataSourceItemId =
                answer.DataSourceItemId
                ??
                answer.dataSourceItemId;


            const answerItems =
                answer.VoteAnswerDetailQuestionItem
                ??
                answer.voteAnswerDetailQuestionItem
                ??
                [];


            switch (
            questionType
            ) {

                /*
                 * انتخابی
                 */
                case 1: {

                    /*
                     * حالت Combo / DataSource
                     */
                    if (
                        dataSourceItemId !== undefined &&
                        dataSourceItemId !== null &&
                        dataSourceItemId !== ''
                    ) {

                        const $combo =
                            $question.find(
                                '.combo-hidden-value'
                            );


                        if ($combo.length) {

                            $combo
                                .val(
                                    String(
                                        dataSourceItemId
                                    )
                                )
                                .trigger(
                                    'change'
                                );

                        }

                    }


                    /*
                     * حالت Radio / Checkbox
                     */
                    if (
                        Array.isArray(
                            answerItems
                        )
                    ) {

                        answerItems.forEach(
                            function (item) {

                                const itemId =
                                    item.VoteQuestionItemId
                                    ??
                                    item.voteQuestionItemId;


                                if (
                                    itemId === undefined ||
                                    itemId === null
                                ) {
                                    return;
                                }


                                $question
                                    .find(
                                        'input[name="voteQuestionItem-'
                                        +
                                        detailId
                                        +
                                        '-'
                                        +
                                        instanceKey
                                        +
                                        '"][value="'
                                        +
                                        itemId
                                        +
                                        '"]'
                                    )
                                    .prop(
                                        'checked',
                                        true
                                    );

                            }
                        );

                    }

                    break;
                }


                /*
                 * عددی
                 */
                case 3: {

                    $question
                        .find(
                            '#composition-number-'
                            +
                            detailId
                            +
                            '-'
                            +
                            instanceKey
                        )
                        .val(
                            valueNumeric
                            ??
                            ''
                        );

                    break;
                }


                /*
                 * تشریحی
                 */
                case 4: {

                    const $text =
                        $question.find(
                            '.inputFildText'
                        );


                    console.log(
                        'Restore text:',
                        {
                            detailId:
                                detailId,

                            value:
                                valueString,

                            inputFound:
                                $text.length
                        }
                    );


                    if (
                        $text.length
                    ) {

                        $text
                            .val(
                                valueString
                            )
                            .trigger(
                                'input'
                            );

                    }


                    break;
                }


                /*
                 * تاریخی
                 */
                case 5: {

                    $question
                        .find(
                            '#composition-date-'
                            +
                            detailId
                            +
                            '-'
                            +
                            instanceKey
                        )
                        .val(
                            valueDate
                        );

                    break;
                }


                /*
                 * ورودی معتبر
                 */
                case 6: {

                    const $text =
                        $question.find(
                            '.inputFildText'
                        );


                    if (
                        !$text.length
                    ) {

                        /*
                         * اگر Type 6 در پروژه با inputFild
                         * رندر شده باشد
                         */
                        const $input =
                            $question.find(
                                '.inputFild'
                            );


                        $input
                            .val(
                                valueString
                            )
                            .trigger(
                                'input'
                            );

                    }
                    else {

                        $text
                            .val(
                                valueString
                            )
                            .trigger(
                                'input'
                            );

                    }


                    break;
                }


                /*
                 * ستاره‌ای
                 */
                case 10: {

                    if (
                        valueNumeric !== undefined &&
                        valueNumeric !== null &&
                        valueNumeric !== ''
                    ) {

                        $question
                            .find(
                                'input[name="star-'
                                +
                                detailId
                                +
                                '-'
                                +
                                instanceKey
                                +
                                '"][value="'
                                +
                                valueNumeric
                                +
                                '"]'
                            )
                            .prop(
                                'checked',
                                true
                            );

                    }

                    break;
                }


                /*
                 * Range
                 */
                case 11: {

                    const $range =
                        $question.find(
                            '#composition-range-'
                            +
                            detailId
                            +
                            '-'
                            +
                            instanceKey
                        );


                    if ($range.length) {

                        $range.val(
                            valueNumeric
                            ??
                            ''
                        );


                        if (
                            typeof updateSlider ===
                            'function' &&
                            $range[0]
                        ) {

                            updateSlider(
                                $range[0]
                            );

                        }

                    }

                    break;
                }


                /*
                 * DataSource / Combo
                 */
                case 12: {

                    const $combo =
                        $question.find(
                            '.combo-hidden-value'
                        );


                    if (
                        $combo.length &&
                        dataSourceItemId !== undefined &&
                        dataSourceItemId !== null
                    ) {

                        $combo
                            .val(
                                String(
                                    dataSourceItemId
                                )
                            )
                            .trigger(
                                'change'
                            );

                    }

                    break;
                }


                default:
                    break;
            }

        }
    );

}

function addCompositionInstance(
    initialAnswers,
    shouldScroll = false
) {

    if (!currentComposition) {
        return;
    }


    compositionInstanceCounter++;


    const instanceKey =
        compositionInstanceCounter;


    const displayIndex =
        $('#composition-repeat-list')
            .children('.composition-repeat-instance')
            .length
        + 1;


    const canRemove =
        currentComposition.isInLoop;


    const $instance = $(`
        <div
            class="composition-repeat-instance is-open"
            data-instance-key="${instanceKey}"
        >

            <div class="composition-repeat-header">

                <div class="composition-repeat-header-main">

                    <div class="composition-repeat-status">

                        <span class="composition-repeat-number">
                            ${toFarsiNumber(displayIndex)}
                        </span>

                        <span class="composition-repeat-check">
                            ✓
                        </span>

                    </div>


                    <div class="composition-repeat-info">

                        <div class="composition-repeat-title">
                            مورد ${toFarsiNumber(displayIndex)}
                        </div>

                        <div class="composition-repeat-summary">
                            در حال تکمیل
                        </div>

                    </div>

                </div>


                <div class="composition-repeat-actions-header">

                    ${canRemove
            ? `
                            <button
                                type="button"
                                class="composition-action-btn composition-remove-instance"
                                aria-label="حذف"
                                title="حذف"
                            >
                                <i class="fa fa-trash"></i>
                            </button>
                        `
            : ''
        }

                    <button
                        type="button"
                        class="composition-action-btn composition-toggle-instance"
                        aria-label="باز و بسته کردن"
                        title="باز و بسته کردن"
                    >
                        <span class="composition-chevron"></span>
                    </button>

                </div>

            </div>


            <div
                class="composition-repeat-group-error"
                aria-live="polite"
            >

                <span class="composition-repeat-group-error-icon">
                    !
                </span>

                <span class="composition-repeat-group-error-text">
                    برخی پاسخ‌های این بخش نیاز به تکمیل یا اصلاح دارند.
                </span>

            </div>


            <div class="composition-repeat-content">

                <div class="composition-repeat-body"></div>

            </div>

        </div>
    `);


    $('#composition-repeat-list')
        .append($instance);


    const $instanceBody =
        $instance.find(
            '.composition-repeat-body'
        );


    currentComposition.children.forEach(
        function (question) {

            const detailId =
                Number(
                    question.votePackageDetailId
                );


            const questionTypeId =
                Number(
                    question.voteQuestionTypeId
                );


            const isMandatory =
                question.isMandatory === true ||
                question.isMandatory === 'true';


            const bodyId =
                'composition-body-'
                +
                detailId
                +
                '-'
                +
                instanceKey;


            const $question = $(`
                <div
                    class="composition-question"
                    data-detail-id="${detailId}"
                    data-question-type="${questionTypeId}"
                    data-mandatory="${isMandatory}"
                    data-instance-key="${instanceKey}"
                >

                    <div class="composition-question-title">

                        ${isMandatory
                    ? '<span class="required"></span>'
                    : ''
                }

                        ${question.voteQuestion?.title
                ||
                question.voteQuestionTitle
                ||
                ''
                }

                    </div>


                    <div
                        class="composition-question-body"
                        id="${bodyId}"
                    ></div>


                    <p
                        class="composition-question-error"
                    ></p>

                </div>
            `);


            $instanceBody.append(
                $question
            );


            renderCompositionChild(
                question,
                instanceKey
            );

        }
    );


    if (
        Array.isArray(initialAnswers) &&
        initialAnswers.length
    ) {

        restoreCompositionInstanceAnswers(
            $instance,
            initialAnswers
        );

    }


    refreshCompositionInstanceTitles();


    /* فقط وقتی صراحتاً خواسته شده
       روی مورد جدید اسکرول کن */
    if (shouldScroll) {

        setTimeout(
            function () {

                if (
                    !$instance.length ||
                    !$instance[0]
                ) {
                    return;
                }


                $instance[0]
                    .scrollIntoView({

                        behavior:
                            'smooth',

                        block:
                            'start',

                        inline:
                            'nearest'

                    });

            },
            80
        );

    }
}

function collapseAllCompositionInstances() {

    $(
        '#composition-repeat-list .composition-repeat-instance'
    )
        .each(
            function () {

                closeCompositionInstance(
                    $(this)
                );

            }
        );
}

function openCompositionInstance(
    $instance
) {

    if (
        !$instance ||
        !$instance.length
    ) {
        return;
    }


    // موبایل‌وار:
    // فقط یک کارت در لحظه باز باشد
    collapseAllCompositionInstances();


    $instance
        .addClass('is-open')
        .removeClass('is-collapsed');


    $instance
        .find('.composition-repeat-content')
        .stop(true, true)
        .slideDown(220);


    $instance
        .find('.composition-repeat-summary')
        .text('در حال ویرایش');
}

function closeCompositionInstance(
    $instance
) {

    if (
        !$instance ||
        !$instance.length
    ) {
        return;
    }


    updateCompositionInstanceSummary(
        $instance
    );


    $instance
        .removeClass('is-open')
        .addClass('is-collapsed');


    $instance
        .find('.composition-repeat-content')
        .stop(true, true)
        .slideUp(180);
}

function updateCompositionInstanceSummary(
    $instance
) {

    let summaryParts = [];


    // textarea / text
    $instance
        .find(
            'textarea, input[type="text"], input[type="number"]'
        )
        .each(
            function () {

                const value =
                    String(
                        $(this).val() || ''
                    )
                        .trim();


                if (
                    value &&
                    summaryParts.length < 2
                ) {

                    summaryParts.push(
                        value
                    );

                }

            }
        );


    // گزینه انتخابی
    if (
        summaryParts.length < 2
    ) {

        const $selected =
            $instance.find(
                'input[type="radio"]:checked, input[type="checkbox"]:checked'
            )
                .first();


        if ($selected.length) {

            const id =
                $selected.attr('id');


            if (id) {

                const label =
                    $instance
                        .find(
                            `label[for="${id}"]`
                        )
                        .text()
                        .trim();


                if (label) {

                    summaryParts.push(
                        label
                    );

                }

            }

        }

    }


    let summary =
        summaryParts.length
            ? summaryParts.join(' • ')
            : 'اطلاعات وارد شده';


    if (
        summary.length > 45
    ) {

        summary =
            summary.substring(
                0,
                45
            )
            +
            '...';

    }


    $instance
        .find(
            '.composition-repeat-summary'
        )
        .text(
            summary
        );


    $instance
        .addClass(
            'is-completed'
        );
}

$(document)
    .off(
        'click',
        '.composition-repeat-header'
    )
    .on(
        'click',
        '.composition-repeat-header',
        function (e) {

            if (
                $(e.target)
                    .closest(
                        '.composition-remove-instance'
                    )
                    .length
            ) {
                return;
            }


            const $instance =
                $(this)
                    .closest(
                        '.composition-repeat-instance'
                    );


            if (
                $instance.hasClass(
                    'is-open'
                )
            ) {

                closeCompositionInstance(
                    $instance
                );

            }

            else {

                openCompositionInstance(
                    $instance
                );

            }

        }
);

function renderCompositionText(
    question,
    $container,
    instanceKey
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const maxLength =
        Number(
            question.stringMaxLength
            ?? 0
        );


    const validationMessage =
        question.voteQuestion
            ?.validationMessage
        || '';


    const isShortText =
        maxLength > 0 &&
        maxLength <= 50;


    const $form =
        $('<div>', {
            class: 'FormInputs'
        });


    /*
     * همیشه textarea باقی می‌ماند
     * تا collect / restore فعلی Composition
     * بدون تغییر کار کند
     */
    const $textarea =
        $('<textarea>', {

            class:
                isShortText
                    ? 'inputFildText composition-short-text'
                    : 'inputFildText',

            id:
                'composition-text-'
                +
                detailId
                +
                '-'
                +
                instanceKey,

            name:
                'composition-text-'
                +
                detailId
                +
                '-'
                +
                instanceKey,

            rows:
                isShortText
                    ? 1
                    : 4,

            placeholder:
                ''
        });


    if (
        maxLength > 0
    ) {

        $textarea.attr(
            'maxlength',
            maxLength
        );

    }


    const $focus =
        $('<div>', {

            class:
                'material-form__focus-animation'
        });


    const $error =
        $('<p>', {

            class:
                'error-text hidden',

            text:
                validationMessage
        });


    $form.append(
        $textarea,
        $focus,
        $error
    );


    $container.append(
        $form
    );


    applyNormalTextareaStyle(
        $textarea
    );

}

function renderCompositionFile(
    question,
    $container
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const parentDetailId =
        Number(
            $('#votePackageDetailId')
                .val()
        );


    const repeatIndex =
        getCompositionRepeatIndex(
            $container
        );


    const isMultiple =
        question.allowMultipleFiles === true
        ||
        String(
            question.allowMultipleFiles
        ).toLowerCase() === 'true';


    const isMandatory =
        question.isMandatory === true
        ||
        String(
            question.isMandatory
        ).toLowerCase() === 'true';


    const validationMessage =
        question.voteQuestion
            ?.validationMessage
        ||
        'انتخاب فایل الزامی است.';


    const inputId =
        [
            'composition-file',
            parentDetailId,
            detailId,
            repeatIndex
        ].join('-');


    const fileKey =
        getCompositionFileKey(
            parentDetailId,
            detailId,
            repeatIndex
        );


    const $upload =
        $(`
            <div
                class="composition-file-upload"
                data-detail-id="${detailId}"
                data-multiple="${isMultiple}"
                data-mandatory="${isMandatory}"
                data-validation-message="${escapeHtml(validationMessage)}"
            >

                <input
                    type="file"
                    id="${inputId}"
                    class="composition-file-input d-none"
                    ${isMultiple ? 'multiple' : ''}
                />


                <label
                    for="${inputId}"
                    class="composition-file-picker"
                >

                    <span
                        class="composition-file-picker-icon"
                    >
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                        >
                            <path
                                d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />

                            <path
                                d="M5 14V18C5 19.1 5.9 20 7 20H17C18.1 20 19 19.1 19 18V14"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                            />
                        </svg>
                    </span>


                    <span
                        class="composition-file-picker-content"
                    >

                        <strong>
                            ${isMultiple
                ?
                'انتخاب فایل‌ها'
                :
                'انتخاب فایل'
            }
                        </strong>

                        <small>
                            ${isMultiple
                ?
                'امکان انتخاب چند فایل وجود دارد'
                :
                'یک فایل انتخاب کنید'
            }
                        </small>

                    </span>

                </label>


                <div
                    class="composition-file-list"
                >
                </div>

            </div>
        `);


    /*
     * اگر قبلاً فایل انتخاب شده،
     * هنگام Back دوباره restore شود.
     */
    const savedFiles =
        compositionQuestionFiles.get(
            fileKey
        )
        ||
        [];


    $upload.data(
        'files',
        savedFiles
    );


    $container.append(
        $upload
    );


    renderCompositionSelectedFiles(
        $upload
    );

}

function renderCompositionNumeric(
    question,
    $container
) {

    const id =
        question.votePackageDetailId;


    $container.html(`

        <div class="FormInputs">

            <input
                class="inputFild composition-answer-number"
                id="composition-number-${id}"
                type="number"
                min="${question.lowerLimitNumericValue ?? ''}"
                max="${question.upperLimitNumericValue ?? ''}"
                placeholder="ورود عدد"
            />

            <div class="material-form__focus-animation"></div>

        </div>

    `);
}

function renderCompositionDate(
    question,
    $container
) {

    const id =
        question.votePackageDetailId;


    $container.html(`

        <div class="FormInputs">

            <input
                class="inputFild composition-answer-date"
                id="composition-date-${id}"
                type="text"
                placeholder="انتخاب تاریخ"
                data-jdp
                data-jdp-only-date
                data-jdp-min-date="${question.lowerLimitDateValue ?? ''}"
                data-jdp-max-date="${question.upperLimitDateValue ?? ''}"
            />

            <div class="material-form__focus-animation"></div>

        </div>

    `);
}

function renderCompositionStar(
    question,
    $container,
    instanceKey
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const max =
        Number(
            question.upperLimitNumericValue
            || 5
        );


    let html =
        '<div class="starRating">' +
        '<div class="stars">' +
        '<form>';


    for (
        let value = max;
        value >= 1;
        value--
    ) {

        const id =
            `star-${detailId}-${instanceKey}-${value}`;


        html += `

            <input
                class="star star-${value}"
                value="${value}"
                id="${id}"
                type="radio"
                name="star-${detailId}-${instanceKey}"
            />

            <label
                class="star star-${value}"
                for="${id}">
            </label>

        `;

    }


    html +=
        '</form>' +
        '</div>' +
        '</div>';


    $container.html(
        html
    );
}

$(document)
    .off(
        'click',
        '#addCompositionInstanceBtn'
    )
    .on(
        'click',
        '#addCompositionInstanceBtn',
        function () {

            const $current =
                $(
                    '#composition-repeat-list ' +
                    '.composition-repeat-instance.is-open'
                );


            // اگر مورد بازی وجود ندارد
            if (!$current.length) {

                addCompositionInstance(undefined, true);

                return;
            }


            // Summary مورد قبلی
            updateCompositionInstanceSummary(
                $current
            );


            // اول کامل بسته شود
            $current
                .removeClass('is-open')
                .addClass('is-collapsed');


            $current
                .find(
                    '.composition-repeat-content'
                )
                .stop(true, true)
                .slideUp(
                    180,
                    function () {

                        // بعد از تمام شدن بسته شدن
                        addCompositionInstance();

                    }
                );

        }
    );

$(document)
    .off(
        'click',
        '.composition-remove-instance'
    )
    .on(
        'click',
        '.composition-remove-instance',
        function (e) {

            e.stopPropagation();


            const $instances =
                $(
                    '#composition-repeat-list .composition-repeat-instance'
                );


            if (
                $instances.length <= 1
            ) {

                showAlert(
                    'حداقل یک مورد باید وجود داشته باشد.'
                );

                return;
            }


            const $instance =
                $(this)
                    .closest(
                        '.composition-repeat-instance'
                    );


            $instance
                .slideUp(
                    180,
                    function () {

                        $(this).remove();

                        refreshCompositionInstanceTitles();

                    }
                );

        }
    );


function refreshCompositionInstanceTitles() {

    $(
        '#composition-repeat-list .composition-repeat-instance'
    )
        .each(
            function (index) {

                const number =
                    index + 1;


                $(this)
                    .find(
                        '.composition-repeat-number'
                    )
                    .text(
                        toFarsiNumber(number)
                    );


                $(this)
                    .find(
                        '.composition-repeat-title'
                    )
                    .text(
                        'مورد '
                        +
                        toFarsiNumber(number)
                    );

            }
        );


    const count =
        $(
            '#composition-repeat-list .composition-repeat-instance'
        )
            .length;


    $('#composition-repeat-count')
        .text(
            toFarsiNumber(count)
        );
}

function findAnsweredStepIndex(
    answeredQuestionId
) {

    if (
        answeredQuestionId === null ||
        answeredQuestionId === undefined ||
        answeredQuestionId === ''
    ) {
        return -1;
    }


    /*
     * اول currentStep را بررسی می‌کنیم.
     * این حالت بیشتر برای Composition اتفاق می‌افتد.
     */
    if (
        currentStep >= 0 &&
        currentStep < allAnswerList.length
    ) {

        const currentId =
            getStepVotePackageDetailId(
                allAnswerList[
                currentStep
                ]
            );


        if (
            String(currentId) ===
            String(answeredQuestionId)
        ) {

            return currentStep;

        }

    }


    /*
     * بعد currentStep - 1
     * چون در سوال‌های عادی ممکن است
     * countCurrentSteps قبلاً اجرا شده باشد.
     */
    if (
        currentStep - 1 >= 0 &&
        currentStep - 1 < allAnswerList.length
    ) {

        const previousId =
            getStepVotePackageDetailId(
                allAnswerList[
                currentStep - 1
                ]
            );


        if (
            String(previousId) ===
            String(answeredQuestionId)
        ) {

            return currentStep - 1;

        }

    }


    /*
     * fallback:
     * از انتهای History پیدا کن
     */
    for (
        let i =
            allAnswerList.length - 1;

        i >= 0;

        i--
    ) {

        const stepId =
            getStepVotePackageDetailId(
                allAnswerList[i]
            );


        if (
            String(stepId) ===
            String(answeredQuestionId)
        ) {

            return i;

        }

    }


    return -1;
}

function getStepVotePackageDetailId(step) {

    if (!step) {
        return null;
    }


    /*
     * Composition
     */
    if (
        step.ParentVotePackageDetailId !== undefined &&
        step.ParentVotePackageDetailId !== null &&
        step.ParentVotePackageDetailId !== ''
    ) {

        return step.ParentVotePackageDetailId;
    }


    /*
     * اگر روی خود Step شناسه داریم
     */
    if (
        step.VotePackageDetailId !== undefined &&
        step.VotePackageDetailId !== null &&
        step.VotePackageDetailId !== ''
    ) {

        return step.VotePackageDetailId;
    }


    /*
     * ساختار سوال‌های عادی قدیمی
     */
    if (
        Array.isArray(
            step.VoteAnswerDetailDtos
        ) &&
        step.VoteAnswerDetailDtos.length > 0
    ) {

        return (
            step
                .VoteAnswerDetailDtos[0]
                ?.VotePackageDetailId
            ??
            null
        );

    }


    return null;
}

function renderCompositionNumber(
    question,
    $container
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const $form =
        $('<div>', {

            class:
                'FormInputs'
        });


    const $input =
        $('<input>', {

            type:
                'number',

            class:
                'inputFild',

            id:
                'composition-number-'
                +
                detailId,

            name:
                'composition-number-'
                +
                detailId,

            placeholder:
                'ورود عدد'
        });


    if (
        question.lowerLimitNumericValue
        !== null &&
        question.lowerLimitNumericValue
        !== undefined
    ) {

        $input.attr(
            'min',
            question.lowerLimitNumericValue
        );

    }


    if (
        question.upperLimitNumericValue
        !== null &&
        question.upperLimitNumericValue
        !== undefined
    ) {

        $input.attr(
            'max',
            question.upperLimitNumericValue
        );

    }


    $form.append(
        $input,
        $('<div>', {
            class:
                'material-form__focus-animation'
        })
    );


    $container.append(
        $form
    );
}


function applyNormalTextareaStyle(
    $targetTextarea
) {

    const $details =
        $('#DetailsQuestion');


    if (
        !$details.length ||
        !$targetTextarea.length
    ) {
        return;
    }


    // ==========================================
    // یک textarea موقت با دقیقاً همان ساختار
    // textarea معمولی پروژه می‌سازیم
    // ==========================================

    const $probeWrapper =
        $('<div>', {

            class:
                'FormInputs'
        });


    $probeWrapper.css({

        position:
            'absolute',

        visibility:
            'hidden',

        pointerEvents:
            'none',

        left:
            '-10000px',

        top:
            '-10000px',

        width:
            $details.width()
            || '100%'

    });


    const $probeTextarea =
        $('<textarea>', {

            class:
                'inputFildText',

            // همان ID اصلی سؤال معمولی
            id:
                'textAreaDec',

            rows:
                4

        });


    const $probeFocus =
        $('<div>', {

            class:
                'material-form__focus-animation'
        });


    $probeWrapper.append(
        $probeTextarea,
        $probeFocus
    );


    // مهم:
    // مستقیماً زیر DetailsQuestion قرار می‌گیرد
    // تا تمام selectorهای CSS اصلی match شوند
    $details.append(
        $probeWrapper
    );


    const element =
        $probeTextarea[0];


    const computedStyle =
        window.getComputedStyle(
            element
        );


    const targetElement =
        $targetTextarea[0];


    // ==========================================
    // تمام Styleهای واقعی محاسبه‌شده را منتقل کن
    // ==========================================

    for (
        let i = 0;
        i < computedStyle.length;
        i++
    ) {

        const propertyName =
            computedStyle[i];


        const propertyValue =
            computedStyle
                .getPropertyValue(
                    propertyName
                );


        targetElement
            .style
            .setProperty(
                propertyName,
                propertyValue
            );

    }


    // Probe دیگر نیاز نیست
    $probeWrapper.remove();


    // textarea باید قابل استفاده بماند
    $targetTextarea.css({

        visibility:
            'visible',

        pointerEvents:
            'auto'

    });
}


function renderCompositionDate(
    question,
    $container
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const $form =
        $('<div>', {

            class:
                'FormInputs'
        });


    const $input =
        $('<input>', {

            type:
                'text',

            class:
                'inputFild',

            id:
                'composition-date-'
                +
                detailId,

            placeholder:
                'انتخاب تاریخ'
        });


    $input.attr(
        'data-jdp',
        ''
    );


    $input.attr(
        'data-jdp-only-date',
        ''
    );


    if (
        question.lowerLimitDateValue
    ) {

        $input.attr(
            'data-jdp-min-date',
            question.lowerLimitDateValue
        );

    }


    if (
        question.upperLimitDateValue
    ) {

        $input.attr(
            'data-jdp-max-date',
            question.upperLimitDateValue
        );

    }


    $form.append(
        $input,
        $('<div>', {
            class:
                'material-form__focus-animation'
        })
    );


    $container.append(
        $form
    );
}


function renderCompositionPattern(
    question,
    $container
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const patternData =
        question.voteQuestion
            ?.inputPatternList
        || {};


    const pattern =
        patternData.pattern
        || '';


    const placeholder =
        patternData.title
        || '';


    const validationMessage =
        question.voteQuestion
            ?.validationMessage
        || '';


    const $form =
        $('<div>', {

            class:
                'FormInputs'
        });


    const $input =
        $('<input>', {

            type:
                'text',

            class:
                'inputFild',

            id:
                'composition-pattern-'
                +
                detailId,

            placeholder:
                placeholder
        });


    if (pattern) {

        $input.attr(
            'pattern',
            pattern
        );

    }


    const $focus =
        $('<div>', {

            class:
                'material-form__focus-animation'
        });


    const $error =
        $('<p>', {

            class:
                'error-text hidden',

            text:
                validationMessage
        });


    $form.append(
        $input,
        $focus,
        $error
    );


    $container.append(
        $form
    );
}

function collectCompositionAnswers() {

    const answers = [];

    let isValid = true;

    let firstErrorQuestion = null;


    const $instances =
        $('#composition-repeat-list .composition-repeat-instance');


    $instances.each(
        function (instanceIndex) {

            const repeatIndex =
                instanceIndex + 1;


            const $instance =
                $(this);


            let instanceHasError =
                false;


            // خطاهای قبلی این دسته پاک شوند
            $instance
                .removeClass('has-error');


            $instance
                .find('.composition-question')
                .removeClass('has-error');


            $instance
                .find('.composition-question-error')
                .empty();


            $instance
                .find('.composition-question')
                .each(
                    function () {

                        const $question =
                            $(this);


                        const detailId =
                            Number(
                                $question.data('detail-id')
                            );


                        const typeId =
                            Number(
                                $question.data('question-type')
                            );


                        const mandatory =
                            String(
                                $question.data('mandatory')
                            ).toLowerCase()
                            ===
                            'true';


                        // اطلاعات اصلی Child
                        const questionDefinition =
                            getCompositionQuestionDefinition(
                                detailId
                            );


                        if (!questionDefinition) {

                            console.error(
                                'Composition child definition not found:',
                                detailId
                            );

                            return;
                        }


                        const answer = {

                            VotePackageDetailId:
                                detailId,

                            RepeatIndex:
                                repeatIndex,

                            ValueString:
                                null,

                            ValueNumeric:
                                null,

                            ValueDateTime:
                                null,

                            ValueDateTimePersian:
                                null,

                            DataSourceItemId:
                                null,

                            VoteAnswerDetailQuestionItem:
                                []
                        };


                        let hasValue =
                            false;

                        let validationMessage =
                            null;


                        // ==========================================
                        // type 1 - انتخابی
                        // ==========================================

                        if (
                            typeId === 1
                        ) {

                            const $selected =
                                $question.find(
                                    'input[type="radio"]:checked,' +
                                    'input[type="checkbox"]:checked'
                                );


                            const selectedCount =
                                $selected.length;


                            const minSelection =
                                toNullableNumber(
                                    questionDefinition
                                        .lowerLimitChosenCount
                                );


                            const maxSelection =
                                toNullableNumber(
                                    questionDefinition
                                        .upperLimitChosenCount
                                );


                            $selected.each(
                                function () {

                                    answer
                                        .VoteAnswerDetailQuestionItem
                                        .push({

                                            VoteQuestionItemId:
                                                Number(
                                                    $(this).val()
                                                )

                                        });

                                }
                            );


                            hasValue =
                                selectedCount > 0;


                            if (
                                mandatory &&
                                selectedCount === 0
                            ) {

                                validationMessage =
                                    'لطفاً حداقل یک گزینه را انتخاب کنید.';

                            }

                            else if (
                                selectedCount > 0 &&
                                minSelection !== null &&
                                selectedCount < minSelection
                            ) {

                                validationMessage =
                                    'حداقل '
                                    +
                                    toFarsiNumber(minSelection)
                                    +
                                    ' گزینه باید انتخاب شود.';

                            }

                            else if (
                                maxSelection !== null &&
                                selectedCount > maxSelection
                            ) {

                                validationMessage =
                                    'حداکثر '
                                    +
                                    toFarsiNumber(maxSelection)
                                    +
                                    ' گزینه قابل انتخاب است.';

                            }

                        }


                        // ==========================================
                        // type 3 - عددی
                        // ==========================================

                        else if (
                            typeId === 3
                        ) {

                            const rawValue =
                                String(
                                    $question
                                        .find(
                                            'input[type="number"]'
                                        )
                                        .first()
                                        .val()
                                    ?? ''
                                )
                                    .trim();


                            if (
                                rawValue !== ''
                            ) {

                                const numericValue =
                                    Number(rawValue);


                                const min =
                                    toNullableNumber(
                                        questionDefinition
                                            .lowerLimitNumericValue
                                    );


                                const max =
                                    toNullableNumber(
                                        questionDefinition
                                            .upperLimitNumericValue
                                    );


                                if (
                                    !Number.isFinite(
                                        numericValue
                                    )
                                ) {

                                    validationMessage =
                                        'لطفاً یک عدد معتبر وارد کنید.';

                                }

                                else if (
                                    min !== null &&
                                    numericValue < min
                                ) {

                                    validationMessage =
                                        'مقدار واردشده نباید کمتر از '
                                        +
                                        toFarsiNumber(min)
                                        +
                                        ' باشد.';

                                }

                                else if (
                                    max !== null &&
                                    numericValue > max
                                ) {

                                    validationMessage =
                                        'مقدار واردشده نباید بیشتر از '
                                        +
                                        toFarsiNumber(max)
                                        +
                                        ' باشد.';

                                }

                                else {

                                    answer.ValueNumeric =
                                        numericValue;

                                    hasValue =
                                        true;

                                }

                            }

                            else if (
                                mandatory
                            ) {

                                validationMessage =
                                    'لطفاً مقدار این بخش را وارد کنید.';

                            }

                        }


                        // ==========================================
                        // type 4 - تشریحی
                        // ==========================================

                        else if (
                            typeId === 4
                        ) {

                            const value =
                                String(
                                    $question
                                        .find('textarea')
                                        .first()
                                        .val()
                                    ?? ''
                                )
                                    .trim();


                            const maxLength =
                                toNullableNumber(
                                    questionDefinition
                                        .stringMaxLength
                                );


                            if (
                                value !== ''
                            ) {

                                if (
                                    maxLength !== null &&
                                    value.length > maxLength
                                ) {

                                    validationMessage =
                                        'حداکثر '
                                        +
                                        toFarsiNumber(maxLength)
                                        +
                                        ' کاراکتر مجاز است.';

                                }

                                else {

                                    answer.ValueString =
                                        value;

                                    hasValue =
                                        true;

                                }

                            }

                            else if (
                                mandatory
                            ) {

                                validationMessage =
                                    'لطفاً این بخش را تکمیل کنید.';

                            }

                        }


                        // ==========================================
                        // type 5 - تاریخ
                        // ==========================================

                        else if (
                            typeId === 5
                        ) {

                            const value =
                                String(
                                    $question
                                        .find(
                                            'input[data-jdp]'
                                        )
                                        .first()
                                        .val()
                                    ?? ''
                                )
                                    .trim();


                            if (
                                value !== ''
                            ) {

                                const currentDate =
                                    normalizePersianDate(
                                        value
                                    );


                                const minDate =
                                    normalizePersianDate(
                                        questionDefinition
                                            .lowerLimitDateValuePersian
                                        ||
                                        questionDefinition
                                            .lowerLimitDateValue
                                    );


                                const maxDate =
                                    normalizePersianDate(
                                        questionDefinition
                                            .upperLimitDateValuePersian
                                        ||
                                        questionDefinition
                                            .upperLimitDateValue
                                    );


                                if (
                                    minDate !== null &&
                                    currentDate !== null &&
                                    currentDate < minDate
                                ) {

                                    validationMessage =
                                        'تاریخ انتخاب‌شده قبل از محدوده مجاز است.';

                                }

                                else if (
                                    maxDate !== null &&
                                    currentDate !== null &&
                                    currentDate > maxDate
                                ) {

                                    validationMessage =
                                        'تاریخ انتخاب‌شده بعد از محدوده مجاز است.';

                                }

                                else {

                                    answer.ValueDateTimePersian =
                                        value;

                                    answer.ValueDateTime =
                                        value;

                                    hasValue =
                                        true;

                                }

                            }

                            else if (
                                mandatory
                            ) {

                                validationMessage =
                                    'لطفاً تاریخ را انتخاب کنید.';

                            }

                        }


                        // ==========================================
                        // type 6 - ورودی معتبر
                        // ==========================================

                        else if (
                            typeId === 6
                        ) {

                            const $input =
                                $question
                                    .find(
                                        'input[type="text"]'
                                    )
                                    .first();


                            const value =
                                String(
                                    $input.val()
                                    ?? ''
                                )
                                    .trim();


                            if (
                                value !== ''
                            ) {

                                const pattern =
                                    questionDefinition
                                        .voteQuestion
                                        ?.inputPatternList
                                        ?.pattern
                                    ||
                                    $input.attr(
                                        'pattern'
                                    );


                                if (pattern) {

                                    try {

                                        const regex =
                                            new RegExp(
                                                '^'
                                                +
                                                pattern
                                                +
                                                '$'
                                            );


                                        if (
                                            !regex.test(
                                                value
                                            )
                                        ) {

                                            validationMessage =
                                                questionDefinition
                                                    .voteQuestion
                                                    ?.validationMessage
                                                ||
                                                'مقدار واردشده با فرمت مورد انتظار مطابقت ندارد.';

                                        }

                                    }
                                    catch (error) {

                                        console.error(
                                            'Invalid regex:',
                                            pattern
                                        );

                                    }

                                }


                                if (
                                    !validationMessage
                                ) {

                                    answer.ValueString =
                                        value;

                                    hasValue =
                                        true;

                                }

                            }

                            else if (
                                mandatory
                            ) {

                                validationMessage =
                                    'لطفاً این بخش را تکمیل کنید.';

                            }

                        }


                        // ==========================================
                        // type 10 - ستاره‌ای
                        // ==========================================

                        else if (
                            typeId === 10
                        ) {

                            const value =
                                $question
                                    .find(
                                        'input.star[type="radio"]:checked'
                                    )
                                    .val();


                            if (
                                value !== undefined &&
                                value !== null &&
                                value !== ''
                            ) {

                                answer.ValueNumeric =
                                    Number(value);

                                hasValue =
                                    true;

                            }

                            else if (
                                mandatory
                            ) {

                                validationMessage =
                                    'لطفاً امتیاز خود را انتخاب کنید.';

                            }

                        }


                        // ==========================================
                        // type 11 - بازه
                        // ==========================================

                        else if (
                            typeId === 11
                        ) {

                            const $range =
                                $question
                                    .find(
                                        'input[type="range"]'
                                    )
                                    .first();


                            // تا زمانی که کاربر slider
                            // را تغییر نداده پاسخ محسوب نشود
                            const isUnset =
                                $range.attr(
                                    'data-default-unset'
                                )
                                !==
                                undefined;


                            if (
                                $range.length &&
                                !isUnset
                            ) {

                                const value =
                                    Number(
                                        $range.val()
                                    );


                                const min =
                                    toNullableNumber(
                                        questionDefinition
                                            .lowerLimitNumericValue
                                    );


                                const max =
                                    toNullableNumber(
                                        questionDefinition
                                            .upperLimitNumericValue
                                    );


                                if (
                                    min !== null &&
                                    value < min
                                ) {

                                    validationMessage =
                                        'مقدار انتخاب‌شده کمتر از محدوده مجاز است.';

                                }

                                else if (
                                    max !== null &&
                                    value > max
                                ) {

                                    validationMessage =
                                        'مقدار انتخاب‌شده بیشتر از محدوده مجاز است.';

                                }

                                else {

                                    answer.ValueNumeric =
                                        value;

                                    hasValue =
                                        true;

                                }

                            }

                            else if (
                                mandatory
                            ) {

                                validationMessage =
                                    'لطفاً یک مقدار از بازه انتخاب کنید.';

                            }

                        }


                        // ==========================================
                        // خطای سؤال
                        // ==========================================

                        if (
                            validationMessage
                        ) {

                            setCompositionQuestionError(
                                $question,
                                validationMessage
                            );


                            instanceHasError =
                                true;


                            isValid =
                                false;


                            if (
                                !firstErrorQuestion
                            ) {

                                firstErrorQuestion =
                                    $question;

                            }


                            return;
                        }


                        // ==========================================
                        // سؤال سالم
                        // ==========================================

                        clearCompositionQuestionError(
                            $question
                        );


                        if (
                            hasValue
                        ) {

                            answers.push(
                                answer
                            );

                        }

                    }
                );


            // ==========================================
            // وضعیت کلی دسته
            // ==========================================

            if (
                instanceHasError
            ) {

                $instance
                    .addClass(
                        'has-error'
                    )
                    .removeClass(
                        'is-completed'
                    );


                $instance
                    .find(
                        '.composition-repeat-summary'
                    )
                    .text(
                        'نیاز به بررسی'
                    );

            }

            else {

                $instance
                    .removeClass(
                        'has-error'
                    )
                    .addClass(
                        'is-completed'
                    );


                updateCompositionInstanceSummary(
                    $instance
                );

            }

        }
    );


    return {

        isValid:
            isValid,

        answers:
            answers,

        firstErrorQuestion:
            firstErrorQuestion
    };
}

function getCompositionQuestionDefinition(
    detailId
) {

    if (
        !currentComposition ||
        !Array.isArray(
            currentComposition.children
        )
    ) {
        return null;
    }


    return (
        currentComposition.children.find(
            function (question) {

                return (
                    Number(
                        question.votePackageDetailId
                    )
                    ===
                    Number(detailId)
                );

            }
        )
        ||
        null
    );
}

function toNullableNumber(
    value
) {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {
        return null;
    }


    const result =
        Number(value);


    return Number.isFinite(result)
        ? result
        : null;
}

function setCompositionQuestionError(
    $question,
    message
) {

    $question
        .addClass(
            'has-error'
        );


    $question
        .find(
            '.composition-question-error'
        )
        .text(
            message
        );

}

function clearCompositionQuestionError(
    $question
) {

    $question
        .removeClass(
            'has-error'
        );


    $question
        .find(
            '.composition-question-error'
        )
        .empty();

}

function normalizePersianDate(
    value
) {

    if (!value) {
        return null;
    }


    let date =
        String(value)
            .trim();


    date =
        date
            .replace(/[۰-۹]/g, function (digit) {

                return (
                    '۰۱۲۳۴۵۶۷۸۹'
                        .indexOf(digit)
                );

            })
            .replace(/[٠-٩]/g, function (digit) {

                return (
                    '٠١٢٣٤٥٦٧٨٩'
                        .indexOf(digit)
                );

            });


    const parts =
        date.split(/[\/\-]/);


    if (
        parts.length !== 3
    ) {
        return null;
    }


    const year =
        Number(parts[0]);

    const month =
        Number(parts[1]);

    const day =
        Number(parts[2]);


    if (
        !year ||
        !month ||
        !day
    ) {
        return null;
    }


    return (
        year * 10000
        +
        month * 100
        +
        day
    );
}

function getCompositionQuestionAnswer(
    $question,
    detailId,
    typeId
) {

    const answer = {

        VotePackageDetailId:
            detailId,

        ValueString:
            null,

        ValueNumeric:
            null,

        ValueDateTime:
            null,

        ValueDateTimePersian:
            null,

        DataSourceItemId:
            null,

        VoteAnswerDetailQuestionItem:
            []
    };


    switch (typeId) {

        case 3: {

            const value =
                $question
                    .find(
                        '.composition-answer-number'
                    )
                    .val();


            if (
                value !== '' &&
                value !== null &&
                value !== undefined
            ) {

                answer.ValueNumeric =
                    Number(value);

            }


            return {
                hasValue:
                    value !== '',

                isValid:
                    true,

                answer:
                    answer
            };
        }


        case 4:

        case 6: {

            const value =
                (
                    $question
                        .find(
                            '.composition-answer-text, .composition-answer-pattern'
                        )
                        .val()
                    ||
                    ''
                )
                    .trim();


            answer.ValueString =
                value;


            return {
                hasValue:
                    value.length > 0,

                isValid:
                    true,

                answer:
                    answer
            };
        }


        case 5: {

            const value =
                $question
                    .find(
                        '.composition-answer-date'
                    )
                    .val()
                ||
                '';


            answer.ValueDateTime =
                value;

            answer.ValueDateTimePersian =
                value;


            return {
                hasValue:
                    value.length > 0,

                isValid:
                    true,

                answer:
                    answer
            };
        }


        case 10: {

            const value =
                $question
                    .find(
                        'input[type="radio"]:checked'
                    )
                    .val();


            if (value) {

                answer.ValueNumeric =
                    Number(value);

            }


            return {
                hasValue:
                    !!value,

                isValid:
                    true,

                answer:
                    answer
            };
        }


        case 11: {

            const value =
                $question
                    .find(
                        '.composition-answer-range'
                    )
                    .val();


            if (
                value !== '' &&
                value !== undefined
            ) {

                answer.ValueNumeric =
                    Number(value);

            }


            return {
                hasValue:
                    value !== '' &&
                    value !== undefined,

                isValid:
                    true,

                answer:
                    answer
            };
        }


        case 1:

            return collectCompositionChoiceAnswer(
                $question,
                detailId,
                answer
            );


        case 12:

            return collectCompositionDataSourceAnswer(
                $question,
                detailId,
                answer
            );


        default:

            return {
                hasValue:
                    false,

                isValid:
                    true,

                answer:
                    answer
            };
    }
}

function collectCompositionChoiceAnswer(
    $question,
    detailId,
    answer
) {

    const selectedIds = [];


    $question
        .find(
            '.composition-choice:checked'
        )
        .each(function () {

            selectedIds.push(
                $(this).val()
            );

        });


    answer.VoteAnswerDetailQuestionItem =
        selectedIds.map(
            function (id) {

                return {
                    VoteQuestionItemId:
                        id
                };

            }
        );


    return {

        hasValue:
            selectedIds.length > 0,

        isValid:
            true,

        answer:
            answer
    };
}
function renderCompositionQuestion(
    composition
) {

    const $details =
        $('#DetailsQuestion');


    $details
        .empty()
        .addClass(
            'composition-mode'
        );


    const children =
        Array.isArray(
            composition.children
        )
            ? composition.children.slice()
            : [];


    children.sort(
        function (a, b) {

            return (
                Number(a.orderIndex || 0)
                -
                Number(b.orderIndex || 0)
            );

        }
    );


    let html = `

        <div class="composition-questions">

    `;


    children.forEach(
        function (child, index) {

            const title =
                child.voteQuestionTitle
                ||
                child.voteQuestion?.title
                ||
                '';


            html += `

                <div
                    class="composition-question"
                    data-detail-id="${child.votePackageDetailId}"
                    data-question-type="${child.voteQuestionTypeId}"
                    data-mandatory="${child.isMandatory === true}"
                >

                    <div class="composition-question-title">

                        ${toFarsiNumber(index + 1)} -

                        ${escapeCompositionHtml(title)}

                        ${child.isMandatory
                    ? '<span class="isMandatoryQuestion">*</span>'
                    : ''
                }

                    </div>


                    <div
                        class="composition-question-body"
                        id="composition-body-${child.votePackageDetailId}"
                    ></div>


                    <p
                        class="composition-question-error"
                        id="composition-error-${child.votePackageDetailId}"
                    ></p>

                </div>

            `;

        }
    );


    html += `

        </div>

    `;


    $details.html(
        html
    );


    children.forEach(
        function (child) {

            renderCompositionChild(
                child
            );

        }
    );
}


function escapeCompositionHtml(value) {

    return $('<div>')
        .text(value || '')
        .html();
}

function escapeCompositionHtml(value) {

    return $('<div>')
        .text(value ?? '')
        .html();
}

function renderCompositionChild(
    question,
    instanceKey
) {

    if (!question) {
        return;
    }


    const detailId =
        Number(
            question.votePackageDetailId
        );


    const questionTypeId =
        Number(
            question.voteQuestionTypeId
        );


    // مهم:
    // Body مربوط به همین Repeat را پیدا می‌کنیم
    const $container =
        $(
            '#composition-body-'
            +
            detailId
            +
            '-'
            +
            instanceKey
        );


    if (!$container.length) {

        console.error(
            'Composition body not found:',
            {
                detailId:
                    detailId,

                instanceKey:
                    instanceKey,

                expectedId:
                    'composition-body-'
                    +
                    detailId
                    +
                    '-'
                    +
                    instanceKey
            }
        );

        return;
    }


    $container.empty();


    switch (questionTypeId) {

        // انتخابی
        case 1:

            renderCompositionChoice(
                question,
                $container,
                instanceKey
            );

            break;


        // عددی
        case 3:

            renderCompositionNumber(
                question,
                $container,
                instanceKey
            );

            break;


        // تشریحی
        case 4:

            renderCompositionText(
                question,
                $container,
                instanceKey
            );

            break;


        // تاریخی
        case 5:

            renderCompositionDate(
                question,
                $container,
                instanceKey
            );

            break;


        // ورودی معتبر
        case 6:

            renderCompositionPattern(
                question,
                $container,
                instanceKey
            );

            break;


        // ستاره‌ای
        case 10:

            renderCompositionStar(
                question,
                $container,
                instanceKey
            );

            break;


        // Range
        case 11:

            renderCompositionRange(
                question,
                $container,
                instanceKey
            );

            break;

        case FILE_UPLOAD_TYPE_ID:

            renderCompositionFile(
                question,
                $container
            );

            break;

        default:

            console.warn(
                'Unsupported composition question:',
                questionTypeId,
                question
            );


            $container.html(`
                <div class="composition-unsupported">
                    نوع این سوال در حال حاضر پشتیبانی نمی‌شود.
                </div>
            `);

            break;
    }
}

function renderCompositionRange(
    question,
    $container,
    instanceKey
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const min =
        Number(
            question.lowerLimitNumericValue
        );


    const max =
        Number(
            question.upperLimitNumericValue
        );


    const minFa =
        toFarsiNumber(min);


    const maxFa =
        toFarsiNumber(max);


    // برای جلوگیری از ID تکراری در Loop
    const rangeId =
        'composition-range-'
        +
        detailId
        +
        '-'
        +
        instanceKey;


    const rangeName =
        'composition-rangeslider-'
        +
        detailId
        +
        '-'
        +
        instanceKey;


    const html = `

        <div class="Rangeslider composition-range">

            <span class="range-slider">

                <input
                    class="slider composition-range-input"
                    id="${rangeId}"
                    name="${rangeName}"
                    type="range"

                    min="${min}"
                    max="${max}"

                    value="${min}"

                    data-default-unset="true"

                    oninput="updateCompositionSlider(this)"
                    onchange="updateCompositionSlider(this)"
                />


                <span class="slider-container">

                    <span class="bar persian-digits">

                        <span
                            style="width: 0%;">
                        </span>

                    </span>


                    <span
                        class="bar-btn"
                        style="right: 0%;">

                        <span></span>

                    </span>

                </span>

            </span>


            <div class="minMaxNumber">

                <div class="minnumber">
                    ${minFa}
                </div>

                <div class="maxnumber">
                    ${maxFa}
                </div>

            </div>

        </div>


        <span class="alertRageSlider">
            برای انتخاب، نشانه را حرکت دهید
        </span>

    `;


    $container.html(
        html
    );
}

function renderCompositionChoice(
    question,
    $container,
    instanceKey
) {

    const detailId =
        Number(
            question.votePackageDetailId
        );


    const items =
        Array.isArray(
            question.voteQuestionItemDtoList
        )
            ? question.voteQuestionItemDtoList
            : [];


    const maxSelection =
        Number(
            question.upperLimitChosenCount
            || 1
        );


    const isMultiple =
        maxSelection > 1;


    // خیلی مهم:
    // Name برای هر Child در هر Instance یکتا است
    const inputName =
        'voteQuestionItem-'
        +
        detailId
        +
        '-'
        +
        instanceKey;


    $container.empty();


    items.forEach(
        function (item, index) {

            const itemId =
                Number(
                    item.voteQuestionItemId
                );


            // خیلی مهم:
            // ID هم باید instanceKey داشته باشد
            const inputId =
                'voteQuestionItem-'
                +
                detailId
                +
                '-'
                +
                instanceKey
                +
                '-'
                +
                itemId;


            const inputType =
                isMultiple
                    ? 'checkbox'
                    : 'radio';


            const wrapperClass =
                isMultiple
                    ? 'inputGroup checkbox'
                    : 'inputGroup';


            const title =
                item.title
                || '';


            const imageHtml =
                item.imageUrl
                    ? `
                        <div class="vote-option-image-wrapper">

                            <img
                                class="vote-option-image"
                                src="${item.imageUrl}"
                                alt=""
                            />

                            <span class="zoom-icon">
                                ${zoomSvg}
                            </span>

                        </div>
                      `
                    : '';


            const html = `

                <div class="${wrapperClass}">

                    <input
                        id="${inputId}"
                        name="${inputName}"
                        value="${itemId}"
                        type="${inputType}"
                    />

                    <label
                        for="${inputId}"
                    >

                        ${title}

                        ${imageHtml}

                    </label>

                </div>

            `;


            $container.append(
                html
            );

        }
    );
}

// باز کردن مودال روی کلیک عکس
$(document).on('click', '.zoom-icon', function (e) {
    e.preventDefault();
    var src = $(this).closest('.vote-option-image-wrapper').find('.vote-option-image').attr('src');
    $('#imgModalSrc').attr('src', src);
    $('#imgModal').addClass('is-open');
});

$(document).on('click', '.option-image-wrapper', function (e) {
    e.preventDefault();
    e.stopPropagation();
    var $wrapper = $(this).hasClass('option-image-wrapper')
        ? $(this)
        : $(this).closest('.option-image-wrapper');

    var src = $wrapper.find('.option-image').attr('src');

    if (!src) return;

    $('#imgModalSrc').attr('src', src);
    $('#imgModal').addClass('is-open');
});



$('#imgModalClose').on('click', function () {
    $('#imgModal').removeClass('is-open');
});

$('#imgModal').on('click', function (e) {
    if (e.target === this) $(this).removeClass('is-open');
});

$(document).on('keydown', function (e) {
    if (e.key === 'Escape') $('#imgModal').removeClass('is-open');
});


function initMobileCombobox(id, initialItems) {
    const $container = $('#container-' + id);
    const $trigger = $('#trigger-' + id);
    const $sheet = $('#sheet-' + id);
    const $overlay = $('#overlay-' + id);
    const $search = $('#search-' + id);
    const $list = $('#list-' + id);
    const $hidden = $('#hidden-' + id);
    const $tags = $('#tags-' + id);
    const $close = $('#close-' + id);
    const $triggerText = $('#triggerText-' + id);
    const $empty = $('#empty-' + id);
    const $hint = $('#hint-' + id);

    const selectionMode = String($container.data('selection-mode') || 'single').toLowerCase();
    const isMultiple = selectionMode === 'multiple';

    const rawMinSelection = $container.data('min-selection');
    const minSelection = rawMinSelection !== undefined && rawMinSelection !== null && rawMinSelection !== ''
        ? parseInt(rawMinSelection, 10)
        : null;

    const rawMaxSelection = $container.data('max-selection');
    const maxSelection = rawMaxSelection !== undefined && rawMaxSelection !== null && rawMaxSelection !== ''
        ? parseInt(rawMaxSelection, 10)
        : null;

    const rawCloseOnSelect = String($container.data('close-on-select')).toLowerCase();
    const closeOnSelect = rawCloseOnSelect === 'true';

    const rawSearchable = String($container.data('searchable')).toLowerCase();
    const searchable = rawSearchable !== 'false';

    const singlePlaceholder = 'جستجو و انتخاب گزینه...';
    const multiPlaceholder = 'جستجو و انتخاب گزینه‌ها...';

    let selectedItems = Array.isArray(initialItems) ? initialItems : [];

    function openSheet() {
        $overlay.fadeIn(180);
        $sheet.addClass('active');
        $('body').css('overflow', 'hidden');

        if (searchable && $search.length) {
            setTimeout(function () {
                $search.trigger('focus');
            }, 220);
        }

        updateHint();
    }

    function closeSheet() {
        $sheet.removeClass('active');
        $overlay.fadeOut(180);
        $('body').css('overflow', '');

        if (searchable && $search.length) {
            $search.val('');
            filterOptions('');
        }

        hideHint();
    }

    function showHint(message) {
        if (!message) return;
        $hint.text(message).stop(true, true).fadeIn(150);
    }

    function hideHint() {
        $hint.stop(true, true).fadeOut(150).text('');
    }

    function updateHint() {
        if (!isMultiple) {
            hideHint();
            return;
        }

        const count = selectedItems.length;

        if (maxSelection && count >= maxSelection) {
            showHint('حداکثر ' + maxSelection + ' مورد قابل انتخاب است');
            return;
        }

        if (minSelection && count < minSelection) {
            showHint('حداقل ' + minSelection + ' مورد باید انتخاب شود');
            return;
        }

        if (minSelection && maxSelection) {
            showHint('حداقل ' + minSelection + ' و حداکثر ' + maxSelection + ' مورد قابل انتخاب است');
            return;
        }

        if (minSelection) {
            showHint('حداقل ' + minSelection + ' مورد باید انتخاب شود');
            return;
        }

        if (maxSelection) {
            showHint('حداکثر ' + maxSelection + ' مورد قابل انتخاب است');
            return;
        }

        hideHint();
    }

    function filterOptions(query) {
        query = (query || '').toLowerCase().trim();
        let hasResult = false;

        $list.find('.sheet-option').each(function () {
            const $option = $(this);
            const text = String($option.data('label') || '').toLowerCase();
            const matched = text.indexOf(query) > -1;

            $option.toggle(matched);
            if (matched) hasResult = true;
        });

        $empty.toggle(!hasResult);
    }

    function syncOptionSelectionState() {
        $list.find('.sheet-option').each(function () {
            const $option = $(this);
            const val = String($option.data('value'));

            const isSelected = selectedItems.some(function (item) {
                return item.val === val;
            });

            $option.toggleClass('selected', isSelected);
        });
    }

    function updateUI() {
        $tags.empty();

        if (isMultiple) {
            const values = selectedItems.map(function (item) {
                return item.val;
            });

            $hidden.val(values.join(','));

            selectedItems.forEach(function (item) {
                const $tag = $(`
                    <span class="m-tag">
                        ${item.label}
                        <i class="remove-tag" data-val="${item.val}">&times;</i>
                    </span>
                `);
                $tags.append($tag);
            });

            if (selectedItems.length > 0) {
                $trigger.addClass('has-value');
                $triggerText.text(selectedItems.length + ' مورد انتخاب شد');
            } else {
                $trigger.removeClass('has-value');
                $triggerText.text(multiPlaceholder);
            }
        } else {
            const selected = selectedItems.length ? selectedItems[0] : null;

            $hidden.val(selected ? selected.val : '');
            $tags.empty();

            if (selected) {
                $trigger.addClass('has-value');
                $triggerText.text(selected.label);
            } else {
                $trigger.removeClass('has-value');
                $triggerText.text(singlePlaceholder);
            }
        }

        syncOptionSelectionState();
        updateHint();
    }

    function selectSingle(val, label) {
        const isMainChoice = $container.closest('#DetailsQuestion').length && clientIsSingleChoice();
        if (isMainChoice && (clientQuestionRequests || clientExamTimer.isExpired())) return;
        selectedItems = [{ val: val, label: label }];
        updateUI();

        if (closeOnSelect) {
            closeSheet();
        }
        if (isMainChoice) clientScheduleAutoAdvance();
    }

    function toggleMultiple(val, label) {
        console.log('val', val)
        console.log('selectedItems', selectedItems)
        const exists = selectedItems.some(function (item) {
            return item.val === val;
        });

        if (exists) {
            selectedItems = selectedItems.filter(function (item) {
                return item.val !== val;
            });
            updateUI();
            return;
        }

        if (maxSelection && selectedItems.length >= maxSelection) {
            showHint('فقط ' + maxSelection + ' مورد می‌توانید انتخاب کنید');
            return;
        }

        selectedItems.push({ val: val, label: label });
        updateUI();

        if (closeOnSelect) {
            closeSheet();
        }
    }

    $trigger.on('click', openSheet);
    $close.on('click', closeSheet);
    $overlay.on('click', closeSheet);

    if (searchable && $search.length) {
        $search.on('input', function () {
            filterOptions($(this).val());
        });
    }

    $list.on('click', '.sheet-option', function (e) {
        if ($(e.target).closest('.option-image-wrapper').length) {
            return;
        }

        const $option = $(this);
        const val = String($option.data('value') || '');
        const label = String($option.data('label') || '');
        console.log('isMultiple', isMultiple)
        if (isMultiple) {
            toggleMultiple(val, label);
        } else {
            selectSingle(val, label);
        }
    });


    $tags.on('click', '.remove-tag', function (e) {
        e.stopPropagation();

        if (!isMultiple) return;

        const val = String($(this).data('val') || '');

        selectedItems = selectedItems.filter(function (item) {
            return item.val !== val;
        });

        updateUI();
    });

    updateUI();
}


document.addEventListener("DOMContentLoaded", function () {
    const mobileInput = document.getElementById("MobileNumber");
    if (!mobileInput) return;

    // ۱. فیلتر کردن ورودی با استفاده از تابع isNumberKey موجود شما
    mobileInput.addEventListener("keypress", function (evt) {
        if (typeof isNumberKey === "function") {
            const isValid = isNumberKey(evt);
            if (!isValid) {
                evt.preventDefault();
            }
        }
    });

    // ۲. تبدیل در لحظه اعداد به فارسی
    mobileInput.addEventListener("input", function () {
        this.value = toPersianDigits(this.value);
    });

    // ۳. مدیریت رویدادهای کلیک و کیبورد بر اساس نوع اینپوت
    if (mobileInput.classList.contains("mobile-input-type-qr")) {
        // برای حالت QRTerminal
        mobileInput.addEventListener("click", function () {
            if (typeof toggleNumberPad === "function") {
                toggleNumberPad();
            }
        });
    } else {
        // برای حالت SMS و Default
        mobileInput.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.keyCode === 13) {
                if (typeof eventHandlersendOtpCode === "function") {
                    eventHandlersendOtpCode(event);
                }
            }
        });
    }
});


function eventHandlerFunc(event) {
    event.preventDefault();
    $('#nextBtn').click();
}
function eventHandlersendOtpCode(event) {
    event.preventDefault();
    sendOtpCode();
}
function eventHandlerVerifiedOtp(event) {
    event.preventDefault();
    VerifiedOtp();
}
function isNumberKey(evt) {
    var charCode = (evt.which) ? evt.which : evt.keyCode
    if (charCode > 31 && (charCode < 48 || charCode > 57))
        return false;
    return true;
}

function GetIdQuestionAndLoadAnswear(
    getTypeForAnwesr,
    CurrentQuestion,
    data,
    savedAnswers,
    compositionSteps
) {
    switch (getTypeForAnwesr) {

        //انتخابی
        case 1:
            if (data.data.displayType == 2) {
                $('#DetailsQuestion').empty();
                var items = data.data.voteQuestionItemDtoList || [];
                var questionTitle = data.data.title || "انتخاب کنید";
                var uniqueId = data.data.voteQuestionId || Math.floor(Math.random() * 10000);

                // تنظیمات بر اساس دیتای سرور
                var selectionMode = data.data.upperLimitChosenCount > 1 ? "multiple" : "single";
                var isMultiple = selectionMode === "multiple";
                var maxSelection = data.data.upperLimitChosenCount || "";
                var closeOnSelect = !isMultiple;
                var searchable = true;

                // استخراج پاسخ‌های قبلی
                var preSelectedItems = [];
                var preSelectedIds = [];
                if (CurrentQuestion && CurrentQuestion.VoteAnswerDetailQuestionItem.length) {
                    for (var j = 0; j < CurrentQuestion.VoteAnswerDetailQuestionItem.length; j++) {
                        var sId = CurrentQuestion.VoteAnswerDetailQuestionItem[j].VoteQuestionItemId;
                        preSelectedIds.push(String(sId));

                        // پیدا کردن متن گزینه برای نمایش در تگ‌ها
                        var foundItem = items.find(function (i) { return i.voteQuestionItemId == sId; });
                        if (foundItem) {
                            preSelectedItems.push({ val: sId, label: foundItem.title });
                        }
                    }
                }

                var placeholderText = isMultiple ? "جستجو و انتخاب گزینه‌ها..." : "جستجو و انتخاب گزینه...";

                // ایجاد HTML (همان ساختار قبلی با مقادیر اولیه)
                var html = `
                <div class="mobile-combo-container" 
                     id="container-${uniqueId}" 
                     data-selection-mode="${selectionMode}" 
                     data-max-selection="${maxSelection}"
                     data-close-on-select="${closeOnSelect}"
                     data-searchable="${searchable}">
         
                    <div class="combo-trigger" id="trigger-${uniqueId}">
                        <span class="trigger-text" id="triggerText-${uniqueId}">${placeholderText}</span>
                        <span class="combo-arrow"></span>
                    </div>
                    <div class="combo-overlay" id="overlay-${uniqueId}"></div>
                    <div class="combo-sheet" id="sheet-${uniqueId}">
                        <div class="sheet-header">
                            <div class="sheet-handle"></div>
                            <div class="sheet-title-row">
                                <span class="sheet-title">${questionTitle}</span>
                                <button type="button" class="sheet-close" id="close-${uniqueId}">&times;</button>
                            </div>
                            ${searchable ? `<div class="sheet-search-wrapper"><input type="text" id="search-${uniqueId}" class="sheet-search-input" placeholder="جستجو..." autocomplete="off"></div>` : ""}
                            <div class="selection-hint" id="hint-${uniqueId}" style="display:none;"></div>
                        </div>
                        <div class="sheet-body">
                            <ul class="sheet-list" id="list-${uniqueId}">`;

                for (var i = 0; i < items.length; i++) {
                    var isSelected = preSelectedIds.indexOf(String(items[i].voteQuestionItemId)) > -1;

                    html += `
                        <li class="sheet-option ${isSelected ? 'selected' : ''}" 
                            data-value="${items[i].voteQuestionItemId}" 
                            data-label="${items[i].title}">
                            <div class="option-check ${isMultiple ? 'is-checkbox' : 'is-radio'}"></div>

                            <div class="option-info">
                                <span class="option-title">${items[i].title}</span>
                                ${items[i].imageUrl ? `<div class="option-image-wrapper"><img class="option-image" src="${items[i].imageUrl}" alt="${items[i].title}"><span class="option-zoom-icon">${zoomSvg}</span></div>` : ''}
                            </div>
                        </li>`;
                }

                html += `
                            </ul>
                            <div class="empty-state" id="empty-${uniqueId}" style="display:none;">موردی یافت نشد</div>
                        </div>
                    </div>
                    <div class="combo-tags" id="tags-${uniqueId}"></div>
                    <input type="hidden" name="Answers[${uniqueId}].Value" id="hidden-${uniqueId}" class="combo-hidden-value" value="${preSelectedIds.join(',')}" />
                </div>`;

                $('#DetailsQuestion').append(html);

                // فراخوانی تابع Init با داده‌های لود شده
                initMobileCombobox(uniqueId, preSelectedItems);
            } else {
                $('#DetailsQuestion').empty();

                if (data.data.upperLimitChosenCount > 1) {
                    for (var option = 0; option < data.data.voteQuestionItemDtoList.length; option++) {
                        $('#DetailsQuestion').append(' <div class="inputGroup checkbox"><input class="multiType" id="voteQuestionItem' + option + '" name="voteQuestionItem" value="'
                            + data.data.voteQuestionItemDtoList[option].voteQuestionItemId + '" type="checkbox" /><label for="voteQuestionItem' + option + '"> '
                            + data.data.voteQuestionItemDtoList[option].title + (data.data.voteQuestionItemDtoList[option].imageUrl ?
                                '<div class="vote-option-image-wrapper">' +
                                '<img class="vote-option-image" src="' + data.data.voteQuestionItemDtoList[option].imageUrl + '" alt="" />' +
                                '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                '</div>' : '') + '  </label></div > ');

                        for (var ItemSelected = 0; ItemSelected < CurrentQuestion.VoteAnswerDetailQuestionItem.length; ItemSelected++) {

                            var ThisChecked = CurrentQuestion.VoteAnswerDetailQuestionItem[ItemSelected].VoteQuestionItemId;

                            if (ThisChecked == data.data.voteQuestionItemDtoList[option].voteQuestionItemId) {
                                $('input#voteQuestionItem' + option + '').prop('checked', true);
                            }
                        }
                    }
                }
                else {

                    for (var option = 0; option < data.data.voteQuestionItemDtoList.length; option++) {
                        if (CurrentQuestion.VoteAnswerDetailQuestionItem.length !== 0) {
                            if (CurrentQuestion.VoteAnswerDetailQuestionItem[0].VoteQuestionItemId == data.data.voteQuestionItemDtoList[option].voteQuestionItemId) {
                                $('#DetailsQuestion').append(' <div class="inputGroup"><input id="voteQuestionItem' + option + '" name="voteQuestionItem" value="'
                                    + data.data.voteQuestionItemDtoList[option].voteQuestionItemId + '" type="radio" checked="checked" /><label for="voteQuestionItem' + option + '"> '
                                    + data.data.voteQuestionItemDtoList[option].title + (data.data.voteQuestionItemDtoList[option].imageUrl ?
                                        '<div class="vote-option-image-wrapper">' +
                                        '<img class="vote-option-image" src="' + data.data.voteQuestionItemDtoList[option].imageUrl + '" alt="" />' +
                                        '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                        '</div>' : '') + '  </label></div > ');
                            }
                            else {
                                $('#DetailsQuestion').append(' <div class="inputGroup"><input id="voteQuestionItem' + option + '" name="voteQuestionItem" value="'
                                    + data.data.voteQuestionItemDtoList[option].voteQuestionItemId + '" type="radio" /><label for="voteQuestionItem' + option + '"> '
                                    + data.data.voteQuestionItemDtoList[option].title + (data.data.voteQuestionItemDtoList[option].imageUrl ?
                                        '<div class="vote-option-image-wrapper">' +
                                        '<img class="vote-option-image" src="' + data.data.voteQuestionItemDtoList[option].imageUrl + '" alt="" />' +
                                        '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                        '</div>' : '') + '  </label></div > ');
                            }
                        } else {


                            if (data.data.upperLimitChosenCount > 1) {
                                for (var option = 0; option < data.data.voteQuestionItemDtoList.length; option++) {
                                    $('#DetailsQuestion').append(' <div class="inputGroup checkbox"><input class="multiType" id="voteQuestionItem' + option + '" name="voteQuestionItem" value="'
                                        + data.data.voteQuestionItemDtoList[option].voteQuestionItemId + '" type="checkbox" /><label for="voteQuestionItem' + option + '"> '
                                        + data.data.voteQuestionItemDtoList[option].title + (data.data.voteQuestionItemDtoList[option].imageUrl ?
                                            '<div class="vote-option-image-wrapper">' +
                                            '<img class="vote-option-image" src="' + data.data.voteQuestionItemDtoList[option].imageUrl + '" alt="" />' +
                                            '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                            '</div>' : '') + '  </label></div > ');

                                }
                            } else {
                                for (var option = 0; option < data.data.voteQuestionItemDtoList.length; option++) {
                                    $('#DetailsQuestion').append(' <div class="inputGroup"><input id="voteQuestionItem' + option + '" name="voteQuestionItem" value="'
                                        + data.data.voteQuestionItemDtoList[option].voteQuestionItemId + '" type="radio" /><label for="voteQuestionItem' + option + '"> '
                                        + data.data.voteQuestionItemDtoList[option].title + (data.data.voteQuestionItemDtoList[option].imageUrl ?
                                            '<div class="vote-option-image-wrapper">' +
                                            '<img class="vote-option-image" src="' + data.data.voteQuestionItemDtoList[option].imageUrl + '" alt="" />' +
                                            '<span class="zoom-icon">' + zoomSvg + '</span>' +
                                            '</div>' : '') + '  </label></div > ');
                                }
                            }

                        }

                    }
                }
                $('.LimitDataDetails').append('<input id="voteQuestionItemMin" value="' + data.data.lowerLimitChosenCount + '" type="hidden" /> <input id="voteQuestionItemMax" value="' + data.data.upperLimitChosenCount + '" type="hidden" />')
            }
            break;
        case 2:

            break;
        //عددی
        case 3:
            $('#DetailsQuestion').empty();
            $('#DetailsQuestion').append('<div class="FormInputs"><input class="inputFild" min="'
                + data.data.lowerLimitNumericValue + '" max="'
                + data.data.upperLimitNumericValue + '" type="number" placeholder="ورود عدد "  id="getNumber" name="getNumber" value="'
                + CurrentQuestion.ValueNumeric + '" /><div class="material-form__focus-animation"></div><p class="error-text hidden">'
                + data.data.voteQuestion.validationMessage + '</p></div>');

            break;
        //تشریحی
        case 4: {

            $('#DetailsQuestion')
                .empty();


            const maxLength =
                Number(
                    data.data.stringMaxLength
                );


            const currentValue =
                CurrentQuestion?.ValueString
                ??
                '';


            const validationMessage =
                data.data.voteQuestion
                    ?.validationMessage
                ??
                '';


            let answerControl = '';


            /*
             * پاسخ کوتاه
             */
            if (
                maxLength <= 50
            ) {

                answerControl = `
            <input
                class="inputFild"
                type="text"
                id="textAreaDec"
                name="textAreaDec"
                maxlength="${maxLength}"
                placeholder=""
                autocomplete="off"
                oninput="CountContentChar(this, ${maxLength})"
            />
        `;

            }

            /*
             * پاسخ بلند
             */
            else {

                answerControl = `
            <textarea
                class="inputFildText"
                id="textAreaDec"
                name="textAreaDec"
                maxlength="${maxLength}"
                rows="4"
                placeholder=""
                oninput="CountContentChar(this, ${maxLength})"
            ></textarea>
        `;

            }


            $('#DetailsQuestion')
                .append(`
            <div class="FormInputs">

                ${answerControl}

                <div class="material-form__focus-animation">
                </div>

                <p class="error-text hidden">
                    ${validationMessage}
                </p>

            </div>
        `);


            /*
             * مقدار قبلی
             */
            $('#textAreaDec')
                .val(
                    currentValue
                );


            /*
             * شمارنده
             */
            $('#DetailsQuestion')
                .append(`
            <div id="charCount">
                ${maxLength} / ${currentValue.length}
            </div>
        `);


            break;
        }

        //تاریخی
        case 5:
            $('#DetailsQuestion').empty();
            $('#DetailsQuestion').append('<div class="FormInputs"><input class="inputFild" type="text" placeholder="انتخاب تاریخ"  data-jdp data-jdp-min-date="'
                + data.data.lowerLimitDateValue + '" data-jdp-max-date="' + data.data.upperLimitDateValue + '" data-jdp-only-date id="getDate" value="'
                + CurrentQuestion.ValueDateTime + '" /><div class="material-form__focus-animation"></div><p class="error-text hidden">'
                + data.data.voteQuestion.validationMessage + '</p></div>');

            break;

        //ورودی معتبر
        case 6:
            $('#DetailsQuestion').empty();
            $('#DetailsQuestion').append('<div class="FormInputs"><input class="inputFild"  type="text" pattern="'
                + data.data.voteQuestion.inputPatternList.pattern + '" placeholder="' + data.data.voteQuestion.inputPatternList.title + '"  id="textAreaDec" value="'
                + CurrentQuestion.ValueString + '" /><div class="material-form__focus-animation"></div><p class="error-text hidden">'
                + data.data.voteQuestion.validationMessage + '</p></div>');

            break;

        //star
        case 10:

            $('#DetailsQuestion').empty();

            var valueSelect = CurrentQuestion.ValueNumeric;


            if (data.data.upperLimitNumericValue == 3) {
                $('#DetailsQuestion').append('<div class= "starRating" ><div class="stars"><form class="flex-row-revers" action=""><input class="star star-3"  value="3" id="star-3" type="radio" name="star" /><label class="star star-3" for="star-3"></label><input class="star star-2"  value="2" id="star-2" type="radio" name="star" /><label class="star star-2" for="star-2"></label><input class="star star-1"  value="1" id="star-1" type="radio" name="star" /><label class="star star-1" for="star-1"></label></form></div></div > ');
                $('input#star-' + option + '').prop('checked', true);

                $('input#star-' + valueSelect)
                    .prop('checked', true);
            }


            if (data.data.upperLimitNumericValue == 5) {
                $('#DetailsQuestion').append('<div class= "starRating" ><div class="stars"><form class="flex-row-revers" action=""><input class="star star-5" id="star-5" value="5" type="radio" name="star" /><label class="star star-5" for="star-5"></label><input class="star star-4" id="star-4" value="4" type="radio" name="star" /><label class="star star-4" for="star-4"></label><input class="star star-3"  value="3" id="star-3" type="radio" name="star" /><label class="star star-3" for="star-3"></label><input class="star star-2"  value="2" id="star-2" type="radio" name="star" /><label class="star star-2" for="star-2"></label><input class="star star-1"  value="1" id="star-1" type="radio" name="star" /><label class="star star-1" for="star-1"></label></form></div></div > ');
                $('input#star-' + valueSelect + '').prop('checked', true);
            }


            break;

        case 11:
            $('#DetailsQuestion').empty();
            var valueSelect = CurrentQuestion.ValueNumeric;
            $('#DetailsQuestion').append('<div class="Rangeslider"><span class= "range-slider" ><input dir="ltr" class="slider" id="rangevalueInput" value="'
                + CurrentQuestion.ValueNumeric + '" min="'
                + data.data.lowerLimitNumericValue + '" max="'
                + data.data.upperLimitNumericValue + '" name="rangeslider" type="range" oninput="updateSlider(this)"><span class="slider-container"><span class="bar"><span style="width: '
                + ((valueSelect * 100) / ((data.data.upperLimitNumericValue) - (data.data.lowerLimitNumericValue))) + '%;"></span></span><span class="bar-btn" style="left: '
                + ((valueSelect * 100) / ((data.data.upperLimitNumericValue) - (data.data.lowerLimitNumericValue))) + '%;"><span>'
                + toPersianDigits(CurrentQuestion.ValueNumeric) + '</span></span></span></span><div class="minMaxNumber"><div class="minnumber">'
                + toPersianDigits(data.data.upperLimitNumericValue)  + '</div> <div class="maxnumber">'
                + toPersianDigits(data.data.lowerLimitNumericValue) + '</div></div></div> '
            );

            break;

        case 12:
            $('#DetailsQuestion').empty();
            var items = data.data.dataSourceItemDtoList || [];
            var questionTitle = data.data.title || "انتخاب کنید";
            var uniqueId = data.data.voteQuestionId || Math.floor(Math.random() * 10000);
            var config = data.data.config || {};

            // تنظیمات بر اساس دیتای سرور
            var selectionMode = (config.selectionMode || "single").toLowerCase();
            var isMultiple = selectionMode === "multiple";
            var maxSelection = config.maxSelection || "";
            var closeOnSelect = typeof config.closeOnSelect === "boolean" ? config.closeOnSelect : !isMultiple;
            var searchable = typeof config.searchable === "boolean" ? config.searchable : true;

            // استخراج پاسخ‌های قبلی
            var preSelectedItems = [];
            var preSelectedIds = [];
            if (CurrentQuestion && CurrentQuestion.DataSourceItemId) {
                //for (var j = 0; j < CurrentQuestion.VoteAnswerDetailQuestionItem.length; j++) {
                var sId = CurrentQuestion.DataSourceItemId;
                preSelectedIds.push(String(sId));

                // پیدا کردن متن گزینه برای نمایش در تگ‌ها
                var foundItem = items.find(function (i) { return i.dataSourceItemId == sId; });
                if (foundItem) {
                    preSelectedItems.push({ val: sId, label: foundItem.title });
                }
                //}
            }

            var placeholderText = isMultiple ? "جستجو و انتخاب گزینه‌ها..." : "جستجو و انتخاب گزینه...";

            // ایجاد HTML (همان ساختار قبلی با مقادیر اولیه)
            var html = `
                <div class="mobile-combo-container" 
                     id="container-${uniqueId}" 
                     data-selection-mode="${selectionMode}" 
                     data-max-selection="${maxSelection}"
                     data-close-on-select="${closeOnSelect}"
                     data-searchable="${searchable}">
         
                    <div class="combo-trigger" id="trigger-${uniqueId}">
                        <span class="trigger-text" id="triggerText-${uniqueId}">${placeholderText}</span>
                        <span class="combo-arrow"></span>
                    </div>
                    <div class="combo-overlay" id="overlay-${uniqueId}"></div>
                    <div class="combo-sheet" id="sheet-${uniqueId}">
                        <div class="sheet-header">
                            <div class="sheet-handle"></div>
                            <div class="sheet-title-row">
                                <span class="sheet-title">${questionTitle}</span>
                                <button type="button" class="sheet-close" id="close-${uniqueId}">&times;</button>
                            </div>
                            ${searchable ? `<div class="sheet-search-wrapper"><input type="text" id="search-${uniqueId}" class="sheet-search-input" placeholder="جستجو..." autocomplete="off"></div>` : ""}
                            <div class="selection-hint" id="hint-${uniqueId}" style="display:none;"></div>
                        </div>
                        <div class="sheet-body">
                            <ul class="sheet-list" id="list-${uniqueId}">`;

            for (var i = 0; i < items.length; i++) {
                var isSelected = preSelectedIds.indexOf(String(items[i].dataSourceItemId)) > -1;
                html += `
                        <li class="sheet-option ${isSelected ? 'selected' : ''}" 
                            data-value="${items[i].dataSourceItemId}" 
                            data-label="${items[i].title}">
                            <div class="option-check ${isMultiple ? 'is-checkbox' : 'is-radio'}"></div>

                            <div class="option-info">
                                <span class="option-title">${items[i].title}</span>
                                ${items[i].imageUrl ? `<div class="option-image-wrapper"><img class="option-image" src="${items[i].imageUrl}" alt="${items[i].title}"><span class="option-zoom-icon">${zoomSvg}</span></div>` : ''}
                            </div>
                        </li>`;
            }

            html += `
                            </ul>
                            <div class="empty-state" id="empty-${uniqueId}" style="display:none;">موردی یافت نشد</div>
                        </div>
                    </div>
                    <div class="combo-tags" id="tags-${uniqueId}"></div>
                    <input type="hidden" name="Answers[${uniqueId}].Value" id="hidden-${uniqueId}" class="combo-hidden-value" value="${preSelectedIds.join(',')}" />
                </div>`;

            $('#DetailsQuestion').append(html);

            // فراخوانی تابع Init با داده‌های لود شده
            initMobileCombobox(uniqueId, preSelectedItems);
            break;

        case 13: {

            const repeatGroups =
                groupCompositionAnswersByRepeatIndex(
                    compositionSteps
                );


            console.log(
                'Composition repeatGroups:',
                repeatGroups
            );


            /*
             * GetTypeQuestionAndLoadDetails
             * ممکن است یک instance پیش‌فرض ساخته باشد.
             *
             * چون قرار است instanceهای ذخیره‌شده
             * را خودمان دوباره بسازیم،
             * لیست را پاک می‌کنیم.
             */
            $('.composition-repeat-list')
                .empty();


            if (
                repeatGroups.length > 0
            ) {

                repeatGroups.forEach(
                    function (group) {

                        console.log(
                            'Restore RepeatIndex:',
                            group.RepeatIndex,
                            group.Answers
                        );


                        addCompositionInstance(
                            group.Answers,
                            false
                        );

                        setTextareaRowsByMaxLength();

                    }
                );

            }
            else {

                /*
                 * اگر هنوز هیچ پاسخی وجود ندارد
                 * یک instance خالی بساز
                 */
                addCompositionInstance(
                    undefined,
                    false
                );

            }


            break;
        }
        case FILE_UPLOAD_TYPE_ID: {

            /*
             * ==========================================
             * File Question Restore
             * ==========================================
             */

            const detailId =
                Number(
                    CurrentQuestion
                        ?.VotePackageDetailId
                    ??
                    data.data
                        ?.votePackageDetailId
                    ??
                    0
                );


            if (
                !detailId
            ) {

                console.error(
                    'File Question detailId not found',
                    {
                        CurrentQuestion:
                            CurrentQuestion,

                        data:
                            data
                    }
                );

                break;

            }


            /*
             * فایل‌های واقعی از Map گرفته می‌شوند.
             * File object داخل allAnswerList نیست.
             */
            const files =
                getFileQuestionFiles(
                    detailId
                );


            console.log(
                'RESTORE FILE QUESTION:',
                {
                    detailId:
                        detailId,

                    files:
                        files,

                    currentQuestion:
                        CurrentQuestion
                }
            );


            /*
             * UI قبلاً توسط
             * GetTypeQuestionAndLoadDetails
             * ساخته شده است.
             *
             * اینجا فقط فایل‌های انتخاب‌شده
             * دوباره نمایش داده می‌شوند.
             */
            if (
                files.length > 0
            ) {

                renderSelectedVoteFiles(
                    detailId
                );

            }
            else {

                $('#selectedVoteFiles')
                    .empty();

            }


            /*
             * خطای قبلی پاک شود
             */
            $('.file-question-error')
                .addClass(
                    'hidden'
                )
                .empty();


            $('#isMandatoryText')
                .empty();


            break;
        }

        default:

            break;
    }

}

function restoreCompositionAnswers(
    composition,
    answers
) {

    if (
        !Array.isArray(answers)
    ) {
        return;
    }


    answers.forEach(
        function (answer) {

            const detailId =
                Number(
                    answer
                        .VotePackageDetailId
                );


            const $question =
                $(
                    '.composition-question'
                    +
                    '[data-detail-id="'
                    +
                    detailId
                    +
                    '"]'
                );


            if (
                !$question.length
            ) {
                return;
            }


            const typeId =
                Number(
                    $question.data(
                        'question-type'
                    )
                );


            // انتخابی
            if (
                typeId === 1
            ) {

                const items =
                    Array.isArray(
                        answer
                            .VoteAnswerDetailQuestionItem
                    )
                        ? answer
                            .VoteAnswerDetailQuestionItem
                        : [];


                items.forEach(
                    function (item) {

                        $question
                            .find(
                                'input[value="'
                                +
                                item.VoteQuestionItemId
                                +
                                '"]'
                            )
                            .prop(
                                'checked',
                                true
                            );

                    }
                );

            }


            // عددی
            else if (
                typeId === 3
            ) {

                $question
                    .find(
                        'input[type="number"]'
                    )
                    .first()
                    .val(
                        answer.ValueNumeric
                        ?? ''
                    );

            }


            // تشریحی
            else if (
                typeId === 4
            ) {

                $question
                    .find(
                        'textarea'
                    )
                    .first()
                    .val(
                        answer.ValueString
                        ?? ''
                    );

            }


            // تاریخ
            else if (
                typeId === 5
            ) {

                $question
                    .find(
                        'input[data-jdp]'
                    )
                    .first()
                    .val(
                        answer.ValueDateTimePersian
                        ??
                        answer.ValueDateTime
                        ??
                        ''
                    );

            }


            // ورودی معتبر
            else if (
                typeId === 6
            ) {

                $question
                    .find(
                        'input.inputFild'
                    )
                    .first()
                    .val(
                        answer.ValueString
                        ?? ''
                    );

            }


            // ستاره‌ای
            else if (
                typeId === 10
            ) {

                if (
                    answer.ValueNumeric !== null &&
                    answer.ValueNumeric !== undefined
                ) {

                    $question
                        .find(
                            'input.star[value="'
                            +
                            answer.ValueNumeric
                            +
                            '"]'
                        )
                        .prop(
                            'checked',
                            true
                        );

                }

            }


            // Range
            else if (
                typeId === 11
            ) {

                const $range =
                    $question
                        .find(
                            'input[type="range"]'
                        )
                        .first();


                if (
                    $range.length &&
                    answer.ValueNumeric !== null &&
                    answer.ValueNumeric !== undefined
                ) {

                    $range
                        .val(
                            answer.ValueNumeric
                        )
                        .removeAttr(
                            'data-default-unset'
                        )
                        .trigger(
                            'input'
                        );

                }

            }

        }
    );
}

function CountContentChar(inputElement, singleLimit) {
    const concatenatedLimit = singleLimit;
    const currentLength = inputElement.value.length;
    let remainingChars;
    let messageType;


    if (currentLength <= singleLimit) {
        remainingChars = singleLimit - currentLength;
        messageType = '';
    } else {
        const parts = Math.ceil(currentLength / concatenatedLimit);
        remainingChars = parts * concatenatedLimit - currentLength;
        messageType = `تعداد پیامک : ${parts} `;
    }

    // Update character count display
    $('#charCount').html('' + singleLimit + '/' + currentLength + '')
}


//stepProgreess


const previousBtn = document.getElementById('previousBtn');
const nextBtn = document.getElementById('nextBtn');
const backToPackage = document.getElementById('backToPackage');
const finishBtn = document.getElementById('finishBtn');
const content = document.getElementById('questionItem');
const typeOfAnswear = document.getElementById('typeOfAnswear');
const DetailsQuestion = document.getElementById('DetailsQuestion');
const bullets = [...document.querySelectorAll('.bullet')];

const MAX_STEPS = 4;
var currentStep = 0;
var countQuestion = 0;
var btnAction = 1;

function validateCurrentFileQuestionAnswer() {

    const $upload =
        $('.survey-file-upload')
            .first();


    if (
        $upload.length === 0
    ) {

        return {
            isValid: false,
            message:
                'اطلاعات بارگذاری فایل در دسترس نیست.'
        };

    }


    const detailId =
        Number(
            $upload.data(
                'detail-id'
            )
        );


    const minFiles =
        Number(
            $upload.data(
                'min-files'
            )
            ??
            0
        );


    const maxFiles =
        Number(
            $upload.data(
                'max-files'
            )
            ??
            1
        );


    const maxFileSizeBytes =
        Number(
            $upload.data(
                'max-file-size-bytes'
            )
            ??
            0
        );


    const allowedFileTypes =
        String(
            $upload.attr(
                'data-allowed-file-types'
            )
            ||
            ''
        )
            .split(',')
            .map(function (item) {

                return item
                    .trim()
                    .toLowerCase()
                    .replace(/^\./, '');

            })
            .filter(Boolean);


    const files =
        voteQuestionFiles.get(
            detailId
        )
        ||
        [];


    // ==========================================
    // حداقل تعداد فایل
    // ==========================================

    if (
        files.length <
        minFiles
    ) {

        return {
            isValid: false,

            message:
                minFiles === 1
                    ? 'انتخاب حداقل یک فایل الزامی است.'
                    : `انتخاب حداقل ${minFiles} فایل الزامی است.`
        };

    }


    // ==========================================
    // حداکثر تعداد فایل
    // ==========================================

    if (
        maxFiles > 0
        &&
        files.length > maxFiles
    ) {

        return {
            isValid: false,

            message:
                `حداکثر ${maxFiles} فایل قابل انتخاب است.`
        };

    }


    // ==========================================
    // حداکثر حجم هر فایل
    // ==========================================

    if (
        maxFileSizeBytes > 0
    ) {

        const oversizedFile =
            files.find(
                function (file) {

                    return (
                        file.size >
                        maxFileSizeBytes
                    );

                }
            );


        if (
            oversizedFile
        ) {

            return {
                isValid: false,

                message:
                    `حجم فایل «${oversizedFile.name}» بیشتر از ${formatFileSize(maxFileSizeBytes)} است.`
            };

        }

    }


    // ==========================================
    // فرمت فایل
    // ==========================================

    if (
        allowedFileTypes.length > 0
    ) {

        const invalidFile =
            files.find(
                function (file) {

                    let extension =
                        getFileExtension(
                            file.name
                        );


                    extension =
                        String(
                            extension || ''
                        )
                            .trim()
                            .toLowerCase()
                            .replace(/^\./, '');


                    const mimeType =
                        String(
                            file.type || ''
                        )
                            .trim()
                            .toLowerCase();


                    const isAllowed =
                        allowedFileTypes.some(
                            function (allowedType) {

                                /*
                                 * اگر Backend MIME داده باشد:
                                 * application/pdf
                                 * image/jpeg
                                 */
                                if (
                                    allowedType.includes('/')
                                ) {

                                    return (
                                        mimeType ===
                                        allowedType
                                    );

                                }


                                /*
                                 * اگر Backend Extension داده باشد:
                                 * PDF
                                 * JPG
                                 * PNG
                                 */
                                return (
                                    extension ===
                                    allowedType
                                );

                            }
                        );


                    return !isAllowed;

                }
            );


        if (
            invalidFile
        ) {

            return {
                isValid: false,

                message:
                    `فرمت فایل «${invalidFile.name}» مجاز نیست. فرمت‌های مجاز: ${allowedFileTypes
                        .map(function (item) {

                            return item
                                .replace(/^\./, '')
                                .toUpperCase();

                        })
                        .join('، ')}`
            };

        }

    }


    return {

        isValid:
            true,

        detailId:
            detailId,

        files:
            files,

        minFiles:
            minFiles,

        maxFiles:
            maxFiles

    };

}


function showFileQuestionError(
    message
) {

    $('.file-question-error')
        .removeClass(
            'hidden'
        )
        .text(
            message
        );

}


function clearFileQuestionError() {

    $('.file-question-error')
        .addClass(
            'hidden'
        )
        .empty();

}

function hasAnswearQuestionForMandatory(
    hasAnswearQuestion,
    QuestionTypeIdthis,
    btnAction
) {

    var dataType1 = 0;
    var dataType2 = 0;
    var dataType3 = 0;
    var dataType4 = 0;
    var dataType5 = "";
    var dataType6 = "";
    var dataType10 = "";
    var dataType11 = "null";
    var dataType12 = "";


    switch (
    QuestionTypeIdthis
    ) {

        // ==========================================
        // انتخابی تک‌گزینه‌ای
        // ==========================================

        case '1':

            if (
                $("#displayType").val() == 2
            ) {

                dataType12 =
                    $(".combo-hidden-value")
                        .val();


                if (
                    dataType12
                    &&
                    dataType12.length > 0
                ) {

                    checkAnswearCondition(
                        QuestionTypeIdthis,
                        btnAction
                    );

                }
                else {

                    showMandatoryError();

                }

            }
            else {

                dataType1 =
                    $(
                        'input[name="voteQuestionItem"]:checked'
                    ).val();


                if (
                    dataType1 > 0
                ) {

                    checkAnswearCondition(
                        QuestionTypeIdthis,
                        btnAction
                    );

                }
                else {

                    showMandatoryError();

                }

            }

            break;


        // ==========================================
        // توافقنامه
        // ==========================================

        case '2':

            dataType2 =
                $(
                    'input[name="voteQuestionItem"]:checked'
                ).val();


            if (
                dataType2 > 0
            ) {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }
            else {

                showMandatoryError();

            }

            break;


        // ==========================================
        // عددی
        // ==========================================

        case '3':

            dataType3 =
                $("#getNumber").val();


            if (
                dataType3
                &&
                dataType3.length > 0
            ) {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }
            else {

                showMandatoryError();

            }

            break;


        // ==========================================
        // تشریحی
        // ==========================================

        case '4':

            dataType4 =
                $("#textAreaDec").val();


            if (
                dataType4
                &&
                dataType4.length > 1
            ) {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }
            else {

                showMandatoryError();

            }

            break;


        // ==========================================
        // تاریخی
        // ==========================================

        case '5':

            dataType5 =
                $("#getDate").val();


            if (
                dataType5
                &&
                dataType5.length > 0
            ) {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }
            else {

                showMandatoryError();

            }

            break;


        // ==========================================
        // ورودی معتبر
        // ==========================================

        case '6':

            dataType6 =
                $("#textAreaDec").val();


            if (
                dataType6
                &&
                dataType6.length > 0
            ) {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }
            else {

                showMandatoryError();

            }

            break;


        // ==========================================
        // ستاره‌ای
        // ==========================================

        case '10':

            dataType10 =
                $(
                    'input[name=star]:checked'
                ).val();


            if (
                dataType10 == 0
                ||
                dataType10 == ''
                ||
                dataType10 == undefined
            ) {

                showMandatoryError();

            }
            else {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }

            break;


        // ==========================================
        // بازه‌ای
        // ==========================================

        case '11':

            dataType11 =
                $("#rangevalueInput")
                    .val();


            let slider =
                $("#rangevalueInput");


            if (
                slider.is(
                    '[data-default-unset]'
                )
            ) {

                showMandatoryError();

            }
            else {

                if (
                    dataType11 >= 0
                ) {

                    checkAnswearCondition(
                        QuestionTypeIdthis,
                        btnAction
                    );

                }
                else {

                    showMandatoryError();

                }

            }

            break;


        // ==========================================
        // External Source / Combo
        // ==========================================

        case '12':

            dataType12 =
                $(".combo-hidden-value")
                    .val();


            if (
                dataType12
                &&
                dataType12.length > 0
            ) {

                checkAnswearCondition(
                    QuestionTypeIdthis,
                    btnAction
                );

            }
            else {

                showMandatoryError();

            }

            break;


        // ==========================================
        // Attachment
        // ==========================================

        case '15':

            /*
             * برای Attachment دیگر isMandatory
             * تعیین‌کننده اصلی نیست.
             *
             * minFiles داخل attachmentSetting
             * تعیین می‌کند چند فایل لازم است.
             *
             * تمام validation داخل
             * checkAnswearCondition انجام می‌شود.
             */

            checkAnswearCondition(
                QuestionTypeIdthis,
                btnAction
            );

            break;


        default:

            break;

    }


    function showMandatoryError() {

        $("#errorLimitQuestion")
            .empty();


        $("#isMandatoryText")
            .empty();


        $("#isMandatoryText")
            .html(
                'پاسخ به این سوال اجباری می باشد.'
            );

    }

}




$('#nextBtn').click(function () {
    clientCancelAutoAdvance();
    if (clientQuestionRequests || clientExamTimer.isExpired() || !clientQuestionVisible()) return;

    $('#content')
        .removeClass(
            'page-enter-active'
        );


    $("#isMandatoryText")
        .empty();


    const questionTypeId =
        Number(
            $("#QuestionTypeIdthis").val()
        );


    btnAction = 1;


    // =============================
    // Composition
    // =============================

    if (
        questionTypeId === 13
    ) {

        saveCompositionAnswers();

        return;
    }


    // =============================
    // DisplayContent
    // =============================

    if (
        questionTypeId === 14
    ) {

        saveAnswer();

        return;
    }


    // =============================
    // سوال عادی
    // =============================

    var hasAnswearQuestion =
        $('#isMandatory').val();


    if (
        hasAnswearQuestion === "true"
    ) {

        hasAnswearQuestionForMandatory(
            hasAnswearQuestion,
            String(questionTypeId),
            btnAction
        );

    }

    else {

        checkAnswearCondition(
            String(questionTypeId),
            btnAction
        );

    }

});


function saveCompositionAnswers() {

    /*
     * جواب‌های فعلی Composition
     */
    const result =
        collectCompositionAnswers();


    if (
        !result.isValid
    ) {

        showFirstCompositionError(
            result.firstErrorQuestion
        );

        return;

    }


    /*
     * File Questionهای داخل Composition
     */
    const fileResult =
        collectCompositionFileAnswers();


    if (
        !fileResult.isValid
    ) {

        const $errorQuestion =
            fileResult
                .firstErrorQuestion;


        if (
            $errorQuestion &&
            $errorQuestion.length
        ) {

            const $repeat =
                $errorQuestion.closest(
                    '.composition-repeat-instance'
                );


            $repeat
                .addClass(
                    'has-error is-open'
                );


            $errorQuestion[0]
                ?.scrollIntoView({

                    behavior:
                        'smooth',

                    block:
                        'center'

                });

        }


        return;

    }


    const parentDetailId =
        Number(
            $('#votePackageDetailId')
                .val()
        );


    /*
     * جواب‌های عادی + File
     */
    const mergedAnswers =
        mergeCompositionAnswers(
            result.answers,
            fileResult.answers
        );


    const childAnswers =
        mergedAnswers.map(
            function (
                answer
            ) {

                return {

                    ...answer,

                    VotePackageDetailId:
                        Number(
                            answer
                                .VotePackageDetailId
                        ),

                    RepeatIndex:
                        Number(
                            answer
                                .RepeatIndex
                        )

                };

            }
        );


    const stepData = {

        QuestionTypeId:
            13,

        ParentVotePackageDetailId:
            parentDetailId,

        VoteAnswerDetailDtos:
            childAnswers

    };


    if (
        currentStep ===
        allAnswerList.length
    ) {

        allAnswerList.push(
            stepData
        );

    }
    else if (
        currentStep <
        allAnswerList.length
    ) {

        allAnswerList[
            currentStep
        ] =
            stepData;

    }
    else {

        console.error(
            'Invalid currentStep:',
            currentStep
        );

        return;

    }


    /*
     * برای Navigation هنوز خود فایل ارسال نمی‌شود.
     * فقط Child + RepeatIndex ارسال می‌شود.
     */
    const nextQuestionDtos = [

        {
            VotePackageDetailId:
                parentDetailId
        },

        ...childAnswers

    ];


    countCurrentSteps(
        btnAction
    );


    loadNextQuestion(
        nextQuestionDtos
    );


    $('#previousBtn')
        .removeAttr(
            'disabled'
        );

}

function showFirstCompositionError(
    $question
) {

    if (
        !$question ||
        !$question.length
    ) {
        return;
    }


    const $instance =
        $question.closest(
            '.composition-repeat-instance'
        );


    // اگر دسته بسته است باز شود
    if (
        $instance.hasClass(
            'is-collapsed'
        )
    ) {

        openCompositionInstance(
            $instance
        );

    }


    setTimeout(
        function () {

            if (
                !$question[0]
            ) {
                return;
            }


            $question[0]
                .scrollIntoView({

                    behavior:
                        'smooth',

                    block:
                        'center'

                });

        },
        230
    );
}

$(document)
    .off(
        'input.compositionRange change.compositionRange',
        '.composition-question input[type="range"]'
    )
    .on(
        'input.compositionRange change.compositionRange',
        '.composition-question input[type="range"]',
        function () {

            $(this)
                .removeAttr(
                    'data-default-unset'
                );

        }
    );

previousBtn.addEventListener(
    'click',
    function () {
        clientCancelAutoAdvance();
        if (clientQuestionRequests || clientExamTimer.isExpired()) return;

        btnAction = 0;


        if (
            currentStep !== 0
        ) {

            const previousStep =
                allAnswerList[
                currentStep - 1
                ];


            const QuestionId =
                getStepVotePackageDetailId(
                    previousStep
                );


            if (
                !QuestionId
            ) {

                console.error(
                    'Previous QuestionId not found:',
                    previousStep
                );

                return;

            }


            GetVotePackageDetailById(
                QuestionId,
                previousStep
            );


            nextBtn.disabled =
                false;


            finishBtn.disabled =
                true;

        }

        else {

            showAlert(
                'سوال اول است'
            );


            $('#previousBtn')
                .attr(
                    'disabled',
                    'disabled'
                );

        }


        hasAnswearQuestion =
            $('#isMandatory')
                .val();


        $('#isMandatoryText')
            .empty();

    }
);


backToPackage.addEventListener(
    'click',
    function () {
        clientCancelAutoAdvance();
        if (clientQuestionRequests || clientExamTimer.isExpired() || $('#ConfirmSurveyBtn').hasClass('is-loading')) return;

        if (
            !allAnswerList.length
        ) {
            return;
        }


        var lastStep =
            allAnswerList[
            allAnswerList.length - 1
            ];


        var parentVotePackageDetailId =
            lastStep.ParentVotePackageDetailId;


        var votePackageDetailId =
            parentVotePackageDetailId
                ?
                parentVotePackageDetailId
                :
                lastStep.VotePackageDetailId;


        /*
         * اگر آخرین سوال Composition باشد،
         * تمام instanceهای مربوط به همان Parent
         * را پیدا می‌کنیم.
         */
        var compositionSteps = [];


        if (
            parentVotePackageDetailId
        ) {

            compositionSteps =
                allAnswerList.filter(
                    function (step) {

                        return (
                            String(
                                step.ParentVotePackageDetailId
                            )
                            ===
                            String(
                                parentVotePackageDetailId
                            )
                        );

                    }
                );

            console.log('compositionSteps', compositionSteps)

        }


        /*
         * Stepی که برای Restore می‌فرستیم
         */
        var stepForRestore;


        if (
            compositionSteps.length > 0
        ) {

            stepForRestore = {

                VotePackageDetailId:
                    parentVotePackageDetailId,

                ParentVotePackageDetailId:
                    parentVotePackageDetailId,

                IsComposition:
                    true,

                CompositionSteps:
                    compositionSteps

            };

        }
        else {

            stepForRestore =
                lastStep;

        }


        /*
         * سازگاری با سوال‌های عادی
         */
        if (
            !votePackageDetailId &&
            Array.isArray(
                lastStep.VoteAnswerDetailDtos
            ) &&
            lastStep.VoteAnswerDetailDtos.length
        ) {

            votePackageDetailId =
                lastStep
                    .VoteAnswerDetailDtos[0]
                    .VotePackageDetailId;

        }


        if (
            !votePackageDetailId
        ) {
            return;
        }


        console.log(
            'stepForRestore:',
            stepForRestore
        );


        GetVotePackageDetailById(
            votePackageDetailId,
            stepForRestore
        );


        $('#votePackageBox')
            .removeClass(
                'd-none'
            );


        $('.dataFirsPage')
            .addClass(
                'slide-up'
            );


        $('.DataBox')
            .addClass(
                'height85'
            );


        $('.ConfirmTosentSurveyBox')
            .addClass(
                'd-none'
            );


        $('.MobileTopData')
            .removeClass(
                'topheight800'
            );


        $('.DataBox')
            .removeClass(
                'height350'
            );


        countCurrentSteps(
            0
        );

    }
);

function groupCompositionAnswersByRepeatIndex(
    compositionSteps
) {

    const groups =
        new Map();


    if (
        !Array.isArray(
            compositionSteps
        )
    ) {
        return [];
    }


    compositionSteps.forEach(
        function (step) {

            if (
                !step ||
                !Array.isArray(
                    step.VoteAnswerDetailDtos
                )
            ) {
                return;
            }


            step.VoteAnswerDetailDtos.forEach(
                function (answer) {

                    if (!answer) {
                        return;
                    }


                    const repeatIndex =
                        Number(
                            answer.RepeatIndex
                            ??
                            answer.repeatIndex
                            ??
                            1
                        );


                    if (
                        !groups.has(
                            repeatIndex
                        )
                    ) {

                        groups.set(
                            repeatIndex,
                            []
                        );

                    }


                    groups
                        .get(
                            repeatIndex
                        )
                        .push(
                            answer
                        );

                }
            );

        }
    );


    return Array
        .from(
            groups.entries()
        )
        .sort(
            function (a, b) {

                return (
                    a[0] -
                    b[0]
                );

            }
        )
        .map(
            function (entry) {

                return {

                    RepeatIndex:
                        entry[0],

                    Answers:
                        entry[1]

                };

            }
        );
}

function countCurrentSteps(btnAction) {
    if (btnAction == 0) {
        if (currentStep > 0) {
            currentStep--;
        }
        $('#currentQuestion').append('-b' + currentStep);

    }
    if (btnAction == 1) {

        currentStep++;

        $('#currentQuestion').append('-N' + currentStep);

    }

    var thisQuestionNumber = currentStep + 1;
    thisQuestionNumber = toFarsiNumber(thisQuestionNumber);
    $(".CounterQuestion").empty();
    $(".CounterQuestion").append('' + thisQuestionNumber + '');

}

function GetVotePackageDetailById(
    QuestionId,
    CurrentStep,
    isPreviousRequest = false,
    onRestoreFailure = null
) {
    clientBeginQuestionRequest();

    $.ajax({

        type: "POST",

        dataType: "json",

        url: "/Home/QuestionDetail",

        data: {

            getGetVotePackageDetailByIdQueryFilter: {

                votePackageDetailId:
                    QuestionId

            }

        },

        beforeSend: function (xhr) {
            const token =
                getJwtToken();

            if (token) {

                xhr.setRequestHeader(
                    'Authorization',
                    'Bearer ' + token
                );

            }

            if (
                isPreviousRequest
            ) {

                isPreviousQuestionLoading =
                    true;


                setPreviousButtonLoading(
                    true
                );

            }

        },
        success: function (data) {

            if (
                !data ||
                !data.data
            ) {

                if (onRestoreFailure) onRestoreFailure();
                showAlert(
                    "اطلاعات سوال دریافت نشد."
                );

                return;

            }


            /*
             * ==========================================
             * Progress
             * ==========================================
             */

            updateEstimatedProgress(
                data?.data?.estimatedProgress
            );


            /*
             * ==========================================
             * اطلاعات عمومی سوال
             * ==========================================
             */

            $("#content")
                .addClass(
                    "page-enter-active"
                );


            $("#questionText")
                .empty()
                .append(
                    data.data
                        .voteQuestion
                        ?.title
                    ||
                    ""
                );


            $("#infoQuestion")
                .empty();


            $("#isMandatory")
                .val(
                    data.data
                        .isMandatory
                );


            const questionTypeId =
                Number(
                    data.data
                        .voteQuestionTypeId
                );


            /*
             * ==========================================
             * Mandatory Star
             * ==========================================
             */

            const isMandatorySetStar =
                $("#isMandatory")
                    .val();


            if (
                isMandatorySetStar ===
                "true"
                &&
                questionTypeId !==
                DISPLAY_CONTENT_TYPE_ID
                &&
                questionTypeId !==
                13
            ) {

                $(".isMandatoryQuestion")
                    .removeClass(
                        "d-none"
                    );

            }
            else {

                $(".isMandatoryQuestion")
                    .addClass(
                        "d-none"
                    );

            }


            /*
             * ==========================================
             * Validation Message
             * ==========================================
             */

            const infoQuestion =
                data.data
                    .voteQuestion
                    ?.validationMessage;


            if (
                infoQuestion
            ) {

                $("#infoQuestion")
                    .append(
                        " "
                        +
                        infoQuestion
                        +
                        " "
                    );

            }


            /*
             * ==========================================
             * ابتدا UI سوال ساخته شود
             * ==========================================
             */

            GetTypeQuestionAndLoadDetails(
                data
            );

            setTextareaRowsByMaxLength();

            /*
             * ==========================================
             * Answerهای ذخیره‌شده
             * ==========================================
             */

            const savedAnswers =
                Array.isArray(
                    CurrentStep
                        ?.VoteAnswerDetailDtos
                )
                    ?
                    CurrentStep
                        .VoteAnswerDetailDtos
                    :
                    [];


            /*
             * ==========================================
             * Composition Steps
             * ==========================================
             *
             * دو حالت داریم:
             *
             * 1- backToPackage
             *
             * CurrentStep.CompositionSteps
             * وجود دارد.
             *
             * 2- previousBtn
             *
             * خود CurrentStep همان Composition Step
             * است و VoteAnswerDetailDtos مستقیم
             * روی آن قرار دارد.
             * ==========================================
             */

            let compositionSteps =
                [];


            /*
             * حالت backToPackage
             */
            if (
                Array.isArray(
                    CurrentStep
                        ?.CompositionSteps
                )
                &&
                CurrentStep
                    .CompositionSteps
                    .length > 0
            ) {

                compositionSteps =
                    CurrentStep
                        .CompositionSteps;

            }


            /*
             * حالت previousBtn
             */
            else if (
                questionTypeId === 13
                &&
                Array.isArray(
                    CurrentStep
                        ?.VoteAnswerDetailDtos
                )
            ) {

                compositionSteps = [
                    CurrentStep
                ];

            }


            /*
             * fallback
             *
             * اگر QuestionTypeId روی Step
             * وجود نداشته باشد ولی Parent داشته باشد.
             */
            else if (
                CurrentStep
                    ?.ParentVotePackageDetailId
                &&
                Array.isArray(
                    CurrentStep
                        ?.VoteAnswerDetailDtos
                )
            ) {

                compositionSteps = [
                    CurrentStep
                ];

            }


            console.log(
                "RESTORE QUESTION:",
                {

                    QuestionId:
                        QuestionId,

                    questionTypeId:
                        questionTypeId,

                    CurrentStep:
                        CurrentStep,

                    savedAnswers:
                        savedAnswers,

                    compositionSteps:
                        compositionSteps

                }
            );


            /*
             * ==========================================
             * Composition
             * ==========================================
             */

            if (
                questionTypeId === 13
            ) {

                console.log(
                    "Composition restore steps:",
                    compositionSteps
                );


                GetIdQuestionAndLoadAnswear(

                    questionTypeId,

                    null,

                    data,

                    savedAnswers,

                    compositionSteps

                );

            }


            /*
             * ==========================================
             * سوال عادی
             * ==========================================
             */

            else {

                const CurrentQuestion =
                    savedAnswers.length > 0
                        ?
                        savedAnswers[0]
                        :
                        null;


                GetIdQuestionAndLoadAnswear(

                    questionTypeId,

                    CurrentQuestion,

                    data,

                    savedAnswers,

                    []

                );

            }


            /*
             * ==========================================
             * Previous
             * ==========================================
             *
             * فقط یک بار currentStep کم شود.
             */

            if (
                btnAction === 0
            ) {

                countCurrentSteps(
                    btnAction
                );

            }

        },


        error: function (
            jqXHR,
            textStatus,
            errorThrown
        ) {

            console.error(
                "QuestionDetail Error:",
                {

                    QuestionId:
                        QuestionId,

                    status:
                        jqXHR.status,

                    response:
                        jqXHR.responseJSON,

                    textStatus:
                        textStatus,

                    errorThrown:
                        errorThrown

                }
            );


            if (onRestoreFailure) onRestoreFailure();
            showAlert(
                "خطا در دریافت اطلاعات سوال"
            );

        },
        complete: function () {
            clientEndQuestionRequest();

            if (
                isPreviousRequest
            ) {

                isPreviousQuestionLoading =
                    false;


                setPreviousButtonLoading(
                    false
                );

            }

        }

    });

}

function checkAnswearCondition(
    QuestionTypeIdthis,
    btnAction
) {

    var isMandatorySetStar =
        $('#isMandatory').val();


    switch (
    QuestionTypeIdthis
    ) {

        // ==========================================
        // انتخابی
        // ==========================================

        case '1':

            if (
                $("#displayType").val() == 2
            ) {

                $('#errorLimitQuestion')
                    .empty();

                $('#isMandatoryText')
                    .empty();


                var $combo =
                    $('.combo-hidden-value')
                        .first();


                var comboValue =
                    (
                        $combo.val() || ''
                    ).trim();


                var $container =
                    $combo.closest(
                        '.mobile-combo-container'
                    );


                var selectionMode =
                    String(
                        $container.data(
                            'selection-mode'
                        )
                        ||
                        'single'
                    ).toLowerCase();


                var rawMinSelection =
                    $container.data(
                        'min-selection'
                    );


                var minSelection =
                    rawMinSelection !== undefined
                        &&
                        rawMinSelection !== null
                        &&
                        rawMinSelection !== ''
                        ?
                        parseInt(
                            rawMinSelection,
                            10
                        )
                        :
                        null;


                var rawMaxSelection =
                    $container.data(
                        'max-selection'
                    );


                var maxSelection =
                    rawMaxSelection !== undefined
                        &&
                        rawMaxSelection !== null
                        &&
                        rawMaxSelection !== ''
                        ?
                        parseInt(
                            rawMaxSelection,
                            10
                        )
                        :
                        null;


                var isMandatory =
                    $('#isMandatory').val()
                    ===
                    'true';


                if (
                    selectionMode ===
                    'multiple'
                ) {

                    var selectedIds =
                        comboValue
                            ?
                            comboValue
                                .split(',')
                                .map(
                                    function (
                                        item
                                    ) {

                                        return item
                                            .trim();

                                    }
                                )
                                .filter(
                                    function (
                                        item
                                    ) {

                                        return (
                                            item !== ''
                                        );

                                    }
                                )
                            :
                            [];


                    if (
                        isMandatory
                        &&
                        selectedIds.length === 0
                    ) {

                        $('#isMandatoryText')
                            .html(
                                'پاسخ به این سوال اجباری می‌باشد.'
                            );

                        return;

                    }


                    if (
                        !isMandatory
                        &&
                        selectedIds.length === 0
                    ) {

                        saveAnswer([]);

                        return;

                    }


                    if (
                        minSelection
                        &&
                        selectedIds.length <
                        minSelection
                    ) {

                        var minSelectionText =
                            toFarsiNumber(
                                'حداقل '
                                +
                                minSelection
                                +
                                ' مورد باید انتخاب شود.'
                            );


                        $('#errorLimitQuestion')
                            .append(
                                minSelectionText
                            );

                        return;

                    }


                    if (
                        maxSelection
                        &&
                        selectedIds.length >
                        maxSelection
                    ) {

                        var maxSelectionText =
                            toFarsiNumber(
                                'حداکثر '
                                +
                                maxSelection
                                +
                                ' مورد قابل انتخاب است.'
                            );


                        $('#errorLimitQuestion')
                            .append(
                                maxSelectionText
                            );

                        return;

                    }


                    var comboAnswerItems =
                        selectedIds.map(
                            function (
                                id
                            ) {

                                return {
                                    voteQuestionItemId:
                                        id
                                };

                            }
                        );


                    saveAnswer(
                        comboAnswerItems
                    );

                }
                else {

                    if (
                        !comboValue
                    ) {

                        if (
                            isMandatory
                        ) {

                            $('#isMandatoryText')
                                .html(
                                    'پاسخ به این سوال اجباری می‌باشد.'
                                );

                            return;

                        }
                        else {

                            saveAnswer([]);

                            return;

                        }

                    }


                    saveAnswer(
                        [
                            {
                                VoteQuestionItemId:
                                    comboValue
                            }
                        ]
                    );

                }

            }
            else {

                let VoteAnswerDetailQuestionItems =
                    [];


                const voteQuestionItemMin =
                    $('#voteQuestionItemMin')
                        .val();


                const voteQuestionItemMax =
                    $('#voteQuestionItemMax')
                        .val();


                $('#DetailsQuestion input[name="voteQuestionItem"]:checked')
                    .each(
                        function () {

                            VoteAnswerDetailQuestionItems
                                .push(
                                    {
                                        VoteQuestionItemId:
                                            $(this).val()
                                    }
                                );

                        }
                    );


                if (
                    isMandatorySetStar
                    ==
                    'true'
                ) {

                    if (
                        VoteAnswerDetailQuestionItems.length
                        >
                        voteQuestionItemMax
                        ||
                        VoteAnswerDetailQuestionItems.length
                        <
                        voteQuestionItemMin
                    ) {

                        var text =
                            toFarsiNumber(
                                'حداقل انتخاب '
                                +
                                voteQuestionItemMin
                                +
                                ' و حداکثر '
                                +
                                voteQuestionItemMax
                                +
                                ' است. '
                            );


                        showAlert(
                            text
                        );

                    }
                    else {

                        saveAnswer(
                            VoteAnswerDetailQuestionItems
                        );

                    }

                }
                else {

                    saveAnswer(
                        VoteAnswerDetailQuestionItems
                    );

                }

            }

            break;


        // ==========================================
        // توافقنامه
        // ==========================================

        case '2':

            saveAnswer();

            break;


        // ==========================================
        // عددی
        // ==========================================

        case '3':

            const getNumber =
                parseInt(
                    $("#getNumber").val()
                );


            const getNumberMin =
                parseInt(
                    $(
                        'input[name="getNumber"]'
                    ).attr('min')
                );


            const getNumberMax =
                parseInt(
                    $(
                        'input[name="getNumber"]'
                    ).attr('max')
                );


            if (
                getNumber > getNumberMax
                ||
                getNumber < getNumberMin
            ) {

                $('#errorLimitQuestion')
                    .empty();


                var text =
                    toFarsiNumber(
                        'بازه عددی باید بین '
                        +
                        getNumberMin
                        +
                        ' تا '
                        +
                        getNumberMax
                        +
                        ' باشد'
                    );


                $('#errorLimitQuestion')
                    .append(
                        text
                    );

            }
            else {

                $('#errorLimitQuestion')
                    .empty();


                saveAnswer(
                    '',
                    getNumber
                );

            }

            break;


        // ==========================================
        // تشریحی
        // ==========================================

        case '4':

            saveAnswer();

            break;


        // ==========================================
        // تاریخی
        // ==========================================

        case '5':

            const getDate =
                parseInt(
                    $("#getDate").val()
                );


            const getDateMin =
                parseInt(
                    $(
                        'input[name="getDate"]'
                    ).attr('min')
                );


            const getDateMax =
                parseInt(
                    $(
                        'input[name="getDate"]'
                    ).attr('max')
                );


            if (
                getDate >= getDateMax
                ||
                getDate <= getDateMin
            ) {

                $('#errorLimitQuestion')
                    .empty();


                var text =
                    toFarsiNumber(
                        'حداقل انتخاببازه عددی باید بین '
                        +
                        getDateMin
                        +
                        ' تا '
                        +
                        getDateMax
                        +
                        ' باشد'
                    );


                $('#errorLimitQuestion')
                    .append(
                        text
                    );

            }
            else {

                $('#errorLimitQuestion')
                    .empty();


                saveAnswer();

            }

            break;


        // ==========================================
        // ورودی معتبر
        // ==========================================

        case '6':

            var inputFild =
                $(".inputFild")
                    .val();


            var pattern =
                $(".inputFild")
                    .attr(
                        'pattern'
                    );


            var exp =
                new RegExp(
                    '^'
                    +
                    pattern
                    +
                    '$'
                );


            if (
                exp.test(
                    inputFild
                )
            ) {

                $('#errorLimitQuestion')
                    .empty();


                saveAnswer();

            }
            else {

                $('#errorLimitQuestion')
                    .empty();


                $('#errorLimitQuestion')
                    .append(
                        'لطفا ورودی معتبر وارد نمایید.'
                    );

            }

            break;


        // ==========================================
        // ستاره‌ای
        // ==========================================

        case '10':

            const getStarNumber =
                $(
                    'input[name=star]:checked'
                ).val();


            saveAnswer(
                '',
                getStarNumber
            );

            break;


        // ==========================================
        // بازه‌ای
        // ==========================================

        case '11':

            const getRangeNumber =
                $("#rangevalueInput")
                    .val();


            var getRangeNumberMin =
                $(
                    'input[name="rangeslider"]'
                ).attr(
                    'min'
                );


            var getRangeNumberMax =
                $(
                    'input[name="rangeslider"]'
                ).attr(
                    'max'
                );


            getRangeNumberMin =
                parseInt(
                    getRangeNumberMin
                );


            getRangeNumberMax =
                parseInt(
                    getRangeNumberMax
                );


            if (
                getRangeNumber >
                getRangeNumberMax
                ||
                getRangeNumber <
                getRangeNumberMin
            ) {

                $('#errorLimitQuestion')
                    .empty();


                var text =
                    toFarsiNumber(
                        'بازه عددی باید بین '
                        +
                        getRangeNumberMin
                        +
                        ' تا '
                        +
                        getRangeNumberMax
                        +
                        ' باشد'
                    );


                $('#errorLimitQuestion')
                    .append(
                        text
                    );

            }
            else {

                $('#errorLimitQuestion')
                    .empty();


                saveAnswer(
                    '',
                    getRangeNumber
                );

            }

            break;


        // ==========================================
        // کامبوباکس
        // ==========================================

        case '12':

            $('#errorLimitQuestion')
                .empty();


            var $combo =
                $('.combo-hidden-value')
                    .first();


            var comboValue =
                (
                    $combo.val()
                    ||
                    ''
                ).trim();


            if (
                !comboValue
            ) {

                $('#isMandatoryText')
                    .empty()
                    .html(
                        'پاسخ به این سوال اجباری می باشد.'
                    );

                return;

            }


            var $container =
                $combo.closest(
                    '.mobile-combo-container'
                );


            var selectionMode =
                String(
                    $container.data(
                        'selection-mode'
                    )
                    ||
                    'single'
                ).toLowerCase();


            var rawMaxSelection =
                $container.data(
                    'max-selection'
                );


            var maxSelection =
                rawMaxSelection !== undefined
                    &&
                    rawMaxSelection !== null
                    &&
                    rawMaxSelection !== ''
                    ?
                    parseInt(
                        rawMaxSelection,
                        10
                    )
                    :
                    null;


            if (
                selectionMode ===
                'multiple'
            ) {

                var selectedIds =
                    comboValue
                        .split(',')
                        .map(
                            function (
                                item
                            ) {

                                return item
                                    .trim();

                            }
                        )
                        .filter(
                            function (
                                item
                            ) {

                                return (
                                    item !== ''
                                );

                            }
                        );


                if (
                    maxSelection
                    &&
                    selectedIds.length >
                    maxSelection
                ) {

                    var maxSelectionText =
                        toFarsiNumber(
                            'حداکثر '
                            +
                            maxSelection
                            +
                            ' مورد قابل انتخاب است.'
                        );


                    $('#errorLimitQuestion')
                        .append(
                            maxSelectionText
                        );

                    return;

                }


                var comboAnswerItems =
                    selectedIds.map(
                        function (
                            id
                        ) {

                            return {
                                DataSourceItemId:
                                    id
                            };

                        }
                    );


                saveAnswer(
                    comboAnswerItems
                );

            }
            else {

                saveAnswer(
                    [
                        {
                            DataSourceItemId:
                                comboValue
                        }
                    ]
                );

            }

            break;


        // ==========================================
        // Attachment
        // ==========================================

        case '15': {

            $('#errorLimitQuestion')
                .empty();


            $('#isMandatoryText')
                .empty();


            clearFileQuestionError();


            const validationResult =
                validateCurrentFileQuestionAnswer();


            if (
                !validationResult.isValid
            ) {

                showFileQuestionError(
                    validationResult.message
                );


                return;

            }


            /*
             * فایل داخل allAnswerList قرار نمی‌گیرد.
             *
             * فایل‌ها داخل voteQuestionFiles
             * نگهداری می‌شوند.
             *
             * اینجا فقط Answer مربوط به این Detail
             * ثبت می‌شود تا مسیر سوال حفظ شود.
             */
            saveAnswer();


            break;
        }


        default:

            break;

    }

}


const allAnswerList = [];
function saveAnswer(
    VoteAnswerDetailQuestionItems,
    getNumber,
    options
) {

    if (clientQuestionRequests || clientExamTimer.isExpired()) return;
    options =
        options || {};


    const currentQuestionTypeId =
        Number(
            $("#QuestionTypeIdthis").val()
        ) || null;


    const isDisplayContent =
        options.isDisplayContent === true
        ||
        currentQuestionTypeId === 14;


    const detailId =
        $("#votePackageDetailId").val();


    const valueString =
        $("#textAreaDec").length
            ? $("#textAreaDec").val()
            : null;


    const valueDate =
        $("#getDate").length
            ? $("#getDate").val()
            : null;


    // ==========================================
    // DTO همین مرحله
    // ==========================================

    const tempData = {

        VotePackageDetailId:
            detailId,

        ValueString:
            valueString ?? null,

        ValueNumeric:
            getNumber ?? null,

        ValueDateTime:
            valueDate ?? null,

        ValueDateTimePersian:
            valueDate ?? null

    };


    // ==========================================
    // DataSource / Question Items
    // ==========================================

    if (
        Array.isArray(
            VoteAnswerDetailQuestionItems
        )
        &&
        VoteAnswerDetailQuestionItems.length > 0
    ) {

        const firstItem =
            VoteAnswerDetailQuestionItems[0];


        const dataSourceItemId =
            firstItem?.DataSourceItemId
            ??
            firstItem?.dataSourceItemId;


        if (
            dataSourceItemId !== undefined
            &&
            dataSourceItemId !== null
            &&
            dataSourceItemId !== ''
        ) {

            tempData.DataSourceItemId =
                dataSourceItemId;

        }

        else {

            tempData
                .VoteAnswerDetailQuestionItem =
                VoteAnswerDetailQuestionItems;

        }

    }

    else {

        tempData
            .VoteAnswerDetailQuestionItem =
            [];

    }


    // ==========================================
    // فقط جواب همین سؤال
    // ==========================================

    const VoteAnswerDetailDtos = [
        tempData
    ];


    // ==========================================
    // History
    // ==========================================

    // Single-choice requests can be retried without advancing the history twice.
    const retryState = clientIsSingleChoice() ? {
        step: currentStep,
        history: allAnswerList.slice(),
        previousDisabled: $('#previousBtn').attr('disabled')
    } : null;

    const historyStep = {

        QuestionTypeId:
            currentQuestionTypeId,

        isDisplayContent:
            isDisplayContent,

        VoteAnswerDetailDtos:
            VoteAnswerDetailDtos

    };


    if (
        currentStep ===
        allAnswerList.length
    ) {

        allAnswerList.push(
            historyStep
        );

    }

    else {

        allAnswerList[currentStep] =
            historyStep;

    }


    console.log(
        'CURRENT STEP:',
        {
            currentStep:
                currentStep,

            QuestionTypeId:
                currentQuestionTypeId,

            isDisplayContent:
                isDisplayContent,

            VoteAnswerDetailDtos:
                VoteAnswerDetailDtos
        }
    );


    // ==========================================
    // شمارنده مرحله
    // ==========================================

    countCurrentSteps(
        btnAction
    );


    // ==========================================
    // دریافت سؤال بعدی
    //
    // حتی DisplayContent نیز DetailId خودش را
    // برای تعیین مسیر سؤال بعدی ارسال می‌کند.
    // اما در FinalSave ذخیره نخواهد شد.
    // ==========================================

    loadNextQuestion(
        VoteAnswerDetailDtos,
        getNumber,
        retryState
    );


    // ==========================================
    // Previous
    // ==========================================

    $('#previousBtn')
        .removeAttr(
            "disabled"
        );
}

function setTextareaRowsByMaxLength() {

    $('.inputFildText').each(function () {

        const textarea =
            this;


        const maxLength =
            Number(
                textarea.getAttribute(
                    'maxlength'
                )
            );


        if (
            !maxLength ||
            maxLength <= 0
        ) {
            return;
        }


        /*
         * ارتفاع فعلی textarea
         * همان Maximum ما خواهد بود
         */
        const currentHeight =
            textarea.getBoundingClientRect()
                .height;


        const style =
            window.getComputedStyle(
                textarea
            );


        const lineHeight =
            parseFloat(
                style.lineHeight
            )
            ||
            24;


        const paddingTop =
            parseFloat(
                style.paddingTop
            )
            ||
            0;


        const paddingBottom =
            parseFloat(
                style.paddingBottom
            )
            ||
            0;


        /*
         * تقریبا هر 50 کاراکتر
         * یک ردیف
         */
        let rows =
            Math.ceil(
                maxLength / 50
            );


        /*
         * حداقل یک ردیف
         */
        rows =
            Math.max(
                1,
                rows
            );


        const calculatedHeight =
            (
                rows *
                lineHeight
            )
            +
            paddingTop
            +
            paddingBottom;


        /*
         * بیشتر از اندازه فعلی نشود
         */
        const finalHeight =
            Math.min(
                calculatedHeight,
                currentHeight
            );


        textarea.style.height =
            finalHeight + 'px';


        textarea.style.maxHeight =
            currentHeight + 'px';

    });

}

function FinalSaveAllAnswerList() {

    DeactiveLastBtns();


    /*
     * ==========================================
     * مشخصات QR
     * ==========================================
     */

    var EmployeeId = null;
    var OrganizationId = null;
    var OrganizationStructureId = null;


    if (
        qrTypeId == 1
    ) {

        EmployeeId =
            StructureId;

    }
    else if (
        qrTypeId == 2
    ) {

        OrganizationId =
            StructureId;

    }
    else if (
        qrTypeId == 3
    ) {

        OrganizationStructureId =
            StructureId;

    }


    /*
     * ==========================================
     * تمام جواب‌ها
     *
     * شامل:
     * سوال عادی
     * Composition Children
     * RepeatIndex
     * File Question placeholder
     * ==========================================
     */

    const VoteAnswerDetailDtos =
        buildFinalVoteAnswerDtos();


    /*
     * ==========================================
     * FormData
     * ==========================================
     */

    const formData =
        new FormData();


    /*
     * ==========================================
     * اطلاعات اصلی نظرسنجی
     * ==========================================
     */

    appendFormDataValue(
        formData,
        'VoteParticipationTypeId',
        SurveyTypeId
    );


    appendFormDataValue(
        formData,
        'VoterReferenceId',
        voterReferenceId
    );


    appendFormDataValue(
        formData,
        'VotePackageId',
        votePackageIdData
    );


    appendFormDataValue(
        formData,
        'VotePackageReferenceId',
        votePackageReferenceId
    );


    appendFormDataValue(
        formData,
        'EmployeeId',
        EmployeeId
    );


    appendFormDataValue(
        formData,
        'OrganizationId',
        OrganizationId
    );


    appendFormDataValue(
        formData,
        'OrganizationStructureId',
        OrganizationStructureId
    );


    formData.append(
        'IsDraft',
        false
    );


    formData.append(
        'ProcessTypeId',
        $("#ProcessTypeIdYaas").val()
        ||
        0
    );


    appendFormDataValue(
        formData,
        'JwtToken',
        $('#JWT').val()
    );


    appendFormDataValue(
        formData,
        'TrackingCode',
        $('#TrackingCode').val()
    );


    appendFormDataValue(
        formData,
        'SurveyTypeId',
        $('#SurveyTypeId').val()
    );


    /*
     * ==========================================
     * جواب‌ها
     * ==========================================
     */

    appendVoteAnswerDtosToFormData(
        formData,
        VoteAnswerDetailDtos
    );


    /*
     * ==========================================
     * فایل‌ها
     * ==========================================
     */

    const totalFileCount =
        appendVoteFilesToFormData(
            formData,
            VoteAnswerDetailDtos
        );


    console.log(
        'FINAL SAVE:',
        {
            answers:
                VoteAnswerDetailDtos,

            normalFiles:
                voteQuestionFiles,

            compositionFiles:
                compositionQuestionFiles,

            totalFileCount:
                totalFileCount
        }
    );


    /*
     * ==========================================
     * ارسال نهایی
     * ==========================================
     */

    $.ajax({

        type:
            "POST",

        dataType:
            'json',

        url:
            '/Home/SaveVoteAnswer',

        data:
            formData,


        /*
         * برای FormData ضروری است
         */
        processData:
            false,

        contentType:
            false,


        success:
            function (data) {

                if (
                    data.success
                ) {

                    UpdateIsDeraftVoteAnswer();


                    setTimeout(
                        function () {

                            $('.EndText')
                                .addClass(
                                    'animationShow'
                                );


                            $('.EndPage')
                                .addClass(
                                    'showEnd'
                                );

                        },
                        500
                    );

                }
                else {

                    ActiveLastBtns();


                    showAlert(
                        data?.operationErrors?.[0]?.description
                        ||
                        data?.validationErrors?.[0]?.description
                        ||
                        'عملیات ذخیره با خطا مواجه شد. لطفا دوباره تلاش کنید.'
                    );

                }

            },


        error:
            function (
                jqXHR,
                textStatus,
                errorThrown
            ) {

                ActiveLastBtns();


                if (
                    jqXHR.status === 400
                ) {

                    console.error(
                        'SaveVoteAnswer 400:',
                        jqXHR.responseText
                    );


                    window.location.href =
                        '/Home/Error';

                    return;

                }


                console.error(
                    'SaveVoteAnswer Error:',
                    {
                        status:
                            jqXHR.status,

                        textStatus:
                            textStatus,

                        errorThrown:
                            errorThrown,

                        response:
                            jqXHR.responseText
                    }
                );


                showAlert(
                    'عملیات ذخیره با خطا مواجه شد. لطفا دوباره تلاش کنید.'
                );

            }

    });

}

function getJwtToken() {

    return String(
        $('#JWT').val() || ''
    )
        .trim()
        .replace(
            /^Bearer\s+/i,
            ''
        );
}

function updateEstimatedProgress(
    estimatedProgress
) {

    let progress =
        Number(
            estimatedProgress
        );


    if (
        !Number.isFinite(progress)
    ) {
        progress = 0;
    }


    progress =
        Math.max(
            0,
            Math.min(
                100,
                progress
            )
        );


    progress =
        Math.round(
            progress
        );


    $("#estimatedProgressBar")
        .css(
            "width",
            progress + "%"
        );


    $("#estimatedProgressText")
        .text(
            toFarsiNumber(progress)
            +
            "٪"
        );
}

function getStepQuestionId(step) {

    if (!step) {
        return null;
    }

    // Composition
    if (
        Number(step.QuestionTypeId) === 13 &&
        step.ParentVotePackageDetailId
    ) {
        return Number(
            step.ParentVotePackageDetailId
        );
    }

    // سوال معمولی
    if (
        Array.isArray(step.VoteAnswerDetailDtos) &&
        step.VoteAnswerDetailDtos.length > 0
    ) {
        return Number(
            step.VoteAnswerDetailDtos[0]
                .VotePackageDetailId
        );
    }

    return null;
}

function buildFinalVoteAnswerDetailDtos() {

    const finalList = [];


    allAnswerList.forEach(
        function (step) {

            const answers =
                Array.isArray(
                    step.VoteAnswerDetailDtos
                )
                    ? step.VoteAnswerDetailDtos
                    : [];


            answers.forEach(
                function (answer) {

                    finalList.push({

                        VotePackageDetailId:
                            answer.VotePackageDetailId,

                        ValueString:
                            answer.ValueString,

                        ValueNumeric:
                            answer.ValueNumeric,

                        ValueDateTime:
                            answer.ValueDateTime,

                        ValueDateTimePersian:
                            answer.ValueDateTimePersian,

                        DataSourceItemId:
                            answer.DataSourceItemId,

                        VoteAnswerDetailQuestionItem:
                            Array.isArray(
                                answer
                                    .VoteAnswerDetailQuestionItem
                            )
                                ? answer
                                    .VoteAnswerDetailQuestionItem
                                    .map(
                                        function (item) {

                                            return {
                                                VoteQuestionItemId:
                                                    item.VoteQuestionItemId
                                            };

                                        }
                                    )
                                : []
                    });

                });

        });


    return finalList;
}

function loadNextQuestion(
    VoteAnswerDetailDtos,
    getNumber,
    retryState = null
) {
    clientBeginQuestionRequest();
    const $singleRadios = retryState ? $('#DetailsQuestion input[name="voteQuestionItem"][type="radio"]:enabled') : $();
    $singleRadios.prop("disabled", true);

    function rollbackSingleChoice() {
        if (!retryState) return;
        currentStep = retryState.step;
        allAnswerList.splice(0, allAnswerList.length, ...retryState.history);
        $(".CounterQuestion").text(toFarsiNumber(currentStep + 1));
        if (retryState.previousDisabled === undefined) $("#previousBtn").removeAttr("disabled");
        else $("#previousBtn").attr("disabled", retryState.previousDisabled);
    }

    /*
     * خیلی مهم:
     * قبل از AJAX مشخصات سوالی که
     * الان پاسخ داده شده را نگه می‌داریم.
     *
     * بعداً UI ممکن است تغییر کند.
     */
    const answeredQuestionId =
        $('#votePackageDetailId')
            .val();


    const answeredQuestionTypeId =
        Number(
            $('#QuestionTypeIdthis')
                .val()
        );


    /*
     * index واقعی Step فعلی داخل History
     */
    const answeredStepIndex =
        findAnsweredStepIndex(
            answeredQuestionId
        );


    /*
     * تمام History بعد از این index
     * مربوط به سوالات آینده است.
     */
    const nextHistoryIndex =
        answeredStepIndex >= 0
            ?
            answeredStepIndex + 1
            :
            currentStep;


    console.log(
        'loadNextQuestion source:',
        {
            answeredQuestionId:
                answeredQuestionId,

            answeredQuestionTypeId:
                answeredQuestionTypeId,

            answeredStepIndex:
                answeredStepIndex,

            nextHistoryIndex:
                nextHistoryIndex,

            currentStep:
                currentStep,

            allAnswerList:
                allAnswerList
        }
    );


    $.ajax({

        type:
            'POST',

        dataType:
            'JSON',

        url:
            '/Home/NextQuestion',


        data: {

            VoteParticipationTypeId:
                '',

            VoteRequestSmsId:
                '',

            VoterLoginId:
                '',

            VotePackageId:
                votePackageIdData,

            VotePackageReferenceId:
                votePackageReferenceId,

            EmployeeId:
                '',

            OrganizationId:
                '',

            OrganizationStructureId:
                '',

            IsDraft:
                '',

            VoteAnswerDetailDtos:
                VoteAnswerDetailDtos

        },


        success: function (
            data
        ) {

            if (
                !data?.success
            ) {
                rollbackSingleChoice();

                showAlert(

                    data
                        ?.operationErrors
                        ?.[0]
                        ?.description

                    ||

                    data
                        ?.validationErrors
                        ?.[0]
                        ?.description

                    ||

                    'عملیات با خطا مواجه شد. لطفا دوباره تلاش کنید.'

                );


                return;
            }

            updateEstimatedProgress(
                data?.data?.estimatedProgress
            );

            /*
             * ======================================
             * سوال بعدی وجود دارد
             * ======================================
             */

            if (
                data?.data
                    ?.isTheLastQuestion ===
                false
            ) {

                const serverNextQuestionId =
                    data.data
                        .votePackageDetailId;


                const hasSavedNextStep =
                    nextHistoryIndex >= 0
                    &&
                    allAnswerList.length >
                    nextHistoryIndex;


                /*
                 * قبلاً بعد از این سوال
                 * History داریم.
                 */
                if (
                    hasSavedNextStep
                ) {

                    const savedNextStep =
                        allAnswerList[
                        nextHistoryIndex
                        ];


                    const savedNextQuestionId =
                        getStepVotePackageDetailId(
                            savedNextStep
                        );


                    console.log(
                        'Next history check:',
                        {
                            answeredQuestionTypeId:
                                answeredQuestionTypeId,

                            answeredStepIndex:
                                answeredStepIndex,

                            nextHistoryIndex:
                                nextHistoryIndex,

                            serverNextQuestionId:
                                serverNextQuestionId,

                            savedNextQuestionId:
                                savedNextQuestionId,

                            savedNextStep:
                                savedNextStep
                        }
                    );


                    /*
                     * ==================================
                     * مسیر تغییر نکرده
                     * ==================================
                     *
                     * جواب‌های بعدی کاملاً حفظ شوند.
                     */
                    if (
                        savedNextQuestionId !==
                        null
                        &&
                        savedNextQuestionId !==
                        undefined
                        &&
                        String(
                            savedNextQuestionId
                        )
                        ===
                        String(
                            serverNextQuestionId
                        )
                    ) {

                        console.log(
                            'Same path => keep all future answers'
                        );


                        GetVotePackageDetailById(

                            savedNextQuestionId,

                            savedNextStep,
                            false,
                            rollbackSingleChoice

                        );


                        return;
                    }


                    /*
                     * ==================================
                     * مسیر واقعاً تغییر کرده
                     * ==================================
                     *
                     * فقط سوالات بعدی حذف شوند.
                     *
                     * خود سوال فعلی / Composition
                     * هرگز حذف نمی‌شود.
                     */
                    console.log(
                        'Path changed => remove future answers',
                        {
                            removeFrom:
                                nextHistoryIndex
                        }
                    );


                    allAnswerList.splice(
                        nextHistoryIndex
                    );

                }


                /*
                 * ======================================
                 * نمایش سوال جدید
                 * ======================================
                 */

                $('#content')
                    .addClass(
                        'page-enter-active'
                    );


                $('#questionText')
                    .empty()
                    .append(
                        data.data
                            .voteQuestion
                            ?.title
                        ||
                        ''
                    );


                $('#isMandatory')
                    .val(
                        data.data
                            .isMandatory
                    );


                $('#infoQuestion')
                    .empty();


                const infoQuestion =
                    data.data
                        .voteQuestion
                        ?.validationMessage;


                if (
                    infoQuestion !== null &&
                    infoQuestion !== undefined
                ) {

                    $('#infoQuestion')
                        .append(
                            ' '
                            +
                            infoQuestion
                            +
                            ' '
                        );

                }


                const nextQuestionTypeId =
                    Number(
                        data.data
                            .voteQuestionTypeId
                    );


                const isMandatorySetStar =
                    $('#isMandatory')
                        .val();


                if (
                    isMandatorySetStar ===
                    'true'
                    &&
                    nextQuestionTypeId !==
                    DISPLAY_CONTENT_TYPE_ID
                    &&
                    nextQuestionTypeId !==
                    13
                ) {

                    $('.isMandatoryQuestion')
                        .removeClass(
                            'd-none'
                        );

                }
                else {

                    $('.isMandatoryQuestion')
                        .addClass(
                            'd-none'
                        );

                }


                GetTypeQuestionAndLoadDetails(
                    data
                );

                setTextareaRowsByMaxLength();

                return;
            }


            /*
             * ======================================
             * سوال فعلی آخرین سوال مسیر است
             * ======================================
             */


            /*
             * خیلی مهم:
             *
             * قبلاً:
             *
             * allAnswerList.splice(currentStep)
             *
             * داشتیم.
             *
             * در Composition ممکن بود currentStep
             * index خود Composition باشد و در نتیجه
             * Answerهای Composition پاک شوند.
             *
             * الان فقط موارد AFTER سوال فعلی حذف می‌شوند.
             */
            if (
                nextHistoryIndex >= 0
                &&
                nextHistoryIndex <
                allAnswerList.length
            ) {

                console.log(
                    'Last question => remove only future history',
                    {
                        removeFrom:
                            nextHistoryIndex
                    }
                );


                allAnswerList.splice(
                    nextHistoryIndex
                );

            }


            console.log(
                'History after last question:',
                allAnswerList
            );


            clientShowConfirmation();

        },


        error: function (
            jqXHR,
            textStatus,
            errorThrown
        ) {

            rollbackSingleChoice();
            console.error(
                'NextQuestion Error:',
                {
                    answeredQuestionId:
                        answeredQuestionId,

                    answeredStepIndex:
                        answeredStepIndex,

                    currentStep:
                        currentStep,

                    status:
                        jqXHR.status,

                    response:
                        jqXHR.responseJSON
                }
            );


            /*
             * currentStep را کورکورانه
             * کم نمی‌کنیم؛
             * چون در Composition ترتیب افزایش
             * آن با سوال عادی متفاوت می‌تواند باشد.
             */
            showAlert(
                'عملیات با خطا مواجه شد. لطفا دوباره تلاش کنید.'
            );

        },
        complete: function () {
            $singleRadios.prop("disabled", false);
            clientEndQuestionRequest();
        }
    });
}

function normalizeCompositionAnswers(
    answers
) {

    if (
        !Array.isArray(answers)
    ) {
        return [];
    }


    return answers
        .map(function (item) {

            return {

                VotePackageDetailId:
                    Number(
                        item.VotePackageDetailId
                        ??
                        item.votePackageDetailId
                        ??
                        0
                    ),

                RepeatIndex:
                    Number(
                        item.RepeatIndex
                        ??
                        item.repeatIndex
                        ??
                        1
                    ),

                ValueString:
                    String(
                        item.ValueString
                        ??
                        item.valueString
                        ??
                        ''
                    ),

                ValueNumeric:
                    item.ValueNumeric
                    ??
                    item.valueNumeric
                    ??
                    null,

                ValueDateTime:
                    String(
                        item.ValueDateTime
                        ??
                        item.valueDateTime
                        ??
                        ''
                    ),

                ValueDateTimePersian:
                    String(
                        item.ValueDateTimePersian
                        ??
                        item.valueDateTimePersian
                        ??
                        ''
                    ),

                DataSourceItemId:
                    item.DataSourceItemId
                    ??
                    item.dataSourceItemId
                    ??
                    null,

                VoteAnswerDetailQuestionItem:
                    (
                        item.VoteAnswerDetailQuestionItem
                        ??
                        item.voteAnswerDetailQuestionItem
                        ??
                        []
                    )
                        .map(function (x) {

                            return Number(
                                x.VoteQuestionItemId
                                ??
                                x.voteQuestionItemId
                            );

                        })
                        .filter(function (x) {

                            return Number.isFinite(x);

                        })
                        .sort(function (a, b) {

                            return a - b;

                        })

            };

        })
        .sort(function (a, b) {

            if (
                a.RepeatIndex !==
                b.RepeatIndex
            ) {

                return (
                    a.RepeatIndex -
                    b.RepeatIndex
                );

            }


            return (
                a.VotePackageDetailId -
                b.VotePackageDetailId
            );

        });

}

function isSameCompositionAnswer(
    oldAnswers,
    newAnswers
) {

    const oldNormalized =
        normalizeCompositionAnswers(
            oldAnswers
        );


    const newNormalized =
        normalizeCompositionAnswers(
            newAnswers
        );


    return (
        JSON.stringify(
            oldNormalized
        )
        ===
        JSON.stringify(
            newNormalized
        )
    );

}

function saveCompositionStep(
    VoteAnswerDetailDtos
) {

    const parentVotePackageDetailId =
        Number(
            $('#votePackageDetailId')
                .val()
        );


    if (
        !parentVotePackageDetailId
    ) {

        console.error(
            'Composition ParentVotePackageDetailId not found'
        );

        return;
    }


    if (
        !Array.isArray(
            VoteAnswerDetailDtos
        )
    ) {

        console.error(
            'Composition VoteAnswerDetailDtos is invalid',
            VoteAnswerDetailDtos
        );

        return;
    }


    /*
     * ==========================================
     * Step قبلی این Composition در History
     * ==========================================
     */

    let existingStep =
        null;


    let existingStepIndex =
        -1;


    /*
     * حالت اصلی:
     * وقتی از Previous برگشته‌ایم،
     * currentStep روی همین Composition است.
     */
    if (
        currentStep >= 0 &&
        currentStep <
        allAnswerList.length
    ) {

        const step =
            allAnswerList[
            currentStep
            ];


        const stepId =
            getStepVotePackageDetailId(
                step
            );


        if (
            String(stepId) ===
            String(
                parentVotePackageDetailId
            )
        ) {

            existingStep =
                step;


            existingStepIndex =
                currentStep;

        }

    }


    /*
     * سازگاری با حالتی که
     * currentStep یک واحد جلو رفته باشد.
     */
    if (
        !existingStep &&
        currentStep - 1 >= 0 &&
        currentStep - 1 <
        allAnswerList.length
    ) {

        const step =
            allAnswerList[
            currentStep - 1
            ];


        const stepId =
            getStepVotePackageDetailId(
                step
            );


        if (
            String(stepId) ===
            String(
                parentVotePackageDetailId
            )
        ) {

            existingStep =
                step;


            existingStepIndex =
                currentStep - 1;

        }

    }


    /*
     * ==========================================
     * Composition قبلاً در History وجود دارد
     * ==========================================
     */

    if (
        existingStep &&
        Array.isArray(
            existingStep
                .VoteAnswerDetailDtos
        )
    ) {

        const hasChanged =
            !isSameCompositionAnswer(

                existingStep
                    .VoteAnswerDetailDtos,

                VoteAnswerDetailDtos

            );


        console.log(
            'COMPOSITION SAVE CHECK:',
            {
                existingStepIndex:
                    existingStepIndex,

                parentVotePackageDetailId:
                    parentVotePackageDetailId,

                hasChanged:
                    hasChanged,

                oldAnswers:
                    existingStep
                        .VoteAnswerDetailDtos,

                newAnswers:
                    VoteAnswerDetailDtos
            }
        );


        /*
         * ======================================
         * هیچ جوابی تغییر نکرده
         * ======================================
         *
         * مهم:
         * existingStep را حتی overwrite هم نمی‌کنیم.
         */

        if (
            hasChanged === false
        ) {

            console.log(
                'Composition unchanged => keep existing history'
            );


            /*
             * برای Navigation باید Parent هم
             * به Backend ارسال شود.
             */
            const nextQuestionDtos = [

                {
                    VotePackageDetailId:
                        parentVotePackageDetailId
                },

                ...existingStep
                    .VoteAnswerDetailDtos

            ];


            /*
             * مثل saveAnswer معمولی،
             * ابتدا currentStep جلو می‌رود.
             */
            countCurrentSteps(
                1
            );


            loadNextQuestion(
                nextQuestionDtos
            );


            $('#previousBtn')
                .removeAttr(
                    'disabled'
                );


            return;

        }


        /*
         * ======================================
         * جواب Composition تغییر کرده
         * ======================================
         *
         * فقط همین Step آپدیت می‌شود.
         * جواب‌های بعدی اینجا پاک نمی‌شوند.
         */

        existingStep
            .QuestionTypeId =
            13;


        existingStep
            .ParentVotePackageDetailId =
            parentVotePackageDetailId;


        existingStep
            .VoteAnswerDetailDtos =
            VoteAnswerDetailDtos;


        console.log(
            'Composition updated:',
            existingStep
        );


        const nextQuestionDtos = [

            {
                VotePackageDetailId:
                    parentVotePackageDetailId
            },

            ...existingStep
                .VoteAnswerDetailDtos

        ];


        countCurrentSteps(
            1
        );


        /*
         * loadNextQuestion خودش بررسی می‌کند
         * آیا مسیر بعدی تغییر کرده یا نه.
         *
         * اگر مسیر همان باشد،
         * جواب‌های بعدی حفظ می‌شوند.
         */
        loadNextQuestion(
            nextQuestionDtos
        );


        $('#previousBtn')
            .removeAttr(
                'disabled'
            );


        return;

    }


    /*
     * ==========================================
     * اولین بار است این Composition پاسخ داده می‌شود
     * ==========================================
     */

    const newStep = {

        QuestionTypeId:
            13,

        ParentVotePackageDetailId:
            parentVotePackageDetailId,

        VoteAnswerDetailDtos:
            VoteAnswerDetailDtos

    };


    /*
     * در حالت طبیعی currentStep
     * باید انتهای History باشد.
     */
    if (
        currentStep ===
        allAnswerList.length
    ) {

        allAnswerList.push(
            newStep
        );

    }

    /*
     * اگر در History جای مشخصی داریم
     */
    else if (
        currentStep >= 0 &&
        currentStep <
        allAnswerList.length
    ) {

        allAnswerList[
            currentStep
        ] =
            newStep;

    }

    else {

        console.error(
            'Invalid currentStep for Composition:',
            {
                currentStep:
                    currentStep,

                allAnswerListLength:
                    allAnswerList.length
            }
        );


        return;
    }


    console.log(
        'New Composition Step:',
        newStep
    );


    const nextQuestionDtos = [

        {
            VotePackageDetailId:
                parentVotePackageDetailId
        },

        ...VoteAnswerDetailDtos

    ];


    countCurrentSteps(
        1
    );


    loadNextQuestion(
        nextQuestionDtos
    );


    $('#previousBtn')
        .removeAttr(
            'disabled'
        );

}


$(document).ready(function () {
    StarInit();
});
function StarInit() {

    $(".rateYo").each(function (e) {

        var ChngRatevaluesEn = { 1: 'bad', 2: 'poor', 3: 'ok', 4: 'good', 5: 'super' };
        var rating = $(this).attr("data-rating");
        $(this).rateYo({
            onSet: function (rating) {
                if (window.location.href.indexOf("/ar/") > -1) {
                    $(this).next().val(ChngRatevaluesAr[rating]);
                } else {
                    $(this).next().val(ChngRatevaluesEn[rating]);
                }
                ratingFunc(rating, $(this).next().next().val());
            },
            rating: rating,
            starWidth: "20px",
            numStars: 5,
            fullStar: true,
            normalFill: "#A0A0A0",
            spacing: "5px",
            precision: 2
        });
    });
}


function updateSlider(passObj) {

    $("#rangevalueInput").removeAttr('data-default-unset');

    var obj = $(passObj);

    var value = obj.val();
    var min = obj.attr("min");
    var max = obj.attr("max");

    var range = Math.round(max - min);

    var percentage =
        Math.round(
            (value - min) * 100 / range
        );

    var nextObj = obj.next();


    // حرکت نشانگر از چپ به راست
    nextObj
        .find("span.bar-btn")
        .css({
            "left": percentage + "%",
            "right": "auto"
        });


    // پر شدن نوار از چپ به راست
    nextObj
        .find("span.bar > span")
        .css(
            "width",
            percentage + "%"
        );


    var spanText =
        (value === "" || Number(value) === 0)
            ? ""
            : toPersianDigits(value);


    nextObj
        .find("span.bar-btn > span")
        .text(spanText);
}



function toFarsiNumber(n) {
    const farsiDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

    return n
        .toString()
        .replace(/\d/g, x => farsiDigits[x]);
}
function toEnNumber(n) {
    const EnDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

    return n
        .toString()
        .replace(/\d/g, x => EnDigits[x]);
}




function toggleNumberPad() {
    $('.KioskMode .form-structor').toggleClass("openNumberPad");
    $('.numeric-keypad-box').toggleClass("visible");
    $('.DataBox ').toggleClass("DataBoxforNumeric-keypad");
}
function closeNumberPad() {
    $('.KioskMode .form-structor').removeClass("openNumberPad");
    $('.numeric-keypad-box').removeClass("visible");
}

var seStart = 0, seEnd = 0;
var lastInput = null;

$(function () {
    var drop = '';
    var i = 1;
    for (i; i < 10; i++) {
        if (i === 10) {
            drop += '';
        }

        drop += '<button class="btn num-btn" value="' + i + '">' + toFarsiNumber(i) + '</button>';
        if (i === 12) {
            drop += '<button class="btn num-btn num-btn-delete">DEL</button>';
        }
    }
    drop = '<div class="numeric-keypad-box"><div class="number-box">' + drop +
        '<button class="btn num-btn num-btn-clear bg-light-danger"  value="C"><span class="svg-icon svg-icon-danger svg-icon-2x"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><rect opacity = "0.3" x = "2" y = "2" width = "20" height = "20" rx = "10" fill = "black" /><rect x="7" y="15.3137" width="12" height="2" rx="1" transform="rotate(-45 7 15.3137)" fill="black"/><rect x="8.41422" y="7" width="12" height="2" rx="1" transform="rotate(45 8.41422 7)" fill="black"/></svg></span></button>' +
        '<button class="btn num-btn" value="0">' + toFarsiNumber(0) + '</button>' +
        '<button class="btn num-btn num-btn-delete bg-light-warning" " value="DEL"><span class="svg-icon bg-light-warning svg-icon-warning svg-icon-2x"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M9.60001 11H21C21.6 11 22 11.4 22 12C22 12.6 21.6 13 21 13H9.60001V11Z" fill="black"/><path d="M6.2238 13.2561C5.54282 12.5572 5.54281 11.4429 6.22379 10.7439L10.377 6.48107C10.8779 5.96697 11.75 6.32158 11.75 7.03934V16.9607C11.75 17.6785 10.8779 18.0331 10.377 17.519L6.2238 13.2561Z" fill="black"/><rect opacity="0.3" x="2" y="4" width="2" height="16" rx="1" fill="black"/></svg></span></button>' +

        '</div></div>';
    $('.LoginStep1').append(drop);
    $('.LoginStep2').append(drop);

    var ins = document.getElementsByTagName('input');
    for (i = 0; i < ins.length; i++) {
        if (ins[i].type === 'text') {
            ins[i].onfocus = function () {
                lastInput = this;
            }
        }
    }






    $('.num-btn').click(function () {
        var input = $(this).parent().parent().prev().prev().find('input.input-group-addon');
        var str = input.val();
        switch ($(this).val()) {
            case 'C':
                input.val("");
                break;
            case '0':
                if (str == '0' || str == '-0') {
                } else {
                    input.val(input.val() + "0");
                }
                break;
            case 'DEL':
                if (str == '') {

                } else {
                    input.val(str.substring(0, str.length - 1));
                }
                break;

            default:
                var newValue = input.val() + $(this).val();
                input.val(newValue);
        }
    });
});




document.querySelectorAll('.otp-input').forEach((input, index, inputs) => {
    input.addEventListener('input', () => {
        // بعد از وارد کردن رقم، برو به بعدی
        if (input.value.length === 1 && index < inputs.length - 1) {
            inputs[index + 1].focus();
        }
    });

    input.addEventListener('keydown', (e) => {
        // با backspace برگرد به قبلی
        if (e.key === 'Backspace' && input.value === '' && index > 0) {
            inputs[index - 1].focus();
        }
    });
});

// برای گرفتن مقدار کامل OTP
function getOtpValue() {
    return [...document.querySelectorAll('.otp-input')]
        .map(input => input.value)
        .join('');
}


function clearOtpInputs() {
    document.querySelectorAll('.otp-input').forEach(input => {
        input.value = '';
    });
    // فوکوس رو هم به اولین اینپوت برگردون
    document.querySelector('.otp-input')?.focus();
}

function renderFileQuestion(
    data
) {

    const detailId =
        Number(
            data.data.votePackageDetailId
        );


    const attachmentSetting =
        data.data
            ?.voteQuestion
            ?.attachmentSetting
        ??
        {};


    // ==========================================
    // Attachment Settings
    // ==========================================

    const minFiles =
        Number(
            attachmentSetting.minFiles
            ??
            0
        );


    const maxFiles =
        Number(
            attachmentSetting.maxFiles
            ??
            1
        );


    const maxFileSizeBytes =
        Number(
            attachmentSetting.maxFileSizeBytes
            ??
            0
        );


    const allowedFileTypeNames =
        normalizeallowedFileTypeNames(
            attachmentSetting.allowedFileTypeNames
        );


    // چند فایل بودن از maxFiles مشخص می‌شود
    const isMultiple =
        maxFiles > 1;


    // accept برای input
    const acceptValue =
        buildFileAccept(
            allowedFileTypeNames
        );


    // متن حجم
    const maxFileSizeText =
        formatFileSize(
            maxFileSizeBytes
        );


    // متن فرمت‌ها
    const allowedTypesText =
        allowedFileTypeNames.length > 0
            ? allowedFileTypeNames
                .map(function (item) {

                    return item
                        .replace(/^\./, '')
                        .toUpperCase();

                })
                .join('، ')
            : 'بدون محدودیت';


    // اجباری بودن در Attachment
    // از minFiles تعیین می‌شود
    const mandatoryText =
        minFiles > 0
            ? (
                minFiles === 1
                    ? 'انتخاب حداقل یک فایل الزامی است'
                    : `انتخاب حداقل ${minFiles} فایل الزامی است`
            )
            : 'ارسال فایل اختیاری است';


    $('#DetailsQuestion')
        .empty();


    $('#DetailsQuestion')
        .append(`

            <div
                class="survey-file-upload"
                data-detail-id="${detailId}"
                data-multiple="${isMultiple}"
                data-min-files="${minFiles}"
                data-max-files="${maxFiles}"
                data-max-file-size-bytes="${maxFileSizeBytes}"
                data-allowed-file-types="${allowedFileTypeNames.join(',')}"
            >

                <input
                    type="file"
                    id="voteQuestionFile"
                    class="survey-file-input d-none"
                    ${isMultiple ? 'multiple' : ''}
                    ${acceptValue ? `accept="${acceptValue}"` : ''}
                />


                <label
                    for="voteQuestionFile"
                    class="survey-file-picker"
                >

                    <span
                        class="survey-file-picker-icon"
                    >

                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >

                            <path
                                d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />

                            <path
                                d="M5 14V18C5 19.1 5.9 20 7 20H17C18.1 20 19 19.1 19 18V14"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                            />

                        </svg>

                    </span>


                    <span
                        class="survey-file-picker-content"
                    >

                        <strong>

                            ${isMultiple
                ? 'انتخاب فایل‌ها'
                : 'انتخاب فایل'
            }

                        </strong>


                        <small>

                            ${isMultiple
                ? `حداکثر ${maxFiles} فایل انتخاب کنید`
                : 'یک فایل انتخاب کنید'
            }

                        </small>

                    </span>

                </label>


                <div class="survey-file-meta">

                    <div class="survey-file-meta-item">

                        <span class="survey-file-meta-label">
                            وضعیت ارسال
                        </span>

                        <strong class="survey-file-meta-value">
                            ${mandatoryText}
                        </strong>

                    </div>


                    ${maxFiles > 0

                            ? `

                            <div class="survey-file-meta-item">

                                <span class="survey-file-meta-label">
                                    حداکثر تعداد فایل
                                </span>

                                <strong class="survey-file-meta-value">
                                    ${maxFiles}
                                </strong>

                            </div>

                        `

                            : ''

                        }


                    ${maxFileSizeBytes > 0

                            ? `

                            <div class="survey-file-meta-item">

                                <span class="survey-file-meta-label">
                                    حداکثر حجم هر فایل
                                </span>

                                <strong class="survey-file-meta-value">
                                    ${maxFileSizeText}
                                </strong>

                            </div>

                        `

                            : ''

                        }


                    <div class="survey-file-meta-item">

                        <span class="survey-file-meta-label">
                            فرمت‌های مجاز
                        </span>

                        <strong class="survey-file-meta-value survey-file-meta-formats">
                            ${allowedTypesText}
                        </strong>

                    </div>

                </div>


                <div
                    id="selectedVoteFiles"
                    class="survey-file-list"
                >
                </div>


                <p
                    class="error-text hidden file-question-error"
                >
                </p>

            </div>

        `);

}

$(document).on(
    'change',
    '#voteQuestionFile',
    function () {

        const $upload =
            $(this).closest(
                '.survey-file-upload'
            );


        const detailId =
            Number(
                $upload.data(
                    'detail-id'
                )
            );


        const minFiles =
            Number(
                $upload.data(
                    'min-files'
                )
                ??
                0
            );


        const maxFiles =
            Number(
                $upload.data(
                    'max-files'
                )
                ??
                1
            );


        const maxFileSizeBytes =
            Number(
                $upload.data(
                    'max-file-size-bytes'
                )
                ??
                0
            );


        const allowedFileTypesRaw =
            String(
                $upload.attr(
                    'data-allowed-file-types'
                )
                ||
                ''
            );


        const allowedFileTypes =
            allowedFileTypesRaw
                .split(',')
                .map(function (item) {

                    return item
                        .trim()
                        .toLowerCase();

                })
                .filter(Boolean);


        const newFiles =
            Array.from(
                this.files || []
            );


        if (
            newFiles.length === 0
        ) {
            return;
        }


        /*
         * ==================================
         * اعتبارسنجی نوع فایل
         * ==================================
         */

        if (
            allowedFileTypes.length > 0
        ) {

            const invalidFile =
                newFiles.find(
                    function (file) {

                        const extension =
                            getFileExtension(
                                file.name
                            );


                        return (
                            !allowedFileTypes.includes(
                                extension
                            )
                        );

                    }
                );


            if (
                invalidFile
            ) {

                Swal.fire({

                    text:
                        `فرمت فایل «${invalidFile.name}» مجاز نیست. فرمت‌های مجاز: ${allowedFileTypes
                            .map(function (item) {
                                return item.toUpperCase();
                            })
                            .join("، ")}`,

                    icon:
                        "warning",

                    confirmButtonText:
                        "بستن"

                });


                this.value =
                    "";


                return;
            }
        }


        /*
         * ==================================
         * اعتبارسنجی حجم هر فایل
         * ==================================
         */

        if (
            maxFileSizeBytes > 0
        ) {

            const oversizedFile =
                newFiles.find(
                    function (file) {

                        return (
                            file.size >
                            maxFileSizeBytes
                        );

                    }
                );


            if (
                oversizedFile
            ) {

                Swal.fire({

                    text:
                        `حجم فایل «${oversizedFile.name}» بیشتر از ${formatFileSize(maxFileSizeBytes)} است.`,

                    icon:
                        "warning",

                    confirmButtonText:
                        "بستن"

                });


                this.value =
                    "";


                return;
            }
        }


        /*
         * ==================================
         * فایل‌های قبلی
         * ==================================
         */

        const oldFiles =
            voteQuestionFiles.get(
                detailId
            )
            ||
            [];


        /*
         * ==================================
         * Merge بدون تکرار
         * ==================================
         */

        const fileMap =
            new Map();


        oldFiles.forEach(
            function (file) {

                fileMap.set(
                    getFileSignature(file),
                    file
                );

            }
        );


        newFiles.forEach(
            function (file) {

                fileMap.set(
                    getFileSignature(file),
                    file
                );

            }
        );


        let files =
            Array.from(
                fileMap.values()
            );


        /*
         * ==================================
         * حداکثر تعداد فایل
         * ==================================
         */

        if (
            files.length >
            maxFiles
        ) {

            Swal.fire({

                text:
                    `حداکثر ${maxFiles} فایل می‌توانید انتخاب کنید.`,

                icon:
                    "warning",

                confirmButtonText:
                    "بستن"

            });


            this.value =
                "";


            return;
        }


        /*
         * اگر فقط یک فایل مجاز است
         */
        if (
            maxFiles === 1
        ) {

            files =
                [
                    newFiles[
                    newFiles.length - 1
                    ]
                ];

        }


        voteQuestionFiles.set(
            detailId,
            files
        );


        renderSelectedVoteFiles(
            detailId
        );


        $('.file-question-error')
            .addClass(
                'hidden'
            )
            .empty();


        $('#isMandatoryText')
            .empty();


        /*
         * اجازه انتخاب دوباره همان فایل
         */
        this.value =
            '';

    }
);

function renderSelectedVoteFiles(
    detailId
) {

    const files =
        voteQuestionFiles.get(
            Number(detailId)
        )
        ||
        [];


    const $list =
        $('#selectedVoteFiles');


    $list.empty();


    files.forEach(
        function (
            file,
            index
        ) {

            const $item =
                $('<div>', {
                    class:
                        'survey-file-item'
                });


            const $info =
                $('<div>', {
                    class:
                        'survey-file-item-info'
                });


            /*
             * Preview یا icon
             */
            if (
                isImageFile(
                    file
                )
            ) {

                const previewUrl =
                    getFilePreviewUrl(
                        file
                    );


                const $previewButton =
                    $('<button>', {

                        type:
                            'button',

                        class:
                            'survey-file-preview',

                        'aria-label':
                            'نمایش تصویر'

                    });


                const $image =
                    $('<img>', {

                        src:
                            previewUrl,

                        alt:
                            file.name,

                        class:
                            'survey-file-thumbnail'

                    });


                $previewButton.append(
                    $image
                );


                $info.append(
                    $previewButton
                );

            }
            else {

                $info.append(

                    $('<span>', {

                        class:
                            'survey-file-item-icon',

                        text:
                            '📎'

                    })

                );

            }


            const $text =
                $('<div>', {

                    class:
                        'survey-file-item-text'

                });


            $text.append(

                $('<strong>').text(
                    file.name
                )

            );


            $text.append(

                $('<span>').text(
                    formatFileSize(
                        file.size
                    )
                )

            );


            $info.append(
                $text
            );


            const $remove =
                $('<button>', {

                    type:
                        'button',

                    class:
                        'survey-file-remove',

                    'data-detail-id':
                        detailId,

                    'data-file-index':
                        index,

                    'aria-label':
                        'حذف فایل',

                    text:
                        '×'

                });


            $item.append(
                $info,
                $remove
            );


            $list.append(
                $item
            );

        }
    );

}

$(document)
    .on(
        'click',
        '.survey-file-remove',
        function () {

            const detailId =
                Number(
                    $(this).data(
                        'detail-id'
                    )
                );


            const fileIndex =
                Number(
                    $(this).data(
                        'file-index'
                    )
                );


            const files =
                voteQuestionFiles.get(
                    detailId
                )
                ||
                [];


            const removedFile =
                files[
                fileIndex
                ];


            revokeFilePreviewUrl(
                removedFile
            );


            files.splice(
                fileIndex,
                1
            );


            if (
                files.length > 0
            ) {

                voteQuestionFiles.set(
                    detailId,
                    files
                );

            }
            else {

                voteQuestionFiles.delete(
                    detailId
                );

            }


            renderSelectedVoteFiles(
                detailId
            );

        }
    );

function restoreSelectedVoteFiles(
    detailId
) {

    const files =
        voteQuestionFiles
            .get(
                Number(
                    detailId
                )
            )
        ||
        [];


    if (
        files.length === 0
    ) {
        return;
    }


    renderSelectedVoteFiles(
        detailId
    );

}


function escapeHtml(
    value
) {

    return $('<div>')
        .text(
            value ?? ''
        )
        .html();

}

function buildFileQuestionStep(
    detailId
) {

    const files =
        getFileQuestionFiles(
            detailId
        );


    return {

        QuestionTypeId:
            FILE_UPLOAD_TYPE_ID,


        /*
         * برای getStepVotePackageDetailId
         */
        VotePackageDetailId:
            Number(
                detailId
            ),


        IsFileQuestion:
            true,


        /*
         * فقط metadata
         *
         * خود File داخل allAnswerList
         * ذخیره نمی‌شود.
         */
        FileMetadata:
            files.map(
                function (file) {

                    return getFileMetadata(
                        file
                    );

                }
            ),


        /*
         * برای سازگاری با ساختار فعلی
         * allAnswerList
         */
        VoteAnswerDetailDtos: [
            {

                VotePackageDetailId:
                    Number(
                        detailId
                    )

            }
        ]

    };

}

function saveFileQuestionHistory() {

    const detailId =
        Number(
            $('#votePackageDetailId')
                .val()
        );


    const files =
        getFileQuestionFiles(
            detailId
        );


    const isMandatory =
        $('#isMandatory')
            .val() ===
        'true';


    if (
        isMandatory &&
        files.length === 0
    ) {

        showMandatoryError();

        return;

    }


    const stepData = {

        QuestionTypeId:
            FILE_UPLOAD_TYPE_ID,

        VotePackageDetailId:
            detailId,

        IsFileQuestion:
            true,

        FileMetadata:
            files.map(
                function (file) {

                    return {

                        Name:
                            file.name,

                        Size:
                            file.size,

                        Type:
                            file.type,

                        LastModified:
                            file.lastModified

                    };

                }
            ),

        VoteAnswerDetailDtos: [
            {

                VotePackageDetailId:
                    detailId

            }
        ]

    };


    if (
        currentStep ===
        allAnswerList.length
    ) {

        allAnswerList.push(
            stepData
        );

    }
    else if (
        currentStep >= 0 &&
        currentStep <
        allAnswerList.length
    ) {

        allAnswerList[
            currentStep
        ] =
            stepData;

    }
    else {

        console.error(
            'Invalid File Question currentStep',
            currentStep
        );

        return;

    }


    countCurrentSteps(
        1
    );


    $('#previousBtn')
        .removeAttr(
            'disabled'
        );


    /*
     * اینجا فایل ارسال نمی‌شود.
     *
     * فقط برای تعیین سوال بعدی،
     * در صورت نیاز API فعلی NextQuestion
     * همان VotePackageDetailId را می‌گیرد.
     */
    loadNextQuestion([
        {
            VotePackageDetailId:
                detailId
        }
    ]);

}

function buildFinalVoteFormData(
    voteAnswerDetailDtos
) {

    const formData =
        new FormData();


    /*
     * ======================================
     * اطلاعات کلی پرسشنامه
     * ======================================
     */

    formData.append(
        'VoteParticipationTypeId',
        SurveyTypeId ?? ''
    );


    formData.append(
        'VoterReferenceId',
        voterReferenceId ?? ''
    );


    formData.append(
        'VotePackageId',
        votePackageIdData ?? ''
    );


    formData.append(
        'VotePackageReferenceId',
        votePackageReferenceId ?? ''
    );


    formData.append(
        'ProcessTypeId',
        $('#ProcessTypeIdYaas').val()
        ||
        0
    );


    formData.append(
        'JwtToken',
        $('#JWT').val()
        ||
        ''
    );


    formData.append(
        'TrackingCode',
        $('#TrackingCode').val()
        ||
        ''
    );


    formData.append(
        'SurveyTypeId',
        $('#SurveyTypeId').val()
        ||
        ''
    );


    /*
     * ======================================
     * جواب‌های معمولی
     * ======================================
     */

    formData.append(
        'VoteAnswerDetailDtosJson',
        JSON.stringify(
            voteAnswerDetailDtos
        )
    );


    /*
     * ======================================
     * فایل‌ها
     * ======================================
     */

    let fileIndex = 0;


    voteQuestionFiles.forEach(
        function (
            files,
            votePackageDetailId
        ) {

            files.forEach(
                function (file) {

                    /*
                     * ارتباط فایل با سوال
                     */
                    formData.append(
                        `Files[${fileIndex}].VotePackageDetailId`,
                        votePackageDetailId
                    );


                    /*
                     * خود فایل
                     */
                    formData.append(
                        `Files[${fileIndex}].File`,
                        file,
                        file.name
                    );


                    fileIndex++;

                }
            );

        }
    );


    return formData;

}

$(document)
    .on(
        'change',
        '.composition-file-input',
        function () {

            const $input =
                $(this);


            const $upload =
                $input.closest(
                    '.composition-file-upload'
                );


            const context =
                getCompositionFileContext(
                    $upload
                );


            const isMultiple =
                String(
                    $upload.data(
                        'multiple'
                    )
                ).toLowerCase() ===
                'true';


            const newFiles =
                Array.from(
                    this.files || []
                );


            if (
                newFiles.length === 0
            ) {
                return;
            }


            let files = [];


            if (
                isMultiple
            ) {

                const oldFiles =
                    Array.isArray(
                        $upload.data(
                            'files'
                        )
                    )
                        ?
                        $upload.data(
                            'files'
                        )
                        :
                        [];


                const fileMap =
                    new Map();


                oldFiles.forEach(
                    function (file) {

                        fileMap.set(
                            getFileSignature(
                                file
                            ),
                            file
                        );

                    }
                );


                newFiles.forEach(
                    function (file) {

                        fileMap.set(
                            getFileSignature(
                                file
                            ),
                            file
                        );

                    }
                );


                files =
                    Array.from(
                        fileMap.values()
                    );

            }
            else {

                files = [
                    newFiles[0]
                ];

            }


            /*
             * روی DOM هم نگه می‌داریم
             */
            $upload.data(
                'files',
                files
            );


            /*
             * برای Back/Forward
             */
            compositionQuestionFiles.set(
                context.key,
                files
            );


            renderCompositionSelectedFiles(
                $upload
            );


            /*
             * خطای mandatory پاک شود
             */
            $upload
                .closest(
                    '.composition-question'
                )
                .removeClass(
                    'has-error'
                );


            /*
             * انتخاب دوباره همان فایل
             */
            this.value = '';

        }
);

function renderCompositionSelectedFiles(
    $upload
) {

    const files =
        Array.isArray(
            $upload.data(
                'files'
            )
        )
            ?
            $upload.data(
                'files'
            )
            :
            [];


    const $list =
        $upload.find(
            '.composition-file-list'
        );


    $list.empty();


    files.forEach(
        function (
            file,
            index
        ) {

            const $item =
                $('<div>', {

                    class:
                        'composition-file-item'

                });


            const $info =
                $('<div>', {

                    class:
                        'composition-file-item-info'

                });


            /*
             * تصویر
             */
            if (
                isImageFile(
                    file
                )
            ) {

                const previewUrl =
                    getFilePreviewUrl(
                        file
                    );


                const $previewButton =
                    $('<button>', {

                        type:
                            'button',

                        class:
                            'composition-file-preview',

                        'aria-label':
                            'نمایش تصویر'

                    });


                const $image =
                    $('<img>', {

                        src:
                            previewUrl,

                        alt:
                            file.name,

                        class:
                            'composition-file-thumbnail'

                    });


                $previewButton.append(
                    $image
                );


                $info.append(
                    $previewButton
                );

            }
            else {

                $info.append(

                    $('<span>', {

                        class:
                            'composition-file-item-icon',

                        text:
                            '📎'

                    })

                );

            }


            const $text =
                $('<div>', {

                    class:
                        'composition-file-item-text'

                });


            $text.append(

                $('<strong>').text(
                    file.name
                )

            );


            $text.append(

                $('<span>').text(
                    formatFileSize(
                        file.size
                    )
                )

            );


            $info.append(
                $text
            );


            const $remove =
                $('<button>', {

                    type:
                        'button',

                    class:
                        'composition-file-remove',

                    'data-file-index':
                        index,

                    'aria-label':
                        'حذف فایل',

                    text:
                        '×'

                });


            $item.append(
                $info,
                $remove
            );


            $list.append(
                $item
            );

        }
    );

}

$(document)
    .on(
        'click',
        '.composition-file-remove',
        function (
            event
        ) {

            event.preventDefault();
            event.stopPropagation();


            const $button =
                $(this);


            const $upload =
                $button.closest(
                    '.composition-file-upload'
                );


            const fileIndex =
                Number(
                    $button.data(
                        'file-index'
                    )
                );


            const context =
                getCompositionFileContext(
                    $upload
                );


            const files =
                Array.isArray(
                    $upload.data(
                        'files'
                    )
                )
                    ?
                    [
                        ...$upload.data(
                            'files'
                        )
                    ]
                    :
                    [];


            files.splice(
                fileIndex,
                1
            );


            $upload.data(
                'files',
                files
            );


            if (
                files.length > 0
            ) {

                compositionQuestionFiles.set(
                    context.key,
                    files
                );

            }
            else {

                compositionQuestionFiles.delete(
                    context.key
                );

            }


            renderCompositionSelectedFiles(
                $upload
            );

        }
);

function collectCompositionFileAnswers() {

    const answers = [];

    let isValid = true;

    let firstErrorQuestion =
        null;


    const parentDetailId =
        Number(
            $('#votePackageDetailId')
                .val()
        );


    const activeKeys =
        new Set();


    $('.composition-repeat-instance')
        .each(
            function (
                repeatIndexZeroBased
            ) {

                const repeatIndex =
                    repeatIndexZeroBased
                    +
                    1;


                const $instance =
                    $(this);


                $instance
                    .find(
                        '.composition-file-upload'
                    )
                    .each(
                        function () {

                            const $upload =
                                $(this);


                            const detailId =
                                Number(
                                    $upload.data(
                                        'detail-id'
                                    )
                                );


                            const isMandatory =
                                String(
                                    $upload.data(
                                        'mandatory'
                                    )
                                ).toLowerCase() ===
                                'true';


                            const files =
                                Array.isArray(
                                    $upload.data(
                                        'files'
                                    )
                                )
                                    ?
                                    $upload.data(
                                        'files'
                                    )
                                    :
                                    [];


                            const key =
                                getCompositionFileKey(
                                    parentDetailId,
                                    detailId,
                                    repeatIndex
                                );


                            /*
                             * با RepeatIndex فعلی
                             * Map را sync می‌کنیم.
                             *
                             * این باعث می‌شود حذف یک Repeat
                             * هم فایل‌ها را خراب نکند.
                             */
                            activeKeys.add(
                                key
                            );


                            if (
                                files.length > 0
                            ) {

                                compositionQuestionFiles.set(
                                    key,
                                    files
                                );

                            }


                            const $question =
                                $upload.closest(
                                    '.composition-question'
                                );


                            if (
                                isMandatory &&
                                files.length === 0
                            ) {

                                isValid =
                                    false;


                                $question
                                    .addClass(
                                        'has-error'
                                    );


                                const validationMessage =
                                    $upload.data(
                                        'validation-message'
                                    )
                                    ||
                                    'انتخاب فایل الزامی است.';


                                $question
                                    .find(
                                        '.composition-question-error'
                                    )
                                    .first()
                                    .text(
                                        validationMessage
                                    );


                                if (
                                    firstErrorQuestion ===
                                    null
                                ) {

                                    firstErrorQuestion =
                                        $question;

                                }

                            }
                            else {

                                $question
                                    .removeClass(
                                        'has-error'
                                    );

                            }


                            /*
                             * حتی اگر فایل اختیاری و خالی باشد
                             * Child در ساختار Composition وجود دارد.
                             */
                            answers.push({

                                VotePackageDetailId:
                                    detailId,

                                RepeatIndex:
                                    repeatIndex

                            });

                        }
                    );

            }
        );


    /*
     * کلیدهای قدیمی همین Composition
     * مثلاً بعد از حذف Repeat پاک شوند.
     */
    const parentPrefix =
        parentDetailId
        +
        ':';


    Array
        .from(
            compositionQuestionFiles
                .keys()
        )
        .forEach(
            function (
                key
            ) {

                if (
                    String(key)
                        .startsWith(
                            parentPrefix
                        )
                    &&
                    !activeKeys.has(
                        key
                    )
                ) {

                    compositionQuestionFiles.delete(
                        key
                    );

                }

            }
        );


    return {

        isValid:
            isValid,

        firstErrorQuestion:
            firstErrorQuestion,

        answers:
            answers

    };

}

function mergeCompositionAnswers(
    normalAnswers,
    fileAnswers
) {

    const answerMap =
        new Map();


    (
        normalAnswers
        ||
        []
    )
        .forEach(
            function (
                answer
            ) {

                const key =
                    [
                        Number(
                            answer
                                .VotePackageDetailId
                        ),
                        Number(
                            answer
                                .RepeatIndex
                        )
                    ]
                        .join(
                            ':'
                        );


                answerMap.set(
                    key,
                    answer
                );

            }
        );


    (
        fileAnswers
        ||
        []
    )
        .forEach(
            function (
                answer
            ) {

                const key =
                    [
                        Number(
                            answer
                                .VotePackageDetailId
                        ),
                        Number(
                            answer
                                .RepeatIndex
                        )
                    ]
                        .join(
                            ':'
                        );


                /*
                 * File answer در صورت وجود
                 * همان child/repeat را کامل می‌کند
                 * نه اینکه duplicate بسازد.
                 */
                answerMap.set(
                    key,
                    {
                        ...(
                            answerMap.get(
                                key
                            )
                            ||
                            {}
                        ),

                        ...answer
                    }
                );

            }
        );


    return Array.from(
        answerMap.values()
    );

}

function appendFormDataValue(
    formData,
    key,
    value
) {

    if (
        value === undefined ||
        value === null
    ) {
        return;
    }


    formData.append(
        key,
        value
    );

}


function buildFinalVoteAnswerDtos() {

    const result = [];

    console.log(
        'allAnswerList',
        allAnswerList
    );


    allAnswerList.forEach(
        function (step) {

            if (!step) {
                return;
            }


            /*
             * ==========================================
             * سوال نمایشی نباید ارسال شود
             * ==========================================
             */

            if (
                step.isDisplayContent === true
            ) {
                return;
            }


            if (
                !Array.isArray(
                    step.VoteAnswerDetailDtos
                )
            ) {
                return;
            }


            step.VoteAnswerDetailDtos.forEach(
                function (answer) {

                    if (!answer) {
                        return;
                    }


                    result.push({

                        VotePackageDetailId:
                            answer.VotePackageDetailId,

                        RepeatIndex:
                            answer.RepeatIndex,

                        ValueString:
                            answer.ValueString,

                        ValueNumeric:
                            answer.ValueNumeric,

                        ValueDateTime:
                            answer.ValueDateTime,

                        ValueDateTimePersian:
                            answer.ValueDateTimePersian,

                        DataSourceItemId:
                            answer.DataSourceItemId,

                        VoteAnswerDetailQuestionItem:
                            Array.isArray(
                                answer.VoteAnswerDetailQuestionItem
                            )
                                ?
                                answer.VoteAnswerDetailQuestionItem
                                :
                                []

                    });

                }
            );

        }
    );


    console.log(
        'FINAL ANSWERS:',
        result
    );


    return result;
}


function appendVoteAnswerDtosToFormData(
    formData,
    answers
) {

    answers.forEach(
        function (
            answer,
            answerIndex
        ) {

            const prefix =
                `VoteAnswerDetailDtos[${answerIndex}]`;


            appendFormDataValue(
                formData,
                `${prefix}.VotePackageDetailId`,
                answer.VotePackageDetailId
            );


            /*
             * برای Composition
             */
            appendFormDataValue(
                formData,
                `${prefix}.RepeatIndex`,
                answer.RepeatIndex
            );


            appendFormDataValue(
                formData,
                `${prefix}.ValueString`,
                answer.ValueString
            );


            appendFormDataValue(
                formData,
                `${prefix}.ValueNumeric`,
                answer.ValueNumeric
            );


            appendFormDataValue(
                formData,
                `${prefix}.ValueDateTime`,
                answer.ValueDateTime
            );


            appendFormDataValue(
                formData,
                `${prefix}.ValueDateTimePersian`,
                answer.ValueDateTimePersian
            );


            appendFormDataValue(
                formData,
                `${prefix}.DataSourceItemId`,
                answer.DataSourceItemId
            );


            /*
             * گزینه‌های سوال
             */
            if (
                Array.isArray(
                    answer.VoteAnswerDetailQuestionItem
                )
            ) {

                answer
                    .VoteAnswerDetailQuestionItem
                    .forEach(
                        function (
                            item,
                            itemIndex
                        ) {

                            if (!item) {
                                return;
                            }


                            appendFormDataValue(
                                formData,

                                `${prefix}.VoteAnswerDetailQuestionItem[${itemIndex}].VoteQuestionItemId`,

                                item.VoteQuestionItemId
                            );

                        }
                    );

            }

        }
    );

}

function appendVoteFilesToFormData(
    formData,
    finalAnswers
) {

    let attachmentIndex = 0;


    const validNormalDetailIds =
        new Set();


    const validCompositionAnswers =
        new Set();


    /*
     * ==========================================
     * فقط پاسخ‌هایی که در مسیر نهایی هستند
     * ==========================================
     */

    finalAnswers.forEach(
        function (answer) {

            if (
                !answer ||
                answer.VotePackageDetailId === undefined ||
                answer.VotePackageDetailId === null
            ) {
                return;
            }


            const detailId =
                Number(
                    answer.VotePackageDetailId
                );


            const hasRepeatIndex =
                answer.RepeatIndex !== undefined &&
                answer.RepeatIndex !== null &&
                answer.RepeatIndex !== '';


            if (
                hasRepeatIndex
            ) {

                validCompositionAnswers.add(
                    detailId
                    +
                    ':'
                    +
                    Number(
                        answer.RepeatIndex
                    )
                );

            }
            else {

                validNormalDetailIds.add(
                    detailId
                );

            }

        }
    );


    /*
     * ==========================================
     * File Question عادی
     * ==========================================
     */

    voteQuestionFiles.forEach(
        function (
            files,
            detailId
        ) {

            detailId =
                Number(
                    detailId
                );


            if (
                !validNormalDetailIds.has(
                    detailId
                )
            ) {
                return;
            }


            if (
                !Array.isArray(files)
            ) {
                return;
            }


            files.forEach(
                function (file) {

                    if (
                        !(file instanceof File)
                    ) {
                        return;
                    }


                    const prefix =
                        `VoteAnswerDetailAttachments[${attachmentIndex}]`;


                    formData.append(
                        `${prefix}.VotePackageDetailId`,
                        detailId
                    );


                    formData.append(
                        `${prefix}.File`,
                        file,
                        file.name
                    );


                    /*
                     * Metadata قابل استخراج از Browser
                     */
                    formData.append(
                        `${prefix}.OriginalFileName`,
                        file.name
                    );


                    formData.append(
                        `${prefix}.MimeType`,
                        file.type || ''
                    );


                    formData.append(
                        `${prefix}.FileSizeBytes`,
                        file.size
                    );


                    formData.append(
                        `${prefix}.Extension`,
                        getFileExtension(
                            file.name
                        )
                    );


                    attachmentIndex++;

                }
            );

        }
    );


    /*
     * ==========================================
     * File Question داخل Composition
     * ==========================================
     */

    compositionQuestionFiles.forEach(
        function (
            files,
            key
        ) {

            if (
                !Array.isArray(files)
            ) {
                return;
            }


            /*
             * key:
             * ParentId:DetailId:RepeatIndex
             */
            const parts =
                String(key)
                    .split(':');


            if (
                parts.length !== 3
            ) {

                console.error(
                    'Invalid composition file key:',
                    key
                );

                return;

            }


            const detailId =
                Number(
                    parts[1]
                );


            const repeatIndex =
                Number(
                    parts[2]
                );


            const answerKey =
                detailId
                +
                ':'
                +
                repeatIndex;


            if (
                !validCompositionAnswers.has(
                    answerKey
                )
            ) {
                return;
            }


            files.forEach(
                function (file) {

                    if (
                        !(file instanceof File)
                    ) {
                        return;
                    }


                    const prefix =
                        `VoteAnswerDetailAttachments[${attachmentIndex}]`;


                    formData.append(
                        `${prefix}.VotePackageDetailId`,
                        detailId
                    );


                    formData.append(
                        `${prefix}.RepeatIndex`,
                        repeatIndex
                    );


                    formData.append(
                        `${prefix}.File`,
                        file,
                        file.name
                    );


                    formData.append(
                        `${prefix}.OriginalFileName`,
                        file.name
                    );


                    formData.append(
                        `${prefix}.MimeType`,
                        file.type || ''
                    );


                    formData.append(
                        `${prefix}.FileSizeBytes`,
                        file.size
                    );


                    formData.append(
                        `${prefix}.Extension`,
                        getFileExtension(
                            file.name
                        )
                    );


                    attachmentIndex++;

                }
            );

        }
    );


    return attachmentIndex;
}

function getFileExtension(
    fileName
) {

    if (!fileName) {
        return '';
    }


    const lastDotIndex =
        fileName.lastIndexOf('.');


    if (
        lastDotIndex === -1
    ) {
        return '';
    }


    return fileName
        .substring(
            lastDotIndex + 1
        )
        .toLowerCase();
}

$(document)
    .on(
        'click',
        '.survey-file-preview, .composition-file-preview',
        function (
            event
        ) {

            event.preventDefault();
            event.stopPropagation();


            const src =
                $(this)
                    .find('img')
                    .attr('src');


            if (!src) {
                return;
            }


            $('#imgModalSrc')
                .attr(
                    'src',
                    src
                );


            $('#imgModal')
                .addClass(
                    'is-open'
                );

        }
);

$(window)
    .on(
        'beforeunload',
        function () {

            filePreviewUrls
                .forEach(
                    function (
                        url
                    ) {

                        URL.revokeObjectURL(
                            url
                        );

                    }
                );


            filePreviewUrls.clear();

        }
);

function getAttachmentSetting(questionData) {

    return (
        questionData
            ?.voteQuestion
            ?.attachmentSetting
        ??
        null
    );
}


function getallowedFileTypeNames(
    attachmentSetting
) {

    const value =
        attachmentSetting
            ?.allowedFileTypeNames;


    if (
        Array.isArray(value)
    ) {

        return value
            .map(function (item) {

                return String(item)
                    .trim()
                    .toLowerCase();

            })
            .filter(Boolean);
    }


    if (
        typeof value === "string"
    ) {

        return value
            .split(",")
            .map(function (item) {

                return item
                    .trim()
                    .toLowerCase();

            })
            .filter(Boolean);
    }


    return [];
}


function formatFileSize(
    bytes
) {

    const value =
        Number(bytes) || 0;


    if (
        value <= 0
    ) {
        return '';
    }


    const kb =
        value / 1024;


    if (
        kb < 1024
    ) {

        return `${Math.round(kb)} KB`;

    }


    const mb =
        kb / 1024;


    if (
        Number.isInteger(mb)
    ) {

        return `${mb} MB`;

    }


    return `${mb.toFixed(2)} MB`;
}


function getFileExtension(
    fileName
) {

    if (!fileName) {
        return "";
    }


    const index =
        fileName.lastIndexOf(".");


    if (
        index === -1
    ) {
        return "";
    }


    return fileName
        .substring(index + 1)
        .toLowerCase();
}

function buildFileAccept(
    allowedFileTypeNames
) {

    if (
        !Array.isArray(
            allowedFileTypeNames
        )
        ||
        allowedFileTypeNames.length === 0
    ) {

        return '';

    }


    return allowedFileTypeNames
        .map(function (item) {

            const value =
                String(item)
                    .trim()
                    .toLowerCase();


            if (!value) {
                return '';
            }


            // اگر Backend MIME برگرداند
            // application/pdf
            // image/jpeg
            if (
                value.includes('/')
            ) {

                return value;

            }


            // اگر .pdf باشد
            if (
                value.startsWith('.')
            ) {

                return value;

            }


            // PDF -> .pdf
            // JPG -> .jpg
            return '.' + value;

        })
        .filter(Boolean)
        .join(',');
}

function normalizeallowedFileTypeNames(
    value
) {

    if (
        Array.isArray(value)
    ) {

        return value
            .map(function (item) {

                return String(item)
                    .trim()
                    .toLowerCase();

            })
            .filter(Boolean);

    }


    if (
        typeof value === 'string'
    ) {

        return value
            .split(',')
            .map(function (item) {

                return item
                    .trim()
                    .toLowerCase();

            })
            .filter(Boolean);

    }


    return [];
}
