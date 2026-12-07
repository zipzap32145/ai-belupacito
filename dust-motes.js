(() => {
  const scene = document.querySelector(".welcome-screen, .auth-page");
  if (!scene) return;
  const initializedAttribute = "data-sparkle-animation-initialized";
  if (scene.hasAttribute(initializedAttribute)) return;
  const title = scene.querySelector(".welcome-title");

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  const sparkleCanvas = title ? document.createElement("canvas") : null;
  const sparkleContext = sparkleCanvas ? sparkleCanvas.getContext("2d") : null;
  scene.setAttribute(initializedAttribute, "");

  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    zIndex: "0",
    pointerEvents: "none",
    transformStyle: "preserve-3d",
    mixBlendMode: "screen",
  });
  scene.prepend(canvas);
  if (sparkleCanvas && sparkleContext) {
    sparkleCanvas.setAttribute("aria-hidden", "true");
    Object.assign(sparkleCanvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      zIndex: "2",
      pointerEvents: "none",
    });
    scene.append(sparkleCanvas);
  }

  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motes = [];
  const glowLights = [];
  const sweepParticles = [];
  const pointer = { x: -1, y: -1, active: false };
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let frame = null;
  let previousTime = 0;
  let elapsed = 0;
  let frameDelta = 0;
  let resizeObserver = null;
  let removalObserver = null;
  let sceneObserver = null;
  let sceneInView = !("IntersectionObserver" in window);
  let disposed = false;

  const random = (min, max) => min + Math.random() * (max - min);

  const sunlightBeams = [
    { angle: -17, width: 0.94, opacity: 0.62, delay: 0, period: 9, fadeIn: 0.65, hold: 3.2, fadeOut: 2.2, motion: 31, phase: 0.2 },
    { angle: -6, width: 1.04, opacity: 0.56, delay: 0.55, period: 9, fadeIn: 0.72, hold: 3.4, fadeOut: 2.5, motion: 34, phase: 1.7 },
  ];
  const titleSweep = {
    active: false,
    startedAt: 0,
    lastTriggered: -Infinity,
    lastEmission: -Infinity,
    progress: 0,
    intensity: 0,
    initialSweepPending: true,
  };
  const smoothStep = (value) => {
    const clamped = Math.max(0, Math.min(1, value));
    return clamped * clamped * clamped * (clamped * (clamped * 6 - 15) + 10);
  };

  const createSweepParticles = (x, bounds, intensity, time) => {
    for (let index = 0; index < 2; index += 1) {
      const depth = random(0.4, 1);
      sweepParticles.push({
        x,
        y: random(bounds.top + bounds.height * 0.12, bounds.bottom - bounds.height * 0.12),
        velocityX: random(0.045, 0.09) * bounds.width,
        velocityY: random(-4, 4),
        depth,
        size: random(0.7, 1.35),
        phase: random(0, Math.PI * 2),
        drift: random(1, 3.5),
        intensity: intensity * random(0.5, 0.85),
        age: 0,
        life: random(1.5, 1.9),
        born: time,
      });
    }
    if (sweepParticles.length > 80) sweepParticles.splice(0, sweepParticles.length - 80);
  };

  const drawSunlightRays = (sourceX, sourceY, centerAngle, time, titleBounds) => {
    const perspective = Math.min(width, height);
    let titleGlow = 0;

    context.save();
    context.globalCompositeOperation = "screen";

    for (let index = 0; index < sunlightBeams.length; index += 1) {
      const beam = sunlightBeams[index];
      const elapsed = time - beam.delay;
      if (elapsed < 0) continue;

      const cycle = elapsed % beam.period;
      const activeDuration = beam.fadeIn + beam.hold + beam.fadeOut;
      let opacity = 0;
      if (cycle < beam.fadeIn) {
        const progress = Math.max(0, Math.min(1, cycle / beam.fadeIn));
        opacity = 1 - (1 - progress) ** 3;
      } else if (cycle < beam.fadeIn + beam.hold) {
        opacity = 1;
      } else if (cycle < activeDuration) {
        opacity = 1 - smoothStep((cycle - beam.fadeIn - beam.hold) / beam.fadeOut);
      }
      if (opacity <= 0) continue;

      const drift = Math.sin(time * (Math.PI * 2 / beam.motion) + beam.phase) * 0.9
        + Math.sin(time * (Math.PI * 2 / (beam.motion * 1.7)) + beam.phase * 1.4) * 0.3;
      const angle = (centerAngle + beam.angle + drift) * Math.PI / 180;
      const directionX = Math.cos(angle);
      const directionY = Math.sin(angle);
      const distanceX = directionX > 0
        ? (width - sourceX) / directionX
        : directionX < 0 ? -sourceX / directionX : Infinity;
      const distanceY = directionY > 0
        ? (height - sourceY) / directionY
        : directionY < 0 ? -sourceY / directionY : Infinity;
      const length = Math.min(distanceX, distanceY);
      if (!Number.isFinite(length) || length <= 0) continue;

      const endX = sourceX + directionX * length;
      const endY = sourceY + directionY * length;
      const perpendicularX = -directionY;
      const perpendicularY = directionX;
      const bend = (
        Math.sin(time * (Math.PI * 2 / (beam.motion * 1.35)) + beam.phase) * 0.012
        + Math.sin(time * (Math.PI * 2 / (beam.motion * 2.1)) + beam.phase * 0.8) * 0.004
      ) * perspective;
      const controlX = (sourceX + endX) / 2 + perpendicularX * bend;
      const controlY = (sourceY + endY) / 2 + perpendicularY * bend;
      const rayWidth = Math.max(110, Math.min(270, length * (0.17 + index * 0.009)))
        * beam.width;
      const intensity = (0.66 - index * 0.065)
        * beam.opacity
        * (0.96 + 0.04 * Math.sin(time * 0.24 + beam.phase));
      context.globalAlpha = opacity;
      const points = [];
      const steps = 18;

      for (let step = 0; step <= steps; step += 1) {
        const progress = step / steps;
        const inverse = 1 - progress;
        const x = inverse * inverse * sourceX + 2 * inverse * progress * controlX + progress * progress * endX;
        const y = inverse * inverse * sourceY + 2 * inverse * progress * controlY + progress * progress * endY;
        const tangentX = 2 * inverse * (controlX - sourceX) + 2 * progress * (endX - controlX);
        const tangentY = 2 * inverse * (controlY - sourceY) + 2 * progress * (endY - controlY);
        const tangentLength = Math.hypot(tangentX, tangentY) || 1;
        const normalX = -tangentY / tangentLength;
        const normalY = tangentX / tangentLength;
        const widthAtPoint = rayWidth * (0.14 + 1.05 * progress ** 1.15);
        points.push({ x, y, normalX, normalY, width: widthAtPoint });
      }

      if (titleBounds) {
        for (const point of points) {
          const distanceX = Math.max(titleBounds.left - point.x, 0, point.x - titleBounds.right);
          const distanceY = Math.max(titleBounds.top - point.y, 0, point.y - titleBounds.bottom);
          const distance = Math.hypot(distanceX, distanceY);
          const reach = Math.max(22, point.width * 0.36);
          if (distance < reach) {
            const proximity = opacity * (1 - distance / reach);
            titleGlow = Math.max(titleGlow, proximity);
          }
        }
      }

      const rayGradient = context.createLinearGradient(sourceX, sourceY, endX, endY);
      rayGradient.addColorStop(0, `rgba(255, 255, 238, ${intensity * 0.34})`);
      rayGradient.addColorStop(0.12, `rgba(255, 249, 220, ${intensity * 0.56})`);
      rayGradient.addColorStop(0.48, `rgba(255, 244, 205, ${intensity * 0.5})`);
      rayGradient.addColorStop(0.78, `rgba(255, 242, 200, ${intensity * 0.3})`);
      rayGradient.addColorStop(0.94, `rgba(255, 239, 196, ${intensity * 0.12})`);
      rayGradient.addColorStop(1, "rgba(255, 239, 196, 0)");

      const fillRayLayer = (widthScale, alpha, blur) => {
        context.beginPath();
        points.forEach((point, pointIndex) => {
          const edgeX = point.x + point.normalX * point.width * widthScale;
          const edgeY = point.y + point.normalY * point.width * widthScale;
          if (pointIndex === 0) context.moveTo(edgeX, edgeY);
          else context.lineTo(edgeX, edgeY);
        });
        for (let pointIndex = points.length - 1; pointIndex >= 0; pointIndex -= 1) {
          const point = points[pointIndex];
          context.lineTo(
            point.x - point.normalX * point.width * widthScale,
            point.y - point.normalY * point.width * widthScale,
          );
        }
        context.closePath();
        context.fillStyle = rayGradient;
        context.globalAlpha = opacity * alpha;
        context.filter = `blur(${blur}px)`;
        context.fill();
        context.filter = "none";
      };

      fillRayLayer(1, 0.52, Math.min(42, 18 + rayWidth * 0.14));
      fillRayLayer(0.68, 0.58, Math.min(32, 12 + rayWidth * 0.09));
      fillRayLayer(0.34, 0.5, Math.min(24, 10 + rayWidth * 0.06));
    }

    const initialSweepReady = titleSweep.initialSweepPending
      && time >= (motionPreference.matches ? 0.42 : 0.35);
    const repeatSweepReady = !titleSweep.initialSweepPending
      && time - titleSweep.lastTriggered >= 4.8;
    const raySweepReady = !titleSweep.initialSweepPending
      && titleGlow > 0.12
      && time - titleSweep.lastTriggered >= 3.2;
    if (titleBounds && !titleSweep.active && (initialSweepReady || repeatSweepReady || raySweepReady)) {
      titleSweep.lastTriggered = time;
      titleSweep.initialSweepPending = false;
      titleSweep.active = true;
      titleSweep.startedAt = time;
      titleSweep.progress = 0;
      titleSweep.intensity = Math.max(titleGlow, 0.42);
    }

    if (titleSweep.active && titleBounds) {
      const duration = 2.8;
      const endHold = 0.18;
      const elapsed = time - titleSweep.startedAt;
      titleSweep.progress = Math.min(1, elapsed / duration);
      const progress = smoothStep(titleSweep.progress);
      const sweepX = titleBounds.left + (titleBounds.right - titleBounds.left) * progress;
      const fadeIn = smoothStep(Math.min(1, titleSweep.progress / 0.08));
      const fadeOut = 1 - smoothStep(Math.max(0, (elapsed - duration) / endHold));
      const beamBoost = Math.min(0.35, titleGlow * 0.35);
      const sweepAlpha = fadeIn * fadeOut
        * Math.min(1, (titleSweep.intensity + beamBoost) * 1.4);

      if (sweepAlpha > 0.01) {
        title.style.setProperty("--welcome-title-sweep-position", `${102 - progress * 104}%`);
        title.style.setProperty("--welcome-title-sweep-opacity", `${sweepAlpha}`);
        if (elapsed < duration && time - titleSweep.lastEmission > 0.055) {
          createSweepParticles(sweepX, titleBounds, sweepAlpha, time);
          titleSweep.lastEmission = time;
        }
      } else if (title) {
        title.style.setProperty("--welcome-title-sweep-opacity", "0");
      }

      if (elapsed >= duration + endHold) {
        titleSweep.active = false;
        if (title) title.style.setProperty("--welcome-title-sweep-opacity", "0");
      }
    }

    for (let index = sweepParticles.length - 1; index >= 0; index -= 1) {
      const particle = sweepParticles[index];
      particle.age = time - particle.born;
      const progress = Math.min(1, particle.age / particle.life);
      if (progress >= 1) {
        sweepParticles.splice(index, 1);
        continue;
      }

      const x = particle.x + particle.velocityX * particle.age;
      const y = particle.y + particle.velocityY * particle.age
        + Math.sin(progress * Math.PI * 2 + particle.phase) * (particle.drift || 0);
      const depthScale = 0.55 + particle.depth * 0.85;
      const radius = particle.size * depthScale;
      const fadeIn = smoothStep(Math.min(1, progress / 0.1));
      const fadeOut = 1 - smoothStep(Math.max(0, (progress - 0.32) / 0.68));
      const alpha = particle.intensity * (0.42 + particle.depth * 0.48) * fadeIn * fadeOut;
      if (![x, y, radius, alpha].every(Number.isFinite) || radius <= 0) {
        console.error("Skipping sparkle with invalid geometry.", { particle, x, y, radius, alpha });
        sweepParticles.splice(index, 1);
        continue;
      }
      if (alpha < 0.004) continue;

      const sparkContext = sparkleContext || context;
      sparkContext.save();
      sparkContext.globalCompositeOperation = "screen";
      const halo = sparkContext.createRadialGradient(x, y, 0, x, y, radius * 5.5);
      halo.addColorStop(0, `rgba(255, 255, 242, ${alpha * 0.78})`);
      halo.addColorStop(0.18, `rgba(255, 239, 194, ${alpha * 0.44})`);
      halo.addColorStop(1, "rgba(255, 224, 160, 0)");
      sparkContext.fillStyle = halo;
      sparkContext.beginPath();
      sparkContext.arc(x, y, radius * 5.5, 0, Math.PI * 2);
      sparkContext.fill();

      const core = sparkContext.createRadialGradient(
        x - radius * 0.3,
        y - radius * 0.35,
        radius * 0.05,
        x,
        y,
        radius * 1.5,
      );
      core.addColorStop(0, `rgba(255, 255, 250, ${alpha})`);
      core.addColorStop(0.36, `rgba(255, 247, 218, ${alpha * 0.82})`);
      core.addColorStop(1, `rgba(255, 220, 160, 0)`);
      sparkContext.fillStyle = core;
      sparkContext.beginPath();
      sparkContext.ellipse(x, y, radius, radius * 0.78, particle.phase, 0, Math.PI * 2);
      sparkContext.fill();
      sparkContext.restore();
    }

    context.restore();
    return titleGlow;
  };

  const resize = () => {
    const bounds = scene.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (sparkleCanvas && sparkleContext) {
      sparkleCanvas.width = Math.round(width * pixelRatio);
      sparkleCanvas.height = Math.round(height * pixelRatio);
      sparkleContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }

    const desiredCount = Math.max(20, Math.min(36, Math.round(width * height / 30000)));
    while (motes.length < desiredCount) {
      motes.push({
        x: Math.random(),
        y: Math.random(),
        depth: random(0.15, 1),
        radius: random(0.45, 1.7),
        driftX: random(8, 24),
        driftY: random(12, 36),
        phase: random(0, Math.PI * 2),
        speed: random(0.12, 0.48),
        brightness: random(0.35, 0.9),
      });
    }
    motes.length = desiredCount;
    const lightCount = Math.max(2, Math.min(4, Math.round(width / 520)));
    while (glowLights.length < lightCount) {
      glowLights.push({
        x: Math.random(),
        y: Math.random(),
        radius: random(24, 46),
        driftX: random(12, 30),
        driftY: random(7, 19),
        phase: random(0, Math.PI * 2),
        speed: random(0.12, 0.28),
        brightness: random(0.55, 0.9),
      });
    }
    glowLights.length = lightCount;
    draw(elapsed);
  };

  const draw = (time) => {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    if (sparkleContext) sparkleContext.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "screen";

    const isWelcome = scene.classList.contains("welcome-screen");
    const prefix = isWelcome ? "--welcome-" : "--auth-";
    const sceneStyle = getComputedStyle(scene);
    const sourceXPercent = Number.parseFloat(sceneStyle.getPropertyValue(`${prefix}sun-x`)) || 1;
    const sourceYPercent = Number.parseFloat(sceneStyle.getPropertyValue(`${prefix}sun-y`)) || 1;
    const beamAngle = Number.parseFloat(sceneStyle.getPropertyValue(`${prefix}beam-angle`)) || 52;
    const sourceX = width * sourceXPercent / 100;
    const sourceY = height * sourceYPercent / 100;
    const centerAngle = 90 - beamAngle;
    let titleBounds = null;
    if (isWelcome && title) {
      const titleRect = title.getBoundingClientRect();
      const sceneRect = scene.getBoundingClientRect();
      const left = titleRect.left - sceneRect.left;
      const top = titleRect.top - sceneRect.top;
      const right = titleRect.right - sceneRect.left;
      const bottom = titleRect.bottom - sceneRect.top;
      titleBounds = {
        left,
        top,
        right,
        bottom,
        width: right - left,
        height: bottom - top,
      };
    }
    const titleGlow = drawSunlightRays(sourceX, sourceY, centerAngle, time, titleBounds);
    if (title) {
      title.style.setProperty("--welcome-title-ray-alpha", `${0.08 + titleGlow * 0.56}`);
      title.style.setProperty("--welcome-title-ray-blur", `${7 + titleGlow * 25}px`);
    }

    for (const light of glowLights) {
      const phase = time * light.speed + light.phase;
      const depth = 0.35 + (Math.sin(phase * 0.55) + 1) * 0.325;
      const scale = 0.55 + depth * 1.05;
      const horizontalTravel = width + light.radius * 4;
      const verticalTravel = height + light.radius * 4;
      let x = (
        (light.x * horizontalTravel + time * light.driftX) % horizontalTravel
        + horizontalTravel
      ) % horizontalTravel - light.radius * 2
        + Math.sin(phase * 0.8) * light.driftX * 1.4;
      let y = (
        (light.y * verticalTravel - time * light.driftY) % verticalTravel
        + verticalTravel
      ) % verticalTravel - light.radius * 2
        + Math.cos(phase * 0.7) * light.driftY * 1.5;
      const proximity = pointer.active
        ? Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 240)
        : 0;
      const parallaxX = pointer.active ? (pointer.x / width - 0.5) * depth * -18 : 0;
      const parallaxY = pointer.active ? (pointer.y / height - 0.5) * depth * -14 : 0;
      x += parallaxX;
      y += parallaxY;

      const pulse = 0.82 + Math.sin(phase * 1.4) * 0.12 + proximity * 0.18;
      const halo = light.radius * scale * (2.4 + depth);
      const alpha = Math.min(0.22, light.brightness * pulse * (0.08 + depth * 0.06));
      const bloom = context.createRadialGradient(x, y, 0, x, y, halo);
      bloom.addColorStop(0, `rgba(255, 255, 238, ${alpha})`);
      bloom.addColorStop(0.08, `rgba(255, 241, 198, ${alpha * 0.8})`);
      bloom.addColorStop(0.32, `rgba(255, 217, 145, ${alpha * 0.28})`);
      bloom.addColorStop(1, "rgba(255, 210, 130, 0)");
      context.fillStyle = bloom;
      context.beginPath();
      context.arc(x, y, halo, 0, Math.PI * 2);
      context.fill();

      const coreRadius = light.radius * 0.06 * scale;
      const core = context.createRadialGradient(x, y, 0, x, y, coreRadius * 3);
      core.addColorStop(0, `rgba(255, 255, 245, ${Math.min(0.85, alpha * 2.8)})`);
      core.addColorStop(0.35, `rgba(255, 238, 193, ${alpha})`);
      core.addColorStop(1, "rgba(255, 238, 193, 0)");
      context.fillStyle = core;
      context.beginPath();
      context.arc(x, y, coreRadius * 3, 0, Math.PI * 2);
      context.fill();
    }

    for (const mote of motes) {
      const phase = time * mote.speed + mote.phase;
      const depth = mote.depth;
      const horizontalTravel = width + 36;
      const verticalTravel = height + 36;
      const perspectiveScale = 0.55 + depth * 1.2;
      let x = (
        (mote.x * horizontalTravel + time * mote.driftX) % horizontalTravel
        + horizontalTravel
      ) % horizontalTravel - 18 + Math.sin(phase) * 10;
      let y = (
        (mote.y * verticalTravel - time * mote.driftY) % verticalTravel
        + verticalTravel
      ) % verticalTravel - 18;
      const proximity = pointer.active
        ? Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 125)
        : 0;

      if (proximity > 0) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        x += (dx / distance) * proximity * (7 + depth * 10);
        y += (dy / distance) * proximity * (7 + depth * 10);
      }

      const twinkle = 0.72 + 0.28 * Math.sin(phase * 1.7);
      const glow = (mote.brightness + proximity * 0.55) * twinkle;
      const radius = mote.radius * perspectiveScale;
      const alpha = Math.min(0.92, glow * (0.35 + depth * 0.55));
      const halo = radius * (3 + depth * 2);
      const gradient = context.createRadialGradient(x, y, 0, x, y, halo);

      gradient.addColorStop(0, `rgba(255, 251, 226, ${alpha})`);
      gradient.addColorStop(0.18, `rgba(255, 224, 160, ${alpha * 0.56})`);
      gradient.addColorStop(1, "rgba(255, 224, 160, 0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, halo, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = `rgba(255, 255, 235, ${alpha})`;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalCompositeOperation = "source-over";
  };

  const animate = (timestamp) => {
    frame = null;
    if (scene.hidden || !sceneInView) {
      previousTime = 0;
      frameDelta = 0;
      return;
    }
    if (previousTime && timestamp - previousTime < 1000 / 20) {
      frame = window.requestAnimationFrame(animate);
      return;
    }
    frameDelta = previousTime ? Math.min(timestamp - previousTime, 40) / 1000 : 0;
    if (previousTime) {
      elapsed += frameDelta;
    }
    previousTime = timestamp;
    draw(elapsed);
    if (!document.hidden && !scene.hidden && sceneInView) frame = window.requestAnimationFrame(animate);
  };

  const scheduleDraw = () => {
    if (frame === null && !document.hidden && !scene.hidden && sceneInView) {
      frame = window.requestAnimationFrame(animate);
    }
  };

  const updateMotion = () => {
    if (document.hidden || scene.hidden || !sceneInView) {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      previousTime = 0;
      frameDelta = 0;
      if (!scene.hidden && sceneInView) draw(elapsed);
      return;
    }
    scheduleDraw();
  };

  const handlePointerMove = (event) => {
    const bounds = scene.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    pointer.active = true;
    if (motionPreference.matches) scheduleDraw();
  };

  const handlePointerLeave = () => {
    pointer.active = false;
    if (motionPreference.matches) scheduleDraw();
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    scene.removeEventListener("pointermove", handlePointerMove);
    scene.removeEventListener("pointerleave", handlePointerLeave);
    document.removeEventListener("visibilitychange", updateMotion);
    motionPreference.removeEventListener("change", updateMotion);
    window.removeEventListener("pagehide", handlePageHide);
    if (resizeObserver) resizeObserver.disconnect();
    if (removalObserver) removalObserver.disconnect();
    if (sceneObserver) sceneObserver.disconnect();
    canvas.remove();
    if (sparkleCanvas) sparkleCanvas.remove();
    scene.removeAttribute(initializedAttribute);
  };

  const handlePageHide = (event) => {
    if (!event.persisted) dispose();
  };

  scene.addEventListener("pointermove", handlePointerMove, { passive: true });
  scene.addEventListener("pointerleave", handlePointerLeave, { passive: true });
  document.addEventListener("visibilitychange", updateMotion);
  motionPreference.addEventListener("change", updateMotion);
  window.addEventListener("pagehide", handlePageHide);
  if ("IntersectionObserver" in window) {
    sceneObserver = new IntersectionObserver(([entry]) => {
      sceneInView = entry.isIntersecting;
      updateMotion();
    }, { threshold: 0 });
    sceneObserver.observe(scene);
  }
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(scene);
  removalObserver = new MutationObserver((mutations) => {
    if (!scene.isConnected) {
      dispose();
      return;
    }
    if (mutations.some((mutation) => mutation.target === scene && mutation.attributeName === "hidden")) {
      if (!scene.hidden) resize();
      updateMotion();
    }
  });
  let ancestor = scene.parentElement;
  while (ancestor) {
    removalObserver.observe(ancestor, { childList: true });
    ancestor = ancestor.parentElement;
  }
  removalObserver.observe(scene, { attributes: true, attributeFilter: ["hidden"] });
  resize();
  updateMotion();
})();
