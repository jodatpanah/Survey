let pageAllowedUserIds = 1;
let isLastPageAllowedUserIds = false;
let searchTermAllowedUserIds = '';

var selectedAllowedUsers = [];

function loadDataAllowedUsers(pageNumber, searchTerm) {

    $('.loading').show();

    $.ajax({
        type: "GET",
        dataType: 'json',
        url: '/Organizations/GetAllOrganizationsByFilter',
        data: {
            page: pageNumber,
            branchName: searchTerm,
            type: "User",
            parentId: selectedOrganizationId.length ? selectedOrganizationId[0].organizationId : '',
            parentType: selectedOrganizationId.length ? "Organization" : ''
        },
        delay: 500,

        success: function (data) {
            $('.loading').hide();

            if (data.result?.length === 0) {
                isLastPageAllowedUserIds = true;
            }
            else {
                isLastPageAllowedUserIds = false;
            }

            appendOptionsAllowedUsers(data.result, searchTerm, pageNumber);
        },

        error: function () {
            $('.loading').hide();
        }
    });
}


function appendOptionsAllowedUsers(data, searchTerm, pageNumber) {

    if ((searchTerm !== undefined || searchTerm !== '') && pageNumber === 1) {

        $('#AllowedUserIds').empty().trigger('change');
    }

    let scrollTop = 0;

    let select2Dropdown = $('.select2-results__options');

    scrollTop = select2Dropdown.scrollTop();

    $('#AllowedUserIds').select2({});

    var option = new Option('', '', false, false);

    $('#AllowedUserIds').append(option);


    data.forEach(dataUser => {

        var dataEmp =
            dataUser.title + "*" +
            dataUser.organizationCode + "*" +
            dataUser.organizationId;

        var itemEmployee = new Option(
            dataUser.title + " " +
            dataUser.organizationCode,
            dataEmp,
            false,
            false
        );

        $('#AllowedUserIds').append(itemEmployee);
    });


    $('#AllowedUserIds').select2('open');

    select2Dropdown = $('.select2-results__options');

    let select2DropdownSearch = $('.select2-search__field');

    select2DropdownSearch.val(searchTerm);

    select2Dropdown.scrollTop(scrollTop);
}

function getSelect2Parent($element) {
    var $modal = $element.closest('.modal');
    return $modal.length ? $modal : $(document.body);
}

//OrganizationManagement 
let pageOrganizationManagementId = 1;
let isLastPageOrganizationManagementId = false;
let searchTermOrganizationManagementId = '';

var selectedOrganizationManagementId = [];

function InitOrganizationManagementId() {
    $.ajax({
        type: "GET",
        dataType: 'json',
        url: '/Organizations/GetAllOrganizationsByFilter',
        data: {
            type: "OrganizationManagement"
        },
        success: function (data) {
            if (data.result?.length) {
                data.result.forEach(dataUser => {

                    var dataEmp =
                        dataUser.title + "*" +
                        dataUser.organizationCode + "*" +
                        dataUser.organizationId;

                    var itemEmployee = new Option(
                        dataUser.title + " " +
                        dataUser.organizationCode,
                        dataEmp,
                        false,
                        false
                    );

                    $('#OrganizationManagementId').append(itemEmployee);
                });
            }
        }
    });


    const $organizationManagementId = $('#OrganizationManagementId');

    $organizationManagementId.select2({
        width: '100%',
        dir: "rtl",
    });

    $('#OrganizationManagementId').on('select2:open', function () {

        let select2Dropdown = $('.select2-results__options');
        let srch = $('.select2-search__field');

        srch.val(searchTermOrganizationManagementId);

        srch.off('input');

        srch.on('input', function () {

            var srchtrm = $(this).val();

            loadDataOrganizationManagementId(1, srchtrm);

            searchTermOrganizationManagementId = srchtrm;

            pageOrganizationManagementId = 1;
        });

        select2Dropdown.off('scroll').on('scroll', function () {

            if (
                !isLastPageOrganizationManagementId &&
                select2Dropdown[0].scrollHeight - select2Dropdown.scrollTop() <= select2Dropdown.outerHeight()
            ) {

                pageOrganizationManagementId++;

                let searchTerm = searchTermOrganizationManagementId;

                loadDataOrganizationManagementId(pageOrganizationManagementId, searchTerm);
            }
        });

    })

    $('#OrganizationManagementId').on('select2:select', function (e) {

        let selectedText = e.params.data.text;
        let selectedValue = e.params.data.id;

        if (!selectedValue)
            return;


        let splitted = selectedValue.split('*');

        let title = splitted[0] || ''
        let organizationCode = splitted[1] || '';
        let organizationId = splitted[2] || '';

        //let exists = selectedAllowedUsers.some(x => x.organizationId == organizationId);

        //if (exists)
        //    return;

        selectedOrganizationManagementId = []

        selectedOrganizationManagementId.unshift({
            organizationId: organizationId,
            organizationTitle: title,
            organizationCode: organizationCode,
            profilePictureUrl: ''
        });

        pageOrganizationId = 1;
        isLastPageOrganizationId = false;
        searchTermOrganizationId = '';

        $('#OrganizationUnitId').empty();
        $('#OrganizationUnitId').append(new Option('انتخاب نمایید...', '', true, true));
        $('#OrganizationUnitId').val('').trigger('change.select2');

        loadDataOrganizationId()
    });
}


function loadDataOrganizationManagementId(pageNumber, searchTerm) {

    $('.loading').show();

    $.ajax({
        type: "GET",
        dataType: 'json',
        url: '/Organizations/GetAllOrganizationsByFilter',
        data: {
            page: pageNumber,
            branchName: searchTerm,
            type: "OrganizationManagement"
        },
        delay: 500,

        success: function (data) {

            $('.loading').hide();

            if (data.result?.length === 0) {
                isLastPageOrganizationManagementId = true;
            }
            else {
                isLastPageOrganizationManagementId = false;
            }

            appendOptionsOrganizationManagementId(data.result, searchTerm, pageNumber);
        },

        error: function () {
            $('.loading').hide();
        }
    });
}


function appendOptionsOrganizationManagementId(data, searchTerm, pageNumber) {

    if ((searchTerm !== undefined || searchTerm !== '') && pageNumber === 1) {

        $('#OrganizationManagementId').empty().trigger('change');
    }

    let scrollTop = 0;

    let select2Dropdown = $('.select2-results__options');

    scrollTop = select2Dropdown.scrollTop();

    const $organizationManagementId = $('#OrganizationManagementId');

    $organizationManagementId.select2({
        width: '100%',
        dir: "rtl",
    });

    var option = new Option('', '', false, false);

    $('#OrganizationManagementId').append(option);


    data.forEach(dataUser => {

        var dataOrganozationManagment =
            dataUser.title + "*" +
            dataUser.organizationCode + "*" +
            dataUser.organizationId;

        var itemOrganozationManagment = new Option(
            dataUser.title + " " +
            dataUser.organizationCode,
            dataOrganozationManagment,
            false,
            false
        );

        $('#OrganizationManagementId').append(itemOrganozationManagment);
    });


    $('#OrganizationManagementId').select2('open');

    select2Dropdown = $('.select2-results__options');

    let select2DropdownSearch = $('.select2-search__field');

    select2DropdownSearch.val(searchTerm);

    select2Dropdown.scrollTop(scrollTop);
}





//Organization 
let pageOrganizationId = 1;
let isLastPageOrganizationId = false;
let searchTermOrganizationId = '';

var selectedOrganizationId = [];

function InitOrganizationId() {
    $.ajax({
        type: "GET",
        dataType: 'json',
        url: '/Organizations/GetAllOrganizationsByFilter',
        data: {
            type: "Organization",
            parentId: selectedOrganizationManagementId.length ? selectedOrganizationManagementId[0].organizationId : '',
            parentType: selectedOrganizationManagementId.length ? "OrganizationManagement" : ''
        },
        success: function (data) {
            if (data.result?.length) {
                data.result.forEach(dataUser => {

                    var dataEmp =
                        dataUser.title + "*" +
                        dataUser.organizationCode + "*" +
                        dataUser.organizationId;

                    var itemEmployee = new Option(
                        dataUser.title + " " +
                        dataUser.organizationCode,
                        dataEmp,
                        false,
                        false
                    );

                    $('#OrganizationUnitId').append(itemEmployee);
                });
            }
        }
    });

    $('#OrganizationUnitId').select2({
        width: '100%',
        dir: "rtl",
    });

    $('#OrganizationUnitId').on('select2:open', function () {

        let select2Dropdown = $('.select2-results__options');
        let srch = $('.select2-search__field');

        srch.val(searchTermOrganizationId);

        srch.off('input');

        srch.on('input', function () {

            var srchtrm = $(this).val();

            loadDataOrganizationId(1, srchtrm);

            searchTermOrganizationId = srchtrm;

            pageOrganizationId = 1;
        });

        select2Dropdown.off('scroll').on('scroll', function () {
            if (
                !isLastPageOrganizationId &&
                select2Dropdown[0].scrollHeight - select2Dropdown.scrollTop() <= select2Dropdown.outerHeight()
            ) {

                pageOrganizationId++;

                let searchTerm = searchTermOrganizationId;

                loadDataOrganizationId(pageOrganizationId, searchTerm);
            }
        });

    })

    $('#OrganizationUnitId').on('select2:select', function (e) {

        let selectedText = e.params.data.text;
        let selectedValue = e.params.data.id;

        if (!selectedValue)
            return;


        let splitted = selectedValue.split('*');

        let title = splitted[0] || ''
        let organizationCode = splitted[1] || '';
        let organizationId = splitted[2] || '';

        //let exists = selectedAllowedUsers.some(x => x.organizationId == organizationId);

        //if (exists)
        //    return;

        selectedOrganizationId = []

        selectedOrganizationId.unshift({
            organizationId: organizationId,
            organizationTitle: title,
            organizationCode: organizationCode,
            profilePictureUrl: ''
        });

        //pageAllowedUserIds = 1;
        //isLastPageAllowedUserIds = false;
        //searchTermAllowedUserIds = '';

        //$('#AllowedUserIds').empty();
        //$('#AllowedUserIds').append(new Option('انتخاب نمایید...', '', true, true));
        //$('#AllowedUserIds').val('').trigger('change.select2');

        //InitAllowedUsersSelect()

        checkAllOrganization()

    });
}



function loadDataOrganizationId(pageNumber, searchTerm) {

    $('.loading').show();

    $.ajax({
        type: "GET",
        dataType: 'json',
        url: '/Organizations/GetAllOrganizationsByFilter',
        data: {
            page: pageNumber,
            branchName: searchTerm,
            parentId: selectedOrganizationManagementId.length ? selectedOrganizationManagementId[0].organizationId : '',
            parentType: selectedOrganizationManagementId.length ? "OrganizationManagement" : '',
            type: "Organization"
        },
        delay: 500,

        success: function (data) {

            $('.loading').hide();

            isLastPageOrganizationId = !data.hasNextPage;

            appendOptionsOrganizationId(data.result, searchTerm, pageNumber);
        },

        error: function () {
            $('.loading').hide();
        }
    });
}


function appendOptionsOrganizationId(data, searchTerm, pageNumber) {

    if ((searchTerm !== undefined || searchTerm !== '') && pageNumber === 1) {

        $('#OrganizationUnitId').empty().trigger('change');
    }

    let scrollTop = 0;

    let select2Dropdown = $('.select2-results__options');

    scrollTop = select2Dropdown.scrollTop();

    const $organizationId = $('#OrganizationUnitId');

    $organizationId.select2({
        width: '100%',
        dir: "rtl",
    });

    var option = new Option('', '', false, false);

    $('#OrganizationUnitId').append(option);


    data.forEach(dataUser => {

        var dataEmp =
            dataUser.title + "*" +
            dataUser.organizationCode + "*" +
            dataUser.organizationId;

        var itemEmployee = new Option(
            dataUser.title + " " +
            dataUser.organizationCode,
            dataEmp,
            false,
            false
        );

        $('#OrganizationUnitId').append(itemEmployee);
    });


    $('#OrganizationUnitId').select2('open');

    select2Dropdown = $('.select2-results__options');

    let select2DropdownSearch = $('.select2-search__field');

    select2DropdownSearch.val(searchTerm);

    select2Dropdown.scrollTop(scrollTop);
}





document.addEventListener("DOMContentLoaded", function () {
    InitOrganizationId()
    InitOrganizationManagementId()
    //InitAllowedUsersSelect();

    const filtersContainer = document.querySelector(".restriction-filters");
    const toggleButton = document.getElementById("restrictionFiltersToggle");
    const summaryElement = document.getElementById("restrictionFiltersSummary");
    const clearButton = document.getElementById("restrictionFiltersClear");
    const addFilterButton = document.getElementById("restrictionFiltersAdd");

    const filterSelects = [
        {
            element: document.getElementById("OrganizationManagementId"),
            title: "مدیریت شعبه"
        },
        {
            element: document.getElementById("OrganizationId"),
            title: "شعبه"
        }
    ];

    function updateFiltersSummary() {
        if (!filterSelects || !Array.isArray(filterSelects)) return;

        const selectedItems = filterSelects
            .filter(item => {
                return item &&
                    item.element &&
                    item.element.value !== "" &&
                    item.element.selectedIndex >= 0 &&
                    item.element.options[item.element.selectedIndex];
            })
            .map(item => {
                const selectedOption = item.element.options[item.element.selectedIndex];
                const text = selectedOption ? selectedOption.text.trim() : "";
                return `${item.title}: ${text}`;
            });

        if (summaryElement) {
            if (selectedItems.length === 0) {
                summaryElement.textContent = "برای محدود کردن نتایج، فیلترها را انتخاب کنید";
                summaryElement.classList.remove("has-selection");
            } else {
                summaryElement.textContent = selectedItems.join("  |  ");
                summaryElement.classList.add("has-selection");
            }
        }
    }

    function clearFilters() {
        // ۱. خالی کردن آرایه‌های فیلترهای بالادستی
        selectedOrganizationManagementId = [];
        selectedOrganizationId = [];

        // ۲. ریست کردن متغیرهای صفحه‌بندی و جستجوی تمام دراپ‌دان‌ها
        pageOrganizationManagementId = 1;
        isLastPageOrganizationManagementId = false;
        searchTermOrganizationManagementId = '';

        pageAllowedOrganizationsId = 1;
        isLastPageAllowedOrganizationsId = false;
        searchTermAllowedOrganizationsId = '';

        // ۳. ریست کردن ظاهر و مقدار سه سلکت فیلتر
        filterSelects.forEach(item => {
            if (item.element) {
                $(item.element).val('').trigger('change.select2');
            }
        });

        // ۴. ریست کامل دراپ‌دان اصلی (AllowedOrganizationsId)
        $('#AllowedOrganizationsId').empty();
        $('#AllowedOrganizationsId').append(new Option('انتخاب نمایید...', '', true, true));
        $('#AllowedOrganizationsId').val('').trigger('change.select2');

        // ۵. به‌روزرسانی متن خلاصه بالای پنل
        updateFiltersSummary();

        // ۶. فراخوانی مجدد تابع برای بارگذاری داده‌های خام اولیه (بدون فیلتر parentId)
        //InitAllowedUsersSelect();

        //pageAllowedUserIds = 1;
        //isLastPageAllowedUserIds = false;
        //searchTermAllowedUserIds = '';

        //$('#AllowedUserIds').empty();
        //$('#AllowedUserIds').append(new Option('انتخاب نمایید...', '', true, true));
        //$('#AllowedUserIds').val('').trigger('change.select2');

        //InitAllowedUsersSelect()

        InitOrganizationManagementId()
        InitOrganizationId()

        checkAllOrganization()
    }


    toggleButton.addEventListener("click", function () {
        const isOpen = filtersContainer.classList.toggle("is-open");
        toggleButton.setAttribute("aria-expanded", isOpen.toString());
    });

    filterSelects.forEach(item => {
        if (item.element) {
            item.element.addEventListener("change", updateFiltersSummary);
        }
    });

    if (clearButton) {
        clearButton.addEventListener("click", function (e) {
            e.stopPropagation();
            clearFilters();
        });
    }

    if (addFilterButton) {
        addFilterButton.addEventListener("click", function (e) {
            e.stopPropagation();
            checkAllOrganization();
        });
    }

    updateFiltersSummary();
});


document.getElementById("UserSerachInput").addEventListener("keyup", function (event) {
    //selectedAllowedUsers = [];
    if (event.key === "Enter") {
        checkAllOrganization(event.target.value);
    }
});



var usersFilteredRecordCount;
let dataTableUsers;
let globalSearchValueUsers = '';

function checkAllOrganization(value) {
    globalSearchValueUsers = value;

    if (!dataTableUsers) {
        dataTableUsers = $("#kt_view_UserChoosen").DataTable({
            processing: true,
            serverSide: true,
            paging: true,
            searching: true,
            lengthChange: true,
            pageLength: 10,
            info: true,
            ajax: function (data, callback, settings) {
                const page = Math.ceil(settings._iDisplayStart / settings._iDisplayLength) + 1;
                const pageSize = settings._iDisplayLength;

                $.ajax({
                    type: "GET",
                    dataType: 'json',
                    url: '/Organizations/GetAllOrganizationsByFilter',
                    data: {
                        type: "User",
                        branchName: globalSearchValueUsers,
                        parentId: selectedOrganizationId.length ? selectedOrganizationId[0].organizationId : (selectedOrganizationManagementId.length ? selectedOrganizationManagementId[0].organizationId : ""),
                        parentType: selectedOrganizationId.length ? "Organization" : (selectedOrganizationManagementId.length ? "OrganizationManagement" : ""),
                        page,
                        pageSize
                    },
                    success: function (response) {
                        usersFilteredRecordCount = response.filteredRecordCount;

                        //selectedAllowedUsers = [];
                        callback({
                            draw: data.draw,
                            data: response.result || [],
                            recordsTotal: response.totalRecordCount,
                            recordsFiltered: response.filteredRecordCount
                        });

                        updateUsersTypeCheckboxes();
                    },
                    error: function (xhr, textStatus, errorThrown) {
                        console.error('AJAX Error: ', textStatus, errorThrown);
                        Swal.fire({
                            text: "خطا ! لطفا با ادمین سیستم تماس بگیرید",
                            icon: "warning",
                            buttonsStyling: false,
                            confirmButtonText: "بستن",
                            customClass: { confirmButton: "btn btn-confirmPage" },
                        });
                    }
                });
            },
            columns: [
                {
                    data: 'organizationId',
                    render: function (data, type, row) {
                        let checked = selectedAllowedUsers.includes(data) ? 'checked' : '';

                        return `
                            <div class="form-check form-check-sm form-check-custom form-check-solid px-5">
                                <input id="${data}" class="form-check-input selection-user-type" type="checkbox" value="1" ${checked} />
                            </div>`;
                    },
                    orderable: false
                },
                {
                    data: 'name',
                    render: function (data, type, row) {

                        return `
                            <div class="d-flex align-items-center">
                                <span class="svg-icon svg-icon-primary svg-icon-2hx me-3">
                                    <svg b-pdy6lt59wi="" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
                                        <path b-pdy6lt59wi="" d="M6.28548 15.0861C7.34369 13.1814 9.35142 12 11.5304 12H12.4696C14.6486 12 16.6563 13.1814 17.7145 15.0861L19.3493 18.0287C20.0899 19.3618 19.1259 21 17.601 21H6.39903C4.87406 21 3.91012 19.3618 4.65071 18.0287L6.28548 15.0861Z" fill="#77cf97"></path>
                                        <rect b-pdy6lt59wi="" opacity="0.3" x="8" y="3" width="8" height="8" rx="4" fill="#77cf97"></rect>
                                    </svg>
                                </span>
                                <span class="text-gray-800 text-hover-primary mb-1">${row.title}</span>
                            </div>`;
                    }
                },
                { data: 'organizationCode' }
            ],
            order: [[1, 'asc']],

            rowCallback: function (row, data) {
                if (data.activeVotePackage_Date) {
                    $(row).addClass('disabled-row');
                    $(row).find('.selection-user-type').prop('disabled', true);
                }
            }

        });

        $(document).off('change', '.selection-user-type').on('change', '.selection-user-type', function () {
            toggleSelectionUsersTypes(this, true);
        });

    } else {
        dataTableUsers.ajax.reload();
    }
}

function toggleSelectionUsersTypes(checkbox, isMultiSelect = false) {
    let organizationId = Number(checkbox.id);

    if (!isMultiSelect) {
        selectedAllowedUsers = checkbox.checked ? [organizationId] : [];
        document.querySelectorAll('.allowed-users-checkbox').forEach(cb => {
            if (cb !== checkbox) cb.checked = false;
        });
    } else {
        if (checkbox.checked) {
            if (!selectedAllowedUsers.includes(organizationId)) {
                selectedAllowedUsers.push(organizationId);
            }
        } else {
            selectedAllowedUsers = selectedAllowedUsers.filter(id => id !== organizationId);
        }
    }
}

function updateUsersTypeCheckboxes() {
    selectedAllowedUsers.forEach(organizationId => {
        let checkbox = document.getElementById(organizationId);

        if (checkbox) {
            checkbox.checked = true;
        }
    });
}

document.getElementById("UsersSelectAll").addEventListener("change", function () {
    selectAllUsersType(this);
});

let selectUsersAllCheckbox = document.getElementById("UsersSelectAll");

function selectAllUsersType(selectUsersAllCheckbox) {
    if (selectUsersAllCheckbox.checked) {
        selectedPersonnelCodes = [];
        $.ajax({
            type: "GET",
            dataType: 'json',
            url: '/Organizations/GetAllOrganizationsByFilter',
            data: {
                page: 1,
                pageSize: usersFilteredRecordCount,
                type: "User",
                parentId: selectedOrganizationId.length ? selectedOrganizationId[0].organizationId : '',
                parentType: selectedOrganizationId.length ? "Organization" : '',
            },
            success: function (response) {
                response.result.forEach(item => {
                    selectedAllowedUsers.push(item.userId);
                });

                updateUsersTypeCheckboxes();
            },
            error: function (jqXHR, textStatus, errorThrown) {
                console.error('Ajax Error: ', textStatus, errorThrown);
            }
        });
    } else {
        selectedAllowedUsers = [];
        let checkboxes = document.querySelectorAll('#kt_view_UserChoosen tbody .form-check-input:not(#UsersSelectAll)');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
        });
    }
}

checkAllOrganization()
$(document).ready(function () {
    $('#processTypeSearchInput').on('keyup', function () {
        checkAllOrganization(this.value);
    });
});




function createuservotepackage() {
    const userids = [...selectedAllowedUsers];
    const votePackageId = Number(VotePackageIdVal);

    if (isNaN(votePackageId)) {
        Swal.fire({
            text: "شناسه بسته رأی نامعتبر است",
            icon: "error",
            confirmButtonText: "بستن"
        });
        return;
    }

    const params = new URLSearchParams();

    userids.forEach(id => {
        params.append('UserIds', id);
    });

    params.append('VotePackageId', votePackageId);

    // Add antiforgery token
    const token = document.querySelector(
        'input[name="__RequestVerificationToken"]'
    )?.value;

    if (token) {
        params.append('__RequestVerificationToken', token);
    }

    $.ajax({
        type: "POST",
        url: "/User/CreateUserVotePackage",
        data: params.toString(),
        contentType: "application/x-www-form-urlencoded; charset=UTF-8",
        success: function (response) {
            stepper.goNext();
        },
        error: function (xhr, status, error) {
            Swal.fire({
                text: "خطا ! لطفا با ادمین سیستم تماس بگیرید",
                icon: "warning",
                buttonsStyling: false,
                confirmButtonText: "بستن",
                customClass: {
                    confirmButton: "btn btn-confirmPage"
                }
            });
        }
    });
}
