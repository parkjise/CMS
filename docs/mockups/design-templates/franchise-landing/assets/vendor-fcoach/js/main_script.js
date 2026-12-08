$(document).ready(function () {

const items_right = document.querySelectorAll('.coach_item');
let index_right = 0;

if (items_right.length > 1) {
    setInterval(() => {
        items_right[index_right].classList.remove('on');
        index_right = (index_right + 1) % items_right.length;
        items_right[index_right].classList.add('on');
    }, 3000);
}
    
    const items_left = document.querySelectorAll('.coach_item_left');
let index_left = 0;

if (items_left.length > 1) {
    setInterval(() => {
        items_left[index_left].classList.remove('on');
        index_left = (index_left + 1) % items_left.length;
        items_left[index_left].classList.add('on');
    }, 3000);
}


    
$('.form_select_check').each(function () {

    const $group     = $(this);
    const $items     = $group.find('.form_select_check_s');
    const $checkboxs = $group.find('.form_checkbox');
    const $valueBox  = $group.find('[class^="check_"]');

    $items.on('click', function () {

        const $currentCheckbox = $(this).find('.form_checkbox');
        const isChecked = !$currentCheckbox.prop('checked');

        // 전체 초기화
        $checkboxs.prop('checked', false);
        $items.find('.checkbox_h_div').css('opacity', '0');

        // 현재 항목만 활성화
        if (isChecked) {
            $currentCheckbox.prop('checked', true);
            $(this).find('.checkbox_h_div').css('opacity', '1');
        }

        // 값 설정
        if ($valueBox.length) {
            if ($checkboxs.eq(0).prop('checked')) {
                $valueBox.attr('data-value', '예');
            } else if ($checkboxs.eq(1).prop('checked')) {
                $valueBox.attr('data-value', '아니요');
            } else {
                $valueBox.attr('data-value', '없음');
            }

            console.log($valueBox.attr('data-value'));
        }
    });
});

/* ===============================
   개인정보 동의 체크박스
=============================== */

$('.form_check_box').on('click', function () {

    const $checkedImg = $(this).find('.form_checked_img_div');
    const isActive = $checkedImg.css('opacity') === '1';

    $checkedImg.css('opacity', isActive ? '0' : '1');
    $(this).attr('data-checked', isActive ? 'false' : 'true');
});


//    const items = document.querySelectorAll('.con07_div_04s');
//    let index = 0;
//
//    setInterval(() => {
//        items.forEach(item => item.classList.remove('is-active'));
//        items[index].classList.add('is-active');
//
//        index = (index + 1) % items.length;
//    }, 1500); // 1.5초마다 변경
//const items = document.querySelectorAll('.con07_div_04s');
//let index = 0;
//let interval = null;
//
//function startCon07Auto() {
//    if (interval) return; // 중복 방지
//
//    interval = setInterval(() => {
//        items.forEach(item => item.classList.remove('is-active'));
//        items[index].classList.add('is-active');
//
//        index = (index + 1) % items.length;
//    }, 1500);
//}


    
});

function numberWithCommas(n) {
    var parts=n.toString().split(".");
    return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

let js_displayHtml = gsap.matchMedia();
js_displayHtml.add("(min-width: 1024px)", () => {

    /* ===============================
        con02 슬라이드 로직
    =============================== */

    const boxes      = document.querySelectorAll(".con02_box");
    const rightBoxes = document.querySelectorAll(".con02_right_box");
    const track      = document.querySelector(".con02_box_track");
    const prevBtn    = document.querySelector(".con02_button_left");
    const nextBtn    = document.querySelector(".con02_button_right");

    if (!boxes.length) return;

    /* 슬라이드 계산 */
    const boxHeight = boxes[0].offsetHeight;
    const gap       = parseFloat(getComputedStyle(track).gap) || 0;
    const moveY     = boxHeight + gap;

    let currentIndex = 0; // 슬라이드 위치
    let activeIndex  = 0; // 실제 선택 인덱스
    
    function getVisibleCount() {
        return window.matchMedia("(max-width: 599px)").matches ? 1 : 2;
    }

    let visibleCount   = getVisibleCount();
    const maxSlideIndex  = boxes.length - visibleCount;
    const maxActiveIndex = boxes.length - 1;

    /* ===== 활성화 처리 ===== */
    function setActive(index) {

        /* 왼쪽 박스 초기화 */
        boxes.forEach(box => {
            box.classList.remove("active", "con02_selected");
        });

        /* 오른쪽 박스 초기화 */
        rightBoxes.forEach(box => {
            box.classList.remove("active");
        });

        /* 현재 선택 */
        if (boxes[index]) {
            boxes[index].classList.add("active", "con02_selected");
        }

        if (rightBoxes[index]) {
            rightBoxes[index].classList.add("active");
        }
    }

    /* ===== 박스 클릭 ===== */
    boxes.forEach((box, index) => {
        box.addEventListener("click", () => {

            activeIndex = index;

            /* 화면 밖 클릭 시 슬라이드 보정 */
            if (activeIndex > currentIndex + visibleCount - 1) {
                currentIndex = Math.min(
                    activeIndex - (visibleCount - 1),
                    maxSlideIndex
                );
            } else if (activeIndex < currentIndex) {
                currentIndex = activeIndex;
            }

            track.style.transform = `translateY(-${currentIndex * moveY}px)`;
            setActive(activeIndex);
        });
    });

    /* ===== 다음 버튼 ===== */
    nextBtn.addEventListener("click", () => {

        if (activeIndex < maxActiveIndex) {
            activeIndex++;
        }

        if (
            currentIndex < maxSlideIndex &&
            activeIndex > currentIndex + visibleCount - 1
        ) {
            currentIndex++;
            track.style.transform = `translateY(-${currentIndex * moveY}px)`;
        }

        setActive(activeIndex);
    });

    /* ===== 이전 버튼 ===== */
    prevBtn.addEventListener("click", () => {

        if (activeIndex > 0) {
            activeIndex--;
        }

        if (currentIndex > 0 && activeIndex < currentIndex) {
            currentIndex--;
            track.style.transform = `translateY(-${currentIndex * moveY}px)`;
        }

        setActive(activeIndex);
    });

    /* 초기 상태 */
    setActive(0);

//폼메일
$('.form_submit_div').on('click', function () {

    let isCheckedAll = true;

    $('[class^="check_"]').each(function () {
        if ($(this).attr('data-value') === '없음') {
            isCheckedAll = false;
            return false;
        }
    });

    if (!isCheckedAll) {
        alert('모든 문항에 대해 예 또는 아니요를 선택해주세요.');
        return;
    }

    if ($('#name').val().trim() === '') {
        alert('성함을 입력해주세요.');
        return;
    }

    if ($('#tel').val().trim() === '') {
        alert('휴대전화를 입력해주세요.');
        return;
    }

    if ($('.form_check_box .form_checked_img_div').css('opacity') !== '1') {
        alert('개인정보취급방침 동의란을 확인해주세요.');
        return;
    }

    const checkValues = {};
    $('[class^="check_"]').each(function (index) {
        checkValues['check_0' + (index + 1)] = $(this).attr('data-value');
    });

    $('.form_submit_div').css('pointer-events', 'none');

    $.ajax({
        url: "/bbs/mail.php",
        type: "post",
        data: {
            name: $('#name').val(),
            tel1: $('#tel').val(),
            ...checkValues
        }
    }).done(function () {
        alert("문의양식이 전송 되었습니다.");

        if (typeof(wcs) != "undefined") {
            if(window.wcs){
                if(!wcs_add) var wcs_add = {};
                wcs_add["wa"] = "18b7989255c4";
                var _conv = {};
                _conv.type = 'lead';
                wcs.trans(_conv);
            }
        }

        $('#name').val('');
        $('#tel').val('');
        $('[class^="check_"]').attr('data-value', '없음');
        $('.checkbox_h_div').css('opacity', '0');
        $('.form_submit_div').css('pointer-events', 'all');
    });
});
//폼메일 끝

});
js_displayHtml.add("(max-width: 599px)", () => {

//폼메일
$('.form_submit_div').on('click', function () {

    let isCheckedAll = true;

$('[class^="check_"]').each(function () {

    if ($(this).attr('data-value') === '없음') {
        $(this).attr('data-value', '아니요'); // 없음인 것만 변경
        isCheckedAll = false;
    }

});

//    if (!isCheckedAll) {
//        alert('모든 문항에 대해 예 또는 아니요를 선택해주세요.');
//        return;
//    }

    if ($('#name').val().trim() === '') {
        alert('성함을 입력해주세요.');
        return;
    }

    if ($('#tel').val().trim() === '') {
        alert('휴대전화를 입력해주세요.');
        return;
    }

    if ($('.form_check_box .form_checked_img_div').css('opacity') !== '1') {
        alert('개인정보취급방침 동의란을 확인해주세요.');
        return;
    }

    const checkValues = {};
    $('[class^="check_"]').each(function (index) {
        checkValues['check_0' + (index + 1)] = $(this).attr('data-value');
    });

    $('.form_submit_div').css('pointer-events', 'none');

    $.ajax({
        url: "/bbs/mail.php",
        type: "post",
        data: {
            name: $('#name').val(),
            tel1: $('#tel').val(),
            ...checkValues
        }
    }).done(function () {
        alert("문의양식이 전송 되었습니다.");

        if (typeof(wcs) != "undefined") {
            if(window.wcs){
                if(!wcs_add) var wcs_add = {};
                wcs_add["wa"] = "18b7989255c4";
                var _conv = {};
                _conv.type = 'lead';
                wcs.trans(_conv);
            }
        }

        $('#name').val('');
        $('#tel').val('');
        $('[class^="check_"]').attr('data-value', '없음');
        $('.checkbox_h_div').css('opacity', '0');
        $('.form_submit_div').css('pointer-events', 'all');
    });
});
//폼메일 끝
        /* ===============================
        con02 슬라이드 로직
    =============================== */

    const boxes      = document.querySelectorAll(".con02_box");
    const rightBoxes = document.querySelectorAll(".con02_right_box");
    const track      = document.querySelector(".con02_box_track");
    const prevBtn    = document.querySelector(".con02_button_left");
    const nextBtn    = document.querySelector(".con02_button_right");

    if (!boxes.length) return;

    /* 슬라이드 계산 */
    const boxHeight = boxes[0].offsetHeight;
    const gap       = parseFloat(getComputedStyle(track).gap) || 0;
    const moveY     = boxHeight + gap;

    let currentIndex = 0; // 슬라이드 위치
    let activeIndex  = 0; // 실제 선택 인덱스
    
    function getVisibleCount() {
        return window.matchMedia("(max-width: 599px)").matches ? 1 : 2;
    }

    let visibleCount   = getVisibleCount();
    const maxSlideIndex  = boxes.length - visibleCount;
    const maxActiveIndex = boxes.length - 1;

    /* ===== 활성화 처리 ===== */
    function setActive(index) {

        /* 왼쪽 박스 초기화 */
        boxes.forEach(box => {
            box.classList.remove("active", "con02_selected");
        });

        /* 오른쪽 박스 초기화 */
        rightBoxes.forEach(box => {
            box.classList.remove("active");
        });

        /* 현재 선택 */
        if (boxes[index]) {
            boxes[index].classList.add("active", "con02_selected");
        }

        if (rightBoxes[index]) {
            rightBoxes[index].classList.add("active");
        }
    }

    /* ===== 박스 클릭 ===== */
    boxes.forEach((box, index) => {
        box.addEventListener("click", () => {

            activeIndex = index;

            /* 화면 밖 클릭 시 슬라이드 보정 */
            if (activeIndex > currentIndex + visibleCount - 1) {
                currentIndex = Math.min(
                    activeIndex - (visibleCount - 1),
                    maxSlideIndex
                );
            } else if (activeIndex < currentIndex) {
                currentIndex = activeIndex;
            }

            track.style.transform = `translateY(-${currentIndex * moveY}px)`;
            setActive(activeIndex);
        });
    });

    /* ===== 다음 버튼 ===== */
    nextBtn.addEventListener("click", () => {

        if (activeIndex < maxActiveIndex) {
            activeIndex++;
        }

        if (
            currentIndex < maxSlideIndex &&
            activeIndex > currentIndex + visibleCount - 1
        ) {
            currentIndex++;
            track.style.transform = `translateY(-${currentIndex * moveY}px)`;
        }

        setActive(activeIndex);
    });

    /* ===== 이전 버튼 ===== */
    prevBtn.addEventListener("click", () => {

        if (activeIndex > 0) {
            activeIndex--;
        }

        if (currentIndex > 0 && activeIndex < currentIndex) {
            currentIndex--;
            track.style.transform = `translateY(-${currentIndex * moveY}px)`;
        }

        setActive(activeIndex);
    });

    /* 초기 상태 */
    setActive(0);

});
const con01_swiper = new Swiper('.con01_swiper', {
    slidesPerView: 3,
    spaceBetween:10,
    slidesPerGroup: 1,
    loop: true,
    speed: 1000,
    autoplay: {
        delay: 2500,
        disableOnInteraction: false,
    },
    breakpoints: {
        1024: {
            slidesPerView: 7,
            spaceBetween: 100
        },
        600: {
            slidesPerView: 5,
            spaceBetween: 20
        },
    },
    navigation: {
        prevEl: '.con01-button-prev',
        nextEl: '.con01-button-next',
    },
});
const con02_swiper_y = new Swiper('.con02_swiper_y', {
    direction: 'vertical',
    effect: 'slide',
    spaceBetween: 10,
    slidesPerView: 1,
    allowTouchMove: false,
    loop: true,
    speed: 1500,
    // autoplay: {
    //     delay: 0,
    //     disableOnInteraction: false,
    // },
    loopAdditionalSlides: 1,
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 10
        },
        600: {
            slidesPerView: 2,
            spaceBetween: 10
        },
    },
    navigation: {
        nextEl: '.con02-button-prev_y',
        prevEl: '.con02-button-next_y',
    },
});
const con03_swiper = new Swiper('.con03_swiper', {
    slidesPerView: 2,
    spaceBetween:10,
    slidesPerGroup: 1,
    loop: true,
    speed: 5000,
    // autoplay: {
    //     delay: 0,
    //     disableOnInteraction: false,
    // },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 0
        },
        600: {
            slidesPerView: 5,
            spaceBetween: 20
        },
    },
    navigation: {
        prevEl: '.con03-button-prev',
        nextEl: '.con03-button-next',
    },
});
const con06_swiper = new Swiper('.con06_swiper', {
    slidesPerView: 1,
    spaceBetween:10,
    slidesPerGroup: 1,
    loop: true,
    speed: 1000,
    autoplay: {
        delay: 2500,
        disableOnInteraction: false,
    },
    breakpoints: {
        1024: {
            slidesPerView: 5,
            spaceBetween: 50
        },
        600: {
            slidesPerView: 5,
            spaceBetween: 20
        },
    },
    navigation: {
        prevEl: '.con03-button-prev',
        nextEl: '.con03-button-next',
    },
});
const main_swiper_m = new Swiper('.main_swiper_m', {
    slidesPerView: 1,
    spaceBetween:0,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
    autoplay: {
        delay: 2500,
        disableOnInteraction: false,
    },
    breakpoints: {
        1024: {
            slidesPerView: 5,
            spaceBetween: 50
        },
        600: {
            slidesPerView: 5,
            spaceBetween: 20
        },
    },
    navigation: {
        prevEl: '.main-button-prev_m',
        nextEl: '.main-button-next_m',
    },
});
const con08_swiper_y = new Swiper('.con08_swiper_y', {
    direction: 'vertical',
    effect: 'slide',
    spaceBetween: 1,
    slidesPerView: 2,
    allowTouchMove: false,
    loop: true,
    speed: 1500,
     autoplay: {
         delay: 2500,
         disableOnInteraction: false,
     },
    loopAdditionalSlides: 1,
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 10
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        nextEl: '.con08-button-prev_y',
        prevEl: '.con08-button-next_y',
    },
});
const con08_swiper_y2 = new Swiper('.con08_swiper_y2', {
    direction: 'vertical',
    effect: 'slide',
    spaceBetween: 1,
    slidesPerView: 1,
    allowTouchMove: false,
    loop: true,
    speed: 1500,
     autoplay: {
         delay: 2500,
         disableOnInteraction: false,
         reverseDirection: true,
     },
    loopAdditionalSlides: 1,
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 10
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        nextEl: '.con08-button-next_y',
        prevEl: '.con08-button-prev_y',
    },
});
const con09_swiper = new Swiper('.con09_swiper', {
    slidesPerView: 1,
    spaceBetween:10,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
     autoplay: {
         delay: 2500,
         disableOnInteraction: false,
     },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con09-button-prev',
        nextEl: '.con09-button-next',
    },
});
const con08_swiper_m = new Swiper('.con08_swiper_m', {
    slidesPerView: 1,
    spaceBetween:10,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
//    autoplay: {
//        delay: 3500,
//        disableOnInteraction: false,
//    },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con08-button-prev_y',
        nextEl: '.con08-button-next_y',
    },
});
const con05_swiper_m_01 = new Swiper('.con05_swiper_m_01', {
    slidesPerView: 1,
    spaceBetween:0,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
    autoplay: {
        delay: 2500,
        disableOnInteraction: false,
    },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con05-button-prev_m',
        nextEl: '.con05-button-next_m',
    },
});
const con05_swiper_m_renew = new Swiper('.con05_swiper_m_renew', {
    slidesPerView: 1,
    spaceBetween: 0,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
    // autoplay: {
    //     delay: 2500,
    //     disableOnInteraction: false,
    // },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con05-button-prev_m_renew',
        nextEl: '.con05-button-next_m_renew',
    },
});
const con05_swiper_m_02 = new Swiper('.con05_swiper_m_02', {
    slidesPerView: 1,
    spaceBetween:0,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
    autoplay: {
        delay: 2500,
        disableOnInteraction: false,
    },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con05-button-prev_m2',
        nextEl: '.con05-button-next_m2',
    },
});
const con04_swiper_m = new Swiper('.con04_swiper_m', {
    slidesPerView: 1,
    spaceBetween:0,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
    autoplay: {
        delay: 2500,
        disableOnInteraction: false,
    },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con04-button-prev_m',
        nextEl: '.con04-button-next_m',
    },
});
const con02_swiper_m = new Swiper('.con02_swiper_m', {
    slidesPerView: 1,
    spaceBetween:0,
    slidesPerGroup: 1,
    loop: true,
    speed: 1500,
     autoplay: {
         delay: 2500,
         disableOnInteraction: false,
     },
    breakpoints: {
        1024: {
            slidesPerView: 3,
            spaceBetween: 40
        },
        600: {
            slidesPerView: 3,
            spaceBetween: 10
        },
    },
    navigation: {
        prevEl: '.con02_button_left',
        nextEl: '.con02_button_right',
    },
});


//개인정보처리 방침//
 var elements = document.getElementsByClassName("form_agree_text");
 var modal = document.getElementById("modal");

 for (var i = 0; i < elements.length; i++) {
     elements[i].addEventListener("click", function() {
         event.preventDefault();
         modal.style.display = "block";
     });
 }

 var closeButton = document.getElementsByClassName("close")[0];

 closeButton.addEventListener("click", function() {
     modal.style.display = "none";
 });

 window.addEventListener("click", function(event) {
     if (event.target == modal) {
         modal.style.display = "none";
     }
 });
//개인정보처리 방침//


const ImgResize = async () => {
    // const allImg = document.querySelectorAll("img:not([data-resized])");
    
    const allImg = document.querySelectorAll(".img--fix img");
    const allImgArr = Array.from(allImg);
    if (allImgArr.length === 0) return;

    // 1. 모든 이미지의 처리를 담은 Promise 배열 생성
    const resizePromises = allImgArr.map((img) => {
        return new Promise((resolve) => {
            if (img.dataset.resized) return resolve();
            if (img.getAttribute("width") || img.style.width) {
                img.dataset.resized = "true";
                return resolve();
            }

            const resize = () => {
                if (img.naturalWidth !== 0) {
                    const originW = img.naturalWidth;
                    img.style.cssText = `width:${originW / 10}rem; flex-shrink:0;`;

                    const parentDiv = img.parentElement;
                    if (!parentDiv.classList.contains("flex") && !parentDiv.classList.contains("flex-cc")) {
                        parentDiv.classList.add("flex-cc");
                    }
                    img.dataset.resized = "true";
                }
                resolve(); // 성공/실패 여부와 상관없이 해결됨을 알림
            };

            if (img.complete) resize();
            else {
                img.onload = resize;
                img.onerror = resolve; // 에러 발생 시에도 멈추지 않게 함
            }
        });
    });

    // 2. 모든 이미지 처리가 끝날 때까지 대기
    await Promise.all(resizePromises);

    // 3. 완료 후 리프레시 실행
    ScrollTrigger.refresh();

    // 4. 완료 알림 (gsap.js의 matter.js 등 후속 처리용)
    window.__imgResizeDone = true;
    window.dispatchEvent(new CustomEvent("imgResizeDone"));
};



document.addEventListener("DOMContentLoaded", () => {
    ImgResize();
});




