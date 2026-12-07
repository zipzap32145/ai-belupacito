const token = sessionStorage.getItem("belupacito_token");
let isNavigating = false;

function navigateTo(path) {
  if (isNavigating) return;
  isNavigating = true;
  window.location.replace(path);
}

if (!token) navigateTo("/login");

const welcomeScreen = document.getElementById("welcomeScreen");
const chatScreen = document.getElementById("chatScreen");
const aboutSection = document.getElementById("aboutSection");
const careFeaturesSection = document.getElementById("careFeatures");
const startButton = document.getElementById("startButton");
const newChatButton = document.getElementById("newChatButton");
const clearConversationButton = document.getElementById("clearConversationButton");
const logoutButton = document.getElementById("logoutButton");
const menuButton = document.getElementById("menuButton");
const sidePanel = document.getElementById("sidePanel");
const messages = document.getElementById("messages");
const composer = document.getElementById("composer");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const recentConversations = document.getElementById("recentConversations");
const userGreeting = document.getElementById("userGreeting");
const petChoices = document.querySelectorAll("[data-pet-type]");
const fishPrompts = document.getElementById("fishPrompts");
let hasMoreConversationMessages = false;
let oldestConversationMessageId = null;
let loadingOlderMessages = false;
const loadOlderMessagesButton = document.createElement("button");
loadOlderMessagesButton.className = "load-older-messages";
loadOlderMessagesButton.type = "button";
loadOlderMessagesButton.textContent = "Load older messages";
loadOlderMessagesButton.hidden = true;
messages.appendChild(loadOlderMessagesButton);
loadOlderMessagesButton.addEventListener("click", loadOlderConversationMessages);

if (aboutSection && careFeaturesSection) {
  const revealTargets = [aboutSection, careFeaturesSection];
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.documentElement.classList.add("about-reveal-enabled");
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    revealTargets.forEach((section) => revealObserver.observe(section));
  } else {
    revealTargets.forEach((section) => section.classList.add("is-visible"));
  }

  const aboutVisual = aboutSection.querySelector(".about-visual");
  if (aboutVisual && window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
    let pointerFrame = 0;
    let pointerX = 0;
    let pointerY = 0;
    aboutVisual.addEventListener("pointermove", (event) => {
      const bounds = aboutVisual.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 7;
      pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * -7;
      if (pointerFrame) return;
      pointerFrame = window.requestAnimationFrame(() => {
        pointerFrame = 0;
        aboutVisual.style.setProperty("--tilt-y", `${pointerX}deg`);
        aboutVisual.style.setProperty("--tilt-x", `${pointerY}deg`);
      });
    }, { passive: true });
    aboutVisual.addEventListener("pointerleave", () => {
      if (pointerFrame) window.cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      aboutVisual.style.setProperty("--tilt-x", "0deg");
      aboutVisual.style.setProperty("--tilt-y", "0deg");
    }, { passive: true });
  }
}
let conversation = [];
let currentConversationId = null;
let selectedPetType = null;
let waiting = false;
let activeChatController = null;

function setChatGenerating(isGenerating) {
  sendButton.classList.toggle("is-generating", isGenerating);
  sendButton.setAttribute("aria-label", isGenerating ? "Stop generating response" : "Send message");
  sendButton.title = isGenerating ? "Stop generating response" : "Send message";
}

if (welcomeScreen) {
  const supportsPointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let backgroundFrame = null;
  let previousTimestamp = 0;
  let elapsed = 15;
  let lastRenderTimestamp = 0;
  let welcomeInView = !("IntersectionObserver" in window);

  const animateWelcomeBackground = (timestamp) => {
    backgroundFrame = null;
    if (document.hidden || welcomeScreen.hidden || !welcomeInView) {
      previousTimestamp = 0;
      lastRenderTimestamp = 0;
      return;
    }
    if (lastRenderTimestamp && timestamp - lastRenderTimestamp < 1000 / 24) {
      backgroundFrame = window.requestAnimationFrame(animateWelcomeBackground);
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
    welcomeScreen.style.setProperty("--welcome-sun-x", `${sunX}%`);
    welcomeScreen.style.setProperty("--welcome-sun-y", `${sunY}%`);
    welcomeScreen.style.setProperty("--welcome-light-x", `${motionX * -22}px`);
    welcomeScreen.style.setProperty("--welcome-light-y", `${motionY * -16}px`);
    welcomeScreen.style.setProperty("--welcome-foreground-x", `${motionX * 26}px`);
    welcomeScreen.style.setProperty("--welcome-foreground-y", `${motionY * 20}px`);
    welcomeScreen.style.setProperty("--welcome-beam-angle", `${52 + Math.sin(curvePhase) * 3 + currentX * 4}deg`);
    welcomeScreen.style.setProperty("--welcome-beam-distance", `${1.07 + Math.cos(curvePhase * 2) * 0.022 - currentY * 0.04}`);
    welcomeScreen.style.setProperty("--welcome-beam-rotate-x", `${motionY * -6}deg`);
    welcomeScreen.style.setProperty("--welcome-beam-rotate-y", `${motionX * 4}deg`);
    if (!document.hidden && welcomeInView) backgroundFrame = window.requestAnimationFrame(animateWelcomeBackground);
  };

  const scheduleWelcomeBackground = () => {
    if (backgroundFrame === null && !document.hidden && !welcomeScreen.hidden && welcomeInView) {
      backgroundFrame = window.requestAnimationFrame(animateWelcomeBackground);
    }
  };

  if ("IntersectionObserver" in window) {
    const welcomeObserver = new IntersectionObserver(([entry]) => {
      welcomeInView = entry.isIntersecting;
      if (!welcomeInView) {
        if (backgroundFrame !== null) window.cancelAnimationFrame(backgroundFrame);
        backgroundFrame = null;
        previousTimestamp = 0;
        lastRenderTimestamp = 0;
      } else {
        scheduleWelcomeBackground();
      }
    }, { threshold: 0 });
    welcomeObserver.observe(welcomeScreen);
  }

  const handleWelcomeVisibilityChange = () => {
    if (document.hidden) {
      if (backgroundFrame !== null) window.cancelAnimationFrame(backgroundFrame);
      backgroundFrame = null;
      previousTimestamp = 0;
      lastRenderTimestamp = 0;
      return;
    }
    scheduleWelcomeBackground();
  };

  if (supportsPointer) {
    welcomeScreen.addEventListener("pointermove", (event) => {
      const bounds = welcomeScreen.getBoundingClientRect();
      targetX = Math.max(-0.5, Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5));
      targetY = Math.max(-0.5, Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5));
      scheduleWelcomeBackground();
    }, { passive: true });

    welcomeScreen.addEventListener("pointerleave", () => {
      targetX = 0;
      targetY = 0;
      scheduleWelcomeBackground();
    }, { passive: true });
  }

  document.addEventListener("visibilitychange", handleWelcomeVisibilityChange);
  scheduleWelcomeBackground();
}

function timestamp(value) {
  return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(value ? new Date(value) : new Date());
}

function formatReply(text) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const formatted = escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/^#{1,3}\s+(.+)$/gm, "<strong>$1</strong>");
  return formatted.split(/\n\s*\n/).map((block) => {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return "";
    const content = [];
    let paragraph = [];
    let listType = null;
    let listStart = 1;
    let listItems = [];

    const flushParagraph = () => {
      if (!paragraph.length) return;
      content.push(`<p>${paragraph.join("<br>")}</p>`);
      paragraph = [];
    };
    const flushList = () => {
      if (!listItems.length) return;
      const tag = listType === "ordered" ? "ol" : "ul";
      const start = tag === "ol" && listStart !== 1 ? ` start="${listStart}"` : "";
      content.push(`<${tag}${start}>${listItems.map((item) => `<li>${item}</li>`).join("")}</${tag}>`);
      listType = null;
      listItems = [];
      listStart = 1;
    };

    lines.forEach((line) => {
      const ordered = line.match(/^(\d+)[.)]\s+(.+)$/);
      const unordered = line.match(/^[-•]\s+(.+)$/);
      const type = ordered ? "ordered" : unordered ? "unordered" : null;
      if (!type) {
        flushList();
        paragraph.push(line);
        return;
      }

      flushParagraph();
      if (listType && listType !== type) flushList();
      if (!listType) {
        listType = type;
        listStart = ordered ? Number(ordered[1]) : 1;
      }
      listItems.push(ordered ? ordered[2] : unordered[1]);
    });

    flushParagraph();
    flushList();
    return content.join("");
  }).join("");
}

function revealAssistantResponse(message, text, signal) {
  const textContainer = message.querySelector(".message-text");
  textContainer.innerHTML = formatReply(text);
  const walker = document.createTreeWalker(textContainer, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let totalCharacters = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const value = node.nodeValue || "";
    textNodes.push({ node, value });
    totalCharacters += value.length;
    node.nodeValue = "";
  }
  if (!totalCharacters) return Promise.resolve();
  const listItems = textContainer.querySelectorAll("li");
  listItems.forEach((item) => item.classList.add("is-revealing"));

  return new Promise((resolve) => {
    let nodeIndex = 0;
    let nodeOffset = 0;
    let revealedCharacters = 0;
    let elapsed = 0;
    let previousTimestamp = null;
    let followResponse = true;
    let frameId = null;

    const finish = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      listItems.forEach((item) => item.classList.remove("is-revealing", "has-revealed-text"));
      signal.removeEventListener("abort", finish);
      resolve();
    };

    const revealFrame = (timestamp) => {
      frameId = null;
      if (signal.aborted) {
        finish();
        return;
      }
      const delta = previousTimestamp === null ? 0 : Math.min(timestamp - previousTimestamp, 50);
      previousTimestamp = timestamp;
      elapsed += delta;
      const targetCharacters = Math.min(totalCharacters, Math.floor(elapsed * 0.25));
      followResponse = followResponse
        && messages.scrollHeight - messages.scrollTop - messages.clientHeight < 80;

      while (revealedCharacters < targetCharacters && nodeIndex < textNodes.length) {
        const { node, value } = textNodes[nodeIndex];
        const count = Math.min(targetCharacters - revealedCharacters, value.length - nodeOffset);
        nodeOffset += count;
        revealedCharacters += count;
        node.nodeValue = value.slice(0, nodeOffset);
        if (count > 0) node.parentElement?.closest("li")?.classList.add("has-revealed-text");
        if (nodeOffset === value.length) {
          nodeIndex += 1;
          nodeOffset = 0;
        }
      }

      if (followResponse) messages.scrollTop = messages.scrollHeight;
      if (revealedCharacters >= totalCharacters) {
        finish();
      } else {
        frameId = window.requestAnimationFrame(revealFrame);
      }
    };

    signal.addEventListener("abort", finish, { once: true });
    if (signal.aborted) finish();
    else frameId = window.requestAnimationFrame(revealFrame);
  });
}

const liquidEmblems = new Set();
let liquidAnimationTimer = null;

function isEmblemVisible(svg) {
  if (!svg.isConnected || !svg.getClientRects().length) return false;
  const bounds = svg.getBoundingClientRect();
  return bounds.width > 0 && bounds.height > 0
    && bounds.bottom > 0 && bounds.right > 0
    && bounds.top < window.innerHeight && bounds.left < window.innerWidth;
}

function scheduleLiquidEmblems() {
  if (
    liquidAnimationTimer !== null
    || document.hidden
    || ![...liquidEmblems].some(isEmblemVisible)
  ) return;
  liquidAnimationTimer = window.setTimeout(() => {
    liquidAnimationTimer = null;
    if (!document.hidden) animateLiquidEmblems(performance.now());
  }, 1000 / 30);
}

function animateLiquidEmblems(timestamp) {
  if (document.hidden) return;

  const elapsed = timestamp / 1000;
  liquidEmblems.forEach((svg) => {
    if (!svg.isConnected) {
      liquidEmblems.delete(svg);
      return;
    }
    if (!isEmblemVisible(svg)) return;

    const path = svg.querySelector("[data-liquid-path]");
    if (!path) return;
    const points = [];
    const segments = 32;
    for (let index = 0; index < segments; index += 1) {
      const angle = (index / segments) * Math.PI * 2;
      const radius = 38
        + 1.5 * Math.sin(3 * angle - elapsed * 1.65)
        + 0.75 * Math.sin(5 * angle + elapsed * 1.2)
        + 0.35 * Math.sin(2 * angle - elapsed * 0.82)
        + 0.15 * Math.sin(7 * angle + elapsed * 0.48);
      points.push({
        x: 50 + Math.cos(angle) * radius,
        y: 50 + Math.sin(angle) * radius,
      });
    }

    let pathData = `M${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    points.forEach((point, index) => {
      const previous = points[(index - 1 + segments) % segments];
      const next = points[(index + 1) % segments];
      const afterNext = points[(index + 2) % segments];
      const controlOne = {
        x: point.x + (next.x - previous.x) / 6,
        y: point.y + (next.y - previous.y) / 6,
      };
      const controlTwo = {
        x: next.x - (afterNext.x - point.x) / 6,
        y: next.y - (afterNext.y - point.y) / 6,
      };
      pathData += ` C${controlOne.x.toFixed(2)} ${controlOne.y.toFixed(2)} ${controlTwo.x.toFixed(2)} ${controlTwo.y.toFixed(2)} ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
    });
    path.setAttribute("d", `${pathData} Z`);
    const gradient = svg.querySelector("linearGradient");
    if (gradient) {
      gradient.setAttribute("gradientTransform", `rotate(${(Math.sin(elapsed * 0.65) * 7).toFixed(2)} 50 50)`);
    }
  });

  scheduleLiquidEmblems();
}

function registerLiquidEmblem(svg) {
  if (!svg) return;
  liquidEmblems.add(svg);
  scheduleLiquidEmblems();
}

function handleLiquidVisibilityChange() {
  if (document.hidden && liquidAnimationTimer !== null) {
    window.clearTimeout(liquidAnimationTimer);
    liquidAnimationTimer = null;
  } else {
    scheduleLiquidEmblems();
  }
}

document.addEventListener("visibilitychange", handleLiquidVisibilityChange);
registerLiquidEmblem(document.querySelector(".brand-mark"));

function addMessage(role, text, isHtml = false, createdAt = null, insertBefore = null, scrollToBottom = true) {
  const item = document.createElement("article");
  item.className = `message ${role}`;
  const avatar = role === "user"
    ? '<svg class="ui-icon" viewBox="0 0 24 24"><use href="#icon-user"></use></svg>'
    : '<svg class="chat-emblem" viewBox="0 0 100 100"><path class="emblem-outline" data-liquid-path fill="none" stroke="#24745c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M50 12 C70 12 88 30 88 50 C88 70 70 88 50 88 C30 88 12 70 12 50 C12 30 30 12 50 12 Z"/></svg>';
  item.innerHTML = `<div class="avatar" aria-hidden="true">${avatar}</div><div class="message-body"><div class="message-meta"><strong>${role === "user" ? "You" : "Belupacito"}</strong><span>${timestamp(createdAt)}</span></div><div class="message-text">${isHtml ? text : formatReply(text)}</div></div>`;
  messages.insertBefore(item, insertBefore);
  registerLiquidEmblem(item.querySelector(".chat-emblem"));
  if (scrollToBottom) messages.scrollTop = messages.scrollHeight;
  return item;
}

function resetMessages() {
  messages.replaceChildren(loadOlderMessagesButton);
  loadOlderMessagesButton.hidden = true;
  loadOlderMessagesButton.disabled = false;
  loadOlderMessagesButton.textContent = "Load older messages";
  hasMoreConversationMessages = false;
  oldestConversationMessageId = null;
  loadingOlderMessages = false;
}

function showWelcomeMessage() {
  resetMessages();
  addMessage("assistant", "Hi, I’m Belupacito. I can help you understand what your pet’s symptoms may indicate, what to watch for, and when a veterinarian may be needed.\n\nWhat’s happening with your pet today?");
}

function showTyping() {
  const message = addMessage("assistant", '<div class="typing" role="status" aria-label="Belupacito is typing"><i></i><i></i><i></i></div>', true);
  message.classList.add("is-typing");
  return message;
}

async function api(path, options = {}) {
  const isChatRequest = path === "/api/chat";
  const requestStarted = performance.now();
  if (isChatRequest) console.info("[CHAT] Browser request starting");
  let response;
  try {
    response = await fetch(BelupacitoApiConfig.url(path), { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  } catch (error) {
    if (isChatRequest) console.warn(`[CHAT] Browser network failure elapsed=${((performance.now() - requestStarted) / 1000).toFixed(3)}s error=${error.name}`);
    throw error;
  }
  if (isChatRequest) console.info(`[CHAT] Backend response headers received status=${response.status} elapsed=${((performance.now() - requestStarted) / 1000).toFixed(3)}s`);
  const contentType = response.headers.get("content-type") || "";
  let data = null;
  if (contentType.includes("application/json")) {
    try { data = await response.json(); } catch { data = null; }
  } else {
    await response.text();
    throw new Error(`The API returned a non-JSON response (HTTP ${response.status}). Make sure the FastAPI server is running.`);
  }
  if (isChatRequest) console.info(`[CHAT] Browser response body received elapsed=${((performance.now() - requestStarted) / 1000).toFixed(3)}s`);
  if (response.status === 401) { sessionStorage.removeItem("belupacito_token"); navigateTo("/login"); throw new Error("Your session has expired. Please log in again."); }
  if (!response.ok || data?.success === false) {
    if (isChatRequest) console.warn(`[CHAT] Backend returned an error status=${response.status}`);
    throw new Error(typeof data?.message === "string" ? data.message : "Belupacito is having trouble right now. Please try again.");
  }
  return data;
}

async function loadCurrentUser() {
  const data = await api("/api/auth/me");
  userGreeting.textContent = `Hi, ${data.username}`;
}

async function loadRecentConversations() {
  const items = await api("/api/conversations");
  recentConversations.innerHTML = "";
  if (!items.length) { recentConversations.innerHTML = '<p class="recent-empty">Your saved chats will appear here.</p>'; return; }
  items.forEach((item) => {
    const entry = document.createElement("div");
    entry.className = "recent-conversation-item";
    const button = document.createElement("button");
    button.className = "recent-conversation";
    button.type = "button";
    button.textContent = item.title;
    button.addEventListener("click", () => loadConversation(item.id));
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-conversation";
    deleteButton.type = "button";
    deleteButton.title = "Delete conversation";
    deleteButton.setAttribute("aria-label", `Delete conversation: ${item.title}`);
    deleteButton.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-close"></use></svg>';
    deleteButton.addEventListener("click", (event) => { event.stopPropagation(); deleteConversation(item.id); });
    entry.append(button, deleteButton);
    recentConversations.appendChild(entry);
  });
}

async function deleteConversation(id) {
  if (!window.confirm("Are you sure you want to permanently delete this conversation?")) return;
  try {
    await api(`/api/conversations/${id}`, { method: "DELETE" });
    if (currentConversationId === id) {
      currentConversationId = null;
      conversation = [];
      showWelcomeMessage();
    }
    await loadRecentConversations();
  } catch (error) {
    addMessage("assistant", error.message || "I’m having trouble deleting that conversation right now.");
  }
}

async function loadConversation(id) {
  const data = await api(`/api/conversations/${id}`);
  currentConversationId = data.id;
  welcomeScreen.hidden = true;
  if (aboutSection) aboutSection.hidden = true;
  if (careFeaturesSection) careFeaturesSection.hidden = true;
  chatScreen.hidden = false;
  conversation = data.messages.map(({ role, content }) => ({ role, content }));
  resetMessages();
  hasMoreConversationMessages = data.has_more_messages;
  oldestConversationMessageId = data.next_before_message_id;
  loadOlderMessagesButton.hidden = !hasMoreConversationMessages;
  data.messages.forEach((message) => addMessage(message.role, message.content, false, message.created_at));
  scheduleLiquidEmblems();
  sidePanel.classList.remove("open");
}

async function loadOlderConversationMessages() {
  if (loadingOlderMessages || !hasMoreConversationMessages || !oldestConversationMessageId || !currentConversationId) return;
  loadingOlderMessages = true;
  loadOlderMessagesButton.disabled = true;
  loadOlderMessagesButton.textContent = "Loading…";
  const requestedConversationId = currentConversationId;
  const beforeHeight = messages.scrollHeight;
  const beforeTop = messages.scrollTop;
  const insertionPoint = loadOlderMessagesButton.nextSibling;
  try {
    const data = await api(`/api/conversations/${requestedConversationId}?before=${oldestConversationMessageId}`);
    if (currentConversationId !== requestedConversationId) return;
    data.messages.forEach((message) => addMessage(message.role, message.content, false, message.created_at, insertionPoint, false));
    conversation.unshift(...data.messages.map(({ role, content }) => ({ role, content })));
    hasMoreConversationMessages = data.has_more_messages;
    oldestConversationMessageId = data.next_before_message_id;
    loadOlderMessagesButton.hidden = !hasMoreConversationMessages;
    window.requestAnimationFrame(() => {
      messages.scrollTop = beforeTop + messages.scrollHeight - beforeHeight;
    });
  } catch (error) {
    console.warn("[CHAT] Older conversation messages could not be loaded", error);
    loadOlderMessagesButton.textContent = "Could not load — try again";
  } finally {
    loadingOlderMessages = false;
    loadOlderMessagesButton.disabled = false;
    if (hasMoreConversationMessages && loadOlderMessagesButton.textContent === "Loading…") {
      loadOlderMessagesButton.textContent = "Load older messages";
    }
  }
}

async function startNewConversation() {
  if (conversation.length && !window.confirm("Start a new conversation? Your previous chat will stay saved.")) return;
  const data = await api("/api/conversations", { method: "POST" });
  currentConversationId = data.id;
  conversation = [];
  showWelcomeMessage();
  await loadRecentConversations();
  messageInput.focus();
}

async function clearCurrentConversation() {
  if (!conversation.length && !currentConversationId) {
    showWelcomeMessage();
    messageInput.focus();
    return;
  }

  if (!window.confirm("Clear the current conversation and start fresh?")) return;

  const data = await api("/api/conversations", { method: "POST" });
  currentConversationId = data.id;
  conversation = [];
  showWelcomeMessage();
  await loadRecentConversations();
  messageInput.focus();
}

async function sendMessage(rawMessage) {
  const message = rawMessage.trim();
  if (!message || waiting) return;
  waiting = true;
  setChatGenerating(true);
  messageInput.value = "";
  messageInput.style.height = "auto";
  addMessage("user", message);
  conversation.push({ role: "user", content: message });
  const typing = showTyping();
  const chatController = new AbortController();
  activeChatController = chatController;
  let requestTimedOut = false;
  const chatTimeout = window.setTimeout(() => {
    requestTimedOut = true;
    chatController.abort();
  }, 85000);
  const browserRequestStarted = performance.now();
  try {
    const data = await api("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, conversation_id: currentConversationId, pet_type: selectedPetType }),
      signal: chatController.signal,
    });
    window.clearTimeout(chatTimeout);
    typing.remove();
    currentConversationId = data.conversation_id;
    const response = addMessage("assistant", "", true);
    conversation.push({ role: "assistant", content: data.reply });
    console.info(`[CHAT] Response displayed in browser total_elapsed=${((performance.now() - browserRequestStarted) / 1000).toFixed(3)}s`);
    loadRecentConversations().catch((error) => console.warn("[CHAT] Recent conversations could not be refreshed", error));
    await revealAssistantResponse(response, data.reply, chatController.signal);
  } catch (error) {
    window.clearTimeout(chatTimeout);
    typing.remove();
    if (chatController.signal.aborted && !requestTimedOut) return;
    const message = chatController.signal.aborted
      ? "Belupacito’s response took too long. Please try again."
      : error.message || "Belupacito is having trouble right now. Please try again.";
    addMessage("assistant", message);
  } finally {
    window.clearTimeout(chatTimeout);
    if (activeChatController === chatController) activeChatController = null;
    waiting = false;
    setChatGenerating(false);
    messageInput.focus();
  }
}

startButton.addEventListener("click", () => {
  if (!token) { navigateTo("/login"); return; }
  window.location.assign("/chat");
});
newChatButton.addEventListener("click", () => startNewConversation().catch(() => addMessage("assistant", "I’m having trouble starting a new conversation right now.")));
clearConversationButton.addEventListener("click", () => clearCurrentConversation().catch(() => addMessage("assistant", "I’m having trouble clearing the conversation right now.")));
logoutButton.addEventListener("click", async () => {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch (error) {
    console.warn("[AUTH] Logout request failed; clearing the local session", error);
  } finally {
    sessionStorage.removeItem("belupacito_token");
    navigateTo("/login");
  }
});
menuButton.addEventListener("click", () => sidePanel.classList.toggle("open"));
sendButton.addEventListener("click", (event) => {
  if (!waiting) return;
  event.preventDefault();
  activeChatController?.abort();
});
composer.addEventListener("submit", (event) => {
  event.preventDefault();
  if (waiting) return;
  sendMessage(messageInput.value);
});
messageInput.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); composer.requestSubmit(); } });
messageInput.addEventListener("input", () => { messageInput.style.height = "auto"; messageInput.style.height = `${Math.min(messageInput.scrollHeight, 130)}px`; });
document.querySelectorAll("[data-prompt]").forEach((button) => button.addEventListener("click", () => { if (button.dataset.petType) setPetType(button.dataset.petType); sidePanel.classList.remove("open"); sendMessage(button.dataset.prompt); }));
function setPetType(type) {
  selectedPetType = type;
  petChoices.forEach((choice) => {
    const selected = choice.dataset.petType === type;
    choice.classList.toggle("selected", selected);
    choice.setAttribute("aria-pressed", String(selected));
  });
  fishPrompts.hidden = type !== "fish";
}
petChoices.forEach((choice) => choice.addEventListener("click", () => setPetType(choice.dataset.petType)));

if (token) {
  if (window.location.pathname === "/chat") {
    welcomeScreen.hidden = true;
    if (aboutSection) aboutSection.hidden = true;
    if (careFeaturesSection) careFeaturesSection.hidden = true;
    chatScreen.hidden = false;
    showWelcomeMessage();
    scheduleLiquidEmblems();
  }
  Promise.all([loadCurrentUser(), loadRecentConversations()]).catch((error) => {
    console.warn("[AUTH] Initial account data could not be loaded; keeping the session for retry", error);
  });
}
