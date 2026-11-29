let allowedUsersVotepackageId = null
document.addEventListener('DOMContentLoaded', function () {
    const selectElement = document.getElementById('IsActive');
    const hiddenInput = document.getElementById('searchIsActive');
    const storedValue = hiddenInput.value;

    if (storedValue) {
        selectElement.value = storedValue;
        const event = new Event('change');
        selectElement.dispatchEvent(event);
    }

    selectElement.addEventListener('change', function () {
        hiddenInput.value = selectElement.value;
        localStorage.setItem('selectedValue', selectElement.value);
    });

    document.getElementById('searchForm').addEventListener('submit', function () {
        hiddenInput.value = selectElement.value;
        document.getElementById('pageInput').value = 1;
        localStorage.setItem('selectedValue', selectElement.value);
    });
});

window.addEventListener('load', function () {
    const selectElement = document.getElementById('IsActive');
    const storedValue = localStorage.getItem('selectedValue');

    if (storedValue) {
        selectElement.value = storedValue;
        const event = new Event('change');
        selectElement.dispatchEvent(event);
    }
    ResetSelectedValue();
});



$(document).ajaxError(function (event, jqxhr, settings, thrownError) {
    if (jqxhr.status == 401) {

        Swal.fire({
            text: "مدت زمان مجاز استفاده از سامانه به پایان رسیده است و برای استفاده مجدد باید لاگین کنید",
            icon: "warning",
            buttonsStyling: !1,
            confirmButtonText: "تایید",
            customClass: {
                confirmButton: "btn btn-primary"
            }
        }).then((result) => {
            if (result.isConfirmed) {
                window.location.href = '/Account/Login';
            }
        })
    }
    if (jqxhr.status == 403) {

        Swal.fire({
            text: "شما مجاز به انجام این عملیات نیستید",
            icon: "warning",
            buttonsStyling: !1,
            confirmButtonText: "تایید",
            customClass: {
                confirmButton: "btn btn-primary"
            }
        }).then((result) => {
            if (result.isConfirmed) { }
        })
    }
    if (jqxhr.status == 429) {
        Swal.fire({
            text: "تعداد دفعات درخواست بیشتر از حد مجاز می باشد، لطفا چند دقیقه دیگر تلاش کنید.",
            icon: "warning",
            buttonsStyling: !1,
            confirmButtonText: "تایید",
            customClass: {
                confirmButton: "btn btn-primary"
            }
        }).then((result) => {
            if (result.isConfirmed) { }
        })
    }
});



$(document).ready(function () {

    jalaliDatepicker.startWatch({
        zIndex: '9999',
    });


})
//document.getElementById('searchForm').addEventListener('submit', function () {
//    document.getElementById('pageInput').value = 1;
//});

document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".vote-status").forEach(function (chk) {

        chk.addEventListener("change", function (e) {
            const id = e.target.dataset.id;
            const status = e.target.dataset.status;

            ChangeStatus(id, status);
        });
    });
});

function ChangeStatus(clickedId, isActive) {


    if ($('#VotePackageId-' + clickedId + '').attr('checked')) {

        Swal.fire({
            text: "از غیر فعال کردن این مورد اطمینان دارید؟",
            icon: "warning",
            showCancelButton: !0,
            buttonsStyling: !1,
            confirmButtonText: "بله",
            cancelButtonText: "خیر",
            customClass: {
                confirmButton: "btn btn-primary",
                cancelButton: "btn btn-active-light"
            }
        }).then((result) => {

            if (result.isConfirmed) {
                $.ajax({

                    type: "POST",
                    dataType: 'JSOn',
                    url: '/VotePackage/UpdateIsActive',
                    data: { isActive: false, VotePackageId: clickedId },
                    beforeSend: function (xhr) {
                        xhr.setRequestHeader("RequestVerificationToken", $('input[name="__RequestVerificationToken"]').val());
                    },
                    success: function (response) {
                        if (response.success) {
                            Swal.fire({
                                text: "با موفقیت انجام شد",
                                icon: "success",
                                buttonsStyling: !1,
                                confirmButtonText: "تایید",
                                customClass: { confirmButton: "btn btn-primary" },

                            }).then((function (t) {

                                $.ajax({
                                    url: location.href,
                                    type: "GET",
                                    success: function (data) {
                                        $("#kt_main_table").html($(data).find("#kt_main_table").html());

                                    }

                                });

                            }))


                        }
                        else {


                            Swal.fire({
                                text: "خطا ! لطفا با ادمین سیستم تماس بگیرید",
                                icon: "warning",
                                buttonsStyling: !1,
                                confirmButtonText: "تایید",
                                customClass: { confirmButton: "btn btn-primary" },

                            });

                            $('#VotePackageId-' + clickedId + '').prop('checked', true);
                        }
                    }
                });
            }
            else {
                $('#VotePackageId-' + clickedId + '').prop('checked', true);
            }
        })
    }
    else {

        Swal.fire({
            text: "از  فعال کردن این مورد اطمینان دارید؟",
            icon: "success",
            showCancelButton: !0,
            buttonsStyling: !1,
            confirmButtonText: "بله",
            cancelButtonText: "خیر",
            customClass: {
                confirmButton: "btn btn-primary",
                cancelButton: "btn btn-active-light"
            }
        }).then((result) => {
            if (result.isConfirmed) {
                $.ajax({
                    type: "POST",
                    dataType: 'JSOn',
                    url: '/VotePackage/UpdateIsActive',
                    data: { isActive: true, VotePackageId: clickedId },
                    beforeSend: function (xhr) {
                        xhr.setRequestHeader("RequestVerificationToken", $('input[name="__RequestVerificationToken"]').val());
                    },
                    success: function (data) {

                        if (data.success) {
                            Swal.fire({
                                text: "با موفقیت انجام شد",
                                icon: "success",
                                buttonsStyling: !1,
                                confirmButtonText: "تایید",
                                customClass: { confirmButton: "btn btn-primary" },

                            }).then((function (t) {

                                $.ajax({
                                    url: location.href,
                                    type: "GET",
                                    success: function (data) {
                                        $("#kt_main_table").html($(data).find("#kt_main_table").html());

                                    }

                                });

                            }
                            ))

                        }
                        else {
                            Swal.fire({
                                text: "خطا ! لطفا با ادمین سیستم تماس بگیرید",
                                icon: "warning",
                                buttonsStyling: !1,
                                confirmButtonText: "تایید",
                                customClass: { confirmButton: "btn btn-primary" },

                            });

                            $('#VotePackageId-' + clickedId + '').attr('checked', false);
                            $('#VotePackageId-' + clickedId + '').prop('checked', false);

                        }
                    }
                });
            } else {
                $('#VotePackageId-' + clickedId + '').prop('checked', false);
            }
        })

    }

}

function ResetSelectedValue() {
    localStorage.clear();
    sessionStorage.removeItem('selectedValue');
}

document.addEventListener("click", function (e) {

    const btn = e.target.closest(".delete-vote-package");
    if (!btn) return;

    e.preventDefault();

    const id = btn.dataset.id;

    const title = btn.dataset.title;

    DeleteVotePackageId(id, title);
});



function DeleteVotePackageId(clickedId, title) {
    Swal.fire({
        text: " آیا از عملیات حذف " + "<<" + title + ">>" + "  اطمینان دارید؟ ",
        icon: "warning",
        showCancelButton: !0,
        buttonsStyling: !1,
        confirmButtonText: "بله",
        cancelButtonText: "خیر",
        customClass: {
            confirmButton: "btn btn-primary",
            cancelButton: "btn btn-active-light"
        }
    }).then((result) => {
        if (result.isConfirmed) {

            $.ajax({

                type: "POST",
                dataType: 'JSOn',
                url: '/VotePackage/Delete',
                data: { VotePackageId: clickedId },

                beforeSend: function (xhr) {
                    xhr.setRequestHeader("RequestVerificationToken", $('input[name="__RequestVerificationToken"]').val());
                },
                success: function (response) {
                    if (response.success) {
                        Swal.fire({
                            text: "با موفقیت انجام شد",
                            icon: "success",
                            buttonsStyling: !1,
                            confirmButtonText: "تایید",
                            customClass: { confirmButton: "btn btn-primary" },

                        }).then((function (t) {

                            $.ajax({
                                url: location.href,
                                type: "GET",
                                success: function (data) {
                                    $("#kt_main_table").html($(data).find("#kt_main_table").html());

                                }

                            });

                        }))


                    } else {
                        Swal.fire({
                            text: response.operationErrors[0].description,
                            icon: "warning",
                            buttonsStyling: !1,
                            confirmButtonText: "تایید",
                            customClass: { confirmButton: "btn btn-primary" },

                        });
                    }
                },
                error: function () {
                    Swal.fire({
                        text: "خطا ! لطفا با ادمین سیستم تماس بگیرید",
                        icon: "warning",
                        buttonsStyling: !1,
                        confirmButtonText: "تایید",
                        customClass: { confirmButton: "btn btn-primary" },

                    });
                }

            });
        }
    });
}


document.addEventListener("DOMContentLoaded", function () {

    document.querySelectorAll(".symbol-label").forEach(function (el) {

        let color = el.dataset.bgColor;

        if (!color) return;

        // اگر !important داشت، حذفش می‌کنیم
        color = color.replace("!important", "").trim();

        el.style.setProperty("background-color", color, "important");
    });

});


document.addEventListener("click", function (e) {

    const btn = e.target.closest(".vote-package-users");
    if (!btn) return;

    e.preventDefault();

    allowedUsersVotepackageId = btn.dataset.id;
    const title = btn.dataset.title;
    $('#allowed-user-title').text(title)
    getVotePackageUsers();
    checkAllOrganization();
});

function getVotePackageUsers() {
    console.log("allowedUsersVotepackageId:", allowedUsersVotepackageId);
    selectedAllowedUsers.length = 0

    $.ajax({

        type: "GET",
        url: '/User/GetAllVotePackageUsers',
        data: {
            votePackageId: allowedUsersVotepackageId,
            page: 1,
            pagesize: 1000,
        },

        success: function (response) {
            if (response.result?.length) {
                selectedAllowedUsers.push(...response.result.map(item => item.userId));
            }
            checkAllOrganization()
        },


        error: function (err) {
            console.error(err)
        }

    })

}

document.addEventListener("click", function (e) {
    const btn = e.target.closest("#kt_modal_Update_submit");
    if (!btn) return;

    updateVotePackageUsers(e)

});

function updateVotePackageUsers(e) {
    e.preventDefault();
    const userIds = [...selectedAllowedUsers];


    $.ajax({
        type: "POST",
        dataType: 'JSON',
        url: '/User/UpdateVotePackageUser',
        data: {
            UserIds: userIds,
            VotePackageId: allowedUsersVotepackageId
        },
        beforeSend: function (xhr) {
            xhr.setRequestHeader("RequestVerificationToken", $('input[name="__RequestVerificationToken"]').val());
        }, success: function (response) {
            if (response.success) {
                Swal.fire({
                    text: "افراد دارای دسترسی با موفقیت ویرایش شدند",
                    icon: "success",
                    buttonsStyling: !1,
                    confirmButtonText: "تایید",
                    customClass: { confirmButton: "btn btn-primary" },
                }).then((result) => {
                    if (result.isConfirmed) {
                        $("#kt_modal_Update_users").modal("hide");

                    }
                });
            }
            else {
                Swal.fire({
                    text: response.operationErrors[0]?.description,
                    icon: "warning",
                    buttonsStyling: !1,
                    confirmButtonText: "تایید",
                    customClass: { confirmButton: "btn btn-primary" },

                });
            }
        }
    });


}
