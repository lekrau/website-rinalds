"use strict";

setupCalendly();
setupSectionNavigation();
setupMobileMenu();
setupFaqTabs();
setupClipboardButtons();

function setupCalendly() {
    const widget = document.querySelector(".calendly-inline-widget");
    const fallback = document.querySelector(".contact__booking-fallback");
    if (!widget || !fallback) return;

    // Without JavaScript the HTML fallback stays visible; hide it while loading.
    fallback.hidden = true;
    widget.hidden = false;
    const timeout = window.setTimeout(() => {
        widget.hidden = true;
        fallback.hidden = false;
    }, 12000);

    function handleCalendlyMessage(event) {
        const iframe = widget.querySelector("iframe");
        // An iframe load also fires for some error pages; wait for Calendly itself.
        if (event.origin !== "https://calendly.com" || !iframe ||
            event.source !== iframe.contentWindow ||
            event.data?.event !== "calendly.event_type_viewed") return;

        window.clearTimeout(timeout);
        widget.hidden = false;
        fallback.hidden = true;
        window.removeEventListener("message", handleCalendlyMessage);
    }

    window.addEventListener("message", handleCalendlyMessage);

    // Register handlers before loading the script to avoid cached-load races.
    const script = document.createElement("script");
    script.src = "https://assets.calendly.com/assets/external/widget.js";
    script.async = true;
    script.addEventListener("error", () => {
        window.clearTimeout(timeout);
        widget.hidden = true;
        fallback.hidden = false;
    });
    document.head.appendChild(script);
}

function setupSectionNavigation() {
    const header = document.querySelector(".site-header");
    const nav = header?.querySelector("nav");
    if (!nav) return;

    function targetFromHash(hash) {
        try {
            return document.getElementById(decodeURIComponent(hash.slice(1)));
        } catch {
            return null;
        }
    }

    const items = [];
    const links = nav.querySelectorAll("a");

    for (const link of links) {
        const url = new URL(link.href);
        const isSamePage = url.origin === location.origin && url.pathname === location.pathname;
        if (!isSamePage || !url.hash) continue;

        const target = targetFromHash(url.hash);
        if (target) {
            items.push({ link, target });
        }
    }
    if (!items.length) return;

    function markActive(selected) {
        items.forEach(({ link }) => {
            const active = link === selected?.link;
            link.classList.toggle("active", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        });
    }

    function hashItem() {
        const target = targetFromHash(location.hash);
        return items.find((item) => item.target === target || (target && item.target.contains(target)));
    }

    function updateActive() {
        const scrollRange = document.documentElement.scrollHeight - window.innerHeight;
        if (scrollRange <= 1) {
            markActive(hashItem() || (document.body.classList.contains("landing-page") ? null : items[0]));
            return;
        }
        const headerBottom = header.getBoundingClientRect().bottom;
        const readingLine = headerBottom + 26;
        // The landing hero has no section link; content pages start with their overview.
        let selected = document.body.classList.contains("landing-page") ? null : items[0];
        items.forEach((item) => {
            if (item.target.getBoundingClientRect().top <= readingLine) selected = item;
        });
        // An explicitly requested anchor may be unable to reach the reading line
        // on short pages. Honor it at the bottom without forcing the last section.
        const requested = hashItem();
        if (requested && window.scrollY >= scrollRange - 1 &&
            requested.target.getBoundingClientRect().top > readingLine) selected = requested;
        // The last section may never reach the reading line on short pages.
        // Only activate it early if the entire section is visible below the header.
        const last = items.at(-1);
        const lastRect = last.target.getBoundingClientRect();
        if (window.scrollY > 0 && window.scrollY >= scrollRange - 1 &&
            lastRect.top >= headerBottom - 1 && lastRect.bottom <= window.innerHeight + 1) {
            selected = last;
        }
        markActive(selected);
    }

    let scheduled = false;
    function scheduleUpdate() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            if (!nav.classList.contains("responsive")) updateActive();
        });
    }

    const resizeObserver = new ResizeObserver(() => {
        // The expanded mobile menu is an overlay, not the normal header height.
        if (nav.classList.contains("responsive")) return;
        document.body.style.setProperty("--header-height", `${header.getBoundingClientRect().height}px`);
        scheduleUpdate();
    });
    resizeObserver.observe(header);
    items.forEach((item) => {
        resizeObserver.observe(item.target);
        item.link.addEventListener("click", scheduleUpdate);
    });
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("hashchange", scheduleUpdate);
    window.addEventListener("load", scheduleUpdate);
    window.addEventListener("pageshow", scheduleUpdate);
    scheduleUpdate();
}

function setupMobileMenu() {
    const hamburgerMenuButton = document.querySelector(".hamburger-menu");
    const nav = document.querySelector(".site-header nav");
    if (!hamburgerMenuButton || !nav) return;

    /* Toggle between adding and removing the "responsive" class to topnav when the user clicks on the icon */
    function toggleHamburgerMenu() {
        const CLASS_NAME = "responsive";
        const isOpen = nav.classList.contains(CLASS_NAME);

        if (isOpen) {
            nav.classList.remove(CLASS_NAME);
        } else {
            nav.classList.add(CLASS_NAME);
        }

        hamburgerMenuButton.setAttribute("aria-expanded", !isOpen);
    }

    function closeHamburgerMenu() {
        nav.classList.remove("responsive");

        hamburgerMenuButton.setAttribute("aria-expanded", "false");
    }

    function resetResponsiveState() {
        const menuBreakpoint = 700;
        if (window.innerWidth > menuBreakpoint) {
            closeHamburgerMenu();
        }
    }

    hamburgerMenuButton.addEventListener("click", toggleHamburgerMenu);

    const headerLinks = document.querySelectorAll("#nav a, .landing-page .header-container a");
    headerLinks.forEach(link => {
        link.addEventListener("click", closeHamburgerMenu);
    });

    window.addEventListener("resize", resetResponsiveState);

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && hamburgerMenuButton.getAttribute("aria-expanded") === "true") {
            closeHamburgerMenu();
            hamburgerMenuButton.focus();
        }
    });
}

function setupFaqTabs() {
    // FAQ content stays in HTML so it can later be supplied by a CMS or translated.
    const faqTabs = Array.from(document.querySelectorAll(".FAQ__questions [role='tab']"))
        .map((tab) => ({
            tab,
            panel: document.getElementById(tab.getAttribute("aria-controls"))
        }))
        .filter(({ panel }) => panel);

    function selectFaqTab(selectedTab) {
        faqTabs.forEach(({ tab, panel }) => {
            const isSelected = tab === selectedTab;
            tab.setAttribute("aria-selected", String(isSelected));
            tab.tabIndex = isSelected ? 0 : -1;
            panel.hidden = !isSelected;
        });
    }

    function selectFaqFromHash() {
        let targetId;
        try {
            targetId = decodeURIComponent(window.location.hash.slice(1));
        } catch {
            return;
        }
        const selectedItem = faqTabs.find(({ tab }) =>
            tab.id === targetId || tab.getAttribute("aria-controls") === targetId
        );
        if (!selectedItem) return;

        selectFaqTab(selectedItem.tab);
        // Show the questions together with the answer, below the fixed header.
        requestAnimationFrame(() => {
            document.getElementById("FAQ").scrollIntoView({ block: "start" });
        });
    }

    selectFaqFromHash();
    window.addEventListener("hashchange", selectFaqFromHash);
    // Image loading and the browser's initial fragment jump can change the position.
    window.addEventListener("load", selectFaqFromHash);

    faqTabs.forEach(({ tab }, index) => {
        tab.addEventListener("click", () => selectFaqTab(tab));
        tab.addEventListener("keydown", (event) => {
            let nextIndex;
            switch (event.key) {
                case "ArrowDown":
                    nextIndex = (index + 1) % faqTabs.length;
                    break;
                case "ArrowUp":
                    nextIndex = (index - 1 + faqTabs.length) % faqTabs.length;
                    break;
                case "Home":
                    nextIndex = 0;
                    break;
                case "End":
                    nextIndex = faqTabs.length - 1;
                    break;
                default:
                    return;
            }

            event.preventDefault();
            selectFaqTab(faqTabs[nextIndex].tab);
            faqTabs[nextIndex].tab.focus({ preventScroll: true });
        });
    });
}

function setupClipboardButtons() {
    const clipboardButtons = document.querySelectorAll(".contact-copy");
    clipboardButtons.forEach((button) => {
        button.addEventListener("click", copyToClipboard);
    });

    async function copyToClipboard(event) {
        const button = event.currentTarget;
        const value = button.dataset.copyValue;

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(value);
            } else {
                copyToClipboardFallback(value);
            }

            showCopyFeedback(button, "Kopiert", true);
        } catch {
            showCopyFeedback(button, "Kopieren fehlgeschlagen", false);
        }
    }

    function copyToClipboardFallback(value) {
        const textArea = document.createElement("textarea");
        textArea.value = value;
        textArea.setAttribute("readonly", "");
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();

        let copied = false;
        try {
            copied = document.execCommand("copy");
        } finally {
            textArea.remove();
        }

        if (!copied) {
            throw new Error("Copy command failed");
        }
    }

    function showCopyFeedback(button, message, wasSuccessful) {
        const label = button.dataset.copyLabel;
        const feedback = button.querySelector(".contact-copy__feedback");

        window.clearTimeout(button.copyFeedbackTimeout);
        button.classList.toggle("is-copied", wasSuccessful);
        button.classList.toggle("has-copy-error", !wasSuccessful);
        button.setAttribute(
            "aria-label",
            wasSuccessful ? `${label} kopiert` : `${label} konnte nicht kopiert werden`
        );
        if (feedback) feedback.textContent = message;

        button.copyFeedbackTimeout = window.setTimeout(() => {
            button.classList.remove("is-copied", "has-copy-error");
            button.setAttribute("aria-label", `${label} ${button.dataset.copyValue} kopieren`);
            if (feedback) feedback.textContent = "";
        }, 2500);
    }
}
