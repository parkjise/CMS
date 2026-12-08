document.addEventListener("DOMContentLoaded", function () {
    const images = document.querySelectorAll("img");

    const promises = Array.from(images).map((img) => {
        return new Promise((resolve) => {
            if (img.complete) {
                resolve(); // 이미지가 이미 로드된 경우
            } else {
                img.addEventListener("load", resolve);
                img.addEventListener("error", resolve); // 오류도 로딩 완료로 처리
            }
        });
    });

    Promise.all(promises).then(() => {
        // 모든 이미지 로드 후 실행
        $(document).ready(function () {
            let gsap_displayHtml = gsap.matchMedia();

            gsap_displayHtml.add("(min-width: 1024px)", () => {
                const items = document.querySelectorAll(".con07_div_04s");
                let index = 0;
                let interval = null;

                function activateItem() {
                    items.forEach((item) => item.classList.remove("is-active"));
                    items[index].classList.add("is-active");

                    index = (index + 1) % items.length;
                }

                function startCon07Auto() {
                    if (interval) return; // 중복 방지

                    // ⭐ 실행 시점 즉시 적용
                    activateItem();

                    interval = setInterval(() => {
                        activateItem();
                    }, 1500);
                }

                gsap.registerPlugin(ScrollTrigger);

                /* ===============================
                renew 섹션 애니메이션
                ================================ */
                const tc_renew_main = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__main",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_main
                    .from(".renew__main .r_main_01", { yPercent: 30, opacity: 0, duration: 1, ease: "power2.out" })
                    .from(".renew__main h4", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.2")
                    .from(".renew__main h2", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.15")
                    .from(".renew__main .button--wrap", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.2");

                /* renew con01 - 저울 균형 잡기 애니메이션
                   이미지/마크업 원본이 이미 좌측 기울어진 상태(저울 막대 ~-4.8°, head--left 아래, head--right 위).
                   수평 settle = rotation 4.8 + head--left -3rem / head--right 3rem 보정 */
                gsap.set(".renew__con01 .r_con01_02", { rotation: 0, transformOrigin: "50% 50%" });
                gsap.set(".renew__con01 .head--left",  { y: 0 });
                gsap.set(".renew__con01 .head--right", { y: 0 });
                gsap.set(
                    ".renew__con01 .r_con01_08, .renew__con01 .r_con01_09, .renew__con01 .r_con01_10, .renew__con01 .r_con01_11, .renew__con01 .r_con01_12",
                    { scale: 1, opacity: 1, transformOrigin: "50% 50%" }
                );
                gsap.set(".renew__con01 .r_con01_13", { scale: 0.7, opacity: 1, y: "2rem", transformOrigin: "50% 100%" });
                gsap.set(".renew__con01 .r_con01_14", { opacity: 0.25 });
                gsap.set(".renew__con01 .r_con01_05", { opacity: 0.3,  filter: "brightness(0.7)" });

                const tc_renew_con01 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con01",
                        start: "top 60%",
                        toggleActions: "play none none none",
                    },
                });
                // 좌측 구슬 5개: 축소되면서 사진처럼 피라미드 배치로 모임 (빈 공간 메움)
                // 상단행 2개(09, 10), 하단행 3개(11, 12, 08) — 각자 자기 자리에서 중앙으로 끌어당김
                const leftBeadShrink = { scale: 0.8, duration: 1.4, ease: "power2.inOut" };

                tc_renew_con01
                    .from(".renew__con01 .con01__title", { yPercent: 30, opacity: 0, duration: 0.9, ease: "power2.out" })
                    .to(".renew__con01 .r_con01_14", { opacity: 1, duration: 0.9, ease: "power2.out" }, "<0.3")
                    .to(".renew__con01 .r_con01_09", { ...leftBeadShrink, x: "1rem",    y: "1.5rem" }, "<0.2")
                    .to(".renew__con01 .r_con01_10", { ...leftBeadShrink, x: "-0.3rem", y: "1.8rem" }, "<")
                    .to(".renew__con01 .r_con01_11", { ...leftBeadShrink, x: "1.2rem",  y: "0rem"   }, "<")
                    .to(".renew__con01 .r_con01_12", { ...leftBeadShrink, x: "0rem",    y: "-0.5rem" }, "<")
                    .to(".renew__con01 .r_con01_08", { ...leftBeadShrink, x: "-1.8rem", y: "1.5rem" }, "<")
                    .to(".renew__con01 .r_con01_13", { scale: 1, y: 0, duration: 1.4, ease: "back.out(1.2)" }, "<")
                    .to(".renew__con01 .r_con01_05", { opacity: 1, filter: "brightness(1)", duration: 1.6, ease: "power1.inOut" }, "<")
                    .to(".renew__con01 .r_con01_02",   { rotation: 4.8, duration: 1.4, ease: "power2.inOut" }, "<")
                    .to(".renew__con01 .head--left",   { y: "-3rem",    duration: 1.4, ease: "power2.inOut" }, "<")
                    .to(".renew__con01 .head--right",  { y: "3rem",     duration: 1.4, ease: "power2.inOut" }, "<")
                    .from(".renew__con01 .r_con01_16", { yPercent: 50, opacity: 0, duration: 0.9, ease: "power2.out" }, ">+0.2");

                const tc_renew_con02 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con02",
                        start: "top 70%",
                        toggleActions: "play none none none",
                    },
                });
                // con02__title <br> 기준 라인 스플릿
                const con02Title = document.querySelector(".renew__con02 .con02__title");
                if (con02Title && !con02Title.dataset.splitDone) {
                    const lines = con02Title.innerHTML.split(/<br\s*\/?>/i);
                    con02Title.innerHTML = lines
                        .map((line) => `<span class="split-line" style="display:block;overflow:hidden;"><span class="split-line__inner" style="display:inline-block;">${line.trim()}</span></span>`)
                        .join("");
                    con02Title.dataset.splitDone = "1";
                }

                tc_renew_con02
                    .from(".renew__con02 .con02__title .split-line__inner", { y: "2vw", opacity: 0, duration: 0.7, stagger: 0.15, ease: "power2.out" })
                    .from(".renew__con02 .base__table", { xPercent: -12, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.3")
                    .from(".renew__con02 .highlight__table", { xPercent: 12, opacity: 0, duration: 0.8, ease: "power2.out" }, "<")
                    .from(".renew__con02 .table__body .body__column", { yPercent: 40, opacity: 0, duration: 0.5, ease: "power2.out", stagger: 0.1 }, "<.3")
                    .from(".renew__con02 .table__deco", { opacity: 0, duration: 0.6, ease: "power2.out" }, "<.5")
                    .from(".renew__con02 .star--wrap > div", {
                        yPercent: 100,
                        opacity: 0,
                        duration: 0.6,
                        ease: "power2.out",
                        stagger: 0.2,
                        onComplete: () => {
                            document.querySelectorAll(".renew__con02 .star--wrap > div").forEach((el) => {
                                el.classList.add("is-floating");
                            });
                        },
                    }, "<.2");

                const tc_renew_con03 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con03",
                        start: "top 70%",
                        toggleActions: "play none none none",
                    },
                });
                // 채팅창 스타일: 말풍선 순차 등장 (왼→오→왼→오...)
                tc_renew_con03
                    .from(".renew__con03 .bubble--wrap > div", {
                        opacity: 0,
                        scale: 0.85,
                        x: (i, target) => (target.classList.contains("bubble--left") ? -30 : 30),
                        y: 20,
                        duration: 0.7,
                        stagger: 0.4,
                        ease: "back.out(1.4)",
                        transformOrigin: (i, target) =>
                            target.classList.contains("bubble--left") ? "0% 100%" : "100% 100%",
                    });

                /* renew con03 - bottom--wrap 진입 애니메이션 */
                gsap.set(".renew__con03 .bottom--wrap .text__wrap", { clipPath: "inset(0% 0% 0% 0%)" });

                const tc_renew_con03_bottom = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con03 .bottom--wrap",
                        start: "top 80%",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_con03_bottom
                    .from(".renew__con03 .bottom--wrap .r_con03_07", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .from(".renew__con03 .bottom--wrap .text__wrap", { clipPath: "inset(0% 50% 0% 50%)", duration: 0.9, ease: "power2.out" }, "<50%")
                    .from(".renew__con03 .bottom--wrap .r_con03_09", { xPercent: 300, opacity: 0, duration: 0.9, ease: "power2.out" }, "<")
                    .from(".renew__con03 .bottom--wrap .r_con03_09_r", { xPercent: -300, opacity: 0, duration: 0.9, ease: "power2.out" }, "<");

                const tc_renew_con04 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con04",
                        start: "top 70%",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_con04
                    .from(".renew__con04 h2", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .from(".renew__con04 .card__wrap > div", { yPercent: 50, opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.2 }, "<.3")
                    .from(".renew__con04 .con04__bottom--text", { yPercent: 30, opacity: 0, duration: 0.6, ease: "power2.out" }, "<.5");

                const tc_renew_con05 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con05",
                        start: "top 70%",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_con05
                    .from(".renew__con05 > .con05__container > h2", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .from(".renew__con05 .con05__text--wrap h3", { xPercent: -12, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.3")
                    .from(".renew__con05 .img--wrap > div", { xPercent: 12, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.15 }, "<")
                    .from(".renew__con05 .card--wrap > li", { yPercent: 50, opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.15 }, "<.4");

                const mainTimeline = gsap.timeline({
                    defaults: { duration: 1 },
                    scrollTrigger: {
                        trigger: ".con05", // 애니메이션 시작 지점
                        start: "20%", // 섹션 상단이 브라우저 상단에 닿을 때
                        end: "+=3000", // 스크롤 길이를 조절하여 속도 제어
                        pin: true, // 스크롤 동안 섹션 고정
                        scrub: 1, // 스크롤 속도에 맞춰 애니메이션 진행
                        markers: false, // 테스트 시 true로 변경하여 가이드라인 확인 가능
                    },
                });

                // Step 1: 초기 상태 (con05_text_01 활성화 상태에서 시작)

                const con05cards = document.querySelectorAll(".con05_absol > div");
                const cardMargin = parseFloat(window.getComputedStyle(con05cards[0]).marginBottom);

                // Step 2: 두 번째 단계로 전환 (Text 02 등장, Text 01 퇴장, 위치 이동)
                mainTimeline
                    .to(".con05_text_01", { display: "none", opacity: 0, duration: 1 })
                    .to(".con05_text_02", { display: "flex", opacity: 1, duration: 1 }, "<") // "<"는 이전 애니메이션과 동시에 시작
                    .to(".con05_absol", { top: () => con05cards[0].getBoundingClientRect().height * -1, duration: 1 }, "<");

                // Step 3: 세 번째 단계로 전환 (Text 03 등장, Text 02 퇴장, 위치 이동)
                mainTimeline
                    .to(".con05_text_02", { display: "none", opacity: 0, duration: 1 }, "+=0.5") // 약간의 간격 후 실행
                    .to(".con05_text_03", { display: "flex", opacity: 1, duration: 1 }, "<")
                    .to(
                        ".con05_absol",
                        {
                            top: () => {
                                let deltaY = 0;
                                con05cards.forEach((el, idx) => {
                                    if (idx < 2) {
                                        deltaY += el.getBoundingClientRect().height;
                                    }
                                });
                                deltaY += cardMargin;
                                return deltaY * -1;
                            },
                            duration: 1,
                        },
                        "<",
                    );

                mainTimeline
                    .to(
                        ".con05_absol",
                        {
                            top: () => {
                                let deltaY = 0;
                                con05cards.forEach((el, idx) => {
                                    if (idx < 3) {
                                        deltaY += el.getBoundingClientRect().height;
                                    }
                                });
                                deltaY += cardMargin * 2;
                                return deltaY * -1;
                            },
                        },
                        "+=.5",
                    )
                    .from(
                        ".con05_29_div",
                        {
                            opacity: 1,
                            duration: 1,
                            scale: 1,
                            clipPath: "inset(0% 100% 0% 0%)",
                            ease: "sine.inOut",
                        },
                        "< 10%",
                    )
                    .to(".con05_text_03", { display: "none", opacity: 0 }, "<")
                    .to(".con05_text_04", { display: "flex", opacity: 1 }, "<");

                gsap.registerPlugin(Flip, ScrollTrigger);

                const container = document.querySelector(".con04_bottom");
                const countTargets = document.querySelectorAll(".con04_bottom_s_03 p");

                /* ===============================
                1. 숫자 카운트 애니메이션
                ================================ */
                function runCountAnimation(onComplete) {
                    let tl = gsap.timeline({
                        onComplete: onComplete,
                    });

                    countTargets.forEach((el) => {
                        const finalValue = Number(el.innerText.replace(/,/g, ""));
                        el.innerText = "0";

                        tl.to(
                            el,
                            {
                                innerText: finalValue,
                                duration: 1.5,
                                ease: "power1.out",
                                snap: { innerText: 1 },
                                onUpdate() {
                                    el.innerText = Math.floor(el.innerText).toLocaleString();
                                },
                            },
                            "<",
                        ); // 모든 카운트 동시 실행
                    });

                    return tl;
                }

                /* ===============================
                2. Flip 재정렬 함수
                ================================ */
                function reorderWithFlip() {
                    const rows = Array.from(container.querySelectorAll(".con04_bottom_s"));
                    const state = Flip.getState(rows);

                    rows.forEach((row, i) => {
                        let offset = 0;

                        if (row.classList.contains("two_down")) offset = 2;
                        if (row.classList.contains("two_up")) offset = -2;
                        if (row.classList.contains("one_up")) offset = -1;

                        if (!offset) return;

                        const target = rows[i + offset];
                        if (!target) return;

                        if (offset > 0) {
                            container.insertBefore(row, target.nextSibling);
                        } else {
                            container.insertBefore(row, target);
                        }
                    });

                    Flip.from(state, {
                        duration: 3,
                        ease: "power2.out",
                        stagger: 0.03,
                    });
                }

                /* ===============================
                3. ScrollTrigger 실행 순서
                (카운트 → Flip)
                ================================ */
                ScrollTrigger.create({
                    trigger: ".con04_bottom",
                    start: "top 80%",
                    once: true,
                    onEnter: () => {
                        runCountAnimation(() => {
                            reorderWithFlip();
                        });
                    },
                });

                // let typeSplit_main_01 = new SplitType('.main_01_s > p', {
                //   types: 'chars',
                //   tagName: 'span'
                // })

                //     const tc_01 = gsap.timeline({
                //         scrollTrigger: {
                //             trigger: ".main",
                //             toggleActions: "play none none none",
                //         },
                //     })
                //     tc_01.from(".main_02_div", {
                //       opacity: 0.3,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       onComplete: function() {
                //         document.querySelectorAll(".main_02_div").forEach(function(img) {
                //             img.classList.add("animate-blk");
                //         });
                //     }
                //   }, '< 30%')

                //                .from(".main_04_img_div", {
                //              xPercent: -50,
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'power4.out',
                //          }, '< 30%').from(".main_text_01", {
                //              xPercent: -50,
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'power4.out',
                //          }, '<').from(".main_05_img_div", {
                //              xPercent: 50,
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'power4.out',
                //          }, '<').from(".main_text_02", {
                //              xPercent: 50,
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'power4.out',
                //          }, '<').from(".main_01_s > p .char", {
                //              opacity: 0.3,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //              stagger: 0.05,
                //          }, '< 30%').from(".main_01_div", {
                //              opacity: 0.3,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_02_div", {
                //              opacity: 0.3,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //              onComplete: function() {
                //                document.querySelectorAll(".main_02_div").forEach(function(img) {
                //                    img.classList.add("animate-blk");
                //                });
                //            }
                //          }, '< 30%').from(".main_03_box", {
                //              scale: 0,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_03_box > p", {
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_04_box", {
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_05_s", {
                //              yPercent: 50,
                //              opacity: 0,
                //              duration: 1,
                //              stagger: 0.2,
                //              ease: 'power4.out',
                //          }, '< 30%')

                //   let typeSplit_con01_01 = new SplitType('.con01_text_rltv1 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })
                //   let typeSplit_con01_02 = new SplitType('.con01_text_rltv2 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })

                //   const tc_02 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con01_div_02",
                //           toggleActions: "play none none none",
                //       },
                //   })
                //   tc_02.from(".con01_left_line", {
                //       opacity: 1,
                //       duration: 0.5,
                //       scale: 1,
                //       clipPath: "inset(0% 100% 0% 0%)",
                //       ease: "sine.inOut",
                //   }, '< 30%').from(".con01_right_line", {
                //       opacity: 1,
                //       duration: 0.5,
                //       scale: 1,
                //       clipPath: "inset(0% 0% 0% 100%)",
                //       ease: "sine.inOut",
                //   }, '<').from(".con01_text_rltv1 > p", {
                //       opacity: 0,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //       stagger: 0.2,
                //   }, '< 30%').from(".con01_text_rltv2 > p", {
                //       opacity: 0,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //       stagger: 0.2,
                //   }, '< 30%').to(".con01_text_rltv1 ", {
                //       scale: 1,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '< 100%').to(".con01_text_rltv2 ", {
                //       scale: 1,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '<').from(".con01_left_text", {
                //       xPercent: 25,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '<').from(".con01_right_text", {
                //       xPercent: -25,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '<').from(".con01_01_div", {
                //       opacity: 0,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con01_absol > p", {
                //       opacity: 0,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //       stagger: 0.05,
                //   }, '< 70%').from(".con01_absol > p", {
                //       yPercent: -350,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '< 70%').from(".con01_02_div", {
                //       opacity: 0,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con01_swiper", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 0.5,
                //       ease: 'sine.inOut',
                //   }, '< 30%')

                //   const tc_02_02 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con02_content",
                //         toggleActions: "play none none none",
                //     },
                // })
                // tc_02_02.from(".con01_div_03_s_01", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con01_div_03_s_02", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con01_div_04_box", {
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%')

                //   const tc_03 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con02_mid",
                //           toggleActions: "play none none none",
                //       },
                //   })
                //   tc_03.from(".con02_div_01 > div", {
                //     yPercent: 50,
                //     opacity: 0,
                //     duration: 1,
                //     ease: 'sine.inOut',
                //     stagger: 0.5,
                //   }, '< 30%').from(".con02_div_02", {
                //     yPercent: 50,
                //     opacity: 0,
                //     duration: 1,
                //     ease: 'sine.inOut',
                //   }, '< 60%').from(".con02_left_div > div", {
                //     opacity: 0,
                //     duration: 1,
                //     ease: 'sine.inOut',
                //     stagger: 0.5,
                //   }, '< 30%').from(".con02_right_div", {
                //     opacity: 0,
                //     duration: 1,
                //     ease: 'sine.inOut',
                //   }, '<')

                //   let typeSplit_con03_01 = new SplitType('.con03_left_01 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })
                //   let typeSplit_con03_02 = new SplitType('.con03_left_02 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })

                //   const tc_04 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con03_div_02",
                //           toggleActions: "play none none none",
                //       },
                //   })
                //   tc_04.from(".con03_left_01 > p .char", {
                //       opacity: 0.3,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.02,
                //   }, '< 30%').from(".con03_left_02 > p .char", {
                //       opacity: 0.3,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.02,
                //   }, '< 30%').from(".con03_02_div", {
                //       scale: 0.3,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.02,
                //   }, '<').from(".con03_03_div", {
                //       scale: 0.3,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.02,
                //   }, '<').from(".con03_01_div", {
                //       scale: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.02,
                //   }, '< 50%').from(".con03_04_div", {
                //       opacity: 0,
                //       duration: 2,
                //       ease: 'sine.inOut',
                //   }, '< 100%').to(".con03_left_01 > p:nth-of-type(3)", {
                //       color: "#2242c7",
                //       duration: 2,
                //       ease: 'sine.inOut',
                //   }, '<')

                //   const tc_05 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con03_div_02",
                //           toggleActions: "play none none none",
                //       },
                //   })
                //   tc_05.from(".con03_div_02 > div", {
                //       xPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.2,
                //   }, '< 30%').from(".con03_div_03", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%')

                var counter01 = { var: 0 };
                var ta01 = document.getElementById("con04_ct");

                var targetText = document.querySelector(".con04_target_num").innerText;
                var targetNumber = Number(targetText.replace(/,/g, ""));

                const tc_06 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con04_div_04",
                        toggleActions: "play none none none",
                    },
                });
                tc_06
                    .from(
                        ".con04_div_01",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con04_div_02",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con04_div_03",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .to(
                        counter01,
                        {
                            var: targetNumber,
                            duration: 1.5,
                            opacity: 0,
                            ease: "circ.out",
                            onUpdate: function () {
                                ta01.innerHTML = numberWithCommas(Math.ceil(counter01.var));
                            },
                        },
                        "<100%",
                    );

                //   const tc_07 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con06_03_div_div",
                //           toggleActions: "play none none none",
                //       },
                //   })
                //   tc_07.from(".con06_div_01", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con06_div_02", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con06_04_div", {
                //       yPercent: 150,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%').from(".con06_05_div", {
                //       yPercent: 150,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%').to(".con06_05_div", {
                //       rotate: 5,
                //   }, '< 100%').from(".con06_div_04 > p", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.2,
                //   }, '< 30%')

                //   let typeSplit_con07_01 = new SplitType('.con07_div_01 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })
                //   let typeSplit_con07_02 = new SplitType('.con07_div_02 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })
                //   let typeSplit_con07_03 = new SplitType('.con07_div_03 > p', {
                //     types: 'chars',
                //     tagName: 'span'
                //   })

                //   const tc_08 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con07_div_04",
                //           toggleActions: "play none none none",
                //       },
                //   })
                //   tc_08.from(".con07_div_01 > p .char", {
                //       opacity: 0.3,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.05,
                //   }, '< 30%').from(".con07_div_02 > p .char", {
                //       opacity: 0.3,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.05,
                //   }, '< 30%').from(".con07_div_03 > p .char", {
                //       opacity: 0.3,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.05,
                //   }, '< 30%').to(".con07_div_02 > p:nth-of-type(2)", {
                //       color: "#2242c7",
                //       duration: 1,
                //       ease: 'sine.inOut',
                //   }, '< 30%')

                //   var counter02 = { var: 0 };
                //   var ta02 = document.getElementById('con07_ct_01')

                //   var counter03 = { var: 0 };
                //   var ta03 = document.getElementById('con07_ct_02')

                //   var counter04 = { var: 0 };
                //   var ta04 = document.getElementById('con07_ct_03')

                //   var counter05 = { var: 0 };
                //   var ta05 = document.getElementById('con07_ct_04')

                //   const tc_09 = gsap.timeline({
                //       scrollTrigger: {
                //           trigger: ".con07_div_05",
                //           toggleActions: "play none none none",
                //       },
                //       onComplete: () => {
                //             startCon07Auto(); // ⭐ 여기서 실행
                //         }
                //   })
                //   tc_09.from(".con07_div_04", {
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.2,
                //   }, '< 30%')
                //   .to(counter02, {
                //       var: 5260,
                //       duration:1.5,
                //       opacity: 0,
                //       ease: "circ.out",
                //       onUpdate: function() {
                //           ta02.innerHTML = numberWithCommas(Math.ceil(counter02.var));
                //       },
                //   },'<100%')
                //   .to(counter03, {
                //       var: 1823,
                //       duration:1.5,
                //       opacity: 0,
                //       ease: "circ.out",
                //       onUpdate: function() {
                //           ta03.innerHTML = numberWithCommas(Math.ceil(counter03.var));
                //       },
                //   },'<').to(counter04, {
                //       var: 829,
                //       duration:1.5,
                //       opacity: 0,
                //       ease: "circ.out",
                //       onUpdate: function() {
                //           ta04.innerHTML = numberWithCommas(Math.ceil(counter04.var));
                //       },
                //   },'<').to(counter05, {
                //       var: 662,
                //       duration:1.5,
                //       opacity: 0,
                //       ease: "circ.out",
                //       onUpdate: function() {
                //           ta05.innerHTML = numberWithCommas(Math.ceil(counter05.var));
                //       },
                //   },'<').from(".con07_div_05s", {
                //       yPercent: 50,
                //       opacity: 0,
                //       duration: 1,
                //       ease: 'sine.inOut',
                //       stagger: 0.2,
                //   }, '< 30%')

                const tc_10 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con08 .button--wrap",
                        toggleActions: "play none none none",
                    },
                });
                tc_10
                    .from(
                        ".con08_title > p",
                        {
                            yPercent: 150,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.5,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con08 .button--wrap",
                        {
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 70%",
                    )
                    .from(
                        ".con08_swiper_y_div",
                        {
                            yPercent: 150,
                            opacity: 0,
                            duration: 2,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con08_swiper_y2_div",
                        {
                            yPercent: -150,
                            opacity: 0,
                            duration: 2,
                            ease: "sine.inOut",
                        },
                        "<",
                    )
                    .from(
                        ".con08_04_div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 2,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    );

                // let typeSplit_con09_01 = new SplitType(".con09_div_01s > p", {
                //     types: "chars",
                //     tagName: "span",
                // });

                // const tc_11 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con09_div_02",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_11
                //     .from(
                //         ".con09_div_01s > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con09_swiper",
                //         {
                //             xPercent: 150,
                //             opacity: 0,
                //             duration: 2,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .to(
                //         ".con09_div_01s > p:nth-of-type(2)",
                //         {
                //             color: "#2242c7",
                //             duration: 2,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con09_div_03 > div",
                //         {
                //             xPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 90%",
                //     );

                // const tc_12 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con10_div_03",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_12
                //     .from(
                //         ".con10_div_01",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_div_02",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_01_div",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_03_div",
                //         {
                //             xPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_04_div",
                //         {
                //             xPercent: -50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             onComplete: function () {
                //                 document.querySelectorAll(".con10_03, .con10_04").forEach(function (img) {
                //                     img.classList.add("animate-blk");
                //                 });
                //             },
                //         },
                //         "<",
                //     )
                //     .from(
                //         ".con10_div_04_box",
                //         {
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_div_05 > p",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     );

                const tc_13 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".form_left_div",
                        toggleActions: "play none none none",
                    },
                });
                tc_13
                    .from(
                        ".form_left_text",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".form > div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.2,
                        },
                        "< 30%",
                    );
            });
            gsap_displayHtml.add("(max-width: 599px)", () => {
                /* ===============================
                renew 섹션 애니메이션
                ================================ */
                const tc_renew_main_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__main",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_main_m
                    .from(".renew__main .r_main_01", { yPercent: 30, opacity: 0, duration: 1, ease: "power2.out" })
                    .from(".renew__main h4", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.2")
                    .from(".renew__main h2", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.15")
                    .from(".renew__main .button--wrap", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.2");

                /* renew con01 - 저울 균형 잡기 애니메이션 (모바일)
                   이미지 원본 좌측 기울어진 상태 보정: settle 시 rotation 4.8 + head 보정 */
                gsap.set(".renew__con01 .r_con01_02", { rotation: 0, transformOrigin: "50% 50%" });
                gsap.set(".renew__con01 .head--left",  { y: 0 });
                gsap.set(".renew__con01 .head--right", { y: 0 });
                gsap.set(
                    ".renew__con01 .r_con01_08, .renew__con01 .r_con01_09, .renew__con01 .r_con01_10, .renew__con01 .r_con01_11, .renew__con01 .r_con01_12",
                    { scale: 1, opacity: 1, transformOrigin: "50% 50%" }
                );
                gsap.set(".renew__con01 .r_con01_13", { scale: 0.7, opacity: 1, y: "1.2rem", transformOrigin: "50% 100%" });
                gsap.set(".renew__con01 .r_con01_14", { opacity: 0.25 });
                gsap.set(".renew__con01 .r_con01_05", { opacity: 0.3,  filter: "brightness(0.7)" });

                const tc_renew_con01_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con01",
                        start: "top 70%",
                        toggleActions: "play none none none",
                    },
                });
                // 좌측 구슬 5개: 축소 + 피라미드로 모음 (모바일, 강도 완화)
                const leftBeadShrinkM = { scale: 0.8, duration: 1.2, ease: "power2.inOut" };

                tc_renew_con01_m
                    .from(".renew__con01 .con01__title", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .to(".renew__con01 .r_con01_14", { opacity: 1, duration: 0.8, ease: "power2.out" }, "<0.3")
                    .to(".renew__con01 .r_con01_09", { ...leftBeadShrinkM, x: "0.7rem",  y: "1rem"    }, "<0.2")
                    .to(".renew__con01 .r_con01_10", { ...leftBeadShrinkM, x: "-0.2rem", y: "1.3rem"  }, "<")
                    .to(".renew__con01 .r_con01_11", { ...leftBeadShrinkM, x: "0.8rem",  y: "0rem"    }, "<")
                    .to(".renew__con01 .r_con01_12", { ...leftBeadShrinkM, x: "-0.3rem", y: "0rem" }, "<")
                    .to(".renew__con01 .r_con01_08", { ...leftBeadShrinkM, x: "-1.3rem", y: "1rem"    }, "<")
                    .to(".renew__con01 .r_con01_13", { scale: 1, y: 0, duration: 1.2, ease: "back.out(1.2)" }, "<")
                    .to(".renew__con01 .r_con01_05", { opacity: 1, filter: "brightness(1)", duration: 1.4, ease: "power1.inOut" }, "<")
                    .to(".renew__con01 .r_con01_02",   { rotation: 4.8,  duration: 1.2, ease: "power2.inOut" }, "<")
                    .to(".renew__con01 .head--left",   { y: "-0.5rem",   duration: 1.2, ease: "power2.inOut" }, "<")
                    .to(".renew__con01 .head--right",  { y: "1.2rem",    duration: 1.2, ease: "power2.inOut" }, "<")
                    .from(".renew__con01 .r_con01_16", { yPercent: 50, opacity: 0, duration: 0.8, ease: "power2.out" }, ">+0.2");

                const tc_renew_con02_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con02",
                        start: "top 80%",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_con02_m
                    .from(".renew__con02 h2", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .from(".renew__con02 .base__table", { yPercent: 30, opacity: 0, duration: 0.7, ease: "power2.out" }, "<.3")
                    .from(".renew__con02 .highlight__table", { yPercent: 30, opacity: 0, duration: 0.7, ease: "power2.out" }, "<.2")
                    .from(".renew__con02 .table__deco", { opacity: 0, duration: 0.6, ease: "power2.out" }, "<.4");

                const tc_renew_con03_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con03",
                        start: "top 80%",
                        toggleActions: "play none none none",
                    },
                });
                // 채팅창 스타일: 말풍선 순차 등장
                tc_renew_con03_m
                    .from(".renew__con03 .bubble--wrap > div", {
                        opacity: 0,
                        scale: 0.85,
                        x: (i, target) => (target.classList.contains("bubble--left") ? -20 : 20),
                        y: 15,
                        duration: 0.6,
                        stagger: 0.6,
                        ease: "back.out(1.4)",
                        transformOrigin: (i, target) =>
                            target.classList.contains("bubble--left") ? "0% 100%" : "100% 100%",
                    });

                const tc_renew_con04_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con04",
                        start: "top 80%",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_con04_m
                    .from(".renew__con04 h2", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .from(".renew__con04 .card__wrap > div", { yPercent: 50, opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.2 }, "<.3")
                    .from(".renew__con04 .con04__bottom--text", { yPercent: 30, opacity: 0, duration: 0.6, ease: "power2.out" }, "<.5");

                const tc_renew_con05_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".renew__con05",
                        start: "top 80%",
                        toggleActions: "play none none none",
                    },
                });
                tc_renew_con05_m
                    .from(".renew__con05 > .con05__container > h2", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" })
                    .from(".renew__con05 .con05__text--wrap h3", { yPercent: 30, opacity: 0, duration: 0.8, ease: "power2.out" }, "<.3")
                    .from(".renew__con05 .img--wrap > div", { yPercent: 30, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.15 }, "<.2")
                    .from(".renew__con05 .card--wrap > li", { yPercent: 50, opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.15 }, "<.4");

                // const items = document.querySelectorAll(".con07_div_04s");
                // let index = 0;
                // let interval = null;

                // function activateItem() {
                //     items.forEach((item) => item.classList.remove("is-active"));
                //     items[index].classList.add("is-active");

                //     index = (index + 1) % items.length;
                // }

                // function startCon07Auto() {
                //     if (interval) return; // 중복 방지

                //     // ⭐ 실행 시점 즉시 적용
                //     activateItem();

                //     interval = setInterval(() => {
                //         activateItem();
                //     }, 1500);
                // }

                // let typeSplit_main_01 = new SplitType(".main_01_s > p", {
                //     types: "chars",
                //     tagName: "span",
                // });

                // const tc_01 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".main",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_01.from(
                //     ".main_02_div",
                //     {
                //         opacity: 0.3,
                //         duration: 1,
                //         ease: "sine.inOut",
                //         onComplete: function () {
                //             document.querySelectorAll(".main_02_div").forEach(function (img) {
                //                 img.classList.add("animate-blk");
                //             });
                //         },
                //     },
                //     "< 30%",
                // );

                //                .from(".main_01_s > p .char", {
                //              opacity: 0.3,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //              stagger: 0.05,
                //          }, '< 30%').from(".main_01_div", {
                //              opacity: 0.3,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_02_div", {
                //              opacity: 0.3,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //              onComplete: function() {
                //                document.querySelectorAll(".main_02_div").forEach(function(img) {
                //                    img.classList.add("animate-blk");
                //                });
                //            }
                //          }, '< 30%').from(".main_03_box", {
                //              scale: 0,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_03_box > p", {
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_04_box", {
                //              opacity: 0,
                //              duration: 1,
                //              ease: 'sine.inOut',
                //          }, '< 50%').from(".main_05_s", {
                //              yPercent: 50,
                //              opacity: 0,
                //              duration: 1,
                //              stagger: 0.2,
                //              ease: 'power4.out',
                //          }, '< 30%')

                // let typeSplit_con01_01 = new SplitType(".con01_text_rltv1 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });
                // let typeSplit_con01_02 = new SplitType(".con01_text_rltv2 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });

                // const tc_02 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con01_div_02",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_02
                //     .from(
                //         ".con01_left_line",
                //         {
                //             opacity: 1,
                //             duration: 0.5,
                //             scale: 1,
                //             clipPath: "inset(0% 100% 0% 0%)",
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_right_line",
                //         {
                //             opacity: 1,
                //             duration: 0.5,
                //             scale: 1,
                //             clipPath: "inset(0% 0% 0% 100%)",
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_text_rltv1 > p",
                //         {
                //             opacity: 0,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_text_rltv2 > p",
                //         {
                //             opacity: 0,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_01_div",
                //         {
                //             opacity: 0,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_absol > p",
                //         {
                //             opacity: 0,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //             stagger: 0.05,
                //         },
                //         "< 70%",
                //     )
                //     .from(
                //         ".con01_absol > p",
                //         {
                //             yPercent: -350,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //         },
                //         "< 70%",
                //     )
                //     .from(
                //         ".con01_02_div",
                //         {
                //             opacity: 0,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_swiper",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 0.5,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     );

                // const tc_02_02 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con02_content",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_02_02
                //     .from(
                //         ".con01_div_03_s_01",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_div_03_s_02",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con01_div_04_box",
                //         {
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     );

                const tc_03 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con02_mid",
                        toggleActions: "play none none none",
                    },
                });
                tc_03
                    .from(
                        ".con02_div_01 > div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.5,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con02_div_02",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 60%",
                    )
                    .from(
                        ".con02_left_div > div",
                        {
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.5,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con02_right_div",
                        {
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "<",
                    );

                // let typeSplit_con03_01 = new SplitType(".con03_left_01 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });
                // let typeSplit_con03_02 = new SplitType(".con03_left_02 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });

                // const tc_04 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con03_left_02",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_04
                //     .from(
                //         ".con03_left_01 > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con03_left_02 > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con03_02_div",
                //         {
                //             scale: 0.3,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "<",
                //     )
                //     .from(
                //         ".con03_03_div",
                //         {
                //             scale: 0.3,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "<",
                //     )
                //     .from(
                //         ".con03_01_div",
                //         {
                //             scale: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "< 50%",
                //     )
                //     .from(
                //         ".con03_04_div",
                //         {
                //             opacity: 0,
                //             duration: 2,
                //             ease: "sine.inOut",
                //         },
                //         "< 100%",
                //     )
                //     .to(
                //         ".con03_left_01 > p:nth-of-type(3)",
                //         {
                //             color: "#2242c7",
                //             duration: 2,
                //             ease: "sine.inOut",
                //         },
                //         "<",
                //     );

                // const tc_05 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con03_div_02",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_05
                //     .from(
                //         ".con03_div_02 > div",
                //         {
                //             xPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con03_div_03",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     );

                var counter01 = { var: 0 };
                var ta01 = document.getElementById("con04_ct_m");

                var targetText = document.querySelector(".con04_target_num").innerText;
                var targetNumber = Number(targetText.replace(/,/g, ""));

                // .con04_div_01 p 텍스트 한 글자씩 split (char stagger 용)
                const con04Div01 = document.querySelector(".con04_div_01");
                if (con04Div01 && !con04Div01.dataset.splitDone) {
                    const p = con04Div01.querySelector("p");
                    if (p) {
                        const text = p.textContent;
                        p.innerHTML = [...text]
                            .map((ch) =>
                                ch === " "
                                    ? "&nbsp;"
                                    : `<span class="char" style="display:inline-block;">${ch}</span>`
                            )
                            .join("");
                        con04Div01.dataset.splitDone = "1";
                    }
                }

                const tc_06 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con04_div_04",
                        toggleActions: "play none none none",
                    },
                });
                tc_06
                    .from(
                        ".con04_div_01 .char",
                        {
                            y: 10,
                            opacity: 0,
                            duration: 0.5,
                            ease: "sine.inOut",
                            stagger: 0.08,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con04_div_02_m_02",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con04_div_02_m_03",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con04_div_03",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .to(
                        counter01,
                        {
                            var: targetNumber,
                            duration: 1.5,
                            opacity: 0,
                            ease: "circ.out",
                            onUpdate: function () {
                                ta01.innerHTML = numberWithCommas(Math.ceil(counter01.var));
                            },
                        },
                        "<100%",
                    );

                const tc_06_m = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con05_div_03_m",
                        toggleActions: "play none none none",
                    },
                });
                tc_06_m
                    .from(
                        ".con05_div_01",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con05_div_02",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    );

                const tc_06_m_01 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con05_div_03_m_01",
                        toggleActions: "play none none none",
                    },
                });
                tc_06_m_01.from(
                    ".con05_div_03_m_01 > .con05_div_03_m_title > div",
                    {
                        yPercent: 50,
                        opacity: 0,
                        duration: 1,
                        ease: "sine.inOut",
                        stagger: 0.2,
                    },
                    "< 30%",
                );

                const tc_06_m_02 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con05_div_03_m_02",
                        toggleActions: "play none none none",
                    },
                });
                tc_06_m_02
                    .from(
                        ".con05_div_03_m_02 > .con05_div_03_m_title > div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.2,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con05_div_03_m_02_02 > div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.2,
                        },
                        "< 30%",
                    );

                const tc_06_m_03 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con05_div_03_m_03",
                        toggleActions: "play none none none",
                    },
                });
                tc_06_m_03
                    .from(
                        ".con05_div_03_m_03 > .con05_div_03_m_title > div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.2,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con05_29_div",
                        {
                            opacity: 1,
                            duration: 2,
                            scale: 1,
                            clipPath: "inset(0% 100% 0% 0%)",
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    );

                // const tc_07 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con06_03_div_div",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_07
                //     .from(
                //         ".con06_div_01",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con06_04_div",
                //         {
                //             yPercent: 150,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con06_05_div",
                //         {
                //             yPercent: 150,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .to(
                //         ".con06_05_div",
                //         {
                //             rotate: 5,
                //         },
                //         "< 100%",
                //     )
                //     .from(
                //         ".con06_div_02",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con06_div_04 > p",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     );

                // let typeSplit_con07_01 = new SplitType(".con07_div_01 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });
                // let typeSplit_con07_02 = new SplitType(".con07_div_02 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });
                // let typeSplit_con07_03 = new SplitType(".con07_div_03 > p", {
                //     types: "chars",
                //     tagName: "span",
                // });

                // const tc_08 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con07_div_04",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_08
                //     .from(
                //         ".con07_div_01 > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.05,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con07_div_02 > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.05,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con07_div_03 > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.05,
                //         },
                //         "< 30%",
                //     )
                //     .to(
                //         ".con07_div_02 > p:nth-of-type(2)",
                //         {
                //             color: "#2242c7",
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     );

                // var counter02 = { var: 0 };
                // var ta02 = document.getElementById("con07_ct_01");

                // var counter03 = { var: 0 };
                // var ta03 = document.getElementById("con07_ct_02");

                // var counter04 = { var: 0 };
                // var ta04 = document.getElementById("con07_ct_03");

                // var counter05 = { var: 0 };
                // var ta05 = document.getElementById("con07_ct_04");

                // const tc_09 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con07_div_05",
                //         toggleActions: "play none none none",
                //     },
                //     onComplete: () => {
                //         startCon07Auto(); // ⭐ 여기서 실행
                //     },
                // });
                // tc_09
                //     .from(
                //         ".con07_div_04",
                //         {
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     )
                //     .to(
                //         counter02,
                //         {
                //             var: 5260,
                //             duration: 1.5,
                //             opacity: 0,
                //             ease: "circ.out",
                //             onUpdate: function () {
                //                 ta02.innerHTML = numberWithCommas(Math.ceil(counter02.var));
                //             },
                //         },
                //         "<100%",
                //     )
                //     .to(
                //         counter03,
                //         {
                //             var: 1823,
                //             duration: 1.5,
                //             opacity: 0,
                //             ease: "circ.out",
                //             onUpdate: function () {
                //                 ta03.innerHTML = numberWithCommas(Math.ceil(counter03.var));
                //             },
                //         },
                //         "<",
                //     )
                //     .to(
                //         counter04,
                //         {
                //             var: 829,
                //             duration: 1.5,
                //             opacity: 0,
                //             ease: "circ.out",
                //             onUpdate: function () {
                //                 ta04.innerHTML = numberWithCommas(Math.ceil(counter04.var));
                //             },
                //         },
                //         "<",
                //     )
                //     .to(
                //         counter05,
                //         {
                //             var: 662,
                //             duration: 1.5,
                //             opacity: 0,
                //             ease: "circ.out",
                //             onUpdate: function () {
                //                 ta05.innerHTML = numberWithCommas(Math.ceil(counter05.var));
                //             },
                //         },
                //         "<",
                //     )
                //     .from(
                //         ".con07_div_05s",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     );

                const tc_10 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".con08 .button--wrap",
                        toggleActions: "play none none none",
                    },
                });
                tc_10
                    .from(
                        ".con08_title > p",
                        {
                            yPercent: 150,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.5,
                        },
                        "< 30%",
                    )
                    .from(
                        ".con08 .button--wrap",
                        {
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 70%",
                    )
                    .from(
                        ".con08_swiper_y_div",
                        {
                            yPercent: 150,
                            opacity: 0,
                            duration: 2,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".con08_swiper_y2_div",
                        {
                            yPercent: -150,
                            opacity: 0,
                            duration: 2,
                            ease: "sine.inOut",
                        },
                        "<",
                    )
                    .from(
                        ".con08_04_div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 2,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    );

                // let typeSplit_con09_01 = new SplitType(".con09_div_01s > p", {
                //     types: "chars",
                //     tagName: "span",
                // });

                // const tc_11 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con09_div_02",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_11
                //     .from(
                //         ".con09_div_01s > p .char",
                //         {
                //             opacity: 0.3,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.02,
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con09_swiper",
                //         {
                //             xPercent: 150,
                //             opacity: 0,
                //             duration: 2,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .to(
                //         ".con09_div_01s > p:nth-of-type(2)",
                //         {
                //             color: "#2242c7",
                //             duration: 2,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con09_div_03 > div",
                //         {
                //             xPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 90%",
                //     );

                // const tc_12 = gsap.timeline({
                //     scrollTrigger: {
                //         trigger: ".con10_div_03",
                //         toggleActions: "play none none none",
                //     },
                // });
                // tc_12
                //     .from(
                //         ".con10_div_01",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_div_02",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_01_div",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_03_div",
                //         {
                //             xPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_04_div",
                //         {
                //             xPercent: -50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             onComplete: function () {
                //                 document.querySelectorAll(".con10_03, .con10_04").forEach(function (img) {
                //                     img.classList.add("animate-blk");
                //                 });
                //             },
                //         },
                //         "<",
                //     )
                //     .from(
                //         ".con10_div_04_box",
                //         {
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //         },
                //         "< 30%",
                //     )
                //     .from(
                //         ".con10_div_05 > p",
                //         {
                //             yPercent: 50,
                //             opacity: 0,
                //             duration: 1,
                //             ease: "sine.inOut",
                //             stagger: 0.2,
                //         },
                //         "< 30%",
                //     );

                const tc_13 = gsap.timeline({
                    scrollTrigger: {
                        trigger: ".form_left_div",
                        toggleActions: "play none none none",
                    },
                });
                tc_13
                    .from(
                        ".form_left_text",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                        },
                        "< 30%",
                    )
                    .from(
                        ".form > div",
                        {
                            yPercent: 50,
                            opacity: 0,
                            duration: 1,
                            ease: "sine.inOut",
                            stagger: 0.2,
                        },
                        "< 30%",
                    );
            });

            /* ===============================
            renew con04 카드 자동 하이라이트 순환 (2.5초 간격, 마우스 호버 인터럽트)
            ================================ */
            (function setupCon04CardCycle() {
                const cards = document.querySelectorAll(".renew__con04 [class^='card-']");
                if (!cards.length) return;

                const intervalMs = 2500;
                let index = 0;
                let intervalId = null;

                function activate(i) {
                    cards.forEach((c) => c.classList.remove("is-active"));
                    cards[i].classList.add("is-active");
                }

                function startCycle() {
                    if (intervalId) return;
                    intervalId = setInterval(() => {
                        index = (index + 1) % cards.length;
                        activate(index);
                    }, intervalMs);
                }

                function stopCycle() {
                    clearInterval(intervalId);
                    intervalId = null;
                }

                cards.forEach((card, i) => {
                    card.addEventListener("mouseenter", () => {
                        stopCycle();
                        index = i;
                        activate(i);
                    });
                    card.addEventListener("mouseleave", () => {
                        // 마지막 호버된 카드의 .is-active 유지, 자동 순환 재개
                        startCycle();
                    });
                });

                activate(0);
                startCycle();
            })();

        });
    });
});
