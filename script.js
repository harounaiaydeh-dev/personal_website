document.addEventListener("DOMContentLoaded", () => {
    
    const introScreen = document.getElementById("intro-screen");
    const powerEffect = document.getElementById("power-effect");
    const mainContent = document.getElementById("main-content");
    const navLinks = document.querySelectorAll(".nav-link");
    const sections = document.querySelectorAll(".page-section");
    
    // --- 1. INTRO SEQUENCE LOGIC ---
    let introTimers = [];

    function playIntro() {
        // Reset everything to the starting state, so it can be replayed at any time
        introTimers.forEach(clearTimeout);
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

            setTimeout(() => {
                mainContent.classList.add("visible");
                introScreen.style.display = "none";
                // Add fade in to whichever section is showing first
                document.querySelector(".page-section.active-section").classList.add("fade-in-content");
            }, 2600),

            setTimeout(() => {
                powerEffect.style.display = "none";
            }, 3500)
        ];
    }

    // --- 2. CHANNEL SWITCHING (NAVIGATION) LOGIC ---
    let currentId = "welcome";
    let swapTimer;
    let revealTimer;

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
    document.getElementById("replay-intro").addEventListener("click", () => {
        clearTimeout(swapTimer);
        clearTimeout(revealTimer);
        mainContent.classList.remove("switching");

        if (currentId !== "welcome") {
            history.pushState(null, "", "#welcome");
            currentId = "welcome";
            setActiveLink(currentId);
        }
        swapSection(currentId);
        playIntro();
    });

    // Back/forward buttons, and edits to the #section in the address bar
    window.addEventListener("popstate", () => switchChannel(sectionIdFromUrl()));

    // Open directly on the section named in the URL
    currentId = sectionIdFromUrl();
    setActiveLink(currentId);
    swapSection(currentId);
    playIntro();
});
