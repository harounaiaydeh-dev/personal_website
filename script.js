document.addEventListener("DOMContentLoaded", () => {
    
    const introScreen = document.getElementById("intro-screen");
    const powerEffect = document.getElementById("power-effect");
    const mainContent = document.getElementById("main-content");
    const navLinks = document.querySelectorAll(".nav-link");
    const sections = document.querySelectorAll(".page-section");
    
    const replayButton = document.getElementById("replay-intro");
    const skipButton = document.getElementById("skip-intro");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // --- 1. INTRO SEQUENCE LOGIC ---
    let introTimers = [];

    // Shows the site. The intro ends here, whether it played through or was skipped.
    function showSite() {
        // Hiding the skip button would lose the keyboard's place, so move it to the logo
        const moveFocus = document.activeElement === skipButton;
        mainContent.classList.add("visible");
        introScreen.style.display = "none";
        if (moveFocus) replayButton.focus();
        // Add fade in to whichever section is showing first
        document.querySelector(".page-section.active-section").classList.add("fade-in-content");
        // Only play the intro by itself once per visit
        try { sessionStorage.setItem("introSeen", "1"); } catch (e) { /* Storage is blocked */ }
    }

    function skipIntro() {
        introTimers.forEach(clearTimeout);
        powerEffect.style.display = "none";
        showSite();
    }

    function playIntro() {
        // Reset everything to the starting state, so it can be replayed at any time
        introTimers.forEach(clearTimeout);
        document.documentElement.classList.remove("no-intro");
        mainContent.classList.remove("visible");
        sections.forEach(sec => sec.classList.remove("fade-in-content"));
        powerEffect.classList.remove("power-off-anim", "power-on-anim");
        powerEffect.style.display = "";
        introScreen.style.display = "";
        introScreen.style.opacity = 1;

        introTimers = [
            // Color bars, then the TV turns off
            setTimeout(() => {
                powerEffect.classList.add("power-off-anim");
                introScreen.style.opacity = 0;
            }, 1500),

            // The TV turns back on
            setTimeout(() => {
                powerEffect.classList.remove("power-off-anim");
                powerEffect.classList.add("power-on-anim");
            }, 2300),

            setTimeout(showSite, 2600),

            setTimeout(() => {
                powerEffect.style.display = "none";
            }, 3500)
        ];
    }

    // Clicking anywhere, or pressing Escape, also skips
    introScreen.addEventListener("click", skipIntro);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !mainContent.classList.contains("visible")) skipIntro();
    });

    // --- 2. CHANNEL SWITCHING (NAVIGATION) LOGIC ---
    let currentId = "welcome";
    let swapTimer;
    let revealTimer;

    // The corner button turns the static and fade between tabs off, and the choice is remembered
    const transitionButton = document.getElementById("toggle-transitions");
    let transitionsOff = false;
    try { transitionsOff = localStorage.getItem("transitionsOff") === "1"; } catch (e) { /* Storage is blocked */ }

    function showTransitionSetting() {
        transitionButton.textContent = `Transitions: ${transitionsOff ? "Off" : "On"}`;
    }

    transitionButton.addEventListener("click", () => {
        transitionsOff = !transitionsOff;
        showTransitionSetting();
        try {
            if (transitionsOff) localStorage.setItem("transitionsOff", "1");
            else localStorage.removeItem("transitionsOff");
        } catch (e) { /* Storage is blocked, so the choice lasts until the page closes */ }
    });
    showTransitionSetting();

    // Reads the section from the URL (e.g. #portfolio), defaulting to Welcome
    function sectionIdFromUrl() {
        const id = window.location.hash.slice(1);
        return [...sections].some(sec => sec.id === id) ? id : "welcome";
    }

    function setActiveLink(id) {
        navLinks.forEach(nav => {
            const isActive = nav.dataset.target === id;
            nav.classList.toggle("active", isActive);
            if (isActive) nav.setAttribute("aria-current", "page");
            else nav.removeAttribute("aria-current");
        });
    }

    function swapSection(id) {
        sections.forEach(sec => {
            sec.classList.remove("fade-in-content");
            sec.classList.toggle("active-section", sec.id === id);
        });
        document.getElementById(id).scrollTop = 0;
    }

    function switchChannel(id) {
        if (id === currentId) return;
        currentId = id;

        // A newer switch replaces one in progress, so fast clicks never get out of sync
        clearTimeout(swapTimer);
        clearTimeout(revealTimer);

        // Update active state in nav immediately
        setActiveLink(id);

        // Without the static, there is nothing to wait for
        if (reducedMotion.matches || transitionsOff) {
            mainContent.classList.remove("switching");
            swapSection(id);
            return;
        }

        // 1. Blast the heavy static to cover the screen
        mainContent.classList.add("switching");

        // 2. While the screen is completely covered by static, swap the sections
        swapTimer = setTimeout(() => swapSection(id), 250);

        // 3. Remove the static blast and trigger the fade-in animation on the new content
        revealTimer = setTimeout(() => {
            mainContent.classList.remove("switching");
            document.getElementById(id).classList.add("fade-in-content");
        }, 500); // Matches the var(--channel-switch-duration)
    }

    navLinks.forEach(link => {
        link.addEventListener("click", (e) => {
            // Let the browser handle "open in new tab" clicks
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();

            const id = link.dataset.target;
            if (id === currentId) return;
            history.pushState(null, "", `#${id}`);
            switchChannel(id);
        });
    });

    // Clicking the name replays the intro, which ends on the Welcome screen
    replayButton.addEventListener("click", () => {
        clearTimeout(swapTimer);
        clearTimeout(revealTimer);
        mainContent.classList.remove("switching");

        if (currentId !== "welcome") {
            history.pushState(null, "", "#welcome");
            currentId = "welcome";
            setActiveLink(currentId);
        }
        swapSection(currentId);

        // With reduced motion, the name is just a link to the Welcome screen
        if (reducedMotion.matches) return;
        playIntro();
        skipButton.focus({ focusVisible: false });
    });

    // Back/forward buttons, and edits to the #section in the address bar
    window.addEventListener("popstate", () => switchChannel(sectionIdFromUrl()));

    // Open directly on the section named in the URL
    currentId = sectionIdFromUrl();
    setActiveLink(currentId);
    swapSection(currentId);
    if (document.documentElement.classList.contains("no-intro")) skipIntro();
    else playIntro();

    // --- 3. ENLARGED SCREENSHOTS ---
    const lightbox = document.getElementById("lightbox");
    const strip = lightbox.querySelector(".lightbox-strip");
    const caption = lightbox.querySelector(".lightbox-caption");
    let shotLinks = []; // the pictures of the project being viewed
    let currentShot = 0;
    let settleTimer;
    let lastWheel = 0;

    function setShot(index) {
        currentShot = index;
        const project = shotLinks[index].closest(".project").querySelector("h2").textContent;
        caption.textContent = `${project} (${index + 1}/${shotLinks.length})`;
    }

    function goToShot(index, smooth = true) {
        clearTimeout(settleTimer);
        // Going past either end wraps around, jumping straight there
        const wrapped = (index + shotLinks.length) % shotLinks.length;
        if (wrapped !== index) smooth = false;
        setShot(wrapped);
        strip.scrollTo({
            left: currentShot * strip.clientWidth,
            behavior: smooth && !reducedMotion.matches ? "smooth" : "instant"
        });
    }

    function openLightbox(links, index) {
        shotLinks = links;
        strip.replaceChildren(...shotLinks.map(link => {
            const slide = document.createElement("div");
            slide.className = "lightbox-slide";
            const image = document.createElement("img");
            image.src = link.href;
            image.alt = link.querySelector("img").alt;
            slide.append(image);
            return slide;
        }));
        lightbox.showModal();
        goToShot(index, false);
    }

    // --- 4. PROJECT SLIDERS ---
    function makeButton(className, label, text = "") {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.setAttribute("aria-label", label);
        button.textContent = text;
        return button;
    }

    // Turns a project's pictures into a slider. Returns a function that shows one of them.
    function makeSlider(group, links) {
        const slider = document.createElement("div");
        slider.className = "slider";
        slider.setAttribute("role", "group");
        slider.setAttribute("aria-label", `${group.closest(".project").querySelector("h2").textContent} screenshots`);
        group.before(slider);

        const bar = document.createElement("div");
        bar.className = "slider-bar";
        const previous = makeButton("slider-arrow slider-previous", "Previous picture", "<");
        const next = makeButton("slider-arrow slider-next", "Next picture", ">");
        const dots = links.map((link, index) => makeButton("slider-dot", `Picture ${index + 1} of ${links.length}`));
        const dotRow = document.createElement("div");
        dotRow.append(...dots);
        bar.append(previous, dotRow, next);
        slider.append(group, bar);

        let current = 0;
        function show(index) {
            const count = links.length;
            const hadFocus = links.includes(document.activeElement);
            current = (index + count) % count;
            links.forEach((link, i) => {
                const steps = (i - current + count) % count;
                const place = { 0: "current", 1: "next", [count - 1]: "previous" }[steps];
                if (place) link.dataset.place = place;
                else delete link.dataset.place;
                // Only the front picture is for the keyboard and screen readers. The buttons reach the rest.
                link.tabIndex = i === current ? 0 : -1;
                link.setAttribute("aria-hidden", i !== current);
                if (i === current) dots[i].setAttribute("aria-current", "true");
                else dots[i].removeAttribute("aria-current");
            });
            if (hadFocus) links[current].focus({ preventScroll: true });
        }

        previous.addEventListener("click", () => show(current - 1));
        next.addEventListener("click", () => show(current + 1));
        dots.forEach((dot, index) => dot.addEventListener("click", () => show(index)));
        slider.addEventListener("keydown", (e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            show(current + (e.key === "ArrowRight" ? 1 : -1));
        });

        // Swiping sideways. Up and down still scrolls the page.
        let startX = null;
        group.addEventListener("touchstart", (e) => {
            startX = e.touches.length === 1 ? e.touches[0].clientX : null;
        }, { passive: true });
        group.addEventListener("touchend", (e) => {
            if (startX === null) return;
            const moved = e.changedTouches[0].clientX - startX;
            startX = null;
            if (Math.abs(moved) > 40) show(current + (moved < 0 ? 1 : -1));
        });
        group.addEventListener("touchcancel", () => { startX = null; });

        show(0);
        return show;
    }

    // The front picture opens in the pop-up, with the rest of its project
    document.querySelectorAll(".project-shots").forEach(group => {
        const links = [...group.querySelectorAll("a")];
        const show = makeSlider(group, links);

        // Leave the slider on the picture the pop-up was closed on
        lightbox.addEventListener("close", () => {
            if (shotLinks !== links) return;
            show(currentShot);
            links[currentShot].focus({ preventScroll: true });
        });

        links.forEach((link, index) => {
            link.addEventListener("click", (e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                // A picture at the side comes to the front first
                if (link.dataset.place === "current") openLightbox(links, index);
                else show(index);
            });
        });
    });

    lightbox.querySelector(".lightbox-close").addEventListener("click", () => lightbox.close());
    lightbox.querySelector(".lightbox-prev").addEventListener("click", () => goToShot(currentShot - 1));
    lightbox.querySelector(".lightbox-next").addEventListener("click", () => goToShot(currentShot + 1));

    // Clicking the page behind the pop-up closes it
    lightbox.addEventListener("click", (e) => {
        if (e.target !== lightbox) return;
        const box = lightbox.getBoundingClientRect();
        const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        if (!inside) lightbox.close();
    });

    // So does clicking the empty space around a picture
    strip.addEventListener("click", (e) => {
        if (e.target.tagName !== "IMG") lightbox.close();
    });

    lightbox.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        goToShot(currentShot + (e.key === "ArrowRight" ? 1 : -1));
    });

    // A mouse wheel moves one picture at a time. Sideways swipes scroll the strip by themselves.
    lightbox.addEventListener("wheel", (e) => {
        if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        e.preventDefault();
        const sinceLast = e.timeStamp - lastWheel;
        lastWheel = e.timeStamp;
        // One flick sends many events, so only the first in a burst counts
        if (sinceLast > 150) goToShot(currentShot + Math.sign(e.deltaY));
    }, { passive: false });

    // After a swipe, update the caption to match the picture it stopped on
    strip.addEventListener("scroll", () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
            const position = strip.scrollLeft / strip.clientWidth;
            const nearest = Math.round(position);
            // Ignore pauses partway between two pictures
            if (lightbox.open && Math.abs(position - nearest) < 0.02) setShot(nearest);
        }, 120);
    });

    window.addEventListener("resize", () => {
        if (lightbox.open) goToShot(currentShot, false);
    });

    // The Back button changes section, so don't leave the viewer covering it
    window.addEventListener("popstate", () => lightbox.close());
});
