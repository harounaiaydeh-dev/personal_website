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

    // Each project's pictures open in the pop-up as their own set
    document.querySelectorAll(".project-shots").forEach(group => {
        const links = [...group.querySelectorAll("a")];
        links.forEach((link, index) => {
            link.addEventListener("click", (e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                openLightbox(links, index);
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
