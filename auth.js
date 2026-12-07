document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("form");
  const formError = document.getElementById("formError");
  let isSubmitting = false;

  const passwordToggles = document.querySelectorAll(".password-toggle");

  passwordToggles.forEach((toggle) => {
    const field = toggle.closest(".password-field");
    const input = field?.querySelector("input");

    if (!field || !input || toggle.dataset.bound === "true") return;

    const setPasswordVisibility = (showPassword) => {
      input.type = showPassword ? "text" : "password";
      toggle.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
      toggle.setAttribute("aria-pressed", String(showPassword));
      field.classList.toggle("is-visible", showPassword);
    };

    toggle.dataset.bound = "true";
    toggle.type = "button";
    toggle.addEventListener("mousedown", (event) => event.preventDefault());
    toggle.addEventListener("click", () => {
      setPasswordVisibility(input.type === "password");
    });
  });

  const loginCard = document.querySelector(".auth-card");
  const supportsTilt = matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (loginCard && supportsTilt) {
    loginCard.addEventListener("pointermove", (event) => {
      const bounds = loginCard.getBoundingClientRect();
      const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
      const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
      loginCard.style.setProperty("--tilt-x", `${horizontal * 6}deg`);
      loginCard.style.setProperty("--tilt-y", `${vertical * -6}deg`);
    }, { passive: true });

    loginCard.addEventListener("pointerleave", () => {
      loginCard.style.setProperty("--tilt-x", "0deg");
      loginCard.style.setProperty("--tilt-y", "0deg");
    });
  }

  const authPage = document.querySelector(".auth-page");
  if (authPage && form.id === "loginForm") {
    const reducedMotionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    let authPageInView = !("IntersectionObserver" in window);
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let backgroundFrame = null;
    let previousTimestamp = 0;
    let elapsed = 15;
    let lastRenderTimestamp = 0;

    const animateBackground = (timestamp) => {
      backgroundFrame = null;
      if (document.hidden || !authPageInView || reducedMotionPreference.matches) {
        previousTimestamp = 0;
        lastRenderTimestamp = 0;
        return;
      }
      if (lastRenderTimestamp && timestamp - lastRenderTimestamp < 1000 / 24) {
        backgroundFrame = window.requestAnimationFrame(animateBackground);
        return;
      }
      lastRenderTimestamp = timestamp;
      const delta = previousTimestamp ? Math.min(timestamp - previousTimestamp, 50) : 0;
      previousTimestamp = timestamp;
      elapsed += delta / 1000;
      const pointerEase = 1 - Math.exp(-delta / 650);
      currentX += (targetX - currentX) * pointerEase;
      currentY += (targetY - currentY) * pointerEase;

      const curvePhase = elapsed * (Math.PI * 2 / 30);
      const curveX = (1 - Math.cos(curvePhase)) / 2;
      const curveY = Math.sin(curvePhase) ** 2;
      const motionX = curveX + currentX * 0.24;
      const motionY = curveY * 0.18 + currentY * 0.2;
      const sunX = Math.max(0.5, Math.min(9, 1 + motionX * 6 + currentX * 3));
      const sunY = Math.max(0.5, Math.min(7, 1 + motionY * 4 + currentY * 2));
      authPage.style.setProperty("--auth-background-x", `${motionX * -22}px`);
      authPage.style.setProperty("--auth-background-y", `${motionY * -16}px`);
      authPage.style.setProperty("--auth-foliage-x", `${motionX * 30}px`);
      authPage.style.setProperty("--auth-foliage-y", `${motionY * 20}px`);
      authPage.style.setProperty("--auth-sun-x", `${sunX}%`);
      authPage.style.setProperty("--auth-sun-y", `${sunY}%`);
      authPage.style.setProperty("--auth-beam-angle", `${52 + Math.sin(curvePhase) * 3 + currentX * 4}deg`);
      authPage.style.setProperty("--auth-beam-distance", `${1.07 + Math.cos(curvePhase * 2) * 0.022 - currentY * 0.04}`);
      authPage.style.setProperty("--auth-beam-rotate-x", `${motionY * -6}deg`);
      authPage.style.setProperty("--auth-beam-rotate-y", `${motionX * 4}deg`);
      if (!document.hidden) backgroundFrame = window.requestAnimationFrame(animateBackground);
    };

    const scheduleBackground = () => {
      if (backgroundFrame === null && !document.hidden && authPageInView && !reducedMotionPreference.matches) {
        backgroundFrame = window.requestAnimationFrame(animateBackground);
      }
    };

    if ("IntersectionObserver" in window) {
      const authPageObserver = new IntersectionObserver(([entry]) => {
        authPageInView = entry.isIntersecting;
        if (!authPageInView) {
          if (backgroundFrame !== null) window.cancelAnimationFrame(backgroundFrame);
          backgroundFrame = null;
          previousTimestamp = 0;
          lastRenderTimestamp = 0;
        } else {
          scheduleBackground();
        }
      }, { threshold: 0 });
      authPageObserver.observe(authPage);
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (backgroundFrame !== null) window.cancelAnimationFrame(backgroundFrame);
        backgroundFrame = null;
        previousTimestamp = 0;
        lastRenderTimestamp = 0;
        return;
      }
      scheduleBackground();
    };

    const handleMotionPreferenceChange = () => {
      if (reducedMotionPreference.matches) {
        if (backgroundFrame !== null) window.cancelAnimationFrame(backgroundFrame);
        backgroundFrame = null;
        previousTimestamp = 0;
        lastRenderTimestamp = 0;
        return;
      }
      scheduleBackground();
    };

    if (supportsTilt) {
      authPage.addEventListener("pointermove", (event) => {
        const bounds = authPage.getBoundingClientRect();
        targetX = Math.max(-0.5, Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5));
        targetY = Math.max(-0.5, Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5));
        scheduleBackground();
      }, { passive: true });

      authPage.addEventListener("pointerleave", () => {
        targetX = 0;
        targetY = 0;
        scheduleBackground();
      }, { passive: true });
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    reducedMotionPreference.addEventListener("change", handleMotionPreferenceChange);
    scheduleBackground();
  }

  async function parseResponse(response) {
    const contentType = response.headers.get("content-type") || "";
    if (contentType.toLowerCase().includes("application/json")) {
      try { return await response.json(); } catch { return null; }
    }
    await response.text();
    return {
      success: false,
      message: `The API returned a non-JSON response (HTTP ${response.status}). Make sure the FastAPI server is running.`,
    };
  }

  function getErrorMessage(data, fallback = "Something went wrong. Please try again.") {
    if (!data) return fallback;
    if (data instanceof Error) return data.message || fallback;
    if (typeof data === "string") {
      const text = data.trim();
      return text && !/<html|internal server error|traceback/i.test(text) ? text : fallback;
    }
    if (typeof data.message === "string" && data.message.trim()) return data.message;
    if (typeof data.detail === "string" && data.detail.trim()) return data.detail;
    if (Array.isArray(data.detail)) {
      const messages = data.detail.map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item.msg === "string") return item.msg;
        return "Please check the information you entered.";
      }).filter(Boolean);
      return messages.join(" ") || fallback;
    }
    if (data.detail && typeof data.detail === "object") {
      const messages = Object.entries(data.detail).map(([field, value]) => {
        if (typeof value === "string") return value;
        if (value && typeof value.msg === "string") return value.msg;
        return `${field}: Please check this field.`;
      });
      return messages.join(" ") || fallback;
    }
    return fallback;
  }

  function setLoadingState(button, isLoading) {
    button.disabled = isLoading;
    button.classList.toggle("is-loading", isLoading);
    button.setAttribute("aria-busy", String(isLoading));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    formError.textContent = "";
    formError.classList.remove("is-success");
    const values = Object.fromEntries(new FormData(form).entries());
    const fallback = form.id === "registerForm" ? "Something went wrong while creating your account." : "Invalid email or password.";
    if (form.id === "registerForm") {
      if (!values.username.trim()) { formError.textContent = "Please enter a username."; return; }
      if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) { formError.textContent = "Please enter a valid email address."; return; }
      if (values.password.length < 8) { formError.textContent = "Password must be at least 8 characters."; return; }
    }
    if (form.id === "registerForm" && values.password !== values.confirm_password) {
      formError.textContent = "Passwords do not match.";
      return;
    }
    if (form.id === "registerForm") delete values.confirm_password;

    const endpoint = form.id === "registerForm" ? "/api/auth/register" : "/api/auth/login";
    const button = form.querySelector("button[type='submit']");
    isSubmitting = true;
    setLoadingState(button, true);

    try {
      const response = await fetch(BelupacitoApiConfig.url(endpoint), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      const data = await parseResponse(response);
      if (!response.ok || data?.success === false) {
        throw new Error(getErrorMessage(data, fallback));
      }
      if (form.id === "registerForm") {
        formError.textContent = data?.message || "Account created successfully.";
        formError.classList.add("is-success");
        setTimeout(() => { window.location.href = "/login"; }, 600);
        return;
      }
      sessionStorage.setItem("belupacito_token", data.access_token);
      window.location.href = "/welcome";
    } catch (error) {
      formError.classList.remove("is-success");
      formError.textContent = error.message === "Failed to fetch" ? "The service is unavailable right now. Please try again." : getErrorMessage(error, fallback);
      isSubmitting = false;
      setLoadingState(button, false);
    }
  });
});
