// ============================================================================
// Nova AI — Day 6 Frontend Application Logic
// ============================================================================

(() => {
  "use strict";

  const THEME_STORAGE_KEY = "nova-ai-theme";
  const DEMO_REPLY_DELAY_MS = 550;
  const MAX_INPUT_HEIGHT_PX = 168;
  const DEFAULT_HINT_HTML =
    'Press <kbd>Enter</kbd> to send, <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line · Demo UI preview';

  // DOM Elements
  const htmlRoot = document.documentElement;
  const appShell = document.getElementById("app-shell");
  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");
  const sidebarToggleBtn = document.getElementById("sidebar-toggle-btn");
  const sidebarCollapseBtn = document.getElementById("sidebar-collapse-btn");
  const sidebarCloseBtn = document.getElementById("sidebar-close-btn");
  const brandHome = document.getElementById("brand-home");
  const newChatBtn = document.getElementById("new-chat-btn");
  const chatSearchInput = document.getElementById("chat-search-input");
  const chatSearchClear = document.getElementById("chat-search-clear");
  const recentChatsCount = document.getElementById("recent-chats-count");
  const recentChatsList = document.getElementById("recent-chats-list");
  const recentChatsEmpty = document.getElementById("recent-chats-empty");
  const modelSelector = document.getElementById("model-selector");
  const modelSelectorBtn = document.getElementById("model-selector-btn");
  const modelCurrentName = document.getElementById("model-current-name");
  const modelMenu = document.getElementById("model-menu");
  const themeToggleBtn = document.getElementById("theme-toggle-btn");
  const themeLabel = document.getElementById("theme-label");
  const chatWorkspace = document.getElementById("chat-workspace");
  const welcomeScreen = document.getElementById("welcome-screen");
  const chatMessages = document.getElementById("chat-messages");
  const promptGrid = document.getElementById("prompt-grid");
  const composerForm = document.getElementById("composer-form");
  const attachBtn = document.getElementById("attach-btn");
  const messageInput = document.getElementById("message-input");
  const sendBtn = document.getElementById("send-btn");
  const composerHint = document.getElementById("composer-hint");

  // Application State
  let nextChatSeq = 0;
  const state = {
    theme: "dark",
    selectedModel: "Nova Core",
    sidebarCollapsed: false,
    searchQuery: "",
    activeChatId: null,
    isSending: false,
    pendingReplies: [],
    hintResetTimer: null,
    recentChats: [
      {
        id: "sample-1",
        title: "Product Launch Email Draft",
        timeLabel: "Today",
        messages: [
          {
            role: "user",
            text: "Help me outline a short product launch announcement email.",
          },
          {
            role: "assistant",
            model: "Nova Creative",
            text:
              "### Launch Email Structure (Demo)\n\n" +
              "- **Subject line:** Clear value in under 45 characters\n" +
              "- **Opening hook:** Highlight the workflow problem you solve\n" +
              "- **Key benefits:** 3 scannable bullets with concrete outcomes\n" +
              "- **Call to action:** Single focused button to try the release",
          },
        ],
      },
      {
        id: "sample-2",
        title: "Debounce Helper in JavaScript",
        timeLabel: "Yesterday",
        messages: [
          {
            role: "user",
            text: "Show a clean debounce helper in vanilla JS.",
          },
          {
            role: "assistant",
            model: "Nova Code",
            text:
              "Here is a lightweight **debounce** utility:\n\n" +
              "```javascript\n" +
              "function debounce(fn, delay = 250) {\n" +
              "  let timerId;\n" +
              "  return (...args) => {\n" +
              "    clearTimeout(timerId);\n" +
              "    timerId = setTimeout(() => fn(...args), delay);\n" +
              "  };\n" +
              "}\n" +
              "```\n\n" +
              "Use it on search inputs to avoid firing work on every keystroke.",
          },
        ],
      },
      {
        id: "sample-3",
        title: "SQL vs NoSQL Architecture Notes",
        timeLabel: "2 days ago",
        messages: [
          {
            role: "user",
            text: "When should a SaaS app pick SQL over NoSQL?",
          },
          {
            role: "assistant",
            model: "Nova Core",
            text:
              "**Quick Decision Guide (Demo)**\n\n" +
              "- **Choose SQL (PostgreSQL):** Relational data, complex joins, and strict ACID transactions.\n" +
              "- **Choose NoSQL:** Flexible document schemas or high-throughput key-value access patterns.",
          },
        ],
      },
    ],
  };

  // --------------------------------------------------------------------------
  // Theme Management
  // --------------------------------------------------------------------------

  function getSavedTheme() {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      return stored === "light" || stored === "dark" ? stored : "dark";
    } catch {
      return "dark";
    }
  }

  function saveTheme(theme) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function applyTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    htmlRoot.setAttribute("data-theme", state.theme);

    const isLight = state.theme === "light";
    const toggleLabel = isLight ? "Switch to dark theme" : "Switch to light theme";
    themeToggleBtn.setAttribute("aria-pressed", String(isLight));
    themeToggleBtn.setAttribute("aria-label", toggleLabel);
    themeToggleBtn.setAttribute("title", toggleLabel);
    themeLabel.textContent = isLight ? "Dark" : "Light";
  }

  function toggleTheme() {
    const nextTheme = state.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    saveTheme(nextTheme);
  }

  // --------------------------------------------------------------------------
  // Sidebar Collapse (Desktop) & Drawer (Mobile)
  // --------------------------------------------------------------------------

  function isMobileViewport() {
    return typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 768px)").matches
      : false;
  }

  function setDesktopSidebarCollapsed(collapsed) {
    state.sidebarCollapsed = Boolean(collapsed);
    appShell.classList.toggle("is-sidebar-collapsed", state.sidebarCollapsed);
    sidebarCollapseBtn.setAttribute("aria-expanded", String(!state.sidebarCollapsed));
    sidebarToggleBtn.setAttribute("aria-expanded", String(!state.sidebarCollapsed));
  }

  function openMobileSidebar() {
    sidebar.classList.add("is-open");
    sidebarBackdrop.classList.add("is-visible");
    sidebarToggleBtn.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    sidebar.classList.remove("is-open");
    sidebarBackdrop.classList.remove("is-visible");
    if (isMobileViewport()) {
      sidebarToggleBtn.setAttribute("aria-expanded", "false");
    }
  }

  function handleSidebarToggle() {
    if (isMobileViewport()) {
      if (sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
      return;
    }

    setDesktopSidebarCollapsed(!state.sidebarCollapsed);
  }

  // --------------------------------------------------------------------------
  // Model Selector UI Placeholder
  // --------------------------------------------------------------------------

  function openModelMenu() {
    modelMenu.hidden = false;
    modelSelectorBtn.setAttribute("aria-expanded", "true");
  }

  function closeModelMenu() {
    modelMenu.hidden = true;
    modelSelectorBtn.setAttribute("aria-expanded", "false");
  }

  function selectModel(modelName) {
    state.selectedModel = modelName;
    modelCurrentName.textContent = modelName;

    const options = modelMenu.querySelectorAll(".model-option");
    for (const option of options) {
      const isSelected = option.dataset.model === modelName;
      option.classList.toggle("is-selected", isSelected);
      option.setAttribute("aria-selected", String(isSelected));
    }

    closeModelMenu();
  }

  // --------------------------------------------------------------------------
  // Safe Message & Code Block Formatting
  // --------------------------------------------------------------------------

  function escapeHtml(text) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return text.replace(/[&<>"']/g, (char) => map[char]);
  }

  function formatInlineMarkdown(escapedText) {
    const codeTokens = [];
    const safeText = escapedText.replace(/\u0000/g, "");
    const masked = safeText.replace(/`([^`]+)`/g, (_, code) => {
      const index = codeTokens.push(`<code>${code}</code>`) - 1;
      return `\u0000CODE${index}\u0000`;
    });

    const formatted = masked
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");

    return formatted.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  }

  function formatTextBlock(text) {
    const lines = escapeHtml(text).split(/\r?\n/);
    const blocks = [];
    let listItems = [];

    const flushList = () => {
      if (listItems.length > 0) {
        blocks.push(`<ul>${listItems.join("")}</ul>`);
        listItems = [];
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("### ")) {
        flushList();
        blocks.push(`<h4>${formatInlineMarkdown(trimmed.slice(4))}</h4>`);
      } else if (trimmed.startsWith("## ")) {
        flushList();
        blocks.push(`<h3>${formatInlineMarkdown(trimmed.slice(3))}</h3>`);
      } else if (trimmed.startsWith("- ")) {
        listItems.push(`<li>${formatInlineMarkdown(trimmed.slice(2))}</li>`);
      } else {
        flushList();
        if (trimmed.length > 0) {
          blocks.push(`<p>${formatInlineMarkdown(line)}</p>`);
        }
      }
    }

    flushList();
    return blocks.join("");
  }

  function renderCodeBlockHtml(language, codeContent) {
    const cleanLang = escapeHtml((language || "code").trim() || "code");
    const cleanCode = escapeHtml(codeContent.replace(/\n$/, ""));
    return (
      `<div class="code-block">` +
      `<div class="code-block-header">` +
      `<span class="code-block-lang">${cleanLang}</span>` +
      `<button type="button" class="copy-code-btn" aria-label="Copy code snippet">Copy code</button>` +
      `</div>` +
      `<pre><code>${cleanCode}</code></pre>` +
      `</div>`
    );
  }

  function formatMessageHtml(rawText) {
    const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = fenceRegex.exec(rawText)) !== null) {
      if (match.index > lastIndex) {
        parts.push(formatTextBlock(rawText.slice(lastIndex, match.index)));
      }
      parts.push(renderCodeBlockHtml(match[1], match[2]));
      lastIndex = fenceRegex.lastIndex;
    }

    if (lastIndex < rawText.length) {
      parts.push(formatTextBlock(rawText.slice(lastIndex)));
    }

    const html = parts.join("");
    return html || `<p>${escapeHtml(rawText)}</p>`;
  }

  // --------------------------------------------------------------------------
  // Clipboard Helper
  // --------------------------------------------------------------------------

  async function copyText(text, triggerButton, copiedText, defaultText) {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document.execCommand === "function") {
      try {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand("copy");
        helper.remove();
      } catch {
        copied = false;
      }
    }

    if (!copied || !triggerButton) {
      return;
    }

    const labelEl = triggerButton.querySelector(".copy-label") || triggerButton;
    triggerButton.classList.add("is-copied");
    labelEl.textContent = copiedText;
    if (triggerButton._copyTimerId) {
      window.clearTimeout(triggerButton._copyTimerId);
    }
    triggerButton._copyTimerId = window.setTimeout(() => {
      triggerButton._copyTimerId = null;
      triggerButton.classList.remove("is-copied");
      labelEl.textContent = defaultText;
    }, 1500);
  }

  // --------------------------------------------------------------------------
  // Temporary Demo AI Response Generator
  // --------------------------------------------------------------------------

  function generateDemoResponse(userPrompt) {
    const lower = userPrompt.toLowerCase();

    if (lower.includes("artificial intelligence") || lower.includes("simple words")) {
      return (
        "### Artificial Intelligence Explained Simply (Demo)\n\n" +
        "**Artificial Intelligence (AI)** is software designed to recognize patterns, learn from examples, and help with tasks that usually require human thinking:\n\n" +
        "- **Pattern Recognition:** Spotting trends in text, images, or numbers.\n" +
        "- **Learning from Data:** Improving predictions as it sees more examples.\n" +
        "- **Everyday Examples:** Voice assistants, smart search, and code helpers.\n\n" +
        "*Temporary demo response from Nova AI frontend.*"
      );
    }

    if (lower.includes("python") && lower.includes("sort")) {
      return (
        "### Python List Sorting Examples (Demo)\n\n" +
        "Here are two idiomatic ways to sort a list in Python:\n\n" +
        "```python\n" +
        "numbers = [42, 7, 19, 3, 25]\n\n" +
        "# Return a new sorted list\n" +
        "sorted_numbers = sorted(numbers)\n\n" +
        "# Or sort the list in-place\n" +
        "numbers.sort()\n" +
        "print(sorted_numbers)\n" +
        "```\n\n" +
        "- Use `sorted(items, reverse=True)` for descending order."
      );
    }

    if (lower.includes("project ideas") || lower.includes("innovative ai")) {
      return (
        "### Five AI Project Ideas (Demo)\n\n" +
        "- **Smart Study Companion:** Turns lecture notes into flashcards and quizzes.\n" +
        "- **Code Review Helper:** Explains pull request diffs and spots common edge cases.\n" +
        "- **Meeting Action Tracker:** Extracts decisions and follow-ups from transcripts.\n" +
        "- **Personal Knowledge Search:** Semantic search across your local markdown notes.\n" +
        "- **Accessibility Alt-Text Assistant:** Generates concise descriptions for images.\n\n" +
        "*Temporary demo response from Nova AI frontend.*"
      );
    }

    if (lower.includes("summarize") || lower.includes("machine learning")) {
      return (
        "### Importance of Machine Learning — Summary (Demo)\n\n" +
        "- **Automation at Scale:** Handles repetitive analysis faster than manual rules.\n" +
        "- **Adaptability:** Systems improve automatically as new data arrives.\n" +
        "- **Better Decisions:** Uncovers insights across healthcare, finance, and science.\n\n" +
        "*Temporary demo response from Nova AI frontend.*"
      );
    }

    if (lower.includes("email") || lower.includes("announcement") || lower.includes("writing")) {
      return (
        "### Product Launch Announcement Draft (Demo)\n\n" +
        "**Subject:** Meet a calmer, faster way to organize your day\n\n" +
        "Hi there,\n\n" +
        "Today we're excited to introduce our latest workspace update — designed to keep your priorities clear without extra clutter:\n\n" +
        "- **Instant Focus View:** Surface top tasks automatically each morning\n" +
        "- **Keyboard-First Flow:** Capture ideas in seconds from anywhere\n" +
        "- **Adaptive Themes:** Work comfortably in dark or light mode\n\n" +
        "*Temporary demo response from Nova AI frontend.*"
      );
    }

    if (lower.includes("debounce") || lower.includes("javascript") || lower.includes("code")) {
      return (
        "### Vanilla JavaScript `debounce` Utility (Demo)\n\n" +
        "Here is a clean implementation with default delay and argument forwarding:\n\n" +
        "```javascript\n" +
        "function debounce(callback, delayMs = 250) {\n" +
        "  let timeoutId = null;\n\n" +
        "  return (...args) => {\n" +
        "    if (timeoutId !== null) {\n" +
        "      clearTimeout(timeoutId);\n" +
        "    }\n" +
        "    timeoutId = setTimeout(() => {\n" +
        "      timeoutId = null;\n" +
        "      callback(...args);\n" +
        "    }, delayMs);\n" +
        "  };\n" +
        "}\n" +
        "```\n\n" +
        "- **Edge cases:** Guards rapid triggers and passes latest arguments cleanly.\n" +
        "- **Usage:** Wrap search input handlers or window resize listeners."
      );
    }

    if (lower.includes("event loop") || lower.includes("microtask") || lower.includes("macrotask")) {
      return (
        "### Browser Event Loop Mental Model (Demo)\n\n" +
        "Think of the JavaScript runtime as a single cashier serving queues in strict priority order:\n\n" +
        "- **Call Stack:** Synchronous code executes immediately to completion.\n" +
        "- **Microtask Queue:** `Promise.then` callbacks run right after the stack clears, before painting.\n" +
        "- **Macrotask Queue:** `setTimeout` and UI events run one per loop turn after microtasks drain.\n\n" +
        "*Temporary demo response from Nova AI frontend.*"
      );
    }

    if (lower.includes("sql") || lower.includes("nosql") || lower.includes("saas")) {
      return (
        "### SQL vs NoSQL Trade-Offs for SaaS (Demo)\n\n" +
        "- **Consistency & Relations:** SQL excels at relational integrity, billing ledgers, and multi-table joins.\n" +
        "- **Schema Flexibility:** NoSQL shines for variable payloads, event logs, and horizontal partitioning.\n" +
        "- **Practical Default:** Start with SQL (`PostgreSQL`) unless your access patterns clearly require document or wide-column scaling.\n\n" +
        "*Temporary demo response from Nova AI frontend.*"
      );
    }

    if (
      /^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(lower) ||
      lower.includes("how are you")
    ) {
      return (
        "### Hello from Nova AI (Demo)\n\n" +
        `I am running in **${state.selectedModel}** frontend preview mode with sample demo responses.\n\n` +
        "- Ask a question, try multiline notes with `Shift + Enter`, or paste a prompt from the welcome cards.\n" +
        "- Real AI model responses will be connected in upcoming backend milestones."
      );
    }

    if (lower.includes("who are you") || lower.includes("what can you do")) {
      return (
        "### About Nova AI — Demo Preview\n\n" +
        "I am **Nova AI**, your Personal AI Assistant interface (Day 4 frontend preview):\n\n" +
        "- **Conversation UI:** Supports multi-turn threads, multiline user prompts, and auto-scrolling.\n" +
        "- **Structured Replies:** Formats demo paragraphs, lists, and copyable code snippets.\n" +
        "- **Workspace Controls:** Theme switching, recent chat search, and model selector placeholder."
      );
    }

    const normalized = userPrompt.replace(/\s+/g, " ").trim();
    const previewRaw =
      normalized.length > 90 ? `${normalized.slice(0, 90).trim()}...` : normalized;
    const preview = previewRaw.replace(/[`*]/g, "");

    return (
      `Thanks for your prompt: **"${preview}"**\n\n` +
      `This is a **temporary demo AI response** rendered in **${state.selectedModel}** preview mode (no backend or AI API is connected yet).\n\n` +
      "- Use the **Copy** button below to copy this response\n" +
      "- Try **Search conversations** or **New Chat** in the sidebar"
    );
  }

  // --------------------------------------------------------------------------
  // Rendering
  // --------------------------------------------------------------------------

  function getFilteredChats() {
    const query = state.searchQuery.trim().toLowerCase();
    if (!query) {
      return state.recentChats;
    }

    return state.recentChats.filter((chat) => {
      if (chat.title.toLowerCase().includes(query)) {
        return true;
      }
      return chat.messages.some((msg) => msg.text.toLowerCase().includes(query));
    });
  }

  function renderRecentChats() {
    recentChatsList.innerHTML = "";
    const filtered = getFilteredChats();
    recentChatsCount.textContent = String(filtered.length);
    recentChatsEmpty.hidden = filtered.length > 0;

    for (const chat of filtered) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "recent-chat-item";
      if (chat.id === state.activeChatId) {
        btn.classList.add("is-active");
      }
      btn.dataset.chatId = chat.id;
      btn.setAttribute("aria-label", `Open chat: ${chat.title}`);

      btn.innerHTML = `
        <svg class="recent-chat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="recent-chat-text">
          <span class="recent-chat-title"></span>
          <span class="recent-chat-time"></span>
        </span>
      `;
      btn.querySelector(".recent-chat-title").textContent = chat.title;
      btn.querySelector(".recent-chat-time").textContent = chat.timeLabel || "Just now";

      btn.addEventListener("click", () => {
        loadChat(chat.id);
        closeMobileSidebar();
      });

      li.appendChild(btn);
      recentChatsList.appendChild(li);
    }
  }

  function createCopyButton(rawText) {
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "copy-msg-btn";
    copyBtn.setAttribute("aria-label", "Copy AI response");
    copyBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
      </svg>
      <span class="copy-label">Copy</span>
    `;
    copyBtn.addEventListener("click", () => {
      copyText(rawText, copyBtn, "Copied", "Copy");
    });
    return copyBtn;
  }

  function createMessageElement(role, text, isTyping = false, modelName = state.selectedModel) {
    const row = document.createElement("div");
    row.className = `message-row ${role === "user" ? "is-user" : "is-ai"}`;

    const avatar = document.createElement("div");
    avatar.className = `message-avatar ${role === "user" ? "is-user" : "is-ai"}`;
    avatar.setAttribute("aria-hidden", "true");

    if (role === "user") {
      avatar.textContent = "AM";
    } else {
      const img = document.createElement("img");
      img.src = "assets/logo.svg";
      img.alt = "Nova AI";
      avatar.appendChild(img);
    }

    const wrap = document.createElement("div");
    wrap.className = "message-bubble-wrap";

    const meta = document.createElement("div");
    meta.className = "message-meta";
    const sender = document.createElement("span");
    sender.className = "message-sender";
    sender.textContent = role === "user" ? "You" : "Nova AI";
    meta.appendChild(sender);

    if (role !== "user") {
      const tag = document.createElement("span");
      tag.className = "message-model-tag";
      tag.textContent = modelName;
      meta.appendChild(tag);
    }

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    if (isTyping) {
      const indicator = document.createElement("div");
      indicator.className = "typing-indicator";
      indicator.setAttribute("role", "status");

      const dots = document.createElement("div");
      dots.className = "typing-dots";
      dots.setAttribute("aria-label", "Nova AI is thinking");
      for (let i = 0; i < 3; i += 1) {
        dots.appendChild(document.createElement("span"));
      }

      const label = document.createElement("span");
      label.className = "typing-label";
      label.textContent = "Nova AI is thinking...";

      indicator.appendChild(dots);
      indicator.appendChild(label);
      bubble.appendChild(indicator);
    } else if (role === "user") {
      bubble.textContent = text;
    } else {
      bubble.innerHTML = formatMessageHtml(text);
    }

    wrap.appendChild(meta);
    wrap.appendChild(bubble);

    if (role !== "user" && !isTyping) {
      const actions = document.createElement("div");
      actions.className = "message-actions";
      actions.appendChild(createCopyButton(text));
      wrap.appendChild(actions);
    }

    if (role === "user") {
      row.appendChild(wrap);
      row.appendChild(avatar);
    } else {
      row.appendChild(avatar);
      row.appendChild(wrap);
    }

    return row;
  }

  function scrollChatToBottom() {
    chatWorkspace.scrollTop = chatWorkspace.scrollHeight;
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => {
        chatWorkspace.scrollTop = chatWorkspace.scrollHeight;
      });
    }
  }

  function showWelcomeScreen() {
    welcomeScreen.hidden = false;
    chatMessages.hidden = true;
    chatMessages.innerHTML = "";
  }

  function showChatThread() {
    welcomeScreen.hidden = true;
    chatMessages.hidden = false;
  }

  function renderActiveConversation() {
    const activeChat = state.recentChats.find((c) => c.id === state.activeChatId);
    if (!activeChat) {
      showWelcomeScreen();
      return;
    }

    showChatThread();
    chatMessages.innerHTML = "";

    for (const msg of activeChat.messages) {
      chatMessages.appendChild(
        createMessageElement(msg.role, msg.text, false, msg.model || state.selectedModel)
      );
    }

    scrollChatToBottom();
  }

  // --------------------------------------------------------------------------
  // Conversation Actions
  // --------------------------------------------------------------------------

  function cancelPendingReply() {
    for (const pending of state.pendingReplies) {
      window.clearTimeout(pending.timerId);
      if (pending.typingRow) {
        pending.typingRow.remove();
      }
    }
    state.pendingReplies = [];
    state.isSending = false;
    updateSendButtonState();
  }

  function startNewChat() {
    cancelPendingReply();
    state.activeChatId = null;
    showWelcomeScreen();
    renderRecentChats();
    messageInput.value = "";
    resizeInput();
    updateSendButtonState();
    messageInput.focus();
    closeMobileSidebar();
  }

  function loadChat(chatId) {
    cancelPendingReply();
    state.activeChatId = chatId;
    renderRecentChats();
    renderActiveConversation();
  }

  function createChatTitle(text) {
    const clean = text.replace(/\s+/g, " ").trim();
    return clean.length > 34 ? `${clean.slice(0, 34)}...` : clean;
  }

  function sendMessage(rawText) {
    if (state.isSending) {
      return;
    }

    const text = rawText.trim();
    if (!text) {
      return;
    }

    state.isSending = true;

    let activeChat = state.recentChats.find((c) => c.id === state.activeChatId);
    if (!activeChat) {
      activeChat = {
        id: `chat-${Date.now()}-${++nextChatSeq}`,
        title: createChatTitle(text),
        timeLabel: "Just now",
        messages: [],
      };
      state.recentChats.unshift(activeChat);
      state.activeChatId = activeChat.id;
    }

    const userMessage = { role: "user", text };
    activeChat.messages.push(userMessage);

    renderRecentChats();
    showChatThread();
    chatMessages.appendChild(createMessageElement("user", text));

    messageInput.value = "";
    resizeInput();
    updateSendButtonState();
    scrollChatToBottom();

    const responseModel = state.selectedModel;
    const typingRow = createMessageElement("assistant", "", true, responseModel);
    chatMessages.appendChild(typingRow);
    scrollChatToBottom();

    const targetChatId = activeChat.id;
    const pendingEntry = { timerId: null, typingRow, targetChatId };
    pendingEntry.timerId = window.setTimeout(() => {
      state.pendingReplies = state.pendingReplies.filter((item) => item !== pendingEntry);

      try {
        const replyText = generateDemoResponse(text);
        const chat = state.recentChats.find((c) => c.id === targetChatId);
        if (chat) {
          const replyMessage = { role: "assistant", text: replyText, model: responseModel };
          const userIndex = chat.messages.indexOf(userMessage);
          if (userIndex !== -1) {
            chat.messages.splice(userIndex + 1, 0, replyMessage);
          } else {
            chat.messages.push(replyMessage);
          }
        }

        if (state.activeChatId === targetChatId && typingRow.parentNode) {
          const replyRow = createMessageElement("assistant", replyText, false, responseModel);
          typingRow.replaceWith(replyRow);
          scrollChatToBottom();
        }
      } finally {
        if (typingRow.parentNode) {
          typingRow.remove();
        }
        state.isSending = false;
        updateSendButtonState();
      }
    }, DEMO_REPLY_DELAY_MS);
    state.pendingReplies.push(pendingEntry);
  }

  // --------------------------------------------------------------------------
  // Input & Composer Helpers
  // --------------------------------------------------------------------------

  function resizeInput() {
    if (messageInput.value.length === 0) {
      messageInput.style.height = "";
      messageInput.style.overflowY = "hidden";
      return;
    }

    messageInput.style.height = "auto";
    const nextHeight = Math.min(messageInput.scrollHeight, MAX_INPUT_HEIGHT_PX);
    messageInput.style.height = `${nextHeight}px`;
    messageInput.style.overflowY =
      messageInput.scrollHeight > MAX_INPUT_HEIGHT_PX ? "auto" : "hidden";
  }

  function updateSendButtonState() {
    const hasText = messageInput.value.trim().length > 0;
    sendBtn.disabled = state.isSending || !hasText;
    sendBtn.classList.toggle("is-sending", state.isSending);
    sendBtn.setAttribute("aria-busy", String(state.isSending));

    if (state.isSending) {
      sendBtn.setAttribute("aria-label", "Sending message, Nova AI is thinking");
      sendBtn.setAttribute("title", "Waiting for Nova AI response...");
    } else if (hasText) {
      sendBtn.setAttribute("aria-label", "Send message");
      sendBtn.setAttribute("title", "Send message (Enter)");
    } else {
      sendBtn.setAttribute("aria-label", "Send message");
      sendBtn.setAttribute("title", "Type a message to send");
    }
  }

  function populatePrompt(promptText) {
    messageInput.value = promptText;
    resizeInput();
    updateSendButtonState();
    messageInput.focus();
    const len = messageInput.value.length;
    messageInput.setSelectionRange(len, len);
  }

  function showTemporaryHint(message) {
    if (state.hintResetTimer !== null) {
      window.clearTimeout(state.hintResetTimer);
    }
    composerHint.textContent = message;
    composerHint.classList.add("is-notice");
    state.hintResetTimer = window.setTimeout(() => {
      state.hintResetTimer = null;
      composerHint.classList.remove("is-notice");
      composerHint.innerHTML = DEFAULT_HINT_HTML;
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // Event Listeners & Initialization
  // --------------------------------------------------------------------------

  function bindEvents() {
    themeToggleBtn.addEventListener("click", toggleTheme);

    sidebarToggleBtn.addEventListener("click", handleSidebarToggle);
    sidebarCollapseBtn.addEventListener("click", () => setDesktopSidebarCollapsed(true));
    sidebarCloseBtn.addEventListener("click", closeMobileSidebar);
    sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    newChatBtn.addEventListener("click", startNewChat);
    brandHome.addEventListener("click", (event) => {
      event.preventDefault();
      startNewChat();
    });

    chatSearchInput.addEventListener("input", () => {
      state.searchQuery = chatSearchInput.value;
      chatSearchClear.hidden = state.searchQuery.length === 0;
      renderRecentChats();
    });

    chatSearchClear.addEventListener("click", () => {
      state.searchQuery = "";
      chatSearchInput.value = "";
      chatSearchClear.hidden = true;
      renderRecentChats();
      chatSearchInput.focus();
    });

    modelSelectorBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (modelMenu.hidden) {
        openModelMenu();
      } else {
        closeModelMenu();
      }
    });

    modelMenu.addEventListener("click", (event) => {
      const option = event.target.closest(".model-option");
      if (!option || !option.dataset.model) {
        return;
      }
      selectModel(option.dataset.model);
    });

    promptGrid.addEventListener("click", (event) => {
      const card = event.target.closest(".prompt-card");
      if (!card) {
        return;
      }
      const promptText = card.dataset.prompt || "";
      if (promptText) {
        populatePrompt(promptText);
      }
    });

    chatMessages.addEventListener("click", (event) => {
      const copyCodeBtn = event.target.closest(".copy-code-btn");
      if (!copyCodeBtn) {
        return;
      }
      const codeEl = copyCodeBtn.closest(".code-block")?.querySelector("pre code");
      if (codeEl) {
        copyText(codeEl.textContent || "", copyCodeBtn, "Copied", "Copy code");
      }
    });

    attachBtn.addEventListener("click", () => {
      showTemporaryHint("File attachments UI placeholder — backend upload will be added later.");
    });

    messageInput.addEventListener("input", () => {
      resizeInput();
      updateSendButtonState();
    });

    messageInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        if (!event.repeat && !state.isSending && messageInput.value.trim().length > 0) {
          sendMessage(messageInput.value);
        }
      }
    });

    composerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!state.isSending) {
        sendMessage(messageInput.value);
      }
      if (!isMobileViewport()) {
        messageInput.focus();
      }
    });

    document.addEventListener("click", (event) => {
      if (!modelMenu.hidden && !modelSelector.contains(event.target)) {
        closeModelMenu();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!modelMenu.hidden) {
          closeModelMenu();
        }
        if (sidebar.classList.contains("is-open")) {
          closeMobileSidebar();
        }
      }
    });

    window.addEventListener("storage", (event) => {
      if (event.key === THEME_STORAGE_KEY && (event.newValue === "light" || event.newValue === "dark")) {
        applyTheme(event.newValue);
      }
    });

    window.addEventListener("resize", () => {
      resizeInput();
      if (!isMobileViewport()) {
        closeMobileSidebar();
        sidebarToggleBtn.setAttribute("aria-expanded", String(!state.sidebarCollapsed));
      }
    });
  }

  function init() {
    applyTheme(getSavedTheme());
    renderRecentChats();
    showWelcomeScreen();
    resizeInput();
    updateSendButtonState();
    bindEvents();
  }

  init();
})();
