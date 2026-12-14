// ============================================================================
// Nova AI — Day 3 Frontend Test Suite
// ============================================================================

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT_DIR = path.resolve(__dirname, "..");
const HTML_PATH = path.join(ROOT_DIR, "frontend", "index.html");
const CSS_PATH = path.join(ROOT_DIR, "frontend", "css", "style.css");
const JS_PATH = path.join(ROOT_DIR, "frontend", "js", "app.js");

const htmlContent = fs.readFileSync(HTML_PATH, "utf-8");
const cssContent = fs.readFileSync(CSS_PATH, "utf-8");
const jsContent = fs.readFileSync(JS_PATH, "utf-8");

// Minimal DOM harness to execute frontend/js/app.js directly and verify behavior
function createAppTestHarness({
  initialTheme = "dark",
  mobile = false,
  initialStorage = null,
  throwStorage = false,
} = {}) {
  class MockClassList {
    constructor(initial = []) {
      this.set = new Set(initial);
    }
    add(...tokens) {
      tokens.forEach((t) => this.set.add(t));
    }
    remove(...tokens) {
      tokens.forEach((t) => this.set.delete(t));
    }
    toggle(token, force) {
      if (force === undefined) {
        if (this.set.has(token)) {
          this.set.delete(token);
          return false;
        }
        this.set.add(token);
        return true;
      }
      if (force) {
        this.set.add(token);
      } else {
        this.set.delete(token);
      }
      return Boolean(force);
    }
    contains(token) {
      return this.set.has(token);
    }
  }

  class MockElement {
    constructor(tagName = "div", id = "", classNames = [], dataset = {}) {
      this.tagName = tagName.toUpperCase();
      this.id = id;
      this.classList = new MockClassList(classNames);
      this.dataset = { ...dataset };
      this.attributes = {};
      this.listeners = {};
      this.children = [];
      this.parentNode = null;
      this.hidden = false;
      this.disabled = false;
      this.value = "";
      this.textContent = "";
      this._innerHTML = "";
      this.style = {};
      this.scrollHeight = 40;
      this.scrollTop = 0;
      this.focused = false;
      this.selectionStart = 0;
      this.selectionEnd = 0;
    }

    get className() {
      return Array.from(this.classList.set).join(" ");
    }

    set className(val) {
      this.classList = new MockClassList(String(val).trim().split(/\s+/).filter(Boolean));
    }

    get innerHTML() {
      return this._innerHTML;
    }

    set innerHTML(val) {
      this._innerHTML = String(val);
      this.children = [];
      if (this._innerHTML) {
        const classRegex = /class="([^"]+)"/g;
        let match;
        while ((match = classRegex.exec(this._innerHTML)) !== null) {
          const child = new MockElement("span", "", match[1].split(/\s+/));
          child.parentNode = this;
          this.children.push(child);
        }
      }
    }

    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }

    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
        this.parentNode = null;
      }
    }

    replaceWith(newEl) {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx !== -1) {
        newEl.parentNode = this.parentNode;
        this.parentNode.children[idx] = newEl;
        this.parentNode = null;
      }
    }

    setAttribute(name, value) {
      this.attributes[name] = String(value);
      if (name === "hidden") this.hidden = true;
    }

    getAttribute(name) {
      return this.attributes[name] ?? null;
    }

    addEventListener(type, fn) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    }

    dispatchEvent(event) {
      event.target = event.target || this;
      event.preventDefault = event.preventDefault || (() => { event.defaultPrevented = true; });
      event.stopPropagation = event.stopPropagation || (() => { event.propagationStopped = true; });
      const handlers = this.listeners[event.type] || [];
      for (const fn of handlers) {
        fn(event);
      }
      if (!event.propagationStopped && this.parentNode) {
        this.parentNode.dispatchEvent(event);
      }
    }

    focus() {
      this.focused = true;
    }

    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    }

    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains(node));
    }

    closest(selector) {
      const cls = selector.startsWith(".") ? selector.slice(1) : null;
      let cur = this;
      while (cur) {
        if (cls && cur.classList.contains(cls)) return cur;
        cur = cur.parentNode;
      }
      return null;
    }

    querySelector(selector) {
      const cls = selector.startsWith(".") ? selector.slice(1) : null;
      for (const child of this.children) {
        if (cls && child.classList.contains(cls)) return child;
        const found = child.querySelector(selector);
        if (found) return found;
      }
      return null;
    }

    querySelectorAll(selector) {
      const results = [];
      const cls = selector.startsWith(".") ? selector.slice(1) : null;
      for (const child of this.children) {
        if (cls && child.classList.contains(cls)) results.push(child);
        results.push(...child.querySelectorAll(selector));
      }
      return results;
    }
  }

  const elementsById = {};
  const register = (el) => {
    if (el.id) elementsById[el.id] = el;
    return el;
  };

  const htmlRoot = new MockElement("html", "", [], {});
  htmlRoot.setAttribute("data-theme", initialTheme);
  const body = new MockElement("body");
  htmlRoot.appendChild(body);

  const appShell = register(new MockElement("div", "app-shell", ["app-shell"]));
  const sidebar = register(new MockElement("aside", "sidebar", ["sidebar"]));
  const sidebarBackdrop = register(new MockElement("div", "sidebar-backdrop", ["sidebar-backdrop"]));
  const sidebarToggleBtn = register(new MockElement("button", "sidebar-toggle-btn", ["icon-btn", "sidebar-toggle-btn"]));
  const sidebarCollapseBtn = register(new MockElement("button", "sidebar-collapse-btn", ["icon-btn", "sidebar-collapse-btn"]));
  const sidebarCloseBtn = register(new MockElement("button", "sidebar-close-btn", ["icon-btn", "sidebar-close-btn"]));
  const brandHome = register(new MockElement("a", "brand-home", ["brand"]));
  const newChatBtn = register(new MockElement("button", "new-chat-btn", ["new-chat-btn"]));
  const chatSearchInput = register(new MockElement("input", "chat-search-input", ["chat-search-input"]));
  const chatSearchClear = register(new MockElement("button", "chat-search-clear", ["search-clear-btn"]));
  chatSearchClear.hidden = true;
  const recentChatsCount = register(new MockElement("span", "recent-chats-count", ["sidebar-section-count"]));
  const recentChatsList = register(new MockElement("ul", "recent-chats-list", ["recent-chats-list"]));
  const recentChatsEmpty = register(new MockElement("p", "recent-chats-empty", ["recent-chats-empty"]));
  recentChatsEmpty.hidden = true;

  const modelSelector = register(new MockElement("div", "model-selector", ["model-selector"]));
  const modelSelectorBtn = register(new MockElement("button", "model-selector-btn", ["model-selector-btn"]));
  const modelCurrentName = register(new MockElement("span", "model-current-name", ["model-current-name"]));
  modelCurrentName.textContent = "Nova Core";
  const modelMenu = register(new MockElement("ul", "model-menu", ["model-menu"]));
  modelMenu.hidden = true;
  ["Nova Core", "Nova Creative", "Nova Code"].forEach((name, idx) => {
    const opt = new MockElement("button", "", idx === 0 ? ["model-option", "is-selected"] : ["model-option"], { model: name });
    modelMenu.appendChild(opt);
  });
  modelSelector.appendChild(modelSelectorBtn);
  modelSelector.appendChild(modelMenu);

  const themeToggleBtn = register(new MockElement("button", "theme-toggle-btn", ["theme-toggle-btn"]));
  const themeLabel = register(new MockElement("span", "theme-label", ["theme-label"]));
  const chatWorkspace = register(new MockElement("main", "chat-workspace", ["chat-workspace"]));
  const welcomeScreen = register(new MockElement("section", "welcome-screen", ["welcome-screen"]));
  const chatMessages = register(new MockElement("section", "chat-messages", ["chat-messages"]));
  chatMessages.hidden = true;

  const promptGrid = register(new MockElement("div", "prompt-grid", ["prompt-grid"]));
  const cardData = [
    { title: "Learn Something", prompt: "Explain artificial intelligence in simple words." },
    { title: "Write Code", prompt: "Write a Python program to sort a list." },
    { title: "Explore Ideas", prompt: "Give me five innovative AI project ideas." },
    { title: "Summarize Text", prompt: "Summarize the importance of machine learning." },
  ];
  const promptCards = cardData.map((item) => {
    const card = new MockElement("button", "", ["prompt-card"], { prompt: item.prompt });
    const titleSpan = new MockElement("span", "", ["prompt-title"]);
    titleSpan.textContent = item.title;
    card.appendChild(titleSpan);
    promptGrid.appendChild(card);
    return card;
  });
  welcomeScreen.appendChild(promptGrid);

  const composerForm = register(new MockElement("form", "composer-form", ["composer-form"]));
  const attachBtn = register(new MockElement("button", "attach-btn", ["attach-btn"]));
  const messageInput = register(new MockElement("textarea", "message-input", ["message-input"]));
  const sendBtn = register(new MockElement("button", "send-btn", ["send-btn"]));
  sendBtn.disabled = true;
  const composerHint = register(new MockElement("p", "composer-hint", ["composer-hint"]));

  composerForm.appendChild(attachBtn);
  composerForm.appendChild(messageInput);
  composerForm.appendChild(sendBtn);

  appShell.appendChild(sidebar);
  appShell.appendChild(sidebarBackdrop);
  appShell.appendChild(modelSelector);
  appShell.appendChild(themeToggleBtn);
  appShell.appendChild(chatWorkspace);
  chatWorkspace.appendChild(welcomeScreen);
  chatWorkspace.appendChild(chatMessages);
  appShell.appendChild(composerForm);
  body.appendChild(appShell);

  const storage = initialStorage ? { ...initialStorage } : {};
  if (!initialStorage && initialTheme) {
    storage["nova-ai-theme"] = initialTheme;
  }

  const docListeners = {};
  const winListeners = {};
  const timers = [];

  const mockDocument = {
    documentElement: htmlRoot,
    body,
    getElementById: (id) => elementsById[id] || null,
    createElement: (tag) => new MockElement(tag),
    addEventListener: (type, fn) => {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    },
    dispatchEvent: (event) => {
      for (const fn of docListeners[event.type] || []) fn(event);
    },
  };

  const mockWindow = {
    localStorage: {
      getItem: (k) => {
        if (throwStorage) throw new Error("Storage blocked");
        return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null;
      },
      setItem: (k, v) => {
        if (throwStorage) throw new Error("Storage blocked");
        storage[k] = String(v);
      },
    },
    matchMedia: (query) => ({
      matches: query.includes("768px") ? mobile : false,
    }),
    setTimeout: (fn, delay) => {
      const id = timers.length + 1;
      timers.push({ id, fn, delay, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const t = timers.find((item) => item.id === id);
      if (t) t.cleared = true;
    },
    addEventListener: (type, fn) => {
      if (!winListeners[type]) winListeners[type] = [];
      winListeners[type].push(fn);
    },
    dispatchEvent: (event) => {
      for (const fn of winListeners[event.type] || []) fn(event);
    },
  };

  const context = {
    window: mockWindow,
    document: mockDocument,
    navigator: {},
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Set,
  };
  mockWindow.window = mockWindow;

  vm.runInNewContext(jsContent, context);

  return {
    elements: elementsById,
    htmlRoot,
    promptCards,
    storage,
    timers,
    mockDocument,
    mockWindow,
    flushTimers: () => {
      for (const t of timers) {
        if (!t.cleared) {
          t.cleared = true;
          t.fn();
        }
      }
    },
  };
}

// ============================================================================
// 1. Day 3 Welcome Screen & Suggested Prompt Cards Markup
// ============================================================================
test("Day 3 Welcome Screen & Prompt Cards Markup", async (t) => {
  await t.test("welcome section contains centered greeting and subtitle", () => {
    assert.match(htmlContent, /<section class="welcome-screen" id="welcome-screen"/);
    assert.match(htmlContent, /<h2 class="welcome-heading">How can I help you today\?<\/h2>/);
    assert.match(
      htmlContent,
      /<p class="welcome-subtitle">\s*Your intelligent AI assistant for learning, creating and exploring\.\s*<\/p>/
    );
  });

  await t.test("contains all four Day 3 suggested prompt cards with exact titles, descriptions, prompts, and unique icons", () => {
    const expectedCards = [
      {
        title: "Learn Something",
        description: "Explore new topics and understand complex concepts.",
        prompt: "Explain artificial intelligence in simple words.",
        iconClass: "is-learning",
      },
      {
        title: "Write Code",
        description: "Generate, understand and improve programming code.",
        prompt: "Write a Python program to sort a list.",
        iconClass: "is-coding",
      },
      {
        title: "Explore Ideas",
        description: "Discover creative ideas and solve problems.",
        prompt: "Give me five innovative AI project ideas.",
        iconClass: "is-ideas",
      },
      {
        title: "Summarize Text",
        description: "Convert lengthy information into simple summaries.",
        prompt: "Summarize the importance of machine learning.",
        iconClass: "is-summarize",
      },
    ];

    const cardMatches = htmlContent.match(/class="prompt-card"/g) || [];
    assert.strictEqual(cardMatches.length, 4, "Exactly 4 prompt cards must exist");

    for (const card of expectedCards) {
      assert.ok(htmlContent.includes(`<span class="prompt-title">${card.title}</span>`), `Missing card title: ${card.title}`);
      assert.ok(htmlContent.includes(`<span class="prompt-desc">${card.description}</span>`), `Missing card desc: ${card.description}`);
      assert.ok(htmlContent.includes(`data-prompt="${card.prompt}"`), `Missing card prompt: ${card.prompt}`);
      assert.ok(htmlContent.includes(`class="prompt-icon ${card.iconClass}"`), `Missing unique icon class: ${card.iconClass}`);
    }
  });

  await t.test("preserves existing Day 1 & Day 2 structural elements and accessibility attributes", () => {
    assert.match(htmlContent, /<!DOCTYPE html>/i);
    assert.match(htmlContent, /<html\s+lang="en"\s+data-theme="dark">/);
    assert.match(htmlContent, /<aside class="sidebar" id="sidebar"/);
    assert.match(htmlContent, /<header class="top-nav">/);
    assert.match(htmlContent, /<main class="chat-workspace" id="chat-workspace">/);
    assert.match(htmlContent, /<footer class="composer-area">/);
    assert.match(htmlContent, /id="model-selector"/);
    assert.match(htmlContent, /id="theme-toggle-btn"/);
    assert.match(htmlContent, /id="chat-search-input"/);
    assert.match(htmlContent, /id="new-chat-btn"/);
  });
});

// ============================================================================
// 2. CSS Design, Hover Animations, Themes & Responsive Layout
// ============================================================================
test("Day 3 CSS Card Design, Themes & Responsive Grid", async (t) => {
  await t.test("welcome screen is centered and cleanly spaced above composer", () => {
    assert.match(cssContent, /\.welcome-screen\s*\{[^}]*margin:\s*auto auto;/);
    assert.match(cssContent, /\.welcome-screen\s*\{[^}]*text-align:\s*center;/);
    assert.match(cssContent, /\.welcome-screen\s*\{[^}]*align-items:\s*center;/);
    assert.match(cssContent, /\.chat-workspace\s*\{[^}]*flex:\s*1;[^}]*overflow-y:\s*auto;/s);
    assert.match(cssContent, /\.composer-area\s*\{[^}]*flex-shrink:\s*0;/);
  });

  await t.test("prompt cards have rounded corners, shadow, background, and hover animation", () => {
    assert.match(cssContent, /\.prompt-card\s*\{[^}]*border-radius:\s*var\(--radius-lg\);/);
    assert.match(cssContent, /\.prompt-card\s*\{[^}]*box-shadow:\s*var\(--shadow-sm\);/);
    assert.match(cssContent, /\.prompt-card\s*\{[^}]*background:\s*linear-gradient\(/);
    assert.match(cssContent, /\.prompt-card:hover\s*\{[^}]*transform:\s*translateY\(-4px\);/);
    assert.match(cssContent, /\.prompt-card:hover\s*\.prompt-icon\s*\{[^}]*transform:\s*scale\(1\.08\);/);
  });

  await t.test("responsive grid supports 4 columns desktop, 2 columns tablet, and 2/1 columns mobile", () => {
    // Desktop: 4 columns
    assert.match(cssContent, /\.prompt-grid\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/);
    // Tablet (<= 1140px): 2 columns
    assert.match(cssContent, /@media\s*\(max-width:\s*1140px\)\s*\{[\s\S]*?\.prompt-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
    // Larger Mobile (<= 768px): 2 columns
    assert.match(cssContent, /@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*?\.prompt-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
    // Small Mobile (<= 480px): 1 column
    assert.match(cssContent, /@media\s*\(max-width:\s*480px\)\s*\{[\s\S]*?\.prompt-grid\s*\{[^}]*grid-template-columns:\s*1fr;/);
    // No horizontal overflow
    assert.match(cssContent, /overflow-x:\s*hidden;/);
  });

  await t.test("dark and light themes define complete CSS variable palettes including card icon accents", () => {
    assert.match(cssContent, /html\[data-theme="dark"\]\s*\{[\s\S]*?--bg-surface:/);
    assert.match(cssContent, /html\[data-theme="light"\]\s*\{[\s\S]*?--bg-surface:/);
    assert.match(cssContent, /\.prompt-icon\.is-ideas/);
    assert.match(cssContent, /html\[data-theme="light"\]\s*\.prompt-icon\.is-ideas/);
    assert.match(cssContent, /\.prompt-icon\.is-summarize/);
    assert.match(cssContent, /html\[data-theme="light"\]\s*\.prompt-icon\.is-summarize/);
  });

  await t.test("sidebar header and topbar remain aligned", () => {
    assert.match(cssContent, /--topbar-height:\s*62px;/);
    assert.match(cssContent, /\.sidebar-header\s*\{[^}]*height:\s*var\(--topbar-height\);/);
    assert.match(cssContent, /\.top-nav\s*\{[^}]*height:\s*var\(--topbar-height\);/);
  });
});

// ============================================================================
// 3. Interactive JavaScript Execution Tests (app.js)
// ============================================================================
test("Day 3 Interactive JavaScript Behavior (Live App Execution)", async (t) => {
  await t.test("welcome screen is visible on initial load and chat thread is hidden", () => {
    const app = createAppTestHarness();
    assert.strictEqual(app.elements["welcome-screen"].hidden, false);
    assert.strictEqual(app.elements["chat-messages"].hidden, true);
    assert.strictEqual(app.elements["send-btn"].disabled, true);
  });

  await t.test("clicking each of the 4 cards populates message input, enables send, focuses input, and does NOT auto-send", () => {
    const app = createAppTestHarness();
    const expectedPrompts = [
      "Explain artificial intelligence in simple words.",
      "Write a Python program to sort a list.",
      "Give me five innovative AI project ideas.",
      "Summarize the importance of machine learning.",
    ];

    app.promptCards.forEach((card, index) => {
      card.dispatchEvent({ type: "click" });

      const input = app.elements["message-input"];
      assert.strictEqual(input.value, expectedPrompts[index]);
      assert.strictEqual(app.elements["send-btn"].disabled, false, "Send button should enable after populating prompt");
      assert.strictEqual(input.focused, true, "Message input should be focused for editing");
      assert.strictEqual(input.selectionStart, expectedPrompts[index].length);
      assert.strictEqual(input.selectionEnd, expectedPrompts[index].length);

      // Must NOT auto-send
      assert.strictEqual(app.elements["welcome-screen"].hidden, false, "Welcome screen must stay visible (not auto-sent)");
      assert.strictEqual(app.elements["chat-messages"].hidden, true, "Chat thread must stay hidden (not auto-sent)");
      assert.strictEqual(app.elements["chat-messages"].children.length, 0, "No message should be sent automatically");
    });
  });

  await t.test("user can edit the populated prompt and then send it manually", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];

    // Click Card 2 (Write Code)
    app.promptCards[1].dispatchEvent({ type: "click" });
    assert.strictEqual(input.value, "Write a Python program to sort a list.");

    // Edit prompt before sending
    input.value = `${input.value} Use ascending order.`;
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(app.elements["send-btn"].disabled, false);

    // Submit form
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    assert.strictEqual(app.elements["welcome-screen"].hidden, true);
    assert.strictEqual(app.elements["chat-messages"].hidden, false);
    assert.strictEqual(input.value, "");
    assert.strictEqual(app.elements["send-btn"].disabled, true);

    // Demo reply resolves after timer
    app.flushTimers();
    assert.strictEqual(app.elements["chat-messages"].children.length, 2);
  });

  await t.test("dark and light theme toggle works and persists across reloads", () => {
    const app = createAppTestHarness({ initialTheme: "dark" });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "dark");
    assert.strictEqual(app.elements["theme-label"].textContent, "Light");

    app.elements["theme-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "light");
    assert.strictEqual(app.storage["nova-ai-theme"], "light");
    assert.strictEqual(app.elements["theme-label"].textContent, "Dark");

    app.elements["theme-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "dark");
    assert.strictEqual(app.storage["nova-ai-theme"], "dark");
  });

  await t.test("sidebar collapse, search filter, and mobile drawer continue working cleanly", () => {
    const desktopApp = createAppTestHarness({ mobile: false });
    assert.strictEqual(desktopApp.elements["recent-chats-list"].children.length, 3);

    // Search conversations
    desktopApp.elements["chat-search-input"].value = "debounce";
    desktopApp.elements["chat-search-input"].dispatchEvent({ type: "input" });
    assert.strictEqual(desktopApp.elements["recent-chats-list"].children.length, 1);

    // Desktop sidebar collapse/expand
    desktopApp.elements["sidebar-collapse-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(desktopApp.elements["app-shell"].classList.contains("is-sidebar-collapsed"), true);
    desktopApp.elements["sidebar-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(desktopApp.elements["app-shell"].classList.contains("is-sidebar-collapsed"), false);

    // Mobile drawer open/close
    const mobileApp = createAppTestHarness({ mobile: true });
    mobileApp.elements["sidebar-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(mobileApp.elements["sidebar"].classList.contains("is-open"), true);
    mobileApp.elements["sidebar-close-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(mobileApp.elements["sidebar"].classList.contains("is-open"), false);
  });

  await t.test("model selector dropdown switches models and updates selection state", () => {
    const app = createAppTestHarness();
    const menu = app.elements["model-menu"];
    const btn = app.elements["model-selector-btn"];

    assert.strictEqual(menu.hidden, true);
    btn.dispatchEvent({ type: "click" });
    assert.strictEqual(menu.hidden, false);

    const codeOption = menu.children.find((c) => c.dataset.model === "Nova Code");
    assert.ok(codeOption, "Nova Code option must exist");
    codeOption.dispatchEvent({ type: "click" });

    assert.strictEqual(app.elements["model-current-name"].textContent, "Nova Code");
    assert.strictEqual(menu.hidden, true);
    assert.strictEqual(codeOption.classList.contains("is-selected"), true);
  });

  await t.test("all 4 Day 3 prompt cards produce safe contextual demo replies when submitted", () => {
    const expectedSnippets = [
      "Artificial Intelligence Explained Simply",
      "Python List Sorting Examples",
      "Five AI Project Ideas",
      "Importance of Machine Learning",
    ];

    expectedSnippets.forEach((snippet, index) => {
      const app = createAppTestHarness();
      app.promptCards[index].dispatchEvent({ type: "click" });
      app.elements["composer-form"].dispatchEvent({ type: "submit" });
      app.flushTimers();

      const rows = app.elements["chat-messages"].children;
      assert.strictEqual(rows.length, 2);
      const aiBubble = rows[1].querySelector(".message-bubble");
      assert.ok(aiBubble, "AI message bubble must exist");
      assert.ok(aiBubble.innerHTML.includes(snippet), `Expected demo reply to include "${snippet}"`);
    });
  });
});

// ============================================================================
// 4. Day 4 Chat Conversation Interface & Behavior Tests
// ============================================================================
test("Day 4 Chat Interface, Safety, Multiline & Scroll Behavior", async (t) => {
  await t.test("user messages render via textContent (no raw HTML injection) and support multiline text", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];
    const payload = '<img src=x onerror="alert(1)">\nSecond line\n\nThird line';

    input.value = payload;
    input.dispatchEvent({ type: "input" });
    app.elements["composer-form"].dispatchEvent({ type: "submit" });

    const rows = app.elements["chat-messages"].children;
    assert.strictEqual(rows.length, 2, "User row and thinking indicator row should render");
    const userBubble = rows[0].querySelector(".message-bubble");
    assert.ok(userBubble, "User bubble must exist");
    assert.strictEqual(userBubble.textContent, payload);
    assert.strictEqual(userBubble.innerHTML, "", "User bubble must not use innerHTML");
  });

  await t.test("Enter sends, Shift+Enter keeps newline, and empty/whitespace messages are blocked", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];

    // Empty and whitespace-only submissions must be ignored
    input.value = "   \n  \t ";
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(app.elements["send-btn"].disabled, true);
    input.dispatchEvent({ type: "keydown", key: "Enter", shiftKey: false, isComposing: false });
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    assert.strictEqual(app.elements["chat-messages"].children.length, 0);
    assert.strictEqual(app.elements["welcome-screen"].hidden, false);

    // Shift + Enter must not send or prevent default newline insertion
    input.value = "First line";
    input.dispatchEvent({ type: "input" });
    const shiftEnterEvent = { type: "keydown", key: "Enter", shiftKey: true, isComposing: false };
    input.dispatchEvent(shiftEnterEvent);
    assert.notStrictEqual(shiftEnterEvent.defaultPrevented, true);
    assert.strictEqual(app.elements["chat-messages"].children.length, 0);

    // Plain Enter sends the message
    const enterEvent = { type: "keydown", key: "Enter", shiftKey: false, isComposing: false };
    input.dispatchEvent(enterEvent);
    assert.strictEqual(enterEvent.defaultPrevented, true);
    assert.strictEqual(input.value, "");
    assert.strictEqual(app.elements["send-btn"].disabled, true);
    assert.strictEqual(app.elements["chat-messages"].children.length, 2);
  });

  await t.test("displays 'Nova AI is thinking...' loading indicator, auto-scrolls, and supports multiple turns", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];
    const workspace = app.elements["chat-workspace"];
    workspace.scrollHeight = 420;

    // Turn 1
    input.value = "Hello Nova";
    input.dispatchEvent({ type: "input" });
    app.elements["composer-form"].dispatchEvent({ type: "submit" });

    assert.strictEqual(workspace.scrollTop, 420, "Workspace must auto-scroll on user message & thinking row");
    const thinkingLabel = app.elements["chat-messages"].children[1].querySelector(".typing-label");
    assert.ok(thinkingLabel, "Thinking indicator label must render");
    assert.strictEqual(thinkingLabel.textContent, "Nova AI is thinking...");

    workspace.scrollHeight = 760;
    app.flushTimers();
    assert.strictEqual(workspace.scrollTop, 760, "Workspace must auto-scroll when demo response renders");
    assert.strictEqual(app.elements["chat-messages"].children.length, 2);

    // Turn 2 in the same conversation
    input.value = "Tell me what you can do";
    input.dispatchEvent({ type: "input" });
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    workspace.scrollHeight = 1100;
    app.flushTimers();

    const rows = app.elements["chat-messages"].children;
    assert.strictEqual(rows.length, 4, "Multiple turns must accumulate in the same conversation");
    assert.strictEqual(rows[0].classList.contains("is-user"), true);
    assert.strictEqual(rows[1].classList.contains("is-ai"), true);
    assert.strictEqual(rows[2].classList.contains("is-user"), true);
    assert.strictEqual(rows[3].classList.contains("is-ai"), true);
    assert.strictEqual(workspace.scrollTop, 1100);
  });

  await t.test("New Chat clears active conversation, cancels pending timers, and restores welcome screen", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];

    input.value = "Start a conversation";
    input.dispatchEvent({ type: "input" });
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    assert.strictEqual(app.elements["welcome-screen"].hidden, true);
    assert.strictEqual(app.elements["chat-messages"].hidden, false);

    app.elements["new-chat-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(app.elements["welcome-screen"].hidden, false);
    assert.strictEqual(app.elements["chat-messages"].hidden, true);
    assert.strictEqual(app.elements["chat-messages"].children.length, 0);
    assert.strictEqual(input.focused, true);

    // Flushing previously scheduled timer after New Chat must not inject stale replies
    app.flushTimers();
    assert.strictEqual(app.elements["chat-messages"].children.length, 0);
    assert.strictEqual(app.elements["welcome-screen"].hidden, false);
  });

  await t.test("Day 4 CSS fixes: desktop hides mobile close button, suppresses double focus ring, wraps multiline user bubbles", () => {
    const iconBtnIdx = cssContent.indexOf(".icon-btn {");
    const closeBtnHideMatch = cssContent.match(/\.sidebar-close-btn,\s*\.sidebar-toggle-btn\s*\{\s*display:\s*none;\s*\}/);
    assert.ok(closeBtnHideMatch, "Desktop rule hiding .sidebar-close-btn and .sidebar-toggle-btn must exist");
    assert.ok(closeBtnHideMatch.index > iconBtnIdx, ".sidebar-close-btn display:none rule must come after .icon-btn");

    assert.match(cssContent, /\.message-input:focus-visible\s*\{[^}]*outline:\s*none;/);
    assert.match(cssContent, /\.message-row\.is-user\s+\.message-bubble\s*\{[^}]*white-space:\s*pre-wrap;/);
    assert.match(cssContent, /@media\s*\(max-width:\s*480px\)\s*\{[\s\S]*?\.message-bubble-wrap[\s\S]*?max-width:\s*calc\(100% - 40px\);/);
  });
});

// ============================================================================
// 5. Day 5 Advanced Message Composer & Sending State Tests
// ============================================================================
test("Day 5 Auto-Resizing Composer, Duplicate Prevention & Accessibility", async (t) => {
  await t.test("textarea auto-resizes up to 168px, switches overflowY at max height, and resets after send", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];

    // Initial state: empty input has default height and hidden overflow
    assert.strictEqual(input.style.height, "");
    assert.strictEqual(input.style.overflowY, "hidden");

    // Multiline text below max height (110px <= 168px)
    input.value = "Line 1\nLine 2\nLine 3";
    input.scrollHeight = 110;
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(input.style.height, "110px");
    assert.strictEqual(input.style.overflowY, "hidden");

    // Very tall text above max height (280px > 168px) caps height and enables internal scrolling
    input.value = "Line 1\nLine 2\nLine 3\nLine 4\nLine 5\nLine 6\nLine 7\nLine 8";
    input.scrollHeight = 280;
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(input.style.height, "168px");
    assert.strictEqual(input.style.overflowY, "auto");

    // Sending clears input and resets height & overflowY
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    assert.strictEqual(input.value, "");
    assert.strictEqual(input.style.height, "");
    assert.strictEqual(input.style.overflowY, "hidden");
  });

  await t.test("trims leading and trailing whitespace before sending and displaying user message", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];

    input.value = "   \n  Hello Nova AI   \n  ";
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(app.elements["send-btn"].disabled, false);

    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    const userBubble = app.elements["chat-messages"].children[0].querySelector(".message-bubble");
    assert.ok(userBubble, "User bubble must exist");
    assert.strictEqual(userBubble.textContent, "Hello Nova AI");
  });

  await t.test("prevents duplicate submissions while a reply is pending and clears loading state afterwards", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];
    const sendBtn = app.elements["send-btn"];

    input.value = "First question";
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(sendBtn.disabled, false);
    assert.strictEqual(sendBtn.getAttribute("aria-busy"), "false");

    // Submit 1st message
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    assert.strictEqual(sendBtn.disabled, true);
    assert.strictEqual(sendBtn.classList.contains("is-sending"), true);
    assert.strictEqual(sendBtn.getAttribute("aria-busy"), "true");
    assert.strictEqual(app.elements["chat-messages"].children.length, 2);

    // Attempt duplicate submission (via form submit and Enter) while still thinking
    input.value = "Duplicate attempt";
    input.dispatchEvent({ type: "input" });
    assert.strictEqual(sendBtn.disabled, true, "Send button must remain disabled while reply is pending");
    app.elements["composer-form"].dispatchEvent({ type: "submit" });
    input.dispatchEvent({ type: "keydown", key: "Enter", shiftKey: false, isComposing: false, repeat: false });
    assert.strictEqual(app.elements["chat-messages"].children.length, 2, "Duplicate send must be blocked while sending");

    // Resolve timer: loading indicator is removed, sending state resets, and typed text enables sendBtn
    app.flushTimers();
    assert.strictEqual(sendBtn.classList.contains("is-sending"), false);
    assert.strictEqual(sendBtn.getAttribute("aria-busy"), "false");
    assert.strictEqual(sendBtn.disabled, false, "Send button re-enables because new text is in the input");
    assert.strictEqual(app.elements["chat-messages"].children.length, 2);
    assert.strictEqual(app.elements["chat-messages"].children[1].querySelector(".typing-label"), null);
  });

  await t.test("ignores Enter key-repeat events and preserves Shift+Enter newline behavior", () => {
    const app = createAppTestHarness();
    const input = app.elements["message-input"];

    input.value = "Check key repeat";
    input.dispatchEvent({ type: "input" });

    const repeatEnter = { type: "keydown", key: "Enter", shiftKey: false, isComposing: false, repeat: true };
    input.dispatchEvent(repeatEnter);
    assert.strictEqual(repeatEnter.defaultPrevented, true);
    assert.strictEqual(app.elements["chat-messages"].children.length, 0);

    const shiftEnter = { type: "keydown", key: "Enter", shiftKey: true, isComposing: false, repeat: false };
    input.dispatchEvent(shiftEnter);
    assert.notStrictEqual(shiftEnter.defaultPrevented, true);
    assert.strictEqual(app.elements["chat-messages"].children.length, 0);

    const realEnter = { type: "keydown", key: "Enter", shiftKey: false, isComposing: false, repeat: false };
    input.dispatchEvent(realEnter);
    assert.strictEqual(app.elements["chat-messages"].children.length, 2);
  });

  await t.test("Day 5 markup & CSS define composer accessibility attributes, send states, and mobile sizing", () => {
    assert.match(htmlContent, /id="message-input"[\s\S]*?aria-multiline="true"/);
    assert.match(htmlContent, /id="send-btn"[\s\S]*?aria-busy="false"/);
    assert.match(cssContent, /\.message-input\s*\{[^}]*min-height:\s*36px;[^}]*max-height:\s*168px;/);
    assert.match(cssContent, /\.send-btn:hover:not\(:disabled\)/);
    assert.match(cssContent, /\.send-btn\.is-sending:disabled/);
    assert.match(cssContent, /@media\s*\(max-width:\s*480px\)\s*\{[\s\S]*?\.attach-btn,\s*\.send-btn\s*\{[^}]*width:\s*34px;[^}]*height:\s*34px;/);
  });
});

// ============================================================================
// 6. Day 6 Dark & Light Theme Persistence and Accessibility Tests
// ============================================================================
test("Day 6 Persistent Dark & Light Theme System", async (t) => {
  await t.test("defaults to dark theme when storage is empty and does not overwrite storage on init", () => {
    const app = createAppTestHarness({ initialStorage: {} });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "dark");
    assert.strictEqual(Object.prototype.hasOwnProperty.call(app.storage, "nova-ai-theme"), false);
    assert.strictEqual(app.elements["theme-toggle-btn"].getAttribute("aria-pressed"), "false");
    assert.strictEqual(app.elements["theme-toggle-btn"].getAttribute("aria-label"), "Switch to light theme");
    assert.strictEqual(app.elements["theme-toggle-btn"].getAttribute("title"), "Switch to light theme");
  });

  await t.test("handles invalid localStorage values safely without overwriting saved data on init", () => {
    const app = createAppTestHarness({ initialStorage: { "nova-ai-theme": "invalid-mode" } });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "dark");
    assert.strictEqual(app.storage["nova-ai-theme"], "invalid-mode");
  });

  await t.test("persists light and dark theme choices across simulated browser refreshes", () => {
    const session1 = createAppTestHarness({ initialStorage: {} });
    session1.elements["theme-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(session1.htmlRoot.getAttribute("data-theme"), "light");
    assert.strictEqual(session1.storage["nova-ai-theme"], "light");

    // Simulated refresh with saved light theme
    const session2 = createAppTestHarness({ initialStorage: { ...session1.storage } });
    assert.strictEqual(session2.htmlRoot.getAttribute("data-theme"), "light");
    assert.strictEqual(session2.elements["theme-toggle-btn"].getAttribute("aria-pressed"), "true");
    assert.strictEqual(session2.elements["theme-toggle-btn"].getAttribute("aria-label"), "Switch to dark theme");
    assert.strictEqual(session2.elements["theme-toggle-btn"].getAttribute("title"), "Switch to dark theme");
    assert.strictEqual(session2.elements["theme-label"].textContent, "Dark");

    // Switch back to dark and simulate refresh
    session2.elements["theme-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(session2.storage["nova-ai-theme"], "dark");

    const session3 = createAppTestHarness({ initialStorage: { ...session2.storage } });
    assert.strictEqual(session3.htmlRoot.getAttribute("data-theme"), "dark");
    assert.strictEqual(session3.elements["theme-toggle-btn"].getAttribute("aria-pressed"), "false");
    assert.strictEqual(session3.elements["theme-label"].textContent, "Light");
  });

  await t.test("survives restricted localStorage errors without throwing and toggles theme in memory", () => {
    const app = createAppTestHarness({ throwStorage: true });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "dark");
    app.elements["theme-toggle-btn"].dispatchEvent({ type: "click" });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "light");
  });

  await t.test("syncs theme across tabs via storage event without rewriting storage", () => {
    const app = createAppTestHarness({ initialStorage: { "nova-ai-theme": "dark" } });
    app.mockWindow.dispatchEvent({ type: "storage", key: "nova-ai-theme", newValue: "light" });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "light");
    assert.strictEqual(app.elements["theme-toggle-btn"].getAttribute("aria-pressed"), "true");

    // Invalid storage event value must be ignored
    app.mockWindow.dispatchEvent({ type: "storage", key: "nova-ai-theme", newValue: "broken" });
    assert.strictEqual(app.htmlRoot.getAttribute("data-theme"), "light");
  });

  await t.test("pre-paint script in <head> runs before style.css and applies saved light theme immediately", () => {
    const headEndIdx = htmlContent.indexOf("</head>");
    const headHtml = htmlContent.slice(0, headEndIdx);
    const cssLinkIdx = headHtml.indexOf('href="css/style.css"');
    const scriptMatch = headHtml.match(/<script>([\s\S]*?)<\/script>/);

    assert.ok(scriptMatch, "Inline pre-paint theme script must exist inside <head>");
    assert.ok(scriptMatch.index < cssLinkIdx, "Pre-paint theme script must appear before style.css link");

    let appliedTheme = "dark";
    vm.runInNewContext(scriptMatch[1], {
      window: {
        localStorage: { getItem: () => "light" },
      },
      document: {
        documentElement: {
          setAttribute: (name, value) => {
            if (name === "data-theme") appliedTheme = value;
          },
        },
      },
    });
    assert.strictEqual(appliedTheme, "light");
  });

  await t.test("CSS defines color-scheme, complete light/dark surfaces, transitions, and reduced-motion support", () => {
    assert.match(htmlContent, /<button[\s\S]*?type="button"[\s\S]*?id="theme-toggle-btn"/);
    assert.match(cssContent, /html\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark;/);
    assert.match(cssContent, /html\[data-theme="light"\]\s*\{[^}]*color-scheme:\s*light;/);
    assert.match(cssContent, /html\[data-theme="light"\]\s+\.chat-search-input/);
    assert.match(cssContent, /\.message-row\.is-ai\s+\.message-bubble\s*\{[^}]*transition:/);
    assert.match(cssContent, /\.composer-box\s*\{[^}]*transition:[^}]*background-color/);
    assert.match(cssContent, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });
});
