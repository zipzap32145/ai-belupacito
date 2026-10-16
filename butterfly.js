document.addEventListener("DOMContentLoaded", () => {
  const page = document.querySelector(".auth-page, .welcome-screen");
  if (!page) return;

  let stage = page.querySelector(".butterfly-stage");
  if (!stage) {
    stage = document.createElement("div");
    stage.className = "butterfly-stage";
    stage.innerHTML = `
      <canvas class="butterfly-trail" aria-hidden="true"></canvas>
      <div class="login-butterfly" aria-hidden="true">
        <svg class="login-butterfly__art" viewBox="0 0 100 82" focusable="false">
          <defs>
            <linearGradient id="butterfly-upper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#ffffff"/><stop offset=".2" stop-color="#fff8e8"/>
              <stop offset=".48" stop-color="#ffd995"/><stop offset=".76" stop-color="#ffad45"/>
              <stop offset="1" stop-color="#ef6c20"/>
            </linearGradient>
            <linearGradient id="butterfly-lower" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#fffef8"/><stop offset=".32" stop-color="#fff0d0"/>
              <stop offset=".68" stop-color="#ffd28a"/><stop offset="1" stop-color="#f47e2a"/>
            </linearGradient>
            <linearGradient id="butterfly-body" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#8e431c"/><stop offset=".48" stop-color="#fff4d8"/>
              <stop offset="1" stop-color="#a94d1d"/>
            </linearGradient>
            <radialGradient id="butterfly-eyespot">
              <stop offset="0" stop-color="#ffffff"/><stop offset=".28" stop-color="#fff0c2"/>
              <stop offset=".58" stop-color="#ff9c35"/><stop offset="1" stop-color="#e86620"/>
            </radialGradient>
            <linearGradient id="butterfly-antennae" class="login-butterfly__antennae-gradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#fff8dd"/><stop offset=".38" stop-color="#aeeeff"/>
              <stop offset=".72" stop-color="#d2b8ff"/><stop offset="1" stop-color="#ffbd78"/>
            </linearGradient>
          </defs>
          <g class="login-butterfly__wings">
            <g class="login-butterfly__wing login-butterfly__wing--left">
              <path class="login-butterfly__upper-wing" d="M48 41C40 32 26 13 12 5 7 2 4 6 5 13 6 24 11 33 19 39 11 39 6 43 7 48 9 54 19 55 28 51 36 48 43 45 49 44Z"/>
              <g class="login-butterfly__tail login-butterfly__tail--left">
                <path class="login-butterfly__tail-shape" d="M17 64C13 70 10 77 5 91 15 83 18 74 21 67Z"/>
                <path class="login-butterfly__tail-vein" d="M17 66C13 73 10 81 7 88"/>
              </g>
              <path class="login-butterfly__lower-wing" d="M47 47C38 45 25 43 15 46 7 48 5 53 9 59 11 62 14 63 13 67 11 72 16 76 22 75 29 73 34 68 38 62 42 57 46 53 49 51Z"/>
              <path class="login-butterfly__vein" d="M47 42C34 34 19 16 8 7M46 43C34 38 18 27 6 17M45 44C32 42 17 37 7 32M42 46C31 47 18 48 8 46M47 49C34 47 21 46 12 48M46 50C35 52 21 57 10 57M44 53C36 59 29 68 21 74"/>
              <circle class="login-butterfly__eyespot" cx="20" cy="66" r="3.4"/>
            </g>
            <g class="login-butterfly__wing login-butterfly__wing--right">
              <path class="login-butterfly__upper-wing" d="M48 41C40 32 26 13 12 5 7 2 4 6 5 13 6 24 11 33 19 39 11 39 6 43 7 48 9 54 19 55 28 51 36 48 43 45 49 44Z"/>
              <g class="login-butterfly__tail login-butterfly__tail--right">
                <path class="login-butterfly__tail-shape" d="M17 64C13 70 10 77 5 91 15 83 18 74 21 67Z"/>
                <path class="login-butterfly__tail-vein" d="M17 66C13 73 10 81 7 88"/>
              </g>
              <path class="login-butterfly__lower-wing" d="M47 47C38 45 25 43 15 46 7 48 5 53 9 59 11 62 14 63 13 67 11 72 16 76 22 75 29 73 34 68 38 62 42 57 46 53 49 51Z"/>
              <path class="login-butterfly__vein" d="M47 42C34 34 19 16 8 7M46 43C34 38 18 27 6 17M45 44C32 42 17 37 7 32M42 46C31 47 18 48 8 46M47 49C34 47 21 46 12 48M46 50C35 52 21 57 10 57M44 53C36 59 29 68 21 74"/>
              <circle class="login-butterfly__eyespot" cx="20" cy="66" r="3.4"/>
            </g>
          </g>
          <g class="login-butterfly__body">
            <g class="login-butterfly__antennae">
              <path class="login-butterfly__antennae-stem" d="M49 36C45 25 40 12 29 8M51 36C55 25 60 12 71 8"/>
              <ellipse class="login-butterfly__antennae-club" cx="27" cy="8" rx="3.6" ry="2.25" transform="rotate(-28 27 8)"/>
              <ellipse class="login-butterfly__antennae-club" cx="73" cy="8" rx="3.6" ry="2.25" transform="rotate(28 73 8)"/>
              <circle class="login-butterfly__antennae-glint" cx="26.5" cy="7.4" r=".8"/>
              <circle class="login-butterfly__antennae-glint" cx="73.5" cy="7.4" r=".8"/>
            </g>
            <path class="login-butterfly__thorax" d="M50 34c-4 0-5 8-4 16s2 10 4 10 4-2 4-10-1-16-4-16Z"/>
            <path class="login-butterfly__abdomen" d="M48 56Q50 61 52 56l-1 10q-1 3-2 0Z"/>
          </g>
        </svg>
      </div>
      <div class="butterfly-controls" role="group" aria-label="Butterfly controls">
        <button class="butterfly-follow" type="button" aria-pressed="false" aria-label="Follow cursor (enable motion first)" disabled>Follow cursor</button>
        <button class="butterfly-motion" type="button" aria-pressed="true" aria-label="Enable butterfly motion">Enable motion</button>
      </div>
    `;
    page.append(stage);
  }

  const butterfly = stage.querySelector(".login-butterfly");
  const trail = stage.querySelector(".butterfly-trail");
  const followButton = stage.querySelector(".butterfly-follow");
  const motionButton = stage.querySelector(".butterfly-motion");
  if (!butterfly || !trail || !followButton || !motionButton) return;

  const context = trail.getContext("2d");
  if (!context) {
    console.error("Canvas 2D is unavailable; the butterfly trail will be disabled.");
    trail.hidden = true;
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const landmarks = page.matches(".welcome-screen")
    ? [...page.querySelectorAll(".welcome-title, .eyebrow, .welcome-copy, #startButton, .welcome-note")]
    : [...page.querySelectorAll(".auth-brand strong, .auth-card h1, .auth-lead, .auth-form label, .auth-form input, .auth-form .primary-button, .auth-switch a")];
  const particles = [];
  const position = { x: -120, y: innerHeight * 0.5 };
  let pointer = { x: innerWidth * 0.5, y: innerHeight * 0.5 };
  let following = false;
  let motionPaused = true;
  let entranceStarted = false;
  let pauseFlight = null;
  let segment = null;
  let landedUntil = 0;
  let animationFrame = null;
  let lastTimestamp = 0;
  let lastParticleTime = 0;
  let frameTime = 0;
  let landingsSinceCruise = 0;
  let heading = 0;
  let headingVelocity = 0;
  let previousX = position.x;
  let previousY = position.y;

  const resizeTrail = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    trail.width = Math.round(innerWidth * ratio);
    trail.height = Math.round(innerHeight * ratio);
    trail.style.width = `${innerWidth}px`;
    trail.style.height = `${innerHeight}px`;
    if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const addParticle = (x, y, travelX, travelY) => {
    const travelLength = Math.max(0.1, Math.hypot(travelX, travelY));
    const speed = 12 + Math.random() * 24;
    const colors = ["255,250,231", "255,174,92", "183,222,255"];
    const colorIndex = Math.random() < 0.62 ? 0 : (Math.random() < 0.72 ? 1 : 2);
    particles.push({
      x,
      y,
      vx: -(travelX / travelLength) * speed + (Math.random() - 0.5) * 12,
      vy: -(travelY / travelLength) * speed + (Math.random() - 0.5) * 12,
      radius: 1.2 + Math.random() * 2.2,
      color: colors[colorIndex],
      life: 0.62 + Math.random() * 0.42,
      age: 0,
    });
    if (particles.length > 68) particles.shift();
  };

  const drawTrail = (delta) => {
    if (!context) return;
    context.clearRect(0, 0, innerWidth, innerHeight);
    context.globalCompositeOperation = "lighter";
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.age += delta;
      if (particle.age >= particle.life) {
        particles.splice(index, 1);
        continue;
      }
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 12 * delta;
      const opacity = 1 - particle.age / particle.life;
      const radius = particle.radius * (0.7 + opacity * 0.6);
      context.beginPath();
      context.fillStyle = `rgba(${particle.color}, ${opacity * 0.2})`;
      context.shadowColor = `rgba(${particle.color}, ${opacity * 0.92})`;
      context.shadowBlur = 18;
      context.arc(particle.x, particle.y, radius * 2.2, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.fillStyle = `rgba(255, 252, 240, ${opacity * 0.86})`;
      context.shadowColor = `rgba(255, 164, 76, ${opacity * 0.8})`;
      context.shadowBlur = 8;
      context.arc(particle.x, particle.y, radius * 0.62, 0, Math.PI * 2);
      context.fill();
    }
    context.shadowBlur = 0;
    context.globalCompositeOperation = "source-over";
  };

  const randomPoint = () => {
    return {
      x: Math.min(innerWidth * 0.5, 64) + Math.random() * Math.max(1, innerWidth - Math.min(innerWidth, 128)),
      y: Math.min(innerHeight * 0.5, 64) + Math.random() * Math.max(1, innerHeight - Math.min(innerHeight, 128)),
    };
  };

  const keepOnscreen = (point) => {
    const marginX = Math.min(64, innerWidth * 0.25);
    const marginY = Math.min(58, innerHeight * 0.25);
    return {
      x: Math.max(marginX, Math.min(innerWidth - marginX, point.x)),
      y: Math.max(marginY, Math.min(innerHeight - marginY, point.y)),
    };
  };

  const flightDuration = (destination, maxSpeed, minimum) => {
    const distance = Math.hypot(destination.x - position.x, destination.y - position.y);
    return Math.max(minimum, distance * 1500 / maxSpeed);
  };

  const randomLandmark = () => {
    const visible = landmarks.filter((element) => {
      const bounds = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return bounds.width > 0 && bounds.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    });
    if (!visible.length) return randomPoint();

    const target = visible[Math.floor(Math.random() * visible.length)];
    const bounds = target.getBoundingClientRect();
    const insetX = Math.min(10, bounds.width * 0.15);
    return keepOnscreen({
      x: bounds.left + insetX + Math.random() * Math.max(1, bounds.width - insetX * 2),
      y: bounds.top + Math.random() * Math.max(1, bounds.height) - 8,
    });
  };

  const beginFlight = (destination, now, duration, shouldLand, allowOffscreen = false) => {
    const dx = destination.x - position.x;
    const dy = destination.y - position.y;
    const curve = (Math.random() - 0.5) * Math.min(allowOffscreen ? 80 : 190, Math.hypot(dx, dy) * (allowOffscreen ? 0.16 : 0.42));
    const distance = Math.max(1, Math.hypot(dx, dy));
    const perpendicularX = -dy / distance;
    const perpendicularY = dx / distance;
    segment = {
      fromX: position.x,
      fromY: position.y,
      toX: destination.x,
      toY: destination.y,
      control1X: position.x + dx * 0.32 + perpendicularX * curve,
      control1Y: position.y + dy * 0.32 + perpendicularY * curve,
      control2X: position.x + dx * 0.72 + perpendicularX * curve,
      control2Y: position.y + dy * 0.72 + perpendicularY * curve,
      start: now,
      duration,
      shouldLand,
      allowOffscreen,
    };
    butterfly.classList.remove("is-landed");
  };

  const parkButterfly = () => {
    pauseFlight = null;
    segment = null;
    Object.assign(position, { x: -120, y: innerHeight * 0.5 });
    previousX = position.x;
    previousY = position.y;
    heading = 0;
    headingVelocity = 0;
    butterfly.style.left = `${position.x}px`;
    butterfly.style.top = `${position.y}px`;
    butterfly.style.setProperty("--butterfly-yaw", "0deg");
    butterfly.classList.remove("is-visible");
    butterfly.classList.add("is-motion-paused");
    particles.length = 0;
    if (context) context.clearRect(0, 0, innerWidth, innerHeight);
  };

  const followPointer = (event) => {
    pointer = keepOnscreen({ x: event.clientX - 8, y: event.clientY - 22 });
  };

  const pageIsActive = () => !page.hidden && page.getClientRects().length > 0;

  const setFollowing = (enabled) => {
    if (motionPaused && enabled) return;
    following = enabled;
    followButton.setAttribute("aria-pressed", String(enabled));
    followButton.textContent = enabled ? "Stop following" : "Follow cursor";
    followButton.setAttribute("aria-label", enabled ? "Stop following cursor" : "Follow cursor");
    if (enabled) {
      const now = performance.now();
      beginFlight(pointer, now, 1100, false);
    } else {
      segment = null;
      scheduleCruise(performance.now());
    }
    scheduleFrame();
  };

  const setMotionPaused = (paused, animateExit = true) => {
    if (paused === motionPaused && !pauseFlight) return;
    const wasPaused = motionPaused;
    motionPaused = paused;
    if (paused) {
      if (animateExit) {
        pauseFlight = "exit";
        beginFlight({ x: -120, y: innerHeight * 0.5 }, performance.now(), 900, false);
      } else {
        parkButterfly();
      }
      followButton.disabled = true;
      followButton.setAttribute("aria-pressed", String(following));
      followButton.textContent = following ? "Stop following" : "Follow cursor";
      followButton.setAttribute("aria-label", following
        ? "Stop following cursor (resume motion first)"
        : "Follow cursor (resume motion first)");
      if (!animateExit) page.classList.remove("butterfly-motion-enabled");
      motionButton.disabled = false;
    } else {
      if (!wasPaused) {
        butterfly.classList.remove("is-motion-paused");
        followButton.disabled = false;
      } else {
        pauseFlight = "return";
        butterfly.classList.remove("is-motion-paused");
        butterfly.classList.add("is-visible");
        page.classList.toggle("butterfly-motion-enabled", reducedMotion.matches);
        beginFlight(keepOnscreen(randomPoint()), performance.now(), 1050, false, true);
        motionButton.disabled = true;
      }
    }
    motionButton.setAttribute("aria-pressed", String(paused));
    motionButton.textContent = paused
      ? (reducedMotion.matches ? "Enable motion" : "Resume motion")
      : "Pause motion";
    motionButton.setAttribute("aria-label", paused
      ? (reducedMotion.matches ? "Enable butterfly motion despite reduced-motion preference" : "Resume butterfly motion")
      : "Pause butterfly motion");
    scheduleFrame();
  };

  const scheduleCruise = (now) => {
    if (following || motionPaused) return;
    const land = landingsSinceCruise < 2 && Math.random() < 0.7;
    const destination = land ? randomLandmark() : randomPoint();
    if (!land) landingsSinceCruise = 0;
    beginFlight(destination, now, flightDuration(destination, 190, 3200), land);
  };

  const startEntrance = () => {
    if (entranceStarted || document.hidden || !pageIsActive() || motionPaused) return;
    entranceStarted = true;
    const destination = keepOnscreen(randomPoint());
    const enterFromLeft = Math.random() < 0.5;
    Object.assign(position, {
      x: enterFromLeft ? -120 : innerWidth + 120,
      y: keepOnscreen({
        x: destination.x,
        y: destination.y + (Math.random() - 0.5) * Math.min(180, innerHeight * 0.3),
      }).y,
    });
    previousX = position.x;
    previousY = position.y;
    butterfly.style.left = `${position.x}px`;
    butterfly.style.top = `${position.y}px`;
    butterfly.classList.add("is-visible");
    beginFlight(destination, performance.now(), flightDuration(destination, 175, 3600), false, true);
    scheduleFrame();
  };

  const updateButterfly = (now, delta) => {
    let targetHeading = null;
    if (following && !pauseFlight) {
      const ease = 1 - Math.exp(-delta / 380);
      position.x += (pointer.x - position.x) * ease;
      position.y += (pointer.y - position.y) * ease;
      butterfly.classList.remove("is-landed");
    } else if (!motionPaused || pauseFlight) {
      if (!segment && now >= landedUntil && !motionPaused) scheduleCruise(now);
      if (segment) {
        const raw = Math.min(1, Math.max(0, (now - segment.start) / segment.duration));
        const eased = raw * raw * (3 - 2 * raw);
        const inverse = 1 - eased;
        const pathX = inverse ** 3 * segment.fromX
          + 3 * inverse ** 2 * eased * segment.control1X
          + 3 * inverse * eased ** 2 * segment.control2X
          + eased ** 3 * segment.toX;
        const pathY = inverse ** 3 * segment.fromY
          + 3 * inverse ** 2 * eased * segment.control1Y
          + 3 * inverse * eased ** 2 * segment.control2Y
          + eased ** 3 * segment.toY;
        const tangentT = Math.min(1, eased + 0.035);
        const tangentInverse = 1 - tangentT;
        const tangentX = 3 * tangentInverse ** 2 * (segment.control1X - segment.fromX)
          + 6 * tangentInverse * tangentT * (segment.control2X - segment.control1X)
          + 3 * tangentT ** 2 * (segment.toX - segment.control2X);
        const tangentY = 3 * tangentInverse ** 2 * (segment.control1Y - segment.fromY)
          + 6 * tangentInverse * tangentT * (segment.control2Y - segment.control1Y)
          + 3 * tangentT ** 2 * (segment.toY - segment.control2Y);
        if (Math.hypot(tangentX, tangentY) > 0.1) {
          targetHeading = Math.atan2(tangentY, tangentX) * 180 / Math.PI + 90;
        }
        const bob = Math.sin(now / 340) * (segment.shouldLand ? 1.5 : 3.5) * (1 - raw);
        const nextPosition = { x: pathX, y: pathY + bob };
        Object.assign(position, segment.allowOffscreen || pauseFlight ? nextPosition : keepOnscreen(nextPosition));

        if (raw === 1) {
          const shouldLand = segment.shouldLand;
          segment = null;
          if (pauseFlight === "exit") {
            parkButterfly();
            page.classList.remove("butterfly-motion-enabled");
          } else if (pauseFlight === "return") {
            pauseFlight = null;
            motionPaused = false;
            butterfly.classList.remove("is-motion-paused");
            followButton.disabled = false;
            followButton.setAttribute("aria-pressed", String(following));
            followButton.textContent = following ? "Stop following" : "Follow cursor";
            followButton.setAttribute("aria-label", following ? "Stop following cursor" : "Follow cursor");
            motionButton.disabled = false;
            motionButton.setAttribute("aria-pressed", "false");
            motionButton.textContent = "Pause motion";
            motionButton.setAttribute("aria-label", "Pause butterfly motion");
            page.classList.toggle("butterfly-motion-enabled", reducedMotion.matches);
            landedUntil = now;
          } else if (shouldLand) {
            butterfly.classList.add("is-landed");
            landedUntil = now + 1100 + Math.random() * 1400;
            landingsSinceCruise += 1;
          } else {
            landedUntil = now + 180;
          }
        }
      }
    }

    const travelX = position.x - previousX;
    const travelY = position.y - previousY;
    if (targetHeading === null && Math.hypot(travelX, travelY) > 0.08) {
      targetHeading = Math.atan2(travelY, travelX) * 180 / Math.PI + 90;
    }

    const deltaSeconds = delta / 1000;
    if (targetHeading !== null) {
      const shortestTurn = (((targetHeading - heading) % 360) + 540) % 360 - 180;
      const acceleration = Math.max(-3200, Math.min(3200, shortestTurn * 36 - headingVelocity * 12));
      headingVelocity = Math.max(-480, Math.min(480, headingVelocity + acceleration * deltaSeconds));
      const turnStep = headingVelocity * deltaSeconds;
      if (Math.abs(turnStep) >= Math.abs(shortestTurn)) {
        heading = targetHeading;
        headingVelocity = 0;
      } else {
        heading += turnStep;
      }
      heading = (heading % 360 + 360) % 360;
      butterfly.style.setProperty("--butterfly-yaw", `${heading}deg`);
    } else {
      headingVelocity *= Math.exp(-deltaSeconds * 10);
    }
    previousX = position.x;
    previousY = position.y;

    butterfly.style.left = `${position.x}px`;
    butterfly.style.top = `${position.y}px`;
    if (
      !butterfly.classList.contains("is-landed")
      && now - lastParticleTime > 38
      && Math.hypot(travelX, travelY) > 0.08
    ) {
      addParticle(position.x, position.y, travelX, travelY);
      lastParticleTime = now;
    }
  };

  const animate = (timestamp) => {
    animationFrame = null;
    if (lastTimestamp && timestamp - lastTimestamp < 1000 / 30) {
      animationFrame = window.requestAnimationFrame(animate);
      return;
    }
    const delta = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
    lastTimestamp = timestamp;
    frameTime = timestamp;
    updateButterfly(timestamp, delta * 1000);
    drawTrail(delta);
    if (!document.hidden && pageIsActive() && (!motionPaused || pauseFlight)) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  };

  function scheduleFrame() {
    if (animationFrame === null && !document.hidden && pageIsActive() && (!motionPaused || pauseFlight)) {
      animationFrame = window.requestAnimationFrame(animate);
    }
  }

  followButton.addEventListener("click", () => setFollowing(!following));
  motionButton.addEventListener("click", () => setMotionPaused(!motionPaused));
  document.addEventListener("pointermove", followPointer, { passive: true });
  window.addEventListener("resize", resizeTrail);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
      animationFrame = null;
      lastTimestamp = 0;
      return;
    }
    startEntrance();
    scheduleFrame();
  });
  if (page.matches(".welcome-screen")) {
    new MutationObserver(() => {
      if (!pageIsActive()) {
        if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
        animationFrame = null;
        lastTimestamp = 0;
        particles.length = 0;
        if (context) context.clearRect(0, 0, innerWidth, innerHeight);
      } else if (!motionPaused || pauseFlight) {
        if (!entranceStarted) {
          startEntrance();
        } else if (!pauseFlight) {
          segment = null;
          landedUntil = 0;
          if (!motionPaused) scheduleCruise(performance.now());
        }
        scheduleFrame();
      }
    }).observe(page, { attributes: true, attributeFilter: ["hidden"] });
  }
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      setMotionPaused(true, false);
    } else {
      page.classList.remove("butterfly-motion-enabled");
      motionButton.textContent = motionPaused ? "Resume motion" : "Pause motion";
      motionButton.setAttribute("aria-label", motionPaused ? "Resume butterfly motion" : "Pause butterfly motion");
    }
  });

  resizeTrail();
  followButton.disabled = true;
  followButton.setAttribute("aria-label", "Follow cursor (enable motion first)");
  motionButton.setAttribute("aria-pressed", "true");
  motionButton.textContent = "Enable motion";
  motionButton.setAttribute("aria-label", "Enable butterfly motion");
  page.classList.toggle("butterfly-motion-enabled", reducedMotion.matches && !motionPaused);
  parkButterfly();
  startEntrance();
  scheduleFrame();
});
