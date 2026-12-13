(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // src/islands/message-bus.js
  function registerHandler(messageType, handler) {
    if (handlers.has(messageType)) {
      console.warn(`[MessageBus] Overwriting handler for "${messageType}"`);
    }
    handlers.set(messageType, handler);
  }
  function initMessageBus() {
    browser.runtime.onMessage.addListener((message, _sender) => {
      const handler = handlers.get(message.type);
      if (handler) {
        return handler(message);
      }
      return false;
    });
  }
  function sendToBackground(message) {
    return browser.runtime.sendMessage(message);
  }
  var handlers;
  var init_message_bus = __esm({
    "src/islands/message-bus.js"() {
      handlers = /* @__PURE__ */ new Map();
    }
  });

  // src/islands/image-fetch.js
  async function fetchPageImages(urls) {
    const remoteUrls = urls.filter((url) => !url.startsWith("blob:"));
    const images = remoteUrls.length > 0 ? await sendToBackground({ type: "fetchImagesAsBase64", urls: remoteUrls }) : {};
    for (const url of urls) {
      if (!url.startsWith("blob:")) continue;
      try {
        if (new URL(url).origin !== location.origin) continue;
        const response = await fetch(url);
        if (!response.ok) continue;
        const blob = await response.blob();
        if (!blob.type.startsWith("image/") || blob.size === 0) continue;
        images[url] = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      } catch {
      }
    }
    return images;
  }
  var init_image_fetch = __esm({
    "src/islands/image-fetch.js"() {
      init_message_bus();
    }
  });

  // src/islands/extractor.js
  function initExtractorIsland() {
    registerHandler("getPageInfo", () => Promise.resolve(getPageInfo()));
    registerHandler("extractPageContent", (msg) => Promise.resolve(extractContent(msg.options)));
    registerHandler("fetchPageImages", (msg) => fetchPageImages(msg.urls));
  }
  function getPageInfo() {
    return {
      isConfluence: detectConfluence(),
      isJira: detectJira(),
      isEditing: detectEditor(),
      url: window.location.href,
      title: document.title
    };
  }
  function detectConfluence() {
    return !!(document.querySelector('[data-testid="page-content"], .wiki-content') || window.location.hostname.endsWith(".atlassian.net") && /^\/wiki(?:\/|$)/.test(window.location.pathname) || !document.querySelector(`#jira, ${jiraDescription}, ${jiraSummary}`) && (document.querySelector("#main-content") || document.body.classList.contains("theme-default")));
  }
  function detectJira() {
    return !!(document.querySelector("#jira") || document.querySelector('[data-testid="issue.views.issue-base.foundation.summary.heading"]') || window.location.hostname.includes("atlassian.net"));
  }
  function detectEditor() {
    return !!(document.querySelector('[contenteditable="true"]') || document.querySelector(".ProseMirror") || document.querySelector("#tinymce"));
  }
  function extractContent(options = {}) {
    const { includeMetadata = true, selectedOnly = false } = options;
    let html = "";
    const selection = window.getSelection();
    if (selectedOnly && selection && !selection.isCollapsed) {
      const range = selection.getRangeAt(0);
      const container = document.createElement("div");
      container.appendChild(range.cloneContents());
      html = container.innerHTML;
    } else {
      html = extractFullContent();
    }
    const metadata = includeMetadata ? extractMetadata() : {};
    const imageUrls = collectImageUrls(html);
    return { html, metadata, imageUrls };
  }
  function extractFullContent() {
    const cloudPage = document.querySelector('[data-testid="page-content"]');
    if (cloudPage) return cloudPage.innerHTML;
    const jiraDesc = document.querySelector(jiraDescription);
    if (jiraDesc) {
      const summary = document.querySelector(jiraSummary);
      const titleHtml = summary ? `<h1>${escapeHtml(summary.textContent)}</h1>` : "";
      const rendered = jiraDesc.querySelector(".ak-renderer-document") || jiraDesc;
      return titleHtml + rendered.innerHTML;
    }
    const confluence = document.querySelector(".wiki-content");
    if (confluence) return confluence.innerHTML;
    const comments = document.querySelectorAll(
      '[data-testid="issue.activity.comments-list"] :is(.ak-renderer-document, .user-content-block:not(:has(.ak-renderer-document))), .activity-comment .action-body'
    );
    if (comments.length > 0) {
      return [...comments].map((comment) => comment.innerHTML).join("\n<hr>\n");
    }
    const main = document.querySelector(".user-content-block") || document.querySelector('#main-content, main, [role="main"]');
    return main ? main.innerHTML : "";
  }
  function extractMetadata() {
    const meta = {
      title: document.title,
      url: window.location.href,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const selectors = {
      spaceKey: 'meta[name="ajs-space-key"]',
      pageId: 'meta[name="ajs-page-id"]'
    };
    for (const [key, sel] of Object.entries(selectors)) {
      const el = document.querySelector(sel);
      if (el) meta[key] = el.content;
    }
    const author = document.querySelector(".page-metadata-modification-info .author") || document.querySelector('[data-testid="page-metadata-banner--last-modified-by"]');
    if (author) meta.author = author.textContent.trim();
    const labels = document.querySelectorAll('.label-list .label, [data-testid="label"]');
    if (labels.length > 0) meta.labels = [...labels].map((l) => l.textContent.trim());
    const issueKey = document.querySelector(
      '[data-testid="issue.views.issue-base.foundation.breadcrumbs.current-issue.item"], #key-val'
    );
    if (issueKey) meta.issueKey = issueKey.textContent.trim();
    const status = document.querySelector(
      '[data-testid="issue.views.issue-base.foundation.status.status-field-wrapper"]'
    );
    if (status) meta.status = status.textContent.trim();
    return meta;
  }
  function collectImageUrls(html) {
    if (!html) return [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const urls = /* @__PURE__ */ new Set();
    for (const img of doc.querySelectorAll("img")) {
      const src = img.getAttribute("src");
      if (src && !src.startsWith("data:")) {
        urls.add(src);
      }
      const dataSrc = img.getAttribute("data-src");
      if (dataSrc && !dataSrc.startsWith("data:")) {
        urls.add(dataSrc);
      }
    }
    for (const media of doc.querySelectorAll('[data-node-type="mediaSingle"], [data-node-type="media"]')) {
      const img = media.querySelector("img");
      if (img) {
        const src = img.getAttribute("src") || img.getAttribute("data-src");
        if (src && !src.startsWith("data:") && !urls.has(src)) {
          urls.add(src);
        }
      }
      for (const el of media.querySelectorAll("[src]")) {
        if (el.tagName === "VIDEO" || el.tagName === "SOURCE") continue;
        const src = el.getAttribute("src");
        if (src && !src.startsWith("data:") && !urls.has(src)) {
          urls.add(src);
        }
      }
    }
    return [...urls];
  }
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }
  var jiraDescription, jiraSummary;
  var init_extractor = __esm({
    "src/islands/extractor.js"() {
      init_message_bus();
      init_image_fetch();
      jiraDescription = '[data-testid="issue.views.field.rich-text.description"], #description-val';
      jiraSummary = '[data-testid="issue.views.issue-base.foundation.summary.heading"], #summary-val';
    }
  });

  // node_modules/marked/lib/marked.cjs
  var require_marked = __commonJS({
    "node_modules/marked/lib/marked.cjs"(exports) {
      "use strict";
      function _defineProperties(target, props) {
        for (var i = 0; i < props.length; i++) {
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, _toPropertyKey(descriptor.key), descriptor);
        }
      }
      function _createClass(Constructor, protoProps, staticProps) {
        if (protoProps) _defineProperties(Constructor.prototype, protoProps);
        if (staticProps) _defineProperties(Constructor, staticProps);
        Object.defineProperty(Constructor, "prototype", {
          writable: false
        });
        return Constructor;
      }
      function _extends() {
        _extends = Object.assign ? Object.assign.bind() : function(target) {
          for (var i = 1; i < arguments.length; i++) {
            var source = arguments[i];
            for (var key in source) {
              if (Object.prototype.hasOwnProperty.call(source, key)) {
                target[key] = source[key];
              }
            }
          }
          return target;
        };
        return _extends.apply(this, arguments);
      }
      function _unsupportedIterableToArray(o, minLen) {
        if (!o) return;
        if (typeof o === "string") return _arrayLikeToArray(o, minLen);
        var n = Object.prototype.toString.call(o).slice(8, -1);
        if (n === "Object" && o.constructor) n = o.constructor.name;
        if (n === "Map" || n === "Set") return Array.from(o);
        if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _arrayLikeToArray(o, minLen);
      }
      function _arrayLikeToArray(arr, len) {
        if (len == null || len > arr.length) len = arr.length;
        for (var i = 0, arr2 = new Array(len); i < len; i++) arr2[i] = arr[i];
        return arr2;
      }
      function _createForOfIteratorHelperLoose(o, allowArrayLike) {
        var it = typeof Symbol !== "undefined" && o[Symbol.iterator] || o["@@iterator"];
        if (it) return (it = it.call(o)).next.bind(it);
        if (Array.isArray(o) || (it = _unsupportedIterableToArray(o)) || allowArrayLike && o && typeof o.length === "number") {
          if (it) o = it;
          var i = 0;
          return function() {
            if (i >= o.length) return {
              done: true
            };
            return {
              done: false,
              value: o[i++]
            };
          };
        }
        throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
      }
      function _toPrimitive(input, hint) {
        if (typeof input !== "object" || input === null) return input;
        var prim = input[Symbol.toPrimitive];
        if (prim !== void 0) {
          var res = prim.call(input, hint || "default");
          if (typeof res !== "object") return res;
          throw new TypeError("@@toPrimitive must return a primitive value.");
        }
        return (hint === "string" ? String : Number)(input);
      }
      function _toPropertyKey(arg) {
        var key = _toPrimitive(arg, "string");
        return typeof key === "symbol" ? key : String(key);
      }
      function getDefaults() {
        return {
          async: false,
          baseUrl: null,
          breaks: false,
          extensions: null,
          gfm: true,
          headerIds: true,
          headerPrefix: "",
          highlight: null,
          hooks: null,
          langPrefix: "language-",
          mangle: true,
          pedantic: false,
          renderer: null,
          sanitize: false,
          sanitizer: null,
          silent: false,
          smartypants: false,
          tokenizer: null,
          walkTokens: null,
          xhtml: false
        };
      }
      exports.defaults = getDefaults();
      function changeDefaults(newDefaults) {
        exports.defaults = newDefaults;
      }
      var escapeTest = /[&<>"']/;
      var escapeReplace = new RegExp(escapeTest.source, "g");
      var escapeTestNoEncode = /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/;
      var escapeReplaceNoEncode = new RegExp(escapeTestNoEncode.source, "g");
      var escapeReplacements = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      };
      var getEscapeReplacement = function getEscapeReplacement2(ch) {
        return escapeReplacements[ch];
      };
      function escape(html, encode) {
        if (encode) {
          if (escapeTest.test(html)) {
            return html.replace(escapeReplace, getEscapeReplacement);
          }
        } else {
          if (escapeTestNoEncode.test(html)) {
            return html.replace(escapeReplaceNoEncode, getEscapeReplacement);
          }
        }
        return html;
      }
      var unescapeTest = /&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig;
      function unescape(html) {
        return html.replace(unescapeTest, function(_, n) {
          n = n.toLowerCase();
          if (n === "colon") return ":";
          if (n.charAt(0) === "#") {
            return n.charAt(1) === "x" ? String.fromCharCode(parseInt(n.substring(2), 16)) : String.fromCharCode(+n.substring(1));
          }
          return "";
        });
      }
      var caret = /(^|[^\[])\^/g;
      function edit(regex, opt) {
        regex = typeof regex === "string" ? regex : regex.source;
        opt = opt || "";
        var obj = {
          replace: function replace(name, val) {
            val = val.source || val;
            val = val.replace(caret, "$1");
            regex = regex.replace(name, val);
            return obj;
          },
          getRegex: function getRegex() {
            return new RegExp(regex, opt);
          }
        };
        return obj;
      }
      var nonWordAndColonTest = /[^\w:]/g;
      var originIndependentUrl = /^$|^[a-z][a-z0-9+.-]*:|^[?#]/i;
      function cleanUrl(sanitize, base, href) {
        if (sanitize) {
          var prot;
          try {
            prot = decodeURIComponent(unescape(href)).replace(nonWordAndColonTest, "").toLowerCase();
          } catch (e) {
            return null;
          }
          if (prot.indexOf("javascript:") === 0 || prot.indexOf("vbscript:") === 0 || prot.indexOf("data:") === 0) {
            return null;
          }
        }
        if (base && !originIndependentUrl.test(href)) {
          href = resolveUrl(base, href);
        }
        try {
          href = encodeURI(href).replace(/%25/g, "%");
        } catch (e) {
          return null;
        }
        return href;
      }
      var baseUrls = {};
      var justDomain = /^[^:]+:\/*[^/]*$/;
      var protocol = /^([^:]+:)[\s\S]*$/;
      var domain = /^([^:]+:\/*[^/]*)[\s\S]*$/;
      function resolveUrl(base, href) {
        if (!baseUrls[" " + base]) {
          if (justDomain.test(base)) {
            baseUrls[" " + base] = base + "/";
          } else {
            baseUrls[" " + base] = rtrim(base, "/", true);
          }
        }
        base = baseUrls[" " + base];
        var relativeBase = base.indexOf(":") === -1;
        if (href.substring(0, 2) === "//") {
          if (relativeBase) {
            return href;
          }
          return base.replace(protocol, "$1") + href;
        } else if (href.charAt(0) === "/") {
          if (relativeBase) {
            return href;
          }
          return base.replace(domain, "$1") + href;
        } else {
          return base + href;
        }
      }
      var noopTest = {
        exec: function noopTest2() {
        }
      };
      function splitCells(tableRow, count) {
        var row = tableRow.replace(/\|/g, function(match, offset, str) {
          var escaped = false, curr = offset;
          while (--curr >= 0 && str[curr] === "\\") {
            escaped = !escaped;
          }
          if (escaped) {
            return "|";
          } else {
            return " |";
          }
        }), cells = row.split(/ \|/);
        var i = 0;
        if (!cells[0].trim()) {
          cells.shift();
        }
        if (cells.length > 0 && !cells[cells.length - 1].trim()) {
          cells.pop();
        }
        if (cells.length > count) {
          cells.splice(count);
        } else {
          while (cells.length < count) {
            cells.push("");
          }
        }
        for (; i < cells.length; i++) {
          cells[i] = cells[i].trim().replace(/\\\|/g, "|");
        }
        return cells;
      }
      function rtrim(str, c, invert) {
        var l = str.length;
        if (l === 0) {
          return "";
        }
        var suffLen = 0;
        while (suffLen < l) {
          var currChar = str.charAt(l - suffLen - 1);
          if (currChar === c && !invert) {
            suffLen++;
          } else if (currChar !== c && invert) {
            suffLen++;
          } else {
            break;
          }
        }
        return str.slice(0, l - suffLen);
      }
      function findClosingBracket(str, b) {
        if (str.indexOf(b[1]) === -1) {
          return -1;
        }
        var l = str.length;
        var level = 0, i = 0;
        for (; i < l; i++) {
          if (str[i] === "\\") {
            i++;
          } else if (str[i] === b[0]) {
            level++;
          } else if (str[i] === b[1]) {
            level--;
            if (level < 0) {
              return i;
            }
          }
        }
        return -1;
      }
      function checkSanitizeDeprecation(opt) {
        if (opt && opt.sanitize && !opt.silent) {
          console.warn("marked(): sanitize and sanitizer parameters are deprecated since version 0.7.0, should not be used and will be removed in the future. Read more here: https://marked.js.org/#/USING_ADVANCED.md#options");
        }
      }
      function repeatString(pattern, count) {
        if (count < 1) {
          return "";
        }
        var result = "";
        while (count > 1) {
          if (count & 1) {
            result += pattern;
          }
          count >>= 1;
          pattern += pattern;
        }
        return result + pattern;
      }
      function outputLink(cap, link, raw, lexer2) {
        var href = link.href;
        var title = link.title ? escape(link.title) : null;
        var text = cap[1].replace(/\\([\[\]])/g, "$1");
        if (cap[0].charAt(0) !== "!") {
          lexer2.state.inLink = true;
          var token = {
            type: "link",
            raw,
            href,
            title,
            text,
            tokens: lexer2.inlineTokens(text)
          };
          lexer2.state.inLink = false;
          return token;
        }
        return {
          type: "image",
          raw,
          href,
          title,
          text: escape(text)
        };
      }
      function indentCodeCompensation(raw, text) {
        var matchIndentToCode = raw.match(/^(\s+)(?:```)/);
        if (matchIndentToCode === null) {
          return text;
        }
        var indentToCode = matchIndentToCode[1];
        return text.split("\n").map(function(node) {
          var matchIndentInNode = node.match(/^\s+/);
          if (matchIndentInNode === null) {
            return node;
          }
          var indentInNode = matchIndentInNode[0];
          if (indentInNode.length >= indentToCode.length) {
            return node.slice(indentToCode.length);
          }
          return node;
        }).join("\n");
      }
      var Tokenizer = /* @__PURE__ */ (function() {
        function Tokenizer2(options2) {
          this.options = options2 || exports.defaults;
        }
        var _proto = Tokenizer2.prototype;
        _proto.space = function space(src) {
          var cap = this.rules.block.newline.exec(src);
          if (cap && cap[0].length > 0) {
            return {
              type: "space",
              raw: cap[0]
            };
          }
        };
        _proto.code = function code(src) {
          var cap = this.rules.block.code.exec(src);
          if (cap) {
            var text = cap[0].replace(/^ {1,4}/gm, "");
            return {
              type: "code",
              raw: cap[0],
              codeBlockStyle: "indented",
              text: !this.options.pedantic ? rtrim(text, "\n") : text
            };
          }
        };
        _proto.fences = function fences(src) {
          var cap = this.rules.block.fences.exec(src);
          if (cap) {
            var raw = cap[0];
            var text = indentCodeCompensation(raw, cap[3] || "");
            return {
              type: "code",
              raw,
              lang: cap[2] ? cap[2].trim().replace(this.rules.inline._escapes, "$1") : cap[2],
              text
            };
          }
        };
        _proto.heading = function heading(src) {
          var cap = this.rules.block.heading.exec(src);
          if (cap) {
            var text = cap[2].trim();
            if (/#$/.test(text)) {
              var trimmed = rtrim(text, "#");
              if (this.options.pedantic) {
                text = trimmed.trim();
              } else if (!trimmed || / $/.test(trimmed)) {
                text = trimmed.trim();
              }
            }
            return {
              type: "heading",
              raw: cap[0],
              depth: cap[1].length,
              text,
              tokens: this.lexer.inline(text)
            };
          }
        };
        _proto.hr = function hr(src) {
          var cap = this.rules.block.hr.exec(src);
          if (cap) {
            return {
              type: "hr",
              raw: cap[0]
            };
          }
        };
        _proto.blockquote = function blockquote(src) {
          var cap = this.rules.block.blockquote.exec(src);
          if (cap) {
            var text = cap[0].replace(/^ *>[ \t]?/gm, "");
            var top = this.lexer.state.top;
            this.lexer.state.top = true;
            var tokens = this.lexer.blockTokens(text);
            this.lexer.state.top = top;
            return {
              type: "blockquote",
              raw: cap[0],
              tokens,
              text
            };
          }
        };
        _proto.list = function list(src) {
          var cap = this.rules.block.list.exec(src);
          if (cap) {
            var raw, istask, ischecked, indent, i, blankLine, endsWithBlankLine, line, nextLine, rawLine, itemContents, endEarly;
            var bull = cap[1].trim();
            var isordered = bull.length > 1;
            var list2 = {
              type: "list",
              raw: "",
              ordered: isordered,
              start: isordered ? +bull.slice(0, -1) : "",
              loose: false,
              items: []
            };
            bull = isordered ? "\\d{1,9}\\" + bull.slice(-1) : "\\" + bull;
            if (this.options.pedantic) {
              bull = isordered ? bull : "[*+-]";
            }
            var itemRegex = new RegExp("^( {0,3}" + bull + ")((?:[	 ][^\\n]*)?(?:\\n|$))");
            while (src) {
              endEarly = false;
              if (!(cap = itemRegex.exec(src))) {
                break;
              }
              if (this.rules.block.hr.test(src)) {
                break;
              }
              raw = cap[0];
              src = src.substring(raw.length);
              line = cap[2].split("\n", 1)[0].replace(/^\t+/, function(t) {
                return " ".repeat(3 * t.length);
              });
              nextLine = src.split("\n", 1)[0];
              if (this.options.pedantic) {
                indent = 2;
                itemContents = line.trimLeft();
              } else {
                indent = cap[2].search(/[^ ]/);
                indent = indent > 4 ? 1 : indent;
                itemContents = line.slice(indent);
                indent += cap[1].length;
              }
              blankLine = false;
              if (!line && /^ *$/.test(nextLine)) {
                raw += nextLine + "\n";
                src = src.substring(nextLine.length + 1);
                endEarly = true;
              }
              if (!endEarly) {
                var nextBulletRegex = new RegExp("^ {0," + Math.min(3, indent - 1) + "}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))");
                var hrRegex = new RegExp("^ {0," + Math.min(3, indent - 1) + "}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)");
                var fencesBeginRegex = new RegExp("^ {0," + Math.min(3, indent - 1) + "}(?:```|~~~)");
                var headingBeginRegex = new RegExp("^ {0," + Math.min(3, indent - 1) + "}#");
                while (src) {
                  rawLine = src.split("\n", 1)[0];
                  nextLine = rawLine;
                  if (this.options.pedantic) {
                    nextLine = nextLine.replace(/^ {1,4}(?=( {4})*[^ ])/g, "  ");
                  }
                  if (fencesBeginRegex.test(nextLine)) {
                    break;
                  }
                  if (headingBeginRegex.test(nextLine)) {
                    break;
                  }
                  if (nextBulletRegex.test(nextLine)) {
                    break;
                  }
                  if (hrRegex.test(src)) {
                    break;
                  }
                  if (nextLine.search(/[^ ]/) >= indent || !nextLine.trim()) {
                    itemContents += "\n" + nextLine.slice(indent);
                  } else {
                    if (blankLine) {
                      break;
                    }
                    if (line.search(/[^ ]/) >= 4) {
                      break;
                    }
                    if (fencesBeginRegex.test(line)) {
                      break;
                    }
                    if (headingBeginRegex.test(line)) {
                      break;
                    }
                    if (hrRegex.test(line)) {
                      break;
                    }
                    itemContents += "\n" + nextLine;
                  }
                  if (!blankLine && !nextLine.trim()) {
                    blankLine = true;
                  }
                  raw += rawLine + "\n";
                  src = src.substring(rawLine.length + 1);
                  line = nextLine.slice(indent);
                }
              }
              if (!list2.loose) {
                if (endsWithBlankLine) {
                  list2.loose = true;
                } else if (/\n *\n *$/.test(raw)) {
                  endsWithBlankLine = true;
                }
              }
              if (this.options.gfm) {
                istask = /^\[[ xX]\] /.exec(itemContents);
                if (istask) {
                  ischecked = istask[0] !== "[ ] ";
                  itemContents = itemContents.replace(/^\[[ xX]\] +/, "");
                }
              }
              list2.items.push({
                type: "list_item",
                raw,
                task: !!istask,
                checked: ischecked,
                loose: false,
                text: itemContents
              });
              list2.raw += raw;
            }
            list2.items[list2.items.length - 1].raw = raw.trimRight();
            list2.items[list2.items.length - 1].text = itemContents.trimRight();
            list2.raw = list2.raw.trimRight();
            var l = list2.items.length;
            for (i = 0; i < l; i++) {
              this.lexer.state.top = false;
              list2.items[i].tokens = this.lexer.blockTokens(list2.items[i].text, []);
              if (!list2.loose) {
                var spacers = list2.items[i].tokens.filter(function(t) {
                  return t.type === "space";
                });
                var hasMultipleLineBreaks = spacers.length > 0 && spacers.some(function(t) {
                  return /\n.*\n/.test(t.raw);
                });
                list2.loose = hasMultipleLineBreaks;
              }
            }
            if (list2.loose) {
              for (i = 0; i < l; i++) {
                list2.items[i].loose = true;
              }
            }
            return list2;
          }
        };
        _proto.html = function html(src) {
          var cap = this.rules.block.html.exec(src);
          if (cap) {
            var token = {
              type: "html",
              raw: cap[0],
              pre: !this.options.sanitizer && (cap[1] === "pre" || cap[1] === "script" || cap[1] === "style"),
              text: cap[0]
            };
            if (this.options.sanitize) {
              var text = this.options.sanitizer ? this.options.sanitizer(cap[0]) : escape(cap[0]);
              token.type = "paragraph";
              token.text = text;
              token.tokens = this.lexer.inline(text);
            }
            return token;
          }
        };
        _proto.def = function def(src) {
          var cap = this.rules.block.def.exec(src);
          if (cap) {
            var tag = cap[1].toLowerCase().replace(/\s+/g, " ");
            var href = cap[2] ? cap[2].replace(/^<(.*)>$/, "$1").replace(this.rules.inline._escapes, "$1") : "";
            var title = cap[3] ? cap[3].substring(1, cap[3].length - 1).replace(this.rules.inline._escapes, "$1") : cap[3];
            return {
              type: "def",
              tag,
              raw: cap[0],
              href,
              title
            };
          }
        };
        _proto.table = function table(src) {
          var cap = this.rules.block.table.exec(src);
          if (cap) {
            var item = {
              type: "table",
              header: splitCells(cap[1]).map(function(c) {
                return {
                  text: c
                };
              }),
              align: cap[2].replace(/^ *|\| *$/g, "").split(/ *\| */),
              rows: cap[3] && cap[3].trim() ? cap[3].replace(/\n[ \t]*$/, "").split("\n") : []
            };
            if (item.header.length === item.align.length) {
              item.raw = cap[0];
              var l = item.align.length;
              var i, j, k, row;
              for (i = 0; i < l; i++) {
                if (/^ *-+: *$/.test(item.align[i])) {
                  item.align[i] = "right";
                } else if (/^ *:-+: *$/.test(item.align[i])) {
                  item.align[i] = "center";
                } else if (/^ *:-+ *$/.test(item.align[i])) {
                  item.align[i] = "left";
                } else {
                  item.align[i] = null;
                }
              }
              l = item.rows.length;
              for (i = 0; i < l; i++) {
                item.rows[i] = splitCells(item.rows[i], item.header.length).map(function(c) {
                  return {
                    text: c
                  };
                });
              }
              l = item.header.length;
              for (j = 0; j < l; j++) {
                item.header[j].tokens = this.lexer.inline(item.header[j].text);
              }
              l = item.rows.length;
              for (j = 0; j < l; j++) {
                row = item.rows[j];
                for (k = 0; k < row.length; k++) {
                  row[k].tokens = this.lexer.inline(row[k].text);
                }
              }
              return item;
            }
          }
        };
        _proto.lheading = function lheading(src) {
          var cap = this.rules.block.lheading.exec(src);
          if (cap) {
            return {
              type: "heading",
              raw: cap[0],
              depth: cap[2].charAt(0) === "=" ? 1 : 2,
              text: cap[1],
              tokens: this.lexer.inline(cap[1])
            };
          }
        };
        _proto.paragraph = function paragraph(src) {
          var cap = this.rules.block.paragraph.exec(src);
          if (cap) {
            var text = cap[1].charAt(cap[1].length - 1) === "\n" ? cap[1].slice(0, -1) : cap[1];
            return {
              type: "paragraph",
              raw: cap[0],
              text,
              tokens: this.lexer.inline(text)
            };
          }
        };
        _proto.text = function text(src) {
          var cap = this.rules.block.text.exec(src);
          if (cap) {
            return {
              type: "text",
              raw: cap[0],
              text: cap[0],
              tokens: this.lexer.inline(cap[0])
            };
          }
        };
        _proto.escape = function escape$1(src) {
          var cap = this.rules.inline.escape.exec(src);
          if (cap) {
            return {
              type: "escape",
              raw: cap[0],
              text: escape(cap[1])
            };
          }
        };
        _proto.tag = function tag(src) {
          var cap = this.rules.inline.tag.exec(src);
          if (cap) {
            if (!this.lexer.state.inLink && /^<a /i.test(cap[0])) {
              this.lexer.state.inLink = true;
            } else if (this.lexer.state.inLink && /^<\/a>/i.test(cap[0])) {
              this.lexer.state.inLink = false;
            }
            if (!this.lexer.state.inRawBlock && /^<(pre|code|kbd|script)(\s|>)/i.test(cap[0])) {
              this.lexer.state.inRawBlock = true;
            } else if (this.lexer.state.inRawBlock && /^<\/(pre|code|kbd|script)(\s|>)/i.test(cap[0])) {
              this.lexer.state.inRawBlock = false;
            }
            return {
              type: this.options.sanitize ? "text" : "html",
              raw: cap[0],
              inLink: this.lexer.state.inLink,
              inRawBlock: this.lexer.state.inRawBlock,
              text: this.options.sanitize ? this.options.sanitizer ? this.options.sanitizer(cap[0]) : escape(cap[0]) : cap[0]
            };
          }
        };
        _proto.link = function link(src) {
          var cap = this.rules.inline.link.exec(src);
          if (cap) {
            var trimmedUrl = cap[2].trim();
            if (!this.options.pedantic && /^</.test(trimmedUrl)) {
              if (!/>$/.test(trimmedUrl)) {
                return;
              }
              var rtrimSlash = rtrim(trimmedUrl.slice(0, -1), "\\");
              if ((trimmedUrl.length - rtrimSlash.length) % 2 === 0) {
                return;
              }
            } else {
              var lastParenIndex = findClosingBracket(cap[2], "()");
              if (lastParenIndex > -1) {
                var start = cap[0].indexOf("!") === 0 ? 5 : 4;
                var linkLen = start + cap[1].length + lastParenIndex;
                cap[2] = cap[2].substring(0, lastParenIndex);
                cap[0] = cap[0].substring(0, linkLen).trim();
                cap[3] = "";
              }
            }
            var href = cap[2];
            var title = "";
            if (this.options.pedantic) {
              var link2 = /^([^'"]*[^\s])\s+(['"])(.*)\2/.exec(href);
              if (link2) {
                href = link2[1];
                title = link2[3];
              }
            } else {
              title = cap[3] ? cap[3].slice(1, -1) : "";
            }
            href = href.trim();
            if (/^</.test(href)) {
              if (this.options.pedantic && !/>$/.test(trimmedUrl)) {
                href = href.slice(1);
              } else {
                href = href.slice(1, -1);
              }
            }
            return outputLink(cap, {
              href: href ? href.replace(this.rules.inline._escapes, "$1") : href,
              title: title ? title.replace(this.rules.inline._escapes, "$1") : title
            }, cap[0], this.lexer);
          }
        };
        _proto.reflink = function reflink(src, links) {
          var cap;
          if ((cap = this.rules.inline.reflink.exec(src)) || (cap = this.rules.inline.nolink.exec(src))) {
            var link = (cap[2] || cap[1]).replace(/\s+/g, " ");
            link = links[link.toLowerCase()];
            if (!link) {
              var text = cap[0].charAt(0);
              return {
                type: "text",
                raw: text,
                text
              };
            }
            return outputLink(cap, link, cap[0], this.lexer);
          }
        };
        _proto.emStrong = function emStrong(src, maskedSrc, prevChar) {
          if (prevChar === void 0) {
            prevChar = "";
          }
          var match = this.rules.inline.emStrong.lDelim.exec(src);
          if (!match) return;
          if (match[3] && prevChar.match(/(?:[0-9A-Za-z\xAA\xB2\xB3\xB5\xB9\xBA\xBC-\xBE\xC0-\xD6\xD8-\xF6\xF8-\u02C1\u02C6-\u02D1\u02E0-\u02E4\u02EC\u02EE\u0370-\u0374\u0376\u0377\u037A-\u037D\u037F\u0386\u0388-\u038A\u038C\u038E-\u03A1\u03A3-\u03F5\u03F7-\u0481\u048A-\u052F\u0531-\u0556\u0559\u0560-\u0588\u05D0-\u05EA\u05EF-\u05F2\u0620-\u064A\u0660-\u0669\u066E\u066F\u0671-\u06D3\u06D5\u06E5\u06E6\u06EE-\u06FC\u06FF\u0710\u0712-\u072F\u074D-\u07A5\u07B1\u07C0-\u07EA\u07F4\u07F5\u07FA\u0800-\u0815\u081A\u0824\u0828\u0840-\u0858\u0860-\u086A\u0870-\u0887\u0889-\u088E\u08A0-\u08C9\u0904-\u0939\u093D\u0950\u0958-\u0961\u0966-\u096F\u0971-\u0980\u0985-\u098C\u098F\u0990\u0993-\u09A8\u09AA-\u09B0\u09B2\u09B6-\u09B9\u09BD\u09CE\u09DC\u09DD\u09DF-\u09E1\u09E6-\u09F1\u09F4-\u09F9\u09FC\u0A05-\u0A0A\u0A0F\u0A10\u0A13-\u0A28\u0A2A-\u0A30\u0A32\u0A33\u0A35\u0A36\u0A38\u0A39\u0A59-\u0A5C\u0A5E\u0A66-\u0A6F\u0A72-\u0A74\u0A85-\u0A8D\u0A8F-\u0A91\u0A93-\u0AA8\u0AAA-\u0AB0\u0AB2\u0AB3\u0AB5-\u0AB9\u0ABD\u0AD0\u0AE0\u0AE1\u0AE6-\u0AEF\u0AF9\u0B05-\u0B0C\u0B0F\u0B10\u0B13-\u0B28\u0B2A-\u0B30\u0B32\u0B33\u0B35-\u0B39\u0B3D\u0B5C\u0B5D\u0B5F-\u0B61\u0B66-\u0B6F\u0B71-\u0B77\u0B83\u0B85-\u0B8A\u0B8E-\u0B90\u0B92-\u0B95\u0B99\u0B9A\u0B9C\u0B9E\u0B9F\u0BA3\u0BA4\u0BA8-\u0BAA\u0BAE-\u0BB9\u0BD0\u0BE6-\u0BF2\u0C05-\u0C0C\u0C0E-\u0C10\u0C12-\u0C28\u0C2A-\u0C39\u0C3D\u0C58-\u0C5A\u0C5D\u0C60\u0C61\u0C66-\u0C6F\u0C78-\u0C7E\u0C80\u0C85-\u0C8C\u0C8E-\u0C90\u0C92-\u0CA8\u0CAA-\u0CB3\u0CB5-\u0CB9\u0CBD\u0CDD\u0CDE\u0CE0\u0CE1\u0CE6-\u0CEF\u0CF1\u0CF2\u0D04-\u0D0C\u0D0E-\u0D10\u0D12-\u0D3A\u0D3D\u0D4E\u0D54-\u0D56\u0D58-\u0D61\u0D66-\u0D78\u0D7A-\u0D7F\u0D85-\u0D96\u0D9A-\u0DB1\u0DB3-\u0DBB\u0DBD\u0DC0-\u0DC6\u0DE6-\u0DEF\u0E01-\u0E30\u0E32\u0E33\u0E40-\u0E46\u0E50-\u0E59\u0E81\u0E82\u0E84\u0E86-\u0E8A\u0E8C-\u0EA3\u0EA5\u0EA7-\u0EB0\u0EB2\u0EB3\u0EBD\u0EC0-\u0EC4\u0EC6\u0ED0-\u0ED9\u0EDC-\u0EDF\u0F00\u0F20-\u0F33\u0F40-\u0F47\u0F49-\u0F6C\u0F88-\u0F8C\u1000-\u102A\u103F-\u1049\u1050-\u1055\u105A-\u105D\u1061\u1065\u1066\u106E-\u1070\u1075-\u1081\u108E\u1090-\u1099\u10A0-\u10C5\u10C7\u10CD\u10D0-\u10FA\u10FC-\u1248\u124A-\u124D\u1250-\u1256\u1258\u125A-\u125D\u1260-\u1288\u128A-\u128D\u1290-\u12B0\u12B2-\u12B5\u12B8-\u12BE\u12C0\u12C2-\u12C5\u12C8-\u12D6\u12D8-\u1310\u1312-\u1315\u1318-\u135A\u1369-\u137C\u1380-\u138F\u13A0-\u13F5\u13F8-\u13FD\u1401-\u166C\u166F-\u167F\u1681-\u169A\u16A0-\u16EA\u16EE-\u16F8\u1700-\u1711\u171F-\u1731\u1740-\u1751\u1760-\u176C\u176E-\u1770\u1780-\u17B3\u17D7\u17DC\u17E0-\u17E9\u17F0-\u17F9\u1810-\u1819\u1820-\u1878\u1880-\u1884\u1887-\u18A8\u18AA\u18B0-\u18F5\u1900-\u191E\u1946-\u196D\u1970-\u1974\u1980-\u19AB\u19B0-\u19C9\u19D0-\u19DA\u1A00-\u1A16\u1A20-\u1A54\u1A80-\u1A89\u1A90-\u1A99\u1AA7\u1B05-\u1B33\u1B45-\u1B4C\u1B50-\u1B59\u1B83-\u1BA0\u1BAE-\u1BE5\u1C00-\u1C23\u1C40-\u1C49\u1C4D-\u1C7D\u1C80-\u1C88\u1C90-\u1CBA\u1CBD-\u1CBF\u1CE9-\u1CEC\u1CEE-\u1CF3\u1CF5\u1CF6\u1CFA\u1D00-\u1DBF\u1E00-\u1F15\u1F18-\u1F1D\u1F20-\u1F45\u1F48-\u1F4D\u1F50-\u1F57\u1F59\u1F5B\u1F5D\u1F5F-\u1F7D\u1F80-\u1FB4\u1FB6-\u1FBC\u1FBE\u1FC2-\u1FC4\u1FC6-\u1FCC\u1FD0-\u1FD3\u1FD6-\u1FDB\u1FE0-\u1FEC\u1FF2-\u1FF4\u1FF6-\u1FFC\u2070\u2071\u2074-\u2079\u207F-\u2089\u2090-\u209C\u2102\u2107\u210A-\u2113\u2115\u2119-\u211D\u2124\u2126\u2128\u212A-\u212D\u212F-\u2139\u213C-\u213F\u2145-\u2149\u214E\u2150-\u2189\u2460-\u249B\u24EA-\u24FF\u2776-\u2793\u2C00-\u2CE4\u2CEB-\u2CEE\u2CF2\u2CF3\u2CFD\u2D00-\u2D25\u2D27\u2D2D\u2D30-\u2D67\u2D6F\u2D80-\u2D96\u2DA0-\u2DA6\u2DA8-\u2DAE\u2DB0-\u2DB6\u2DB8-\u2DBE\u2DC0-\u2DC6\u2DC8-\u2DCE\u2DD0-\u2DD6\u2DD8-\u2DDE\u2E2F\u3005-\u3007\u3021-\u3029\u3031-\u3035\u3038-\u303C\u3041-\u3096\u309D-\u309F\u30A1-\u30FA\u30FC-\u30FF\u3105-\u312F\u3131-\u318E\u3192-\u3195\u31A0-\u31BF\u31F0-\u31FF\u3220-\u3229\u3248-\u324F\u3251-\u325F\u3280-\u3289\u32B1-\u32BF\u3400-\u4DBF\u4E00-\uA48C\uA4D0-\uA4FD\uA500-\uA60C\uA610-\uA62B\uA640-\uA66E\uA67F-\uA69D\uA6A0-\uA6EF\uA717-\uA71F\uA722-\uA788\uA78B-\uA7CA\uA7D0\uA7D1\uA7D3\uA7D5-\uA7D9\uA7F2-\uA801\uA803-\uA805\uA807-\uA80A\uA80C-\uA822\uA830-\uA835\uA840-\uA873\uA882-\uA8B3\uA8D0-\uA8D9\uA8F2-\uA8F7\uA8FB\uA8FD\uA8FE\uA900-\uA925\uA930-\uA946\uA960-\uA97C\uA984-\uA9B2\uA9CF-\uA9D9\uA9E0-\uA9E4\uA9E6-\uA9FE\uAA00-\uAA28\uAA40-\uAA42\uAA44-\uAA4B\uAA50-\uAA59\uAA60-\uAA76\uAA7A\uAA7E-\uAAAF\uAAB1\uAAB5\uAAB6\uAAB9-\uAABD\uAAC0\uAAC2\uAADB-\uAADD\uAAE0-\uAAEA\uAAF2-\uAAF4\uAB01-\uAB06\uAB09-\uAB0E\uAB11-\uAB16\uAB20-\uAB26\uAB28-\uAB2E\uAB30-\uAB5A\uAB5C-\uAB69\uAB70-\uABE2\uABF0-\uABF9\uAC00-\uD7A3\uD7B0-\uD7C6\uD7CB-\uD7FB\uF900-\uFA6D\uFA70-\uFAD9\uFB00-\uFB06\uFB13-\uFB17\uFB1D\uFB1F-\uFB28\uFB2A-\uFB36\uFB38-\uFB3C\uFB3E\uFB40\uFB41\uFB43\uFB44\uFB46-\uFBB1\uFBD3-\uFD3D\uFD50-\uFD8F\uFD92-\uFDC7\uFDF0-\uFDFB\uFE70-\uFE74\uFE76-\uFEFC\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A\uFF66-\uFFBE\uFFC2-\uFFC7\uFFCA-\uFFCF\uFFD2-\uFFD7\uFFDA-\uFFDC]|\uD800[\uDC00-\uDC0B\uDC0D-\uDC26\uDC28-\uDC3A\uDC3C\uDC3D\uDC3F-\uDC4D\uDC50-\uDC5D\uDC80-\uDCFA\uDD07-\uDD33\uDD40-\uDD78\uDD8A\uDD8B\uDE80-\uDE9C\uDEA0-\uDED0\uDEE1-\uDEFB\uDF00-\uDF23\uDF2D-\uDF4A\uDF50-\uDF75\uDF80-\uDF9D\uDFA0-\uDFC3\uDFC8-\uDFCF\uDFD1-\uDFD5]|\uD801[\uDC00-\uDC9D\uDCA0-\uDCA9\uDCB0-\uDCD3\uDCD8-\uDCFB\uDD00-\uDD27\uDD30-\uDD63\uDD70-\uDD7A\uDD7C-\uDD8A\uDD8C-\uDD92\uDD94\uDD95\uDD97-\uDDA1\uDDA3-\uDDB1\uDDB3-\uDDB9\uDDBB\uDDBC\uDE00-\uDF36\uDF40-\uDF55\uDF60-\uDF67\uDF80-\uDF85\uDF87-\uDFB0\uDFB2-\uDFBA]|\uD802[\uDC00-\uDC05\uDC08\uDC0A-\uDC35\uDC37\uDC38\uDC3C\uDC3F-\uDC55\uDC58-\uDC76\uDC79-\uDC9E\uDCA7-\uDCAF\uDCE0-\uDCF2\uDCF4\uDCF5\uDCFB-\uDD1B\uDD20-\uDD39\uDD80-\uDDB7\uDDBC-\uDDCF\uDDD2-\uDE00\uDE10-\uDE13\uDE15-\uDE17\uDE19-\uDE35\uDE40-\uDE48\uDE60-\uDE7E\uDE80-\uDE9F\uDEC0-\uDEC7\uDEC9-\uDEE4\uDEEB-\uDEEF\uDF00-\uDF35\uDF40-\uDF55\uDF58-\uDF72\uDF78-\uDF91\uDFA9-\uDFAF]|\uD803[\uDC00-\uDC48\uDC80-\uDCB2\uDCC0-\uDCF2\uDCFA-\uDD23\uDD30-\uDD39\uDE60-\uDE7E\uDE80-\uDEA9\uDEB0\uDEB1\uDF00-\uDF27\uDF30-\uDF45\uDF51-\uDF54\uDF70-\uDF81\uDFB0-\uDFCB\uDFE0-\uDFF6]|\uD804[\uDC03-\uDC37\uDC52-\uDC6F\uDC71\uDC72\uDC75\uDC83-\uDCAF\uDCD0-\uDCE8\uDCF0-\uDCF9\uDD03-\uDD26\uDD36-\uDD3F\uDD44\uDD47\uDD50-\uDD72\uDD76\uDD83-\uDDB2\uDDC1-\uDDC4\uDDD0-\uDDDA\uDDDC\uDDE1-\uDDF4\uDE00-\uDE11\uDE13-\uDE2B\uDE80-\uDE86\uDE88\uDE8A-\uDE8D\uDE8F-\uDE9D\uDE9F-\uDEA8\uDEB0-\uDEDE\uDEF0-\uDEF9\uDF05-\uDF0C\uDF0F\uDF10\uDF13-\uDF28\uDF2A-\uDF30\uDF32\uDF33\uDF35-\uDF39\uDF3D\uDF50\uDF5D-\uDF61]|\uD805[\uDC00-\uDC34\uDC47-\uDC4A\uDC50-\uDC59\uDC5F-\uDC61\uDC80-\uDCAF\uDCC4\uDCC5\uDCC7\uDCD0-\uDCD9\uDD80-\uDDAE\uDDD8-\uDDDB\uDE00-\uDE2F\uDE44\uDE50-\uDE59\uDE80-\uDEAA\uDEB8\uDEC0-\uDEC9\uDF00-\uDF1A\uDF30-\uDF3B\uDF40-\uDF46]|\uD806[\uDC00-\uDC2B\uDCA0-\uDCF2\uDCFF-\uDD06\uDD09\uDD0C-\uDD13\uDD15\uDD16\uDD18-\uDD2F\uDD3F\uDD41\uDD50-\uDD59\uDDA0-\uDDA7\uDDAA-\uDDD0\uDDE1\uDDE3\uDE00\uDE0B-\uDE32\uDE3A\uDE50\uDE5C-\uDE89\uDE9D\uDEB0-\uDEF8]|\uD807[\uDC00-\uDC08\uDC0A-\uDC2E\uDC40\uDC50-\uDC6C\uDC72-\uDC8F\uDD00-\uDD06\uDD08\uDD09\uDD0B-\uDD30\uDD46\uDD50-\uDD59\uDD60-\uDD65\uDD67\uDD68\uDD6A-\uDD89\uDD98\uDDA0-\uDDA9\uDEE0-\uDEF2\uDFB0\uDFC0-\uDFD4]|\uD808[\uDC00-\uDF99]|\uD809[\uDC00-\uDC6E\uDC80-\uDD43]|\uD80B[\uDF90-\uDFF0]|[\uD80C\uD81C-\uD820\uD822\uD840-\uD868\uD86A-\uD86C\uD86F-\uD872\uD874-\uD879\uD880-\uD883][\uDC00-\uDFFF]|\uD80D[\uDC00-\uDC2E]|\uD811[\uDC00-\uDE46]|\uD81A[\uDC00-\uDE38\uDE40-\uDE5E\uDE60-\uDE69\uDE70-\uDEBE\uDEC0-\uDEC9\uDED0-\uDEED\uDF00-\uDF2F\uDF40-\uDF43\uDF50-\uDF59\uDF5B-\uDF61\uDF63-\uDF77\uDF7D-\uDF8F]|\uD81B[\uDE40-\uDE96\uDF00-\uDF4A\uDF50\uDF93-\uDF9F\uDFE0\uDFE1\uDFE3]|\uD821[\uDC00-\uDFF7]|\uD823[\uDC00-\uDCD5\uDD00-\uDD08]|\uD82B[\uDFF0-\uDFF3\uDFF5-\uDFFB\uDFFD\uDFFE]|\uD82C[\uDC00-\uDD22\uDD50-\uDD52\uDD64-\uDD67\uDD70-\uDEFB]|\uD82F[\uDC00-\uDC6A\uDC70-\uDC7C\uDC80-\uDC88\uDC90-\uDC99]|\uD834[\uDEE0-\uDEF3\uDF60-\uDF78]|\uD835[\uDC00-\uDC54\uDC56-\uDC9C\uDC9E\uDC9F\uDCA2\uDCA5\uDCA6\uDCA9-\uDCAC\uDCAE-\uDCB9\uDCBB\uDCBD-\uDCC3\uDCC5-\uDD05\uDD07-\uDD0A\uDD0D-\uDD14\uDD16-\uDD1C\uDD1E-\uDD39\uDD3B-\uDD3E\uDD40-\uDD44\uDD46\uDD4A-\uDD50\uDD52-\uDEA5\uDEA8-\uDEC0\uDEC2-\uDEDA\uDEDC-\uDEFA\uDEFC-\uDF14\uDF16-\uDF34\uDF36-\uDF4E\uDF50-\uDF6E\uDF70-\uDF88\uDF8A-\uDFA8\uDFAA-\uDFC2\uDFC4-\uDFCB\uDFCE-\uDFFF]|\uD837[\uDF00-\uDF1E]|\uD838[\uDD00-\uDD2C\uDD37-\uDD3D\uDD40-\uDD49\uDD4E\uDE90-\uDEAD\uDEC0-\uDEEB\uDEF0-\uDEF9]|\uD839[\uDFE0-\uDFE6\uDFE8-\uDFEB\uDFED\uDFEE\uDFF0-\uDFFE]|\uD83A[\uDC00-\uDCC4\uDCC7-\uDCCF\uDD00-\uDD43\uDD4B\uDD50-\uDD59]|\uD83B[\uDC71-\uDCAB\uDCAD-\uDCAF\uDCB1-\uDCB4\uDD01-\uDD2D\uDD2F-\uDD3D\uDE00-\uDE03\uDE05-\uDE1F\uDE21\uDE22\uDE24\uDE27\uDE29-\uDE32\uDE34-\uDE37\uDE39\uDE3B\uDE42\uDE47\uDE49\uDE4B\uDE4D-\uDE4F\uDE51\uDE52\uDE54\uDE57\uDE59\uDE5B\uDE5D\uDE5F\uDE61\uDE62\uDE64\uDE67-\uDE6A\uDE6C-\uDE72\uDE74-\uDE77\uDE79-\uDE7C\uDE7E\uDE80-\uDE89\uDE8B-\uDE9B\uDEA1-\uDEA3\uDEA5-\uDEA9\uDEAB-\uDEBB]|\uD83C[\uDD00-\uDD0C]|\uD83E[\uDFF0-\uDFF9]|\uD869[\uDC00-\uDEDF\uDF00-\uDFFF]|\uD86D[\uDC00-\uDF38\uDF40-\uDFFF]|\uD86E[\uDC00-\uDC1D\uDC20-\uDFFF]|\uD873[\uDC00-\uDEA1\uDEB0-\uDFFF]|\uD87A[\uDC00-\uDFE0]|\uD87E[\uDC00-\uDE1D]|\uD884[\uDC00-\uDF4A])/)) return;
          var nextChar = match[1] || match[2] || "";
          if (!nextChar || nextChar && (prevChar === "" || this.rules.inline.punctuation.exec(prevChar))) {
            var lLength = match[0].length - 1;
            var rDelim, rLength, delimTotal = lLength, midDelimTotal = 0;
            var endReg = match[0][0] === "*" ? this.rules.inline.emStrong.rDelimAst : this.rules.inline.emStrong.rDelimUnd;
            endReg.lastIndex = 0;
            maskedSrc = maskedSrc.slice(-1 * src.length + lLength);
            while ((match = endReg.exec(maskedSrc)) != null) {
              rDelim = match[1] || match[2] || match[3] || match[4] || match[5] || match[6];
              if (!rDelim) continue;
              rLength = rDelim.length;
              if (match[3] || match[4]) {
                delimTotal += rLength;
                continue;
              } else if (match[5] || match[6]) {
                if (lLength % 3 && !((lLength + rLength) % 3)) {
                  midDelimTotal += rLength;
                  continue;
                }
              }
              delimTotal -= rLength;
              if (delimTotal > 0) continue;
              rLength = Math.min(rLength, rLength + delimTotal + midDelimTotal);
              var raw = src.slice(0, lLength + match.index + (match[0].length - rDelim.length) + rLength);
              if (Math.min(lLength, rLength) % 2) {
                var _text = raw.slice(1, -1);
                return {
                  type: "em",
                  raw,
                  text: _text,
                  tokens: this.lexer.inlineTokens(_text)
                };
              }
              var text = raw.slice(2, -2);
              return {
                type: "strong",
                raw,
                text,
                tokens: this.lexer.inlineTokens(text)
              };
            }
          }
        };
        _proto.codespan = function codespan(src) {
          var cap = this.rules.inline.code.exec(src);
          if (cap) {
            var text = cap[2].replace(/\n/g, " ");
            var hasNonSpaceChars = /[^ ]/.test(text);
            var hasSpaceCharsOnBothEnds = /^ /.test(text) && / $/.test(text);
            if (hasNonSpaceChars && hasSpaceCharsOnBothEnds) {
              text = text.substring(1, text.length - 1);
            }
            text = escape(text, true);
            return {
              type: "codespan",
              raw: cap[0],
              text
            };
          }
        };
        _proto.br = function br(src) {
          var cap = this.rules.inline.br.exec(src);
          if (cap) {
            return {
              type: "br",
              raw: cap[0]
            };
          }
        };
        _proto.del = function del(src) {
          var cap = this.rules.inline.del.exec(src);
          if (cap) {
            return {
              type: "del",
              raw: cap[0],
              text: cap[2],
              tokens: this.lexer.inlineTokens(cap[2])
            };
          }
        };
        _proto.autolink = function autolink(src, mangle2) {
          var cap = this.rules.inline.autolink.exec(src);
          if (cap) {
            var text, href;
            if (cap[2] === "@") {
              text = escape(this.options.mangle ? mangle2(cap[1]) : cap[1]);
              href = "mailto:" + text;
            } else {
              text = escape(cap[1]);
              href = text;
            }
            return {
              type: "link",
              raw: cap[0],
              text,
              href,
              tokens: [{
                type: "text",
                raw: text,
                text
              }]
            };
          }
        };
        _proto.url = function url(src, mangle2) {
          var cap;
          if (cap = this.rules.inline.url.exec(src)) {
            var text, href;
            if (cap[2] === "@") {
              text = escape(this.options.mangle ? mangle2(cap[0]) : cap[0]);
              href = "mailto:" + text;
            } else {
              var prevCapZero;
              do {
                prevCapZero = cap[0];
                cap[0] = this.rules.inline._backpedal.exec(cap[0])[0];
              } while (prevCapZero !== cap[0]);
              text = escape(cap[0]);
              if (cap[1] === "www.") {
                href = "http://" + cap[0];
              } else {
                href = cap[0];
              }
            }
            return {
              type: "link",
              raw: cap[0],
              text,
              href,
              tokens: [{
                type: "text",
                raw: text,
                text
              }]
            };
          }
        };
        _proto.inlineText = function inlineText(src, smartypants2) {
          var cap = this.rules.inline.text.exec(src);
          if (cap) {
            var text;
            if (this.lexer.state.inRawBlock) {
              text = this.options.sanitize ? this.options.sanitizer ? this.options.sanitizer(cap[0]) : escape(cap[0]) : cap[0];
            } else {
              text = escape(this.options.smartypants ? smartypants2(cap[0]) : cap[0]);
            }
            return {
              type: "text",
              raw: cap[0],
              text
            };
          }
        };
        return Tokenizer2;
      })();
      var block = {
        newline: /^(?: *(?:\n|$))+/,
        code: /^( {4}[^\n]+(?:\n(?: *(?:\n|$))*)?)+/,
        fences: /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,
        hr: /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,
        heading: /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,
        blockquote: /^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/,
        list: /^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/,
        html: "^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n *)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n *)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n *)+\\n|$))",
        def: /^ {0,3}\[(label)\]: *(?:\n *)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n *)?| *\n *)(title))? *(?:\n+|$)/,
        table: noopTest,
        lheading: /^((?:.|\n(?!\n))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,
        // regex template, placeholders will be replaced according to different paragraph
        // interruption rules of commonmark and the original markdown spec:
        _paragraph: /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,
        text: /^[^\n]+/
      };
      block._label = /(?!\s*\])(?:\\.|[^\[\]\\])+/;
      block._title = /(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/;
      block.def = edit(block.def).replace("label", block._label).replace("title", block._title).getRegex();
      block.bullet = /(?:[*+-]|\d{1,9}[.)])/;
      block.listItemStart = edit(/^( *)(bull) */).replace("bull", block.bullet).getRegex();
      block.list = edit(block.list).replace(/bull/g, block.bullet).replace("hr", "\\n+(?=\\1?(?:(?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$))").replace("def", "\\n+(?=" + block.def.source + ")").getRegex();
      block._tag = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|section|source|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
      block._comment = /<!--(?!-?>)[\s\S]*?(?:-->|$)/;
      block.html = edit(block.html, "i").replace("comment", block._comment).replace("tag", block._tag).replace("attribute", / +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex();
      block.paragraph = edit(block._paragraph).replace("hr", block.hr).replace("heading", " {0,3}#{1,6} ").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", block._tag).getRegex();
      block.blockquote = edit(block.blockquote).replace("paragraph", block.paragraph).getRegex();
      block.normal = _extends({}, block);
      block.gfm = _extends({}, block.normal, {
        table: "^ *([^\\n ].*\\|.*)\\n {0,3}(?:\\| *)?(:?-+:? *(?:\\| *:?-+:? *)*)(?:\\| *)?(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)"
        // Cells
      });
      block.gfm.table = edit(block.gfm.table).replace("hr", block.hr).replace("heading", " {0,3}#{1,6} ").replace("blockquote", " {0,3}>").replace("code", " {4}[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", block._tag).getRegex();
      block.gfm.paragraph = edit(block._paragraph).replace("hr", block.hr).replace("heading", " {0,3}#{1,6} ").replace("|lheading", "").replace("table", block.gfm.table).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", block._tag).getRegex();
      block.pedantic = _extends({}, block.normal, {
        html: edit(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment", block._comment).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),
        def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,
        heading: /^(#{1,6})(.*)(?:\n+|$)/,
        fences: noopTest,
        // fences not supported
        lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,
        paragraph: edit(block.normal._paragraph).replace("hr", block.hr).replace("heading", " *#{1,6} *[^\n]").replace("lheading", block.lheading).replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").getRegex()
      });
      var inline = {
        escape: /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,
        autolink: /^<(scheme:[^\s\x00-\x1f<>]*|email)>/,
        url: noopTest,
        tag: "^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>",
        // CDATA section
        link: /^!?\[(label)\]\(\s*(href)(?:\s+(title))?\s*\)/,
        reflink: /^!?\[(label)\]\[(ref)\]/,
        nolink: /^!?\[(ref)\](?:\[\])?/,
        reflinkSearch: "reflink|nolink(?!\\()",
        emStrong: {
          lDelim: /^(?:\*+(?:([punct_])|[^\s*]))|^_+(?:([punct*])|([^\s_]))/,
          //        (1) and (2) can only be a Right Delimiter. (3) and (4) can only be Left.  (5) and (6) can be either Left or Right.
          //          () Skip orphan inside strong                                      () Consume to delim     (1) #***                (2) a***#, a***                             (3) #***a, ***a                 (4) ***#              (5) #***#                 (6) a***a
          rDelimAst: /^(?:[^_*\\]|\\.)*?\_\_(?:[^_*\\]|\\.)*?\*(?:[^_*\\]|\\.)*?(?=\_\_)|(?:[^*\\]|\\.)+(?=[^*])|[punct_](\*+)(?=[\s]|$)|(?:[^punct*_\s\\]|\\.)(\*+)(?=[punct_\s]|$)|[punct_\s](\*+)(?=[^punct*_\s])|[\s](\*+)(?=[punct_])|[punct_](\*+)(?=[punct_])|(?:[^punct*_\s\\]|\\.)(\*+)(?=[^punct*_\s])/,
          rDelimUnd: /^(?:[^_*\\]|\\.)*?\*\*(?:[^_*\\]|\\.)*?\_(?:[^_*\\]|\\.)*?(?=\*\*)|(?:[^_\\]|\\.)+(?=[^_])|[punct*](\_+)(?=[\s]|$)|(?:[^punct*_\s\\]|\\.)(\_+)(?=[punct*\s]|$)|[punct*\s](\_+)(?=[^punct*_\s])|[\s](\_+)(?=[punct*])|[punct*](\_+)(?=[punct*])/
          // ^- Not allowed for _
        },
        code: /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,
        br: /^( {2,}|\\)\n(?!\s*$)/,
        del: noopTest,
        text: /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,
        punctuation: /^([\spunctuation])/
      };
      inline._punctuation = "!\"#$%&'()+\\-.,/:;<=>?@\\[\\]`^{|}~";
      inline.punctuation = edit(inline.punctuation).replace(/punctuation/g, inline._punctuation).getRegex();
      inline.blockSkip = /\[[^\]]*?\]\([^\)]*?\)|`[^`]*?`|<[^>]*?>/g;
      inline.escapedEmSt = /(?:^|[^\\])(?:\\\\)*\\[*_]/g;
      inline._comment = edit(block._comment).replace("(?:-->|$)", "-->").getRegex();
      inline.emStrong.lDelim = edit(inline.emStrong.lDelim).replace(/punct/g, inline._punctuation).getRegex();
      inline.emStrong.rDelimAst = edit(inline.emStrong.rDelimAst, "g").replace(/punct/g, inline._punctuation).getRegex();
      inline.emStrong.rDelimUnd = edit(inline.emStrong.rDelimUnd, "g").replace(/punct/g, inline._punctuation).getRegex();
      inline._escapes = /\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/g;
      inline._scheme = /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/;
      inline._email = /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/;
      inline.autolink = edit(inline.autolink).replace("scheme", inline._scheme).replace("email", inline._email).getRegex();
      inline._attribute = /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/;
      inline.tag = edit(inline.tag).replace("comment", inline._comment).replace("attribute", inline._attribute).getRegex();
      inline._label = /(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/;
      inline._href = /<(?:\\.|[^\n<>\\])+>|[^\s\x00-\x1f]*/;
      inline._title = /"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/;
      inline.link = edit(inline.link).replace("label", inline._label).replace("href", inline._href).replace("title", inline._title).getRegex();
      inline.reflink = edit(inline.reflink).replace("label", inline._label).replace("ref", block._label).getRegex();
      inline.nolink = edit(inline.nolink).replace("ref", block._label).getRegex();
      inline.reflinkSearch = edit(inline.reflinkSearch, "g").replace("reflink", inline.reflink).replace("nolink", inline.nolink).getRegex();
      inline.normal = _extends({}, inline);
      inline.pedantic = _extends({}, inline.normal, {
        strong: {
          start: /^__|\*\*/,
          middle: /^__(?=\S)([\s\S]*?\S)__(?!_)|^\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/,
          endAst: /\*\*(?!\*)/g,
          endUnd: /__(?!_)/g
        },
        em: {
          start: /^_|\*/,
          middle: /^()\*(?=\S)([\s\S]*?\S)\*(?!\*)|^_(?=\S)([\s\S]*?\S)_(?!_)/,
          endAst: /\*(?!\*)/g,
          endUnd: /_(?!_)/g
        },
        link: edit(/^!?\[(label)\]\((.*?)\)/).replace("label", inline._label).getRegex(),
        reflink: edit(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", inline._label).getRegex()
      });
      inline.gfm = _extends({}, inline.normal, {
        escape: edit(inline.escape).replace("])", "~|])").getRegex(),
        _extended_email: /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/,
        url: /^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,
        _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,
        del: /^(~~?)(?=[^\s~])([\s\S]*?[^\s~])\1(?=[^~]|$)/,
        text: /^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/
      });
      inline.gfm.url = edit(inline.gfm.url, "i").replace("email", inline.gfm._extended_email).getRegex();
      inline.breaks = _extends({}, inline.gfm, {
        br: edit(inline.br).replace("{2,}", "*").getRegex(),
        text: edit(inline.gfm.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex()
      });
      function smartypants(text) {
        return text.replace(/---/g, "\u2014").replace(/--/g, "\u2013").replace(/(^|[-\u2014/(\[{"\s])'/g, "$1\u2018").replace(/'/g, "\u2019").replace(/(^|[-\u2014/(\[{\u2018\s])"/g, "$1\u201C").replace(/"/g, "\u201D").replace(/\.{3}/g, "\u2026");
      }
      function mangle(text) {
        var out = "", i, ch;
        var l = text.length;
        for (i = 0; i < l; i++) {
          ch = text.charCodeAt(i);
          if (Math.random() > 0.5) {
            ch = "x" + ch.toString(16);
          }
          out += "&#" + ch + ";";
        }
        return out;
      }
      var Lexer = /* @__PURE__ */ (function() {
        function Lexer2(options2) {
          this.tokens = [];
          this.tokens.links = /* @__PURE__ */ Object.create(null);
          this.options = options2 || exports.defaults;
          this.options.tokenizer = this.options.tokenizer || new Tokenizer();
          this.tokenizer = this.options.tokenizer;
          this.tokenizer.options = this.options;
          this.tokenizer.lexer = this;
          this.inlineQueue = [];
          this.state = {
            inLink: false,
            inRawBlock: false,
            top: true
          };
          var rules3 = {
            block: block.normal,
            inline: inline.normal
          };
          if (this.options.pedantic) {
            rules3.block = block.pedantic;
            rules3.inline = inline.pedantic;
          } else if (this.options.gfm) {
            rules3.block = block.gfm;
            if (this.options.breaks) {
              rules3.inline = inline.breaks;
            } else {
              rules3.inline = inline.gfm;
            }
          }
          this.tokenizer.rules = rules3;
        }
        Lexer2.lex = function lex(src, options2) {
          var lexer2 = new Lexer2(options2);
          return lexer2.lex(src);
        };
        Lexer2.lexInline = function lexInline(src, options2) {
          var lexer2 = new Lexer2(options2);
          return lexer2.inlineTokens(src);
        };
        var _proto = Lexer2.prototype;
        _proto.lex = function lex(src) {
          src = src.replace(/\r\n|\r/g, "\n");
          this.blockTokens(src, this.tokens);
          var next2;
          while (next2 = this.inlineQueue.shift()) {
            this.inlineTokens(next2.src, next2.tokens);
          }
          return this.tokens;
        };
        _proto.blockTokens = function blockTokens(src, tokens) {
          var _this = this;
          if (tokens === void 0) {
            tokens = [];
          }
          if (this.options.pedantic) {
            src = src.replace(/\t/g, "    ").replace(/^ +$/gm, "");
          } else {
            src = src.replace(/^( *)(\t+)/gm, function(_, leading, tabs) {
              return leading + "    ".repeat(tabs.length);
            });
          }
          var token, lastToken, cutSrc, lastParagraphClipped;
          while (src) {
            if (this.options.extensions && this.options.extensions.block && this.options.extensions.block.some(function(extTokenizer) {
              if (token = extTokenizer.call({
                lexer: _this
              }, src, tokens)) {
                src = src.substring(token.raw.length);
                tokens.push(token);
                return true;
              }
              return false;
            })) {
              continue;
            }
            if (token = this.tokenizer.space(src)) {
              src = src.substring(token.raw.length);
              if (token.raw.length === 1 && tokens.length > 0) {
                tokens[tokens.length - 1].raw += "\n";
              } else {
                tokens.push(token);
              }
              continue;
            }
            if (token = this.tokenizer.code(src)) {
              src = src.substring(token.raw.length);
              lastToken = tokens[tokens.length - 1];
              if (lastToken && (lastToken.type === "paragraph" || lastToken.type === "text")) {
                lastToken.raw += "\n" + token.raw;
                lastToken.text += "\n" + token.text;
                this.inlineQueue[this.inlineQueue.length - 1].src = lastToken.text;
              } else {
                tokens.push(token);
              }
              continue;
            }
            if (token = this.tokenizer.fences(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.heading(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.hr(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.blockquote(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.list(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.html(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.def(src)) {
              src = src.substring(token.raw.length);
              lastToken = tokens[tokens.length - 1];
              if (lastToken && (lastToken.type === "paragraph" || lastToken.type === "text")) {
                lastToken.raw += "\n" + token.raw;
                lastToken.text += "\n" + token.raw;
                this.inlineQueue[this.inlineQueue.length - 1].src = lastToken.text;
              } else if (!this.tokens.links[token.tag]) {
                this.tokens.links[token.tag] = {
                  href: token.href,
                  title: token.title
                };
              }
              continue;
            }
            if (token = this.tokenizer.table(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.lheading(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            cutSrc = src;
            if (this.options.extensions && this.options.extensions.startBlock) {
              (function() {
                var startIndex = Infinity;
                var tempSrc = src.slice(1);
                var tempStart = void 0;
                _this.options.extensions.startBlock.forEach(function(getStartIndex) {
                  tempStart = getStartIndex.call({
                    lexer: this
                  }, tempSrc);
                  if (typeof tempStart === "number" && tempStart >= 0) {
                    startIndex = Math.min(startIndex, tempStart);
                  }
                });
                if (startIndex < Infinity && startIndex >= 0) {
                  cutSrc = src.substring(0, startIndex + 1);
                }
              })();
            }
            if (this.state.top && (token = this.tokenizer.paragraph(cutSrc))) {
              lastToken = tokens[tokens.length - 1];
              if (lastParagraphClipped && lastToken.type === "paragraph") {
                lastToken.raw += "\n" + token.raw;
                lastToken.text += "\n" + token.text;
                this.inlineQueue.pop();
                this.inlineQueue[this.inlineQueue.length - 1].src = lastToken.text;
              } else {
                tokens.push(token);
              }
              lastParagraphClipped = cutSrc.length !== src.length;
              src = src.substring(token.raw.length);
              continue;
            }
            if (token = this.tokenizer.text(src)) {
              src = src.substring(token.raw.length);
              lastToken = tokens[tokens.length - 1];
              if (lastToken && lastToken.type === "text") {
                lastToken.raw += "\n" + token.raw;
                lastToken.text += "\n" + token.text;
                this.inlineQueue.pop();
                this.inlineQueue[this.inlineQueue.length - 1].src = lastToken.text;
              } else {
                tokens.push(token);
              }
              continue;
            }
            if (src) {
              var errMsg = "Infinite loop on byte: " + src.charCodeAt(0);
              if (this.options.silent) {
                console.error(errMsg);
                break;
              } else {
                throw new Error(errMsg);
              }
            }
          }
          this.state.top = true;
          return tokens;
        };
        _proto.inline = function inline2(src, tokens) {
          if (tokens === void 0) {
            tokens = [];
          }
          this.inlineQueue.push({
            src,
            tokens
          });
          return tokens;
        };
        _proto.inlineTokens = function inlineTokens(src, tokens) {
          var _this2 = this;
          if (tokens === void 0) {
            tokens = [];
          }
          var token, lastToken, cutSrc;
          var maskedSrc = src;
          var match;
          var keepPrevChar, prevChar;
          if (this.tokens.links) {
            var links = Object.keys(this.tokens.links);
            if (links.length > 0) {
              while ((match = this.tokenizer.rules.inline.reflinkSearch.exec(maskedSrc)) != null) {
                if (links.includes(match[0].slice(match[0].lastIndexOf("[") + 1, -1))) {
                  maskedSrc = maskedSrc.slice(0, match.index) + "[" + repeatString("a", match[0].length - 2) + "]" + maskedSrc.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex);
                }
              }
            }
          }
          while ((match = this.tokenizer.rules.inline.blockSkip.exec(maskedSrc)) != null) {
            maskedSrc = maskedSrc.slice(0, match.index) + "[" + repeatString("a", match[0].length - 2) + "]" + maskedSrc.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);
          }
          while ((match = this.tokenizer.rules.inline.escapedEmSt.exec(maskedSrc)) != null) {
            maskedSrc = maskedSrc.slice(0, match.index + match[0].length - 2) + "++" + maskedSrc.slice(this.tokenizer.rules.inline.escapedEmSt.lastIndex);
            this.tokenizer.rules.inline.escapedEmSt.lastIndex--;
          }
          while (src) {
            if (!keepPrevChar) {
              prevChar = "";
            }
            keepPrevChar = false;
            if (this.options.extensions && this.options.extensions.inline && this.options.extensions.inline.some(function(extTokenizer) {
              if (token = extTokenizer.call({
                lexer: _this2
              }, src, tokens)) {
                src = src.substring(token.raw.length);
                tokens.push(token);
                return true;
              }
              return false;
            })) {
              continue;
            }
            if (token = this.tokenizer.escape(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.tag(src)) {
              src = src.substring(token.raw.length);
              lastToken = tokens[tokens.length - 1];
              if (lastToken && token.type === "text" && lastToken.type === "text") {
                lastToken.raw += token.raw;
                lastToken.text += token.text;
              } else {
                tokens.push(token);
              }
              continue;
            }
            if (token = this.tokenizer.link(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.reflink(src, this.tokens.links)) {
              src = src.substring(token.raw.length);
              lastToken = tokens[tokens.length - 1];
              if (lastToken && token.type === "text" && lastToken.type === "text") {
                lastToken.raw += token.raw;
                lastToken.text += token.text;
              } else {
                tokens.push(token);
              }
              continue;
            }
            if (token = this.tokenizer.emStrong(src, maskedSrc, prevChar)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.codespan(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.br(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.del(src)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (token = this.tokenizer.autolink(src, mangle)) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            if (!this.state.inLink && (token = this.tokenizer.url(src, mangle))) {
              src = src.substring(token.raw.length);
              tokens.push(token);
              continue;
            }
            cutSrc = src;
            if (this.options.extensions && this.options.extensions.startInline) {
              (function() {
                var startIndex = Infinity;
                var tempSrc = src.slice(1);
                var tempStart = void 0;
                _this2.options.extensions.startInline.forEach(function(getStartIndex) {
                  tempStart = getStartIndex.call({
                    lexer: this
                  }, tempSrc);
                  if (typeof tempStart === "number" && tempStart >= 0) {
                    startIndex = Math.min(startIndex, tempStart);
                  }
                });
                if (startIndex < Infinity && startIndex >= 0) {
                  cutSrc = src.substring(0, startIndex + 1);
                }
              })();
            }
            if (token = this.tokenizer.inlineText(cutSrc, smartypants)) {
              src = src.substring(token.raw.length);
              if (token.raw.slice(-1) !== "_") {
                prevChar = token.raw.slice(-1);
              }
              keepPrevChar = true;
              lastToken = tokens[tokens.length - 1];
              if (lastToken && lastToken.type === "text") {
                lastToken.raw += token.raw;
                lastToken.text += token.text;
              } else {
                tokens.push(token);
              }
              continue;
            }
            if (src) {
              var errMsg = "Infinite loop on byte: " + src.charCodeAt(0);
              if (this.options.silent) {
                console.error(errMsg);
                break;
              } else {
                throw new Error(errMsg);
              }
            }
          }
          return tokens;
        };
        _createClass(Lexer2, null, [{
          key: "rules",
          get: function get() {
            return {
              block,
              inline
            };
          }
        }]);
        return Lexer2;
      })();
      var Renderer = /* @__PURE__ */ (function() {
        function Renderer2(options2) {
          this.options = options2 || exports.defaults;
        }
        var _proto = Renderer2.prototype;
        _proto.code = function code(_code, infostring, escaped) {
          var lang = (infostring || "").match(/\S*/)[0];
          if (this.options.highlight) {
            var out = this.options.highlight(_code, lang);
            if (out != null && out !== _code) {
              escaped = true;
              _code = out;
            }
          }
          _code = _code.replace(/\n$/, "") + "\n";
          if (!lang) {
            return "<pre><code>" + (escaped ? _code : escape(_code, true)) + "</code></pre>\n";
          }
          return '<pre><code class="' + this.options.langPrefix + escape(lang) + '">' + (escaped ? _code : escape(_code, true)) + "</code></pre>\n";
        };
        _proto.blockquote = function blockquote(quote) {
          return "<blockquote>\n" + quote + "</blockquote>\n";
        };
        _proto.html = function html(_html) {
          return _html;
        };
        _proto.heading = function heading(text, level, raw, slugger) {
          if (this.options.headerIds) {
            var id = this.options.headerPrefix + slugger.slug(raw);
            return "<h" + level + ' id="' + id + '">' + text + "</h" + level + ">\n";
          }
          return "<h" + level + ">" + text + "</h" + level + ">\n";
        };
        _proto.hr = function hr() {
          return this.options.xhtml ? "<hr/>\n" : "<hr>\n";
        };
        _proto.list = function list(body, ordered, start) {
          var type = ordered ? "ol" : "ul", startatt = ordered && start !== 1 ? ' start="' + start + '"' : "";
          return "<" + type + startatt + ">\n" + body + "</" + type + ">\n";
        };
        _proto.listitem = function listitem(text) {
          return "<li>" + text + "</li>\n";
        };
        _proto.checkbox = function checkbox(checked) {
          return "<input " + (checked ? 'checked="" ' : "") + 'disabled="" type="checkbox"' + (this.options.xhtml ? " /" : "") + "> ";
        };
        _proto.paragraph = function paragraph(text) {
          return "<p>" + text + "</p>\n";
        };
        _proto.table = function table(header, body) {
          if (body) body = "<tbody>" + body + "</tbody>";
          return "<table>\n<thead>\n" + header + "</thead>\n" + body + "</table>\n";
        };
        _proto.tablerow = function tablerow(content) {
          return "<tr>\n" + content + "</tr>\n";
        };
        _proto.tablecell = function tablecell(content, flags) {
          var type = flags.header ? "th" : "td";
          var tag = flags.align ? "<" + type + ' align="' + flags.align + '">' : "<" + type + ">";
          return tag + content + ("</" + type + ">\n");
        };
        _proto.strong = function strong(text) {
          return "<strong>" + text + "</strong>";
        };
        _proto.em = function em(text) {
          return "<em>" + text + "</em>";
        };
        _proto.codespan = function codespan(text) {
          return "<code>" + text + "</code>";
        };
        _proto.br = function br() {
          return this.options.xhtml ? "<br/>" : "<br>";
        };
        _proto.del = function del(text) {
          return "<del>" + text + "</del>";
        };
        _proto.link = function link(href, title, text) {
          href = cleanUrl(this.options.sanitize, this.options.baseUrl, href);
          if (href === null) {
            return text;
          }
          var out = '<a href="' + href + '"';
          if (title) {
            out += ' title="' + title + '"';
          }
          out += ">" + text + "</a>";
          return out;
        };
        _proto.image = function image(href, title, text) {
          href = cleanUrl(this.options.sanitize, this.options.baseUrl, href);
          if (href === null) {
            return text;
          }
          var out = '<img src="' + href + '" alt="' + text + '"';
          if (title) {
            out += ' title="' + title + '"';
          }
          out += this.options.xhtml ? "/>" : ">";
          return out;
        };
        _proto.text = function text(_text) {
          return _text;
        };
        return Renderer2;
      })();
      var TextRenderer = /* @__PURE__ */ (function() {
        function TextRenderer2() {
        }
        var _proto = TextRenderer2.prototype;
        _proto.strong = function strong(text) {
          return text;
        };
        _proto.em = function em(text) {
          return text;
        };
        _proto.codespan = function codespan(text) {
          return text;
        };
        _proto.del = function del(text) {
          return text;
        };
        _proto.html = function html(text) {
          return text;
        };
        _proto.text = function text(_text) {
          return _text;
        };
        _proto.link = function link(href, title, text) {
          return "" + text;
        };
        _proto.image = function image(href, title, text) {
          return "" + text;
        };
        _proto.br = function br() {
          return "";
        };
        return TextRenderer2;
      })();
      var Slugger = /* @__PURE__ */ (function() {
        function Slugger2() {
          this.seen = {};
        }
        var _proto = Slugger2.prototype;
        _proto.serialize = function serialize(value) {
          return value.toLowerCase().trim().replace(/<[!\/a-z].*?>/ig, "").replace(/[\u2000-\u206F\u2E00-\u2E7F\\'!"#$%&()*+,./:;<=>?@[\]^`{|}~]/g, "").replace(/\s/g, "-");
        };
        _proto.getNextSafeSlug = function getNextSafeSlug(originalSlug, isDryRun) {
          var slug = originalSlug;
          var occurenceAccumulator = 0;
          if (this.seen.hasOwnProperty(slug)) {
            occurenceAccumulator = this.seen[originalSlug];
            do {
              occurenceAccumulator++;
              slug = originalSlug + "-" + occurenceAccumulator;
            } while (this.seen.hasOwnProperty(slug));
          }
          if (!isDryRun) {
            this.seen[originalSlug] = occurenceAccumulator;
            this.seen[slug] = 0;
          }
          return slug;
        };
        _proto.slug = function slug(value, options2) {
          if (options2 === void 0) {
            options2 = {};
          }
          var slug2 = this.serialize(value);
          return this.getNextSafeSlug(slug2, options2.dryrun);
        };
        return Slugger2;
      })();
      var Parser = /* @__PURE__ */ (function() {
        function Parser2(options2) {
          this.options = options2 || exports.defaults;
          this.options.renderer = this.options.renderer || new Renderer();
          this.renderer = this.options.renderer;
          this.renderer.options = this.options;
          this.textRenderer = new TextRenderer();
          this.slugger = new Slugger();
        }
        Parser2.parse = function parse2(tokens, options2) {
          var parser2 = new Parser2(options2);
          return parser2.parse(tokens);
        };
        Parser2.parseInline = function parseInline2(tokens, options2) {
          var parser2 = new Parser2(options2);
          return parser2.parseInline(tokens);
        };
        var _proto = Parser2.prototype;
        _proto.parse = function parse2(tokens, top) {
          if (top === void 0) {
            top = true;
          }
          var out = "", i, j, k, l2, l3, row, cell2, header, body, token, ordered, start, loose, itemBody, item, checked, task, checkbox, ret;
          var l = tokens.length;
          for (i = 0; i < l; i++) {
            token = tokens[i];
            if (this.options.extensions && this.options.extensions.renderers && this.options.extensions.renderers[token.type]) {
              ret = this.options.extensions.renderers[token.type].call({
                parser: this
              }, token);
              if (ret !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "html", "paragraph", "text"].includes(token.type)) {
                out += ret || "";
                continue;
              }
            }
            switch (token.type) {
              case "space": {
                continue;
              }
              case "hr": {
                out += this.renderer.hr();
                continue;
              }
              case "heading": {
                out += this.renderer.heading(this.parseInline(token.tokens), token.depth, unescape(this.parseInline(token.tokens, this.textRenderer)), this.slugger);
                continue;
              }
              case "code": {
                out += this.renderer.code(token.text, token.lang, token.escaped);
                continue;
              }
              case "table": {
                header = "";
                cell2 = "";
                l2 = token.header.length;
                for (j = 0; j < l2; j++) {
                  cell2 += this.renderer.tablecell(this.parseInline(token.header[j].tokens), {
                    header: true,
                    align: token.align[j]
                  });
                }
                header += this.renderer.tablerow(cell2);
                body = "";
                l2 = token.rows.length;
                for (j = 0; j < l2; j++) {
                  row = token.rows[j];
                  cell2 = "";
                  l3 = row.length;
                  for (k = 0; k < l3; k++) {
                    cell2 += this.renderer.tablecell(this.parseInline(row[k].tokens), {
                      header: false,
                      align: token.align[k]
                    });
                  }
                  body += this.renderer.tablerow(cell2);
                }
                out += this.renderer.table(header, body);
                continue;
              }
              case "blockquote": {
                body = this.parse(token.tokens);
                out += this.renderer.blockquote(body);
                continue;
              }
              case "list": {
                ordered = token.ordered;
                start = token.start;
                loose = token.loose;
                l2 = token.items.length;
                body = "";
                for (j = 0; j < l2; j++) {
                  item = token.items[j];
                  checked = item.checked;
                  task = item.task;
                  itemBody = "";
                  if (item.task) {
                    checkbox = this.renderer.checkbox(checked);
                    if (loose) {
                      if (item.tokens.length > 0 && item.tokens[0].type === "paragraph") {
                        item.tokens[0].text = checkbox + " " + item.tokens[0].text;
                        if (item.tokens[0].tokens && item.tokens[0].tokens.length > 0 && item.tokens[0].tokens[0].type === "text") {
                          item.tokens[0].tokens[0].text = checkbox + " " + item.tokens[0].tokens[0].text;
                        }
                      } else {
                        item.tokens.unshift({
                          type: "text",
                          text: checkbox
                        });
                      }
                    } else {
                      itemBody += checkbox;
                    }
                  }
                  itemBody += this.parse(item.tokens, loose);
                  body += this.renderer.listitem(itemBody, task, checked);
                }
                out += this.renderer.list(body, ordered, start);
                continue;
              }
              case "html": {
                out += this.renderer.html(token.text);
                continue;
              }
              case "paragraph": {
                out += this.renderer.paragraph(this.parseInline(token.tokens));
                continue;
              }
              case "text": {
                body = token.tokens ? this.parseInline(token.tokens) : token.text;
                while (i + 1 < l && tokens[i + 1].type === "text") {
                  token = tokens[++i];
                  body += "\n" + (token.tokens ? this.parseInline(token.tokens) : token.text);
                }
                out += top ? this.renderer.paragraph(body) : body;
                continue;
              }
              default: {
                var errMsg = 'Token with "' + token.type + '" type was not found.';
                if (this.options.silent) {
                  console.error(errMsg);
                  return;
                } else {
                  throw new Error(errMsg);
                }
              }
            }
          }
          return out;
        };
        _proto.parseInline = function parseInline2(tokens, renderer) {
          renderer = renderer || this.renderer;
          var out = "", i, token, ret;
          var l = tokens.length;
          for (i = 0; i < l; i++) {
            token = tokens[i];
            if (this.options.extensions && this.options.extensions.renderers && this.options.extensions.renderers[token.type]) {
              ret = this.options.extensions.renderers[token.type].call({
                parser: this
              }, token);
              if (ret !== false || !["escape", "html", "link", "image", "strong", "em", "codespan", "br", "del", "text"].includes(token.type)) {
                out += ret || "";
                continue;
              }
            }
            switch (token.type) {
              case "escape": {
                out += renderer.text(token.text);
                break;
              }
              case "html": {
                out += renderer.html(token.text);
                break;
              }
              case "link": {
                out += renderer.link(token.href, token.title, this.parseInline(token.tokens, renderer));
                break;
              }
              case "image": {
                out += renderer.image(token.href, token.title, token.text);
                break;
              }
              case "strong": {
                out += renderer.strong(this.parseInline(token.tokens, renderer));
                break;
              }
              case "em": {
                out += renderer.em(this.parseInline(token.tokens, renderer));
                break;
              }
              case "codespan": {
                out += renderer.codespan(token.text);
                break;
              }
              case "br": {
                out += renderer.br();
                break;
              }
              case "del": {
                out += renderer.del(this.parseInline(token.tokens, renderer));
                break;
              }
              case "text": {
                out += renderer.text(token.text);
                break;
              }
              default: {
                var errMsg = 'Token with "' + token.type + '" type was not found.';
                if (this.options.silent) {
                  console.error(errMsg);
                  return;
                } else {
                  throw new Error(errMsg);
                }
              }
            }
          }
          return out;
        };
        return Parser2;
      })();
      var Hooks = /* @__PURE__ */ (function() {
        function Hooks2(options2) {
          this.options = options2 || exports.defaults;
        }
        var _proto = Hooks2.prototype;
        _proto.preprocess = function preprocess(markdown) {
          return markdown;
        };
        _proto.postprocess = function postprocess(html) {
          return html;
        };
        return Hooks2;
      })();
      Hooks.passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess"]);
      function onError(silent, async, callback) {
        return function(e) {
          e.message += "\nPlease report this to https://github.com/markedjs/marked.";
          if (silent) {
            var msg = "<p>An error occurred:</p><pre>" + escape(e.message + "", true) + "</pre>";
            if (async) {
              return Promise.resolve(msg);
            }
            if (callback) {
              callback(null, msg);
              return;
            }
            return msg;
          }
          if (async) {
            return Promise.reject(e);
          }
          if (callback) {
            callback(e);
            return;
          }
          throw e;
        };
      }
      function parseMarkdown(lexer2, parser2) {
        return function(src, opt, callback) {
          if (typeof opt === "function") {
            callback = opt;
            opt = null;
          }
          var origOpt = _extends({}, opt);
          opt = _extends({}, marked.defaults, origOpt);
          var throwError = onError(opt.silent, opt.async, callback);
          if (typeof src === "undefined" || src === null) {
            return throwError(new Error("marked(): input parameter is undefined or null"));
          }
          if (typeof src !== "string") {
            return throwError(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(src) + ", string expected"));
          }
          checkSanitizeDeprecation(opt);
          if (opt.hooks) {
            opt.hooks.options = opt;
          }
          if (callback) {
            var highlight = opt.highlight;
            var tokens;
            try {
              if (opt.hooks) {
                src = opt.hooks.preprocess(src);
              }
              tokens = lexer2(src, opt);
            } catch (e) {
              return throwError(e);
            }
            var done = function done2(err) {
              var out;
              if (!err) {
                try {
                  if (opt.walkTokens) {
                    marked.walkTokens(tokens, opt.walkTokens);
                  }
                  out = parser2(tokens, opt);
                  if (opt.hooks) {
                    out = opt.hooks.postprocess(out);
                  }
                } catch (e) {
                  err = e;
                }
              }
              opt.highlight = highlight;
              return err ? throwError(err) : callback(null, out);
            };
            if (!highlight || highlight.length < 3) {
              return done();
            }
            delete opt.highlight;
            if (!tokens.length) return done();
            var pending = 0;
            marked.walkTokens(tokens, function(token) {
              if (token.type === "code") {
                pending++;
                setTimeout(function() {
                  highlight(token.text, token.lang, function(err, code) {
                    if (err) {
                      return done(err);
                    }
                    if (code != null && code !== token.text) {
                      token.text = code;
                      token.escaped = true;
                    }
                    pending--;
                    if (pending === 0) {
                      done();
                    }
                  });
                }, 0);
              }
            });
            if (pending === 0) {
              done();
            }
            return;
          }
          if (opt.async) {
            return Promise.resolve(opt.hooks ? opt.hooks.preprocess(src) : src).then(function(src2) {
              return lexer2(src2, opt);
            }).then(function(tokens2) {
              return opt.walkTokens ? Promise.all(marked.walkTokens(tokens2, opt.walkTokens)).then(function() {
                return tokens2;
              }) : tokens2;
            }).then(function(tokens2) {
              return parser2(tokens2, opt);
            }).then(function(html2) {
              return opt.hooks ? opt.hooks.postprocess(html2) : html2;
            })["catch"](throwError);
          }
          try {
            if (opt.hooks) {
              src = opt.hooks.preprocess(src);
            }
            var _tokens = lexer2(src, opt);
            if (opt.walkTokens) {
              marked.walkTokens(_tokens, opt.walkTokens);
            }
            var html = parser2(_tokens, opt);
            if (opt.hooks) {
              html = opt.hooks.postprocess(html);
            }
            return html;
          } catch (e) {
            return throwError(e);
          }
        };
      }
      function marked(src, opt, callback) {
        return parseMarkdown(Lexer.lex, Parser.parse)(src, opt, callback);
      }
      marked.options = marked.setOptions = function(opt) {
        marked.defaults = _extends({}, marked.defaults, opt);
        changeDefaults(marked.defaults);
        return marked;
      };
      marked.getDefaults = getDefaults;
      marked.defaults = exports.defaults;
      marked.use = function() {
        var extensions = marked.defaults.extensions || {
          renderers: {},
          childTokens: {}
        };
        for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
          args[_key] = arguments[_key];
        }
        args.forEach(function(pack) {
          var opts = _extends({}, pack);
          opts.async = marked.defaults.async || opts.async || false;
          if (pack.extensions) {
            pack.extensions.forEach(function(ext) {
              if (!ext.name) {
                throw new Error("extension name required");
              }
              if (ext.renderer) {
                var prevRenderer = extensions.renderers[ext.name];
                if (prevRenderer) {
                  extensions.renderers[ext.name] = function() {
                    for (var _len2 = arguments.length, args2 = new Array(_len2), _key2 = 0; _key2 < _len2; _key2++) {
                      args2[_key2] = arguments[_key2];
                    }
                    var ret = ext.renderer.apply(this, args2);
                    if (ret === false) {
                      ret = prevRenderer.apply(this, args2);
                    }
                    return ret;
                  };
                } else {
                  extensions.renderers[ext.name] = ext.renderer;
                }
              }
              if (ext.tokenizer) {
                if (!ext.level || ext.level !== "block" && ext.level !== "inline") {
                  throw new Error("extension level must be 'block' or 'inline'");
                }
                if (extensions[ext.level]) {
                  extensions[ext.level].unshift(ext.tokenizer);
                } else {
                  extensions[ext.level] = [ext.tokenizer];
                }
                if (ext.start) {
                  if (ext.level === "block") {
                    if (extensions.startBlock) {
                      extensions.startBlock.push(ext.start);
                    } else {
                      extensions.startBlock = [ext.start];
                    }
                  } else if (ext.level === "inline") {
                    if (extensions.startInline) {
                      extensions.startInline.push(ext.start);
                    } else {
                      extensions.startInline = [ext.start];
                    }
                  }
                }
              }
              if (ext.childTokens) {
                extensions.childTokens[ext.name] = ext.childTokens;
              }
            });
            opts.extensions = extensions;
          }
          if (pack.renderer) {
            (function() {
              var renderer = marked.defaults.renderer || new Renderer();
              var _loop = function _loop2(prop2) {
                var prevRenderer = renderer[prop2];
                renderer[prop2] = function() {
                  for (var _len3 = arguments.length, args2 = new Array(_len3), _key3 = 0; _key3 < _len3; _key3++) {
                    args2[_key3] = arguments[_key3];
                  }
                  var ret = pack.renderer[prop2].apply(renderer, args2);
                  if (ret === false) {
                    ret = prevRenderer.apply(renderer, args2);
                  }
                  return ret;
                };
              };
              for (var prop in pack.renderer) {
                _loop(prop);
              }
              opts.renderer = renderer;
            })();
          }
          if (pack.tokenizer) {
            (function() {
              var tokenizer = marked.defaults.tokenizer || new Tokenizer();
              var _loop2 = function _loop22(prop2) {
                var prevTokenizer = tokenizer[prop2];
                tokenizer[prop2] = function() {
                  for (var _len4 = arguments.length, args2 = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) {
                    args2[_key4] = arguments[_key4];
                  }
                  var ret = pack.tokenizer[prop2].apply(tokenizer, args2);
                  if (ret === false) {
                    ret = prevTokenizer.apply(tokenizer, args2);
                  }
                  return ret;
                };
              };
              for (var prop in pack.tokenizer) {
                _loop2(prop);
              }
              opts.tokenizer = tokenizer;
            })();
          }
          if (pack.hooks) {
            (function() {
              var hooks = marked.defaults.hooks || new Hooks();
              var _loop3 = function _loop32(prop2) {
                var prevHook = hooks[prop2];
                if (Hooks.passThroughHooks.has(prop2)) {
                  hooks[prop2] = function(arg) {
                    if (marked.defaults.async) {
                      return Promise.resolve(pack.hooks[prop2].call(hooks, arg)).then(function(ret2) {
                        return prevHook.call(hooks, ret2);
                      });
                    }
                    var ret = pack.hooks[prop2].call(hooks, arg);
                    return prevHook.call(hooks, ret);
                  };
                } else {
                  hooks[prop2] = function() {
                    for (var _len5 = arguments.length, args2 = new Array(_len5), _key5 = 0; _key5 < _len5; _key5++) {
                      args2[_key5] = arguments[_key5];
                    }
                    var ret = pack.hooks[prop2].apply(hooks, args2);
                    if (ret === false) {
                      ret = prevHook.apply(hooks, args2);
                    }
                    return ret;
                  };
                }
              };
              for (var prop in pack.hooks) {
                _loop3(prop);
              }
              opts.hooks = hooks;
            })();
          }
          if (pack.walkTokens) {
            var _walkTokens = marked.defaults.walkTokens;
            opts.walkTokens = function(token) {
              var values = [];
              values.push(pack.walkTokens.call(this, token));
              if (_walkTokens) {
                values = values.concat(_walkTokens.call(this, token));
              }
              return values;
            };
          }
          marked.setOptions(opts);
        });
      };
      marked.walkTokens = function(tokens, callback) {
        var values = [];
        var _loop4 = function _loop42() {
          var token = _step.value;
          values = values.concat(callback.call(marked, token));
          switch (token.type) {
            case "table": {
              for (var _iterator2 = _createForOfIteratorHelperLoose(token.header), _step2; !(_step2 = _iterator2()).done; ) {
                var cell2 = _step2.value;
                values = values.concat(marked.walkTokens(cell2.tokens, callback));
              }
              for (var _iterator3 = _createForOfIteratorHelperLoose(token.rows), _step3; !(_step3 = _iterator3()).done; ) {
                var row = _step3.value;
                for (var _iterator4 = _createForOfIteratorHelperLoose(row), _step4; !(_step4 = _iterator4()).done; ) {
                  var _cell = _step4.value;
                  values = values.concat(marked.walkTokens(_cell.tokens, callback));
                }
              }
              break;
            }
            case "list": {
              values = values.concat(marked.walkTokens(token.items, callback));
              break;
            }
            default: {
              if (marked.defaults.extensions && marked.defaults.extensions.childTokens && marked.defaults.extensions.childTokens[token.type]) {
                marked.defaults.extensions.childTokens[token.type].forEach(function(childTokens) {
                  values = values.concat(marked.walkTokens(token[childTokens], callback));
                });
              } else if (token.tokens) {
                values = values.concat(marked.walkTokens(token.tokens, callback));
              }
            }
          }
        };
        for (var _iterator = _createForOfIteratorHelperLoose(tokens), _step; !(_step = _iterator()).done; ) {
          _loop4();
        }
        return values;
      };
      marked.parseInline = parseMarkdown(Lexer.lexInline, Parser.parseInline);
      marked.Parser = Parser;
      marked.parser = Parser.parse;
      marked.Renderer = Renderer;
      marked.TextRenderer = TextRenderer;
      marked.Lexer = Lexer;
      marked.lexer = Lexer.lex;
      marked.Tokenizer = Tokenizer;
      marked.Slugger = Slugger;
      marked.Hooks = Hooks;
      marked.parse = marked;
      var options = marked.options;
      var setOptions = marked.setOptions;
      var use = marked.use;
      var walkTokens = marked.walkTokens;
      var parseInline = marked.parseInline;
      var parse = marked;
      var parser = Parser.parse;
      var lexer = Lexer.lex;
      exports.Hooks = Hooks;
      exports.Lexer = Lexer;
      exports.Parser = Parser;
      exports.Renderer = Renderer;
      exports.Slugger = Slugger;
      exports.TextRenderer = TextRenderer;
      exports.Tokenizer = Tokenizer;
      exports.getDefaults = getDefaults;
      exports.lexer = lexer;
      exports.marked = marked;
      exports.options = options;
      exports.parse = parse;
      exports.parseInline = parseInline;
      exports.parser = parser;
      exports.setOptions = setOptions;
      exports.use = use;
      exports.walkTokens = walkTokens;
    }
  });

  // node_modules/jira2md/index.js
  var require_jira2md = __commonJS({
    "node_modules/jira2md/index.js"(exports, module) {
      var { marked } = require_marked();
      marked.setOptions({ breaks: true, smartyPants: true });
      var J2M2 = class _J2M {
        /**
         * Converts a Markdown string into HTML (just a wrapper to Marked's parse method).
         *
         * @static
         * @param {string} str - String to convert from Markdown to HTML
         * @returns {string} The HTML result
         */
        static md_to_html(str) {
          return marked.parse(str);
        }
        /**
         * Converts a Jira Wiki string into HTML.
         *
         * @static
         * @param {string} str - String to convert from Jira Wiki syntax to HTML
         * @returns {string} The HTML result
         */
        static jira_to_html(str) {
          return marked.parse(_J2M.to_markdown(str));
        }
        /**
         * Converts a Jira Wiki string into Markdown.
         *
         * @static
         * @param {string} str - Jira Wiki string to convert to Markdown
         * @returns {string} The Markdown result
         */
        static to_markdown(str) {
          return str.replace(/^[ \t]*(\*+)\s+/gm, (match, stars) => {
            return `${Array(stars.length).join("  ")}* `;
          }).replace(/^[ \t]*(#+)\s+/gm, (match, nums) => {
            return `${Array(nums.length).join("   ")}1. `;
          }).replace(/^h([0-6])\.(.*)$/gm, (match, level, content) => {
            return Array(parseInt(level, 10) + 1).join("#") + content;
          }).replace(/\*(\S.*)\*/g, "**$1**").replace(/_(\S.*)_/g, "*$1*").replace(/\{\{([^}]+)\}\}/g, "`$1`").replace(/\+([^+]*)\+/g, "<ins>$1</ins>").replace(/\^([^^]*)\^/g, "<sup>$1</sup>").replace(/~([^~]*)~/g, "<sub>$1</sub>").replace(/(\s+)-(\S+.*?\S)-(\s+)/g, "$1~~$2~~$3").replace(
            /\{code(:([a-z]+))?([:|]?(title|borderStyle|borderColor|borderWidth|bgColor|titleBGColor)=.+?)*\}([^]*?)\n?\{code\}/gm,
            "```$2$5\n```"
          ).replace(/{noformat}/g, "```").replace(/\[([^|]+?)\]/g, "<$1>").replace(/!(.+)!/g, "![]($1)").replace(/\[(.+?)\|(.+?)\]/g, "[$1]($2)").replace(/^bq\.\s+/gm, "> ").replace(/\{color:[^}]+\}([^]*?)\{color\}/gm, "$1").replace(/\{panel:title=([^}]*)\}\n?([^]*?)\n?\{panel\}/gm, "\n| $1 |\n| --- |\n| $2 |").replace(/^[ \t]*((?:\|\|.*?)+\|\|)[ \t]*$/gm, (match, headers) => {
            const singleBarred = headers.replace(/\|\|/g, "|");
            return `
${singleBarred}
${singleBarred.replace(/\|[^|]+/g, "| --- ")}`;
          }).replace(/^[ \t]*\|/gm, "|");
        }
        /**
         * Converts a Markdown string into Jira Wiki syntax.
         *
         * @static
         * @param {string} str - Markdown string to convert to Jira Wiki syntax
         * @returns {string} The Jira Wiki syntax result
         */
        static to_jira(str) {
          const map = {
            // cite: '??',
            del: "-",
            ins: "+",
            sup: "^",
            sub: "~"
          };
          return str.replace(
            /^\n((?:\|.*?)+\|)[ \t]*\n((?:\|\s*?-{3,}\s*?)+\|)[ \t]*\n((?:(?:\|.*?)+\|[ \t]*\n)*)$/gm,
            (match, headerLine, separatorLine, rowstr) => {
              const headers = headerLine.match(/[^|]+(?=\|)/g);
              const separators = separatorLine.match(/[^|]+(?=\|)/g);
              if (headers.length !== separators.length) return match;
              const rows = rowstr.split("\n");
              if (rows.length === 2 && headers.length === 1)
                return `{panel:title=${headers[0].trim()}}
${rowstr.replace(/^\|(.*)[ \t]*\|/, "$1").trim()}
{panel}
`;
              return `||${headers.join("||")}||
${rowstr}`;
            }
          ).replace(/([*_]+)(\S.*?)\1/g, (match, wrapper, content) => {
            switch (wrapper.length) {
              case 1:
                return `_${content}_`;
              case 2:
                return `*${content}*`;
              case 3:
                return `_*${content}*_`;
              default:
                return wrapper + content + wrapper;
            }
          }).replace(/^([#]+)(.*?)$/gm, (match, level, content) => {
            return `h${level.length}.${content}`;
          }).replace(/^(.*?)\n([=-]+)$/gm, (match, content, level) => {
            return `h${level[0] === "=" ? 1 : 2}. ${content}`;
          }).replace(/^([ \t]*)\d+\.\s+/gm, (match, spaces) => {
            return `${Array(Math.floor(spaces.length / 3) + 1).fill("#").join("")} `;
          }).replace(/^([ \t]*)\*\s+/gm, (match, spaces) => {
            return `${Array(Math.floor(spaces.length / 2 + 1)).fill("*").join("")} `;
          }).replace(new RegExp(`<(${Object.keys(map).join("|")})>(.*?)</\\1>`, "g"), (match, from, content) => {
            const to = map[from];
            return to + content + to;
          }).replace(/(\s+)~~(.*?)~~(\s+)/g, "$1-$2-$3").replace(/```(.+\n)?((?:.|\n)*?)```/g, (match, synt, content) => {
            let code = "{code}";
            if (synt) {
              code = `{code:${synt.replace(/\n/g, "")}}
`;
            }
            return `${code}${content}{code}`;
          }).replace(/`([^`]+)`/g, "{{$1}}").replace(/!\[[^\]]*\]\(([^)]+)\)/g, "!$1!").replace(/\[([^\]]+)\]\(([^)]+)\)/g, "[$1|$2]").replace(/<([^>]+)>/g, "[$1]").replace(/^>/gm, "bq.");
        }
      };
      module.exports = J2M2;
    }
  });

  // src/islands/notification.js
  function showNotification(text, isError = false) {
    const existing = document.getElementById(NOTIFICATION_ID);
    if (existing) existing.remove();
    const el = document.createElement("div");
    el.id = NOTIFICATION_ID;
    el.textContent = text;
    Object.assign(el.style, {
      position: "fixed",
      top: "16px",
      right: "16px",
      padding: "10px 18px",
      borderRadius: "8px",
      fontSize: "13px",
      fontWeight: "500",
      zIndex: "999999",
      background: isError ? "#de350b" : "#00875a",
      color: "white",
      boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
      transition: "opacity 0.3s",
      fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif"
    });
    document.body.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), FADE_MS);
    }, DISPLAY_MS);
  }
  var NOTIFICATION_ID, DISPLAY_MS, FADE_MS;
  var init_notification = __esm({
    "src/islands/notification.js"() {
      NOTIFICATION_ID = "wiki-md-notification";
      DISPLAY_MS = 2e3;
      FADE_MS = 300;
    }
  });

  // src/islands/inserter.js
  function initInserterIsland() {
    registerHandler("insertMarkdownToJira", ({ markdown, jiraMarkup }) => insertToEditor(markdown, jiraMarkup));
    registerHandler("insertFromClipboard", handleInsertFromClipboard);
  }
  async function insertToEditor(markdown, jiraMarkup = markdown) {
    const editors = [...document.querySelectorAll('.ProseMirror[contenteditable="true"]')].filter((editor) => editor.getClientRects().length > 0 && getComputedStyle(editor).visibility === "visible");
    if (editors.length > 0) {
      const selection = window.getSelection();
      const editor = editors.find((candidate) => containsSelection(candidate, selection)) || editors.find((candidate) => candidate.contains(document.activeElement)) || (editors.length === 1 ? editors[0] : null);
      if (!editor) return { success: false, error: "Focus the editor you want to paste into and try again." };
      return insertViaProseMirror(editor, markdown, selection);
    }
    if (document.querySelector("#tinymce, .mce-content-body")) {
      return insertViaTinyMCE(renderPasteHtml(markdown));
    }
    const textarea = document.querySelector(
      'textarea[name="description"], textarea[name="comment"], textarea.wiki-edit'
    );
    if (textarea) {
      textarea.value = jiraMarkup;
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.dispatchEvent(new Event("change", { bubbles: true }));
      return { success: true, method: "textarea" };
    }
    return { success: false, error: "No editable field found. Please open an editor first." };
  }
  function containsSelection(editor, selection) {
    return selection?.rangeCount > 0 && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode);
  }
  function waitForEditorUpdate() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }
  async function insertViaProseMirror(editor, markdown, selection) {
    try {
      const html = renderPasteHtml(markdown);
      if (!html) return { success: false, error: "There is no supported content to paste." };
      const hasSelection = containsSelection(editor, selection);
      const range = hasSelection ? selection.getRangeAt(0).cloneRange() : document.createRange();
      if (!hasSelection) {
        let end = editor;
        while (end.lastChild && !end.lastChild.matches?.('[contenteditable="false"], br, img, hr')) {
          end = end.lastChild;
        }
        if (end.lastChild?.matches?.("br.ProseMirror-trailingBreak")) {
          range.setStartBefore(end.lastChild);
        } else {
          range.selectNodeContents(end);
        }
        range.collapse(false);
      }
      if (!editor.matches(":focus-within")) {
        editor.focus();
        await waitForEditorUpdate();
      }
      if (!editor.matches(":focus-within")) {
        return { success: false, error: "The editor lost focus. Set the cursor and try again." };
      }
      selection.removeAllRanges();
      selection.addRange(range.cloneRange());
      await waitForEditorUpdate();
      if (!editor.matches(":focus-within") || !containsSelection(editor, selection) || range.compareBoundaryPoints(Range.START_TO_START, selection.getRangeAt(0)) !== 0 || range.compareBoundaryPoints(Range.END_TO_END, selection.getRangeAt(0)) !== 0) {
        return { success: false, error: "The editor selection changed. Set the cursor and try again." };
      }
      const clipboardData = new DataTransfer();
      const pasteHtml = /^<(?:h[1-6]|ol|ul|pre|blockquote|table|hr)\b/.test(html) ? `<div data-pm-slice="0 0 []">${html}</div>` : html;
      clipboardData.setData("text/html", pasteHtml);
      clipboardData.setData("text/plain", markdown);
      const pasteEvent = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData });
      if (pasteEvent.wrappedJSObject && typeof cloneInto === "function") {
        const pasteData = { "text/html": pasteHtml, "text/plain": markdown };
        const pageClipboard = cloneInto({
          types: Object.keys(pasteData),
          files: [],
          items: [],
          getData: (type) => type === "text/html" || type === "text/plain" ? pasteData[type] : ""
        }, window, { cloneFunctions: true });
        Object.defineProperty(pasteEvent.wrappedJSObject, "clipboardData", { value: pageClipboard });
      }
      const before = editor.innerHTML;
      const handled = !editor.dispatchEvent(pasteEvent);
      if (!handled || editor.innerHTML === before) {
        return { success: false, error: "Insertion could not be confirmed. Check the editor before pasting manually." };
      }
      return { success: true, method: "prosemirror-paste" };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  function renderPasteHtml(markdown) {
    const template = document.createElement("template");
    const range = template.content.ownerDocument.createRange();
    template.content.append(range.createContextualFragment(import_jira2md.default.md_to_html(markdown)));
    for (const node of [...template.content.querySelectorAll("*")].reverse()) {
      if (node.namespaceURI !== "http://www.w3.org/1999/xhtml" || discardedTags.has(node.tagName)) {
        node.remove();
      } else if (!richTextTags.has(node.tagName)) {
        node.replaceWith(...node.childNodes);
      } else {
        for (const { name, value } of [...node.attributes]) {
          if (!isPasteAttribute(node.tagName, name, value)) node.removeAttribute(name);
        }
      }
    }
    return template.innerHTML.trim();
  }
  function isPasteAttribute(tag, name, value) {
    if (tag === "OL") return name === "start" && /^-?\d+$/.test(value);
    if (tag === "CODE") return name === "class" && /^language-[\w+-]+$/.test(value);
    if (tag === "IMG" && name === "alt") return true;
    const link = tag === "A" && name === "href";
    const image = tag === "IMG" && name === "src";
    if (!link && !image) return false;
    if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,[\da-z+/]+=*$/i.test(value)) return true;
    try {
      const { protocol } = new URL(value);
      return protocol === "https:" || protocol === "http:" || link && protocol === "mailto:";
    } catch {
      return false;
    }
  }
  function insertViaTinyMCE(html) {
    if (!html) return { success: false, error: "There is no supported content to paste." };
    try {
      if (window.tinymce?.activeEditor) {
        window.tinymce.activeEditor.setContent(html);
        return { success: true, method: "tinymce" };
      }
      return { success: false, error: "TinyMCE not accessible" };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  async function handleInsertFromClipboard() {
    try {
      const markdown = await navigator.clipboard.readText();
      if (!markdown.trim()) {
        showNotification("Clipboard is empty", true);
        return { success: false };
      }
      const result = await insertToEditor(markdown);
      showNotification(result.success ? "Inserted from clipboard!" : result.error, !result.success);
      return result;
    } catch (e) {
      showNotification("Insert failed: " + e.message, true);
      return { success: false, error: e.message };
    }
  }
  var import_jira2md, richTextTags, discardedTags;
  var init_inserter = __esm({
    "src/islands/inserter.js"() {
      import_jira2md = __toESM(require_jira2md());
      init_message_bus();
      init_notification();
      richTextTags = new Set("P BR HR H1 H2 H3 H4 H5 H6 STRONG B EM I S DEL BLOCKQUOTE UL OL LI PRE CODE A IMG TABLE THEAD TBODY TFOOT TR TH TD".split(" "));
      discardedTags = new Set("SCRIPT STYLE TEMPLATE IFRAME OBJECT EMBED SVG MATH BUTTON INPUT SELECT TEXTAREA NOSCRIPT".split(" "));
    }
  });

  // src/islands/html-exporter.js
  function initHtmlExporterIsland() {
    registerHandler("exportSingleHtml", (msg) => exportSingleHtml(msg.options));
  }
  async function exportSingleHtml(options = {}) {
    const { inlineImages = true } = options;
    try {
      const contentEl = findContentElement();
      const clone = contentEl.cloneNode(true);
      const inlinedStyles = await collectStyles();
      let imageCount = 0;
      let imageFiles = [];
      if (inlineImages) {
        imageCount = await inlineImagesInClone(clone);
      } else {
        imageFiles = await localizeImagesInClone(clone);
        imageCount = imageFiles.length;
      }
      const localMedia = replaceVideosWithLocal(clone);
      replaceFileLinksWithLocal(clone, localMedia);
      for (const script of clone.querySelectorAll("script")) {
        script.remove();
      }
      const title = document.title;
      const escTitle = escapeHtml2(title);
      const escUrl = escapeHtml2(window.location.href);
      const htmlContent = [
        "<!DOCTYPE html>",
        `<html lang="${document.documentElement.lang || "en"}">`,
        "<head>",
        '  <meta charset="UTF-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
        `  <title>${escTitle}</title>`,
        '  <meta name="generator" content="Wiki\u2194Markdown Extension">',
        `  <meta name="source-url" content="${escUrl}">`,
        `  <meta name="export-date" content="${(/* @__PURE__ */ new Date()).toISOString()}">`,
        "  <style>",
        inlinedStyles,
        LIGHTBOX_STYLES,
        "  </style>",
        "</head>",
        "<body>",
        `  ${clone.outerHTML}`,
        LIGHTBOX_HTML,
        LIGHTBOX_SCRIPT,
        "</body>",
        "</html>"
      ].join("\n");
      return {
        success: true,
        html: htmlContent,
        title,
        imageCount,
        size: htmlContent.length,
        localMedia,
        // files that need to be downloaded alongside the HTML
        imageFiles
        // images to download when not inlined (empty when inlineImages=true)
      };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
  function findContentElement() {
    const selectors = [
      '[data-testid="page-content"]',
      "#main-content",
      ".wiki-content",
      '[data-testid="issue.views.field.rich-text.description"]',
      "#description-val",
      "main",
      "body"
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return document.body;
  }
  async function collectStyles() {
    const styleChunks = [];
    for (const sheet of document.styleSheets) {
      try {
        const rules3 = [...sheet.cssRules].map((r) => r.cssText).join("\n");
        styleChunks.push(rules3);
      } catch {
        if (sheet.href) {
          try {
            const resp = await fetch(sheet.href);
            if (resp.ok) styleChunks.push(await resp.text());
          } catch {
          }
        }
      }
    }
    return styleChunks.join("\n\n");
  }
  async function inlineImagesInClone(clone) {
    const imgs = clone.querySelectorAll("img");
    const urlSet = /* @__PURE__ */ new Set();
    const imgUrlMap = /* @__PURE__ */ new Map();
    for (const img of imgs) {
      let bestUrl = getHighestResSrc(img);
      if ((!bestUrl || bestUrl.startsWith("data:")) && img.getAttribute("data-src")) {
        bestUrl = img.getAttribute("data-src");
      }
      if (bestUrl && !bestUrl.startsWith("data:")) {
        urlSet.add(bestUrl);
        imgUrlMap.set(img, bestUrl);
      }
    }
    const urls = [...urlSet];
    if (urls.length === 0) return 0;
    const imageMap = await fetchPageImages(urls);
    let count = 0;
    for (const img of imgs) {
      const bestUrl = imgUrlMap.get(img);
      if (bestUrl && imageMap[bestUrl] && imageMap[bestUrl].startsWith("data:")) {
        img.setAttribute("src", imageMap[bestUrl]);
        img.removeAttribute("srcset");
        count++;
      }
    }
    return count;
  }
  async function localizeImagesInClone(clone) {
    const imgs = clone.querySelectorAll("img");
    const imageFiles = [];
    const urlSet = /* @__PURE__ */ new Set();
    const imgUrlMap = /* @__PURE__ */ new Map();
    for (const img of imgs) {
      let bestUrl = getHighestResSrc(img);
      if ((!bestUrl || bestUrl.startsWith("data:")) && img.getAttribute("data-src")) {
        bestUrl = img.getAttribute("data-src");
      }
      if (bestUrl && !bestUrl.startsWith("data:")) {
        urlSet.add(bestUrl);
        imgUrlMap.set(img, bestUrl);
      }
    }
    if (urlSet.size === 0) return imageFiles;
    const pageImages = await fetchPageImages([...urlSet].filter((url) => url.startsWith("blob:")));
    const urlToLocal = /* @__PURE__ */ new Map();
    let idx = 0;
    for (const url of urlSet) {
      const downloadUrl = url.startsWith("blob:") ? pageImages[url] : decodeHtmlEntities(url);
      if (!downloadUrl) continue;
      idx++;
      const subtype = downloadUrl.match(/^data:image\/([\w.+-]+);/)?.[1] || "png";
      const extension = subtype.replace(/^jpeg$/, "jpg").replace(/^svg\+xml$/, "svg").replace(/^x-icon$/, "ico");
      const imgName = `img${String(idx).padStart(2, "0")}.${extension}`;
      const localPath = `images/${imgName}`;
      urlToLocal.set(url, { localPath, filename: imgName });
      imageFiles.push({
        url: downloadUrl,
        localPath,
        filename: imgName,
        type: "image"
      });
    }
    for (const img of imgs) {
      const bestUrl = imgUrlMap.get(img);
      if (bestUrl && urlToLocal.has(bestUrl)) {
        img.setAttribute("src", urlToLocal.get(bestUrl).localPath);
        img.removeAttribute("srcset");
      }
    }
    return imageFiles;
  }
  function getHighestResSrc(img) {
    let bestUrl = img.getAttribute("src");
    const srcset = img.getAttribute("srcset");
    if (srcset) {
      const entries = srcset.split(",").map((entry) => {
        const parts = entry.trim().split(/\s+/);
        return { url: parts[0], multiplier: parseFloat(parts[1]) || 1 };
      });
      entries.sort((a, b) => b.multiplier - a.multiplier);
      if (entries.length > 0 && entries[0].url) {
        bestUrl = entries[0].url;
      }
    }
    if (bestUrl) {
      bestUrl = upgradeAtlassianMediaUrl(bestUrl);
    }
    return bestUrl;
  }
  function upgradeAtlassianMediaUrl(url) {
    if (!url.includes("media-cdn.atlassian.com") && !url.includes("media.atlassian.com")) {
      return url;
    }
    try {
      const parsed = new URL(url);
      parsed.searchParams.set("width", "4096");
      parsed.searchParams.set("height", "4096");
      parsed.searchParams.set("mode", "full-fit");
      return parsed.toString();
    } catch {
      return url;
    }
  }
  function replaceVideosWithLocal(clone) {
    const media = [];
    let videoIdx = 0;
    const videos = clone.querySelectorAll("video");
    for (const video of videos) {
      const src = video.getAttribute("src") || video.querySelector("source")?.getAttribute("src");
      if (!src || src.startsWith("data:")) continue;
      videoIdx++;
      const name = video.getAttribute("data-test-media-name") || video.getAttribute("data-media-name") || extractFilenameFromUrl(src) || `video_${String(videoIdx).padStart(2, "0")}.mp4`;
      const localPath = `videos/${name}`;
      const newVideo = clone.ownerDocument.createElement("video");
      newVideo.setAttribute("controls", "");
      newVideo.setAttribute("preload", "metadata");
      newVideo.setAttribute("src", localPath);
      newVideo.style.cssText = "max-width:100%;border-radius:6px;";
      if (video.getAttribute("poster")) {
        newVideo.setAttribute("poster", video.getAttribute("poster"));
      }
      video.replaceWith(newVideo);
      media.push({
        url: decodeHtmlEntities(upgradeAtlassianMediaUrl(src)),
        localPath,
        filename: name,
        type: "video"
      });
    }
    const videoCards = clone.querySelectorAll(
      '[data-testid*="media"][data-type="video"], [data-node-type="mediaSingle"]'
    );
    for (const card of videoCards) {
      const innerVideo = card.querySelector("video");
      if (innerVideo) continue;
      if (card.querySelector("img")) continue;
      const src = card.querySelector("[src]")?.getAttribute("src");
      if (!src) continue;
      videoIdx++;
      const name = card.getAttribute("data-media-name") || extractFilenameFromUrl(src) || `video_${String(videoIdx).padStart(2, "0")}.mp4`;
      const localPath = `videos/${name}`;
      const newVideo = clone.ownerDocument.createElement("video");
      newVideo.setAttribute("controls", "");
      newVideo.setAttribute("preload", "metadata");
      newVideo.setAttribute("src", localPath);
      newVideo.style.cssText = "max-width:100%;border-radius:6px;";
      card.replaceWith(newVideo);
      media.push({
        url: decodeHtmlEntities(upgradeAtlassianMediaUrl(src)),
        localPath,
        filename: name,
        type: "video"
      });
    }
    return media;
  }
  function replaceFileLinksWithLocal(clone, media) {
    const previewableExt = /\.(png|jpg|jpeg|gif|svg|webp|html|htm)$/i;
    let fileIdx = 0;
    const fileLinks = clone.querySelectorAll(
      'a[href*="media-cdn.atlassian.com"], a[href*="/wiki/download/"], a.attachment-link, a[data-attachment-id]'
    );
    for (const link of fileLinks) {
      const href = link.getAttribute("href");
      if (!href) continue;
      if (previewableExt.test(href)) continue;
      if (href.startsWith("#")) continue;
      fileIdx++;
      const name = link.getAttribute("download") || link.textContent.trim() || extractFilenameFromUrl(href) || `file_${String(fileIdx).padStart(2, "0")}`;
      const localPath = `attachments/${name}`;
      link.setAttribute("href", localPath);
      link.setAttribute("title", `Local file: ${localPath}`);
      media.push({
        url: decodeHtmlEntities(href),
        localPath,
        filename: name,
        type: "file"
      });
    }
    const inlineCards = clone.querySelectorAll(
      '[data-testid="media-inline"] a, [data-testid="inline-card-resolved-view"] a, .confluence-embedded-file a'
    );
    for (const card of inlineCards) {
      const href = card.getAttribute("href");
      if (!href || href.startsWith("#") || previewableExt.test(href)) continue;
      if (media.some((m) => m.url === decodeHtmlEntities(href))) continue;
      fileIdx++;
      const name = card.textContent.trim() || extractFilenameFromUrl(href) || `file_${String(fileIdx).padStart(2, "0")}`;
      const localPath = `attachments/${name}`;
      card.setAttribute("href", localPath);
      card.setAttribute("title", `Local file: ${localPath}`);
      media.push({
        url: decodeHtmlEntities(href),
        localPath,
        filename: name,
        type: "file"
      });
    }
  }
  function extractFilenameFromUrl(url) {
    try {
      const pathname = new URL(url).pathname;
      const parts = pathname.split("/");
      const last = parts[parts.length - 1];
      return last && last !== "cdn" ? last : "";
    } catch {
      return "";
    }
  }
  function decodeHtmlEntities(str) {
    return str.replace(/&amp;/g, "&");
  }
  function escapeHtml2(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }
  var LIGHTBOX_STYLES, LIGHTBOX_HTML, LIGHTBOX_SCRIPT;
  var init_html_exporter = __esm({
    "src/islands/html-exporter.js"() {
      init_message_bus();
      init_image_fetch();
      LIGHTBOX_STYLES = `
/* \u2500\u2500 Image Lightbox \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
body img {
  cursor: zoom-in;
  transition: opacity 0.15s;
}
body img:hover {
  opacity: 0.85;
}
.wm-lightbox-overlay {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 999999;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  justify-content: center;
  align-items: center;
  cursor: zoom-out;
  animation: wm-lb-fadein 0.2s ease;
}
.wm-lightbox-overlay.active {
  display: flex;
}
.wm-lightbox-overlay img {
  max-width: 92vw;
  max-height: 90vh;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5);
  cursor: default;
  animation: wm-lb-zoomin 0.25s ease;
}
.wm-lightbox-close {
  position: fixed;
  top: 16px;
  right: 20px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: rgba(255,255,255,0.15);
  color: white;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
  z-index: 1000000;
}
.wm-lightbox-close:hover {
  background: rgba(255,255,255,0.3);
}
.wm-lightbox-info {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  color: rgba(255,255,255,0.7);
  font-size: 12px;
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  background: rgba(0,0,0,0.5);
  padding: 4px 12px;
  border-radius: 4px;
  pointer-events: none;
}
@keyframes wm-lb-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes wm-lb-zoomin {
  from { transform: scale(0.85); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
`;
      LIGHTBOX_HTML = `
<div class="wm-lightbox-overlay" id="wmLightbox">
  <button class="wm-lightbox-close" id="wmLightboxClose" title="Close (Esc)">&times;</button>
  <img id="wmLightboxImg" src="" alt="">
  <div class="wm-lightbox-info" id="wmLightboxInfo"></div>
</div>
`;
      LIGHTBOX_SCRIPT = `
<script>
(function() {
  var overlay = document.getElementById('wmLightbox');
  var lbImg = document.getElementById('wmLightboxImg');
  var lbInfo = document.getElementById('wmLightboxInfo');
  var closeBtn = document.getElementById('wmLightboxClose');
  if (!overlay) return;

  // Click any image to open lightbox
  document.addEventListener('click', function(e) {
    var img = e.target.closest('img');
    if (!img || img.id === 'wmLightboxImg') return;
    if (overlay.classList.contains('active')) return;

    var src = img.src;
    var alt = img.alt || img.getAttribute('data-test-media-name') || '';
    var natW = img.naturalWidth;
    var natH = img.naturalHeight;

    lbImg.src = src;
    lbImg.alt = alt;
    lbInfo.textContent = alt + (natW ? ' (' + natW + ' x ' + natH + ')' : '');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  });

  // Close on overlay click
  overlay.addEventListener('click', function(e) {
    if (e.target === lbImg) return; // don't close when clicking the zoomed image
    closeLightbox();
  });

  // Close button
  closeBtn.addEventListener('click', closeLightbox);

  // Esc key
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && overlay.classList.contains('active')) {
      closeLightbox();
    }
  });

  function closeLightbox() {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    lbImg.src = '';
  }
})();
<\/script>
`;
    }
  });

  // node_modules/turndown/lib/turndown.browser.es.js
  function extend(destination) {
    for (var i = 1; i < arguments.length; i++) {
      var source = arguments[i];
      for (var key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key)) destination[key] = source[key];
      }
    }
    return destination;
  }
  function repeat(character, count) {
    return Array(count + 1).join(character);
  }
  function trimLeadingNewlines(string) {
    return string.replace(/^\n*/, "");
  }
  function trimTrailingNewlines(string) {
    var indexEnd = string.length;
    while (indexEnd > 0 && string[indexEnd - 1] === "\n") indexEnd--;
    return string.substring(0, indexEnd);
  }
  function trimNewlines(string) {
    return trimTrailingNewlines(trimLeadingNewlines(string));
  }
  function isBlock(node) {
    return is(node, blockElements);
  }
  function isVoid(node) {
    return is(node, voidElements);
  }
  function hasVoid(node) {
    return has(node, voidElements);
  }
  function isMeaningfulWhenBlank(node) {
    return is(node, meaningfulWhenBlankElements);
  }
  function hasMeaningfulWhenBlank(node) {
    return has(node, meaningfulWhenBlankElements);
  }
  function is(node, tagNames) {
    return tagNames.indexOf(node.nodeName) >= 0;
  }
  function has(node, tagNames) {
    return node.getElementsByTagName && tagNames.some(function(tagName) {
      return node.getElementsByTagName(tagName).length;
    });
  }
  function escapeMarkdown(string) {
    return markdownEscapes.reduce(function(accumulator, escape) {
      return accumulator.replace(escape[0], escape[1]);
    }, string);
  }
  function cleanAttribute(attribute) {
    return attribute ? attribute.replace(/(\n+\s*)+/g, "\n") : "";
  }
  function escapeLinkDestination(destination) {
    var escaped = destination.replace(/([<>()])/g, "\\$1");
    return escaped.indexOf(" ") >= 0 ? "<" + escaped + ">" : escaped;
  }
  function escapeLinkTitle(title) {
    return title.replace(/"/g, '\\"');
  }
  function Rules(options) {
    this.options = options;
    this._keep = [];
    this._remove = [];
    this.blankRule = {
      replacement: options.blankReplacement
    };
    this.keepReplacement = options.keepReplacement;
    this.defaultRule = {
      replacement: options.defaultReplacement
    };
    this.array = [];
    for (var key in options.rules) this.array.push(options.rules[key]);
  }
  function findRule(rules3, node, options) {
    for (var i = 0; i < rules3.length; i++) {
      var rule = rules3[i];
      if (filterValue(rule, node, options)) return rule;
    }
    return void 0;
  }
  function filterValue(rule, node, options) {
    var filter = rule.filter;
    if (typeof filter === "string") {
      if (filter === node.nodeName.toLowerCase()) return true;
    } else if (Array.isArray(filter)) {
      if (filter.indexOf(node.nodeName.toLowerCase()) > -1) return true;
    } else if (typeof filter === "function") {
      if (filter.call(rule, node, options)) return true;
    } else {
      throw new TypeError("`filter` needs to be a string, array, or function");
    }
  }
  function collapseWhitespace(options) {
    var element = options.element;
    var isBlock2 = options.isBlock;
    var isVoid2 = options.isVoid;
    var isPre = options.isPre || function(node2) {
      return node2.nodeName === "PRE";
    };
    if (!element.firstChild || isPre(element)) return;
    var prevText = null;
    var keepLeadingWs = false;
    var prev = null;
    var node = next(prev, element, isPre);
    while (node !== element) {
      if (node.nodeType === 3 || node.nodeType === 4) {
        var text = node.data.replace(/[ \r\n\t]+/g, " ");
        if ((!prevText || / $/.test(prevText.data)) && !keepLeadingWs && text[0] === " ") {
          text = text.substr(1);
        }
        if (!text) {
          node = remove(node);
          continue;
        }
        node.data = text;
        prevText = node;
      } else if (node.nodeType === 1) {
        if (isBlock2(node) || node.nodeName === "BR") {
          if (prevText) {
            prevText.data = prevText.data.replace(/ $/, "");
          }
          prevText = null;
          keepLeadingWs = false;
        } else if (isVoid2(node) || isPre(node)) {
          prevText = null;
          keepLeadingWs = true;
        } else if (prevText) {
          keepLeadingWs = false;
        }
      } else {
        node = remove(node);
        continue;
      }
      var nextNode = next(prev, node, isPre);
      prev = node;
      node = nextNode;
    }
    if (prevText) {
      prevText.data = prevText.data.replace(/ $/, "");
      if (!prevText.data) {
        remove(prevText);
      }
    }
  }
  function remove(node) {
    var next2 = node.nextSibling || node.parentNode;
    node.parentNode.removeChild(node);
    return next2;
  }
  function next(prev, current, isPre) {
    if (prev && prev.parentNode === current || isPre(current)) {
      return current.nextSibling || current.parentNode;
    }
    return current.firstChild || current.nextSibling || current.parentNode;
  }
  function canParseHTMLNatively() {
    var Parser = root.DOMParser;
    var canParse = false;
    try {
      if (new Parser().parseFromString("", "text/html")) {
        canParse = true;
      }
    } catch (e) {
    }
    return canParse;
  }
  function createHTMLParser() {
    var Parser = function() {
    };
    {
      if (shouldUseActiveX()) {
        Parser.prototype.parseFromString = function(string) {
          var doc = new window.ActiveXObject("htmlfile");
          doc.designMode = "on";
          doc.open();
          doc.write(string);
          doc.close();
          return doc;
        };
      } else {
        Parser.prototype.parseFromString = function(string) {
          var doc = document.implementation.createHTMLDocument("");
          doc.open();
          doc.write(string);
          doc.close();
          return doc;
        };
      }
    }
    return Parser;
  }
  function shouldUseActiveX() {
    var useActiveX = false;
    try {
      document.implementation.createHTMLDocument("").open();
    } catch (e) {
      if (root.ActiveXObject) useActiveX = true;
    }
    return useActiveX;
  }
  function RootNode(input, options) {
    var root2;
    if (typeof input === "string") {
      var doc = htmlParser().parseFromString(
        // DOM parsers arrange elements in the <head> and <body>.
        // Wrapping in a custom element ensures elements are reliably arranged in
        // a single element.
        '<x-turndown id="turndown-root">' + input + "</x-turndown>",
        "text/html"
      );
      root2 = doc.getElementById("turndown-root");
    } else {
      root2 = input.cloneNode(true);
    }
    collapseWhitespace({
      element: root2,
      isBlock,
      isVoid,
      isPre: options.preformattedCode ? isPreOrCode : null
    });
    return root2;
  }
  function htmlParser() {
    _htmlParser = _htmlParser || new HTMLParser();
    return _htmlParser;
  }
  function isPreOrCode(node) {
    return node.nodeName === "PRE" || node.nodeName === "CODE";
  }
  function Node(node, options) {
    node.isBlock = isBlock(node);
    node.isCode = node.nodeName === "CODE" || node.parentNode.isCode;
    node.isBlank = isBlank(node);
    node.flankingWhitespace = flankingWhitespace(node, options);
    return node;
  }
  function isBlank(node) {
    return !isVoid(node) && !isMeaningfulWhenBlank(node) && /^\s*$/i.test(node.textContent) && !hasVoid(node) && !hasMeaningfulWhenBlank(node);
  }
  function flankingWhitespace(node, options) {
    if (node.isBlock || options.preformattedCode && node.isCode) {
      return {
        leading: "",
        trailing: ""
      };
    }
    var edges = edgeWhitespace(node.textContent);
    if (edges.leadingAscii && isFlankedByWhitespace("left", node, options)) {
      edges.leading = edges.leadingNonAscii;
    }
    if (edges.trailingAscii && isFlankedByWhitespace("right", node, options)) {
      edges.trailing = edges.trailingNonAscii;
    }
    return {
      leading: edges.leading,
      trailing: edges.trailing
    };
  }
  function edgeWhitespace(string) {
    var m = string.match(/^(([ \t\r\n]*)(\s*))(?:(?=\S)[\s\S]*\S)?((\s*?)([ \t\r\n]*))$/);
    return {
      leading: m[1],
      // whole string for whitespace-only strings
      leadingAscii: m[2],
      leadingNonAscii: m[3],
      trailing: m[4],
      // empty for whitespace-only strings
      trailingNonAscii: m[5],
      trailingAscii: m[6]
    };
  }
  function isFlankedByWhitespace(side, node, options) {
    var sibling;
    var regExp;
    var isFlanked;
    if (side === "left") {
      sibling = node.previousSibling;
      regExp = / $/;
    } else {
      sibling = node.nextSibling;
      regExp = /^ /;
    }
    if (sibling) {
      if (sibling.nodeType === 3) {
        isFlanked = regExp.test(sibling.nodeValue);
      } else if (options.preformattedCode && sibling.nodeName === "CODE") {
        isFlanked = false;
      } else if (sibling.nodeType === 1 && !isBlock(sibling)) {
        isFlanked = regExp.test(sibling.textContent);
      }
    }
    return isFlanked;
  }
  function TurndownService(options) {
    if (!(this instanceof TurndownService)) return new TurndownService(options);
    var defaults = {
      rules,
      headingStyle: "setext",
      hr: "* * *",
      bulletListMarker: "*",
      codeBlockStyle: "indented",
      fence: "```",
      emDelimiter: "_",
      strongDelimiter: "**",
      linkStyle: "inlined",
      linkReferenceStyle: "full",
      br: "  ",
      preformattedCode: false,
      blankReplacement: function(content, node) {
        return node.isBlock ? "\n\n" : "";
      },
      keepReplacement: function(content, node) {
        return node.isBlock ? "\n\n" + node.outerHTML + "\n\n" : node.outerHTML;
      },
      defaultReplacement: function(content, node) {
        return node.isBlock ? "\n\n" + content + "\n\n" : content;
      }
    };
    this.options = extend({}, defaults, options);
    this.rules = new Rules(this.options);
  }
  function process(parentNode) {
    var self = this;
    return reduce.call(parentNode.childNodes, function(output, node) {
      node = new Node(node, self.options);
      var replacement = "";
      if (node.nodeType === 3) {
        replacement = node.isCode ? node.nodeValue : self.escape(node.nodeValue);
      } else if (node.nodeType === 1) {
        replacement = replacementForNode.call(self, node);
      }
      join(output, replacement);
      return output;
    }, []);
  }
  function postProcess(output) {
    var self = this;
    this.rules.forEach(function(rule) {
      if (typeof rule.append === "function") {
        join(output, rule.append(self.options));
      }
    });
    return output.join("").replace(/^[\t\r\n]+/, "").replace(/[\t\r\n\s]+$/, "");
  }
  function replacementForNode(node) {
    var rule = this.rules.forNode(node);
    var content = process.call(this, node).join("");
    var whitespace = node.flankingWhitespace;
    if (whitespace.leading || whitespace.trailing) content = content.trim();
    return whitespace.leading + rule.replacement(content, node, this.options) + whitespace.trailing;
  }
  function join(output, replacement) {
    var tail = output.pop() || "";
    var s1 = trimTrailingNewlines(tail);
    var s2 = trimLeadingNewlines(replacement);
    var nls = Math.max(tail.length - s1.length, replacement.length - s2.length);
    var separator = "\n\n".substring(0, nls);
    if (s1) output.push(s1);
    if (separator) output.push(separator);
    if (s2) output.push(s2);
  }
  function canConvert(input) {
    return input != null && (typeof input === "string" || input.nodeType && (input.nodeType === 1 || input.nodeType === 9 || input.nodeType === 11));
  }
  var blockElements, voidElements, meaningfulWhenBlankElements, markdownEscapes, rules, root, HTMLParser, _htmlParser, reduce;
  var init_turndown_browser_es = __esm({
    "node_modules/turndown/lib/turndown.browser.es.js"() {
      blockElements = ["ADDRESS", "ARTICLE", "ASIDE", "AUDIO", "BLOCKQUOTE", "BODY", "CANVAS", "CENTER", "DD", "DIR", "DIV", "DL", "DT", "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "FRAMESET", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HGROUP", "HR", "HTML", "ISINDEX", "LI", "MAIN", "MENU", "NAV", "NOFRAMES", "NOSCRIPT", "OL", "OUTPUT", "P", "PRE", "SECTION", "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL"];
      voidElements = ["AREA", "BASE", "BR", "COL", "COMMAND", "EMBED", "HR", "IMG", "INPUT", "KEYGEN", "LINK", "META", "PARAM", "SOURCE", "TRACK", "WBR"];
      meaningfulWhenBlankElements = ["A", "TABLE", "THEAD", "TBODY", "TFOOT", "TH", "TD", "IFRAME", "SCRIPT", "AUDIO", "VIDEO"];
      markdownEscapes = [[/\\/g, "\\\\"], [/\*/g, "\\*"], [/^-/g, "\\-"], [/^\+ /g, "\\+ "], [/^(=+)/g, "\\$1"], [/^(#{1,6}) /g, "\\$1 "], [/`/g, "\\`"], [/^~~~/g, "\\~~~"], [/\[/g, "\\["], [/\]/g, "\\]"], [/^>/g, "\\>"], [/_/g, "\\_"], [/^(\d+)\. /g, "$1\\. "]];
      rules = {};
      rules.paragraph = {
        filter: "p",
        replacement: function(content) {
          return "\n\n" + content + "\n\n";
        }
      };
      rules.lineBreak = {
        filter: "br",
        replacement: function(content, node, options) {
          return options.br + "\n";
        }
      };
      rules.heading = {
        filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
        replacement: function(content, node, options) {
          var hLevel = Number(node.nodeName.charAt(1));
          if (options.headingStyle === "setext" && hLevel < 3) {
            var underline = repeat(hLevel === 1 ? "=" : "-", content.length);
            return "\n\n" + content + "\n" + underline + "\n\n";
          } else {
            return "\n\n" + repeat("#", hLevel) + " " + content + "\n\n";
          }
        }
      };
      rules.blockquote = {
        filter: "blockquote",
        replacement: function(content) {
          content = trimNewlines(content).replace(/^/gm, "> ");
          return "\n\n" + content + "\n\n";
        }
      };
      rules.list = {
        filter: ["ul", "ol"],
        replacement: function(content, node) {
          var parent = node.parentNode;
          if (parent.nodeName === "LI" && parent.lastElementChild === node) {
            return "\n" + content;
          } else {
            return "\n\n" + content + "\n\n";
          }
        }
      };
      rules.listItem = {
        filter: "li",
        replacement: function(content, node, options) {
          var prefix = options.bulletListMarker + "   ";
          var parent = node.parentNode;
          if (parent.nodeName === "OL") {
            var start = parent.getAttribute("start");
            var index = Array.prototype.indexOf.call(parent.children, node);
            prefix = (start ? Number(start) + index : index + 1) + ".  ";
          }
          var isParagraph = /\n$/.test(content);
          content = trimNewlines(content) + (isParagraph ? "\n" : "");
          content = content.replace(/\n/gm, "\n" + " ".repeat(prefix.length));
          return prefix + content + (node.nextSibling ? "\n" : "");
        }
      };
      rules.indentedCodeBlock = {
        filter: function(node, options) {
          return options.codeBlockStyle === "indented" && node.nodeName === "PRE" && node.firstChild && node.firstChild.nodeName === "CODE";
        },
        replacement: function(content, node, options) {
          return "\n\n    " + node.firstChild.textContent.replace(/\n/g, "\n    ") + "\n\n";
        }
      };
      rules.fencedCodeBlock = {
        filter: function(node, options) {
          return options.codeBlockStyle === "fenced" && node.nodeName === "PRE" && node.firstChild && node.firstChild.nodeName === "CODE";
        },
        replacement: function(content, node, options) {
          var className = node.firstChild.getAttribute("class") || "";
          var language = (className.match(/language-(\S+)/) || [null, ""])[1];
          var code = node.firstChild.textContent;
          var fenceChar = options.fence.charAt(0);
          var fenceSize = 3;
          var fenceInCodeRegex = new RegExp("^" + fenceChar + "{3,}", "gm");
          var match;
          while (match = fenceInCodeRegex.exec(code)) {
            if (match[0].length >= fenceSize) {
              fenceSize = match[0].length + 1;
            }
          }
          var fence = repeat(fenceChar, fenceSize);
          return "\n\n" + fence + language + "\n" + code.replace(/\n$/, "") + "\n" + fence + "\n\n";
        }
      };
      rules.horizontalRule = {
        filter: "hr",
        replacement: function(content, node, options) {
          return "\n\n" + options.hr + "\n\n";
        }
      };
      rules.inlineLink = {
        filter: function(node, options) {
          return options.linkStyle === "inlined" && node.nodeName === "A" && node.getAttribute("href");
        },
        replacement: function(content, node) {
          var href = escapeLinkDestination(node.getAttribute("href"));
          var title = escapeLinkTitle(cleanAttribute(node.getAttribute("title")));
          var titlePart = title ? ' "' + title + '"' : "";
          return "[" + content + "](" + href + titlePart + ")";
        }
      };
      rules.referenceLink = {
        filter: function(node, options) {
          return options.linkStyle === "referenced" && node.nodeName === "A" && node.getAttribute("href");
        },
        replacement: function(content, node, options) {
          var href = escapeLinkDestination(node.getAttribute("href"));
          var title = cleanAttribute(node.getAttribute("title"));
          if (title) title = ' "' + escapeLinkTitle(title) + '"';
          var replacement;
          var reference;
          switch (options.linkReferenceStyle) {
            case "collapsed":
              replacement = "[" + content + "][]";
              reference = "[" + content + "]: " + href + title;
              break;
            case "shortcut":
              replacement = "[" + content + "]";
              reference = "[" + content + "]: " + href + title;
              break;
            default:
              var id = this.references.length + 1;
              replacement = "[" + content + "][" + id + "]";
              reference = "[" + id + "]: " + href + title;
          }
          this.references.push(reference);
          return replacement;
        },
        references: [],
        append: function(options) {
          var references = "";
          if (this.references.length) {
            references = "\n\n" + this.references.join("\n") + "\n\n";
            this.references = [];
          }
          return references;
        }
      };
      rules.emphasis = {
        filter: ["em", "i"],
        replacement: function(content, node, options) {
          if (!content.trim()) return "";
          return options.emDelimiter + content + options.emDelimiter;
        }
      };
      rules.strong = {
        filter: ["strong", "b"],
        replacement: function(content, node, options) {
          if (!content.trim()) return "";
          return options.strongDelimiter + content + options.strongDelimiter;
        }
      };
      rules.code = {
        filter: function(node) {
          var hasSiblings = node.previousSibling || node.nextSibling;
          var isCodeBlock = node.parentNode.nodeName === "PRE" && !hasSiblings;
          return node.nodeName === "CODE" && !isCodeBlock;
        },
        replacement: function(content) {
          if (!content) return "";
          content = content.replace(/\r?\n|\r/g, " ");
          var extraSpace = /^`|^ .*?[^ ].* $|`$/.test(content) ? " " : "";
          var delimiter = "`";
          var matches = content.match(/`+/gm) || [];
          while (matches.indexOf(delimiter) !== -1) delimiter = delimiter + "`";
          return delimiter + extraSpace + content + extraSpace + delimiter;
        }
      };
      rules.image = {
        filter: "img",
        replacement: function(content, node) {
          var alt = escapeMarkdown(cleanAttribute(node.getAttribute("alt")));
          var src = escapeLinkDestination(node.getAttribute("src") || "");
          var title = cleanAttribute(node.getAttribute("title"));
          var titlePart = title ? ' "' + escapeLinkTitle(title) + '"' : "";
          return src ? "![" + alt + "](" + src + titlePart + ")" : "";
        }
      };
      Rules.prototype = {
        add: function(key, rule) {
          this.array.unshift(rule);
        },
        keep: function(filter) {
          this._keep.unshift({
            filter,
            replacement: this.keepReplacement
          });
        },
        remove: function(filter) {
          this._remove.unshift({
            filter,
            replacement: function() {
              return "";
            }
          });
        },
        forNode: function(node) {
          if (node.isBlank) return this.blankRule;
          var rule;
          if (rule = findRule(this.array, node, this.options)) return rule;
          if (rule = findRule(this._keep, node, this.options)) return rule;
          if (rule = findRule(this._remove, node, this.options)) return rule;
          return this.defaultRule;
        },
        forEach: function(fn) {
          for (var i = 0; i < this.array.length; i++) fn(this.array[i], i);
        }
      };
      root = typeof window !== "undefined" ? window : {};
      HTMLParser = canParseHTMLNatively() ? root.DOMParser : createHTMLParser();
      reduce = Array.prototype.reduce;
      TurndownService.prototype = {
        /**
         * The entry point for converting a string or DOM node to Markdown
         * @public
         * @param {String|HTMLElement} input The string or DOM node to convert
         * @returns A Markdown representation of the input
         * @type String
         */
        turndown: function(input) {
          if (!canConvert(input)) {
            throw new TypeError(input + " is not a string, or an element/document/fragment node.");
          }
          if (input === "") return "";
          var output = process.call(this, new RootNode(input, this.options));
          return postProcess.call(this, output);
        },
        /**
         * Add one or more plugins
         * @public
         * @param {Function|Array} plugin The plugin or array of plugins to add
         * @returns The Turndown instance for chaining
         * @type Object
         */
        use: function(plugin) {
          if (Array.isArray(plugin)) {
            for (var i = 0; i < plugin.length; i++) this.use(plugin[i]);
          } else if (typeof plugin === "function") {
            plugin(this);
          } else {
            throw new TypeError("plugin must be a Function or an Array of Functions");
          }
          return this;
        },
        /**
         * Adds a rule
         * @public
         * @param {String} key The unique key of the rule
         * @param {Object} rule The rule
         * @returns The Turndown instance for chaining
         * @type Object
         */
        addRule: function(key, rule) {
          this.rules.add(key, rule);
          return this;
        },
        /**
         * Keep a node (as HTML) that matches the filter
         * @public
         * @param {String|Array|Function} filter The unique key of the rule
         * @returns The Turndown instance for chaining
         * @type Object
         */
        keep: function(filter) {
          this.rules.keep(filter);
          return this;
        },
        /**
         * Remove a node that matches the filter
         * @public
         * @param {String|Array|Function} filter The unique key of the rule
         * @returns The Turndown instance for chaining
         * @type Object
         */
        remove: function(filter) {
          this.rules.remove(filter);
          return this;
        },
        /**
         * Escapes Markdown syntax
         * @public
         * @param {String} string The string to escape
         * @returns A string with Markdown syntax escaped
         * @type String
         */
        escape: function(string) {
          return escapeMarkdown(string);
        }
      };
    }
  });

  // node_modules/@truto/turndown-plugin-gfm/lib/index.js
  function highlightedCodeBlock(turndownService) {
    turndownService.addRule("highlightedCodeBlock", {
      filter: function(node) {
        var firstChild = node.firstChild;
        return node.nodeName === "DIV" && highlightRegExp.test(node.className) && firstChild && firstChild.nodeName === "PRE";
      },
      replacement: function(content, node, options) {
        var className = node.className || "";
        var language = (className.match(highlightRegExp) || [null, ""])[1];
        return "\n\n" + options.fence + language + "\n" + node.firstChild.textContent + "\n" + options.fence + "\n\n";
      }
    });
  }
  function strikethrough(turndownService) {
    turndownService.addRule("strikethrough", {
      filter: ["del", "s", "strike"],
      replacement: function(content) {
        return "~~" + content + "~~";
      }
    });
  }
  function cleanCellContent(content) {
    if (!content) return "   ";
    let cleaned = content.trim().replace(/\s+/g, " ").replace(/\|/g, "\\|").replace(/\\/g, "\\\\").replace(/\n+/g, " ").replace(/\r+/g, " ");
    if (!cleaned || cleaned.match(/^\s*$/)) {
      return "   ";
    }
    if (cleaned.length < 3) {
      cleaned += " ".repeat(3 - cleaned.length);
    }
    return cleaned;
  }
  function cell(content, node, index) {
    if (index === null && node && node.parentNode) {
      index = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
    }
    if (index === null) index = 0;
    var prefix = " ";
    if (index === 0) prefix = "| ";
    let cellContent = cleanCellContent(content);
    let colspan = 1;
    if (node && node.getAttribute) {
      colspan = parseInt(node.getAttribute("colspan") || "1", 10);
      if (isNaN(colspan) || colspan < 1) colspan = 1;
    }
    let result = prefix + cellContent + " |";
    for (let i = 1; i < colspan; i++) {
      result += "   |";
    }
    return result;
  }
  function isHeadingRow(tr) {
    if (!tr || !tr.parentNode) return false;
    var parentNode = tr.parentNode;
    if (parentNode.nodeName === "THEAD") return true;
    if (parentNode.firstChild === tr && (parentNode.nodeName === "TABLE" || parentNode.nodeName === "TBODY")) {
      var cellNodes = Array.prototype.filter.call(tr.childNodes, function(n) {
        return n.nodeType === 1;
      });
      if (cellNodes.length === 0) return false;
      return Array.prototype.every.call(cellNodes, function(n) {
        return n.nodeName === "TH";
      });
    }
    return false;
  }
  function getTableColCount(table) {
    if (!table || !table.rows) return 0;
    let maxCols = 0;
    for (let i = 0; i < table.rows.length; i++) {
      const row = table.rows[i];
      if (!row || !row.childNodes) continue;
      let colCount = 0;
      for (let j = 0; j < row.childNodes.length; j++) {
        const cell2 = row.childNodes[j];
        if (cell2.nodeType === 1 && (cell2.nodeName === "TD" || cell2.nodeName === "TH")) {
          const colspan = parseInt(cell2.getAttribute("colspan") || "1", 10);
          colCount += isNaN(colspan) ? 1 : Math.max(1, colspan);
        }
      }
      if (colCount > maxCols) maxCols = colCount;
    }
    return maxCols;
  }
  function shouldSkipTable(table) {
    if (!table) return true;
    if (!table.rows || table.rows.length === 0) return true;
    let contentCells = 0;
    let totalCells = 0;
    for (let i = 0; i < table.rows.length; i++) {
      const row = table.rows[i];
      if (!row || !row.childNodes) continue;
      for (let j = 0; j < row.childNodes.length; j++) {
        const cell2 = row.childNodes[j];
        if (cell2.nodeType === 1 && (cell2.nodeName === "TD" || cell2.nodeName === "TH")) {
          totalCells++;
          if (cell2.textContent && cell2.textContent.trim()) {
            contentCells++;
          }
        }
      }
    }
    if (totalCells === 0) return true;
    if (totalCells === 1 && contentCells === 0) return true;
    return false;
  }
  function tables(turndownService) {
    for (var key in rules2) {
      turndownService.addRule(key, rules2[key]);
    }
  }
  function taskListItems(turndownService) {
    turndownService.addRule("taskListItems", {
      filter: function(node) {
        return node.type === "checkbox" && node.parentNode.nodeName === "LI";
      },
      replacement: function(content, node) {
        return (node.checked ? "[x]" : "[ ]") + " ";
      }
    });
  }
  function gfm(turndownService) {
    turndownService.use([
      highlightedCodeBlock,
      strikethrough,
      tables,
      taskListItems
    ]);
  }
  var highlightRegExp, rules2;
  var init_lib = __esm({
    "node_modules/@truto/turndown-plugin-gfm/lib/index.js"() {
      highlightRegExp = /highlight-(?:(?:text|source)-)?([a-z0-9]+)/;
      rules2 = {};
      rules2.tableCell = {
        filter: ["th", "td"],
        replacement: function(content, node) {
          return cell(content, node, null);
        }
      };
      rules2.tableRow = {
        filter: "tr",
        replacement: function(content, node) {
          if (!content || !content.trim()) return "";
          var borderCells = "";
          if (isHeadingRow(node)) {
            const table = node.closest("table");
            if (table) {
              const colCount = getTableColCount(table);
              if (colCount > 0) {
                for (var i = 0; i < colCount; i++) {
                  const prefix = i === 0 ? "| " : " ";
                  borderCells += prefix + "--- |";
                }
              }
            }
          }
          return "\n" + content + (borderCells ? "\n" + borderCells : "");
        }
      };
      rules2.table = {
        filter: "table",
        replacement: function(content, node) {
          if (shouldSkipTable(node)) {
            return "";
          }
          content = content.replace(/\n+/g, "\n").trim();
          if (!content) return "";
          const lines = content.split("\n").filter((line) => line.trim());
          if (lines.length === 0) return "";
          const hasHeaderSeparator = lines.length >= 2 && /\|\s*-+/.test(lines[1]);
          let result = lines.join("\n");
          if (!hasHeaderSeparator && lines.length >= 1) {
            const firstLine = lines[0];
            const colCount = (firstLine.match(/\|/g) || []).length - 1;
            if (colCount > 0) {
              let separator = "|";
              for (let i = 0; i < colCount; i++) {
                separator += " --- |";
              }
              const resultLines = [lines[0], separator, ...lines.slice(1)];
              result = resultLines.join("\n");
            }
          }
          return "\n\n" + result + "\n\n";
        }
      };
      rules2.tableSection = {
        filter: ["thead", "tbody", "tfoot"],
        replacement: function(content) {
          return content;
        }
      };
      rules2.tableCaption = {
        filter: ["caption"],
        replacement: function() {
          return "";
        }
      };
      rules2.tableColgroup = {
        filter: ["colgroup", "col"],
        replacement: function() {
          return "";
        }
      };
    }
  });

  // src/converter/plugins/confluence-panels.js
  function confluencePanelsPlugin(turndownService) {
    turndownService.addRule("confluencePanel", {
      filter(node) {
        if (node.nodeName !== "DIV") return false;
        const cl = node.classList;
        return cl.contains("confluence-information-macro") || cl.contains("panel") || cl.contains("confluence-information-macro-information") || cl.contains("confluence-information-macro-warning") || cl.contains("confluence-information-macro-note") || cl.contains("confluence-information-macro-tip");
      },
      replacement(content, node) {
        const macroName = node.dataset?.macroName || node.getAttribute("data-macro-name") || detectPanelType(node);
        const label = macroName.toUpperCase();
        const body = content.trim().replace(/\n/g, "\n> ");
        return `
> **${label}:** ${body}

`;
      }
    });
  }
  function detectPanelType(node) {
    const cl = node.classList;
    if (cl.contains("confluence-information-macro-warning")) return "warning";
    if (cl.contains("confluence-information-macro-note")) return "note";
    if (cl.contains("confluence-information-macro-tip")) return "tip";
    return "info";
  }
  var init_confluence_panels = __esm({
    "src/converter/plugins/confluence-panels.js"() {
    }
  });

  // src/converter/plugins/confluence-code.js
  function confluenceCodePlugin(turndownService) {
    turndownService.addRule("confluenceCodePanel", {
      filter(node) {
        return node.nodeName === "DIV" && node.classList.contains("code") && node.classList.contains("panel");
      },
      replacement(_content, node) {
        const paramStr = node.querySelector(".code")?.dataset?.syntaxhighlighterParams || "";
        const lang = extractLang(paramStr);
        const codeEl = node.querySelector("pre");
        const code = codeEl ? codeEl.textContent : _content.trim();
        return `
\`\`\`${lang}
${code}
\`\`\`
`;
      }
    });
    turndownService.addRule("confluenceCloudCodeBlock", {
      filter(node) {
        return node.nodeName === "DIV" && (node.getAttribute("data-node-type") === "codeBlock" || node.classList.contains("code-block"));
      },
      replacement(_content, node) {
        const lang = node.getAttribute("data-language") || node.dataset?.language || "";
        const code = extractCodeText(node);
        return `
\`\`\`${lang}
${code}
\`\`\`
`;
      }
    });
    turndownService.addRule("confluenceCodeMacroTable", {
      filter(node) {
        if (node.nodeName !== "TABLE") return false;
        return node.getAttribute("data-macro-name") === "code" || node.classList.contains("wysiwyg-macro") && node.querySelector("pre");
      },
      replacement(_content, node) {
        const paramStr = node.getAttribute("data-macro-parameters") || node.getAttribute("data-syntaxhighlighter-params") || "";
        const lang = extractLang(paramStr);
        const pre = node.querySelector("pre");
        const code = pre ? pre.textContent : _content.trim();
        return `
\`\`\`${lang}
${code}
\`\`\`
`;
      }
    });
    turndownService.addRule("confluencePreBlock", {
      filter(node) {
        if (node.nodeName !== "PRE") return false;
        return !!(node.getAttribute("data-syntaxhighlighter-params") || node.className.match(/syntaxhighlighter/) || // Confluence Cloud: <pre> inside codeBlock wrapper (already handled by rule 2,
        // but catch standalone ones)
        node.parentElement?.getAttribute("data-node-type") === "codeBlock");
      },
      replacement(_content, node) {
        if (node.parentElement?.getAttribute("data-node-type") === "codeBlock") {
          return false;
        }
        const paramStr = node.getAttribute("data-syntaxhighlighter-params") || "";
        const lang = extractLang(paramStr);
        const code = node.textContent;
        return `
\`\`\`${lang}
${code}
\`\`\`
`;
      }
    });
    turndownService.addRule("preCodeWithSpans", {
      filter(node) {
        if (node.nodeName !== "PRE") return false;
        const code = node.querySelector("code");
        if (!code) return false;
        return code.children.length > 0;
      },
      replacement(_content, node) {
        const codeEl = node.querySelector("code");
        const lang = extractLangFromClass(codeEl.className) || extractLangFromClass(node.className) || "";
        const code = extractCodeText(node);
        return `
\`\`\`${lang}
${code}
\`\`\`
`;
      }
    });
  }
  function extractLang(paramStr) {
    const match = paramStr.match(/brush:\s*(\w+)/);
    return match ? normalizeLanguage(match[1]) : "";
  }
  function extractLangFromClass(className) {
    if (!className) return "";
    const match = className.match(/(?:language|lang|brush)-(\w+)/);
    return match ? normalizeLanguage(match[1]) : "";
  }
  function normalizeLanguage(lang) {
    const aliases = {
      js: "javascript",
      ts: "typescript",
      py: "python",
      rb: "ruby",
      sh: "bash",
      shell: "bash",
      yml: "yaml"
    };
    return aliases[lang.toLowerCase()] || lang.toLowerCase();
  }
  function extractCodeText(node) {
    const codeEl = node.querySelector("code") || node.querySelector("pre") || node;
    if (codeEl.children.length > 0) {
      let text = "";
      for (const child of codeEl.childNodes) {
        if (child.nodeType === 3) {
          text += child.textContent;
        } else if (child.nodeName === "BR") {
          text += "\n";
        } else if (child.nodeName === "SPAN" || child.nodeName === "DIV") {
          text += child.textContent;
          if (child.nodeName === "DIV") {
            text += "\n";
          }
        } else {
          text += child.textContent;
        }
      }
      return text.replace(/\n$/, "");
    }
    return codeEl.textContent;
  }
  var init_confluence_code = __esm({
    "src/converter/plugins/confluence-code.js"() {
    }
  });

  // src/converter/plugins/confluence-tables.js
  function confluenceTablesPlugin(turndownService) {
    turndownService.addRule("confluenceTable", {
      filter(node) {
        if (node.nodeName !== "TABLE") return false;
        if (!node.rows || node.rows.length === 0) return false;
        const wrapper = node.closest(".pm-table-sticky-wrapper");
        if (wrapper) return false;
        return true;
      },
      replacement(_content, node) {
        const rows = extractRows(node);
        if (rows.length === 0) return "";
        let headerRow = null;
        let bodyRows = rows;
        if (rows.length > 0 && rows[0].isHeader) {
          headerRow = rows[0];
          bodyRows = rows.slice(1);
        }
        if (!headerRow && bodyRows.length > 0) {
          headerRow = bodyRows[0];
          bodyRows = bodyRows.slice(1);
        }
        if (!headerRow) return "";
        const colCount = Math.max(
          headerRow.cells.length,
          ...bodyRows.map((r) => r.cells.length)
        );
        if (colCount === 0) return "";
        const padRow = (cells) => {
          while (cells.length < colCount) cells.push("");
          return cells;
        };
        const lines = [];
        const hCells = padRow([...headerRow.cells]);
        lines.push("| " + hCells.join(" | ") + " |");
        lines.push("| " + hCells.map(() => "---").join(" | ") + " |");
        for (const row of bodyRows) {
          const bCells = padRow([...row.cells]);
          lines.push("| " + bCells.join(" | ") + " |");
        }
        return "\n\n" + lines.join("\n") + "\n\n";
      }
    });
    turndownService.addRule("confluenceTableSection", {
      filter: ["thead", "tbody", "tfoot"],
      replacement(content) {
        return content;
      }
    });
    turndownService.addRule("confluenceStickyHeader", {
      filter(node) {
        if (node.nodeName !== "DIV") return false;
        return node.classList?.contains("pm-table-sticky-wrapper") || node.classList?.contains("pm-table-container") && node.classList?.contains("is-sticky");
      },
      replacement() {
        return "";
      }
    });
  }
  function extractRows(table) {
    const rows = [];
    for (const tr of Array.from(table.querySelectorAll("tr"))) {
      if (tr.parentNode !== table && tr.parentNode.parentNode !== table) continue;
      const cells = [];
      let isHeader = false;
      let thCount = 0;
      let cellCount = 0;
      for (const child of Array.from(tr.childNodes)) {
        if (child.nodeType !== 1) continue;
        if (child.nodeName !== "TD" && child.nodeName !== "TH") continue;
        cellCount++;
        if (child.nodeName === "TH") thCount++;
        const text = cleanCellContent2(child);
        cells.push(text);
      }
      if (cellCount > 0 && thCount === cellCount) isHeader = true;
      if (tr.parentNode?.nodeName === "THEAD") isHeader = true;
      if (cells.length > 0) {
        rows.push({ cells, isHeader });
      }
    }
    return rows;
  }
  function cleanCellContent2(cell2) {
    const imgs = cell2.querySelectorAll("img");
    if (imgs.length > 0) {
      const parts = [];
      for (const img of Array.from(imgs)) {
        const alt = img.getAttribute("alt") || "";
        const src = img.getAttribute("src") || img.getAttribute("data-src") || "";
        if (src) parts.push(`![${alt}](${src})`);
      }
      const textOnly = extractNonImageText(cell2);
      if (textOnly) parts.unshift(textOnly);
      return parts.join(" ").replace(/\n/g, " ").replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
    }
    let text = "";
    for (const child of Array.from(cell2.childNodes)) {
      text += processNode(child);
    }
    return text.replace(/\n/g, " ").replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
  }
  function extractNonImageText(cell2) {
    const clone = cell2.cloneNode(true);
    const removeSelectors = [
      "img",
      '[data-node-type="mediaSingle"]',
      '[data-node-type="media"]',
      "figure",
      // sorting icons in headers
      "button",
      // "Open image-xxx" fallback buttons
      ".ak-renderer-tableHeader-sorting-icon",
      // sorting icon wrappers
      '[data-testid="media-badges"]'
      // media badge overlays
    ].join(", ");
    for (const el of Array.from(clone.querySelectorAll(removeSelectors))) {
      el.remove();
    }
    const text = clone.textContent.replace(/Open (image|Screenshot)[^\n]*/g, "").trim();
    return text;
  }
  function processNode(child) {
    if (child.nodeType === 3) {
      return child.textContent;
    }
    if (child.nodeName === "FIGURE") return "";
    if (child.nodeName === "BUTTON") return "";
    if (child.getAttribute?.("data-testid") === "media-badges") return "";
    if (child.nodeName === "P") {
      return " " + cleanInlineContent(child);
    }
    if (child.nodeName === "BR") {
      return " ";
    }
    if (child.nodeName === "CODE") {
      return "`" + child.textContent + "`";
    }
    if (child.nodeName === "PRE") {
      return "`" + child.textContent.trim() + "`";
    }
    if (child.nodeName === "A") {
      const img = child.querySelector("img");
      if (img) {
        const alt = img.getAttribute("alt") || "";
        const src = img.getAttribute("src") || img.getAttribute("data-src") || "";
        return src ? `![${alt}](${src})` : "";
      }
      const href = child.getAttribute("href") || "";
      const linkText = child.textContent.trim();
      return href ? `[${linkText}](${href})` : linkText;
    }
    if (child.nodeName === "STRONG" || child.nodeName === "B") {
      return "**" + child.textContent + "**";
    }
    if (child.nodeName === "EM" || child.nodeName === "I") {
      return "*" + child.textContent + "*";
    }
    if (child.nodeName === "IMG") {
      const alt = child.getAttribute("alt") || "";
      const src = child.getAttribute("src") || child.getAttribute("data-src") || "";
      return `![${alt}](${src})`;
    }
    return cleanInlineContent(child);
  }
  function cleanInlineContent(el) {
    let text = "";
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 3) {
        text += child.textContent;
      } else if (child.nodeName === "CODE") {
        text += "`" + child.textContent + "`";
      } else if (child.nodeName === "A") {
        const href = child.getAttribute("href") || "";
        const linkText = child.textContent.trim();
        text += href ? `[${linkText}](${href})` : linkText;
      } else if (child.nodeName === "STRONG" || child.nodeName === "B") {
        text += "**" + child.textContent + "**";
      } else if (child.nodeName === "EM" || child.nodeName === "I") {
        text += "*" + child.textContent + "*";
      } else if (child.nodeName === "BR") {
        text += " ";
      } else if (child.nodeName === "IMG") {
        const alt = child.getAttribute("alt") || "";
        const src = child.getAttribute("src") || "";
        text += `![${alt}](${src})`;
      } else {
        text += child.textContent;
      }
    }
    return text;
  }
  var init_confluence_tables = __esm({
    "src/converter/plugins/confluence-tables.js"() {
    }
  });

  // src/converter/plugins/confluence-mentions.js
  function confluenceMentionsPlugin(turndownService) {
    turndownService.addRule("confluenceMention", {
      filter(node) {
        return node.nodeName === "A" && (node.classList.contains("confluence-userlink") || node.dataset?.username != null);
      },
      replacement(_content, node) {
        const name = node.textContent.trim();
        return `@${name}`;
      }
    });
    turndownService.addRule("confluenceStatus", {
      filter(node) {
        return node.nodeName === "SPAN" && node.classList.contains("status-macro");
      },
      replacement(_content, node) {
        return `\`${node.textContent.trim()}\``;
      }
    });
  }
  var init_confluence_mentions = __esm({
    "src/converter/plugins/confluence-mentions.js"() {
    }
  });

  // src/converter/plugins/jira-issues.js
  function jiraIssuesPlugin(turndownService) {
    turndownService.addRule("jiraIssueLink", {
      filter(node) {
        return node.nodeName === "A" && node.classList.contains("issue-link");
      },
      replacement(_content, node) {
        const key = node.dataset?.issueKey || node.textContent.trim();
        const href = node.getAttribute("href") || "";
        return `[${key}](${href})`;
      }
    });
    turndownService.addRule("jiraEmoticon", {
      filter(node) {
        return node.nodeName === "IMG" && node.classList.contains("emoticon");
      },
      replacement(_content, node) {
        return node.getAttribute("alt") || "";
      }
    });
  }
  var init_jira_issues = __esm({
    "src/converter/plugins/jira-issues.js"() {
    }
  });

  // src/converter/plugins/base64-images.js
  function createBase64ImagesPlugin(imageBase64Map) {
    return function base64ImagesPlugin(turndownService) {
      turndownService.addRule("base64Images", {
        filter: "img",
        replacement(_content, node) {
          const src = node.getAttribute("src") || "";
          const alt = node.getAttribute("alt") || "";
          const resolvedSrc = imageBase64Map.get(src) || src;
          return `![${alt}](${resolvedSrc})`;
        }
      });
    };
  }
  var init_base64_images = __esm({
    "src/converter/plugins/base64-images.js"() {
    }
  });

  // src/converter/plugins/index.js
  var init_plugins = __esm({
    "src/converter/plugins/index.js"() {
      init_confluence_panels();
      init_confluence_code();
      init_confluence_tables();
      init_confluence_mentions();
      init_jira_issues();
      init_base64_images();
    }
  });

  // src/converter/strategies/markdown.js
  var MarkdownStrategy;
  var init_markdown = __esm({
    "src/converter/strategies/markdown.js"() {
      init_turndown_browser_es();
      init_lib();
      init_plugins();
      MarkdownStrategy = class {
        /** @type {string} */
        get name() {
          return "markdown";
        }
        /**
         * Convert HTML to Markdown.
         * @param {string} html
         * @param {Object} [options]
         * @param {Map<string,string>} [options.imageBase64Map]
         * @param {Object} [options.metadata]
         * @returns {string}
         */
        convert(html, options = {}) {
          const { imageBase64Map, metadata } = options;
          const service = this._createService(imageBase64Map);
          let md = service.turndown(html);
          if (metadata && Object.keys(metadata).length > 0) {
            md = this._buildFrontMatter(metadata) + md;
          }
          return md;
        }
        /**
         * Create and configure a Turndown instance with all plugins.
         * @private
         */
        _createService(imageBase64Map) {
          const service = new TurndownService({
            headingStyle: "atx",
            codeBlockStyle: "fenced",
            bulletListMarker: "-",
            emDelimiter: "*"
          });
          service.use(gfm);
          service.use(confluencePanelsPlugin);
          service.use(confluenceCodePlugin);
          service.use(confluenceTablesPlugin);
          service.use(confluenceMentionsPlugin);
          service.use(jiraIssuesPlugin);
          if (imageBase64Map && imageBase64Map.size > 0) {
            service.use(createBase64ImagesPlugin(imageBase64Map));
          }
          return service;
        }
        /**
         * Build YAML front matter from metadata object.
         * @private
         */
        _buildFrontMatter(metadata) {
          const entries = Object.entries(metadata).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
          return `---
${entries}
---

`;
        }
      };
    }
  });

  // src/islands/shortcut-handler.js
  function initShortcutHandlerIsland() {
    registerHandler("convertAndCopy", (msg) => handleConvertAndCopy(msg));
  }
  async function handleConvertAndCopy({ html, metadata }) {
    try {
      const markdown = markdownStrategy.convert(html, { metadata });
      await navigator.clipboard.writeText(markdown);
      showNotification("Copied as Markdown!");
      return { success: true };
    } catch (e) {
      showNotification("Copy failed: " + e.message, true);
      return { success: false, error: e.message };
    }
  }
  var markdownStrategy;
  var init_shortcut_handler = __esm({
    "src/islands/shortcut-handler.js"() {
      init_markdown();
      init_message_bus();
      init_notification();
      markdownStrategy = new MarkdownStrategy();
    }
  });

  // src/islands/attachment-collector.js
  function initAttachmentCollectorIsland() {
    registerHandler("collectAttachments", () => Promise.resolve(collectAttachments()));
  }
  function collectAttachments() {
    const attachments = {
      images: [],
      files: [],
      pageTitle: sanitizeForFolder(document.title)
    };
    const contentEl = document.querySelector('[data-testid="page-content"]') || document.querySelector("#main-content") || document.querySelector('[data-testid="issue.views.field.rich-text.description"]') || document.querySelector("#description-val") || document.querySelector("main") || document.body;
    const imgs = contentEl.querySelectorAll("img");
    const seenUrls = /* @__PURE__ */ new Set();
    for (const img of imgs) {
      const url = getBestImageUrl(img);
      if (!url || url.startsWith("data:") || seenUrls.has(url)) continue;
      seenUrls.add(url);
      const alt = img.getAttribute("alt") || "";
      const mediaName = img.getAttribute("data-test-media-name") || "";
      const filename = mediaName || alt || extractFilename(url) || `image_${seenUrls.size}`;
      attachments.images.push({
        url: decodeHtmlEntities2(url),
        filename: sanitizeFilename(filename)
      });
    }
    const attachLinks = document.querySelectorAll(
      '[data-testid="attachment-panel"] a[href], .attachment-content a[href], .attachments a[download]'
    );
    for (const link of attachLinks) {
      const href = link.getAttribute("href");
      if (!href || seenUrls.has(href)) continue;
      seenUrls.add(href);
      const filename = link.getAttribute("download") || link.textContent.trim() || extractFilename(href);
      attachments.files.push({
        url: decodeHtmlEntities2(new URL(href, window.location.href).toString()),
        filename: sanitizeFilename(filename)
      });
    }
    const jiraAttachments = document.querySelectorAll(
      '[data-testid="issue.views.issue-base.foundation.attachment-panel"] a[href], .attachment-thumb a[href]'
    );
    for (const link of jiraAttachments) {
      const href = link.getAttribute("href");
      if (!href || seenUrls.has(href)) continue;
      seenUrls.add(href);
      const filename = link.getAttribute("download") || link.querySelector("img")?.getAttribute("alt") || link.textContent.trim() || extractFilename(href);
      attachments.files.push({
        url: decodeHtmlEntities2(new URL(href, window.location.href).toString()),
        filename: sanitizeFilename(filename)
      });
    }
    const inlineFileSelectors = [
      // Confluence Cloud: inline media cards
      '[data-testid="media-inline"] a[href]',
      '[data-testid="media-file-card-view"] a[href]',
      '[data-testid="inline-card-resolved-view"] a[href]',
      // Confluence Cloud: media single (non-image files)
      '[data-node-type="mediaSingle"] a[href]',
      '[data-node-type="mediaInline"] a[href]',
      // Confluence: embedded file wrapper
      ".confluence-embedded-file a[href]",
      "span.confluence-embedded-file-wrapper a[href]",
      // Smart links / block cards
      '[data-testid="block-card-resolved-view"] a[href]',
      '[data-testid="smart-block-title-resolved-view"]',
      // Generic: links to Atlassian media CDN files (non-image)
      'a[href*="media-cdn.atlassian.com/file/"]',
      'a[href*="/wiki/download/attachments/"]',
      'a[href*="/wiki/download/thumbnails/"]',
      // Jira: attachment links in description/comments
      "a.attachment-link[href]",
      "a[data-attachment-id][href]"
    ];
    const inlineFiles = contentEl.querySelectorAll(inlineFileSelectors.join(", "));
    for (const el of inlineFiles) {
      const href = el.getAttribute("href") || el.closest("a")?.getAttribute("href");
      if (!href || seenUrls.has(href)) continue;
      if (/\.(png|jpg|jpeg|gif|svg|webp)(\?|$)/i.test(href)) continue;
      seenUrls.add(href);
      const filename = el.getAttribute("download") || el.getAttribute("data-testid")?.includes("title") && el.textContent.trim() || el.textContent.trim() || el.closest("[data-filename]")?.getAttribute("data-filename") || extractFilename(href);
      if (filename) {
        attachments.files.push({
          url: decodeHtmlEntities2(new URL(href, window.location.href).toString()),
          filename: sanitizeFilename(filename)
        });
      }
    }
    const mediaNodes = contentEl.querySelectorAll("[data-fileid]");
    for (const node of mediaNodes) {
      if (node.tagName === "IMG") continue;
      const fileId = node.getAttribute("data-fileid");
      const collection = node.getAttribute("data-filecollection") || "";
      if (!fileId || seenUrls.has(fileId)) continue;
      seenUrls.add(fileId);
      const mediaName = node.getAttribute("data-test-media-name") || node.getAttribute("data-media-name") || node.closest("[data-media-name]")?.getAttribute("data-media-name") || node.textContent.trim() || fileId;
      const baseUrl = window.location.origin;
      const downloadUrl = `${baseUrl}/wiki/rest/api/mediafile/${fileId}/content`;
      attachments.files.push({
        url: downloadUrl,
        filename: sanitizeFilename(mediaName)
      });
    }
    const videos = contentEl.querySelectorAll("video");
    for (const video of videos) {
      const sources = video.querySelectorAll("source[src]");
      const srcList = sources.length > 0 ? [...sources].map((s) => s.getAttribute("src")) : [video.getAttribute("src")];
      for (const src of srcList) {
        if (!src || src.startsWith("data:") || seenUrls.has(src)) continue;
        seenUrls.add(src);
        const name = video.getAttribute("data-test-media-name") || video.getAttribute("data-media-name") || extractFilename(src) || `video_${seenUrls.size}`;
        attachments.files.push({
          url: decodeHtmlEntities2(upgradeMediaUrl(src)),
          filename: sanitizeFilename(name)
        });
      }
    }
    const videoCards = contentEl.querySelectorAll(
      '[data-testid="media-card-view"] video[src], [data-type="video"] [src], [data-testid*="video"] [src]'
    );
    for (const vc of videoCards) {
      const src = vc.getAttribute("src");
      if (!src || src.startsWith("data:") || seenUrls.has(src)) continue;
      seenUrls.add(src);
      const name = vc.closest("[data-media-name]")?.getAttribute("data-media-name") || vc.closest("[data-filename]")?.getAttribute("data-filename") || extractFilename(src) || "video";
      attachments.files.push({
        url: decodeHtmlEntities2(upgradeMediaUrl(src)),
        filename: sanitizeFilename(name)
      });
    }
    const mediaCdnLinks = contentEl.querySelectorAll('a[href*="media-cdn.atlassian.com"]');
    for (const link of mediaCdnLinks) {
      const href = link.getAttribute("href");
      if (!href || seenUrls.has(href)) continue;
      seenUrls.add(href);
      const name = link.textContent.trim() || extractFilename(href) || "file";
      attachments.files.push({
        url: decodeHtmlEntities2(href),
        filename: sanitizeFilename(name)
      });
    }
    return attachments;
  }
  function getBestImageUrl(img) {
    const srcset = img.getAttribute("srcset");
    if (srcset) {
      const entries = srcset.split(",").map((e) => {
        const parts = e.trim().split(/\s+/);
        return { url: parts[0], mult: parseFloat(parts[1]) || 1 };
      });
      entries.sort((a, b) => b.mult - a.mult);
      if (entries[0]?.url) {
        return upgradeMediaUrl(entries[0].url);
      }
    }
    const src = img.getAttribute("src");
    return src ? upgradeMediaUrl(src) : null;
  }
  function upgradeMediaUrl(url) {
    if (!url.includes("media-cdn.atlassian.com") && !url.includes("media.atlassian.com")) {
      return url;
    }
    try {
      const parsed = new URL(url);
      parsed.searchParams.set("width", "4096");
      parsed.searchParams.set("height", "4096");
      parsed.searchParams.set("mode", "full-fit");
      return parsed.toString();
    } catch {
      return url;
    }
  }
  function extractFilename(url) {
    try {
      const pathname = new URL(url).pathname;
      const parts = pathname.split("/");
      return parts[parts.length - 1] || "";
    } catch {
      return "";
    }
  }
  function sanitizeFilename(name) {
    return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/\s+/g, "_").substring(0, 120) || "file";
  }
  function sanitizeForFolder(name) {
    return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/\s+/g, "_").substring(0, 80) || "export";
  }
  function decodeHtmlEntities2(str) {
    return str.replace(/&amp;/g, "&");
  }
  var init_attachment_collector = __esm({
    "src/islands/attachment-collector.js"() {
      init_message_bus();
    }
  });

  // src/islands/index.js
  var require_index = __commonJS({
    "src/islands/index.js"() {
      init_message_bus();
      init_extractor();
      init_inserter();
      init_html_exporter();
      init_shortcut_handler();
      init_attachment_collector();
      initMessageBus();
      initExtractorIsland();
      initInserterIsland();
      initHtmlExporterIsland();
      initShortcutHandlerIsland();
      initAttachmentCollectorIsland();
    }
  });
  require_index();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2lzbGFuZHMvbWVzc2FnZS1idXMuanMiLCAiLi4vc3JjL2lzbGFuZHMvaW1hZ2UtZmV0Y2guanMiLCAiLi4vc3JjL2lzbGFuZHMvZXh0cmFjdG9yLmpzIiwgIi4uL25vZGVfbW9kdWxlcy9tYXJrZWQvbGliL21hcmtlZC5janMiLCAiLi4vbm9kZV9tb2R1bGVzL2ppcmEybWQvaW5kZXguanMiLCAiLi4vc3JjL2lzbGFuZHMvbm90aWZpY2F0aW9uLmpzIiwgIi4uL3NyYy9pc2xhbmRzL2luc2VydGVyLmpzIiwgIi4uL3NyYy9pc2xhbmRzL2h0bWwtZXhwb3J0ZXIuanMiLCAiLi4vbm9kZV9tb2R1bGVzL3R1cm5kb3duL2xpYi90dXJuZG93bi5icm93c2VyLmVzLmpzIiwgIi4uL25vZGVfbW9kdWxlcy9AdHJ1dG8vdHVybmRvd24tcGx1Z2luLWdmbS9zcmMvaGlnaGxpZ2h0ZWQtY29kZS1ibG9jay5qcyIsICIuLi9ub2RlX21vZHVsZXMvQHRydXRvL3R1cm5kb3duLXBsdWdpbi1nZm0vc3JjL3N0cmlrZXRocm91Z2guanMiLCAiLi4vbm9kZV9tb2R1bGVzL0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtL3NyYy90YWJsZXMuanMiLCAiLi4vbm9kZV9tb2R1bGVzL0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtL3NyYy90YXNrLWxpc3QtaXRlbXMuanMiLCAiLi4vbm9kZV9tb2R1bGVzL0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtL3NyYy9pbmRleC5qcyIsICIuLi9zcmMvY29udmVydGVyL3BsdWdpbnMvY29uZmx1ZW5jZS1wYW5lbHMuanMiLCAiLi4vc3JjL2NvbnZlcnRlci9wbHVnaW5zL2NvbmZsdWVuY2UtY29kZS5qcyIsICIuLi9zcmMvY29udmVydGVyL3BsdWdpbnMvY29uZmx1ZW5jZS10YWJsZXMuanMiLCAiLi4vc3JjL2NvbnZlcnRlci9wbHVnaW5zL2NvbmZsdWVuY2UtbWVudGlvbnMuanMiLCAiLi4vc3JjL2NvbnZlcnRlci9wbHVnaW5zL2ppcmEtaXNzdWVzLmpzIiwgIi4uL3NyYy9jb252ZXJ0ZXIvcGx1Z2lucy9iYXNlNjQtaW1hZ2VzLmpzIiwgIi4uL3NyYy9jb252ZXJ0ZXIvcGx1Z2lucy9pbmRleC5qcyIsICIuLi9zcmMvY29udmVydGVyL3N0cmF0ZWdpZXMvbWFya2Rvd24uanMiLCAiLi4vc3JjL2lzbGFuZHMvc2hvcnRjdXQtaGFuZGxlci5qcyIsICIuLi9zcmMvaXNsYW5kcy9hdHRhY2htZW50LWNvbGxlY3Rvci5qcyIsICIuLi9zcmMvaXNsYW5kcy9pbmRleC5qcyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBNZXNzYWdlIEJ1c1xuICogRGVjb3VwbGVkIGV2ZW50LWRyaXZlbiBjb21tdW5pY2F0aW9uIGxheWVyIGZvciBpc2xhbmRzLlxuICogRWFjaCBpc2xhbmQgcmVnaXN0ZXJzIGhhbmRsZXJzOyB0aGUgYnVzIHJvdXRlcyBpbmNvbWluZyBleHRlbnNpb24gbWVzc2FnZXMuXG4gKlxuICogRm9sbG93cyBNZWRpYXRvciBQYXR0ZXJuIFx1MjAxNCBpc2xhbmRzIGRvbid0IGtub3cgYWJvdXQgZWFjaCBvdGhlcixcbiAqIHRoZXkgb25seSBpbnRlcmFjdCB0aHJvdWdoIHRoZSBidXMuXG4gKi9cblxuLyoqIEB0eXBlIHtNYXA8c3RyaW5nLCAobWVzc2FnZTogYW55KSA9PiBQcm9taXNlPGFueT4+fSAqL1xuY29uc3QgaGFuZGxlcnMgPSBuZXcgTWFwKCk7XG5cbi8qKlxuICogUmVnaXN0ZXIgYSBtZXNzYWdlIGhhbmRsZXIgZm9yIGEgc3BlY2lmaWMgbWVzc2FnZSB0eXBlLlxuICogQHBhcmFtIHtzdHJpbmd9IG1lc3NhZ2VUeXBlXG4gKiBAcGFyYW0geyhtZXNzYWdlOiBhbnkpID0+IFByb21pc2U8YW55Pn0gaGFuZGxlclxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJIYW5kbGVyKG1lc3NhZ2VUeXBlLCBoYW5kbGVyKSB7XG4gIGlmIChoYW5kbGVycy5oYXMobWVzc2FnZVR5cGUpKSB7XG4gICAgY29uc29sZS53YXJuKGBbTWVzc2FnZUJ1c10gT3ZlcndyaXRpbmcgaGFuZGxlciBmb3IgXCIke21lc3NhZ2VUeXBlfVwiYCk7XG4gIH1cbiAgaGFuZGxlcnMuc2V0KG1lc3NhZ2VUeXBlLCBoYW5kbGVyKTtcbn1cblxuLyoqXG4gKiBJbml0aWFsaXplIHRoZSBtZXNzYWdlIGJ1cyBcdTIwMTQgY29ubmVjdHMgdG8gYnJvd3Nlci5ydW50aW1lLm9uTWVzc2FnZS5cbiAqIE11c3QgYmUgY2FsbGVkIG9uY2UgZHVyaW5nIGNvbnRlbnQgc2NyaXB0IGluaXRpYWxpemF0aW9uLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5pdE1lc3NhZ2VCdXMoKSB7XG4gIGJyb3dzZXIucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKG1lc3NhZ2UsIF9zZW5kZXIpID0+IHtcbiAgICBjb25zdCBoYW5kbGVyID0gaGFuZGxlcnMuZ2V0KG1lc3NhZ2UudHlwZSk7XG4gICAgaWYgKGhhbmRsZXIpIHtcbiAgICAgIHJldHVybiBoYW5kbGVyKG1lc3NhZ2UpO1xuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7IC8vIE5vdCBoYW5kbGVkXG4gIH0pO1xufVxuXG4vKipcbiAqIFNlbmQgYSBtZXNzYWdlIHRvIHRoZSBiYWNrZ3JvdW5kIHNjcmlwdC5cbiAqIEBwYXJhbSB7T2JqZWN0fSBtZXNzYWdlXG4gKiBAcmV0dXJucyB7UHJvbWlzZTxhbnk+fVxuICovXG5leHBvcnQgZnVuY3Rpb24gc2VuZFRvQmFja2dyb3VuZChtZXNzYWdlKSB7XG4gIHJldHVybiBicm93c2VyLnJ1bnRpbWUuc2VuZE1lc3NhZ2UobWVzc2FnZSk7XG59XG4iLCAiaW1wb3J0IHsgc2VuZFRvQmFja2dyb3VuZCB9IGZyb20gJy4vbWVzc2FnZS1idXMuanMnO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZmV0Y2hQYWdlSW1hZ2VzKHVybHMpIHtcbiAgY29uc3QgcmVtb3RlVXJscyA9IHVybHMuZmlsdGVyKCh1cmwpID0+ICF1cmwuc3RhcnRzV2l0aCgnYmxvYjonKSk7XG4gIGNvbnN0IGltYWdlcyA9IHJlbW90ZVVybHMubGVuZ3RoID4gMFxuICAgID8gYXdhaXQgc2VuZFRvQmFja2dyb3VuZCh7IHR5cGU6ICdmZXRjaEltYWdlc0FzQmFzZTY0JywgdXJsczogcmVtb3RlVXJscyB9KVxuICAgIDoge307XG5cbiAgLy8gUGFnZS1jcmVhdGVkIGJsb2JzIGFyZSBzY29wZWQgdG8gdGhlIHNvdXJjZSBwYWdlJ3Mgc3RvcmFnZSBwYXJ0aXRpb24uXG4gIGZvciAoY29uc3QgdXJsIG9mIHVybHMpIHtcbiAgICBpZiAoIXVybC5zdGFydHNXaXRoKCdibG9iOicpKSBjb250aW51ZTtcbiAgICB0cnkge1xuICAgICAgaWYgKG5ldyBVUkwodXJsKS5vcmlnaW4gIT09IGxvY2F0aW9uLm9yaWdpbikgY29udGludWU7XG4gICAgICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoKHVybCk7XG4gICAgICBpZiAoIXJlc3BvbnNlLm9rKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGJsb2IgPSBhd2FpdCByZXNwb25zZS5ibG9iKCk7XG4gICAgICBpZiAoIWJsb2IudHlwZS5zdGFydHNXaXRoKCdpbWFnZS8nKSB8fCBibG9iLnNpemUgPT09IDApIGNvbnRpbnVlO1xuICAgICAgaW1hZ2VzW3VybF0gPSBhd2FpdCBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgICAgIGNvbnN0IHJlYWRlciA9IG5ldyBGaWxlUmVhZGVyKCk7XG4gICAgICAgIHJlYWRlci5vbmxvYWQgPSAoKSA9PiByZXNvbHZlKHJlYWRlci5yZXN1bHQpO1xuICAgICAgICByZWFkZXIub25lcnJvciA9ICgpID0+IHJlamVjdChyZWFkZXIuZXJyb3IpO1xuICAgICAgICByZWFkZXIucmVhZEFzRGF0YVVSTChibG9iKTtcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gUmV2b2tlZCBibG9icyBjYW5ub3QgYmUgZXhwb3J0ZWQgYWZ0ZXIgdGhlaXIgb3duaW5nIHBhZ2UgY2hhbmdlcy5cbiAgICB9XG4gIH1cblxuICByZXR1cm4gaW1hZ2VzO1xufVxuIiwgIi8qKlxuICogRXh0cmFjdG9yIElzbGFuZFxuICogUmVzcG9uc2libGUgZm9yIGV4dHJhY3RpbmcgY29udGVudCBhbmQgbWV0YWRhdGEgZnJvbSBKaXJhL0NvbmZsdWVuY2UgcGFnZXMuXG4gKiBTZWxmLWNvbnRhaW5lZCBtb2R1bGUgXHUyMDE0IG1hbmFnZXMgaXRzIG93biBsaWZlY3ljbGUgYW5kIHN0YXRlLlxuICpcbiAqIEhhbmRsZXM6IGdldFBhZ2VJbmZvLCBleHRyYWN0UGFnZUNvbnRlbnRcbiAqL1xuaW1wb3J0IHsgcmVnaXN0ZXJIYW5kbGVyIH0gZnJvbSAnLi9tZXNzYWdlLWJ1cy5qcyc7XG5pbXBvcnQgeyBmZXRjaFBhZ2VJbWFnZXMgfSBmcm9tICcuL2ltYWdlLWZldGNoLmpzJztcblxuY29uc3QgamlyYURlc2NyaXB0aW9uID0gJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmZpZWxkLnJpY2gtdGV4dC5kZXNjcmlwdGlvblwiXSwgI2Rlc2NyaXB0aW9uLXZhbCc7XG5jb25zdCBqaXJhU3VtbWFyeSA9ICdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5pc3N1ZS1iYXNlLmZvdW5kYXRpb24uc3VtbWFyeS5oZWFkaW5nXCJdLCAjc3VtbWFyeS12YWwnO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5pdEV4dHJhY3RvcklzbGFuZCgpIHtcbiAgcmVnaXN0ZXJIYW5kbGVyKCdnZXRQYWdlSW5mbycsICgpID0+IFByb21pc2UucmVzb2x2ZShnZXRQYWdlSW5mbygpKSk7XG4gIHJlZ2lzdGVySGFuZGxlcignZXh0cmFjdFBhZ2VDb250ZW50JywgKG1zZykgPT4gUHJvbWlzZS5yZXNvbHZlKGV4dHJhY3RDb250ZW50KG1zZy5vcHRpb25zKSkpO1xuICByZWdpc3RlckhhbmRsZXIoJ2ZldGNoUGFnZUltYWdlcycsIChtc2cpID0+IGZldGNoUGFnZUltYWdlcyhtc2cudXJscykpO1xufVxuXG4vLyBcdTI1MDBcdTI1MDBcdTI1MDAgUGFnZSBEZXRlY3Rpb24gXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXG5cbmZ1bmN0aW9uIGdldFBhZ2VJbmZvKCkge1xuICByZXR1cm4ge1xuICAgIGlzQ29uZmx1ZW5jZTogZGV0ZWN0Q29uZmx1ZW5jZSgpLFxuICAgIGlzSmlyYTogZGV0ZWN0SmlyYSgpLFxuICAgIGlzRWRpdGluZzogZGV0ZWN0RWRpdG9yKCksXG4gICAgdXJsOiB3aW5kb3cubG9jYXRpb24uaHJlZixcbiAgICB0aXRsZTogZG9jdW1lbnQudGl0bGUsXG4gIH07XG59XG5cbmZ1bmN0aW9uIGRldGVjdENvbmZsdWVuY2UoKSB7XG4gIHJldHVybiAhIShcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCdbZGF0YS10ZXN0aWQ9XCJwYWdlLWNvbnRlbnRcIl0sIC53aWtpLWNvbnRlbnQnKSB8fFxuICAgICh3aW5kb3cubG9jYXRpb24uaG9zdG5hbWUuZW5kc1dpdGgoJy5hdGxhc3NpYW4ubmV0JykgJiYgL15cXC93aWtpKD86XFwvfCQpLy50ZXN0KHdpbmRvdy5sb2NhdGlvbi5wYXRobmFtZSkpIHx8XG4gICAgKCFkb2N1bWVudC5xdWVyeVNlbGVjdG9yKGAjamlyYSwgJHtqaXJhRGVzY3JpcHRpb259LCAke2ppcmFTdW1tYXJ5fWApICYmXG4gICAgICAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI21haW4tY29udGVudCcpIHx8IGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LmNvbnRhaW5zKCd0aGVtZS1kZWZhdWx0JykpKVxuICApO1xufVxuXG5mdW5jdGlvbiBkZXRlY3RKaXJhKCkge1xuICByZXR1cm4gISEoXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI2ppcmEnKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmlzc3VlLWJhc2UuZm91bmRhdGlvbi5zdW1tYXJ5LmhlYWRpbmdcIl0nKSB8fFxuICAgIHdpbmRvdy5sb2NhdGlvbi5ob3N0bmFtZS5pbmNsdWRlcygnYXRsYXNzaWFuLm5ldCcpXG4gICk7XG59XG5cbmZ1bmN0aW9uIGRldGVjdEVkaXRvcigpIHtcbiAgcmV0dXJuICEhKFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tjb250ZW50ZWRpdGFibGU9XCJ0cnVlXCJdJykgfHxcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuUHJvc2VNaXJyb3InKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN0aW55bWNlJylcbiAgKTtcbn1cblxuLy8gXHUyNTAwXHUyNTAwXHUyNTAwIENvbnRlbnQgRXh0cmFjdGlvbiBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcblxuZnVuY3Rpb24gZXh0cmFjdENvbnRlbnQob3B0aW9ucyA9IHt9KSB7XG4gIGNvbnN0IHsgaW5jbHVkZU1ldGFkYXRhID0gdHJ1ZSwgc2VsZWN0ZWRPbmx5ID0gZmFsc2UgfSA9IG9wdGlvbnM7XG5cbiAgbGV0IGh0bWwgPSAnJztcbiAgY29uc3Qgc2VsZWN0aW9uID0gd2luZG93LmdldFNlbGVjdGlvbigpO1xuXG4gIGlmIChzZWxlY3RlZE9ubHkgJiYgc2VsZWN0aW9uICYmICFzZWxlY3Rpb24uaXNDb2xsYXBzZWQpIHtcbiAgICBjb25zdCByYW5nZSA9IHNlbGVjdGlvbi5nZXRSYW5nZUF0KDApO1xuICAgIGNvbnN0IGNvbnRhaW5lciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChyYW5nZS5jbG9uZUNvbnRlbnRzKCkpO1xuICAgIGh0bWwgPSBjb250YWluZXIuaW5uZXJIVE1MO1xuICB9IGVsc2Uge1xuICAgIGh0bWwgPSBleHRyYWN0RnVsbENvbnRlbnQoKTtcbiAgfVxuXG4gIGNvbnN0IG1ldGFkYXRhID0gaW5jbHVkZU1ldGFkYXRhID8gZXh0cmFjdE1ldGFkYXRhKCkgOiB7fTtcbiAgLy8gQWx3YXlzIGNvbGxlY3QgaW1hZ2UgVVJMcyBcdTIwMTQgdGhlIGZsYWcgb25seSBjb250cm9scyBiYXNlNjQgZW1iZWRkaW5nIGluIHBvcHVwXG4gIGNvbnN0IGltYWdlVXJscyA9IGNvbGxlY3RJbWFnZVVybHMoaHRtbCk7XG5cbiAgcmV0dXJuIHsgaHRtbCwgbWV0YWRhdGEsIGltYWdlVXJscyB9O1xufVxuXG5mdW5jdGlvbiBleHRyYWN0RnVsbENvbnRlbnQoKSB7XG4gIGNvbnN0IGNsb3VkUGFnZSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXRlc3RpZD1cInBhZ2UtY29udGVudFwiXScpO1xuICBpZiAoY2xvdWRQYWdlKSByZXR1cm4gY2xvdWRQYWdlLmlubmVySFRNTDtcblxuICBjb25zdCBqaXJhRGVzYyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoamlyYURlc2NyaXB0aW9uKTtcbiAgaWYgKGppcmFEZXNjKSB7XG4gICAgY29uc3Qgc3VtbWFyeSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoamlyYVN1bW1hcnkpO1xuICAgIGNvbnN0IHRpdGxlSHRtbCA9IHN1bW1hcnkgPyBgPGgxPiR7ZXNjYXBlSHRtbChzdW1tYXJ5LnRleHRDb250ZW50KX08L2gxPmAgOiAnJztcbiAgICBjb25zdCByZW5kZXJlZCA9IGppcmFEZXNjLnF1ZXJ5U2VsZWN0b3IoJy5hay1yZW5kZXJlci1kb2N1bWVudCcpIHx8IGppcmFEZXNjO1xuICAgIHJldHVybiB0aXRsZUh0bWwgKyByZW5kZXJlZC5pbm5lckhUTUw7XG4gIH1cblxuICBjb25zdCBjb25mbHVlbmNlID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLndpa2ktY29udGVudCcpO1xuICBpZiAoY29uZmx1ZW5jZSkgcmV0dXJuIGNvbmZsdWVuY2UuaW5uZXJIVE1MO1xuXG4gIGNvbnN0IGNvbW1lbnRzID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChcbiAgICAnW2RhdGEtdGVzdGlkPVwiaXNzdWUuYWN0aXZpdHkuY29tbWVudHMtbGlzdFwiXSA6aXMoLmFrLXJlbmRlcmVyLWRvY3VtZW50LCAudXNlci1jb250ZW50LWJsb2NrOm5vdCg6aGFzKC5hay1yZW5kZXJlci1kb2N1bWVudCkpKSwgLmFjdGl2aXR5LWNvbW1lbnQgLmFjdGlvbi1ib2R5J1xuICApO1xuICBpZiAoY29tbWVudHMubGVuZ3RoID4gMCkge1xuICAgIHJldHVybiBbLi4uY29tbWVudHNdLm1hcCgoY29tbWVudCkgPT4gY29tbWVudC5pbm5lckhUTUwpLmpvaW4oJ1xcbjxocj5cXG4nKTtcbiAgfVxuXG4gIGNvbnN0IG1haW4gPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcudXNlci1jb250ZW50LWJsb2NrJykgfHxcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjbWFpbi1jb250ZW50LCBtYWluLCBbcm9sZT1cIm1haW5cIl0nKTtcbiAgcmV0dXJuIG1haW4gPyBtYWluLmlubmVySFRNTCA6ICcnO1xufVxuXG5mdW5jdGlvbiBleHRyYWN0TWV0YWRhdGEoKSB7XG4gIGNvbnN0IG1ldGEgPSB7XG4gICAgdGl0bGU6IGRvY3VtZW50LnRpdGxlLFxuICAgIHVybDogd2luZG93LmxvY2F0aW9uLmhyZWYsXG4gICAgZXhwb3J0ZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxuICB9O1xuXG4gIGNvbnN0IHNlbGVjdG9ycyA9IHtcbiAgICBzcGFjZUtleTogJ21ldGFbbmFtZT1cImFqcy1zcGFjZS1rZXlcIl0nLFxuICAgIHBhZ2VJZDogJ21ldGFbbmFtZT1cImFqcy1wYWdlLWlkXCJdJyxcbiAgfTtcblxuICBmb3IgKGNvbnN0IFtrZXksIHNlbF0gb2YgT2JqZWN0LmVudHJpZXMoc2VsZWN0b3JzKSkge1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihzZWwpO1xuICAgIGlmIChlbCkgbWV0YVtrZXldID0gZWwuY29udGVudDtcbiAgfVxuXG4gIGNvbnN0IGF1dGhvciA9XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLnBhZ2UtbWV0YWRhdGEtbW9kaWZpY2F0aW9uLWluZm8gLmF1dGhvcicpIHx8XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignW2RhdGEtdGVzdGlkPVwicGFnZS1tZXRhZGF0YS1iYW5uZXItLWxhc3QtbW9kaWZpZWQtYnlcIl0nKTtcbiAgaWYgKGF1dGhvcikgbWV0YS5hdXRob3IgPSBhdXRob3IudGV4dENvbnRlbnQudHJpbSgpO1xuXG4gIGNvbnN0IGxhYmVscyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5sYWJlbC1saXN0IC5sYWJlbCwgW2RhdGEtdGVzdGlkPVwibGFiZWxcIl0nKTtcbiAgaWYgKGxhYmVscy5sZW5ndGggPiAwKSBtZXRhLmxhYmVscyA9IFsuLi5sYWJlbHNdLm1hcCgobCkgPT4gbC50ZXh0Q29udGVudC50cmltKCkpO1xuXG4gIGNvbnN0IGlzc3VlS2V5ID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihcbiAgICAnW2RhdGEtdGVzdGlkPVwiaXNzdWUudmlld3MuaXNzdWUtYmFzZS5mb3VuZGF0aW9uLmJyZWFkY3J1bWJzLmN1cnJlbnQtaXNzdWUuaXRlbVwiXSwgI2tleS12YWwnXG4gICk7XG4gIGlmIChpc3N1ZUtleSkgbWV0YS5pc3N1ZUtleSA9IGlzc3VlS2V5LnRleHRDb250ZW50LnRyaW0oKTtcblxuICBjb25zdCBzdGF0dXMgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKFxuICAgICdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5pc3N1ZS1iYXNlLmZvdW5kYXRpb24uc3RhdHVzLnN0YXR1cy1maWVsZC13cmFwcGVyXCJdJ1xuICApO1xuICBpZiAoc3RhdHVzKSBtZXRhLnN0YXR1cyA9IHN0YXR1cy50ZXh0Q29udGVudC50cmltKCk7XG5cbiAgcmV0dXJuIG1ldGE7XG59XG5cbmZ1bmN0aW9uIGNvbGxlY3RJbWFnZVVybHMoaHRtbCkge1xuICBpZiAoIWh0bWwpIHJldHVybiBbXTtcbiAgY29uc3QgcGFyc2VyID0gbmV3IERPTVBhcnNlcigpO1xuICBjb25zdCBkb2MgPSBwYXJzZXIucGFyc2VGcm9tU3RyaW5nKGh0bWwsICd0ZXh0L2h0bWwnKTtcbiAgY29uc3QgdXJscyA9IG5ldyBTZXQoKTtcblxuICAvLyAxLiBTdGFuZGFyZCA8aW1nPiB0YWdzXG4gIGZvciAoY29uc3QgaW1nIG9mIGRvYy5xdWVyeVNlbGVjdG9yQWxsKCdpbWcnKSkge1xuICAgIGNvbnN0IHNyYyA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICAgIGlmIChzcmMgJiYgIXNyYy5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICB1cmxzLmFkZChzcmMpO1xuICAgIH1cbiAgICAvLyBBbHNvIGNoZWNrIGRhdGEtc3JjIChsYXp5LWxvYWRlZCBpbWFnZXMpXG4gICAgY29uc3QgZGF0YVNyYyA9IGltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3JjJyk7XG4gICAgaWYgKGRhdGFTcmMgJiYgIWRhdGFTcmMuc3RhcnRzV2l0aCgnZGF0YTonKSkge1xuICAgICAgdXJscy5hZGQoZGF0YVNyYyk7XG4gICAgfVxuICB9XG5cbiAgLy8gMi4gQ29uZmx1ZW5jZSBtZWRpYVNpbmdsZSBpbWFnZSBub2RlcyB0aGF0IG1heSB1c2UgYmFja2dyb3VuZC1pbWFnZSBvclxuICAvLyAgICBoYXZlIHNyYyBvbiBub24taW1nIGVsZW1lbnRzIChlLmcuIDxkaXYgc3R5bGU9XCJiYWNrZ3JvdW5kLWltYWdlOnVybCguLi4pXCI+KVxuICBmb3IgKGNvbnN0IG1lZGlhIG9mIGRvYy5xdWVyeVNlbGVjdG9yQWxsKCdbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYVNpbmdsZVwiXSwgW2RhdGEtbm9kZS10eXBlPVwibWVkaWFcIl0nKSkge1xuICAgIC8vIENoZWNrIGZvciBpbWcgaW5zaWRlIChtYXkgYWxyZWFkeSBiZSBjb2xsZWN0ZWQgYWJvdmUpXG4gICAgY29uc3QgaW1nID0gbWVkaWEucXVlcnlTZWxlY3RvcignaW1nJyk7XG4gICAgaWYgKGltZykge1xuICAgICAgY29uc3Qgc3JjID0gaW1nLmdldEF0dHJpYnV0ZSgnc3JjJykgfHwgaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS1zcmMnKTtcbiAgICAgIGlmIChzcmMgJiYgIXNyYy5zdGFydHNXaXRoKCdkYXRhOicpICYmICF1cmxzLmhhcyhzcmMpKSB7XG4gICAgICAgIHVybHMuYWRkKHNyYyk7XG4gICAgICB9XG4gICAgfVxuICAgIC8vIENoZWNrIGZvciBlbGVtZW50cyB3aXRoIHNyYyBhdHRyaWJ1dGUgdGhhdCBhcmVuJ3QgaW1nL3ZpZGVvXG4gICAgZm9yIChjb25zdCBlbCBvZiBtZWRpYS5xdWVyeVNlbGVjdG9yQWxsKCdbc3JjXScpKSB7XG4gICAgICBpZiAoZWwudGFnTmFtZSA9PT0gJ1ZJREVPJyB8fCBlbC50YWdOYW1lID09PSAnU09VUkNFJykgY29udGludWU7XG4gICAgICBjb25zdCBzcmMgPSBlbC5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICAgICAgaWYgKHNyYyAmJiAhc3JjLnN0YXJ0c1dpdGgoJ2RhdGE6JykgJiYgIXVybHMuaGFzKHNyYykpIHtcbiAgICAgICAgdXJscy5hZGQoc3JjKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gWy4uLnVybHNdO1xufVxuXG4vKipcbiAqIFJlcXVlc3QgbWF4IHJlc29sdXRpb24gZnJvbSBBdGxhc3NpYW4gbWVkaWEgQ0ROIGJ5IGFkanVzdGluZyBVUkwgcGFyYW1zLlxuICovXG5mdW5jdGlvbiB1cGdyYWRlQXRsYXNzaWFuTWVkaWFVcmwodXJsKSB7XG4gIGlmICghdXJsLmluY2x1ZGVzKCdtZWRpYS1jZG4uYXRsYXNzaWFuLmNvbScpICYmICF1cmwuaW5jbHVkZXMoJ21lZGlhLmF0bGFzc2lhbi5jb20nKSkge1xuICAgIHJldHVybiB1cmw7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJzZWQgPSBuZXcgVVJMKHVybCk7XG4gICAgcGFyc2VkLnNlYXJjaFBhcmFtcy5zZXQoJ3dpZHRoJywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnaGVpZ2h0JywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnbW9kZScsICdmdWxsLWZpdCcpO1xuICAgIHJldHVybiBwYXJzZWQudG9TdHJpbmcoKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIHVybDtcbiAgfVxufVxuXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHN0cikge1xuICBjb25zdCBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgZGl2LnRleHRDb250ZW50ID0gc3RyO1xuICByZXR1cm4gZGl2LmlubmVySFRNTDtcbn1cbiIsICIvKipcbiAqIG1hcmtlZCB2NC4zLjAgLSBhIG1hcmtkb3duIHBhcnNlclxuICogQ29weXJpZ2h0IChjKSAyMDExLTIwMjMsIENocmlzdG9waGVyIEplZmZyZXkuIChNSVQgTGljZW5zZWQpXG4gKiBodHRwczovL2dpdGh1Yi5jb20vbWFya2VkanMvbWFya2VkXG4gKi9cblxuLyoqXG4gKiBETyBOT1QgRURJVCBUSElTIEZJTEVcbiAqIFRoZSBjb2RlIGluIHRoaXMgZmlsZSBpcyBnZW5lcmF0ZWQgZnJvbSBmaWxlcyBpbiAuL3NyYy9cbiAqL1xuXG4ndXNlIHN0cmljdCc7XG5cbmZ1bmN0aW9uIF9kZWZpbmVQcm9wZXJ0aWVzKHRhcmdldCwgcHJvcHMpIHtcbiAgZm9yICh2YXIgaSA9IDA7IGkgPCBwcm9wcy5sZW5ndGg7IGkrKykge1xuICAgIHZhciBkZXNjcmlwdG9yID0gcHJvcHNbaV07XG4gICAgZGVzY3JpcHRvci5lbnVtZXJhYmxlID0gZGVzY3JpcHRvci5lbnVtZXJhYmxlIHx8IGZhbHNlO1xuICAgIGRlc2NyaXB0b3IuY29uZmlndXJhYmxlID0gdHJ1ZTtcbiAgICBpZiAoXCJ2YWx1ZVwiIGluIGRlc2NyaXB0b3IpIGRlc2NyaXB0b3Iud3JpdGFibGUgPSB0cnVlO1xuICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eSh0YXJnZXQsIF90b1Byb3BlcnR5S2V5KGRlc2NyaXB0b3Iua2V5KSwgZGVzY3JpcHRvcik7XG4gIH1cbn1cbmZ1bmN0aW9uIF9jcmVhdGVDbGFzcyhDb25zdHJ1Y3RvciwgcHJvdG9Qcm9wcywgc3RhdGljUHJvcHMpIHtcbiAgaWYgKHByb3RvUHJvcHMpIF9kZWZpbmVQcm9wZXJ0aWVzKENvbnN0cnVjdG9yLnByb3RvdHlwZSwgcHJvdG9Qcm9wcyk7XG4gIGlmIChzdGF0aWNQcm9wcykgX2RlZmluZVByb3BlcnRpZXMoQ29uc3RydWN0b3IsIHN0YXRpY1Byb3BzKTtcbiAgT2JqZWN0LmRlZmluZVByb3BlcnR5KENvbnN0cnVjdG9yLCBcInByb3RvdHlwZVwiLCB7XG4gICAgd3JpdGFibGU6IGZhbHNlXG4gIH0pO1xuICByZXR1cm4gQ29uc3RydWN0b3I7XG59XG5mdW5jdGlvbiBfZXh0ZW5kcygpIHtcbiAgX2V4dGVuZHMgPSBPYmplY3QuYXNzaWduID8gT2JqZWN0LmFzc2lnbi5iaW5kKCkgOiBmdW5jdGlvbiAodGFyZ2V0KSB7XG4gICAgZm9yICh2YXIgaSA9IDE7IGkgPCBhcmd1bWVudHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciBzb3VyY2UgPSBhcmd1bWVudHNbaV07XG4gICAgICBmb3IgKHZhciBrZXkgaW4gc291cmNlKSB7XG4gICAgICAgIGlmIChPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5LmNhbGwoc291cmNlLCBrZXkpKSB7XG4gICAgICAgICAgdGFyZ2V0W2tleV0gPSBzb3VyY2Vba2V5XTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdGFyZ2V0O1xuICB9O1xuICByZXR1cm4gX2V4dGVuZHMuYXBwbHkodGhpcywgYXJndW1lbnRzKTtcbn1cbmZ1bmN0aW9uIF91bnN1cHBvcnRlZEl0ZXJhYmxlVG9BcnJheShvLCBtaW5MZW4pIHtcbiAgaWYgKCFvKSByZXR1cm47XG4gIGlmICh0eXBlb2YgbyA9PT0gXCJzdHJpbmdcIikgcmV0dXJuIF9hcnJheUxpa2VUb0FycmF5KG8sIG1pbkxlbik7XG4gIHZhciBuID0gT2JqZWN0LnByb3RvdHlwZS50b1N0cmluZy5jYWxsKG8pLnNsaWNlKDgsIC0xKTtcbiAgaWYgKG4gPT09IFwiT2JqZWN0XCIgJiYgby5jb25zdHJ1Y3RvcikgbiA9IG8uY29uc3RydWN0b3IubmFtZTtcbiAgaWYgKG4gPT09IFwiTWFwXCIgfHwgbiA9PT0gXCJTZXRcIikgcmV0dXJuIEFycmF5LmZyb20obyk7XG4gIGlmIChuID09PSBcIkFyZ3VtZW50c1wiIHx8IC9eKD86VWl8SSludCg/Ojh8MTZ8MzIpKD86Q2xhbXBlZCk/QXJyYXkkLy50ZXN0KG4pKSByZXR1cm4gX2FycmF5TGlrZVRvQXJyYXkobywgbWluTGVuKTtcbn1cbmZ1bmN0aW9uIF9hcnJheUxpa2VUb0FycmF5KGFyciwgbGVuKSB7XG4gIGlmIChsZW4gPT0gbnVsbCB8fCBsZW4gPiBhcnIubGVuZ3RoKSBsZW4gPSBhcnIubGVuZ3RoO1xuICBmb3IgKHZhciBpID0gMCwgYXJyMiA9IG5ldyBBcnJheShsZW4pOyBpIDwgbGVuOyBpKyspIGFycjJbaV0gPSBhcnJbaV07XG4gIHJldHVybiBhcnIyO1xufVxuZnVuY3Rpb24gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZShvLCBhbGxvd0FycmF5TGlrZSkge1xuICB2YXIgaXQgPSB0eXBlb2YgU3ltYm9sICE9PSBcInVuZGVmaW5lZFwiICYmIG9bU3ltYm9sLml0ZXJhdG9yXSB8fCBvW1wiQEBpdGVyYXRvclwiXTtcbiAgaWYgKGl0KSByZXR1cm4gKGl0ID0gaXQuY2FsbChvKSkubmV4dC5iaW5kKGl0KTtcbiAgaWYgKEFycmF5LmlzQXJyYXkobykgfHwgKGl0ID0gX3Vuc3VwcG9ydGVkSXRlcmFibGVUb0FycmF5KG8pKSB8fCBhbGxvd0FycmF5TGlrZSAmJiBvICYmIHR5cGVvZiBvLmxlbmd0aCA9PT0gXCJudW1iZXJcIikge1xuICAgIGlmIChpdCkgbyA9IGl0O1xuICAgIHZhciBpID0gMDtcbiAgICByZXR1cm4gZnVuY3Rpb24gKCkge1xuICAgICAgaWYgKGkgPj0gby5sZW5ndGgpIHJldHVybiB7XG4gICAgICAgIGRvbmU6IHRydWVcbiAgICAgIH07XG4gICAgICByZXR1cm4ge1xuICAgICAgICBkb25lOiBmYWxzZSxcbiAgICAgICAgdmFsdWU6IG9baSsrXVxuICAgICAgfTtcbiAgICB9O1xuICB9XG4gIHRocm93IG5ldyBUeXBlRXJyb3IoXCJJbnZhbGlkIGF0dGVtcHQgdG8gaXRlcmF0ZSBub24taXRlcmFibGUgaW5zdGFuY2UuXFxuSW4gb3JkZXIgdG8gYmUgaXRlcmFibGUsIG5vbi1hcnJheSBvYmplY3RzIG11c3QgaGF2ZSBhIFtTeW1ib2wuaXRlcmF0b3JdKCkgbWV0aG9kLlwiKTtcbn1cbmZ1bmN0aW9uIF90b1ByaW1pdGl2ZShpbnB1dCwgaGludCkge1xuICBpZiAodHlwZW9mIGlucHV0ICE9PSBcIm9iamVjdFwiIHx8IGlucHV0ID09PSBudWxsKSByZXR1cm4gaW5wdXQ7XG4gIHZhciBwcmltID0gaW5wdXRbU3ltYm9sLnRvUHJpbWl0aXZlXTtcbiAgaWYgKHByaW0gIT09IHVuZGVmaW5lZCkge1xuICAgIHZhciByZXMgPSBwcmltLmNhbGwoaW5wdXQsIGhpbnQgfHwgXCJkZWZhdWx0XCIpO1xuICAgIGlmICh0eXBlb2YgcmVzICE9PSBcIm9iamVjdFwiKSByZXR1cm4gcmVzO1xuICAgIHRocm93IG5ldyBUeXBlRXJyb3IoXCJAQHRvUHJpbWl0aXZlIG11c3QgcmV0dXJuIGEgcHJpbWl0aXZlIHZhbHVlLlwiKTtcbiAgfVxuICByZXR1cm4gKGhpbnQgPT09IFwic3RyaW5nXCIgPyBTdHJpbmcgOiBOdW1iZXIpKGlucHV0KTtcbn1cbmZ1bmN0aW9uIF90b1Byb3BlcnR5S2V5KGFyZykge1xuICB2YXIga2V5ID0gX3RvUHJpbWl0aXZlKGFyZywgXCJzdHJpbmdcIik7XG4gIHJldHVybiB0eXBlb2Yga2V5ID09PSBcInN5bWJvbFwiID8ga2V5IDogU3RyaW5nKGtleSk7XG59XG5cbmZ1bmN0aW9uIGdldERlZmF1bHRzKCkge1xuICByZXR1cm4ge1xuICAgIGFzeW5jOiBmYWxzZSxcbiAgICBiYXNlVXJsOiBudWxsLFxuICAgIGJyZWFrczogZmFsc2UsXG4gICAgZXh0ZW5zaW9uczogbnVsbCxcbiAgICBnZm06IHRydWUsXG4gICAgaGVhZGVySWRzOiB0cnVlLFxuICAgIGhlYWRlclByZWZpeDogJycsXG4gICAgaGlnaGxpZ2h0OiBudWxsLFxuICAgIGhvb2tzOiBudWxsLFxuICAgIGxhbmdQcmVmaXg6ICdsYW5ndWFnZS0nLFxuICAgIG1hbmdsZTogdHJ1ZSxcbiAgICBwZWRhbnRpYzogZmFsc2UsXG4gICAgcmVuZGVyZXI6IG51bGwsXG4gICAgc2FuaXRpemU6IGZhbHNlLFxuICAgIHNhbml0aXplcjogbnVsbCxcbiAgICBzaWxlbnQ6IGZhbHNlLFxuICAgIHNtYXJ0eXBhbnRzOiBmYWxzZSxcbiAgICB0b2tlbml6ZXI6IG51bGwsXG4gICAgd2Fsa1Rva2VuczogbnVsbCxcbiAgICB4aHRtbDogZmFsc2VcbiAgfTtcbn1cbmV4cG9ydHMuZGVmYXVsdHMgPSBnZXREZWZhdWx0cygpO1xuZnVuY3Rpb24gY2hhbmdlRGVmYXVsdHMobmV3RGVmYXVsdHMpIHtcbiAgZXhwb3J0cy5kZWZhdWx0cyA9IG5ld0RlZmF1bHRzO1xufVxuXG4vKipcbiAqIEhlbHBlcnNcbiAqL1xudmFyIGVzY2FwZVRlc3QgPSAvWyY8PlwiJ10vO1xudmFyIGVzY2FwZVJlcGxhY2UgPSBuZXcgUmVnRXhwKGVzY2FwZVRlc3Quc291cmNlLCAnZycpO1xudmFyIGVzY2FwZVRlc3ROb0VuY29kZSA9IC9bPD5cIiddfCYoPyEoI1xcZHsxLDd9fCNbWHhdW2EtZkEtRjAtOV17MSw2fXxcXHcrKTspLztcbnZhciBlc2NhcGVSZXBsYWNlTm9FbmNvZGUgPSBuZXcgUmVnRXhwKGVzY2FwZVRlc3ROb0VuY29kZS5zb3VyY2UsICdnJyk7XG52YXIgZXNjYXBlUmVwbGFjZW1lbnRzID0ge1xuICAnJic6ICcmYW1wOycsXG4gICc8JzogJyZsdDsnLFxuICAnPic6ICcmZ3Q7JyxcbiAgJ1wiJzogJyZxdW90OycsXG4gIFwiJ1wiOiAnJiMzOTsnXG59O1xudmFyIGdldEVzY2FwZVJlcGxhY2VtZW50ID0gZnVuY3Rpb24gZ2V0RXNjYXBlUmVwbGFjZW1lbnQoY2gpIHtcbiAgcmV0dXJuIGVzY2FwZVJlcGxhY2VtZW50c1tjaF07XG59O1xuZnVuY3Rpb24gZXNjYXBlKGh0bWwsIGVuY29kZSkge1xuICBpZiAoZW5jb2RlKSB7XG4gICAgaWYgKGVzY2FwZVRlc3QudGVzdChodG1sKSkge1xuICAgICAgcmV0dXJuIGh0bWwucmVwbGFjZShlc2NhcGVSZXBsYWNlLCBnZXRFc2NhcGVSZXBsYWNlbWVudCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGlmIChlc2NhcGVUZXN0Tm9FbmNvZGUudGVzdChodG1sKSkge1xuICAgICAgcmV0dXJuIGh0bWwucmVwbGFjZShlc2NhcGVSZXBsYWNlTm9FbmNvZGUsIGdldEVzY2FwZVJlcGxhY2VtZW50KTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGh0bWw7XG59XG52YXIgdW5lc2NhcGVUZXN0ID0gLyYoIyg/OlxcZCspfCg/OiN4WzAtOUEtRmEtZl0rKXwoPzpcXHcrKSk7Py9pZztcblxuLyoqXG4gKiBAcGFyYW0ge3N0cmluZ30gaHRtbFxuICovXG5mdW5jdGlvbiB1bmVzY2FwZShodG1sKSB7XG4gIC8vIGV4cGxpY2l0bHkgbWF0Y2ggZGVjaW1hbCwgaGV4LCBhbmQgbmFtZWQgSFRNTCBlbnRpdGllc1xuICByZXR1cm4gaHRtbC5yZXBsYWNlKHVuZXNjYXBlVGVzdCwgZnVuY3Rpb24gKF8sIG4pIHtcbiAgICBuID0gbi50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChuID09PSAnY29sb24nKSByZXR1cm4gJzonO1xuICAgIGlmIChuLmNoYXJBdCgwKSA9PT0gJyMnKSB7XG4gICAgICByZXR1cm4gbi5jaGFyQXQoMSkgPT09ICd4JyA/IFN0cmluZy5mcm9tQ2hhckNvZGUocGFyc2VJbnQobi5zdWJzdHJpbmcoMiksIDE2KSkgOiBTdHJpbmcuZnJvbUNoYXJDb2RlKCtuLnN1YnN0cmluZygxKSk7XG4gICAgfVxuICAgIHJldHVybiAnJztcbiAgfSk7XG59XG52YXIgY2FyZXQgPSAvKF58W15cXFtdKVxcXi9nO1xuXG4vKipcbiAqIEBwYXJhbSB7c3RyaW5nIHwgUmVnRXhwfSByZWdleFxuICogQHBhcmFtIHtzdHJpbmd9IG9wdFxuICovXG5mdW5jdGlvbiBlZGl0KHJlZ2V4LCBvcHQpIHtcbiAgcmVnZXggPSB0eXBlb2YgcmVnZXggPT09ICdzdHJpbmcnID8gcmVnZXggOiByZWdleC5zb3VyY2U7XG4gIG9wdCA9IG9wdCB8fCAnJztcbiAgdmFyIG9iaiA9IHtcbiAgICByZXBsYWNlOiBmdW5jdGlvbiByZXBsYWNlKG5hbWUsIHZhbCkge1xuICAgICAgdmFsID0gdmFsLnNvdXJjZSB8fCB2YWw7XG4gICAgICB2YWwgPSB2YWwucmVwbGFjZShjYXJldCwgJyQxJyk7XG4gICAgICByZWdleCA9IHJlZ2V4LnJlcGxhY2UobmFtZSwgdmFsKTtcbiAgICAgIHJldHVybiBvYmo7XG4gICAgfSxcbiAgICBnZXRSZWdleDogZnVuY3Rpb24gZ2V0UmVnZXgoKSB7XG4gICAgICByZXR1cm4gbmV3IFJlZ0V4cChyZWdleCwgb3B0KTtcbiAgICB9XG4gIH07XG4gIHJldHVybiBvYmo7XG59XG52YXIgbm9uV29yZEFuZENvbG9uVGVzdCA9IC9bXlxcdzpdL2c7XG52YXIgb3JpZ2luSW5kZXBlbmRlbnRVcmwgPSAvXiR8XlthLXpdW2EtejAtOSsuLV0qOnxeWz8jXS9pO1xuXG4vKipcbiAqIEBwYXJhbSB7Ym9vbGVhbn0gc2FuaXRpemVcbiAqIEBwYXJhbSB7c3RyaW5nfSBiYXNlXG4gKiBAcGFyYW0ge3N0cmluZ30gaHJlZlxuICovXG5mdW5jdGlvbiBjbGVhblVybChzYW5pdGl6ZSwgYmFzZSwgaHJlZikge1xuICBpZiAoc2FuaXRpemUpIHtcbiAgICB2YXIgcHJvdDtcbiAgICB0cnkge1xuICAgICAgcHJvdCA9IGRlY29kZVVSSUNvbXBvbmVudCh1bmVzY2FwZShocmVmKSkucmVwbGFjZShub25Xb3JkQW5kQ29sb25UZXN0LCAnJykudG9Mb3dlckNhc2UoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgaWYgKHByb3QuaW5kZXhPZignamF2YXNjcmlwdDonKSA9PT0gMCB8fCBwcm90LmluZGV4T2YoJ3Zic2NyaXB0OicpID09PSAwIHx8IHByb3QuaW5kZXhPZignZGF0YTonKSA9PT0gMCkge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG4gIGlmIChiYXNlICYmICFvcmlnaW5JbmRlcGVuZGVudFVybC50ZXN0KGhyZWYpKSB7XG4gICAgaHJlZiA9IHJlc29sdmVVcmwoYmFzZSwgaHJlZik7XG4gIH1cbiAgdHJ5IHtcbiAgICBocmVmID0gZW5jb2RlVVJJKGhyZWYpLnJlcGxhY2UoLyUyNS9nLCAnJScpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgcmV0dXJuIGhyZWY7XG59XG52YXIgYmFzZVVybHMgPSB7fTtcbnZhciBqdXN0RG9tYWluID0gL15bXjpdKzpcXC8qW14vXSokLztcbnZhciBwcm90b2NvbCA9IC9eKFteOl0rOilbXFxzXFxTXSokLztcbnZhciBkb21haW4gPSAvXihbXjpdKzpcXC8qW14vXSopW1xcc1xcU10qJC87XG5cbi8qKlxuICogQHBhcmFtIHtzdHJpbmd9IGJhc2VcbiAqIEBwYXJhbSB7c3RyaW5nfSBocmVmXG4gKi9cbmZ1bmN0aW9uIHJlc29sdmVVcmwoYmFzZSwgaHJlZikge1xuICBpZiAoIWJhc2VVcmxzWycgJyArIGJhc2VdKSB7XG4gICAgLy8gd2UgY2FuIGlnbm9yZSBldmVyeXRoaW5nIGluIGJhc2UgYWZ0ZXIgdGhlIGxhc3Qgc2xhc2ggb2YgaXRzIHBhdGggY29tcG9uZW50LFxuICAgIC8vIGJ1dCB3ZSBtaWdodCBuZWVkIHRvIGFkZCBfdGhhdF9cbiAgICAvLyBodHRwczovL3Rvb2xzLmlldGYub3JnL2h0bWwvcmZjMzk4NiNzZWN0aW9uLTNcbiAgICBpZiAoanVzdERvbWFpbi50ZXN0KGJhc2UpKSB7XG4gICAgICBiYXNlVXJsc1snICcgKyBiYXNlXSA9IGJhc2UgKyAnLyc7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJhc2VVcmxzWycgJyArIGJhc2VdID0gcnRyaW0oYmFzZSwgJy8nLCB0cnVlKTtcbiAgICB9XG4gIH1cbiAgYmFzZSA9IGJhc2VVcmxzWycgJyArIGJhc2VdO1xuICB2YXIgcmVsYXRpdmVCYXNlID0gYmFzZS5pbmRleE9mKCc6JykgPT09IC0xO1xuICBpZiAoaHJlZi5zdWJzdHJpbmcoMCwgMikgPT09ICcvLycpIHtcbiAgICBpZiAocmVsYXRpdmVCYXNlKSB7XG4gICAgICByZXR1cm4gaHJlZjtcbiAgICB9XG4gICAgcmV0dXJuIGJhc2UucmVwbGFjZShwcm90b2NvbCwgJyQxJykgKyBocmVmO1xuICB9IGVsc2UgaWYgKGhyZWYuY2hhckF0KDApID09PSAnLycpIHtcbiAgICBpZiAocmVsYXRpdmVCYXNlKSB7XG4gICAgICByZXR1cm4gaHJlZjtcbiAgICB9XG4gICAgcmV0dXJuIGJhc2UucmVwbGFjZShkb21haW4sICckMScpICsgaHJlZjtcbiAgfSBlbHNlIHtcbiAgICByZXR1cm4gYmFzZSArIGhyZWY7XG4gIH1cbn1cbnZhciBub29wVGVzdCA9IHtcbiAgZXhlYzogZnVuY3Rpb24gbm9vcFRlc3QoKSB7fVxufTtcbmZ1bmN0aW9uIHNwbGl0Q2VsbHModGFibGVSb3csIGNvdW50KSB7XG4gIC8vIGVuc3VyZSB0aGF0IGV2ZXJ5IGNlbGwtZGVsaW1pdGluZyBwaXBlIGhhcyBhIHNwYWNlXG4gIC8vIGJlZm9yZSBpdCB0byBkaXN0aW5ndWlzaCBpdCBmcm9tIGFuIGVzY2FwZWQgcGlwZVxuICB2YXIgcm93ID0gdGFibGVSb3cucmVwbGFjZSgvXFx8L2csIGZ1bmN0aW9uIChtYXRjaCwgb2Zmc2V0LCBzdHIpIHtcbiAgICAgIHZhciBlc2NhcGVkID0gZmFsc2UsXG4gICAgICAgIGN1cnIgPSBvZmZzZXQ7XG4gICAgICB3aGlsZSAoLS1jdXJyID49IDAgJiYgc3RyW2N1cnJdID09PSAnXFxcXCcpIHtcbiAgICAgICAgZXNjYXBlZCA9ICFlc2NhcGVkO1xuICAgICAgfVxuICAgICAgaWYgKGVzY2FwZWQpIHtcbiAgICAgICAgLy8gb2RkIG51bWJlciBvZiBzbGFzaGVzIG1lYW5zIHwgaXMgZXNjYXBlZFxuICAgICAgICAvLyBzbyB3ZSBsZWF2ZSBpdCBhbG9uZVxuICAgICAgICByZXR1cm4gJ3wnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gYWRkIHNwYWNlIGJlZm9yZSB1bmVzY2FwZWQgfFxuICAgICAgICByZXR1cm4gJyB8JztcbiAgICAgIH1cbiAgICB9KSxcbiAgICBjZWxscyA9IHJvdy5zcGxpdCgvIFxcfC8pO1xuICB2YXIgaSA9IDA7XG5cbiAgLy8gRmlyc3QvbGFzdCBjZWxsIGluIGEgcm93IGNhbm5vdCBiZSBlbXB0eSBpZiBpdCBoYXMgbm8gbGVhZGluZy90cmFpbGluZyBwaXBlXG4gIGlmICghY2VsbHNbMF0udHJpbSgpKSB7XG4gICAgY2VsbHMuc2hpZnQoKTtcbiAgfVxuICBpZiAoY2VsbHMubGVuZ3RoID4gMCAmJiAhY2VsbHNbY2VsbHMubGVuZ3RoIC0gMV0udHJpbSgpKSB7XG4gICAgY2VsbHMucG9wKCk7XG4gIH1cbiAgaWYgKGNlbGxzLmxlbmd0aCA+IGNvdW50KSB7XG4gICAgY2VsbHMuc3BsaWNlKGNvdW50KTtcbiAgfSBlbHNlIHtcbiAgICB3aGlsZSAoY2VsbHMubGVuZ3RoIDwgY291bnQpIHtcbiAgICAgIGNlbGxzLnB1c2goJycpO1xuICAgIH1cbiAgfVxuICBmb3IgKDsgaSA8IGNlbGxzLmxlbmd0aDsgaSsrKSB7XG4gICAgLy8gbGVhZGluZyBvciB0cmFpbGluZyB3aGl0ZXNwYWNlIGlzIGlnbm9yZWQgcGVyIHRoZSBnZm0gc3BlY1xuICAgIGNlbGxzW2ldID0gY2VsbHNbaV0udHJpbSgpLnJlcGxhY2UoL1xcXFxcXHwvZywgJ3wnKTtcbiAgfVxuICByZXR1cm4gY2VsbHM7XG59XG5cbi8qKlxuICogUmVtb3ZlIHRyYWlsaW5nICdjJ3MuIEVxdWl2YWxlbnQgdG8gc3RyLnJlcGxhY2UoL2MqJC8sICcnKS5cbiAqIC9jKiQvIGlzIHZ1bG5lcmFibGUgdG8gUkVET1MuXG4gKlxuICogQHBhcmFtIHtzdHJpbmd9IHN0clxuICogQHBhcmFtIHtzdHJpbmd9IGNcbiAqIEBwYXJhbSB7Ym9vbGVhbn0gaW52ZXJ0IFJlbW92ZSBzdWZmaXggb2Ygbm9uLWMgY2hhcnMgaW5zdGVhZC4gRGVmYXVsdCBmYWxzZXkuXG4gKi9cbmZ1bmN0aW9uIHJ0cmltKHN0ciwgYywgaW52ZXJ0KSB7XG4gIHZhciBsID0gc3RyLmxlbmd0aDtcbiAgaWYgKGwgPT09IDApIHtcbiAgICByZXR1cm4gJyc7XG4gIH1cblxuICAvLyBMZW5ndGggb2Ygc3VmZml4IG1hdGNoaW5nIHRoZSBpbnZlcnQgY29uZGl0aW9uLlxuICB2YXIgc3VmZkxlbiA9IDA7XG5cbiAgLy8gU3RlcCBsZWZ0IHVudGlsIHdlIGZhaWwgdG8gbWF0Y2ggdGhlIGludmVydCBjb25kaXRpb24uXG4gIHdoaWxlIChzdWZmTGVuIDwgbCkge1xuICAgIHZhciBjdXJyQ2hhciA9IHN0ci5jaGFyQXQobCAtIHN1ZmZMZW4gLSAxKTtcbiAgICBpZiAoY3VyckNoYXIgPT09IGMgJiYgIWludmVydCkge1xuICAgICAgc3VmZkxlbisrO1xuICAgIH0gZWxzZSBpZiAoY3VyckNoYXIgIT09IGMgJiYgaW52ZXJ0KSB7XG4gICAgICBzdWZmTGVuKys7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJyZWFrO1xuICAgIH1cbiAgfVxuICByZXR1cm4gc3RyLnNsaWNlKDAsIGwgLSBzdWZmTGVuKTtcbn1cbmZ1bmN0aW9uIGZpbmRDbG9zaW5nQnJhY2tldChzdHIsIGIpIHtcbiAgaWYgKHN0ci5pbmRleE9mKGJbMV0pID09PSAtMSkge1xuICAgIHJldHVybiAtMTtcbiAgfVxuICB2YXIgbCA9IHN0ci5sZW5ndGg7XG4gIHZhciBsZXZlbCA9IDAsXG4gICAgaSA9IDA7XG4gIGZvciAoOyBpIDwgbDsgaSsrKSB7XG4gICAgaWYgKHN0cltpXSA9PT0gJ1xcXFwnKSB7XG4gICAgICBpKys7XG4gICAgfSBlbHNlIGlmIChzdHJbaV0gPT09IGJbMF0pIHtcbiAgICAgIGxldmVsKys7XG4gICAgfSBlbHNlIGlmIChzdHJbaV0gPT09IGJbMV0pIHtcbiAgICAgIGxldmVsLS07XG4gICAgICBpZiAobGV2ZWwgPCAwKSB7XG4gICAgICAgIHJldHVybiBpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuICByZXR1cm4gLTE7XG59XG5mdW5jdGlvbiBjaGVja1Nhbml0aXplRGVwcmVjYXRpb24ob3B0KSB7XG4gIGlmIChvcHQgJiYgb3B0LnNhbml0aXplICYmICFvcHQuc2lsZW50KSB7XG4gICAgY29uc29sZS53YXJuKCdtYXJrZWQoKTogc2FuaXRpemUgYW5kIHNhbml0aXplciBwYXJhbWV0ZXJzIGFyZSBkZXByZWNhdGVkIHNpbmNlIHZlcnNpb24gMC43LjAsIHNob3VsZCBub3QgYmUgdXNlZCBhbmQgd2lsbCBiZSByZW1vdmVkIGluIHRoZSBmdXR1cmUuIFJlYWQgbW9yZSBoZXJlOiBodHRwczovL21hcmtlZC5qcy5vcmcvIy9VU0lOR19BRFZBTkNFRC5tZCNvcHRpb25zJyk7XG4gIH1cbn1cblxuLy8gY29waWVkIGZyb20gaHR0cHM6Ly9zdGFja292ZXJmbG93LmNvbS9hLzU0NTAxMTMvODA2Nzc3XG4vKipcbiAqIEBwYXJhbSB7c3RyaW5nfSBwYXR0ZXJuXG4gKiBAcGFyYW0ge251bWJlcn0gY291bnRcbiAqL1xuZnVuY3Rpb24gcmVwZWF0U3RyaW5nKHBhdHRlcm4sIGNvdW50KSB7XG4gIGlmIChjb3VudCA8IDEpIHtcbiAgICByZXR1cm4gJyc7XG4gIH1cbiAgdmFyIHJlc3VsdCA9ICcnO1xuICB3aGlsZSAoY291bnQgPiAxKSB7XG4gICAgaWYgKGNvdW50ICYgMSkge1xuICAgICAgcmVzdWx0ICs9IHBhdHRlcm47XG4gICAgfVxuICAgIGNvdW50ID4+PSAxO1xuICAgIHBhdHRlcm4gKz0gcGF0dGVybjtcbiAgfVxuICByZXR1cm4gcmVzdWx0ICsgcGF0dGVybjtcbn1cblxuZnVuY3Rpb24gb3V0cHV0TGluayhjYXAsIGxpbmssIHJhdywgbGV4ZXIpIHtcbiAgdmFyIGhyZWYgPSBsaW5rLmhyZWY7XG4gIHZhciB0aXRsZSA9IGxpbmsudGl0bGUgPyBlc2NhcGUobGluay50aXRsZSkgOiBudWxsO1xuICB2YXIgdGV4dCA9IGNhcFsxXS5yZXBsYWNlKC9cXFxcKFtcXFtcXF1dKS9nLCAnJDEnKTtcbiAgaWYgKGNhcFswXS5jaGFyQXQoMCkgIT09ICchJykge1xuICAgIGxleGVyLnN0YXRlLmluTGluayA9IHRydWU7XG4gICAgdmFyIHRva2VuID0ge1xuICAgICAgdHlwZTogJ2xpbmsnLFxuICAgICAgcmF3OiByYXcsXG4gICAgICBocmVmOiBocmVmLFxuICAgICAgdGl0bGU6IHRpdGxlLFxuICAgICAgdGV4dDogdGV4dCxcbiAgICAgIHRva2VuczogbGV4ZXIuaW5saW5lVG9rZW5zKHRleHQpXG4gICAgfTtcbiAgICBsZXhlci5zdGF0ZS5pbkxpbmsgPSBmYWxzZTtcbiAgICByZXR1cm4gdG9rZW47XG4gIH1cbiAgcmV0dXJuIHtcbiAgICB0eXBlOiAnaW1hZ2UnLFxuICAgIHJhdzogcmF3LFxuICAgIGhyZWY6IGhyZWYsXG4gICAgdGl0bGU6IHRpdGxlLFxuICAgIHRleHQ6IGVzY2FwZSh0ZXh0KVxuICB9O1xufVxuZnVuY3Rpb24gaW5kZW50Q29kZUNvbXBlbnNhdGlvbihyYXcsIHRleHQpIHtcbiAgdmFyIG1hdGNoSW5kZW50VG9Db2RlID0gcmF3Lm1hdGNoKC9eKFxccyspKD86YGBgKS8pO1xuICBpZiAobWF0Y2hJbmRlbnRUb0NvZGUgPT09IG51bGwpIHtcbiAgICByZXR1cm4gdGV4dDtcbiAgfVxuICB2YXIgaW5kZW50VG9Db2RlID0gbWF0Y2hJbmRlbnRUb0NvZGVbMV07XG4gIHJldHVybiB0ZXh0LnNwbGl0KCdcXG4nKS5tYXAoZnVuY3Rpb24gKG5vZGUpIHtcbiAgICB2YXIgbWF0Y2hJbmRlbnRJbk5vZGUgPSBub2RlLm1hdGNoKC9eXFxzKy8pO1xuICAgIGlmIChtYXRjaEluZGVudEluTm9kZSA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIG5vZGU7XG4gICAgfVxuICAgIHZhciBpbmRlbnRJbk5vZGUgPSBtYXRjaEluZGVudEluTm9kZVswXTtcbiAgICBpZiAoaW5kZW50SW5Ob2RlLmxlbmd0aCA+PSBpbmRlbnRUb0NvZGUubGVuZ3RoKSB7XG4gICAgICByZXR1cm4gbm9kZS5zbGljZShpbmRlbnRUb0NvZGUubGVuZ3RoKTtcbiAgICB9XG4gICAgcmV0dXJuIG5vZGU7XG4gIH0pLmpvaW4oJ1xcbicpO1xufVxuXG4vKipcbiAqIFRva2VuaXplclxuICovXG52YXIgVG9rZW5pemVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gVG9rZW5pemVyKG9wdGlvbnMpIHtcbiAgICB0aGlzLm9wdGlvbnMgPSBvcHRpb25zIHx8IGV4cG9ydHMuZGVmYXVsdHM7XG4gIH1cbiAgdmFyIF9wcm90byA9IFRva2VuaXplci5wcm90b3R5cGU7XG4gIF9wcm90by5zcGFjZSA9IGZ1bmN0aW9uIHNwYWNlKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLm5ld2xpbmUuZXhlYyhzcmMpO1xuICAgIGlmIChjYXAgJiYgY2FwWzBdLmxlbmd0aCA+IDApIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdzcGFjZScsXG4gICAgICAgIHJhdzogY2FwWzBdXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmNvZGUgPSBmdW5jdGlvbiBjb2RlKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmNvZGUuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciB0ZXh0ID0gY2FwWzBdLnJlcGxhY2UoL14gezEsNH0vZ20sICcnKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdjb2RlJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIGNvZGVCbG9ja1N0eWxlOiAnaW5kZW50ZWQnLFxuICAgICAgICB0ZXh0OiAhdGhpcy5vcHRpb25zLnBlZGFudGljID8gcnRyaW0odGV4dCwgJ1xcbicpIDogdGV4dFxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5mZW5jZXMgPSBmdW5jdGlvbiBmZW5jZXMoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2suZmVuY2VzLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgcmF3ID0gY2FwWzBdO1xuICAgICAgdmFyIHRleHQgPSBpbmRlbnRDb2RlQ29tcGVuc2F0aW9uKHJhdywgY2FwWzNdIHx8ICcnKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdjb2RlJyxcbiAgICAgICAgcmF3OiByYXcsXG4gICAgICAgIGxhbmc6IGNhcFsyXSA/IGNhcFsyXS50cmltKCkucmVwbGFjZSh0aGlzLnJ1bGVzLmlubGluZS5fZXNjYXBlcywgJyQxJykgOiBjYXBbMl0sXG4gICAgICAgIHRleHQ6IHRleHRcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uaGVhZGluZyA9IGZ1bmN0aW9uIGhlYWRpbmcoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2suaGVhZGluZy5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgdmFyIHRleHQgPSBjYXBbMl0udHJpbSgpO1xuXG4gICAgICAvLyByZW1vdmUgdHJhaWxpbmcgI3NcbiAgICAgIGlmICgvIyQvLnRlc3QodGV4dCkpIHtcbiAgICAgICAgdmFyIHRyaW1tZWQgPSBydHJpbSh0ZXh0LCAnIycpO1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljKSB7XG4gICAgICAgICAgdGV4dCA9IHRyaW1tZWQudHJpbSgpO1xuICAgICAgICB9IGVsc2UgaWYgKCF0cmltbWVkIHx8IC8gJC8udGVzdCh0cmltbWVkKSkge1xuICAgICAgICAgIC8vIENvbW1vbk1hcmsgcmVxdWlyZXMgc3BhY2UgYmVmb3JlIHRyYWlsaW5nICNzXG4gICAgICAgICAgdGV4dCA9IHRyaW1tZWQudHJpbSgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAnaGVhZGluZycsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICBkZXB0aDogY2FwWzFdLmxlbmd0aCxcbiAgICAgICAgdGV4dDogdGV4dCxcbiAgICAgICAgdG9rZW5zOiB0aGlzLmxleGVyLmlubGluZSh0ZXh0KVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5ociA9IGZ1bmN0aW9uIGhyKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmhyLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAnaHInLFxuICAgICAgICByYXc6IGNhcFswXVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5ibG9ja3F1b3RlID0gZnVuY3Rpb24gYmxvY2txdW90ZShzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5ibG9jay5ibG9ja3F1b3RlLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dCA9IGNhcFswXS5yZXBsYWNlKC9eICo+WyBcXHRdPy9nbSwgJycpO1xuICAgICAgdmFyIHRvcCA9IHRoaXMubGV4ZXIuc3RhdGUudG9wO1xuICAgICAgdGhpcy5sZXhlci5zdGF0ZS50b3AgPSB0cnVlO1xuICAgICAgdmFyIHRva2VucyA9IHRoaXMubGV4ZXIuYmxvY2tUb2tlbnModGV4dCk7XG4gICAgICB0aGlzLmxleGVyLnN0YXRlLnRvcCA9IHRvcDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdibG9ja3F1b3RlJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRva2VuczogdG9rZW5zLFxuICAgICAgICB0ZXh0OiB0ZXh0XG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmxpc3QgPSBmdW5jdGlvbiBsaXN0KHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmxpc3QuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciByYXcsIGlzdGFzaywgaXNjaGVja2VkLCBpbmRlbnQsIGksIGJsYW5rTGluZSwgZW5kc1dpdGhCbGFua0xpbmUsIGxpbmUsIG5leHRMaW5lLCByYXdMaW5lLCBpdGVtQ29udGVudHMsIGVuZEVhcmx5O1xuICAgICAgdmFyIGJ1bGwgPSBjYXBbMV0udHJpbSgpO1xuICAgICAgdmFyIGlzb3JkZXJlZCA9IGJ1bGwubGVuZ3RoID4gMTtcbiAgICAgIHZhciBsaXN0ID0ge1xuICAgICAgICB0eXBlOiAnbGlzdCcsXG4gICAgICAgIHJhdzogJycsXG4gICAgICAgIG9yZGVyZWQ6IGlzb3JkZXJlZCxcbiAgICAgICAgc3RhcnQ6IGlzb3JkZXJlZCA/ICtidWxsLnNsaWNlKDAsIC0xKSA6ICcnLFxuICAgICAgICBsb29zZTogZmFsc2UsXG4gICAgICAgIGl0ZW1zOiBbXVxuICAgICAgfTtcbiAgICAgIGJ1bGwgPSBpc29yZGVyZWQgPyBcIlxcXFxkezEsOX1cXFxcXCIgKyBidWxsLnNsaWNlKC0xKSA6IFwiXFxcXFwiICsgYnVsbDtcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMucGVkYW50aWMpIHtcbiAgICAgICAgYnVsbCA9IGlzb3JkZXJlZCA/IGJ1bGwgOiAnWyorLV0nO1xuICAgICAgfVxuXG4gICAgICAvLyBHZXQgbmV4dCBsaXN0IGl0ZW1cbiAgICAgIHZhciBpdGVtUmVnZXggPSBuZXcgUmVnRXhwKFwiXiggezAsM31cIiArIGJ1bGwgKyBcIikoKD86W1xcdCBdW15cXFxcbl0qKT8oPzpcXFxcbnwkKSlcIik7XG5cbiAgICAgIC8vIENoZWNrIGlmIGN1cnJlbnQgYnVsbGV0IHBvaW50IGNhbiBzdGFydCBhIG5ldyBMaXN0IEl0ZW1cbiAgICAgIHdoaWxlIChzcmMpIHtcbiAgICAgICAgZW5kRWFybHkgPSBmYWxzZTtcbiAgICAgICAgaWYgKCEoY2FwID0gaXRlbVJlZ2V4LmV4ZWMoc3JjKSkpIHtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgICBpZiAodGhpcy5ydWxlcy5ibG9jay5oci50ZXN0KHNyYykpIHtcbiAgICAgICAgICAvLyBFbmQgbGlzdCBpZiBidWxsZXQgd2FzIGFjdHVhbGx5IEhSIChwb3NzaWJseSBtb3ZlIGludG8gaXRlbVJlZ2V4PylcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgICByYXcgPSBjYXBbMF07XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcocmF3Lmxlbmd0aCk7XG4gICAgICAgIGxpbmUgPSBjYXBbMl0uc3BsaXQoJ1xcbicsIDEpWzBdLnJlcGxhY2UoL15cXHQrLywgZnVuY3Rpb24gKHQpIHtcbiAgICAgICAgICByZXR1cm4gJyAnLnJlcGVhdCgzICogdC5sZW5ndGgpO1xuICAgICAgICB9KTtcbiAgICAgICAgbmV4dExpbmUgPSBzcmMuc3BsaXQoJ1xcbicsIDEpWzBdO1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljKSB7XG4gICAgICAgICAgaW5kZW50ID0gMjtcbiAgICAgICAgICBpdGVtQ29udGVudHMgPSBsaW5lLnRyaW1MZWZ0KCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaW5kZW50ID0gY2FwWzJdLnNlYXJjaCgvW14gXS8pOyAvLyBGaW5kIGZpcnN0IG5vbi1zcGFjZSBjaGFyXG4gICAgICAgICAgaW5kZW50ID0gaW5kZW50ID4gNCA/IDEgOiBpbmRlbnQ7IC8vIFRyZWF0IGluZGVudGVkIGNvZGUgYmxvY2tzICg+IDQgc3BhY2VzKSBhcyBoYXZpbmcgb25seSAxIGluZGVudFxuICAgICAgICAgIGl0ZW1Db250ZW50cyA9IGxpbmUuc2xpY2UoaW5kZW50KTtcbiAgICAgICAgICBpbmRlbnQgKz0gY2FwWzFdLmxlbmd0aDtcbiAgICAgICAgfVxuICAgICAgICBibGFua0xpbmUgPSBmYWxzZTtcbiAgICAgICAgaWYgKCFsaW5lICYmIC9eICokLy50ZXN0KG5leHRMaW5lKSkge1xuICAgICAgICAgIC8vIEl0ZW1zIGJlZ2luIHdpdGggYXQgbW9zdCBvbmUgYmxhbmsgbGluZVxuICAgICAgICAgIHJhdyArPSBuZXh0TGluZSArICdcXG4nO1xuICAgICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcobmV4dExpbmUubGVuZ3RoICsgMSk7XG4gICAgICAgICAgZW5kRWFybHkgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIGlmICghZW5kRWFybHkpIHtcbiAgICAgICAgICB2YXIgbmV4dEJ1bGxldFJlZ2V4ID0gbmV3IFJlZ0V4cChcIl4gezAsXCIgKyBNYXRoLm1pbigzLCBpbmRlbnQgLSAxKSArIFwifSg/OlsqKy1dfFxcXFxkezEsOX1bLildKSgoPzpbIFxcdF1bXlxcXFxuXSopPyg/OlxcXFxufCQpKVwiKTtcbiAgICAgICAgICB2YXIgaHJSZWdleCA9IG5ldyBSZWdFeHAoXCJeIHswLFwiICsgTWF0aC5taW4oMywgaW5kZW50IC0gMSkgKyBcIn0oKD86LSAqKXszLH18KD86XyAqKXszLH18KD86XFxcXCogKil7Myx9KSg/OlxcXFxuK3wkKVwiKTtcbiAgICAgICAgICB2YXIgZmVuY2VzQmVnaW5SZWdleCA9IG5ldyBSZWdFeHAoXCJeIHswLFwiICsgTWF0aC5taW4oMywgaW5kZW50IC0gMSkgKyBcIn0oPzpgYGB8fn5+KVwiKTtcbiAgICAgICAgICB2YXIgaGVhZGluZ0JlZ2luUmVnZXggPSBuZXcgUmVnRXhwKFwiXiB7MCxcIiArIE1hdGgubWluKDMsIGluZGVudCAtIDEpICsgXCJ9I1wiKTtcblxuICAgICAgICAgIC8vIENoZWNrIGlmIGZvbGxvd2luZyBsaW5lcyBzaG91bGQgYmUgaW5jbHVkZWQgaW4gTGlzdCBJdGVtXG4gICAgICAgICAgd2hpbGUgKHNyYykge1xuICAgICAgICAgICAgcmF3TGluZSA9IHNyYy5zcGxpdCgnXFxuJywgMSlbMF07XG4gICAgICAgICAgICBuZXh0TGluZSA9IHJhd0xpbmU7XG5cbiAgICAgICAgICAgIC8vIFJlLWFsaWduIHRvIGZvbGxvdyBjb21tb25tYXJrIG5lc3RpbmcgcnVsZXNcbiAgICAgICAgICAgIGlmICh0aGlzLm9wdGlvbnMucGVkYW50aWMpIHtcbiAgICAgICAgICAgICAgbmV4dExpbmUgPSBuZXh0TGluZS5yZXBsYWNlKC9eIHsxLDR9KD89KCB7NH0pKlteIF0pL2csICcgICcpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAvLyBFbmQgbGlzdCBpdGVtIGlmIGZvdW5kIGNvZGUgZmVuY2VzXG4gICAgICAgICAgICBpZiAoZmVuY2VzQmVnaW5SZWdleC50ZXN0KG5leHRMaW5lKSkge1xuICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gRW5kIGxpc3QgaXRlbSBpZiBmb3VuZCBzdGFydCBvZiBuZXcgaGVhZGluZ1xuICAgICAgICAgICAgaWYgKGhlYWRpbmdCZWdpblJlZ2V4LnRlc3QobmV4dExpbmUpKSB7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAvLyBFbmQgbGlzdCBpdGVtIGlmIGZvdW5kIHN0YXJ0IG9mIG5ldyBidWxsZXRcbiAgICAgICAgICAgIGlmIChuZXh0QnVsbGV0UmVnZXgudGVzdChuZXh0TGluZSkpIHtcbiAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIEhvcml6b250YWwgcnVsZSBmb3VuZFxuICAgICAgICAgICAgaWYgKGhyUmVnZXgudGVzdChzcmMpKSB7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKG5leHRMaW5lLnNlYXJjaCgvW14gXS8pID49IGluZGVudCB8fCAhbmV4dExpbmUudHJpbSgpKSB7XG4gICAgICAgICAgICAgIC8vIERlZGVudCBpZiBwb3NzaWJsZVxuICAgICAgICAgICAgICBpdGVtQ29udGVudHMgKz0gJ1xcbicgKyBuZXh0TGluZS5zbGljZShpbmRlbnQpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgLy8gbm90IGVub3VnaCBpbmRlbnRhdGlvblxuICAgICAgICAgICAgICBpZiAoYmxhbmtMaW5lKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAvLyBwYXJhZ3JhcGggY29udGludWF0aW9uIHVubGVzcyBsYXN0IGxpbmUgd2FzIGEgZGlmZmVyZW50IGJsb2NrIGxldmVsIGVsZW1lbnRcbiAgICAgICAgICAgICAgaWYgKGxpbmUuc2VhcmNoKC9bXiBdLykgPj0gNCkge1xuICAgICAgICAgICAgICAgIC8vIGluZGVudGVkIGNvZGUgYmxvY2tcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBpZiAoZmVuY2VzQmVnaW5SZWdleC50ZXN0KGxpbmUpKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgaWYgKGhlYWRpbmdCZWdpblJlZ2V4LnRlc3QobGluZSkpIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBpZiAoaHJSZWdleC50ZXN0KGxpbmUpKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgaXRlbUNvbnRlbnRzICs9ICdcXG4nICsgbmV4dExpbmU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoIWJsYW5rTGluZSAmJiAhbmV4dExpbmUudHJpbSgpKSB7XG4gICAgICAgICAgICAgIC8vIENoZWNrIGlmIGN1cnJlbnQgbGluZSBpcyBibGFua1xuICAgICAgICAgICAgICBibGFua0xpbmUgPSB0cnVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3ICs9IHJhd0xpbmUgKyAnXFxuJztcbiAgICAgICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcocmF3TGluZS5sZW5ndGggKyAxKTtcbiAgICAgICAgICAgIGxpbmUgPSBuZXh0TGluZS5zbGljZShpbmRlbnQpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAoIWxpc3QubG9vc2UpIHtcbiAgICAgICAgICAvLyBJZiB0aGUgcHJldmlvdXMgaXRlbSBlbmRlZCB3aXRoIGEgYmxhbmsgbGluZSwgdGhlIGxpc3QgaXMgbG9vc2VcbiAgICAgICAgICBpZiAoZW5kc1dpdGhCbGFua0xpbmUpIHtcbiAgICAgICAgICAgIGxpc3QubG9vc2UgPSB0cnVlO1xuICAgICAgICAgIH0gZWxzZSBpZiAoL1xcbiAqXFxuICokLy50ZXN0KHJhdykpIHtcbiAgICAgICAgICAgIGVuZHNXaXRoQmxhbmtMaW5lID0gdHJ1ZTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBDaGVjayBmb3IgdGFzayBsaXN0IGl0ZW1zXG4gICAgICAgIGlmICh0aGlzLm9wdGlvbnMuZ2ZtKSB7XG4gICAgICAgICAgaXN0YXNrID0gL15cXFtbIHhYXVxcXSAvLmV4ZWMoaXRlbUNvbnRlbnRzKTtcbiAgICAgICAgICBpZiAoaXN0YXNrKSB7XG4gICAgICAgICAgICBpc2NoZWNrZWQgPSBpc3Rhc2tbMF0gIT09ICdbIF0gJztcbiAgICAgICAgICAgIGl0ZW1Db250ZW50cyA9IGl0ZW1Db250ZW50cy5yZXBsYWNlKC9eXFxbWyB4WF1cXF0gKy8sICcnKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgbGlzdC5pdGVtcy5wdXNoKHtcbiAgICAgICAgICB0eXBlOiAnbGlzdF9pdGVtJyxcbiAgICAgICAgICByYXc6IHJhdyxcbiAgICAgICAgICB0YXNrOiAhIWlzdGFzayxcbiAgICAgICAgICBjaGVja2VkOiBpc2NoZWNrZWQsXG4gICAgICAgICAgbG9vc2U6IGZhbHNlLFxuICAgICAgICAgIHRleHQ6IGl0ZW1Db250ZW50c1xuICAgICAgICB9KTtcbiAgICAgICAgbGlzdC5yYXcgKz0gcmF3O1xuICAgICAgfVxuXG4gICAgICAvLyBEbyBub3QgY29uc3VtZSBuZXdsaW5lcyBhdCBlbmQgb2YgZmluYWwgaXRlbS4gQWx0ZXJuYXRpdmVseSwgbWFrZSBpdGVtUmVnZXggKnN0YXJ0KiB3aXRoIGFueSBuZXdsaW5lcyB0byBzaW1wbGlmeS9zcGVlZCB1cCBlbmRzV2l0aEJsYW5rTGluZSBsb2dpY1xuICAgICAgbGlzdC5pdGVtc1tsaXN0Lml0ZW1zLmxlbmd0aCAtIDFdLnJhdyA9IHJhdy50cmltUmlnaHQoKTtcbiAgICAgIGxpc3QuaXRlbXNbbGlzdC5pdGVtcy5sZW5ndGggLSAxXS50ZXh0ID0gaXRlbUNvbnRlbnRzLnRyaW1SaWdodCgpO1xuICAgICAgbGlzdC5yYXcgPSBsaXN0LnJhdy50cmltUmlnaHQoKTtcbiAgICAgIHZhciBsID0gbGlzdC5pdGVtcy5sZW5ndGg7XG5cbiAgICAgIC8vIEl0ZW0gY2hpbGQgdG9rZW5zIGhhbmRsZWQgaGVyZSBhdCBlbmQgYmVjYXVzZSB3ZSBuZWVkZWQgdG8gaGF2ZSB0aGUgZmluYWwgaXRlbSB0byB0cmltIGl0IGZpcnN0XG4gICAgICBmb3IgKGkgPSAwOyBpIDwgbDsgaSsrKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUudG9wID0gZmFsc2U7XG4gICAgICAgIGxpc3QuaXRlbXNbaV0udG9rZW5zID0gdGhpcy5sZXhlci5ibG9ja1Rva2VucyhsaXN0Lml0ZW1zW2ldLnRleHQsIFtdKTtcbiAgICAgICAgaWYgKCFsaXN0Lmxvb3NlKSB7XG4gICAgICAgICAgLy8gQ2hlY2sgaWYgbGlzdCBzaG91bGQgYmUgbG9vc2VcbiAgICAgICAgICB2YXIgc3BhY2VycyA9IGxpc3QuaXRlbXNbaV0udG9rZW5zLmZpbHRlcihmdW5jdGlvbiAodCkge1xuICAgICAgICAgICAgcmV0dXJuIHQudHlwZSA9PT0gJ3NwYWNlJztcbiAgICAgICAgICB9KTtcbiAgICAgICAgICB2YXIgaGFzTXVsdGlwbGVMaW5lQnJlYWtzID0gc3BhY2Vycy5sZW5ndGggPiAwICYmIHNwYWNlcnMuc29tZShmdW5jdGlvbiAodCkge1xuICAgICAgICAgICAgcmV0dXJuIC9cXG4uKlxcbi8udGVzdCh0LnJhdyk7XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgbGlzdC5sb29zZSA9IGhhc011bHRpcGxlTGluZUJyZWFrcztcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBTZXQgYWxsIGl0ZW1zIHRvIGxvb3NlIGlmIGxpc3QgaXMgbG9vc2VcbiAgICAgIGlmIChsaXN0Lmxvb3NlKSB7XG4gICAgICAgIGZvciAoaSA9IDA7IGkgPCBsOyBpKyspIHtcbiAgICAgICAgICBsaXN0Lml0ZW1zW2ldLmxvb3NlID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgcmV0dXJuIGxpc3Q7XG4gICAgfVxuICB9O1xuICBfcHJvdG8uaHRtbCA9IGZ1bmN0aW9uIGh0bWwoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2suaHRtbC5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgdmFyIHRva2VuID0ge1xuICAgICAgICB0eXBlOiAnaHRtbCcsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICBwcmU6ICF0aGlzLm9wdGlvbnMuc2FuaXRpemVyICYmIChjYXBbMV0gPT09ICdwcmUnIHx8IGNhcFsxXSA9PT0gJ3NjcmlwdCcgfHwgY2FwWzFdID09PSAnc3R5bGUnKSxcbiAgICAgICAgdGV4dDogY2FwWzBdXG4gICAgICB9O1xuICAgICAgaWYgKHRoaXMub3B0aW9ucy5zYW5pdGl6ZSkge1xuICAgICAgICB2YXIgdGV4dCA9IHRoaXMub3B0aW9ucy5zYW5pdGl6ZXIgPyB0aGlzLm9wdGlvbnMuc2FuaXRpemVyKGNhcFswXSkgOiBlc2NhcGUoY2FwWzBdKTtcbiAgICAgICAgdG9rZW4udHlwZSA9ICdwYXJhZ3JhcGgnO1xuICAgICAgICB0b2tlbi50ZXh0ID0gdGV4dDtcbiAgICAgICAgdG9rZW4udG9rZW5zID0gdGhpcy5sZXhlci5pbmxpbmUodGV4dCk7XG4gICAgICB9XG4gICAgICByZXR1cm4gdG9rZW47XG4gICAgfVxuICB9O1xuICBfcHJvdG8uZGVmID0gZnVuY3Rpb24gZGVmKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmRlZi5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgdmFyIHRhZyA9IGNhcFsxXS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1xccysvZywgJyAnKTtcbiAgICAgIHZhciBocmVmID0gY2FwWzJdID8gY2FwWzJdLnJlcGxhY2UoL148KC4qKT4kLywgJyQxJykucmVwbGFjZSh0aGlzLnJ1bGVzLmlubGluZS5fZXNjYXBlcywgJyQxJykgOiAnJztcbiAgICAgIHZhciB0aXRsZSA9IGNhcFszXSA/IGNhcFszXS5zdWJzdHJpbmcoMSwgY2FwWzNdLmxlbmd0aCAtIDEpLnJlcGxhY2UodGhpcy5ydWxlcy5pbmxpbmUuX2VzY2FwZXMsICckMScpIDogY2FwWzNdO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2RlZicsXG4gICAgICAgIHRhZzogdGFnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgaHJlZjogaHJlZixcbiAgICAgICAgdGl0bGU6IHRpdGxlXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLnRhYmxlID0gZnVuY3Rpb24gdGFibGUoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2sudGFibGUuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciBpdGVtID0ge1xuICAgICAgICB0eXBlOiAndGFibGUnLFxuICAgICAgICBoZWFkZXI6IHNwbGl0Q2VsbHMoY2FwWzFdKS5tYXAoZnVuY3Rpb24gKGMpIHtcbiAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgdGV4dDogY1xuICAgICAgICAgIH07XG4gICAgICAgIH0pLFxuICAgICAgICBhbGlnbjogY2FwWzJdLnJlcGxhY2UoL14gKnxcXHwgKiQvZywgJycpLnNwbGl0KC8gKlxcfCAqLyksXG4gICAgICAgIHJvd3M6IGNhcFszXSAmJiBjYXBbM10udHJpbSgpID8gY2FwWzNdLnJlcGxhY2UoL1xcblsgXFx0XSokLywgJycpLnNwbGl0KCdcXG4nKSA6IFtdXG4gICAgICB9O1xuICAgICAgaWYgKGl0ZW0uaGVhZGVyLmxlbmd0aCA9PT0gaXRlbS5hbGlnbi5sZW5ndGgpIHtcbiAgICAgICAgaXRlbS5yYXcgPSBjYXBbMF07XG4gICAgICAgIHZhciBsID0gaXRlbS5hbGlnbi5sZW5ndGg7XG4gICAgICAgIHZhciBpLCBqLCBrLCByb3c7XG4gICAgICAgIGZvciAoaSA9IDA7IGkgPCBsOyBpKyspIHtcbiAgICAgICAgICBpZiAoL14gKi0rOiAqJC8udGVzdChpdGVtLmFsaWduW2ldKSkge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9ICdyaWdodCc7XG4gICAgICAgICAgfSBlbHNlIGlmICgvXiAqOi0rOiAqJC8udGVzdChpdGVtLmFsaWduW2ldKSkge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9ICdjZW50ZXInO1xuICAgICAgICAgIH0gZWxzZSBpZiAoL14gKjotKyAqJC8udGVzdChpdGVtLmFsaWduW2ldKSkge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9ICdsZWZ0JztcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9IG51bGw7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGwgPSBpdGVtLnJvd3MubGVuZ3RoO1xuICAgICAgICBmb3IgKGkgPSAwOyBpIDwgbDsgaSsrKSB7XG4gICAgICAgICAgaXRlbS5yb3dzW2ldID0gc3BsaXRDZWxscyhpdGVtLnJvd3NbaV0sIGl0ZW0uaGVhZGVyLmxlbmd0aCkubWFwKGZ1bmN0aW9uIChjKSB7XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICB0ZXh0OiBjXG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH0pO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gcGFyc2UgY2hpbGQgdG9rZW5zIGluc2lkZSBoZWFkZXJzIGFuZCBjZWxsc1xuXG4gICAgICAgIC8vIGhlYWRlciBjaGlsZCB0b2tlbnNcbiAgICAgICAgbCA9IGl0ZW0uaGVhZGVyLmxlbmd0aDtcbiAgICAgICAgZm9yIChqID0gMDsgaiA8IGw7IGorKykge1xuICAgICAgICAgIGl0ZW0uaGVhZGVyW2pdLnRva2VucyA9IHRoaXMubGV4ZXIuaW5saW5lKGl0ZW0uaGVhZGVyW2pdLnRleHQpO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gY2VsbCBjaGlsZCB0b2tlbnNcbiAgICAgICAgbCA9IGl0ZW0ucm93cy5sZW5ndGg7XG4gICAgICAgIGZvciAoaiA9IDA7IGogPCBsOyBqKyspIHtcbiAgICAgICAgICByb3cgPSBpdGVtLnJvd3Nbal07XG4gICAgICAgICAgZm9yIChrID0gMDsgayA8IHJvdy5sZW5ndGg7IGsrKykge1xuICAgICAgICAgICAgcm93W2tdLnRva2VucyA9IHRoaXMubGV4ZXIuaW5saW5lKHJvd1trXS50ZXh0KTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGl0ZW07XG4gICAgICB9XG4gICAgfVxuICB9O1xuICBfcHJvdG8ubGhlYWRpbmcgPSBmdW5jdGlvbiBsaGVhZGluZyhzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5ibG9jay5saGVhZGluZy5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2hlYWRpbmcnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgZGVwdGg6IGNhcFsyXS5jaGFyQXQoMCkgPT09ICc9JyA/IDEgOiAyLFxuICAgICAgICB0ZXh0OiBjYXBbMV0sXG4gICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmUoY2FwWzFdKVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5wYXJhZ3JhcGggPSBmdW5jdGlvbiBwYXJhZ3JhcGgoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2sucGFyYWdyYXBoLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dCA9IGNhcFsxXS5jaGFyQXQoY2FwWzFdLmxlbmd0aCAtIDEpID09PSAnXFxuJyA/IGNhcFsxXS5zbGljZSgwLCAtMSkgOiBjYXBbMV07XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAncGFyYWdyYXBoJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IHRleHQsXG4gICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmUodGV4dClcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8udGV4dCA9IGZ1bmN0aW9uIHRleHQoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2sudGV4dC5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ3RleHQnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgdGV4dDogY2FwWzBdLFxuICAgICAgICB0b2tlbnM6IHRoaXMubGV4ZXIuaW5saW5lKGNhcFswXSlcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uZXNjYXBlID0gZnVuY3Rpb24gZXNjYXBlJDEoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuaW5saW5lLmVzY2FwZS5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2VzY2FwZScsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICB0ZXh0OiBlc2NhcGUoY2FwWzFdKVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by50YWcgPSBmdW5jdGlvbiB0YWcoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuaW5saW5lLnRhZy5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgaWYgKCF0aGlzLmxleGVyLnN0YXRlLmluTGluayAmJiAvXjxhIC9pLnRlc3QoY2FwWzBdKSkge1xuICAgICAgICB0aGlzLmxleGVyLnN0YXRlLmluTGluayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMubGV4ZXIuc3RhdGUuaW5MaW5rICYmIC9ePFxcL2E+L2kudGVzdChjYXBbMF0pKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUuaW5MaW5rID0gZmFsc2U7XG4gICAgICB9XG4gICAgICBpZiAoIXRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayAmJiAvXjwocHJlfGNvZGV8a2JkfHNjcmlwdCkoXFxzfD4pL2kudGVzdChjYXBbMF0pKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayAmJiAvXjxcXC8ocHJlfGNvZGV8a2JkfHNjcmlwdCkoXFxzfD4pL2kudGVzdChjYXBbMF0pKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayA9IGZhbHNlO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogdGhpcy5vcHRpb25zLnNhbml0aXplID8gJ3RleHQnIDogJ2h0bWwnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgaW5MaW5rOiB0aGlzLmxleGVyLnN0YXRlLmluTGluayxcbiAgICAgICAgaW5SYXdCbG9jazogdGhpcy5sZXhlci5zdGF0ZS5pblJhd0Jsb2NrLFxuICAgICAgICB0ZXh0OiB0aGlzLm9wdGlvbnMuc2FuaXRpemUgPyB0aGlzLm9wdGlvbnMuc2FuaXRpemVyID8gdGhpcy5vcHRpb25zLnNhbml0aXplcihjYXBbMF0pIDogZXNjYXBlKGNhcFswXSkgOiBjYXBbMF1cbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8ubGluayA9IGZ1bmN0aW9uIGxpbmsoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuaW5saW5lLmxpbmsuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciB0cmltbWVkVXJsID0gY2FwWzJdLnRyaW0oKTtcbiAgICAgIGlmICghdGhpcy5vcHRpb25zLnBlZGFudGljICYmIC9ePC8udGVzdCh0cmltbWVkVXJsKSkge1xuICAgICAgICAvLyBjb21tb25tYXJrIHJlcXVpcmVzIG1hdGNoaW5nIGFuZ2xlIGJyYWNrZXRzXG4gICAgICAgIGlmICghLz4kLy50ZXN0KHRyaW1tZWRVcmwpKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gZW5kaW5nIGFuZ2xlIGJyYWNrZXQgY2Fubm90IGJlIGVzY2FwZWRcbiAgICAgICAgdmFyIHJ0cmltU2xhc2ggPSBydHJpbSh0cmltbWVkVXJsLnNsaWNlKDAsIC0xKSwgJ1xcXFwnKTtcbiAgICAgICAgaWYgKCh0cmltbWVkVXJsLmxlbmd0aCAtIHJ0cmltU2xhc2gubGVuZ3RoKSAlIDIgPT09IDApIHtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIGZpbmQgY2xvc2luZyBwYXJlbnRoZXNpc1xuICAgICAgICB2YXIgbGFzdFBhcmVuSW5kZXggPSBmaW5kQ2xvc2luZ0JyYWNrZXQoY2FwWzJdLCAnKCknKTtcbiAgICAgICAgaWYgKGxhc3RQYXJlbkluZGV4ID4gLTEpIHtcbiAgICAgICAgICB2YXIgc3RhcnQgPSBjYXBbMF0uaW5kZXhPZignIScpID09PSAwID8gNSA6IDQ7XG4gICAgICAgICAgdmFyIGxpbmtMZW4gPSBzdGFydCArIGNhcFsxXS5sZW5ndGggKyBsYXN0UGFyZW5JbmRleDtcbiAgICAgICAgICBjYXBbMl0gPSBjYXBbMl0uc3Vic3RyaW5nKDAsIGxhc3RQYXJlbkluZGV4KTtcbiAgICAgICAgICBjYXBbMF0gPSBjYXBbMF0uc3Vic3RyaW5nKDAsIGxpbmtMZW4pLnRyaW0oKTtcbiAgICAgICAgICBjYXBbM10gPSAnJztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdmFyIGhyZWYgPSBjYXBbMl07XG4gICAgICB2YXIgdGl0bGUgPSAnJztcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMucGVkYW50aWMpIHtcbiAgICAgICAgLy8gc3BsaXQgcGVkYW50aWMgaHJlZiBhbmQgdGl0bGVcbiAgICAgICAgdmFyIGxpbmsgPSAvXihbXidcIl0qW15cXHNdKVxccysoWydcIl0pKC4qKVxcMi8uZXhlYyhocmVmKTtcbiAgICAgICAgaWYgKGxpbmspIHtcbiAgICAgICAgICBocmVmID0gbGlua1sxXTtcbiAgICAgICAgICB0aXRsZSA9IGxpbmtbM107XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRpdGxlID0gY2FwWzNdID8gY2FwWzNdLnNsaWNlKDEsIC0xKSA6ICcnO1xuICAgICAgfVxuICAgICAgaHJlZiA9IGhyZWYudHJpbSgpO1xuICAgICAgaWYgKC9ePC8udGVzdChocmVmKSkge1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljICYmICEvPiQvLnRlc3QodHJpbW1lZFVybCkpIHtcbiAgICAgICAgICAvLyBwZWRhbnRpYyBhbGxvd3Mgc3RhcnRpbmcgYW5nbGUgYnJhY2tldCB3aXRob3V0IGVuZGluZyBhbmdsZSBicmFja2V0XG4gICAgICAgICAgaHJlZiA9IGhyZWYuc2xpY2UoMSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaHJlZiA9IGhyZWYuc2xpY2UoMSwgLTEpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICByZXR1cm4gb3V0cHV0TGluayhjYXAsIHtcbiAgICAgICAgaHJlZjogaHJlZiA/IGhyZWYucmVwbGFjZSh0aGlzLnJ1bGVzLmlubGluZS5fZXNjYXBlcywgJyQxJykgOiBocmVmLFxuICAgICAgICB0aXRsZTogdGl0bGUgPyB0aXRsZS5yZXBsYWNlKHRoaXMucnVsZXMuaW5saW5lLl9lc2NhcGVzLCAnJDEnKSA6IHRpdGxlXG4gICAgICB9LCBjYXBbMF0sIHRoaXMubGV4ZXIpO1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLnJlZmxpbmsgPSBmdW5jdGlvbiByZWZsaW5rKHNyYywgbGlua3MpIHtcbiAgICB2YXIgY2FwO1xuICAgIGlmICgoY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUucmVmbGluay5leGVjKHNyYykpIHx8IChjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS5ub2xpbmsuZXhlYyhzcmMpKSkge1xuICAgICAgdmFyIGxpbmsgPSAoY2FwWzJdIHx8IGNhcFsxXSkucmVwbGFjZSgvXFxzKy9nLCAnICcpO1xuICAgICAgbGluayA9IGxpbmtzW2xpbmsudG9Mb3dlckNhc2UoKV07XG4gICAgICBpZiAoIWxpbmspIHtcbiAgICAgICAgdmFyIHRleHQgPSBjYXBbMF0uY2hhckF0KDApO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHR5cGU6ICd0ZXh0JyxcbiAgICAgICAgICByYXc6IHRleHQsXG4gICAgICAgICAgdGV4dDogdGV4dFxuICAgICAgICB9O1xuICAgICAgfVxuICAgICAgcmV0dXJuIG91dHB1dExpbmsoY2FwLCBsaW5rLCBjYXBbMF0sIHRoaXMubGV4ZXIpO1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmVtU3Ryb25nID0gZnVuY3Rpb24gZW1TdHJvbmcoc3JjLCBtYXNrZWRTcmMsIHByZXZDaGFyKSB7XG4gICAgaWYgKHByZXZDaGFyID09PSB2b2lkIDApIHtcbiAgICAgIHByZXZDaGFyID0gJyc7XG4gICAgfVxuICAgIHZhciBtYXRjaCA9IHRoaXMucnVsZXMuaW5saW5lLmVtU3Ryb25nLmxEZWxpbS5leGVjKHNyYyk7XG4gICAgaWYgKCFtYXRjaCkgcmV0dXJuO1xuXG4gICAgLy8gXyBjYW4ndCBiZSBiZXR3ZWVuIHR3byBhbHBoYW51bWVyaWNzLiBcXHB7TH1cXHB7Tn0gaW5jbHVkZXMgbm9uLWVuZ2xpc2ggYWxwaGFiZXQvbnVtYmVycyBhcyB3ZWxsXG4gICAgaWYgKG1hdGNoWzNdICYmIHByZXZDaGFyLm1hdGNoKC8oPzpbMC05QS1aYS16XFx4QUFcXHhCMlxceEIzXFx4QjVcXHhCOVxceEJBXFx4QkMtXFx4QkVcXHhDMC1cXHhENlxceEQ4LVxceEY2XFx4RjgtXFx1MDJDMVxcdTAyQzYtXFx1MDJEMVxcdTAyRTAtXFx1MDJFNFxcdTAyRUNcXHUwMkVFXFx1MDM3MC1cXHUwMzc0XFx1MDM3NlxcdTAzNzdcXHUwMzdBLVxcdTAzN0RcXHUwMzdGXFx1MDM4NlxcdTAzODgtXFx1MDM4QVxcdTAzOENcXHUwMzhFLVxcdTAzQTFcXHUwM0EzLVxcdTAzRjVcXHUwM0Y3LVxcdTA0ODFcXHUwNDhBLVxcdTA1MkZcXHUwNTMxLVxcdTA1NTZcXHUwNTU5XFx1MDU2MC1cXHUwNTg4XFx1MDVEMC1cXHUwNUVBXFx1MDVFRi1cXHUwNUYyXFx1MDYyMC1cXHUwNjRBXFx1MDY2MC1cXHUwNjY5XFx1MDY2RVxcdTA2NkZcXHUwNjcxLVxcdTA2RDNcXHUwNkQ1XFx1MDZFNVxcdTA2RTZcXHUwNkVFLVxcdTA2RkNcXHUwNkZGXFx1MDcxMFxcdTA3MTItXFx1MDcyRlxcdTA3NEQtXFx1MDdBNVxcdTA3QjFcXHUwN0MwLVxcdTA3RUFcXHUwN0Y0XFx1MDdGNVxcdTA3RkFcXHUwODAwLVxcdTA4MTVcXHUwODFBXFx1MDgyNFxcdTA4MjhcXHUwODQwLVxcdTA4NThcXHUwODYwLVxcdTA4NkFcXHUwODcwLVxcdTA4ODdcXHUwODg5LVxcdTA4OEVcXHUwOEEwLVxcdTA4QzlcXHUwOTA0LVxcdTA5MzlcXHUwOTNEXFx1MDk1MFxcdTA5NTgtXFx1MDk2MVxcdTA5NjYtXFx1MDk2RlxcdTA5NzEtXFx1MDk4MFxcdTA5ODUtXFx1MDk4Q1xcdTA5OEZcXHUwOTkwXFx1MDk5My1cXHUwOUE4XFx1MDlBQS1cXHUwOUIwXFx1MDlCMlxcdTA5QjYtXFx1MDlCOVxcdTA5QkRcXHUwOUNFXFx1MDlEQ1xcdTA5RERcXHUwOURGLVxcdTA5RTFcXHUwOUU2LVxcdTA5RjFcXHUwOUY0LVxcdTA5RjlcXHUwOUZDXFx1MEEwNS1cXHUwQTBBXFx1MEEwRlxcdTBBMTBcXHUwQTEzLVxcdTBBMjhcXHUwQTJBLVxcdTBBMzBcXHUwQTMyXFx1MEEzM1xcdTBBMzVcXHUwQTM2XFx1MEEzOFxcdTBBMzlcXHUwQTU5LVxcdTBBNUNcXHUwQTVFXFx1MEE2Ni1cXHUwQTZGXFx1MEE3Mi1cXHUwQTc0XFx1MEE4NS1cXHUwQThEXFx1MEE4Ri1cXHUwQTkxXFx1MEE5My1cXHUwQUE4XFx1MEFBQS1cXHUwQUIwXFx1MEFCMlxcdTBBQjNcXHUwQUI1LVxcdTBBQjlcXHUwQUJEXFx1MEFEMFxcdTBBRTBcXHUwQUUxXFx1MEFFNi1cXHUwQUVGXFx1MEFGOVxcdTBCMDUtXFx1MEIwQ1xcdTBCMEZcXHUwQjEwXFx1MEIxMy1cXHUwQjI4XFx1MEIyQS1cXHUwQjMwXFx1MEIzMlxcdTBCMzNcXHUwQjM1LVxcdTBCMzlcXHUwQjNEXFx1MEI1Q1xcdTBCNURcXHUwQjVGLVxcdTBCNjFcXHUwQjY2LVxcdTBCNkZcXHUwQjcxLVxcdTBCNzdcXHUwQjgzXFx1MEI4NS1cXHUwQjhBXFx1MEI4RS1cXHUwQjkwXFx1MEI5Mi1cXHUwQjk1XFx1MEI5OVxcdTBCOUFcXHUwQjlDXFx1MEI5RVxcdTBCOUZcXHUwQkEzXFx1MEJBNFxcdTBCQTgtXFx1MEJBQVxcdTBCQUUtXFx1MEJCOVxcdTBCRDBcXHUwQkU2LVxcdTBCRjJcXHUwQzA1LVxcdTBDMENcXHUwQzBFLVxcdTBDMTBcXHUwQzEyLVxcdTBDMjhcXHUwQzJBLVxcdTBDMzlcXHUwQzNEXFx1MEM1OC1cXHUwQzVBXFx1MEM1RFxcdTBDNjBcXHUwQzYxXFx1MEM2Ni1cXHUwQzZGXFx1MEM3OC1cXHUwQzdFXFx1MEM4MFxcdTBDODUtXFx1MEM4Q1xcdTBDOEUtXFx1MEM5MFxcdTBDOTItXFx1MENBOFxcdTBDQUEtXFx1MENCM1xcdTBDQjUtXFx1MENCOVxcdTBDQkRcXHUwQ0REXFx1MENERVxcdTBDRTBcXHUwQ0UxXFx1MENFNi1cXHUwQ0VGXFx1MENGMVxcdTBDRjJcXHUwRDA0LVxcdTBEMENcXHUwRDBFLVxcdTBEMTBcXHUwRDEyLVxcdTBEM0FcXHUwRDNEXFx1MEQ0RVxcdTBENTQtXFx1MEQ1NlxcdTBENTgtXFx1MEQ2MVxcdTBENjYtXFx1MEQ3OFxcdTBEN0EtXFx1MEQ3RlxcdTBEODUtXFx1MEQ5NlxcdTBEOUEtXFx1MERCMVxcdTBEQjMtXFx1MERCQlxcdTBEQkRcXHUwREMwLVxcdTBEQzZcXHUwREU2LVxcdTBERUZcXHUwRTAxLVxcdTBFMzBcXHUwRTMyXFx1MEUzM1xcdTBFNDAtXFx1MEU0NlxcdTBFNTAtXFx1MEU1OVxcdTBFODFcXHUwRTgyXFx1MEU4NFxcdTBFODYtXFx1MEU4QVxcdTBFOEMtXFx1MEVBM1xcdTBFQTVcXHUwRUE3LVxcdTBFQjBcXHUwRUIyXFx1MEVCM1xcdTBFQkRcXHUwRUMwLVxcdTBFQzRcXHUwRUM2XFx1MEVEMC1cXHUwRUQ5XFx1MEVEQy1cXHUwRURGXFx1MEYwMFxcdTBGMjAtXFx1MEYzM1xcdTBGNDAtXFx1MEY0N1xcdTBGNDktXFx1MEY2Q1xcdTBGODgtXFx1MEY4Q1xcdTEwMDAtXFx1MTAyQVxcdTEwM0YtXFx1MTA0OVxcdTEwNTAtXFx1MTA1NVxcdTEwNUEtXFx1MTA1RFxcdTEwNjFcXHUxMDY1XFx1MTA2NlxcdTEwNkUtXFx1MTA3MFxcdTEwNzUtXFx1MTA4MVxcdTEwOEVcXHUxMDkwLVxcdTEwOTlcXHUxMEEwLVxcdTEwQzVcXHUxMEM3XFx1MTBDRFxcdTEwRDAtXFx1MTBGQVxcdTEwRkMtXFx1MTI0OFxcdTEyNEEtXFx1MTI0RFxcdTEyNTAtXFx1MTI1NlxcdTEyNThcXHUxMjVBLVxcdTEyNURcXHUxMjYwLVxcdTEyODhcXHUxMjhBLVxcdTEyOERcXHUxMjkwLVxcdTEyQjBcXHUxMkIyLVxcdTEyQjVcXHUxMkI4LVxcdTEyQkVcXHUxMkMwXFx1MTJDMi1cXHUxMkM1XFx1MTJDOC1cXHUxMkQ2XFx1MTJEOC1cXHUxMzEwXFx1MTMxMi1cXHUxMzE1XFx1MTMxOC1cXHUxMzVBXFx1MTM2OS1cXHUxMzdDXFx1MTM4MC1cXHUxMzhGXFx1MTNBMC1cXHUxM0Y1XFx1MTNGOC1cXHUxM0ZEXFx1MTQwMS1cXHUxNjZDXFx1MTY2Ri1cXHUxNjdGXFx1MTY4MS1cXHUxNjlBXFx1MTZBMC1cXHUxNkVBXFx1MTZFRS1cXHUxNkY4XFx1MTcwMC1cXHUxNzExXFx1MTcxRi1cXHUxNzMxXFx1MTc0MC1cXHUxNzUxXFx1MTc2MC1cXHUxNzZDXFx1MTc2RS1cXHUxNzcwXFx1MTc4MC1cXHUxN0IzXFx1MTdEN1xcdTE3RENcXHUxN0UwLVxcdTE3RTlcXHUxN0YwLVxcdTE3RjlcXHUxODEwLVxcdTE4MTlcXHUxODIwLVxcdTE4NzhcXHUxODgwLVxcdTE4ODRcXHUxODg3LVxcdTE4QThcXHUxOEFBXFx1MThCMC1cXHUxOEY1XFx1MTkwMC1cXHUxOTFFXFx1MTk0Ni1cXHUxOTZEXFx1MTk3MC1cXHUxOTc0XFx1MTk4MC1cXHUxOUFCXFx1MTlCMC1cXHUxOUM5XFx1MTlEMC1cXHUxOURBXFx1MUEwMC1cXHUxQTE2XFx1MUEyMC1cXHUxQTU0XFx1MUE4MC1cXHUxQTg5XFx1MUE5MC1cXHUxQTk5XFx1MUFBN1xcdTFCMDUtXFx1MUIzM1xcdTFCNDUtXFx1MUI0Q1xcdTFCNTAtXFx1MUI1OVxcdTFCODMtXFx1MUJBMFxcdTFCQUUtXFx1MUJFNVxcdTFDMDAtXFx1MUMyM1xcdTFDNDAtXFx1MUM0OVxcdTFDNEQtXFx1MUM3RFxcdTFDODAtXFx1MUM4OFxcdTFDOTAtXFx1MUNCQVxcdTFDQkQtXFx1MUNCRlxcdTFDRTktXFx1MUNFQ1xcdTFDRUUtXFx1MUNGM1xcdTFDRjVcXHUxQ0Y2XFx1MUNGQVxcdTFEMDAtXFx1MURCRlxcdTFFMDAtXFx1MUYxNVxcdTFGMTgtXFx1MUYxRFxcdTFGMjAtXFx1MUY0NVxcdTFGNDgtXFx1MUY0RFxcdTFGNTAtXFx1MUY1N1xcdTFGNTlcXHUxRjVCXFx1MUY1RFxcdTFGNUYtXFx1MUY3RFxcdTFGODAtXFx1MUZCNFxcdTFGQjYtXFx1MUZCQ1xcdTFGQkVcXHUxRkMyLVxcdTFGQzRcXHUxRkM2LVxcdTFGQ0NcXHUxRkQwLVxcdTFGRDNcXHUxRkQ2LVxcdTFGREJcXHUxRkUwLVxcdTFGRUNcXHUxRkYyLVxcdTFGRjRcXHUxRkY2LVxcdTFGRkNcXHUyMDcwXFx1MjA3MVxcdTIwNzQtXFx1MjA3OVxcdTIwN0YtXFx1MjA4OVxcdTIwOTAtXFx1MjA5Q1xcdTIxMDJcXHUyMTA3XFx1MjEwQS1cXHUyMTEzXFx1MjExNVxcdTIxMTktXFx1MjExRFxcdTIxMjRcXHUyMTI2XFx1MjEyOFxcdTIxMkEtXFx1MjEyRFxcdTIxMkYtXFx1MjEzOVxcdTIxM0MtXFx1MjEzRlxcdTIxNDUtXFx1MjE0OVxcdTIxNEVcXHUyMTUwLVxcdTIxODlcXHUyNDYwLVxcdTI0OUJcXHUyNEVBLVxcdTI0RkZcXHUyNzc2LVxcdTI3OTNcXHUyQzAwLVxcdTJDRTRcXHUyQ0VCLVxcdTJDRUVcXHUyQ0YyXFx1MkNGM1xcdTJDRkRcXHUyRDAwLVxcdTJEMjVcXHUyRDI3XFx1MkQyRFxcdTJEMzAtXFx1MkQ2N1xcdTJENkZcXHUyRDgwLVxcdTJEOTZcXHUyREEwLVxcdTJEQTZcXHUyREE4LVxcdTJEQUVcXHUyREIwLVxcdTJEQjZcXHUyREI4LVxcdTJEQkVcXHUyREMwLVxcdTJEQzZcXHUyREM4LVxcdTJEQ0VcXHUyREQwLVxcdTJERDZcXHUyREQ4LVxcdTJEREVcXHUyRTJGXFx1MzAwNS1cXHUzMDA3XFx1MzAyMS1cXHUzMDI5XFx1MzAzMS1cXHUzMDM1XFx1MzAzOC1cXHUzMDNDXFx1MzA0MS1cXHUzMDk2XFx1MzA5RC1cXHUzMDlGXFx1MzBBMS1cXHUzMEZBXFx1MzBGQy1cXHUzMEZGXFx1MzEwNS1cXHUzMTJGXFx1MzEzMS1cXHUzMThFXFx1MzE5Mi1cXHUzMTk1XFx1MzFBMC1cXHUzMUJGXFx1MzFGMC1cXHUzMUZGXFx1MzIyMC1cXHUzMjI5XFx1MzI0OC1cXHUzMjRGXFx1MzI1MS1cXHUzMjVGXFx1MzI4MC1cXHUzMjg5XFx1MzJCMS1cXHUzMkJGXFx1MzQwMC1cXHU0REJGXFx1NEUwMC1cXHVBNDhDXFx1QTREMC1cXHVBNEZEXFx1QTUwMC1cXHVBNjBDXFx1QTYxMC1cXHVBNjJCXFx1QTY0MC1cXHVBNjZFXFx1QTY3Ri1cXHVBNjlEXFx1QTZBMC1cXHVBNkVGXFx1QTcxNy1cXHVBNzFGXFx1QTcyMi1cXHVBNzg4XFx1QTc4Qi1cXHVBN0NBXFx1QTdEMFxcdUE3RDFcXHVBN0QzXFx1QTdENS1cXHVBN0Q5XFx1QTdGMi1cXHVBODAxXFx1QTgwMy1cXHVBODA1XFx1QTgwNy1cXHVBODBBXFx1QTgwQy1cXHVBODIyXFx1QTgzMC1cXHVBODM1XFx1QTg0MC1cXHVBODczXFx1QTg4Mi1cXHVBOEIzXFx1QThEMC1cXHVBOEQ5XFx1QThGMi1cXHVBOEY3XFx1QThGQlxcdUE4RkRcXHVBOEZFXFx1QTkwMC1cXHVBOTI1XFx1QTkzMC1cXHVBOTQ2XFx1QTk2MC1cXHVBOTdDXFx1QTk4NC1cXHVBOUIyXFx1QTlDRi1cXHVBOUQ5XFx1QTlFMC1cXHVBOUU0XFx1QTlFNi1cXHVBOUZFXFx1QUEwMC1cXHVBQTI4XFx1QUE0MC1cXHVBQTQyXFx1QUE0NC1cXHVBQTRCXFx1QUE1MC1cXHVBQTU5XFx1QUE2MC1cXHVBQTc2XFx1QUE3QVxcdUFBN0UtXFx1QUFBRlxcdUFBQjFcXHVBQUI1XFx1QUFCNlxcdUFBQjktXFx1QUFCRFxcdUFBQzBcXHVBQUMyXFx1QUFEQi1cXHVBQUREXFx1QUFFMC1cXHVBQUVBXFx1QUFGMi1cXHVBQUY0XFx1QUIwMS1cXHVBQjA2XFx1QUIwOS1cXHVBQjBFXFx1QUIxMS1cXHVBQjE2XFx1QUIyMC1cXHVBQjI2XFx1QUIyOC1cXHVBQjJFXFx1QUIzMC1cXHVBQjVBXFx1QUI1Qy1cXHVBQjY5XFx1QUI3MC1cXHVBQkUyXFx1QUJGMC1cXHVBQkY5XFx1QUMwMC1cXHVEN0EzXFx1RDdCMC1cXHVEN0M2XFx1RDdDQi1cXHVEN0ZCXFx1RjkwMC1cXHVGQTZEXFx1RkE3MC1cXHVGQUQ5XFx1RkIwMC1cXHVGQjA2XFx1RkIxMy1cXHVGQjE3XFx1RkIxRFxcdUZCMUYtXFx1RkIyOFxcdUZCMkEtXFx1RkIzNlxcdUZCMzgtXFx1RkIzQ1xcdUZCM0VcXHVGQjQwXFx1RkI0MVxcdUZCNDNcXHVGQjQ0XFx1RkI0Ni1cXHVGQkIxXFx1RkJEMy1cXHVGRDNEXFx1RkQ1MC1cXHVGRDhGXFx1RkQ5Mi1cXHVGREM3XFx1RkRGMC1cXHVGREZCXFx1RkU3MC1cXHVGRTc0XFx1RkU3Ni1cXHVGRUZDXFx1RkYxMC1cXHVGRjE5XFx1RkYyMS1cXHVGRjNBXFx1RkY0MS1cXHVGRjVBXFx1RkY2Ni1cXHVGRkJFXFx1RkZDMi1cXHVGRkM3XFx1RkZDQS1cXHVGRkNGXFx1RkZEMi1cXHVGRkQ3XFx1RkZEQS1cXHVGRkRDXXxcXHVEODAwW1xcdURDMDAtXFx1REMwQlxcdURDMEQtXFx1REMyNlxcdURDMjgtXFx1REMzQVxcdURDM0NcXHVEQzNEXFx1REMzRi1cXHVEQzREXFx1REM1MC1cXHVEQzVEXFx1REM4MC1cXHVEQ0ZBXFx1REQwNy1cXHVERDMzXFx1REQ0MC1cXHVERDc4XFx1REQ4QVxcdUREOEJcXHVERTgwLVxcdURFOUNcXHVERUEwLVxcdURFRDBcXHVERUUxLVxcdURFRkJcXHVERjAwLVxcdURGMjNcXHVERjJELVxcdURGNEFcXHVERjUwLVxcdURGNzVcXHVERjgwLVxcdURGOURcXHVERkEwLVxcdURGQzNcXHVERkM4LVxcdURGQ0ZcXHVERkQxLVxcdURGRDVdfFxcdUQ4MDFbXFx1REMwMC1cXHVEQzlEXFx1RENBMC1cXHVEQ0E5XFx1RENCMC1cXHVEQ0QzXFx1RENEOC1cXHVEQ0ZCXFx1REQwMC1cXHVERDI3XFx1REQzMC1cXHVERDYzXFx1REQ3MC1cXHVERDdBXFx1REQ3Qy1cXHVERDhBXFx1REQ4Qy1cXHVERDkyXFx1REQ5NFxcdUREOTVcXHVERDk3LVxcdUREQTFcXHVEREEzLVxcdUREQjFcXHVEREIzLVxcdUREQjlcXHVEREJCXFx1RERCQ1xcdURFMDAtXFx1REYzNlxcdURGNDAtXFx1REY1NVxcdURGNjAtXFx1REY2N1xcdURGODAtXFx1REY4NVxcdURGODctXFx1REZCMFxcdURGQjItXFx1REZCQV18XFx1RDgwMltcXHVEQzAwLVxcdURDMDVcXHVEQzA4XFx1REMwQS1cXHVEQzM1XFx1REMzN1xcdURDMzhcXHVEQzNDXFx1REMzRi1cXHVEQzU1XFx1REM1OC1cXHVEQzc2XFx1REM3OS1cXHVEQzlFXFx1RENBNy1cXHVEQ0FGXFx1RENFMC1cXHVEQ0YyXFx1RENGNFxcdURDRjVcXHVEQ0ZCLVxcdUREMUJcXHVERDIwLVxcdUREMzlcXHVERDgwLVxcdUREQjdcXHVEREJDLVxcdUREQ0ZcXHVEREQyLVxcdURFMDBcXHVERTEwLVxcdURFMTNcXHVERTE1LVxcdURFMTdcXHVERTE5LVxcdURFMzVcXHVERTQwLVxcdURFNDhcXHVERTYwLVxcdURFN0VcXHVERTgwLVxcdURFOUZcXHVERUMwLVxcdURFQzdcXHVERUM5LVxcdURFRTRcXHVERUVCLVxcdURFRUZcXHVERjAwLVxcdURGMzVcXHVERjQwLVxcdURGNTVcXHVERjU4LVxcdURGNzJcXHVERjc4LVxcdURGOTFcXHVERkE5LVxcdURGQUZdfFxcdUQ4MDNbXFx1REMwMC1cXHVEQzQ4XFx1REM4MC1cXHVEQ0IyXFx1RENDMC1cXHVEQ0YyXFx1RENGQS1cXHVERDIzXFx1REQzMC1cXHVERDM5XFx1REU2MC1cXHVERTdFXFx1REU4MC1cXHVERUE5XFx1REVCMFxcdURFQjFcXHVERjAwLVxcdURGMjdcXHVERjMwLVxcdURGNDVcXHVERjUxLVxcdURGNTRcXHVERjcwLVxcdURGODFcXHVERkIwLVxcdURGQ0JcXHVERkUwLVxcdURGRjZdfFxcdUQ4MDRbXFx1REMwMy1cXHVEQzM3XFx1REM1Mi1cXHVEQzZGXFx1REM3MVxcdURDNzJcXHVEQzc1XFx1REM4My1cXHVEQ0FGXFx1RENEMC1cXHVEQ0U4XFx1RENGMC1cXHVEQ0Y5XFx1REQwMy1cXHVERDI2XFx1REQzNi1cXHVERDNGXFx1REQ0NFxcdURENDdcXHVERDUwLVxcdURENzJcXHVERDc2XFx1REQ4My1cXHVEREIyXFx1RERDMS1cXHVEREM0XFx1REREMC1cXHVERERBXFx1REREQ1xcdURERTEtXFx1RERGNFxcdURFMDAtXFx1REUxMVxcdURFMTMtXFx1REUyQlxcdURFODAtXFx1REU4NlxcdURFODhcXHVERThBLVxcdURFOERcXHVERThGLVxcdURFOURcXHVERTlGLVxcdURFQThcXHVERUIwLVxcdURFREVcXHVERUYwLVxcdURFRjlcXHVERjA1LVxcdURGMENcXHVERjBGXFx1REYxMFxcdURGMTMtXFx1REYyOFxcdURGMkEtXFx1REYzMFxcdURGMzJcXHVERjMzXFx1REYzNS1cXHVERjM5XFx1REYzRFxcdURGNTBcXHVERjVELVxcdURGNjFdfFxcdUQ4MDVbXFx1REMwMC1cXHVEQzM0XFx1REM0Ny1cXHVEQzRBXFx1REM1MC1cXHVEQzU5XFx1REM1Ri1cXHVEQzYxXFx1REM4MC1cXHVEQ0FGXFx1RENDNFxcdURDQzVcXHVEQ0M3XFx1RENEMC1cXHVEQ0Q5XFx1REQ4MC1cXHVEREFFXFx1REREOC1cXHVERERCXFx1REUwMC1cXHVERTJGXFx1REU0NFxcdURFNTAtXFx1REU1OVxcdURFODAtXFx1REVBQVxcdURFQjhcXHVERUMwLVxcdURFQzlcXHVERjAwLVxcdURGMUFcXHVERjMwLVxcdURGM0JcXHVERjQwLVxcdURGNDZdfFxcdUQ4MDZbXFx1REMwMC1cXHVEQzJCXFx1RENBMC1cXHVEQ0YyXFx1RENGRi1cXHVERDA2XFx1REQwOVxcdUREMEMtXFx1REQxM1xcdUREMTVcXHVERDE2XFx1REQxOC1cXHVERDJGXFx1REQzRlxcdURENDFcXHVERDUwLVxcdURENTlcXHVEREEwLVxcdUREQTdcXHVEREFBLVxcdURERDBcXHVEREUxXFx1RERFM1xcdURFMDBcXHVERTBCLVxcdURFMzJcXHVERTNBXFx1REU1MFxcdURFNUMtXFx1REU4OVxcdURFOURcXHVERUIwLVxcdURFRjhdfFxcdUQ4MDdbXFx1REMwMC1cXHVEQzA4XFx1REMwQS1cXHVEQzJFXFx1REM0MFxcdURDNTAtXFx1REM2Q1xcdURDNzItXFx1REM4RlxcdUREMDAtXFx1REQwNlxcdUREMDhcXHVERDA5XFx1REQwQi1cXHVERDMwXFx1REQ0NlxcdURENTAtXFx1REQ1OVxcdURENjAtXFx1REQ2NVxcdURENjdcXHVERDY4XFx1REQ2QS1cXHVERDg5XFx1REQ5OFxcdUREQTAtXFx1RERBOVxcdURFRTAtXFx1REVGMlxcdURGQjBcXHVERkMwLVxcdURGRDRdfFxcdUQ4MDhbXFx1REMwMC1cXHVERjk5XXxcXHVEODA5W1xcdURDMDAtXFx1REM2RVxcdURDODAtXFx1REQ0M118XFx1RDgwQltcXHVERjkwLVxcdURGRjBdfFtcXHVEODBDXFx1RDgxQy1cXHVEODIwXFx1RDgyMlxcdUQ4NDAtXFx1RDg2OFxcdUQ4NkEtXFx1RDg2Q1xcdUQ4NkYtXFx1RDg3MlxcdUQ4NzQtXFx1RDg3OVxcdUQ4ODAtXFx1RDg4M11bXFx1REMwMC1cXHVERkZGXXxcXHVEODBEW1xcdURDMDAtXFx1REMyRV18XFx1RDgxMVtcXHVEQzAwLVxcdURFNDZdfFxcdUQ4MUFbXFx1REMwMC1cXHVERTM4XFx1REU0MC1cXHVERTVFXFx1REU2MC1cXHVERTY5XFx1REU3MC1cXHVERUJFXFx1REVDMC1cXHVERUM5XFx1REVEMC1cXHVERUVEXFx1REYwMC1cXHVERjJGXFx1REY0MC1cXHVERjQzXFx1REY1MC1cXHVERjU5XFx1REY1Qi1cXHVERjYxXFx1REY2My1cXHVERjc3XFx1REY3RC1cXHVERjhGXXxcXHVEODFCW1xcdURFNDAtXFx1REU5NlxcdURGMDAtXFx1REY0QVxcdURGNTBcXHVERjkzLVxcdURGOUZcXHVERkUwXFx1REZFMVxcdURGRTNdfFxcdUQ4MjFbXFx1REMwMC1cXHVERkY3XXxcXHVEODIzW1xcdURDMDAtXFx1RENENVxcdUREMDAtXFx1REQwOF18XFx1RDgyQltcXHVERkYwLVxcdURGRjNcXHVERkY1LVxcdURGRkJcXHVERkZEXFx1REZGRV18XFx1RDgyQ1tcXHVEQzAwLVxcdUREMjJcXHVERDUwLVxcdURENTJcXHVERDY0LVxcdURENjdcXHVERDcwLVxcdURFRkJdfFxcdUQ4MkZbXFx1REMwMC1cXHVEQzZBXFx1REM3MC1cXHVEQzdDXFx1REM4MC1cXHVEQzg4XFx1REM5MC1cXHVEQzk5XXxcXHVEODM0W1xcdURFRTAtXFx1REVGM1xcdURGNjAtXFx1REY3OF18XFx1RDgzNVtcXHVEQzAwLVxcdURDNTRcXHVEQzU2LVxcdURDOUNcXHVEQzlFXFx1REM5RlxcdURDQTJcXHVEQ0E1XFx1RENBNlxcdURDQTktXFx1RENBQ1xcdURDQUUtXFx1RENCOVxcdURDQkJcXHVEQ0JELVxcdURDQzNcXHVEQ0M1LVxcdUREMDVcXHVERDA3LVxcdUREMEFcXHVERDBELVxcdUREMTRcXHVERDE2LVxcdUREMUNcXHVERDFFLVxcdUREMzlcXHVERDNCLVxcdUREM0VcXHVERDQwLVxcdURENDRcXHVERDQ2XFx1REQ0QS1cXHVERDUwXFx1REQ1Mi1cXHVERUE1XFx1REVBOC1cXHVERUMwXFx1REVDMi1cXHVERURBXFx1REVEQy1cXHVERUZBXFx1REVGQy1cXHVERjE0XFx1REYxNi1cXHVERjM0XFx1REYzNi1cXHVERjRFXFx1REY1MC1cXHVERjZFXFx1REY3MC1cXHVERjg4XFx1REY4QS1cXHVERkE4XFx1REZBQS1cXHVERkMyXFx1REZDNC1cXHVERkNCXFx1REZDRS1cXHVERkZGXXxcXHVEODM3W1xcdURGMDAtXFx1REYxRV18XFx1RDgzOFtcXHVERDAwLVxcdUREMkNcXHVERDM3LVxcdUREM0RcXHVERDQwLVxcdURENDlcXHVERDRFXFx1REU5MC1cXHVERUFEXFx1REVDMC1cXHVERUVCXFx1REVGMC1cXHVERUY5XXxcXHVEODM5W1xcdURGRTAtXFx1REZFNlxcdURGRTgtXFx1REZFQlxcdURGRURcXHVERkVFXFx1REZGMC1cXHVERkZFXXxcXHVEODNBW1xcdURDMDAtXFx1RENDNFxcdURDQzctXFx1RENDRlxcdUREMDAtXFx1REQ0M1xcdURENEJcXHVERDUwLVxcdURENTldfFxcdUQ4M0JbXFx1REM3MS1cXHVEQ0FCXFx1RENBRC1cXHVEQ0FGXFx1RENCMS1cXHVEQ0I0XFx1REQwMS1cXHVERDJEXFx1REQyRi1cXHVERDNEXFx1REUwMC1cXHVERTAzXFx1REUwNS1cXHVERTFGXFx1REUyMVxcdURFMjJcXHVERTI0XFx1REUyN1xcdURFMjktXFx1REUzMlxcdURFMzQtXFx1REUzN1xcdURFMzlcXHVERTNCXFx1REU0MlxcdURFNDdcXHVERTQ5XFx1REU0QlxcdURFNEQtXFx1REU0RlxcdURFNTFcXHVERTUyXFx1REU1NFxcdURFNTdcXHVERTU5XFx1REU1QlxcdURFNURcXHVERTVGXFx1REU2MVxcdURFNjJcXHVERTY0XFx1REU2Ny1cXHVERTZBXFx1REU2Qy1cXHVERTcyXFx1REU3NC1cXHVERTc3XFx1REU3OS1cXHVERTdDXFx1REU3RVxcdURFODAtXFx1REU4OVxcdURFOEItXFx1REU5QlxcdURFQTEtXFx1REVBM1xcdURFQTUtXFx1REVBOVxcdURFQUItXFx1REVCQl18XFx1RDgzQ1tcXHVERDAwLVxcdUREMENdfFxcdUQ4M0VbXFx1REZGMC1cXHVERkY5XXxcXHVEODY5W1xcdURDMDAtXFx1REVERlxcdURGMDAtXFx1REZGRl18XFx1RDg2RFtcXHVEQzAwLVxcdURGMzhcXHVERjQwLVxcdURGRkZdfFxcdUQ4NkVbXFx1REMwMC1cXHVEQzFEXFx1REMyMC1cXHVERkZGXXxcXHVEODczW1xcdURDMDAtXFx1REVBMVxcdURFQjAtXFx1REZGRl18XFx1RDg3QVtcXHVEQzAwLVxcdURGRTBdfFxcdUQ4N0VbXFx1REMwMC1cXHVERTFEXXxcXHVEODg0W1xcdURDMDAtXFx1REY0QV0pLykpIHJldHVybjtcbiAgICB2YXIgbmV4dENoYXIgPSBtYXRjaFsxXSB8fCBtYXRjaFsyXSB8fCAnJztcbiAgICBpZiAoIW5leHRDaGFyIHx8IG5leHRDaGFyICYmIChwcmV2Q2hhciA9PT0gJycgfHwgdGhpcy5ydWxlcy5pbmxpbmUucHVuY3R1YXRpb24uZXhlYyhwcmV2Q2hhcikpKSB7XG4gICAgICB2YXIgbExlbmd0aCA9IG1hdGNoWzBdLmxlbmd0aCAtIDE7XG4gICAgICB2YXIgckRlbGltLFxuICAgICAgICByTGVuZ3RoLFxuICAgICAgICBkZWxpbVRvdGFsID0gbExlbmd0aCxcbiAgICAgICAgbWlkRGVsaW1Ub3RhbCA9IDA7XG4gICAgICB2YXIgZW5kUmVnID0gbWF0Y2hbMF1bMF0gPT09ICcqJyA/IHRoaXMucnVsZXMuaW5saW5lLmVtU3Ryb25nLnJEZWxpbUFzdCA6IHRoaXMucnVsZXMuaW5saW5lLmVtU3Ryb25nLnJEZWxpbVVuZDtcbiAgICAgIGVuZFJlZy5sYXN0SW5kZXggPSAwO1xuXG4gICAgICAvLyBDbGlwIG1hc2tlZFNyYyB0byBzYW1lIHNlY3Rpb24gb2Ygc3RyaW5nIGFzIHNyYyAobW92ZSB0byBsZXhlcj8pXG4gICAgICBtYXNrZWRTcmMgPSBtYXNrZWRTcmMuc2xpY2UoLTEgKiBzcmMubGVuZ3RoICsgbExlbmd0aCk7XG4gICAgICB3aGlsZSAoKG1hdGNoID0gZW5kUmVnLmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgICByRGVsaW0gPSBtYXRjaFsxXSB8fCBtYXRjaFsyXSB8fCBtYXRjaFszXSB8fCBtYXRjaFs0XSB8fCBtYXRjaFs1XSB8fCBtYXRjaFs2XTtcbiAgICAgICAgaWYgKCFyRGVsaW0pIGNvbnRpbnVlOyAvLyBza2lwIHNpbmdsZSAqIGluIF9fYWJjKmFiY19fXG5cbiAgICAgICAgckxlbmd0aCA9IHJEZWxpbS5sZW5ndGg7XG4gICAgICAgIGlmIChtYXRjaFszXSB8fCBtYXRjaFs0XSkge1xuICAgICAgICAgIC8vIGZvdW5kIGFub3RoZXIgTGVmdCBEZWxpbVxuICAgICAgICAgIGRlbGltVG90YWwgKz0gckxlbmd0aDtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfSBlbHNlIGlmIChtYXRjaFs1XSB8fCBtYXRjaFs2XSkge1xuICAgICAgICAgIC8vIGVpdGhlciBMZWZ0IG9yIFJpZ2h0IERlbGltXG4gICAgICAgICAgaWYgKGxMZW5ndGggJSAzICYmICEoKGxMZW5ndGggKyByTGVuZ3RoKSAlIDMpKSB7XG4gICAgICAgICAgICBtaWREZWxpbVRvdGFsICs9IHJMZW5ndGg7XG4gICAgICAgICAgICBjb250aW51ZTsgLy8gQ29tbW9uTWFyayBFbXBoYXNpcyBSdWxlcyA5LTEwXG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgZGVsaW1Ub3RhbCAtPSByTGVuZ3RoO1xuICAgICAgICBpZiAoZGVsaW1Ub3RhbCA+IDApIGNvbnRpbnVlOyAvLyBIYXZlbid0IGZvdW5kIGVub3VnaCBjbG9zaW5nIGRlbGltaXRlcnNcblxuICAgICAgICAvLyBSZW1vdmUgZXh0cmEgY2hhcmFjdGVycy4gKmEqKiogLT4gKmEqXG4gICAgICAgIHJMZW5ndGggPSBNYXRoLm1pbihyTGVuZ3RoLCByTGVuZ3RoICsgZGVsaW1Ub3RhbCArIG1pZERlbGltVG90YWwpO1xuICAgICAgICB2YXIgcmF3ID0gc3JjLnNsaWNlKDAsIGxMZW5ndGggKyBtYXRjaC5pbmRleCArIChtYXRjaFswXS5sZW5ndGggLSByRGVsaW0ubGVuZ3RoKSArIHJMZW5ndGgpO1xuXG4gICAgICAgIC8vIENyZWF0ZSBgZW1gIGlmIHNtYWxsZXN0IGRlbGltaXRlciBoYXMgb2RkIGNoYXIgY291bnQuICphKioqXG4gICAgICAgIGlmIChNYXRoLm1pbihsTGVuZ3RoLCByTGVuZ3RoKSAlIDIpIHtcbiAgICAgICAgICB2YXIgX3RleHQgPSByYXcuc2xpY2UoMSwgLTEpO1xuICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICB0eXBlOiAnZW0nLFxuICAgICAgICAgICAgcmF3OiByYXcsXG4gICAgICAgICAgICB0ZXh0OiBfdGV4dCxcbiAgICAgICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmVUb2tlbnMoX3RleHQpXG4gICAgICAgICAgfTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIENyZWF0ZSAnc3Ryb25nJyBpZiBzbWFsbGVzdCBkZWxpbWl0ZXIgaGFzIGV2ZW4gY2hhciBjb3VudC4gKiphKioqXG4gICAgICAgIHZhciB0ZXh0ID0gcmF3LnNsaWNlKDIsIC0yKTtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICB0eXBlOiAnc3Ryb25nJyxcbiAgICAgICAgICByYXc6IHJhdyxcbiAgICAgICAgICB0ZXh0OiB0ZXh0LFxuICAgICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmVUb2tlbnModGV4dClcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gIH07XG4gIF9wcm90by5jb2Rlc3BhbiA9IGZ1bmN0aW9uIGNvZGVzcGFuKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS5jb2RlLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dCA9IGNhcFsyXS5yZXBsYWNlKC9cXG4vZywgJyAnKTtcbiAgICAgIHZhciBoYXNOb25TcGFjZUNoYXJzID0gL1teIF0vLnRlc3QodGV4dCk7XG4gICAgICB2YXIgaGFzU3BhY2VDaGFyc09uQm90aEVuZHMgPSAvXiAvLnRlc3QodGV4dCkgJiYgLyAkLy50ZXN0KHRleHQpO1xuICAgICAgaWYgKGhhc05vblNwYWNlQ2hhcnMgJiYgaGFzU3BhY2VDaGFyc09uQm90aEVuZHMpIHtcbiAgICAgICAgdGV4dCA9IHRleHQuc3Vic3RyaW5nKDEsIHRleHQubGVuZ3RoIC0gMSk7XG4gICAgICB9XG4gICAgICB0ZXh0ID0gZXNjYXBlKHRleHQsIHRydWUpO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2NvZGVzcGFuJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IHRleHRcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uYnIgPSBmdW5jdGlvbiBicihzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUuYnIuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdicicsXG4gICAgICAgIHJhdzogY2FwWzBdXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmRlbCA9IGZ1bmN0aW9uIGRlbChzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUuZGVsLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAnZGVsJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IGNhcFsyXSxcbiAgICAgICAgdG9rZW5zOiB0aGlzLmxleGVyLmlubGluZVRva2VucyhjYXBbMl0pXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmF1dG9saW5rID0gZnVuY3Rpb24gYXV0b2xpbmsoc3JjLCBtYW5nbGUpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUuYXV0b2xpbmsuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciB0ZXh0LCBocmVmO1xuICAgICAgaWYgKGNhcFsyXSA9PT0gJ0AnKSB7XG4gICAgICAgIHRleHQgPSBlc2NhcGUodGhpcy5vcHRpb25zLm1hbmdsZSA/IG1hbmdsZShjYXBbMV0pIDogY2FwWzFdKTtcbiAgICAgICAgaHJlZiA9ICdtYWlsdG86JyArIHRleHQ7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0ZXh0ID0gZXNjYXBlKGNhcFsxXSk7XG4gICAgICAgIGhyZWYgPSB0ZXh0O1xuICAgICAgfVxuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2xpbmsnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgdGV4dDogdGV4dCxcbiAgICAgICAgaHJlZjogaHJlZixcbiAgICAgICAgdG9rZW5zOiBbe1xuICAgICAgICAgIHR5cGU6ICd0ZXh0JyxcbiAgICAgICAgICByYXc6IHRleHQsXG4gICAgICAgICAgdGV4dDogdGV4dFxuICAgICAgICB9XVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by51cmwgPSBmdW5jdGlvbiB1cmwoc3JjLCBtYW5nbGUpIHtcbiAgICB2YXIgY2FwO1xuICAgIGlmIChjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS51cmwuZXhlYyhzcmMpKSB7XG4gICAgICB2YXIgdGV4dCwgaHJlZjtcbiAgICAgIGlmIChjYXBbMl0gPT09ICdAJykge1xuICAgICAgICB0ZXh0ID0gZXNjYXBlKHRoaXMub3B0aW9ucy5tYW5nbGUgPyBtYW5nbGUoY2FwWzBdKSA6IGNhcFswXSk7XG4gICAgICAgIGhyZWYgPSAnbWFpbHRvOicgKyB0ZXh0O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gZG8gZXh0ZW5kZWQgYXV0b2xpbmsgcGF0aCB2YWxpZGF0aW9uXG4gICAgICAgIHZhciBwcmV2Q2FwWmVybztcbiAgICAgICAgZG8ge1xuICAgICAgICAgIHByZXZDYXBaZXJvID0gY2FwWzBdO1xuICAgICAgICAgIGNhcFswXSA9IHRoaXMucnVsZXMuaW5saW5lLl9iYWNrcGVkYWwuZXhlYyhjYXBbMF0pWzBdO1xuICAgICAgICB9IHdoaWxlIChwcmV2Q2FwWmVybyAhPT0gY2FwWzBdKTtcbiAgICAgICAgdGV4dCA9IGVzY2FwZShjYXBbMF0pO1xuICAgICAgICBpZiAoY2FwWzFdID09PSAnd3d3LicpIHtcbiAgICAgICAgICBocmVmID0gJ2h0dHA6Ly8nICsgY2FwWzBdO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGhyZWYgPSBjYXBbMF07XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdsaW5rJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IHRleHQsXG4gICAgICAgIGhyZWY6IGhyZWYsXG4gICAgICAgIHRva2VuczogW3tcbiAgICAgICAgICB0eXBlOiAndGV4dCcsXG4gICAgICAgICAgcmF3OiB0ZXh0LFxuICAgICAgICAgIHRleHQ6IHRleHRcbiAgICAgICAgfV1cbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uaW5saW5lVGV4dCA9IGZ1bmN0aW9uIGlubGluZVRleHQoc3JjLCBzbWFydHlwYW50cykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS50ZXh0LmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dDtcbiAgICAgIGlmICh0aGlzLmxleGVyLnN0YXRlLmluUmF3QmxvY2spIHtcbiAgICAgICAgdGV4dCA9IHRoaXMub3B0aW9ucy5zYW5pdGl6ZSA/IHRoaXMub3B0aW9ucy5zYW5pdGl6ZXIgPyB0aGlzLm9wdGlvbnMuc2FuaXRpemVyKGNhcFswXSkgOiBlc2NhcGUoY2FwWzBdKSA6IGNhcFswXTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRleHQgPSBlc2NhcGUodGhpcy5vcHRpb25zLnNtYXJ0eXBhbnRzID8gc21hcnR5cGFudHMoY2FwWzBdKSA6IGNhcFswXSk7XG4gICAgICB9XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAndGV4dCcsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICB0ZXh0OiB0ZXh0XG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgcmV0dXJuIFRva2VuaXplcjtcbn0oKTtcblxuLyoqXG4gKiBCbG9jay1MZXZlbCBHcmFtbWFyXG4gKi9cbnZhciBibG9jayA9IHtcbiAgbmV3bGluZTogL14oPzogKig/OlxcbnwkKSkrLyxcbiAgY29kZTogL14oIHs0fVteXFxuXSsoPzpcXG4oPzogKig/OlxcbnwkKSkqKT8pKy8sXG4gIGZlbmNlczogL14gezAsM30oYHszLH0oPz1bXmBcXG5dKig/OlxcbnwkKSl8fnszLH0pKFteXFxuXSopKD86XFxufCQpKD86fChbXFxzXFxTXSo/KSg/OlxcbnwkKSkoPzogezAsM31cXDFbfmBdKiAqKD89XFxufCQpfCQpLyxcbiAgaHI6IC9eIHswLDN9KCg/Oi1bXFx0IF0qKXszLH18KD86X1sgXFx0XSopezMsfXwoPzpcXCpbIFxcdF0qKXszLH0pKD86XFxuK3wkKS8sXG4gIGhlYWRpbmc6IC9eIHswLDN9KCN7MSw2fSkoPz1cXHN8JCkoLiopKD86XFxuK3wkKS8sXG4gIGJsb2NrcXVvdGU6IC9eKCB7MCwzfT4gPyhwYXJhZ3JhcGh8W15cXG5dKikoPzpcXG58JCkpKy8sXG4gIGxpc3Q6IC9eKCB7MCwzfWJ1bGwpKFsgXFx0XVteXFxuXSs/KT8oPzpcXG58JCkvLFxuICBodG1sOiAnXiB7MCwzfSg/OicgLy8gb3B0aW9uYWwgaW5kZW50YXRpb25cbiAgKyAnPChzY3JpcHR8cHJlfHN0eWxlfHRleHRhcmVhKVtcXFxccz5dW1xcXFxzXFxcXFNdKj8oPzo8L1xcXFwxPlteXFxcXG5dKlxcXFxuK3wkKScgLy8gKDEpXG4gICsgJ3xjb21tZW50W15cXFxcbl0qKFxcXFxuK3wkKScgLy8gKDIpXG4gICsgJ3w8XFxcXD9bXFxcXHNcXFxcU10qPyg/OlxcXFw/PlxcXFxuKnwkKScgLy8gKDMpXG4gICsgJ3w8IVtBLVpdW1xcXFxzXFxcXFNdKj8oPzo+XFxcXG4qfCQpJyAvLyAoNClcbiAgKyAnfDwhXFxcXFtDREFUQVxcXFxbW1xcXFxzXFxcXFNdKj8oPzpcXFxcXVxcXFxdPlxcXFxuKnwkKScgLy8gKDUpXG4gICsgJ3w8Lz8odGFnKSg/OiArfFxcXFxufC8/PilbXFxcXHNcXFxcU10qPyg/Oig/OlxcXFxuICopK1xcXFxufCQpJyAvLyAoNilcbiAgKyAnfDwoPyFzY3JpcHR8cHJlfHN0eWxlfHRleHRhcmVhKShbYS16XVtcXFxcdy1dKikoPzphdHRyaWJ1dGUpKj8gKi8/Pig/PVsgXFxcXHRdKig/OlxcXFxufCQpKVtcXFxcc1xcXFxTXSo/KD86KD86XFxcXG4gKikrXFxcXG58JCknIC8vICg3KSBvcGVuIHRhZ1xuICArICd8PC8oPyFzY3JpcHR8cHJlfHN0eWxlfHRleHRhcmVhKVthLXpdW1xcXFx3LV0qXFxcXHMqPig/PVsgXFxcXHRdKig/OlxcXFxufCQpKVtcXFxcc1xcXFxTXSo/KD86KD86XFxcXG4gKikrXFxcXG58JCknIC8vICg3KSBjbG9zaW5nIHRhZ1xuICArICcpJyxcbiAgZGVmOiAvXiB7MCwzfVxcWyhsYWJlbClcXF06ICooPzpcXG4gKik/KFtePFxcc11bXlxcc10qfDwuKj8+KSg/Oig/OiArKD86XFxuICopP3wgKlxcbiAqKSh0aXRsZSkpPyAqKD86XFxuK3wkKS8sXG4gIHRhYmxlOiBub29wVGVzdCxcbiAgbGhlYWRpbmc6IC9eKCg/Oi58XFxuKD8hXFxuKSkrPylcXG4gezAsM30oPSt8LSspICooPzpcXG4rfCQpLyxcbiAgLy8gcmVnZXggdGVtcGxhdGUsIHBsYWNlaG9sZGVycyB3aWxsIGJlIHJlcGxhY2VkIGFjY29yZGluZyB0byBkaWZmZXJlbnQgcGFyYWdyYXBoXG4gIC8vIGludGVycnVwdGlvbiBydWxlcyBvZiBjb21tb25tYXJrIGFuZCB0aGUgb3JpZ2luYWwgbWFya2Rvd24gc3BlYzpcbiAgX3BhcmFncmFwaDogL14oW15cXG5dKyg/Olxcbig/IWhyfGhlYWRpbmd8bGhlYWRpbmd8YmxvY2txdW90ZXxmZW5jZXN8bGlzdHxodG1sfHRhYmxlfCArXFxuKVteXFxuXSspKikvLFxuICB0ZXh0OiAvXlteXFxuXSsvXG59O1xuYmxvY2suX2xhYmVsID0gLyg/IVxccypcXF0pKD86XFxcXC58W15cXFtcXF1cXFxcXSkrLztcbmJsb2NrLl90aXRsZSA9IC8oPzpcIig/OlxcXFxcIj98W15cIlxcXFxdKSpcInwnW14nXFxuXSooPzpcXG5bXidcXG5dKykqXFxuPyd8XFwoW14oKV0qXFwpKS87XG5ibG9jay5kZWYgPSBlZGl0KGJsb2NrLmRlZikucmVwbGFjZSgnbGFiZWwnLCBibG9jay5fbGFiZWwpLnJlcGxhY2UoJ3RpdGxlJywgYmxvY2suX3RpdGxlKS5nZXRSZWdleCgpO1xuYmxvY2suYnVsbGV0ID0gLyg/OlsqKy1dfFxcZHsxLDl9Wy4pXSkvO1xuYmxvY2subGlzdEl0ZW1TdGFydCA9IGVkaXQoL14oICopKGJ1bGwpICovKS5yZXBsYWNlKCdidWxsJywgYmxvY2suYnVsbGV0KS5nZXRSZWdleCgpO1xuYmxvY2subGlzdCA9IGVkaXQoYmxvY2subGlzdCkucmVwbGFjZSgvYnVsbC9nLCBibG9jay5idWxsZXQpLnJlcGxhY2UoJ2hyJywgJ1xcXFxuKyg/PVxcXFwxPyg/Oig/Oi0gKil7Myx9fCg/Ol8gKil7Myx9fCg/OlxcXFwqICopezMsfSkoPzpcXFxcbit8JCkpJykucmVwbGFjZSgnZGVmJywgJ1xcXFxuKyg/PScgKyBibG9jay5kZWYuc291cmNlICsgJyknKS5nZXRSZWdleCgpO1xuYmxvY2suX3RhZyA9ICdhZGRyZXNzfGFydGljbGV8YXNpZGV8YmFzZXxiYXNlZm9udHxibG9ja3F1b3RlfGJvZHl8Y2FwdGlvbicgKyAnfGNlbnRlcnxjb2x8Y29sZ3JvdXB8ZGR8ZGV0YWlsc3xkaWFsb2d8ZGlyfGRpdnxkbHxkdHxmaWVsZHNldHxmaWdjYXB0aW9uJyArICd8ZmlndXJlfGZvb3Rlcnxmb3JtfGZyYW1lfGZyYW1lc2V0fGhbMS02XXxoZWFkfGhlYWRlcnxocnxodG1sfGlmcmFtZScgKyAnfGxlZ2VuZHxsaXxsaW5rfG1haW58bWVudXxtZW51aXRlbXxtZXRhfG5hdnxub2ZyYW1lc3xvbHxvcHRncm91cHxvcHRpb24nICsgJ3xwfHBhcmFtfHNlY3Rpb258c291cmNlfHN1bW1hcnl8dGFibGV8dGJvZHl8dGR8dGZvb3R8dGh8dGhlYWR8dGl0bGV8dHInICsgJ3x0cmFja3x1bCc7XG5ibG9jay5fY29tbWVudCA9IC88IS0tKD8hLT8+KVtcXHNcXFNdKj8oPzotLT58JCkvO1xuYmxvY2suaHRtbCA9IGVkaXQoYmxvY2suaHRtbCwgJ2knKS5yZXBsYWNlKCdjb21tZW50JywgYmxvY2suX2NvbW1lbnQpLnJlcGxhY2UoJ3RhZycsIGJsb2NrLl90YWcpLnJlcGxhY2UoJ2F0dHJpYnV0ZScsIC8gK1thLXpBLVo6X11bXFx3LjotXSooPzogKj0gKlwiW15cIlxcbl0qXCJ8ICo9IConW14nXFxuXSonfCAqPSAqW15cXHNcIic9PD5gXSspPy8pLmdldFJlZ2V4KCk7XG5ibG9jay5wYXJhZ3JhcGggPSBlZGl0KGJsb2NrLl9wYXJhZ3JhcGgpLnJlcGxhY2UoJ2hyJywgYmxvY2suaHIpLnJlcGxhY2UoJ2hlYWRpbmcnLCAnIHswLDN9I3sxLDZ9ICcpLnJlcGxhY2UoJ3xsaGVhZGluZycsICcnKSAvLyBzZXRleCBoZWFkaW5ncyBkb24ndCBpbnRlcnJ1cHQgY29tbW9ubWFyayBwYXJhZ3JhcGhzXG4ucmVwbGFjZSgnfHRhYmxlJywgJycpLnJlcGxhY2UoJ2Jsb2NrcXVvdGUnLCAnIHswLDN9PicpLnJlcGxhY2UoJ2ZlbmNlcycsICcgezAsM30oPzpgezMsfSg/PVteYFxcXFxuXSpcXFxcbil8fnszLH0pW15cXFxcbl0qXFxcXG4nKS5yZXBsYWNlKCdsaXN0JywgJyB7MCwzfSg/OlsqKy1dfDFbLildKSAnKSAvLyBvbmx5IGxpc3RzIHN0YXJ0aW5nIGZyb20gMSBjYW4gaW50ZXJydXB0XG4ucmVwbGFjZSgnaHRtbCcsICc8Lz8oPzp0YWcpKD86ICt8XFxcXG58Lz8+KXw8KD86c2NyaXB0fHByZXxzdHlsZXx0ZXh0YXJlYXwhLS0pJykucmVwbGFjZSgndGFnJywgYmxvY2suX3RhZykgLy8gcGFycyBjYW4gYmUgaW50ZXJydXB0ZWQgYnkgdHlwZSAoNikgaHRtbCBibG9ja3Ncbi5nZXRSZWdleCgpO1xuYmxvY2suYmxvY2txdW90ZSA9IGVkaXQoYmxvY2suYmxvY2txdW90ZSkucmVwbGFjZSgncGFyYWdyYXBoJywgYmxvY2sucGFyYWdyYXBoKS5nZXRSZWdleCgpO1xuXG4vKipcbiAqIE5vcm1hbCBCbG9jayBHcmFtbWFyXG4gKi9cblxuYmxvY2subm9ybWFsID0gX2V4dGVuZHMoe30sIGJsb2NrKTtcblxuLyoqXG4gKiBHRk0gQmxvY2sgR3JhbW1hclxuICovXG5cbmJsb2NrLmdmbSA9IF9leHRlbmRzKHt9LCBibG9jay5ub3JtYWwsIHtcbiAgdGFibGU6ICdeICooW15cXFxcbiBdLipcXFxcfC4qKVxcXFxuJyAvLyBIZWFkZXJcbiAgKyAnIHswLDN9KD86XFxcXHwgKik/KDo/LSs6PyAqKD86XFxcXHwgKjo/LSs6PyAqKSopKD86XFxcXHwgKik/JyAvLyBBbGlnblxuICArICcoPzpcXFxcbigoPzooPyEgKlxcXFxufGhyfGhlYWRpbmd8YmxvY2txdW90ZXxjb2RlfGZlbmNlc3xsaXN0fGh0bWwpLiooPzpcXFxcbnwkKSkqKVxcXFxuKnwkKScgLy8gQ2VsbHNcbn0pO1xuXG5ibG9jay5nZm0udGFibGUgPSBlZGl0KGJsb2NrLmdmbS50YWJsZSkucmVwbGFjZSgnaHInLCBibG9jay5ocikucmVwbGFjZSgnaGVhZGluZycsICcgezAsM30jezEsNn0gJykucmVwbGFjZSgnYmxvY2txdW90ZScsICcgezAsM30+JykucmVwbGFjZSgnY29kZScsICcgezR9W15cXFxcbl0nKS5yZXBsYWNlKCdmZW5jZXMnLCAnIHswLDN9KD86YHszLH0oPz1bXmBcXFxcbl0qXFxcXG4pfH57Myx9KVteXFxcXG5dKlxcXFxuJykucmVwbGFjZSgnbGlzdCcsICcgezAsM30oPzpbKistXXwxWy4pXSkgJykgLy8gb25seSBsaXN0cyBzdGFydGluZyBmcm9tIDEgY2FuIGludGVycnVwdFxuLnJlcGxhY2UoJ2h0bWwnLCAnPC8/KD86dGFnKSg/OiArfFxcXFxufC8/Pil8PCg/OnNjcmlwdHxwcmV8c3R5bGV8dGV4dGFyZWF8IS0tKScpLnJlcGxhY2UoJ3RhZycsIGJsb2NrLl90YWcpIC8vIHRhYmxlcyBjYW4gYmUgaW50ZXJydXB0ZWQgYnkgdHlwZSAoNikgaHRtbCBibG9ja3Ncbi5nZXRSZWdleCgpO1xuYmxvY2suZ2ZtLnBhcmFncmFwaCA9IGVkaXQoYmxvY2suX3BhcmFncmFwaCkucmVwbGFjZSgnaHInLCBibG9jay5ocikucmVwbGFjZSgnaGVhZGluZycsICcgezAsM30jezEsNn0gJykucmVwbGFjZSgnfGxoZWFkaW5nJywgJycpIC8vIHNldGV4IGhlYWRpbmdzIGRvbid0IGludGVycnVwdCBjb21tb25tYXJrIHBhcmFncmFwaHNcbi5yZXBsYWNlKCd0YWJsZScsIGJsb2NrLmdmbS50YWJsZSkgLy8gaW50ZXJydXB0IHBhcmFncmFwaHMgd2l0aCB0YWJsZVxuLnJlcGxhY2UoJ2Jsb2NrcXVvdGUnLCAnIHswLDN9PicpLnJlcGxhY2UoJ2ZlbmNlcycsICcgezAsM30oPzpgezMsfSg/PVteYFxcXFxuXSpcXFxcbil8fnszLH0pW15cXFxcbl0qXFxcXG4nKS5yZXBsYWNlKCdsaXN0JywgJyB7MCwzfSg/OlsqKy1dfDFbLildKSAnKSAvLyBvbmx5IGxpc3RzIHN0YXJ0aW5nIGZyb20gMSBjYW4gaW50ZXJydXB0XG4ucmVwbGFjZSgnaHRtbCcsICc8Lz8oPzp0YWcpKD86ICt8XFxcXG58Lz8+KXw8KD86c2NyaXB0fHByZXxzdHlsZXx0ZXh0YXJlYXwhLS0pJykucmVwbGFjZSgndGFnJywgYmxvY2suX3RhZykgLy8gcGFycyBjYW4gYmUgaW50ZXJydXB0ZWQgYnkgdHlwZSAoNikgaHRtbCBibG9ja3Ncbi5nZXRSZWdleCgpO1xuLyoqXG4gKiBQZWRhbnRpYyBncmFtbWFyIChvcmlnaW5hbCBKb2huIEdydWJlcidzIGxvb3NlIG1hcmtkb3duIHNwZWNpZmljYXRpb24pXG4gKi9cblxuYmxvY2sucGVkYW50aWMgPSBfZXh0ZW5kcyh7fSwgYmxvY2subm9ybWFsLCB7XG4gIGh0bWw6IGVkaXQoJ14gKig/OmNvbW1lbnQgKig/OlxcXFxufFxcXFxzKiQpJyArICd8PCh0YWcpW1xcXFxzXFxcXFNdKz88L1xcXFwxPiAqKD86XFxcXG57Mix9fFxcXFxzKiQpJyAvLyBjbG9zZWQgdGFnXG4gICsgJ3w8dGFnKD86XCJbXlwiXSpcInxcXCdbXlxcJ10qXFwnfFxcXFxzW15cXCdcIi8+XFxcXHNdKikqPy8/PiAqKD86XFxcXG57Mix9fFxcXFxzKiQpKScpLnJlcGxhY2UoJ2NvbW1lbnQnLCBibG9jay5fY29tbWVudCkucmVwbGFjZSgvdGFnL2csICcoPyEoPzonICsgJ2F8ZW18c3Ryb25nfHNtYWxsfHN8Y2l0ZXxxfGRmbnxhYmJyfGRhdGF8dGltZXxjb2RlfHZhcnxzYW1wfGtiZHxzdWInICsgJ3xzdXB8aXxifHV8bWFya3xydWJ5fHJ0fHJwfGJkaXxiZG98c3Bhbnxicnx3YnJ8aW5zfGRlbHxpbWcpJyArICdcXFxcYilcXFxcdysoPyE6fFteXFxcXHdcXFxcc0BdKkApXFxcXGInKS5nZXRSZWdleCgpLFxuICBkZWY6IC9eICpcXFsoW15cXF1dKylcXF06ICo8PyhbXlxccz5dKyk+Pyg/OiArKFtcIihdW15cXG5dK1tcIildKSk/ICooPzpcXG4rfCQpLyxcbiAgaGVhZGluZzogL14oI3sxLDZ9KSguKikoPzpcXG4rfCQpLyxcbiAgZmVuY2VzOiBub29wVGVzdCxcbiAgLy8gZmVuY2VzIG5vdCBzdXBwb3J0ZWRcbiAgbGhlYWRpbmc6IC9eKC4rPylcXG4gezAsM30oPSt8LSspICooPzpcXG4rfCQpLyxcbiAgcGFyYWdyYXBoOiBlZGl0KGJsb2NrLm5vcm1hbC5fcGFyYWdyYXBoKS5yZXBsYWNlKCdocicsIGJsb2NrLmhyKS5yZXBsYWNlKCdoZWFkaW5nJywgJyAqI3sxLDZ9ICpbXlxcbl0nKS5yZXBsYWNlKCdsaGVhZGluZycsIGJsb2NrLmxoZWFkaW5nKS5yZXBsYWNlKCdibG9ja3F1b3RlJywgJyB7MCwzfT4nKS5yZXBsYWNlKCd8ZmVuY2VzJywgJycpLnJlcGxhY2UoJ3xsaXN0JywgJycpLnJlcGxhY2UoJ3xodG1sJywgJycpLmdldFJlZ2V4KClcbn0pO1xuXG4vKipcbiAqIElubGluZS1MZXZlbCBHcmFtbWFyXG4gKi9cbnZhciBpbmxpbmUgPSB7XG4gIGVzY2FwZTogL15cXFxcKFshXCIjJCUmJygpKissXFwtLi86Ozw9Pj9AXFxbXFxdXFxcXF5fYHt8fX5dKS8sXG4gIGF1dG9saW5rOiAvXjwoc2NoZW1lOlteXFxzXFx4MDAtXFx4MWY8Pl0qfGVtYWlsKT4vLFxuICB1cmw6IG5vb3BUZXN0LFxuICB0YWc6ICdeY29tbWVudCcgKyAnfF48L1thLXpBLVpdW1xcXFx3Oi1dKlxcXFxzKj4nIC8vIHNlbGYtY2xvc2luZyB0YWdcbiAgKyAnfF48W2EtekEtWl1bXFxcXHctXSooPzphdHRyaWJ1dGUpKj9cXFxccyovPz4nIC8vIG9wZW4gdGFnXG4gICsgJ3xePFxcXFw/W1xcXFxzXFxcXFNdKj9cXFxcPz4nIC8vIHByb2Nlc3NpbmcgaW5zdHJ1Y3Rpb24sIGUuZy4gPD9waHAgPz5cbiAgKyAnfF48IVthLXpBLVpdK1xcXFxzW1xcXFxzXFxcXFNdKj8+JyAvLyBkZWNsYXJhdGlvbiwgZS5nLiA8IURPQ1RZUEUgaHRtbD5cbiAgKyAnfF48IVxcXFxbQ0RBVEFcXFxcW1tcXFxcc1xcXFxTXSo/XFxcXF1cXFxcXT4nLFxuICAvLyBDREFUQSBzZWN0aW9uXG4gIGxpbms6IC9eIT9cXFsobGFiZWwpXFxdXFwoXFxzKihocmVmKSg/OlxccysodGl0bGUpKT9cXHMqXFwpLyxcbiAgcmVmbGluazogL14hP1xcWyhsYWJlbClcXF1cXFsocmVmKVxcXS8sXG4gIG5vbGluazogL14hP1xcWyhyZWYpXFxdKD86XFxbXFxdKT8vLFxuICByZWZsaW5rU2VhcmNoOiAncmVmbGlua3xub2xpbmsoPyFcXFxcKCknLFxuICBlbVN0cm9uZzoge1xuICAgIGxEZWxpbTogL14oPzpcXCorKD86KFtwdW5jdF9dKXxbXlxccypdKSl8Xl8rKD86KFtwdW5jdCpdKXwoW15cXHNfXSkpLyxcbiAgICAvLyAgICAgICAgKDEpIGFuZCAoMikgY2FuIG9ubHkgYmUgYSBSaWdodCBEZWxpbWl0ZXIuICgzKSBhbmQgKDQpIGNhbiBvbmx5IGJlIExlZnQuICAoNSkgYW5kICg2KSBjYW4gYmUgZWl0aGVyIExlZnQgb3IgUmlnaHQuXG4gICAgLy8gICAgICAgICAgKCkgU2tpcCBvcnBoYW4gaW5zaWRlIHN0cm9uZyAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgKCkgQ29uc3VtZSB0byBkZWxpbSAgICAgKDEpICMqKiogICAgICAgICAgICAgICAgKDIpIGEqKiojLCBhKioqICAgICAgICAgICAgICAgICAgICAgICAgICAgICAoMykgIyoqKmEsICoqKmEgICAgICAgICAgICAgICAgICg0KSAqKiojICAgICAgICAgICAgICAoNSkgIyoqKiMgICAgICAgICAgICAgICAgICg2KSBhKioqYVxuICAgIHJEZWxpbUFzdDogL14oPzpbXl8qXFxcXF18XFxcXC4pKj9cXF9cXF8oPzpbXl8qXFxcXF18XFxcXC4pKj9cXCooPzpbXl8qXFxcXF18XFxcXC4pKj8oPz1cXF9cXF8pfCg/OlteKlxcXFxdfFxcXFwuKSsoPz1bXipdKXxbcHVuY3RfXShcXCorKSg/PVtcXHNdfCQpfCg/OltecHVuY3QqX1xcc1xcXFxdfFxcXFwuKShcXCorKSg/PVtwdW5jdF9cXHNdfCQpfFtwdW5jdF9cXHNdKFxcKispKD89W15wdW5jdCpfXFxzXSl8W1xcc10oXFwqKykoPz1bcHVuY3RfXSl8W3B1bmN0X10oXFwqKykoPz1bcHVuY3RfXSl8KD86W15wdW5jdCpfXFxzXFxcXF18XFxcXC4pKFxcKispKD89W15wdW5jdCpfXFxzXSkvLFxuICAgIHJEZWxpbVVuZDogL14oPzpbXl8qXFxcXF18XFxcXC4pKj9cXCpcXCooPzpbXl8qXFxcXF18XFxcXC4pKj9cXF8oPzpbXl8qXFxcXF18XFxcXC4pKj8oPz1cXCpcXCopfCg/OlteX1xcXFxdfFxcXFwuKSsoPz1bXl9dKXxbcHVuY3QqXShcXF8rKSg/PVtcXHNdfCQpfCg/OltecHVuY3QqX1xcc1xcXFxdfFxcXFwuKShcXF8rKSg/PVtwdW5jdCpcXHNdfCQpfFtwdW5jdCpcXHNdKFxcXyspKD89W15wdW5jdCpfXFxzXSl8W1xcc10oXFxfKykoPz1bcHVuY3QqXSl8W3B1bmN0Kl0oXFxfKykoPz1bcHVuY3QqXSkvIC8vIF4tIE5vdCBhbGxvd2VkIGZvciBfXG4gIH0sXG5cbiAgY29kZTogL14oYCspKFteYF18W15gXVtcXHNcXFNdKj9bXmBdKVxcMSg/IWApLyxcbiAgYnI6IC9eKCB7Mix9fFxcXFwpXFxuKD8hXFxzKiQpLyxcbiAgZGVsOiBub29wVGVzdCxcbiAgdGV4dDogL14oYCt8W15gXSkoPzooPz0gezIsfVxcbil8W1xcc1xcU10qPyg/Oig/PVtcXFxcPCFcXFtgKl9dfFxcYl98JCl8W14gXSg/PSB7Mix9XFxuKSkpLyxcbiAgcHVuY3R1YXRpb246IC9eKFtcXHNwdW5jdHVhdGlvbl0pL1xufTtcblxuLy8gbGlzdCBvZiBwdW5jdHVhdGlvbiBtYXJrcyBmcm9tIENvbW1vbk1hcmsgc3BlY1xuLy8gd2l0aG91dCAqIGFuZCBfIHRvIGhhbmRsZSB0aGUgZGlmZmVyZW50IGVtcGhhc2lzIG1hcmtlcnMgKiBhbmQgX1xuaW5saW5lLl9wdW5jdHVhdGlvbiA9ICchXCIjJCUmXFwnKCkrXFxcXC0uLC86Ozw9Pj9AXFxcXFtcXFxcXWBee3x9fic7XG5pbmxpbmUucHVuY3R1YXRpb24gPSBlZGl0KGlubGluZS5wdW5jdHVhdGlvbikucmVwbGFjZSgvcHVuY3R1YXRpb24vZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcblxuLy8gc2VxdWVuY2VzIGVtIHNob3VsZCBza2lwIG92ZXIgW3RpdGxlXShsaW5rKSwgYGNvZGVgLCA8aHRtbD5cbmlubGluZS5ibG9ja1NraXAgPSAvXFxbW15cXF1dKj9cXF1cXChbXlxcKV0qP1xcKXxgW15gXSo/YHw8W14+XSo/Pi9nO1xuLy8gbG9va2JlaGluZCBpcyBub3QgYXZhaWxhYmxlIG9uIFNhZmFyaSBhcyBvZiB2ZXJzaW9uIDE2XG4vLyBpbmxpbmUuZXNjYXBlZEVtU3QgPSAvKD88PSg/Ol58W15cXFxcKSg/OlxcXFxbXl0pKilcXFxcWypfXS9nO1xuaW5saW5lLmVzY2FwZWRFbVN0ID0gLyg/Ol58W15cXFxcXSkoPzpcXFxcXFxcXCkqXFxcXFsqX10vZztcbmlubGluZS5fY29tbWVudCA9IGVkaXQoYmxvY2suX2NvbW1lbnQpLnJlcGxhY2UoJyg/Oi0tPnwkKScsICctLT4nKS5nZXRSZWdleCgpO1xuaW5saW5lLmVtU3Ryb25nLmxEZWxpbSA9IGVkaXQoaW5saW5lLmVtU3Ryb25nLmxEZWxpbSkucmVwbGFjZSgvcHVuY3QvZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcbmlubGluZS5lbVN0cm9uZy5yRGVsaW1Bc3QgPSBlZGl0KGlubGluZS5lbVN0cm9uZy5yRGVsaW1Bc3QsICdnJykucmVwbGFjZSgvcHVuY3QvZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcbmlubGluZS5lbVN0cm9uZy5yRGVsaW1VbmQgPSBlZGl0KGlubGluZS5lbVN0cm9uZy5yRGVsaW1VbmQsICdnJykucmVwbGFjZSgvcHVuY3QvZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcbmlubGluZS5fZXNjYXBlcyA9IC9cXFxcKFshXCIjJCUmJygpKissXFwtLi86Ozw9Pj9AXFxbXFxdXFxcXF5fYHt8fX5dKS9nO1xuaW5saW5lLl9zY2hlbWUgPSAvW2EtekEtWl1bYS16QS1aMC05Ky4tXXsxLDMxfS87XG5pbmxpbmUuX2VtYWlsID0gL1thLXpBLVowLTkuISMkJSYnKisvPT9eX2B7fH1+LV0rKEApW2EtekEtWjAtOV0oPzpbYS16QS1aMC05LV17MCw2MX1bYS16QS1aMC05XSk/KD86XFwuW2EtekEtWjAtOV0oPzpbYS16QS1aMC05LV17MCw2MX1bYS16QS1aMC05XSk/KSsoPyFbLV9dKS87XG5pbmxpbmUuYXV0b2xpbmsgPSBlZGl0KGlubGluZS5hdXRvbGluaykucmVwbGFjZSgnc2NoZW1lJywgaW5saW5lLl9zY2hlbWUpLnJlcGxhY2UoJ2VtYWlsJywgaW5saW5lLl9lbWFpbCkuZ2V0UmVnZXgoKTtcbmlubGluZS5fYXR0cmlidXRlID0gL1xccytbYS16QS1aOl9dW1xcdy46LV0qKD86XFxzKj1cXHMqXCJbXlwiXSpcInxcXHMqPVxccyonW14nXSonfFxccyo9XFxzKlteXFxzXCInPTw+YF0rKT8vO1xuaW5saW5lLnRhZyA9IGVkaXQoaW5saW5lLnRhZykucmVwbGFjZSgnY29tbWVudCcsIGlubGluZS5fY29tbWVudCkucmVwbGFjZSgnYXR0cmlidXRlJywgaW5saW5lLl9hdHRyaWJ1dGUpLmdldFJlZ2V4KCk7XG5pbmxpbmUuX2xhYmVsID0gLyg/OlxcWyg/OlxcXFwufFteXFxbXFxdXFxcXF0pKlxcXXxcXFxcLnxgW15gXSpgfFteXFxbXFxdXFxcXGBdKSo/LztcbmlubGluZS5faHJlZiA9IC88KD86XFxcXC58W15cXG48PlxcXFxdKSs+fFteXFxzXFx4MDAtXFx4MWZdKi87XG5pbmxpbmUuX3RpdGxlID0gL1wiKD86XFxcXFwiP3xbXlwiXFxcXF0pKlwifCcoPzpcXFxcJz98W14nXFxcXF0pKid8XFwoKD86XFxcXFxcKT98W14pXFxcXF0pKlxcKS87XG5pbmxpbmUubGluayA9IGVkaXQoaW5saW5lLmxpbmspLnJlcGxhY2UoJ2xhYmVsJywgaW5saW5lLl9sYWJlbCkucmVwbGFjZSgnaHJlZicsIGlubGluZS5faHJlZikucmVwbGFjZSgndGl0bGUnLCBpbmxpbmUuX3RpdGxlKS5nZXRSZWdleCgpO1xuaW5saW5lLnJlZmxpbmsgPSBlZGl0KGlubGluZS5yZWZsaW5rKS5yZXBsYWNlKCdsYWJlbCcsIGlubGluZS5fbGFiZWwpLnJlcGxhY2UoJ3JlZicsIGJsb2NrLl9sYWJlbCkuZ2V0UmVnZXgoKTtcbmlubGluZS5ub2xpbmsgPSBlZGl0KGlubGluZS5ub2xpbmspLnJlcGxhY2UoJ3JlZicsIGJsb2NrLl9sYWJlbCkuZ2V0UmVnZXgoKTtcbmlubGluZS5yZWZsaW5rU2VhcmNoID0gZWRpdChpbmxpbmUucmVmbGlua1NlYXJjaCwgJ2cnKS5yZXBsYWNlKCdyZWZsaW5rJywgaW5saW5lLnJlZmxpbmspLnJlcGxhY2UoJ25vbGluaycsIGlubGluZS5ub2xpbmspLmdldFJlZ2V4KCk7XG5cbi8qKlxuICogTm9ybWFsIElubGluZSBHcmFtbWFyXG4gKi9cblxuaW5saW5lLm5vcm1hbCA9IF9leHRlbmRzKHt9LCBpbmxpbmUpO1xuXG4vKipcbiAqIFBlZGFudGljIElubGluZSBHcmFtbWFyXG4gKi9cblxuaW5saW5lLnBlZGFudGljID0gX2V4dGVuZHMoe30sIGlubGluZS5ub3JtYWwsIHtcbiAgc3Ryb25nOiB7XG4gICAgc3RhcnQ6IC9eX198XFwqXFwqLyxcbiAgICBtaWRkbGU6IC9eX18oPz1cXFMpKFtcXHNcXFNdKj9cXFMpX18oPyFfKXxeXFwqXFwqKD89XFxTKShbXFxzXFxTXSo/XFxTKVxcKlxcKig/IVxcKikvLFxuICAgIGVuZEFzdDogL1xcKlxcKig/IVxcKikvZyxcbiAgICBlbmRVbmQ6IC9fXyg/IV8pL2dcbiAgfSxcbiAgZW06IHtcbiAgICBzdGFydDogL15ffFxcKi8sXG4gICAgbWlkZGxlOiAvXigpXFwqKD89XFxTKShbXFxzXFxTXSo/XFxTKVxcKig/IVxcKil8Xl8oPz1cXFMpKFtcXHNcXFNdKj9cXFMpXyg/IV8pLyxcbiAgICBlbmRBc3Q6IC9cXCooPyFcXCopL2csXG4gICAgZW5kVW5kOiAvXyg/IV8pL2dcbiAgfSxcbiAgbGluazogZWRpdCgvXiE/XFxbKGxhYmVsKVxcXVxcKCguKj8pXFwpLykucmVwbGFjZSgnbGFiZWwnLCBpbmxpbmUuX2xhYmVsKS5nZXRSZWdleCgpLFxuICByZWZsaW5rOiBlZGl0KC9eIT9cXFsobGFiZWwpXFxdXFxzKlxcWyhbXlxcXV0qKVxcXS8pLnJlcGxhY2UoJ2xhYmVsJywgaW5saW5lLl9sYWJlbCkuZ2V0UmVnZXgoKVxufSk7XG5cbi8qKlxuICogR0ZNIElubGluZSBHcmFtbWFyXG4gKi9cblxuaW5saW5lLmdmbSA9IF9leHRlbmRzKHt9LCBpbmxpbmUubm9ybWFsLCB7XG4gIGVzY2FwZTogZWRpdChpbmxpbmUuZXNjYXBlKS5yZXBsYWNlKCddKScsICd+fF0pJykuZ2V0UmVnZXgoKSxcbiAgX2V4dGVuZGVkX2VtYWlsOiAvW0EtWmEtejAtOS5fKy1dKyhAKVthLXpBLVowLTktX10rKD86XFwuW2EtekEtWjAtOS1fXSpbYS16QS1aMC05XSkrKD8hWy1fXSkvLFxuICB1cmw6IC9eKCg/OmZ0cHxodHRwcz8pOlxcL1xcL3x3d3dcXC4pKD86W2EtekEtWjAtOVxcLV0rXFwuPykrW15cXHM8XSp8XmVtYWlsLyxcbiAgX2JhY2twZWRhbDogLyg/OltePyEuLDo7Kl8nXCJ+KCkmXSt8XFwoW14pXSpcXCl8Jig/IVthLXpBLVowLTldKzskKXxbPyEuLDo7Kl8nXCJ+KV0rKD8hJCkpKy8sXG4gIGRlbDogL14ofn4/KSg/PVteXFxzfl0pKFtcXHNcXFNdKj9bXlxcc35dKVxcMSg/PVtefl18JCkvLFxuICB0ZXh0OiAvXihbYH5dK3xbXmB+XSkoPzooPz0gezIsfVxcbil8KD89W2EtekEtWjAtOS4hIyQlJicqK1xcLz0/X2B7XFx8fX4tXStAKXxbXFxzXFxTXSo/KD86KD89W1xcXFw8IVxcW2Aqfl9dfFxcYl98aHR0cHM/OlxcL1xcL3xmdHA6XFwvXFwvfHd3d1xcLnwkKXxbXiBdKD89IHsyLH1cXG4pfFteYS16QS1aMC05LiEjJCUmJyorXFwvPT9fYHtcXHx9fi1dKD89W2EtekEtWjAtOS4hIyQlJicqK1xcLz0/X2B7XFx8fX4tXStAKSkpL1xufSk7XG5pbmxpbmUuZ2ZtLnVybCA9IGVkaXQoaW5saW5lLmdmbS51cmwsICdpJykucmVwbGFjZSgnZW1haWwnLCBpbmxpbmUuZ2ZtLl9leHRlbmRlZF9lbWFpbCkuZ2V0UmVnZXgoKTtcbi8qKlxuICogR0ZNICsgTGluZSBCcmVha3MgSW5saW5lIEdyYW1tYXJcbiAqL1xuXG5pbmxpbmUuYnJlYWtzID0gX2V4dGVuZHMoe30sIGlubGluZS5nZm0sIHtcbiAgYnI6IGVkaXQoaW5saW5lLmJyKS5yZXBsYWNlKCd7Mix9JywgJyonKS5nZXRSZWdleCgpLFxuICB0ZXh0OiBlZGl0KGlubGluZS5nZm0udGV4dCkucmVwbGFjZSgnXFxcXGJfJywgJ1xcXFxiX3wgezIsfVxcXFxuJykucmVwbGFjZSgvXFx7MixcXH0vZywgJyonKS5nZXRSZWdleCgpXG59KTtcblxuLyoqXG4gKiBzbWFydHlwYW50cyB0ZXh0IHJlcGxhY2VtZW50XG4gKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICovXG5mdW5jdGlvbiBzbWFydHlwYW50cyh0ZXh0KSB7XG4gIHJldHVybiB0ZXh0XG4gIC8vIGVtLWRhc2hlc1xuICAucmVwbGFjZSgvLS0tL2csIFwiXFx1MjAxNFwiKVxuICAvLyBlbi1kYXNoZXNcbiAgLnJlcGxhY2UoLy0tL2csIFwiXFx1MjAxM1wiKVxuICAvLyBvcGVuaW5nIHNpbmdsZXNcbiAgLnJlcGxhY2UoLyhefFstXFx1MjAxNC8oXFxbe1wiXFxzXSknL2csIFwiJDFcXHUyMDE4XCIpXG4gIC8vIGNsb3Npbmcgc2luZ2xlcyAmIGFwb3N0cm9waGVzXG4gIC5yZXBsYWNlKC8nL2csIFwiXFx1MjAxOVwiKVxuICAvLyBvcGVuaW5nIGRvdWJsZXNcbiAgLnJlcGxhY2UoLyhefFstXFx1MjAxNC8oXFxbe1xcdTIwMThcXHNdKVwiL2csIFwiJDFcXHUyMDFDXCIpXG4gIC8vIGNsb3NpbmcgZG91Ymxlc1xuICAucmVwbGFjZSgvXCIvZywgXCJcXHUyMDFEXCIpXG4gIC8vIGVsbGlwc2VzXG4gIC5yZXBsYWNlKC9cXC57M30vZywgXCJcXHUyMDI2XCIpO1xufVxuXG4vKipcbiAqIG1hbmdsZSBlbWFpbCBhZGRyZXNzZXNcbiAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gKi9cbmZ1bmN0aW9uIG1hbmdsZSh0ZXh0KSB7XG4gIHZhciBvdXQgPSAnJyxcbiAgICBpLFxuICAgIGNoO1xuICB2YXIgbCA9IHRleHQubGVuZ3RoO1xuICBmb3IgKGkgPSAwOyBpIDwgbDsgaSsrKSB7XG4gICAgY2ggPSB0ZXh0LmNoYXJDb2RlQXQoaSk7XG4gICAgaWYgKE1hdGgucmFuZG9tKCkgPiAwLjUpIHtcbiAgICAgIGNoID0gJ3gnICsgY2gudG9TdHJpbmcoMTYpO1xuICAgIH1cbiAgICBvdXQgKz0gJyYjJyArIGNoICsgJzsnO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKlxuICogQmxvY2sgTGV4ZXJcbiAqL1xudmFyIExleGVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gTGV4ZXIob3B0aW9ucykge1xuICAgIHRoaXMudG9rZW5zID0gW107XG4gICAgdGhpcy50b2tlbnMubGlua3MgPSBPYmplY3QuY3JlYXRlKG51bGwpO1xuICAgIHRoaXMub3B0aW9ucyA9IG9wdGlvbnMgfHwgZXhwb3J0cy5kZWZhdWx0cztcbiAgICB0aGlzLm9wdGlvbnMudG9rZW5pemVyID0gdGhpcy5vcHRpb25zLnRva2VuaXplciB8fCBuZXcgVG9rZW5pemVyKCk7XG4gICAgdGhpcy50b2tlbml6ZXIgPSB0aGlzLm9wdGlvbnMudG9rZW5pemVyO1xuICAgIHRoaXMudG9rZW5pemVyLm9wdGlvbnMgPSB0aGlzLm9wdGlvbnM7XG4gICAgdGhpcy50b2tlbml6ZXIubGV4ZXIgPSB0aGlzO1xuICAgIHRoaXMuaW5saW5lUXVldWUgPSBbXTtcbiAgICB0aGlzLnN0YXRlID0ge1xuICAgICAgaW5MaW5rOiBmYWxzZSxcbiAgICAgIGluUmF3QmxvY2s6IGZhbHNlLFxuICAgICAgdG9wOiB0cnVlXG4gICAgfTtcbiAgICB2YXIgcnVsZXMgPSB7XG4gICAgICBibG9jazogYmxvY2subm9ybWFsLFxuICAgICAgaW5saW5lOiBpbmxpbmUubm9ybWFsXG4gICAgfTtcbiAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljKSB7XG4gICAgICBydWxlcy5ibG9jayA9IGJsb2NrLnBlZGFudGljO1xuICAgICAgcnVsZXMuaW5saW5lID0gaW5saW5lLnBlZGFudGljO1xuICAgIH0gZWxzZSBpZiAodGhpcy5vcHRpb25zLmdmbSkge1xuICAgICAgcnVsZXMuYmxvY2sgPSBibG9jay5nZm07XG4gICAgICBpZiAodGhpcy5vcHRpb25zLmJyZWFrcykge1xuICAgICAgICBydWxlcy5pbmxpbmUgPSBpbmxpbmUuYnJlYWtzO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcnVsZXMuaW5saW5lID0gaW5saW5lLmdmbTtcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy50b2tlbml6ZXIucnVsZXMgPSBydWxlcztcbiAgfVxuXG4gIC8qKlxuICAgKiBFeHBvc2UgUnVsZXNcbiAgICovXG4gIC8qKlxuICAgKiBTdGF0aWMgTGV4IE1ldGhvZFxuICAgKi9cbiAgTGV4ZXIubGV4ID0gZnVuY3Rpb24gbGV4KHNyYywgb3B0aW9ucykge1xuICAgIHZhciBsZXhlciA9IG5ldyBMZXhlcihvcHRpb25zKTtcbiAgICByZXR1cm4gbGV4ZXIubGV4KHNyYyk7XG4gIH1cblxuICAvKipcbiAgICogU3RhdGljIExleCBJbmxpbmUgTWV0aG9kXG4gICAqLztcbiAgTGV4ZXIubGV4SW5saW5lID0gZnVuY3Rpb24gbGV4SW5saW5lKHNyYywgb3B0aW9ucykge1xuICAgIHZhciBsZXhlciA9IG5ldyBMZXhlcihvcHRpb25zKTtcbiAgICByZXR1cm4gbGV4ZXIuaW5saW5lVG9rZW5zKHNyYyk7XG4gIH1cblxuICAvKipcbiAgICogUHJlcHJvY2Vzc2luZ1xuICAgKi87XG4gIHZhciBfcHJvdG8gPSBMZXhlci5wcm90b3R5cGU7XG4gIF9wcm90by5sZXggPSBmdW5jdGlvbiBsZXgoc3JjKSB7XG4gICAgc3JjID0gc3JjLnJlcGxhY2UoL1xcclxcbnxcXHIvZywgJ1xcbicpO1xuICAgIHRoaXMuYmxvY2tUb2tlbnMoc3JjLCB0aGlzLnRva2Vucyk7XG4gICAgdmFyIG5leHQ7XG4gICAgd2hpbGUgKG5leHQgPSB0aGlzLmlubGluZVF1ZXVlLnNoaWZ0KCkpIHtcbiAgICAgIHRoaXMuaW5saW5lVG9rZW5zKG5leHQuc3JjLCBuZXh0LnRva2Vucyk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzLnRva2VucztcbiAgfVxuXG4gIC8qKlxuICAgKiBMZXhpbmdcbiAgICovO1xuICBfcHJvdG8uYmxvY2tUb2tlbnMgPSBmdW5jdGlvbiBibG9ja1Rva2VucyhzcmMsIHRva2Vucykge1xuICAgIHZhciBfdGhpcyA9IHRoaXM7XG4gICAgaWYgKHRva2VucyA9PT0gdm9pZCAwKSB7XG4gICAgICB0b2tlbnMgPSBbXTtcbiAgICB9XG4gICAgaWYgKHRoaXMub3B0aW9ucy5wZWRhbnRpYykge1xuICAgICAgc3JjID0gc3JjLnJlcGxhY2UoL1xcdC9nLCAnICAgICcpLnJlcGxhY2UoL14gKyQvZ20sICcnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgc3JjID0gc3JjLnJlcGxhY2UoL14oICopKFxcdCspL2dtLCBmdW5jdGlvbiAoXywgbGVhZGluZywgdGFicykge1xuICAgICAgICByZXR1cm4gbGVhZGluZyArICcgICAgJy5yZXBlYXQodGFicy5sZW5ndGgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIHZhciB0b2tlbiwgbGFzdFRva2VuLCBjdXRTcmMsIGxhc3RQYXJhZ3JhcGhDbGlwcGVkO1xuICAgIHdoaWxlIChzcmMpIHtcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5ibG9jayAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5ibG9jay5zb21lKGZ1bmN0aW9uIChleHRUb2tlbml6ZXIpIHtcbiAgICAgICAgaWYgKHRva2VuID0gZXh0VG9rZW5pemVyLmNhbGwoe1xuICAgICAgICAgIGxleGVyOiBfdGhpc1xuICAgICAgICB9LCBzcmMsIHRva2VucykpIHtcbiAgICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9KSkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gbmV3bGluZVxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIuc3BhY2Uoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICBpZiAodG9rZW4ucmF3Lmxlbmd0aCA9PT0gMSAmJiB0b2tlbnMubGVuZ3RoID4gMCkge1xuICAgICAgICAgIC8vIGlmIHRoZXJlJ3MgYSBzaW5nbGUgXFxuIGFzIGEgc3BhY2VyLCBpdCdzIHRlcm1pbmF0aW5nIHRoZSBsYXN0IGxpbmUsXG4gICAgICAgICAgLy8gc28gbW92ZSBpdCB0aGVyZSBzbyB0aGF0IHdlIGRvbid0IGdldCB1bmVjZXNzYXJ5IHBhcmFncmFwaCB0YWdzXG4gICAgICAgICAgdG9rZW5zW3Rva2Vucy5sZW5ndGggLSAxXS5yYXcgKz0gJ1xcbic7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBjb2RlXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5jb2RlKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgbGFzdFRva2VuID0gdG9rZW5zW3Rva2Vucy5sZW5ndGggLSAxXTtcbiAgICAgICAgLy8gQW4gaW5kZW50ZWQgY29kZSBibG9jayBjYW5ub3QgaW50ZXJydXB0IGEgcGFyYWdyYXBoLlxuICAgICAgICBpZiAobGFzdFRva2VuICYmIChsYXN0VG9rZW4udHlwZSA9PT0gJ3BhcmFncmFwaCcgfHwgbGFzdFRva2VuLnR5cGUgPT09ICd0ZXh0JykpIHtcbiAgICAgICAgICBsYXN0VG9rZW4ucmF3ICs9ICdcXG4nICsgdG9rZW4ucmF3O1xuICAgICAgICAgIGxhc3RUb2tlbi50ZXh0ICs9ICdcXG4nICsgdG9rZW4udGV4dDtcbiAgICAgICAgICB0aGlzLmlubGluZVF1ZXVlW3RoaXMuaW5saW5lUXVldWUubGVuZ3RoIC0gMV0uc3JjID0gbGFzdFRva2VuLnRleHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBmZW5jZXNcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmZlbmNlcyhzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGhlYWRpbmdcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmhlYWRpbmcoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBoclxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIuaHIoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBibG9ja3F1b3RlXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5ibG9ja3F1b3RlKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gbGlzdFxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIubGlzdChzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGh0bWxcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmh0bWwoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBkZWZcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmRlZihzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2Vuc1t0b2tlbnMubGVuZ3RoIC0gMV07XG4gICAgICAgIGlmIChsYXN0VG9rZW4gJiYgKGxhc3RUb2tlbi50eXBlID09PSAncGFyYWdyYXBoJyB8fCBsYXN0VG9rZW4udHlwZSA9PT0gJ3RleHQnKSkge1xuICAgICAgICAgIGxhc3RUb2tlbi5yYXcgKz0gJ1xcbicgKyB0b2tlbi5yYXc7XG4gICAgICAgICAgbGFzdFRva2VuLnRleHQgKz0gJ1xcbicgKyB0b2tlbi5yYXc7XG4gICAgICAgICAgdGhpcy5pbmxpbmVRdWV1ZVt0aGlzLmlubGluZVF1ZXVlLmxlbmd0aCAtIDFdLnNyYyA9IGxhc3RUb2tlbi50ZXh0O1xuICAgICAgICB9IGVsc2UgaWYgKCF0aGlzLnRva2Vucy5saW5rc1t0b2tlbi50YWddKSB7XG4gICAgICAgICAgdGhpcy50b2tlbnMubGlua3NbdG9rZW4udGFnXSA9IHtcbiAgICAgICAgICAgIGhyZWY6IHRva2VuLmhyZWYsXG4gICAgICAgICAgICB0aXRsZTogdG9rZW4udGl0bGVcbiAgICAgICAgICB9O1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0YWJsZSAoZ2ZtKVxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIudGFibGUoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBsaGVhZGluZ1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIubGhlYWRpbmcoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0b3AtbGV2ZWwgcGFyYWdyYXBoXG4gICAgICAvLyBwcmV2ZW50IHBhcmFncmFwaCBjb25zdW1pbmcgZXh0ZW5zaW9ucyBieSBjbGlwcGluZyAnc3JjJyB0byBleHRlbnNpb24gc3RhcnRcbiAgICAgIGN1dFNyYyA9IHNyYztcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5zdGFydEJsb2NrKSB7XG4gICAgICAgIChmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgdmFyIHN0YXJ0SW5kZXggPSBJbmZpbml0eTtcbiAgICAgICAgICB2YXIgdGVtcFNyYyA9IHNyYy5zbGljZSgxKTtcbiAgICAgICAgICB2YXIgdGVtcFN0YXJ0ID0gdm9pZCAwO1xuICAgICAgICAgIF90aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5zdGFydEJsb2NrLmZvckVhY2goZnVuY3Rpb24gKGdldFN0YXJ0SW5kZXgpIHtcbiAgICAgICAgICAgIHRlbXBTdGFydCA9IGdldFN0YXJ0SW5kZXguY2FsbCh7XG4gICAgICAgICAgICAgIGxleGVyOiB0aGlzXG4gICAgICAgICAgICB9LCB0ZW1wU3JjKTtcbiAgICAgICAgICAgIGlmICh0eXBlb2YgdGVtcFN0YXJ0ID09PSAnbnVtYmVyJyAmJiB0ZW1wU3RhcnQgPj0gMCkge1xuICAgICAgICAgICAgICBzdGFydEluZGV4ID0gTWF0aC5taW4oc3RhcnRJbmRleCwgdGVtcFN0YXJ0KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBpZiAoc3RhcnRJbmRleCA8IEluZmluaXR5ICYmIHN0YXJ0SW5kZXggPj0gMCkge1xuICAgICAgICAgICAgY3V0U3JjID0gc3JjLnN1YnN0cmluZygwLCBzdGFydEluZGV4ICsgMSk7XG4gICAgICAgICAgfVxuICAgICAgICB9KSgpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc3RhdGUudG9wICYmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLnBhcmFncmFwaChjdXRTcmMpKSkge1xuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbnNbdG9rZW5zLmxlbmd0aCAtIDFdO1xuICAgICAgICBpZiAobGFzdFBhcmFncmFwaENsaXBwZWQgJiYgbGFzdFRva2VuLnR5cGUgPT09ICdwYXJhZ3JhcGgnKSB7XG4gICAgICAgICAgbGFzdFRva2VuLnJhdyArPSAnXFxuJyArIHRva2VuLnJhdztcbiAgICAgICAgICBsYXN0VG9rZW4udGV4dCArPSAnXFxuJyArIHRva2VuLnRleHQ7XG4gICAgICAgICAgdGhpcy5pbmxpbmVRdWV1ZS5wb3AoKTtcbiAgICAgICAgICB0aGlzLmlubGluZVF1ZXVlW3RoaXMuaW5saW5lUXVldWUubGVuZ3RoIC0gMV0uc3JjID0gbGFzdFRva2VuLnRleHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGxhc3RQYXJhZ3JhcGhDbGlwcGVkID0gY3V0U3JjLmxlbmd0aCAhPT0gc3JjLmxlbmd0aDtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIHRleHRcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLnRleHQoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbnNbdG9rZW5zLmxlbmd0aCAtIDFdO1xuICAgICAgICBpZiAobGFzdFRva2VuICYmIGxhc3RUb2tlbi50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICBsYXN0VG9rZW4ucmF3ICs9ICdcXG4nICsgdG9rZW4ucmF3O1xuICAgICAgICAgIGxhc3RUb2tlbi50ZXh0ICs9ICdcXG4nICsgdG9rZW4udGV4dDtcbiAgICAgICAgICB0aGlzLmlubGluZVF1ZXVlLnBvcCgpO1xuICAgICAgICAgIHRoaXMuaW5saW5lUXVldWVbdGhpcy5pbmxpbmVRdWV1ZS5sZW5ndGggLSAxXS5zcmMgPSBsYXN0VG9rZW4udGV4dDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIH1cbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBpZiAoc3JjKSB7XG4gICAgICAgIHZhciBlcnJNc2cgPSAnSW5maW5pdGUgbG9vcCBvbiBieXRlOiAnICsgc3JjLmNoYXJDb2RlQXQoMCk7XG4gICAgICAgIGlmICh0aGlzLm9wdGlvbnMuc2lsZW50KSB7XG4gICAgICAgICAgY29uc29sZS5lcnJvcihlcnJNc2cpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihlcnJNc2cpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuc3RhdGUudG9wID0gdHJ1ZTtcbiAgICByZXR1cm4gdG9rZW5zO1xuICB9O1xuICBfcHJvdG8uaW5saW5lID0gZnVuY3Rpb24gaW5saW5lKHNyYywgdG9rZW5zKSB7XG4gICAgaWYgKHRva2VucyA9PT0gdm9pZCAwKSB7XG4gICAgICB0b2tlbnMgPSBbXTtcbiAgICB9XG4gICAgdGhpcy5pbmxpbmVRdWV1ZS5wdXNoKHtcbiAgICAgIHNyYzogc3JjLFxuICAgICAgdG9rZW5zOiB0b2tlbnNcbiAgICB9KTtcbiAgICByZXR1cm4gdG9rZW5zO1xuICB9XG5cbiAgLyoqXG4gICAqIExleGluZy9Db21waWxpbmdcbiAgICovO1xuICBfcHJvdG8uaW5saW5lVG9rZW5zID0gZnVuY3Rpb24gaW5saW5lVG9rZW5zKHNyYywgdG9rZW5zKSB7XG4gICAgdmFyIF90aGlzMiA9IHRoaXM7XG4gICAgaWYgKHRva2VucyA9PT0gdm9pZCAwKSB7XG4gICAgICB0b2tlbnMgPSBbXTtcbiAgICB9XG4gICAgdmFyIHRva2VuLCBsYXN0VG9rZW4sIGN1dFNyYztcblxuICAgIC8vIFN0cmluZyB3aXRoIGxpbmtzIG1hc2tlZCB0byBhdm9pZCBpbnRlcmZlcmVuY2Ugd2l0aCBlbSBhbmQgc3Ryb25nXG4gICAgdmFyIG1hc2tlZFNyYyA9IHNyYztcbiAgICB2YXIgbWF0Y2g7XG4gICAgdmFyIGtlZXBQcmV2Q2hhciwgcHJldkNoYXI7XG5cbiAgICAvLyBNYXNrIG91dCByZWZsaW5rc1xuICAgIGlmICh0aGlzLnRva2Vucy5saW5rcykge1xuICAgICAgdmFyIGxpbmtzID0gT2JqZWN0LmtleXModGhpcy50b2tlbnMubGlua3MpO1xuICAgICAgaWYgKGxpbmtzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgd2hpbGUgKChtYXRjaCA9IHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5yZWZsaW5rU2VhcmNoLmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgICAgIGlmIChsaW5rcy5pbmNsdWRlcyhtYXRjaFswXS5zbGljZShtYXRjaFswXS5sYXN0SW5kZXhPZignWycpICsgMSwgLTEpKSkge1xuICAgICAgICAgICAgbWFza2VkU3JjID0gbWFza2VkU3JjLnNsaWNlKDAsIG1hdGNoLmluZGV4KSArICdbJyArIHJlcGVhdFN0cmluZygnYScsIG1hdGNoWzBdLmxlbmd0aCAtIDIpICsgJ10nICsgbWFza2VkU3JjLnNsaWNlKHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5yZWZsaW5rU2VhcmNoLmxhc3RJbmRleCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIC8vIE1hc2sgb3V0IG90aGVyIGJsb2Nrc1xuICAgIHdoaWxlICgobWF0Y2ggPSB0aGlzLnRva2VuaXplci5ydWxlcy5pbmxpbmUuYmxvY2tTa2lwLmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgbWFza2VkU3JjID0gbWFza2VkU3JjLnNsaWNlKDAsIG1hdGNoLmluZGV4KSArICdbJyArIHJlcGVhdFN0cmluZygnYScsIG1hdGNoWzBdLmxlbmd0aCAtIDIpICsgJ10nICsgbWFza2VkU3JjLnNsaWNlKHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5ibG9ja1NraXAubGFzdEluZGV4KTtcbiAgICB9XG5cbiAgICAvLyBNYXNrIG91dCBlc2NhcGVkIGVtICYgc3Ryb25nIGRlbGltaXRlcnNcbiAgICB3aGlsZSAoKG1hdGNoID0gdGhpcy50b2tlbml6ZXIucnVsZXMuaW5saW5lLmVzY2FwZWRFbVN0LmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgbWFza2VkU3JjID0gbWFza2VkU3JjLnNsaWNlKDAsIG1hdGNoLmluZGV4ICsgbWF0Y2hbMF0ubGVuZ3RoIC0gMikgKyAnKysnICsgbWFza2VkU3JjLnNsaWNlKHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5lc2NhcGVkRW1TdC5sYXN0SW5kZXgpO1xuICAgICAgdGhpcy50b2tlbml6ZXIucnVsZXMuaW5saW5lLmVzY2FwZWRFbVN0Lmxhc3RJbmRleC0tO1xuICAgIH1cbiAgICB3aGlsZSAoc3JjKSB7XG4gICAgICBpZiAoIWtlZXBQcmV2Q2hhcikge1xuICAgICAgICBwcmV2Q2hhciA9ICcnO1xuICAgICAgfVxuICAgICAga2VlcFByZXZDaGFyID0gZmFsc2U7XG5cbiAgICAgIC8vIGV4dGVuc2lvbnNcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5pbmxpbmUgJiYgdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMuaW5saW5lLnNvbWUoZnVuY3Rpb24gKGV4dFRva2VuaXplcikge1xuICAgICAgICBpZiAodG9rZW4gPSBleHRUb2tlbml6ZXIuY2FsbCh7XG4gICAgICAgICAgbGV4ZXI6IF90aGlzMlxuICAgICAgICB9LCBzcmMsIHRva2VucykpIHtcbiAgICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9KSkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gZXNjYXBlXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5lc2NhcGUoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0YWdcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLnRhZyhzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2Vuc1t0b2tlbnMubGVuZ3RoIC0gMV07XG4gICAgICAgIGlmIChsYXN0VG9rZW4gJiYgdG9rZW4udHlwZSA9PT0gJ3RleHQnICYmIGxhc3RUb2tlbi50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICBsYXN0VG9rZW4ucmF3ICs9IHRva2VuLnJhdztcbiAgICAgICAgICBsYXN0VG9rZW4udGV4dCArPSB0b2tlbi50ZXh0O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgfVxuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gbGlua1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIubGluayhzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIHJlZmxpbmssIG5vbGlua1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIucmVmbGluayhzcmMsIHRoaXMudG9rZW5zLmxpbmtzKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbnNbdG9rZW5zLmxlbmd0aCAtIDFdO1xuICAgICAgICBpZiAobGFzdFRva2VuICYmIHRva2VuLnR5cGUgPT09ICd0ZXh0JyAmJiBsYXN0VG9rZW4udHlwZSA9PT0gJ3RleHQnKSB7XG4gICAgICAgICAgbGFzdFRva2VuLnJhdyArPSB0b2tlbi5yYXc7XG4gICAgICAgICAgbGFzdFRva2VuLnRleHQgKz0gdG9rZW4udGV4dDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIH1cbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGVtICYgc3Ryb25nXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5lbVN0cm9uZyhzcmMsIG1hc2tlZFNyYywgcHJldkNoYXIpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGNvZGVcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmNvZGVzcGFuKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gYnJcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmJyKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gZGVsIChnZm0pXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5kZWwoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBhdXRvbGlua1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIuYXV0b2xpbmsoc3JjLCBtYW5nbGUpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIHVybCAoZ2ZtKVxuICAgICAgaWYgKCF0aGlzLnN0YXRlLmluTGluayAmJiAodG9rZW4gPSB0aGlzLnRva2VuaXplci51cmwoc3JjLCBtYW5nbGUpKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0ZXh0XG4gICAgICAvLyBwcmV2ZW50IGlubGluZVRleHQgY29uc3VtaW5nIGV4dGVuc2lvbnMgYnkgY2xpcHBpbmcgJ3NyYycgdG8gZXh0ZW5zaW9uIHN0YXJ0XG4gICAgICBjdXRTcmMgPSBzcmM7XG4gICAgICBpZiAodGhpcy5vcHRpb25zLmV4dGVuc2lvbnMgJiYgdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMuc3RhcnRJbmxpbmUpIHtcbiAgICAgICAgKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICB2YXIgc3RhcnRJbmRleCA9IEluZmluaXR5O1xuICAgICAgICAgIHZhciB0ZW1wU3JjID0gc3JjLnNsaWNlKDEpO1xuICAgICAgICAgIHZhciB0ZW1wU3RhcnQgPSB2b2lkIDA7XG4gICAgICAgICAgX3RoaXMyLm9wdGlvbnMuZXh0ZW5zaW9ucy5zdGFydElubGluZS5mb3JFYWNoKGZ1bmN0aW9uIChnZXRTdGFydEluZGV4KSB7XG4gICAgICAgICAgICB0ZW1wU3RhcnQgPSBnZXRTdGFydEluZGV4LmNhbGwoe1xuICAgICAgICAgICAgICBsZXhlcjogdGhpc1xuICAgICAgICAgICAgfSwgdGVtcFNyYyk7XG4gICAgICAgICAgICBpZiAodHlwZW9mIHRlbXBTdGFydCA9PT0gJ251bWJlcicgJiYgdGVtcFN0YXJ0ID49IDApIHtcbiAgICAgICAgICAgICAgc3RhcnRJbmRleCA9IE1hdGgubWluKHN0YXJ0SW5kZXgsIHRlbXBTdGFydCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgaWYgKHN0YXJ0SW5kZXggPCBJbmZpbml0eSAmJiBzdGFydEluZGV4ID49IDApIHtcbiAgICAgICAgICAgIGN1dFNyYyA9IHNyYy5zdWJzdHJpbmcoMCwgc3RhcnRJbmRleCArIDEpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSkoKTtcbiAgICAgIH1cbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmlubGluZVRleHQoY3V0U3JjLCBzbWFydHlwYW50cykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgaWYgKHRva2VuLnJhdy5zbGljZSgtMSkgIT09ICdfJykge1xuICAgICAgICAgIC8vIFRyYWNrIHByZXZDaGFyIGJlZm9yZSBzdHJpbmcgb2YgX19fXyBzdGFydGVkXG4gICAgICAgICAgcHJldkNoYXIgPSB0b2tlbi5yYXcuc2xpY2UoLTEpO1xuICAgICAgICB9XG4gICAgICAgIGtlZXBQcmV2Q2hhciA9IHRydWU7XG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2Vuc1t0b2tlbnMubGVuZ3RoIC0gMV07XG4gICAgICAgIGlmIChsYXN0VG9rZW4gJiYgbGFzdFRva2VuLnR5cGUgPT09ICd0ZXh0Jykge1xuICAgICAgICAgIGxhc3RUb2tlbi5yYXcgKz0gdG9rZW4ucmF3O1xuICAgICAgICAgIGxhc3RUb2tlbi50ZXh0ICs9IHRva2VuLnRleHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgaWYgKHNyYykge1xuICAgICAgICB2YXIgZXJyTXNnID0gJ0luZmluaXRlIGxvb3Agb24gYnl0ZTogJyArIHNyYy5jaGFyQ29kZUF0KDApO1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnNpbGVudCkge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoZXJyTXNnKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoZXJyTXNnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdG9rZW5zO1xuICB9O1xuICBfY3JlYXRlQ2xhc3MoTGV4ZXIsIG51bGwsIFt7XG4gICAga2V5OiBcInJ1bGVzXCIsXG4gICAgZ2V0OiBmdW5jdGlvbiBnZXQoKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBibG9jazogYmxvY2ssXG4gICAgICAgIGlubGluZTogaW5saW5lXG4gICAgICB9O1xuICAgIH1cbiAgfV0pO1xuICByZXR1cm4gTGV4ZXI7XG59KCk7XG5cbi8qKlxuICogUmVuZGVyZXJcbiAqL1xudmFyIFJlbmRlcmVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gUmVuZGVyZXIob3B0aW9ucykge1xuICAgIHRoaXMub3B0aW9ucyA9IG9wdGlvbnMgfHwgZXhwb3J0cy5kZWZhdWx0cztcbiAgfVxuICB2YXIgX3Byb3RvID0gUmVuZGVyZXIucHJvdG90eXBlO1xuICBfcHJvdG8uY29kZSA9IGZ1bmN0aW9uIGNvZGUoX2NvZGUsIGluZm9zdHJpbmcsIGVzY2FwZWQpIHtcbiAgICB2YXIgbGFuZyA9IChpbmZvc3RyaW5nIHx8ICcnKS5tYXRjaCgvXFxTKi8pWzBdO1xuICAgIGlmICh0aGlzLm9wdGlvbnMuaGlnaGxpZ2h0KSB7XG4gICAgICB2YXIgb3V0ID0gdGhpcy5vcHRpb25zLmhpZ2hsaWdodChfY29kZSwgbGFuZyk7XG4gICAgICBpZiAob3V0ICE9IG51bGwgJiYgb3V0ICE9PSBfY29kZSkge1xuICAgICAgICBlc2NhcGVkID0gdHJ1ZTtcbiAgICAgICAgX2NvZGUgPSBvdXQ7XG4gICAgICB9XG4gICAgfVxuICAgIF9jb2RlID0gX2NvZGUucmVwbGFjZSgvXFxuJC8sICcnKSArICdcXG4nO1xuICAgIGlmICghbGFuZykge1xuICAgICAgcmV0dXJuICc8cHJlPjxjb2RlPicgKyAoZXNjYXBlZCA/IF9jb2RlIDogZXNjYXBlKF9jb2RlLCB0cnVlKSkgKyAnPC9jb2RlPjwvcHJlPlxcbic7XG4gICAgfVxuICAgIHJldHVybiAnPHByZT48Y29kZSBjbGFzcz1cIicgKyB0aGlzLm9wdGlvbnMubGFuZ1ByZWZpeCArIGVzY2FwZShsYW5nKSArICdcIj4nICsgKGVzY2FwZWQgPyBfY29kZSA6IGVzY2FwZShfY29kZSwgdHJ1ZSkpICsgJzwvY29kZT48L3ByZT5cXG4nO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBxdW90ZVxuICAgKi87XG4gIF9wcm90by5ibG9ja3F1b3RlID0gZnVuY3Rpb24gYmxvY2txdW90ZShxdW90ZSkge1xuICAgIHJldHVybiBcIjxibG9ja3F1b3RlPlxcblwiICsgcXVvdGUgKyBcIjwvYmxvY2txdW90ZT5cXG5cIjtcbiAgfTtcbiAgX3Byb3RvLmh0bWwgPSBmdW5jdGlvbiBodG1sKF9odG1sKSB7XG4gICAgcmV0dXJuIF9odG1sO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqIEBwYXJhbSB7c3RyaW5nfSBsZXZlbFxuICAgKiBAcGFyYW0ge3N0cmluZ30gcmF3XG4gICAqIEBwYXJhbSB7YW55fSBzbHVnZ2VyXG4gICAqLztcbiAgX3Byb3RvLmhlYWRpbmcgPSBmdW5jdGlvbiBoZWFkaW5nKHRleHQsIGxldmVsLCByYXcsIHNsdWdnZXIpIHtcbiAgICBpZiAodGhpcy5vcHRpb25zLmhlYWRlcklkcykge1xuICAgICAgdmFyIGlkID0gdGhpcy5vcHRpb25zLmhlYWRlclByZWZpeCArIHNsdWdnZXIuc2x1ZyhyYXcpO1xuICAgICAgcmV0dXJuIFwiPGhcIiArIGxldmVsICsgXCIgaWQ9XFxcIlwiICsgaWQgKyBcIlxcXCI+XCIgKyB0ZXh0ICsgXCI8L2hcIiArIGxldmVsICsgXCI+XFxuXCI7XG4gICAgfVxuXG4gICAgLy8gaWdub3JlIElEc1xuICAgIHJldHVybiBcIjxoXCIgKyBsZXZlbCArIFwiPlwiICsgdGV4dCArIFwiPC9oXCIgKyBsZXZlbCArIFwiPlxcblwiO1xuICB9O1xuICBfcHJvdG8uaHIgPSBmdW5jdGlvbiBocigpIHtcbiAgICByZXR1cm4gdGhpcy5vcHRpb25zLnhodG1sID8gJzxoci8+XFxuJyA6ICc8aHI+XFxuJztcbiAgfTtcbiAgX3Byb3RvLmxpc3QgPSBmdW5jdGlvbiBsaXN0KGJvZHksIG9yZGVyZWQsIHN0YXJ0KSB7XG4gICAgdmFyIHR5cGUgPSBvcmRlcmVkID8gJ29sJyA6ICd1bCcsXG4gICAgICBzdGFydGF0dCA9IG9yZGVyZWQgJiYgc3RhcnQgIT09IDEgPyAnIHN0YXJ0PVwiJyArIHN0YXJ0ICsgJ1wiJyA6ICcnO1xuICAgIHJldHVybiAnPCcgKyB0eXBlICsgc3RhcnRhdHQgKyAnPlxcbicgKyBib2R5ICsgJzwvJyArIHR5cGUgKyAnPlxcbic7XG4gIH1cblxuICAvKipcbiAgICogQHBhcmFtIHtzdHJpbmd9IHRleHRcbiAgICovO1xuICBfcHJvdG8ubGlzdGl0ZW0gPSBmdW5jdGlvbiBsaXN0aXRlbSh0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPGxpPlwiICsgdGV4dCArIFwiPC9saT5cXG5cIjtcbiAgfTtcbiAgX3Byb3RvLmNoZWNrYm94ID0gZnVuY3Rpb24gY2hlY2tib3goY2hlY2tlZCkge1xuICAgIHJldHVybiAnPGlucHV0ICcgKyAoY2hlY2tlZCA/ICdjaGVja2VkPVwiXCIgJyA6ICcnKSArICdkaXNhYmxlZD1cIlwiIHR5cGU9XCJjaGVja2JveFwiJyArICh0aGlzLm9wdGlvbnMueGh0bWwgPyAnIC8nIDogJycpICsgJz4gJztcbiAgfVxuXG4gIC8qKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICAgKi87XG4gIF9wcm90by5wYXJhZ3JhcGggPSBmdW5jdGlvbiBwYXJhZ3JhcGgodGV4dCkge1xuICAgIHJldHVybiBcIjxwPlwiICsgdGV4dCArIFwiPC9wPlxcblwiO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBoZWFkZXJcbiAgICogQHBhcmFtIHtzdHJpbmd9IGJvZHlcbiAgICovO1xuICBfcHJvdG8udGFibGUgPSBmdW5jdGlvbiB0YWJsZShoZWFkZXIsIGJvZHkpIHtcbiAgICBpZiAoYm9keSkgYm9keSA9IFwiPHRib2R5PlwiICsgYm9keSArIFwiPC90Ym9keT5cIjtcbiAgICByZXR1cm4gJzx0YWJsZT5cXG4nICsgJzx0aGVhZD5cXG4nICsgaGVhZGVyICsgJzwvdGhlYWQ+XFxuJyArIGJvZHkgKyAnPC90YWJsZT5cXG4nO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBjb250ZW50XG4gICAqLztcbiAgX3Byb3RvLnRhYmxlcm93ID0gZnVuY3Rpb24gdGFibGVyb3coY29udGVudCkge1xuICAgIHJldHVybiBcIjx0cj5cXG5cIiArIGNvbnRlbnQgKyBcIjwvdHI+XFxuXCI7XG4gIH07XG4gIF9wcm90by50YWJsZWNlbGwgPSBmdW5jdGlvbiB0YWJsZWNlbGwoY29udGVudCwgZmxhZ3MpIHtcbiAgICB2YXIgdHlwZSA9IGZsYWdzLmhlYWRlciA/ICd0aCcgOiAndGQnO1xuICAgIHZhciB0YWcgPSBmbGFncy5hbGlnbiA/IFwiPFwiICsgdHlwZSArIFwiIGFsaWduPVxcXCJcIiArIGZsYWdzLmFsaWduICsgXCJcXFwiPlwiIDogXCI8XCIgKyB0eXBlICsgXCI+XCI7XG4gICAgcmV0dXJuIHRhZyArIGNvbnRlbnQgKyAoXCI8L1wiICsgdHlwZSArIFwiPlxcblwiKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBzcGFuIGxldmVsIHJlbmRlcmVyXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqLztcbiAgX3Byb3RvLnN0cm9uZyA9IGZ1bmN0aW9uIHN0cm9uZyh0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPHN0cm9uZz5cIiArIHRleHQgKyBcIjwvc3Ryb25nPlwiO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqLztcbiAgX3Byb3RvLmVtID0gZnVuY3Rpb24gZW0odGV4dCkge1xuICAgIHJldHVybiBcIjxlbT5cIiArIHRleHQgKyBcIjwvZW0+XCI7XG4gIH1cblxuICAvKipcbiAgICogQHBhcmFtIHtzdHJpbmd9IHRleHRcbiAgICovO1xuICBfcHJvdG8uY29kZXNwYW4gPSBmdW5jdGlvbiBjb2Rlc3Bhbih0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPGNvZGU+XCIgKyB0ZXh0ICsgXCI8L2NvZGU+XCI7XG4gIH07XG4gIF9wcm90by5iciA9IGZ1bmN0aW9uIGJyKCkge1xuICAgIHJldHVybiB0aGlzLm9wdGlvbnMueGh0bWwgPyAnPGJyLz4nIDogJzxicj4nO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqLztcbiAgX3Byb3RvLmRlbCA9IGZ1bmN0aW9uIGRlbCh0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPGRlbD5cIiArIHRleHQgKyBcIjwvZGVsPlwiO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBocmVmXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0aXRsZVxuICAgKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICAgKi87XG4gIF9wcm90by5saW5rID0gZnVuY3Rpb24gbGluayhocmVmLCB0aXRsZSwgdGV4dCkge1xuICAgIGhyZWYgPSBjbGVhblVybCh0aGlzLm9wdGlvbnMuc2FuaXRpemUsIHRoaXMub3B0aW9ucy5iYXNlVXJsLCBocmVmKTtcbiAgICBpZiAoaHJlZiA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHRleHQ7XG4gICAgfVxuICAgIHZhciBvdXQgPSAnPGEgaHJlZj1cIicgKyBocmVmICsgJ1wiJztcbiAgICBpZiAodGl0bGUpIHtcbiAgICAgIG91dCArPSAnIHRpdGxlPVwiJyArIHRpdGxlICsgJ1wiJztcbiAgICB9XG4gICAgb3V0ICs9ICc+JyArIHRleHQgKyAnPC9hPic7XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIC8qKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gaHJlZlxuICAgKiBAcGFyYW0ge3N0cmluZ30gdGl0bGVcbiAgICogQHBhcmFtIHtzdHJpbmd9IHRleHRcbiAgICovO1xuICBfcHJvdG8uaW1hZ2UgPSBmdW5jdGlvbiBpbWFnZShocmVmLCB0aXRsZSwgdGV4dCkge1xuICAgIGhyZWYgPSBjbGVhblVybCh0aGlzLm9wdGlvbnMuc2FuaXRpemUsIHRoaXMub3B0aW9ucy5iYXNlVXJsLCBocmVmKTtcbiAgICBpZiAoaHJlZiA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHRleHQ7XG4gICAgfVxuICAgIHZhciBvdXQgPSBcIjxpbWcgc3JjPVxcXCJcIiArIGhyZWYgKyBcIlxcXCIgYWx0PVxcXCJcIiArIHRleHQgKyBcIlxcXCJcIjtcbiAgICBpZiAodGl0bGUpIHtcbiAgICAgIG91dCArPSBcIiB0aXRsZT1cXFwiXCIgKyB0aXRsZSArIFwiXFxcIlwiO1xuICAgIH1cbiAgICBvdXQgKz0gdGhpcy5vcHRpb25zLnhodG1sID8gJy8+JyA6ICc+JztcbiAgICByZXR1cm4gb3V0O1xuICB9O1xuICBfcHJvdG8udGV4dCA9IGZ1bmN0aW9uIHRleHQoX3RleHQpIHtcbiAgICByZXR1cm4gX3RleHQ7XG4gIH07XG4gIHJldHVybiBSZW5kZXJlcjtcbn0oKTtcblxuLyoqXG4gKiBUZXh0UmVuZGVyZXJcbiAqIHJldHVybnMgb25seSB0aGUgdGV4dHVhbCBwYXJ0IG9mIHRoZSB0b2tlblxuICovXG52YXIgVGV4dFJlbmRlcmVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gVGV4dFJlbmRlcmVyKCkge31cbiAgdmFyIF9wcm90byA9IFRleHRSZW5kZXJlci5wcm90b3R5cGU7XG4gIC8vIG5vIG5lZWQgZm9yIGJsb2NrIGxldmVsIHJlbmRlcmVyc1xuICBfcHJvdG8uc3Ryb25nID0gZnVuY3Rpb24gc3Ryb25nKHRleHQpIHtcbiAgICByZXR1cm4gdGV4dDtcbiAgfTtcbiAgX3Byb3RvLmVtID0gZnVuY3Rpb24gZW0odGV4dCkge1xuICAgIHJldHVybiB0ZXh0O1xuICB9O1xuICBfcHJvdG8uY29kZXNwYW4gPSBmdW5jdGlvbiBjb2Rlc3Bhbih0ZXh0KSB7XG4gICAgcmV0dXJuIHRleHQ7XG4gIH07XG4gIF9wcm90by5kZWwgPSBmdW5jdGlvbiBkZWwodGV4dCkge1xuICAgIHJldHVybiB0ZXh0O1xuICB9O1xuICBfcHJvdG8uaHRtbCA9IGZ1bmN0aW9uIGh0bWwodGV4dCkge1xuICAgIHJldHVybiB0ZXh0O1xuICB9O1xuICBfcHJvdG8udGV4dCA9IGZ1bmN0aW9uIHRleHQoX3RleHQpIHtcbiAgICByZXR1cm4gX3RleHQ7XG4gIH07XG4gIF9wcm90by5saW5rID0gZnVuY3Rpb24gbGluayhocmVmLCB0aXRsZSwgdGV4dCkge1xuICAgIHJldHVybiAnJyArIHRleHQ7XG4gIH07XG4gIF9wcm90by5pbWFnZSA9IGZ1bmN0aW9uIGltYWdlKGhyZWYsIHRpdGxlLCB0ZXh0KSB7XG4gICAgcmV0dXJuICcnICsgdGV4dDtcbiAgfTtcbiAgX3Byb3RvLmJyID0gZnVuY3Rpb24gYnIoKSB7XG4gICAgcmV0dXJuICcnO1xuICB9O1xuICByZXR1cm4gVGV4dFJlbmRlcmVyO1xufSgpO1xuXG4vKipcbiAqIFNsdWdnZXIgZ2VuZXJhdGVzIGhlYWRlciBpZFxuICovXG52YXIgU2x1Z2dlciA9IC8qI19fUFVSRV9fKi9mdW5jdGlvbiAoKSB7XG4gIGZ1bmN0aW9uIFNsdWdnZXIoKSB7XG4gICAgdGhpcy5zZWVuID0ge307XG4gIH1cblxuICAvKipcbiAgICogQHBhcmFtIHtzdHJpbmd9IHZhbHVlXG4gICAqL1xuICB2YXIgX3Byb3RvID0gU2x1Z2dlci5wcm90b3R5cGU7XG4gIF9wcm90by5zZXJpYWxpemUgPSBmdW5jdGlvbiBzZXJpYWxpemUodmFsdWUpIHtcbiAgICByZXR1cm4gdmFsdWUudG9Mb3dlckNhc2UoKS50cmltKClcbiAgICAvLyByZW1vdmUgaHRtbCB0YWdzXG4gICAgLnJlcGxhY2UoLzxbIVxcL2Etel0uKj8+L2lnLCAnJylcbiAgICAvLyByZW1vdmUgdW53YW50ZWQgY2hhcnNcbiAgICAucmVwbGFjZSgvW1xcdTIwMDAtXFx1MjA2RlxcdTJFMDAtXFx1MkU3RlxcXFwnIVwiIyQlJigpKissLi86Ozw9Pj9AW1xcXV5ge3x9fl0vZywgJycpLnJlcGxhY2UoL1xccy9nLCAnLScpO1xuICB9XG5cbiAgLyoqXG4gICAqIEZpbmRzIHRoZSBuZXh0IHNhZmUgKHVuaXF1ZSkgc2x1ZyB0byB1c2VcbiAgICogQHBhcmFtIHtzdHJpbmd9IG9yaWdpbmFsU2x1Z1xuICAgKiBAcGFyYW0ge2Jvb2xlYW59IGlzRHJ5UnVuXG4gICAqLztcbiAgX3Byb3RvLmdldE5leHRTYWZlU2x1ZyA9IGZ1bmN0aW9uIGdldE5leHRTYWZlU2x1ZyhvcmlnaW5hbFNsdWcsIGlzRHJ5UnVuKSB7XG4gICAgdmFyIHNsdWcgPSBvcmlnaW5hbFNsdWc7XG4gICAgdmFyIG9jY3VyZW5jZUFjY3VtdWxhdG9yID0gMDtcbiAgICBpZiAodGhpcy5zZWVuLmhhc093blByb3BlcnR5KHNsdWcpKSB7XG4gICAgICBvY2N1cmVuY2VBY2N1bXVsYXRvciA9IHRoaXMuc2VlbltvcmlnaW5hbFNsdWddO1xuICAgICAgZG8ge1xuICAgICAgICBvY2N1cmVuY2VBY2N1bXVsYXRvcisrO1xuICAgICAgICBzbHVnID0gb3JpZ2luYWxTbHVnICsgJy0nICsgb2NjdXJlbmNlQWNjdW11bGF0b3I7XG4gICAgICB9IHdoaWxlICh0aGlzLnNlZW4uaGFzT3duUHJvcGVydHkoc2x1ZykpO1xuICAgIH1cbiAgICBpZiAoIWlzRHJ5UnVuKSB7XG4gICAgICB0aGlzLnNlZW5bb3JpZ2luYWxTbHVnXSA9IG9jY3VyZW5jZUFjY3VtdWxhdG9yO1xuICAgICAgdGhpcy5zZWVuW3NsdWddID0gMDtcbiAgICB9XG4gICAgcmV0dXJuIHNsdWc7XG4gIH1cblxuICAvKipcbiAgICogQ29udmVydCBzdHJpbmcgdG8gdW5pcXVlIGlkXG4gICAqIEBwYXJhbSB7b2JqZWN0fSBbb3B0aW9uc11cbiAgICogQHBhcmFtIHtib29sZWFufSBbb3B0aW9ucy5kcnlydW5dIEdlbmVyYXRlcyB0aGUgbmV4dCB1bmlxdWUgc2x1ZyB3aXRob3V0XG4gICAqIHVwZGF0aW5nIHRoZSBpbnRlcm5hbCBhY2N1bXVsYXRvci5cbiAgICovO1xuICBfcHJvdG8uc2x1ZyA9IGZ1bmN0aW9uIHNsdWcodmFsdWUsIG9wdGlvbnMpIHtcbiAgICBpZiAob3B0aW9ucyA9PT0gdm9pZCAwKSB7XG4gICAgICBvcHRpb25zID0ge307XG4gICAgfVxuICAgIHZhciBzbHVnID0gdGhpcy5zZXJpYWxpemUodmFsdWUpO1xuICAgIHJldHVybiB0aGlzLmdldE5leHRTYWZlU2x1ZyhzbHVnLCBvcHRpb25zLmRyeXJ1bik7XG4gIH07XG4gIHJldHVybiBTbHVnZ2VyO1xufSgpO1xuXG4vKipcbiAqIFBhcnNpbmcgJiBDb21waWxpbmdcbiAqL1xudmFyIFBhcnNlciA9IC8qI19fUFVSRV9fKi9mdW5jdGlvbiAoKSB7XG4gIGZ1bmN0aW9uIFBhcnNlcihvcHRpb25zKSB7XG4gICAgdGhpcy5vcHRpb25zID0gb3B0aW9ucyB8fCBleHBvcnRzLmRlZmF1bHRzO1xuICAgIHRoaXMub3B0aW9ucy5yZW5kZXJlciA9IHRoaXMub3B0aW9ucy5yZW5kZXJlciB8fCBuZXcgUmVuZGVyZXIoKTtcbiAgICB0aGlzLnJlbmRlcmVyID0gdGhpcy5vcHRpb25zLnJlbmRlcmVyO1xuICAgIHRoaXMucmVuZGVyZXIub3B0aW9ucyA9IHRoaXMub3B0aW9ucztcbiAgICB0aGlzLnRleHRSZW5kZXJlciA9IG5ldyBUZXh0UmVuZGVyZXIoKTtcbiAgICB0aGlzLnNsdWdnZXIgPSBuZXcgU2x1Z2dlcigpO1xuICB9XG5cbiAgLyoqXG4gICAqIFN0YXRpYyBQYXJzZSBNZXRob2RcbiAgICovXG4gIFBhcnNlci5wYXJzZSA9IGZ1bmN0aW9uIHBhcnNlKHRva2Vucywgb3B0aW9ucykge1xuICAgIHZhciBwYXJzZXIgPSBuZXcgUGFyc2VyKG9wdGlvbnMpO1xuICAgIHJldHVybiBwYXJzZXIucGFyc2UodG9rZW5zKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBTdGF0aWMgUGFyc2UgSW5saW5lIE1ldGhvZFxuICAgKi87XG4gIFBhcnNlci5wYXJzZUlubGluZSA9IGZ1bmN0aW9uIHBhcnNlSW5saW5lKHRva2Vucywgb3B0aW9ucykge1xuICAgIHZhciBwYXJzZXIgPSBuZXcgUGFyc2VyKG9wdGlvbnMpO1xuICAgIHJldHVybiBwYXJzZXIucGFyc2VJbmxpbmUodG9rZW5zKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBQYXJzZSBMb29wXG4gICAqLztcbiAgdmFyIF9wcm90byA9IFBhcnNlci5wcm90b3R5cGU7XG4gIF9wcm90by5wYXJzZSA9IGZ1bmN0aW9uIHBhcnNlKHRva2VucywgdG9wKSB7XG4gICAgaWYgKHRvcCA9PT0gdm9pZCAwKSB7XG4gICAgICB0b3AgPSB0cnVlO1xuICAgIH1cbiAgICB2YXIgb3V0ID0gJycsXG4gICAgICBpLFxuICAgICAgaixcbiAgICAgIGssXG4gICAgICBsMixcbiAgICAgIGwzLFxuICAgICAgcm93LFxuICAgICAgY2VsbCxcbiAgICAgIGhlYWRlcixcbiAgICAgIGJvZHksXG4gICAgICB0b2tlbixcbiAgICAgIG9yZGVyZWQsXG4gICAgICBzdGFydCxcbiAgICAgIGxvb3NlLFxuICAgICAgaXRlbUJvZHksXG4gICAgICBpdGVtLFxuICAgICAgY2hlY2tlZCxcbiAgICAgIHRhc2ssXG4gICAgICBjaGVja2JveCxcbiAgICAgIHJldDtcbiAgICB2YXIgbCA9IHRva2Vucy5sZW5ndGg7XG4gICAgZm9yIChpID0gMDsgaSA8IGw7IGkrKykge1xuICAgICAgdG9rZW4gPSB0b2tlbnNbaV07XG5cbiAgICAgIC8vIFJ1biBhbnkgcmVuZGVyZXIgZXh0ZW5zaW9uc1xuICAgICAgaWYgKHRoaXMub3B0aW9ucy5leHRlbnNpb25zICYmIHRoaXMub3B0aW9ucy5leHRlbnNpb25zLnJlbmRlcmVycyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5yZW5kZXJlcnNbdG9rZW4udHlwZV0pIHtcbiAgICAgICAgcmV0ID0gdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMucmVuZGVyZXJzW3Rva2VuLnR5cGVdLmNhbGwoe1xuICAgICAgICAgIHBhcnNlcjogdGhpc1xuICAgICAgICB9LCB0b2tlbik7XG4gICAgICAgIGlmIChyZXQgIT09IGZhbHNlIHx8ICFbJ3NwYWNlJywgJ2hyJywgJ2hlYWRpbmcnLCAnY29kZScsICd0YWJsZScsICdibG9ja3F1b3RlJywgJ2xpc3QnLCAnaHRtbCcsICdwYXJhZ3JhcGgnLCAndGV4dCddLmluY2x1ZGVzKHRva2VuLnR5cGUpKSB7XG4gICAgICAgICAgb3V0ICs9IHJldCB8fCAnJztcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgc3dpdGNoICh0b2tlbi50eXBlKSB7XG4gICAgICAgIGNhc2UgJ3NwYWNlJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2hyJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5ocigpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdoZWFkaW5nJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5oZWFkaW5nKHRoaXMucGFyc2VJbmxpbmUodG9rZW4udG9rZW5zKSwgdG9rZW4uZGVwdGgsIHVuZXNjYXBlKHRoaXMucGFyc2VJbmxpbmUodG9rZW4udG9rZW5zLCB0aGlzLnRleHRSZW5kZXJlcikpLCB0aGlzLnNsdWdnZXIpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdjb2RlJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5jb2RlKHRva2VuLnRleHQsIHRva2VuLmxhbmcsIHRva2VuLmVzY2FwZWQpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICd0YWJsZSc6XG4gICAgICAgICAge1xuICAgICAgICAgICAgaGVhZGVyID0gJyc7XG5cbiAgICAgICAgICAgIC8vIGhlYWRlclxuICAgICAgICAgICAgY2VsbCA9ICcnO1xuICAgICAgICAgICAgbDIgPSB0b2tlbi5oZWFkZXIubGVuZ3RoO1xuICAgICAgICAgICAgZm9yIChqID0gMDsgaiA8IGwyOyBqKyspIHtcbiAgICAgICAgICAgICAgY2VsbCArPSB0aGlzLnJlbmRlcmVyLnRhYmxlY2VsbCh0aGlzLnBhcnNlSW5saW5lKHRva2VuLmhlYWRlcltqXS50b2tlbnMpLCB7XG4gICAgICAgICAgICAgICAgaGVhZGVyOiB0cnVlLFxuICAgICAgICAgICAgICAgIGFsaWduOiB0b2tlbi5hbGlnbltqXVxuICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGhlYWRlciArPSB0aGlzLnJlbmRlcmVyLnRhYmxlcm93KGNlbGwpO1xuICAgICAgICAgICAgYm9keSA9ICcnO1xuICAgICAgICAgICAgbDIgPSB0b2tlbi5yb3dzLmxlbmd0aDtcbiAgICAgICAgICAgIGZvciAoaiA9IDA7IGogPCBsMjsgaisrKSB7XG4gICAgICAgICAgICAgIHJvdyA9IHRva2VuLnJvd3Nbal07XG4gICAgICAgICAgICAgIGNlbGwgPSAnJztcbiAgICAgICAgICAgICAgbDMgPSByb3cubGVuZ3RoO1xuICAgICAgICAgICAgICBmb3IgKGsgPSAwOyBrIDwgbDM7IGsrKykge1xuICAgICAgICAgICAgICAgIGNlbGwgKz0gdGhpcy5yZW5kZXJlci50YWJsZWNlbGwodGhpcy5wYXJzZUlubGluZShyb3dba10udG9rZW5zKSwge1xuICAgICAgICAgICAgICAgICAgaGVhZGVyOiBmYWxzZSxcbiAgICAgICAgICAgICAgICAgIGFsaWduOiB0b2tlbi5hbGlnbltrXVxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIGJvZHkgKz0gdGhpcy5yZW5kZXJlci50YWJsZXJvdyhjZWxsKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCArPSB0aGlzLnJlbmRlcmVyLnRhYmxlKGhlYWRlciwgYm9keSk7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2Jsb2NrcXVvdGUnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGJvZHkgPSB0aGlzLnBhcnNlKHRva2VuLnRva2Vucyk7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5ibG9ja3F1b3RlKGJvZHkpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdsaXN0JzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvcmRlcmVkID0gdG9rZW4ub3JkZXJlZDtcbiAgICAgICAgICAgIHN0YXJ0ID0gdG9rZW4uc3RhcnQ7XG4gICAgICAgICAgICBsb29zZSA9IHRva2VuLmxvb3NlO1xuICAgICAgICAgICAgbDIgPSB0b2tlbi5pdGVtcy5sZW5ndGg7XG4gICAgICAgICAgICBib2R5ID0gJyc7XG4gICAgICAgICAgICBmb3IgKGogPSAwOyBqIDwgbDI7IGorKykge1xuICAgICAgICAgICAgICBpdGVtID0gdG9rZW4uaXRlbXNbal07XG4gICAgICAgICAgICAgIGNoZWNrZWQgPSBpdGVtLmNoZWNrZWQ7XG4gICAgICAgICAgICAgIHRhc2sgPSBpdGVtLnRhc2s7XG4gICAgICAgICAgICAgIGl0ZW1Cb2R5ID0gJyc7XG4gICAgICAgICAgICAgIGlmIChpdGVtLnRhc2spIHtcbiAgICAgICAgICAgICAgICBjaGVja2JveCA9IHRoaXMucmVuZGVyZXIuY2hlY2tib3goY2hlY2tlZCk7XG4gICAgICAgICAgICAgICAgaWYgKGxvb3NlKSB7XG4gICAgICAgICAgICAgICAgICBpZiAoaXRlbS50b2tlbnMubGVuZ3RoID4gMCAmJiBpdGVtLnRva2Vuc1swXS50eXBlID09PSAncGFyYWdyYXBoJykge1xuICAgICAgICAgICAgICAgICAgICBpdGVtLnRva2Vuc1swXS50ZXh0ID0gY2hlY2tib3ggKyAnICcgKyBpdGVtLnRva2Vuc1swXS50ZXh0O1xuICAgICAgICAgICAgICAgICAgICBpZiAoaXRlbS50b2tlbnNbMF0udG9rZW5zICYmIGl0ZW0udG9rZW5zWzBdLnRva2Vucy5sZW5ndGggPiAwICYmIGl0ZW0udG9rZW5zWzBdLnRva2Vuc1swXS50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICAgICAgICAgICAgICBpdGVtLnRva2Vuc1swXS50b2tlbnNbMF0udGV4dCA9IGNoZWNrYm94ICsgJyAnICsgaXRlbS50b2tlbnNbMF0udG9rZW5zWzBdLnRleHQ7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGl0ZW0udG9rZW5zLnVuc2hpZnQoe1xuICAgICAgICAgICAgICAgICAgICAgIHR5cGU6ICd0ZXh0JyxcbiAgICAgICAgICAgICAgICAgICAgICB0ZXh0OiBjaGVja2JveFxuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgaXRlbUJvZHkgKz0gY2hlY2tib3g7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIGl0ZW1Cb2R5ICs9IHRoaXMucGFyc2UoaXRlbS50b2tlbnMsIGxvb3NlKTtcbiAgICAgICAgICAgICAgYm9keSArPSB0aGlzLnJlbmRlcmVyLmxpc3RpdGVtKGl0ZW1Cb2R5LCB0YXNrLCBjaGVja2VkKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCArPSB0aGlzLnJlbmRlcmVyLmxpc3QoYm9keSwgb3JkZXJlZCwgc3RhcnQpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdodG1sJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICAvLyBUT0RPIHBhcnNlIGlubGluZSBjb250ZW50IGlmIHBhcmFtZXRlciBtYXJrZG93bj0xXG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5odG1sKHRva2VuLnRleHQpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdwYXJhZ3JhcGgnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIG91dCArPSB0aGlzLnJlbmRlcmVyLnBhcmFncmFwaCh0aGlzLnBhcnNlSW5saW5lKHRva2VuLnRva2VucykpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICd0ZXh0JzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBib2R5ID0gdG9rZW4udG9rZW5zID8gdGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMpIDogdG9rZW4udGV4dDtcbiAgICAgICAgICAgIHdoaWxlIChpICsgMSA8IGwgJiYgdG9rZW5zW2kgKyAxXS50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICAgICAgdG9rZW4gPSB0b2tlbnNbKytpXTtcbiAgICAgICAgICAgICAgYm9keSArPSAnXFxuJyArICh0b2tlbi50b2tlbnMgPyB0aGlzLnBhcnNlSW5saW5lKHRva2VuLnRva2VucykgOiB0b2tlbi50ZXh0KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCArPSB0b3AgPyB0aGlzLnJlbmRlcmVyLnBhcmFncmFwaChib2R5KSA6IGJvZHk7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAge1xuICAgICAgICAgICAgdmFyIGVyck1zZyA9ICdUb2tlbiB3aXRoIFwiJyArIHRva2VuLnR5cGUgKyAnXCIgdHlwZSB3YXMgbm90IGZvdW5kLic7XG4gICAgICAgICAgICBpZiAodGhpcy5vcHRpb25zLnNpbGVudCkge1xuICAgICAgICAgICAgICBjb25zb2xlLmVycm9yKGVyck1zZyk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcihlcnJNc2cpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIC8qKlxuICAgKiBQYXJzZSBJbmxpbmUgVG9rZW5zXG4gICAqLztcbiAgX3Byb3RvLnBhcnNlSW5saW5lID0gZnVuY3Rpb24gcGFyc2VJbmxpbmUodG9rZW5zLCByZW5kZXJlcikge1xuICAgIHJlbmRlcmVyID0gcmVuZGVyZXIgfHwgdGhpcy5yZW5kZXJlcjtcbiAgICB2YXIgb3V0ID0gJycsXG4gICAgICBpLFxuICAgICAgdG9rZW4sXG4gICAgICByZXQ7XG4gICAgdmFyIGwgPSB0b2tlbnMubGVuZ3RoO1xuICAgIGZvciAoaSA9IDA7IGkgPCBsOyBpKyspIHtcbiAgICAgIHRva2VuID0gdG9rZW5zW2ldO1xuXG4gICAgICAvLyBSdW4gYW55IHJlbmRlcmVyIGV4dGVuc2lvbnNcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5yZW5kZXJlcnMgJiYgdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMucmVuZGVyZXJzW3Rva2VuLnR5cGVdKSB7XG4gICAgICAgIHJldCA9IHRoaXMub3B0aW9ucy5leHRlbnNpb25zLnJlbmRlcmVyc1t0b2tlbi50eXBlXS5jYWxsKHtcbiAgICAgICAgICBwYXJzZXI6IHRoaXNcbiAgICAgICAgfSwgdG9rZW4pO1xuICAgICAgICBpZiAocmV0ICE9PSBmYWxzZSB8fCAhWydlc2NhcGUnLCAnaHRtbCcsICdsaW5rJywgJ2ltYWdlJywgJ3N0cm9uZycsICdlbScsICdjb2Rlc3BhbicsICdicicsICdkZWwnLCAndGV4dCddLmluY2x1ZGVzKHRva2VuLnR5cGUpKSB7XG4gICAgICAgICAgb3V0ICs9IHJldCB8fCAnJztcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgc3dpdGNoICh0b2tlbi50eXBlKSB7XG4gICAgICAgIGNhc2UgJ2VzY2FwZSc6XG4gICAgICAgICAge1xuICAgICAgICAgICAgb3V0ICs9IHJlbmRlcmVyLnRleHQodG9rZW4udGV4dCk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2h0bWwnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIG91dCArPSByZW5kZXJlci5odG1sKHRva2VuLnRleHQpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdsaW5rJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIubGluayh0b2tlbi5ocmVmLCB0b2tlbi50aXRsZSwgdGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMsIHJlbmRlcmVyKSk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2ltYWdlJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuaW1hZ2UodG9rZW4uaHJlZiwgdG9rZW4udGl0bGUsIHRva2VuLnRleHQpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdzdHJvbmcnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIG91dCArPSByZW5kZXJlci5zdHJvbmcodGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMsIHJlbmRlcmVyKSk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2VtJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuZW0odGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMsIHJlbmRlcmVyKSk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2NvZGVzcGFuJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuY29kZXNwYW4odG9rZW4udGV4dCk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2JyJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuYnIoKTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgY2FzZSAnZGVsJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuZGVsKHRoaXMucGFyc2VJbmxpbmUodG9rZW4udG9rZW5zLCByZW5kZXJlcikpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICd0ZXh0JzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIudGV4dCh0b2tlbi50ZXh0KTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICB7XG4gICAgICAgICAgICB2YXIgZXJyTXNnID0gJ1Rva2VuIHdpdGggXCInICsgdG9rZW4udHlwZSArICdcIiB0eXBlIHdhcyBub3QgZm91bmQuJztcbiAgICAgICAgICAgIGlmICh0aGlzLm9wdGlvbnMuc2lsZW50KSB7XG4gICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoZXJyTXNnKTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGVyck1zZyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gb3V0O1xuICB9O1xuICByZXR1cm4gUGFyc2VyO1xufSgpO1xuXG52YXIgSG9va3MgPSAvKiNfX1BVUkVfXyovZnVuY3Rpb24gKCkge1xuICBmdW5jdGlvbiBIb29rcyhvcHRpb25zKSB7XG4gICAgdGhpcy5vcHRpb25zID0gb3B0aW9ucyB8fCBleHBvcnRzLmRlZmF1bHRzO1xuICB9XG4gIHZhciBfcHJvdG8gPSBIb29rcy5wcm90b3R5cGU7XG4gIC8qKlxuICAgKiBQcm9jZXNzIG1hcmtkb3duIGJlZm9yZSBtYXJrZWRcbiAgICovXG4gIF9wcm90by5wcmVwcm9jZXNzID0gZnVuY3Rpb24gcHJlcHJvY2VzcyhtYXJrZG93bikge1xuICAgIHJldHVybiBtYXJrZG93bjtcbiAgfVxuXG4gIC8qKlxuICAgKiBQcm9jZXNzIEhUTUwgYWZ0ZXIgbWFya2VkIGlzIGZpbmlzaGVkXG4gICAqLztcbiAgX3Byb3RvLnBvc3Rwcm9jZXNzID0gZnVuY3Rpb24gcG9zdHByb2Nlc3MoaHRtbCkge1xuICAgIHJldHVybiBodG1sO1xuICB9O1xuICByZXR1cm4gSG9va3M7XG59KCk7XG5Ib29rcy5wYXNzVGhyb3VnaEhvb2tzID0gbmV3IFNldChbJ3ByZXByb2Nlc3MnLCAncG9zdHByb2Nlc3MnXSk7XG5cbmZ1bmN0aW9uIG9uRXJyb3Ioc2lsZW50LCBhc3luYywgY2FsbGJhY2spIHtcbiAgcmV0dXJuIGZ1bmN0aW9uIChlKSB7XG4gICAgZS5tZXNzYWdlICs9ICdcXG5QbGVhc2UgcmVwb3J0IHRoaXMgdG8gaHR0cHM6Ly9naXRodWIuY29tL21hcmtlZGpzL21hcmtlZC4nO1xuICAgIGlmIChzaWxlbnQpIHtcbiAgICAgIHZhciBtc2cgPSAnPHA+QW4gZXJyb3Igb2NjdXJyZWQ6PC9wPjxwcmU+JyArIGVzY2FwZShlLm1lc3NhZ2UgKyAnJywgdHJ1ZSkgKyAnPC9wcmU+JztcbiAgICAgIGlmIChhc3luYykge1xuICAgICAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKG1zZyk7XG4gICAgICB9XG4gICAgICBpZiAoY2FsbGJhY2spIHtcbiAgICAgICAgY2FsbGJhY2sobnVsbCwgbXNnKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgcmV0dXJuIG1zZztcbiAgICB9XG4gICAgaWYgKGFzeW5jKSB7XG4gICAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QoZSk7XG4gICAgfVxuICAgIGlmIChjYWxsYmFjaykge1xuICAgICAgY2FsbGJhY2soZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRocm93IGU7XG4gIH07XG59XG5mdW5jdGlvbiBwYXJzZU1hcmtkb3duKGxleGVyLCBwYXJzZXIpIHtcbiAgcmV0dXJuIGZ1bmN0aW9uIChzcmMsIG9wdCwgY2FsbGJhY2spIHtcbiAgICBpZiAodHlwZW9mIG9wdCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgY2FsbGJhY2sgPSBvcHQ7XG4gICAgICBvcHQgPSBudWxsO1xuICAgIH1cbiAgICB2YXIgb3JpZ09wdCA9IF9leHRlbmRzKHt9LCBvcHQpO1xuICAgIG9wdCA9IF9leHRlbmRzKHt9LCBtYXJrZWQuZGVmYXVsdHMsIG9yaWdPcHQpO1xuICAgIHZhciB0aHJvd0Vycm9yID0gb25FcnJvcihvcHQuc2lsZW50LCBvcHQuYXN5bmMsIGNhbGxiYWNrKTtcblxuICAgIC8vIHRocm93IGVycm9yIGluIGNhc2Ugb2Ygbm9uIHN0cmluZyBpbnB1dFxuICAgIGlmICh0eXBlb2Ygc3JjID09PSAndW5kZWZpbmVkJyB8fCBzcmMgPT09IG51bGwpIHtcbiAgICAgIHJldHVybiB0aHJvd0Vycm9yKG5ldyBFcnJvcignbWFya2VkKCk6IGlucHV0IHBhcmFtZXRlciBpcyB1bmRlZmluZWQgb3IgbnVsbCcpKTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcmMgIT09ICdzdHJpbmcnKSB7XG4gICAgICByZXR1cm4gdGhyb3dFcnJvcihuZXcgRXJyb3IoJ21hcmtlZCgpOiBpbnB1dCBwYXJhbWV0ZXIgaXMgb2YgdHlwZSAnICsgT2JqZWN0LnByb3RvdHlwZS50b1N0cmluZy5jYWxsKHNyYykgKyAnLCBzdHJpbmcgZXhwZWN0ZWQnKSk7XG4gICAgfVxuICAgIGNoZWNrU2FuaXRpemVEZXByZWNhdGlvbihvcHQpO1xuICAgIGlmIChvcHQuaG9va3MpIHtcbiAgICAgIG9wdC5ob29rcy5vcHRpb25zID0gb3B0O1xuICAgIH1cbiAgICBpZiAoY2FsbGJhY2spIHtcbiAgICAgIHZhciBoaWdobGlnaHQgPSBvcHQuaGlnaGxpZ2h0O1xuICAgICAgdmFyIHRva2VucztcbiAgICAgIHRyeSB7XG4gICAgICAgIGlmIChvcHQuaG9va3MpIHtcbiAgICAgICAgICBzcmMgPSBvcHQuaG9va3MucHJlcHJvY2VzcyhzcmMpO1xuICAgICAgICB9XG4gICAgICAgIHRva2VucyA9IGxleGVyKHNyYywgb3B0KTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgcmV0dXJuIHRocm93RXJyb3IoZSk7XG4gICAgICB9XG4gICAgICB2YXIgZG9uZSA9IGZ1bmN0aW9uIGRvbmUoZXJyKSB7XG4gICAgICAgIHZhciBvdXQ7XG4gICAgICAgIGlmICghZXJyKSB7XG4gICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGlmIChvcHQud2Fsa1Rva2Vucykge1xuICAgICAgICAgICAgICBtYXJrZWQud2Fsa1Rva2Vucyh0b2tlbnMsIG9wdC53YWxrVG9rZW5zKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCA9IHBhcnNlcih0b2tlbnMsIG9wdCk7XG4gICAgICAgICAgICBpZiAob3B0Lmhvb2tzKSB7XG4gICAgICAgICAgICAgIG91dCA9IG9wdC5ob29rcy5wb3N0cHJvY2VzcyhvdXQpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgIGVyciA9IGU7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIG9wdC5oaWdobGlnaHQgPSBoaWdobGlnaHQ7XG4gICAgICAgIHJldHVybiBlcnIgPyB0aHJvd0Vycm9yKGVycikgOiBjYWxsYmFjayhudWxsLCBvdXQpO1xuICAgICAgfTtcbiAgICAgIGlmICghaGlnaGxpZ2h0IHx8IGhpZ2hsaWdodC5sZW5ndGggPCAzKSB7XG4gICAgICAgIHJldHVybiBkb25lKCk7XG4gICAgICB9XG4gICAgICBkZWxldGUgb3B0LmhpZ2hsaWdodDtcbiAgICAgIGlmICghdG9rZW5zLmxlbmd0aCkgcmV0dXJuIGRvbmUoKTtcbiAgICAgIHZhciBwZW5kaW5nID0gMDtcbiAgICAgIG1hcmtlZC53YWxrVG9rZW5zKHRva2VucywgZnVuY3Rpb24gKHRva2VuKSB7XG4gICAgICAgIGlmICh0b2tlbi50eXBlID09PSAnY29kZScpIHtcbiAgICAgICAgICBwZW5kaW5nKys7XG4gICAgICAgICAgc2V0VGltZW91dChmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICBoaWdobGlnaHQodG9rZW4udGV4dCwgdG9rZW4ubGFuZywgZnVuY3Rpb24gKGVyciwgY29kZSkge1xuICAgICAgICAgICAgICBpZiAoZXJyKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGRvbmUoZXJyKTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBpZiAoY29kZSAhPSBudWxsICYmIGNvZGUgIT09IHRva2VuLnRleHQpIHtcbiAgICAgICAgICAgICAgICB0b2tlbi50ZXh0ID0gY29kZTtcbiAgICAgICAgICAgICAgICB0b2tlbi5lc2NhcGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBwZW5kaW5nLS07XG4gICAgICAgICAgICAgIGlmIChwZW5kaW5nID09PSAwKSB7XG4gICAgICAgICAgICAgICAgZG9uZSgpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICB9LCAwKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgICBpZiAocGVuZGluZyA9PT0gMCkge1xuICAgICAgICBkb25lKCk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChvcHQuYXN5bmMpIHtcbiAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUob3B0Lmhvb2tzID8gb3B0Lmhvb2tzLnByZXByb2Nlc3Moc3JjKSA6IHNyYykudGhlbihmdW5jdGlvbiAoc3JjKSB7XG4gICAgICAgIHJldHVybiBsZXhlcihzcmMsIG9wdCk7XG4gICAgICB9KS50aGVuKGZ1bmN0aW9uICh0b2tlbnMpIHtcbiAgICAgICAgcmV0dXJuIG9wdC53YWxrVG9rZW5zID8gUHJvbWlzZS5hbGwobWFya2VkLndhbGtUb2tlbnModG9rZW5zLCBvcHQud2Fsa1Rva2VucykpLnRoZW4oZnVuY3Rpb24gKCkge1xuICAgICAgICAgIHJldHVybiB0b2tlbnM7XG4gICAgICAgIH0pIDogdG9rZW5zO1xuICAgICAgfSkudGhlbihmdW5jdGlvbiAodG9rZW5zKSB7XG4gICAgICAgIHJldHVybiBwYXJzZXIodG9rZW5zLCBvcHQpO1xuICAgICAgfSkudGhlbihmdW5jdGlvbiAoaHRtbCkge1xuICAgICAgICByZXR1cm4gb3B0Lmhvb2tzID8gb3B0Lmhvb2tzLnBvc3Rwcm9jZXNzKGh0bWwpIDogaHRtbDtcbiAgICAgIH0pW1wiY2F0Y2hcIl0odGhyb3dFcnJvcik7XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBpZiAob3B0Lmhvb2tzKSB7XG4gICAgICAgIHNyYyA9IG9wdC5ob29rcy5wcmVwcm9jZXNzKHNyYyk7XG4gICAgICB9XG4gICAgICB2YXIgX3Rva2VucyA9IGxleGVyKHNyYywgb3B0KTtcbiAgICAgIGlmIChvcHQud2Fsa1Rva2Vucykge1xuICAgICAgICBtYXJrZWQud2Fsa1Rva2VucyhfdG9rZW5zLCBvcHQud2Fsa1Rva2Vucyk7XG4gICAgICB9XG4gICAgICB2YXIgaHRtbCA9IHBhcnNlcihfdG9rZW5zLCBvcHQpO1xuICAgICAgaWYgKG9wdC5ob29rcykge1xuICAgICAgICBodG1sID0gb3B0Lmhvb2tzLnBvc3Rwcm9jZXNzKGh0bWwpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIGh0bWw7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgcmV0dXJuIHRocm93RXJyb3IoZSk7XG4gICAgfVxuICB9O1xufVxuXG4vKipcbiAqIE1hcmtlZFxuICovXG5mdW5jdGlvbiBtYXJrZWQoc3JjLCBvcHQsIGNhbGxiYWNrKSB7XG4gIHJldHVybiBwYXJzZU1hcmtkb3duKExleGVyLmxleCwgUGFyc2VyLnBhcnNlKShzcmMsIG9wdCwgY2FsbGJhY2spO1xufVxuXG4vKipcbiAqIE9wdGlvbnNcbiAqL1xuXG5tYXJrZWQub3B0aW9ucyA9IG1hcmtlZC5zZXRPcHRpb25zID0gZnVuY3Rpb24gKG9wdCkge1xuICBtYXJrZWQuZGVmYXVsdHMgPSBfZXh0ZW5kcyh7fSwgbWFya2VkLmRlZmF1bHRzLCBvcHQpO1xuICBjaGFuZ2VEZWZhdWx0cyhtYXJrZWQuZGVmYXVsdHMpO1xuICByZXR1cm4gbWFya2VkO1xufTtcbm1hcmtlZC5nZXREZWZhdWx0cyA9IGdldERlZmF1bHRzO1xubWFya2VkLmRlZmF1bHRzID0gZXhwb3J0cy5kZWZhdWx0cztcblxuLyoqXG4gKiBVc2UgRXh0ZW5zaW9uXG4gKi9cblxubWFya2VkLnVzZSA9IGZ1bmN0aW9uICgpIHtcbiAgdmFyIGV4dGVuc2lvbnMgPSBtYXJrZWQuZGVmYXVsdHMuZXh0ZW5zaW9ucyB8fCB7XG4gICAgcmVuZGVyZXJzOiB7fSxcbiAgICBjaGlsZFRva2Vuczoge31cbiAgfTtcbiAgZm9yICh2YXIgX2xlbiA9IGFyZ3VtZW50cy5sZW5ndGgsIGFyZ3MgPSBuZXcgQXJyYXkoX2xlbiksIF9rZXkgPSAwOyBfa2V5IDwgX2xlbjsgX2tleSsrKSB7XG4gICAgYXJnc1tfa2V5XSA9IGFyZ3VtZW50c1tfa2V5XTtcbiAgfVxuICBhcmdzLmZvckVhY2goZnVuY3Rpb24gKHBhY2spIHtcbiAgICAvLyBjb3B5IG9wdGlvbnMgdG8gbmV3IG9iamVjdFxuICAgIHZhciBvcHRzID0gX2V4dGVuZHMoe30sIHBhY2spO1xuXG4gICAgLy8gc2V0IGFzeW5jIHRvIHRydWUgaWYgaXQgd2FzIHNldCB0byB0cnVlIGJlZm9yZVxuICAgIG9wdHMuYXN5bmMgPSBtYXJrZWQuZGVmYXVsdHMuYXN5bmMgfHwgb3B0cy5hc3luYyB8fCBmYWxzZTtcblxuICAgIC8vID09LS0gUGFyc2UgXCJhZGRvblwiIGV4dGVuc2lvbnMgLS09PSAvL1xuICAgIGlmIChwYWNrLmV4dGVuc2lvbnMpIHtcbiAgICAgIHBhY2suZXh0ZW5zaW9ucy5mb3JFYWNoKGZ1bmN0aW9uIChleHQpIHtcbiAgICAgICAgaWYgKCFleHQubmFtZSkge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcignZXh0ZW5zaW9uIG5hbWUgcmVxdWlyZWQnKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoZXh0LnJlbmRlcmVyKSB7XG4gICAgICAgICAgLy8gUmVuZGVyZXIgZXh0ZW5zaW9uc1xuICAgICAgICAgIHZhciBwcmV2UmVuZGVyZXIgPSBleHRlbnNpb25zLnJlbmRlcmVyc1tleHQubmFtZV07XG4gICAgICAgICAgaWYgKHByZXZSZW5kZXJlcikge1xuICAgICAgICAgICAgLy8gUmVwbGFjZSBleHRlbnNpb24gd2l0aCBmdW5jIHRvIHJ1biBuZXcgZXh0ZW5zaW9uIGJ1dCBmYWxsIGJhY2sgaWYgZmFsc2VcbiAgICAgICAgICAgIGV4dGVuc2lvbnMucmVuZGVyZXJzW2V4dC5uYW1lXSA9IGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgICAgZm9yICh2YXIgX2xlbjIgPSBhcmd1bWVudHMubGVuZ3RoLCBhcmdzID0gbmV3IEFycmF5KF9sZW4yKSwgX2tleTIgPSAwOyBfa2V5MiA8IF9sZW4yOyBfa2V5MisrKSB7XG4gICAgICAgICAgICAgICAgYXJnc1tfa2V5Ml0gPSBhcmd1bWVudHNbX2tleTJdO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHZhciByZXQgPSBleHQucmVuZGVyZXIuYXBwbHkodGhpcywgYXJncyk7XG4gICAgICAgICAgICAgIGlmIChyZXQgPT09IGZhbHNlKSB7XG4gICAgICAgICAgICAgICAgcmV0ID0gcHJldlJlbmRlcmVyLmFwcGx5KHRoaXMsIGFyZ3MpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHJldHVybiByZXQ7XG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBleHRlbnNpb25zLnJlbmRlcmVyc1tleHQubmFtZV0gPSBleHQucmVuZGVyZXI7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChleHQudG9rZW5pemVyKSB7XG4gICAgICAgICAgLy8gVG9rZW5pemVyIEV4dGVuc2lvbnNcbiAgICAgICAgICBpZiAoIWV4dC5sZXZlbCB8fCBleHQubGV2ZWwgIT09ICdibG9jaycgJiYgZXh0LmxldmVsICE9PSAnaW5saW5lJykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFwiZXh0ZW5zaW9uIGxldmVsIG11c3QgYmUgJ2Jsb2NrJyBvciAnaW5saW5lJ1wiKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKGV4dGVuc2lvbnNbZXh0LmxldmVsXSkge1xuICAgICAgICAgICAgZXh0ZW5zaW9uc1tleHQubGV2ZWxdLnVuc2hpZnQoZXh0LnRva2VuaXplcik7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGV4dGVuc2lvbnNbZXh0LmxldmVsXSA9IFtleHQudG9rZW5pemVyXTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKGV4dC5zdGFydCkge1xuICAgICAgICAgICAgLy8gRnVuY3Rpb24gdG8gY2hlY2sgZm9yIHN0YXJ0IG9mIHRva2VuXG4gICAgICAgICAgICBpZiAoZXh0LmxldmVsID09PSAnYmxvY2snKSB7XG4gICAgICAgICAgICAgIGlmIChleHRlbnNpb25zLnN0YXJ0QmxvY2spIHtcbiAgICAgICAgICAgICAgICBleHRlbnNpb25zLnN0YXJ0QmxvY2sucHVzaChleHQuc3RhcnQpO1xuICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGV4dGVuc2lvbnMuc3RhcnRCbG9jayA9IFtleHQuc3RhcnRdO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGV4dC5sZXZlbCA9PT0gJ2lubGluZScpIHtcbiAgICAgICAgICAgICAgaWYgKGV4dGVuc2lvbnMuc3RhcnRJbmxpbmUpIHtcbiAgICAgICAgICAgICAgICBleHRlbnNpb25zLnN0YXJ0SW5saW5lLnB1c2goZXh0LnN0YXJ0KTtcbiAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBleHRlbnNpb25zLnN0YXJ0SW5saW5lID0gW2V4dC5zdGFydF07XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGV4dC5jaGlsZFRva2Vucykge1xuICAgICAgICAgIC8vIENoaWxkIHRva2VucyB0byBiZSB2aXNpdGVkIGJ5IHdhbGtUb2tlbnNcbiAgICAgICAgICBleHRlbnNpb25zLmNoaWxkVG9rZW5zW2V4dC5uYW1lXSA9IGV4dC5jaGlsZFRva2VucztcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgICBvcHRzLmV4dGVuc2lvbnMgPSBleHRlbnNpb25zO1xuICAgIH1cblxuICAgIC8vID09LS0gUGFyc2UgXCJvdmVyd3JpdGVcIiBleHRlbnNpb25zIC0tPT0gLy9cbiAgICBpZiAocGFjay5yZW5kZXJlcikge1xuICAgICAgKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgdmFyIHJlbmRlcmVyID0gbWFya2VkLmRlZmF1bHRzLnJlbmRlcmVyIHx8IG5ldyBSZW5kZXJlcigpO1xuICAgICAgICB2YXIgX2xvb3AgPSBmdW5jdGlvbiBfbG9vcChwcm9wKSB7XG4gICAgICAgICAgdmFyIHByZXZSZW5kZXJlciA9IHJlbmRlcmVyW3Byb3BdO1xuICAgICAgICAgIC8vIFJlcGxhY2UgcmVuZGVyZXIgd2l0aCBmdW5jIHRvIHJ1biBleHRlbnNpb24sIGJ1dCBmYWxsIGJhY2sgaWYgZmFsc2VcbiAgICAgICAgICByZW5kZXJlcltwcm9wXSA9IGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgIGZvciAodmFyIF9sZW4zID0gYXJndW1lbnRzLmxlbmd0aCwgYXJncyA9IG5ldyBBcnJheShfbGVuMyksIF9rZXkzID0gMDsgX2tleTMgPCBfbGVuMzsgX2tleTMrKykge1xuICAgICAgICAgICAgICBhcmdzW19rZXkzXSA9IGFyZ3VtZW50c1tfa2V5M107XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB2YXIgcmV0ID0gcGFjay5yZW5kZXJlcltwcm9wXS5hcHBseShyZW5kZXJlciwgYXJncyk7XG4gICAgICAgICAgICBpZiAocmV0ID09PSBmYWxzZSkge1xuICAgICAgICAgICAgICByZXQgPSBwcmV2UmVuZGVyZXIuYXBwbHkocmVuZGVyZXIsIGFyZ3MpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIHJldDtcbiAgICAgICAgICB9O1xuICAgICAgICB9O1xuICAgICAgICBmb3IgKHZhciBwcm9wIGluIHBhY2sucmVuZGVyZXIpIHtcbiAgICAgICAgICBfbG9vcChwcm9wKTtcbiAgICAgICAgfVxuICAgICAgICBvcHRzLnJlbmRlcmVyID0gcmVuZGVyZXI7XG4gICAgICB9KSgpO1xuICAgIH1cbiAgICBpZiAocGFjay50b2tlbml6ZXIpIHtcbiAgICAgIChmdW5jdGlvbiAoKSB7XG4gICAgICAgIHZhciB0b2tlbml6ZXIgPSBtYXJrZWQuZGVmYXVsdHMudG9rZW5pemVyIHx8IG5ldyBUb2tlbml6ZXIoKTtcbiAgICAgICAgdmFyIF9sb29wMiA9IGZ1bmN0aW9uIF9sb29wMihwcm9wKSB7XG4gICAgICAgICAgdmFyIHByZXZUb2tlbml6ZXIgPSB0b2tlbml6ZXJbcHJvcF07XG4gICAgICAgICAgLy8gUmVwbGFjZSB0b2tlbml6ZXIgd2l0aCBmdW5jIHRvIHJ1biBleHRlbnNpb24sIGJ1dCBmYWxsIGJhY2sgaWYgZmFsc2VcbiAgICAgICAgICB0b2tlbml6ZXJbcHJvcF0gPSBmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICBmb3IgKHZhciBfbGVuNCA9IGFyZ3VtZW50cy5sZW5ndGgsIGFyZ3MgPSBuZXcgQXJyYXkoX2xlbjQpLCBfa2V5NCA9IDA7IF9rZXk0IDwgX2xlbjQ7IF9rZXk0KyspIHtcbiAgICAgICAgICAgICAgYXJnc1tfa2V5NF0gPSBhcmd1bWVudHNbX2tleTRdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdmFyIHJldCA9IHBhY2sudG9rZW5pemVyW3Byb3BdLmFwcGx5KHRva2VuaXplciwgYXJncyk7XG4gICAgICAgICAgICBpZiAocmV0ID09PSBmYWxzZSkge1xuICAgICAgICAgICAgICByZXQgPSBwcmV2VG9rZW5pemVyLmFwcGx5KHRva2VuaXplciwgYXJncyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcmV0O1xuICAgICAgICAgIH07XG4gICAgICAgIH07XG4gICAgICAgIGZvciAodmFyIHByb3AgaW4gcGFjay50b2tlbml6ZXIpIHtcbiAgICAgICAgICBfbG9vcDIocHJvcCk7XG4gICAgICAgIH1cbiAgICAgICAgb3B0cy50b2tlbml6ZXIgPSB0b2tlbml6ZXI7XG4gICAgICB9KSgpO1xuICAgIH1cblxuICAgIC8vID09LS0gUGFyc2UgSG9va3MgZXh0ZW5zaW9ucyAtLT09IC8vXG4gICAgaWYgKHBhY2suaG9va3MpIHtcbiAgICAgIChmdW5jdGlvbiAoKSB7XG4gICAgICAgIHZhciBob29rcyA9IG1hcmtlZC5kZWZhdWx0cy5ob29rcyB8fCBuZXcgSG9va3MoKTtcbiAgICAgICAgdmFyIF9sb29wMyA9IGZ1bmN0aW9uIF9sb29wMyhwcm9wKSB7XG4gICAgICAgICAgdmFyIHByZXZIb29rID0gaG9va3NbcHJvcF07XG4gICAgICAgICAgaWYgKEhvb2tzLnBhc3NUaHJvdWdoSG9va3MuaGFzKHByb3ApKSB7XG4gICAgICAgICAgICBob29rc1twcm9wXSA9IGZ1bmN0aW9uIChhcmcpIHtcbiAgICAgICAgICAgICAgaWYgKG1hcmtlZC5kZWZhdWx0cy5hc3luYykge1xuICAgICAgICAgICAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUocGFjay5ob29rc1twcm9wXS5jYWxsKGhvb2tzLCBhcmcpKS50aGVuKGZ1bmN0aW9uIChyZXQpIHtcbiAgICAgICAgICAgICAgICAgIHJldHVybiBwcmV2SG9vay5jYWxsKGhvb2tzLCByZXQpO1xuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHZhciByZXQgPSBwYWNrLmhvb2tzW3Byb3BdLmNhbGwoaG9va3MsIGFyZyk7XG4gICAgICAgICAgICAgIHJldHVybiBwcmV2SG9vay5jYWxsKGhvb2tzLCByZXQpO1xuICAgICAgICAgICAgfTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgaG9va3NbcHJvcF0gPSBmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICAgIGZvciAodmFyIF9sZW41ID0gYXJndW1lbnRzLmxlbmd0aCwgYXJncyA9IG5ldyBBcnJheShfbGVuNSksIF9rZXk1ID0gMDsgX2tleTUgPCBfbGVuNTsgX2tleTUrKykge1xuICAgICAgICAgICAgICAgIGFyZ3NbX2tleTVdID0gYXJndW1lbnRzW19rZXk1XTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICB2YXIgcmV0ID0gcGFjay5ob29rc1twcm9wXS5hcHBseShob29rcywgYXJncyk7XG4gICAgICAgICAgICAgIGlmIChyZXQgPT09IGZhbHNlKSB7XG4gICAgICAgICAgICAgICAgcmV0ID0gcHJldkhvb2suYXBwbHkoaG9va3MsIGFyZ3MpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHJldHVybiByZXQ7XG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH1cbiAgICAgICAgfTtcbiAgICAgICAgZm9yICh2YXIgcHJvcCBpbiBwYWNrLmhvb2tzKSB7XG4gICAgICAgICAgX2xvb3AzKHByb3ApO1xuICAgICAgICB9XG4gICAgICAgIG9wdHMuaG9va3MgPSBob29rcztcbiAgICAgIH0pKCk7XG4gICAgfVxuXG4gICAgLy8gPT0tLSBQYXJzZSBXYWxrVG9rZW5zIGV4dGVuc2lvbnMgLS09PSAvL1xuICAgIGlmIChwYWNrLndhbGtUb2tlbnMpIHtcbiAgICAgIHZhciBfd2Fsa1Rva2VucyA9IG1hcmtlZC5kZWZhdWx0cy53YWxrVG9rZW5zO1xuICAgICAgb3B0cy53YWxrVG9rZW5zID0gZnVuY3Rpb24gKHRva2VuKSB7XG4gICAgICAgIHZhciB2YWx1ZXMgPSBbXTtcbiAgICAgICAgdmFsdWVzLnB1c2gocGFjay53YWxrVG9rZW5zLmNhbGwodGhpcywgdG9rZW4pKTtcbiAgICAgICAgaWYgKF93YWxrVG9rZW5zKSB7XG4gICAgICAgICAgdmFsdWVzID0gdmFsdWVzLmNvbmNhdChfd2Fsa1Rva2Vucy5jYWxsKHRoaXMsIHRva2VuKSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHZhbHVlcztcbiAgICAgIH07XG4gICAgfVxuICAgIG1hcmtlZC5zZXRPcHRpb25zKG9wdHMpO1xuICB9KTtcbn07XG5cbi8qKlxuICogUnVuIGNhbGxiYWNrIGZvciBldmVyeSB0b2tlblxuICovXG5cbm1hcmtlZC53YWxrVG9rZW5zID0gZnVuY3Rpb24gKHRva2VucywgY2FsbGJhY2spIHtcbiAgdmFyIHZhbHVlcyA9IFtdO1xuICB2YXIgX2xvb3A0ID0gZnVuY3Rpb24gX2xvb3A0KCkge1xuICAgIHZhciB0b2tlbiA9IF9zdGVwLnZhbHVlO1xuICAgIHZhbHVlcyA9IHZhbHVlcy5jb25jYXQoY2FsbGJhY2suY2FsbChtYXJrZWQsIHRva2VuKSk7XG4gICAgc3dpdGNoICh0b2tlbi50eXBlKSB7XG4gICAgICBjYXNlICd0YWJsZSc6XG4gICAgICAgIHtcbiAgICAgICAgICBmb3IgKHZhciBfaXRlcmF0b3IyID0gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZSh0b2tlbi5oZWFkZXIpLCBfc3RlcDI7ICEoX3N0ZXAyID0gX2l0ZXJhdG9yMigpKS5kb25lOykge1xuICAgICAgICAgICAgdmFyIGNlbGwgPSBfc3RlcDIudmFsdWU7XG4gICAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKGNlbGwudG9rZW5zLCBjYWxsYmFjaykpO1xuICAgICAgICAgIH1cbiAgICAgICAgICBmb3IgKHZhciBfaXRlcmF0b3IzID0gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZSh0b2tlbi5yb3dzKSwgX3N0ZXAzOyAhKF9zdGVwMyA9IF9pdGVyYXRvcjMoKSkuZG9uZTspIHtcbiAgICAgICAgICAgIHZhciByb3cgPSBfc3RlcDMudmFsdWU7XG4gICAgICAgICAgICBmb3IgKHZhciBfaXRlcmF0b3I0ID0gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZShyb3cpLCBfc3RlcDQ7ICEoX3N0ZXA0ID0gX2l0ZXJhdG9yNCgpKS5kb25lOykge1xuICAgICAgICAgICAgICB2YXIgX2NlbGwgPSBfc3RlcDQudmFsdWU7XG4gICAgICAgICAgICAgIHZhbHVlcyA9IHZhbHVlcy5jb25jYXQobWFya2VkLndhbGtUb2tlbnMoX2NlbGwudG9rZW5zLCBjYWxsYmFjaykpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgY2FzZSAnbGlzdCc6XG4gICAgICAgIHtcbiAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKHRva2VuLml0ZW1zLCBjYWxsYmFjaykpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB7XG4gICAgICAgICAgaWYgKG1hcmtlZC5kZWZhdWx0cy5leHRlbnNpb25zICYmIG1hcmtlZC5kZWZhdWx0cy5leHRlbnNpb25zLmNoaWxkVG9rZW5zICYmIG1hcmtlZC5kZWZhdWx0cy5leHRlbnNpb25zLmNoaWxkVG9rZW5zW3Rva2VuLnR5cGVdKSB7XG4gICAgICAgICAgICAvLyBXYWxrIGFueSBleHRlbnNpb25zXG4gICAgICAgICAgICBtYXJrZWQuZGVmYXVsdHMuZXh0ZW5zaW9ucy5jaGlsZFRva2Vuc1t0b2tlbi50eXBlXS5mb3JFYWNoKGZ1bmN0aW9uIChjaGlsZFRva2Vucykge1xuICAgICAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKHRva2VuW2NoaWxkVG9rZW5zXSwgY2FsbGJhY2spKTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH0gZWxzZSBpZiAodG9rZW4udG9rZW5zKSB7XG4gICAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKHRva2VuLnRva2VucywgY2FsbGJhY2spKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gIH07XG4gIGZvciAodmFyIF9pdGVyYXRvciA9IF9jcmVhdGVGb3JPZkl0ZXJhdG9ySGVscGVyTG9vc2UodG9rZW5zKSwgX3N0ZXA7ICEoX3N0ZXAgPSBfaXRlcmF0b3IoKSkuZG9uZTspIHtcbiAgICBfbG9vcDQoKTtcbiAgfVxuICByZXR1cm4gdmFsdWVzO1xufTtcblxuLyoqXG4gKiBQYXJzZSBJbmxpbmVcbiAqIEBwYXJhbSB7c3RyaW5nfSBzcmNcbiAqL1xubWFya2VkLnBhcnNlSW5saW5lID0gcGFyc2VNYXJrZG93bihMZXhlci5sZXhJbmxpbmUsIFBhcnNlci5wYXJzZUlubGluZSk7XG5cbi8qKlxuICogRXhwb3NlXG4gKi9cbm1hcmtlZC5QYXJzZXIgPSBQYXJzZXI7XG5tYXJrZWQucGFyc2VyID0gUGFyc2VyLnBhcnNlO1xubWFya2VkLlJlbmRlcmVyID0gUmVuZGVyZXI7XG5tYXJrZWQuVGV4dFJlbmRlcmVyID0gVGV4dFJlbmRlcmVyO1xubWFya2VkLkxleGVyID0gTGV4ZXI7XG5tYXJrZWQubGV4ZXIgPSBMZXhlci5sZXg7XG5tYXJrZWQuVG9rZW5pemVyID0gVG9rZW5pemVyO1xubWFya2VkLlNsdWdnZXIgPSBTbHVnZ2VyO1xubWFya2VkLkhvb2tzID0gSG9va3M7XG5tYXJrZWQucGFyc2UgPSBtYXJrZWQ7XG52YXIgb3B0aW9ucyA9IG1hcmtlZC5vcHRpb25zO1xudmFyIHNldE9wdGlvbnMgPSBtYXJrZWQuc2V0T3B0aW9ucztcbnZhciB1c2UgPSBtYXJrZWQudXNlO1xudmFyIHdhbGtUb2tlbnMgPSBtYXJrZWQud2Fsa1Rva2VucztcbnZhciBwYXJzZUlubGluZSA9IG1hcmtlZC5wYXJzZUlubGluZTtcbnZhciBwYXJzZSA9IG1hcmtlZDtcbnZhciBwYXJzZXIgPSBQYXJzZXIucGFyc2U7XG52YXIgbGV4ZXIgPSBMZXhlci5sZXg7XG5cbmV4cG9ydHMuSG9va3MgPSBIb29rcztcbmV4cG9ydHMuTGV4ZXIgPSBMZXhlcjtcbmV4cG9ydHMuUGFyc2VyID0gUGFyc2VyO1xuZXhwb3J0cy5SZW5kZXJlciA9IFJlbmRlcmVyO1xuZXhwb3J0cy5TbHVnZ2VyID0gU2x1Z2dlcjtcbmV4cG9ydHMuVGV4dFJlbmRlcmVyID0gVGV4dFJlbmRlcmVyO1xuZXhwb3J0cy5Ub2tlbml6ZXIgPSBUb2tlbml6ZXI7XG5leHBvcnRzLmdldERlZmF1bHRzID0gZ2V0RGVmYXVsdHM7XG5leHBvcnRzLmxleGVyID0gbGV4ZXI7XG5leHBvcnRzLm1hcmtlZCA9IG1hcmtlZDtcbmV4cG9ydHMub3B0aW9ucyA9IG9wdGlvbnM7XG5leHBvcnRzLnBhcnNlID0gcGFyc2U7XG5leHBvcnRzLnBhcnNlSW5saW5lID0gcGFyc2VJbmxpbmU7XG5leHBvcnRzLnBhcnNlciA9IHBhcnNlcjtcbmV4cG9ydHMuc2V0T3B0aW9ucyA9IHNldE9wdGlvbnM7XG5leHBvcnRzLnVzZSA9IHVzZTtcbmV4cG9ydHMud2Fsa1Rva2VucyA9IHdhbGtUb2tlbnM7XG4iLCAiY29uc3QgeyBtYXJrZWQgfSA9IHJlcXVpcmUoJ21hcmtlZCcpO1xuXG5tYXJrZWQuc2V0T3B0aW9ucyh7IGJyZWFrczogdHJ1ZSwgc21hcnR5UGFudHM6IHRydWUgfSk7XG5cbmNsYXNzIEoyTSB7XG4gICAgLyoqXG4gICAgICogQ29udmVydHMgYSBNYXJrZG93biBzdHJpbmcgaW50byBIVE1MIChqdXN0IGEgd3JhcHBlciB0byBNYXJrZWQncyBwYXJzZSBtZXRob2QpLlxuICAgICAqXG4gICAgICogQHN0YXRpY1xuICAgICAqIEBwYXJhbSB7c3RyaW5nfSBzdHIgLSBTdHJpbmcgdG8gY29udmVydCBmcm9tIE1hcmtkb3duIHRvIEhUTUxcbiAgICAgKiBAcmV0dXJucyB7c3RyaW5nfSBUaGUgSFRNTCByZXN1bHRcbiAgICAgKi9cbiAgICBzdGF0aWMgbWRfdG9faHRtbChzdHIpIHtcbiAgICAgICAgcmV0dXJuIG1hcmtlZC5wYXJzZShzdHIpO1xuICAgIH1cblxuICAgIC8qKlxuICAgICAqIENvbnZlcnRzIGEgSmlyYSBXaWtpIHN0cmluZyBpbnRvIEhUTUwuXG4gICAgICpcbiAgICAgKiBAc3RhdGljXG4gICAgICogQHBhcmFtIHtzdHJpbmd9IHN0ciAtIFN0cmluZyB0byBjb252ZXJ0IGZyb20gSmlyYSBXaWtpIHN5bnRheCB0byBIVE1MXG4gICAgICogQHJldHVybnMge3N0cmluZ30gVGhlIEhUTUwgcmVzdWx0XG4gICAgICovXG4gICAgc3RhdGljIGppcmFfdG9faHRtbChzdHIpIHtcbiAgICAgICAgcmV0dXJuIG1hcmtlZC5wYXJzZShKMk0udG9fbWFya2Rvd24oc3RyKSk7XG4gICAgfVxuXG4gICAgLyoqXG4gICAgICogQ29udmVydHMgYSBKaXJhIFdpa2kgc3RyaW5nIGludG8gTWFya2Rvd24uXG4gICAgICpcbiAgICAgKiBAc3RhdGljXG4gICAgICogQHBhcmFtIHtzdHJpbmd9IHN0ciAtIEppcmEgV2lraSBzdHJpbmcgdG8gY29udmVydCB0byBNYXJrZG93blxuICAgICAqIEByZXR1cm5zIHtzdHJpbmd9IFRoZSBNYXJrZG93biByZXN1bHRcbiAgICAgKi9cbiAgICBzdGF0aWMgdG9fbWFya2Rvd24oc3RyKSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICBzdHJcbiAgICAgICAgICAgICAgICAvLyBVbi1PcmRlcmVkIExpc3RzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL15bIFxcdF0qKFxcKispXFxzKy9nbSwgKG1hdGNoLCBzdGFycykgPT4ge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gYCR7QXJyYXkoc3RhcnMubGVuZ3RoKS5qb2luKCcgICcpfSogYDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIE9yZGVyZWQgbGlzdHNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXlsgXFx0XSooIyspXFxzKy9nbSwgKG1hdGNoLCBudW1zKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBgJHtBcnJheShudW1zLmxlbmd0aCkuam9pbignICAgJyl9MS4gYDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIEhlYWRlcnMgMS02XG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL15oKFswLTZdKVxcLiguKikkL2dtLCAobWF0Y2gsIGxldmVsLCBjb250ZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBBcnJheShwYXJzZUludChsZXZlbCwgMTApICsgMSkuam9pbignIycpICsgY29udGVudDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIEJvbGRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFwqKFxcUy4qKVxcKi9nLCAnKiokMSoqJylcbiAgICAgICAgICAgICAgICAvLyBJdGFsaWNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXyhcXFMuKilfL2csICcqJDEqJylcbiAgICAgICAgICAgICAgICAvLyBNb25vc3BhY2VkIHRleHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFx7XFx7KFtefV0rKVxcfVxcfS9nLCAnYCQxYCcpXG4gICAgICAgICAgICAgICAgLy8gQ2l0YXRpb25zIChidWdneSlcbiAgICAgICAgICAgICAgICAvLyAucmVwbGFjZSgvXFw/XFw/KCg/Oi5bXj9dfFteP10uKSspXFw/XFw/L2csICc8Y2l0ZT4kMTwvY2l0ZT4nKVxuICAgICAgICAgICAgICAgIC8vIEluc2VydHNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFwrKFteK10qKVxcKy9nLCAnPGlucz4kMTwvaW5zPicpXG4gICAgICAgICAgICAgICAgLy8gU3VwZXJzY3JpcHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxeKFteXl0qKVxcXi9nLCAnPHN1cD4kMTwvc3VwPicpXG4gICAgICAgICAgICAgICAgLy8gU3Vic2NyaXB0XG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL34oW15+XSopfi9nLCAnPHN1Yj4kMTwvc3ViPicpXG4gICAgICAgICAgICAgICAgLy8gU3RyaWtldGhyb3VnaFxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8oXFxzKyktKFxcUysuKj9cXFMpLShcXHMrKS9nLCAnJDF+fiQyfn4kMycpXG4gICAgICAgICAgICAgICAgLy8gQ29kZSBCbG9ja1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKFxuICAgICAgICAgICAgICAgICAgICAvXFx7Y29kZSg6KFthLXpdKykpPyhbOnxdPyh0aXRsZXxib3JkZXJTdHlsZXxib3JkZXJDb2xvcnxib3JkZXJXaWR0aHxiZ0NvbG9yfHRpdGxlQkdDb2xvcik9Lis/KSpcXH0oW15dKj8pXFxuP1xce2NvZGVcXH0vZ20sXG4gICAgICAgICAgICAgICAgICAgICdgYGAkMiQ1XFxuYGBgJ1xuICAgICAgICAgICAgICAgIClcbiAgICAgICAgICAgICAgICAvLyBQcmUtZm9ybWF0dGVkIHRleHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgve25vZm9ybWF0fS9nLCAnYGBgJylcbiAgICAgICAgICAgICAgICAvLyBVbi1uYW1lZCBMaW5rc1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9cXFsoW158XSs/KVxcXS9nLCAnPCQxPicpXG4gICAgICAgICAgICAgICAgLy8gSW1hZ2VzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoLyEoLispIS9nLCAnIVtdKCQxKScpXG4gICAgICAgICAgICAgICAgLy8gTmFtZWQgTGlua3NcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxbKC4rPylcXHwoLis/KVxcXS9nLCAnWyQxXSgkMiknKVxuICAgICAgICAgICAgICAgIC8vIFNpbmdsZSBQYXJhZ3JhcGggQmxvY2txdW90ZVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9eYnFcXC5cXHMrL2dtLCAnPiAnKVxuICAgICAgICAgICAgICAgIC8vIFJlbW92ZSBjb2xvcjogdW5zdXBwb3J0ZWQgaW4gbWRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFx7Y29sb3I6W159XStcXH0oW15dKj8pXFx7Y29sb3JcXH0vZ20sICckMScpXG4gICAgICAgICAgICAgICAgLy8gcGFuZWwgaW50byB0YWJsZVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9cXHtwYW5lbDp0aXRsZT0oW159XSopXFx9XFxuPyhbXl0qPylcXG4/XFx7cGFuZWxcXH0vZ20sICdcXG58ICQxIHxcXG58IC0tLSB8XFxufCAkMiB8JylcbiAgICAgICAgICAgICAgICAvLyB0YWJsZSBoZWFkZXJcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXlsgXFx0XSooKD86XFx8XFx8Lio/KStcXHxcXHwpWyBcXHRdKiQvZ20sIChtYXRjaCwgaGVhZGVycykgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBzaW5nbGVCYXJyZWQgPSBoZWFkZXJzLnJlcGxhY2UoL1xcfFxcfC9nLCAnfCcpO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gYFxcbiR7c2luZ2xlQmFycmVkfVxcbiR7c2luZ2xlQmFycmVkLnJlcGxhY2UoL1xcfFtefF0rL2csICd8IC0tLSAnKX1gO1xuICAgICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgICAgLy8gcmVtb3ZlIGxlYWRpbmctc3BhY2Ugb2YgdGFibGUgaGVhZGVycyBhbmQgcm93c1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9eWyBcXHRdKlxcfC9nbSwgJ3wnKVxuICAgICAgICApO1xuICAgICAgICAvLyAvLyByZW1vdmUgdW50ZXJtaW5hdGVkIGluc2VydHMgYWNyb3NzIHRhYmxlIGNlbGxzXG4gICAgICAgIC8vIC5yZXBsYWNlKC9cXHwoW148XSopPGlucz4oPyFbXnxdKjxcXC9pbnM+KShbXnxdKilcXHwvZywgKF8sIHByZWNlZGluZywgZm9sbG93aW5nKSA9PiB7XG4gICAgICAgIC8vICAgICByZXR1cm4gYHwke3ByZWNlZGluZ30rJHtmb2xsb3dpbmd9fGA7XG4gICAgICAgIC8vIH0pXG4gICAgICAgIC8vIC8vIHJlbW92ZSB1bm9wZW5lZCBpbnNlcnRzIGFjcm9zcyB0YWJsZSBjZWxsc1xuICAgICAgICAvLyAucmVwbGFjZSgvXFx8KD88IVtefF0qPGlucz4pKFtePF0qKTxcXC9pbnM+KFtefF0qKVxcfC9nLCAoXywgcHJlY2VkaW5nLCBmb2xsb3dpbmcpID0+IHtcbiAgICAgICAgLy8gICAgIHJldHVybiBgfCR7cHJlY2VkaW5nfSske2ZvbGxvd2luZ318YDtcbiAgICAgICAgLy8gfSk7XG4gICAgfVxuXG4gICAgLyoqXG4gICAgICogQ29udmVydHMgYSBNYXJrZG93biBzdHJpbmcgaW50byBKaXJhIFdpa2kgc3ludGF4LlxuICAgICAqXG4gICAgICogQHN0YXRpY1xuICAgICAqIEBwYXJhbSB7c3RyaW5nfSBzdHIgLSBNYXJrZG93biBzdHJpbmcgdG8gY29udmVydCB0byBKaXJhIFdpa2kgc3ludGF4XG4gICAgICogQHJldHVybnMge3N0cmluZ30gVGhlIEppcmEgV2lraSBzeW50YXggcmVzdWx0XG4gICAgICovXG4gICAgc3RhdGljIHRvX2ppcmEoc3RyKSB7XG4gICAgICAgIGNvbnN0IG1hcCA9IHtcbiAgICAgICAgICAgIC8vIGNpdGU6ICc/PycsXG4gICAgICAgICAgICBkZWw6ICctJyxcbiAgICAgICAgICAgIGluczogJysnLFxuICAgICAgICAgICAgc3VwOiAnXicsXG4gICAgICAgICAgICBzdWI6ICd+JyxcbiAgICAgICAgfTtcblxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgc3RyXG4gICAgICAgICAgICAgICAgLy8gVGFibGVzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoXG4gICAgICAgICAgICAgICAgICAgIC9eXFxuKCg/OlxcfC4qPykrXFx8KVsgXFx0XSpcXG4oKD86XFx8XFxzKj8tezMsfVxccyo/KStcXHwpWyBcXHRdKlxcbigoPzooPzpcXHwuKj8pK1xcfFsgXFx0XSpcXG4pKikkL2dtLFxuICAgICAgICAgICAgICAgICAgICAobWF0Y2gsIGhlYWRlckxpbmUsIHNlcGFyYXRvckxpbmUsIHJvd3N0cikgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaGVhZGVycyA9IGhlYWRlckxpbmUubWF0Y2goL1tefF0rKD89XFx8KS9nKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHNlcGFyYXRvcnMgPSBzZXBhcmF0b3JMaW5lLm1hdGNoKC9bXnxdKyg/PVxcfCkvZyk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoaGVhZGVycy5sZW5ndGggIT09IHNlcGFyYXRvcnMubGVuZ3RoKSByZXR1cm4gbWF0Y2g7XG5cbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHJvd3MgPSByb3dzdHIuc3BsaXQoJ1xcbicpO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHJvd3MubGVuZ3RoID09PSAyICYmIGhlYWRlcnMubGVuZ3RoID09PSAxKVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC8vIFBhbmVsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGB7cGFuZWw6dGl0bGU9JHtoZWFkZXJzWzBdLnRyaW0oKX19XFxuJHtyb3dzdHJcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgLnJlcGxhY2UoL15cXHwoLiopWyBcXHRdKlxcfC8sICckMScpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC50cmltKCl9XFxue3BhbmVsfVxcbmA7XG5cbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBgfHwke2hlYWRlcnMuam9pbignfHwnKX18fFxcbiR7cm93c3RyfWA7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICApXG4gICAgICAgICAgICAgICAgLy8gQm9sZCwgSXRhbGljLCBhbmQgQ29tYmluZWQgKGJvbGQraXRhbGljKVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8oWypfXSspKFxcUy4qPylcXDEvZywgKG1hdGNoLCB3cmFwcGVyLCBjb250ZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHN3aXRjaCAod3JhcHBlci5sZW5ndGgpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNhc2UgMTpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gYF8ke2NvbnRlbnR9X2A7XG4gICAgICAgICAgICAgICAgICAgICAgICBjYXNlIDI6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGAqJHtjb250ZW50fSpgO1xuICAgICAgICAgICAgICAgICAgICAgICAgY2FzZSAzOlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBgXyoke2NvbnRlbnR9Kl9gO1xuICAgICAgICAgICAgICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gd3JhcHBlciArIGNvbnRlbnQgKyB3cmFwcGVyO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBBbGwgSGVhZGVycyAoIyBmb3JtYXQpXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL14oWyNdKykoLio/KSQvZ20sIChtYXRjaCwgbGV2ZWwsIGNvbnRlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGBoJHtsZXZlbC5sZW5ndGh9LiR7Y29udGVudH1gO1xuICAgICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgICAgLy8gSGVhZGVycyAoSDEgYW5kIEgyIHVuZGVybGluZXMpXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL14oLio/KVxcbihbPS1dKykkL2dtLCAobWF0Y2gsIGNvbnRlbnQsIGxldmVsKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBgaCR7bGV2ZWxbMF0gPT09ICc9JyA/IDEgOiAyfS4gJHtjb250ZW50fWA7XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBPcmRlcmVkIGxpc3RzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL14oWyBcXHRdKilcXGQrXFwuXFxzKy9nbSwgKG1hdGNoLCBzcGFjZXMpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGAke0FycmF5KE1hdGguZmxvb3Ioc3BhY2VzLmxlbmd0aCAvIDMpICsgMSlcbiAgICAgICAgICAgICAgICAgICAgICAgIC5maWxsKCcjJylcbiAgICAgICAgICAgICAgICAgICAgICAgIC5qb2luKCcnKX0gYDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIFVuLU9yZGVyZWQgTGlzdHNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXihbIFxcdF0qKVxcKlxccysvZ20sIChtYXRjaCwgc3BhY2VzKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBgJHtBcnJheShNYXRoLmZsb29yKHNwYWNlcy5sZW5ndGggLyAyICsgMSkpXG4gICAgICAgICAgICAgICAgICAgICAgICAuZmlsbCgnKicpXG4gICAgICAgICAgICAgICAgICAgICAgICAuam9pbignJyl9IGA7XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBIZWFkZXJzIChoMSBvciBoMikgKGxpbmVzIFwidW5kZXJsaW5lZFwiIGJ5IC0tLS0gb3IgPT09PT0pXG4gICAgICAgICAgICAgICAgLy8gQ2l0YXRpb25zLCBJbnNlcnRzLCBTdWJzY3JpcHRzLCBTdXBlcnNjcmlwdHMsIGFuZCBTdHJpa2V0aHJvdWdoc1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKG5ldyBSZWdFeHAoYDwoJHtPYmplY3Qua2V5cyhtYXApLmpvaW4oJ3wnKX0pPiguKj8pPC9cXFxcMT5gLCAnZycpLCAobWF0Y2gsIGZyb20sIGNvbnRlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgdG8gPSBtYXBbZnJvbV07XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB0byArIGNvbnRlbnQgKyB0bztcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIE90aGVyIGtpbmQgb2Ygc3RyaWtldGhyb3VnaFxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8oXFxzKyl+figuKj8pfn4oXFxzKykvZywgJyQxLSQyLSQzJylcbiAgICAgICAgICAgICAgICAvLyBOYW1lZC9Vbi1OYW1lZCBDb2RlIEJsb2NrXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL2BgYCguK1xcbik/KCg/Oi58XFxuKSo/KWBgYC9nLCAobWF0Y2gsIHN5bnQsIGNvbnRlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgbGV0IGNvZGUgPSAne2NvZGV9JztcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN5bnQpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvZGUgPSBge2NvZGU6JHtzeW50LnJlcGxhY2UoL1xcbi9nLCAnJyl9fVxcbmA7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGAke2NvZGV9JHtjb250ZW50fXtjb2RlfWA7XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBJbmxpbmUtUHJlZm9ybWF0dGVkIFRleHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvYChbXmBdKylgL2csICd7eyQxfX0nKVxuICAgICAgICAgICAgICAgIC8vIEltYWdlc1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8hXFxbW15cXF1dKlxcXVxcKChbXildKylcXCkvZywgJyEkMSEnKVxuICAgICAgICAgICAgICAgIC8vIE5hbWVkIExpbmtcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxbKFteXFxdXSspXFxdXFwoKFteKV0rKVxcKS9nLCAnWyQxfCQyXScpXG4gICAgICAgICAgICAgICAgLy8gVW4tTmFtZWQgTGlua1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC88KFtePl0rKT4vZywgJ1skMV0nKVxuICAgICAgICAgICAgICAgIC8vIFNpbmdsZSBQYXJhZ3JhcGggQmxvY2txdW90ZVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9ePi9nbSwgJ2JxLicpXG4gICAgICAgICk7XG4gICAgfVxufVxuXG5tb2R1bGUuZXhwb3J0cyA9IEoyTTtcbiIsICIvKipcbiAqIE5vdGlmaWNhdGlvbiBJc2xhbmQgKHNoYXJlZCB1dGlsaXR5KVxuICogVmlzdWFsIHRvYXN0IG5vdGlmaWNhdGlvbnMgZm9yIGtleWJvYXJkIHNob3J0Y3V0IC8gY29udGV4dCBtZW51IGFjdGlvbnMuXG4gKi9cblxuY29uc3QgTk9USUZJQ0FUSU9OX0lEID0gJ3dpa2ktbWQtbm90aWZpY2F0aW9uJztcbmNvbnN0IERJU1BMQVlfTVMgPSAyMDAwO1xuY29uc3QgRkFERV9NUyA9IDMwMDtcblxuLyoqXG4gKiBTaG93IGEgdG9hc3Qgbm90aWZpY2F0aW9uIG9uIHRoZSBjdXJyZW50IHBhZ2UuXG4gKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICogQHBhcmFtIHtib29sZWFufSBbaXNFcnJvcj1mYWxzZV1cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNob3dOb3RpZmljYXRpb24odGV4dCwgaXNFcnJvciA9IGZhbHNlKSB7XG4gIGNvbnN0IGV4aXN0aW5nID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoTk9USUZJQ0FUSU9OX0lEKTtcbiAgaWYgKGV4aXN0aW5nKSBleGlzdGluZy5yZW1vdmUoKTtcblxuICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICBlbC5pZCA9IE5PVElGSUNBVElPTl9JRDtcbiAgZWwudGV4dENvbnRlbnQgPSB0ZXh0O1xuXG4gIE9iamVjdC5hc3NpZ24oZWwuc3R5bGUsIHtcbiAgICBwb3NpdGlvbjogJ2ZpeGVkJyxcbiAgICB0b3A6ICcxNnB4JyxcbiAgICByaWdodDogJzE2cHgnLFxuICAgIHBhZGRpbmc6ICcxMHB4IDE4cHgnLFxuICAgIGJvcmRlclJhZGl1czogJzhweCcsXG4gICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICBmb250V2VpZ2h0OiAnNTAwJyxcbiAgICB6SW5kZXg6ICc5OTk5OTknLFxuICAgIGJhY2tncm91bmQ6IGlzRXJyb3IgPyAnI2RlMzUwYicgOiAnIzAwODc1YScsXG4gICAgY29sb3I6ICd3aGl0ZScsXG4gICAgYm94U2hhZG93OiAnMCA0cHggMTJweCByZ2JhKDAsMCwwLDAuMiknLFxuICAgIHRyYW5zaXRpb246ICdvcGFjaXR5IDAuM3MnLFxuICAgIGZvbnRGYW1pbHk6ICctYXBwbGUtc3lzdGVtLCBCbGlua01hY1N5c3RlbUZvbnQsIHNhbnMtc2VyaWYnLFxuICB9KTtcblxuICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcblxuICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICBlbC5zdHlsZS5vcGFjaXR5ID0gJzAnO1xuICAgIHNldFRpbWVvdXQoKCkgPT4gZWwucmVtb3ZlKCksIEZBREVfTVMpO1xuICB9LCBESVNQTEFZX01TKTtcbn1cbiIsICIvKipcbiAqIEluc2VydHMgTWFya2Rvd24gaW50byBKaXJhIGFuZCBDb25mbHVlbmNlIGVkaXRvcnMuXG4gKi9cbmltcG9ydCBKMk0gZnJvbSAnamlyYTJtZCc7XG5pbXBvcnQgeyByZWdpc3RlckhhbmRsZXIgfSBmcm9tICcuL21lc3NhZ2UtYnVzLmpzJztcbmltcG9ydCB7IHNob3dOb3RpZmljYXRpb24gfSBmcm9tICcuL25vdGlmaWNhdGlvbi5qcyc7XG5cbmNvbnN0IHJpY2hUZXh0VGFncyA9IG5ldyBTZXQoJ1AgQlIgSFIgSDEgSDIgSDMgSDQgSDUgSDYgU1RST05HIEIgRU0gSSBTIERFTCBCTE9DS1FVT1RFIFVMIE9MIExJIFBSRSBDT0RFIEEgSU1HIFRBQkxFIFRIRUFEIFRCT0RZIFRGT09UIFRSIFRIIFREJy5zcGxpdCgnICcpKTtcbmNvbnN0IGRpc2NhcmRlZFRhZ3MgPSBuZXcgU2V0KCdTQ1JJUFQgU1RZTEUgVEVNUExBVEUgSUZSQU1FIE9CSkVDVCBFTUJFRCBTVkcgTUFUSCBCVVRUT04gSU5QVVQgU0VMRUNUIFRFWFRBUkVBIE5PU0NSSVBUJy5zcGxpdCgnICcpKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGluaXRJbnNlcnRlcklzbGFuZCgpIHtcbiAgcmVnaXN0ZXJIYW5kbGVyKCdpbnNlcnRNYXJrZG93blRvSmlyYScsICh7IG1hcmtkb3duLCBqaXJhTWFya3VwIH0pID0+IGluc2VydFRvRWRpdG9yKG1hcmtkb3duLCBqaXJhTWFya3VwKSk7XG4gIHJlZ2lzdGVySGFuZGxlcignaW5zZXJ0RnJvbUNsaXBib2FyZCcsIGhhbmRsZUluc2VydEZyb21DbGlwYm9hcmQpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBpbnNlcnRUb0VkaXRvcihtYXJrZG93biwgamlyYU1hcmt1cCA9IG1hcmtkb3duKSB7XG4gIGNvbnN0IGVkaXRvcnMgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLlByb3NlTWlycm9yW2NvbnRlbnRlZGl0YWJsZT1cInRydWVcIl0nKV1cbiAgICAuZmlsdGVyKChlZGl0b3IpID0+IGVkaXRvci5nZXRDbGllbnRSZWN0cygpLmxlbmd0aCA+IDAgJiYgZ2V0Q29tcHV0ZWRTdHlsZShlZGl0b3IpLnZpc2liaWxpdHkgPT09ICd2aXNpYmxlJyk7XG5cbiAgaWYgKGVkaXRvcnMubGVuZ3RoID4gMCkge1xuICAgIGNvbnN0IHNlbGVjdGlvbiA9IHdpbmRvdy5nZXRTZWxlY3Rpb24oKTtcbiAgICBjb25zdCBlZGl0b3IgPSBlZGl0b3JzLmZpbmQoKGNhbmRpZGF0ZSkgPT4gY29udGFpbnNTZWxlY3Rpb24oY2FuZGlkYXRlLCBzZWxlY3Rpb24pKSB8fFxuICAgICAgZWRpdG9ycy5maW5kKChjYW5kaWRhdGUpID0+IGNhbmRpZGF0ZS5jb250YWlucyhkb2N1bWVudC5hY3RpdmVFbGVtZW50KSkgfHxcbiAgICAgIChlZGl0b3JzLmxlbmd0aCA9PT0gMSA/IGVkaXRvcnNbMF0gOiBudWxsKTtcbiAgICBpZiAoIWVkaXRvcikgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnRm9jdXMgdGhlIGVkaXRvciB5b3Ugd2FudCB0byBwYXN0ZSBpbnRvIGFuZCB0cnkgYWdhaW4uJyB9O1xuICAgIHJldHVybiBpbnNlcnRWaWFQcm9zZU1pcnJvcihlZGl0b3IsIG1hcmtkb3duLCBzZWxlY3Rpb24pO1xuICB9XG5cbiAgaWYgKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN0aW55bWNlLCAubWNlLWNvbnRlbnQtYm9keScpKSB7XG4gICAgcmV0dXJuIGluc2VydFZpYVRpbnlNQ0UocmVuZGVyUGFzdGVIdG1sKG1hcmtkb3duKSk7XG4gIH1cblxuICBjb25zdCB0ZXh0YXJlYSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoXG4gICAgJ3RleHRhcmVhW25hbWU9XCJkZXNjcmlwdGlvblwiXSwgdGV4dGFyZWFbbmFtZT1cImNvbW1lbnRcIl0sIHRleHRhcmVhLndpa2ktZWRpdCdcbiAgKTtcbiAgaWYgKHRleHRhcmVhKSB7XG4gICAgdGV4dGFyZWEudmFsdWUgPSBqaXJhTWFya3VwO1xuICAgIHRleHRhcmVhLmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdpbnB1dCcsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgdGV4dGFyZWEuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2NoYW5nZScsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogdHJ1ZSwgbWV0aG9kOiAndGV4dGFyZWEnIH07XG4gIH1cblxuICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6ICdObyBlZGl0YWJsZSBmaWVsZCBmb3VuZC4gUGxlYXNlIG9wZW4gYW4gZWRpdG9yIGZpcnN0LicgfTtcbn1cblxuZnVuY3Rpb24gY29udGFpbnNTZWxlY3Rpb24oZWRpdG9yLCBzZWxlY3Rpb24pIHtcbiAgcmV0dXJuIHNlbGVjdGlvbj8ucmFuZ2VDb3VudCA+IDAgJiZcbiAgICBlZGl0b3IuY29udGFpbnMoc2VsZWN0aW9uLmFuY2hvck5vZGUpICYmIGVkaXRvci5jb250YWlucyhzZWxlY3Rpb24uZm9jdXNOb2RlKTtcbn1cblxuZnVuY3Rpb24gd2FpdEZvckVkaXRvclVwZGF0ZSgpIHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHJlc29sdmUpKSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGluc2VydFZpYVByb3NlTWlycm9yKGVkaXRvciwgbWFya2Rvd24sIHNlbGVjdGlvbikge1xuICB0cnkge1xuICAgIGNvbnN0IGh0bWwgPSByZW5kZXJQYXN0ZUh0bWwobWFya2Rvd24pO1xuICAgIGlmICghaHRtbCkgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnVGhlcmUgaXMgbm8gc3VwcG9ydGVkIGNvbnRlbnQgdG8gcGFzdGUuJyB9O1xuXG4gICAgY29uc3QgaGFzU2VsZWN0aW9uID0gY29udGFpbnNTZWxlY3Rpb24oZWRpdG9yLCBzZWxlY3Rpb24pO1xuICAgIGNvbnN0IHJhbmdlID0gaGFzU2VsZWN0aW9uID8gc2VsZWN0aW9uLmdldFJhbmdlQXQoMCkuY2xvbmVSYW5nZSgpIDogZG9jdW1lbnQuY3JlYXRlUmFuZ2UoKTtcbiAgICBpZiAoIWhhc1NlbGVjdGlvbikge1xuICAgICAgbGV0IGVuZCA9IGVkaXRvcjtcbiAgICAgIHdoaWxlIChlbmQubGFzdENoaWxkICYmICFlbmQubGFzdENoaWxkLm1hdGNoZXM/LignW2NvbnRlbnRlZGl0YWJsZT1cImZhbHNlXCJdLCBiciwgaW1nLCBocicpKSB7XG4gICAgICAgIGVuZCA9IGVuZC5sYXN0Q2hpbGQ7XG4gICAgICB9XG4gICAgICBpZiAoZW5kLmxhc3RDaGlsZD8ubWF0Y2hlcz8uKCdici5Qcm9zZU1pcnJvci10cmFpbGluZ0JyZWFrJykpIHtcbiAgICAgICAgcmFuZ2Uuc2V0U3RhcnRCZWZvcmUoZW5kLmxhc3RDaGlsZCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICByYW5nZS5zZWxlY3ROb2RlQ29udGVudHMoZW5kKTtcbiAgICAgIH1cbiAgICAgIHJhbmdlLmNvbGxhcHNlKGZhbHNlKTtcbiAgICB9XG4gICAgaWYgKCFlZGl0b3IubWF0Y2hlcygnOmZvY3VzLXdpdGhpbicpKSB7XG4gICAgICBlZGl0b3IuZm9jdXMoKTtcbiAgICAgIGF3YWl0IHdhaXRGb3JFZGl0b3JVcGRhdGUoKTtcbiAgICB9XG4gICAgaWYgKCFlZGl0b3IubWF0Y2hlcygnOmZvY3VzLXdpdGhpbicpKSB7XG4gICAgICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6ICdUaGUgZWRpdG9yIGxvc3QgZm9jdXMuIFNldCB0aGUgY3Vyc29yIGFuZCB0cnkgYWdhaW4uJyB9O1xuICAgIH1cbiAgICBzZWxlY3Rpb24ucmVtb3ZlQWxsUmFuZ2VzKCk7XG4gICAgc2VsZWN0aW9uLmFkZFJhbmdlKHJhbmdlLmNsb25lUmFuZ2UoKSk7XG5cbiAgICAvLyBMZXQgdGhlIGVkaXRvciBzeW5jaHJvbml6ZSBpdHMgb3duIHNlbGVjdGlvbiBiZWZvcmUgaXQgaGFuZGxlcyBwYXN0ZS5cbiAgICBhd2FpdCB3YWl0Rm9yRWRpdG9yVXBkYXRlKCk7XG4gICAgaWYgKCFlZGl0b3IubWF0Y2hlcygnOmZvY3VzLXdpdGhpbicpIHx8ICFjb250YWluc1NlbGVjdGlvbihlZGl0b3IsIHNlbGVjdGlvbikgfHxcbiAgICAgICAgcmFuZ2UuY29tcGFyZUJvdW5kYXJ5UG9pbnRzKFJhbmdlLlNUQVJUX1RPX1NUQVJULCBzZWxlY3Rpb24uZ2V0UmFuZ2VBdCgwKSkgIT09IDAgfHxcbiAgICAgICAgcmFuZ2UuY29tcGFyZUJvdW5kYXJ5UG9pbnRzKFJhbmdlLkVORF9UT19FTkQsIHNlbGVjdGlvbi5nZXRSYW5nZUF0KDApKSAhPT0gMCkge1xuICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnVGhlIGVkaXRvciBzZWxlY3Rpb24gY2hhbmdlZC4gU2V0IHRoZSBjdXJzb3IgYW5kIHRyeSBhZ2Fpbi4nIH07XG4gICAgfVxuXG4gICAgY29uc3QgY2xpcGJvYXJkRGF0YSA9IG5ldyBEYXRhVHJhbnNmZXIoKTtcbiAgICAvLyBQcm9zZU1pcnJvciBvdGhlcndpc2UgbWVyZ2VzIHRoZSBmaXJzdCBvcGVuIGJsb2NrIGludG8gdGhlIGN1cnJlbnQgcGFyYWdyYXBoLlxuICAgIGNvbnN0IHBhc3RlSHRtbCA9IC9ePCg/OmhbMS02XXxvbHx1bHxwcmV8YmxvY2txdW90ZXx0YWJsZXxocilcXGIvLnRlc3QoaHRtbClcbiAgICAgID8gYDxkaXYgZGF0YS1wbS1zbGljZT1cIjAgMCBbXVwiPiR7aHRtbH08L2Rpdj5gXG4gICAgICA6IGh0bWw7XG4gICAgY2xpcGJvYXJkRGF0YS5zZXREYXRhKCd0ZXh0L2h0bWwnLCBwYXN0ZUh0bWwpO1xuICAgIGNsaXBib2FyZERhdGEuc2V0RGF0YSgndGV4dC9wbGFpbicsIG1hcmtkb3duKTtcbiAgICBjb25zdCBwYXN0ZUV2ZW50ID0gbmV3IENsaXBib2FyZEV2ZW50KCdwYXN0ZScsIHsgYnViYmxlczogdHJ1ZSwgY2FuY2VsYWJsZTogdHJ1ZSwgY2xpcGJvYXJkRGF0YSB9KTtcbiAgICBpZiAocGFzdGVFdmVudC53cmFwcGVkSlNPYmplY3QgJiYgdHlwZW9mIGNsb25lSW50byA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgLy8gR2Vja28gaXNvbGF0ZXMgc3ludGhldGljIGNsaXBib2FyZCBlbnRyaWVzIGZyb20gcGFnZSBsaXN0ZW5lcnMuXG4gICAgICBjb25zdCBwYXN0ZURhdGEgPSB7ICd0ZXh0L2h0bWwnOiBwYXN0ZUh0bWwsICd0ZXh0L3BsYWluJzogbWFya2Rvd24gfTtcbiAgICAgIGNvbnN0IHBhZ2VDbGlwYm9hcmQgPSBjbG9uZUludG8oe1xuICAgICAgICB0eXBlczogT2JqZWN0LmtleXMocGFzdGVEYXRhKSxcbiAgICAgICAgZmlsZXM6IFtdLFxuICAgICAgICBpdGVtczogW10sXG4gICAgICAgIGdldERhdGE6ICh0eXBlKSA9PiB0eXBlID09PSAndGV4dC9odG1sJyB8fCB0eXBlID09PSAndGV4dC9wbGFpbicgPyBwYXN0ZURhdGFbdHlwZV0gOiAnJyxcbiAgICAgIH0sIHdpbmRvdywgeyBjbG9uZUZ1bmN0aW9uczogdHJ1ZSB9KTtcbiAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eShwYXN0ZUV2ZW50LndyYXBwZWRKU09iamVjdCwgJ2NsaXBib2FyZERhdGEnLCB7IHZhbHVlOiBwYWdlQ2xpcGJvYXJkIH0pO1xuICAgIH1cbiAgICBjb25zdCBiZWZvcmUgPSBlZGl0b3IuaW5uZXJIVE1MO1xuICAgIGNvbnN0IGhhbmRsZWQgPSAhZWRpdG9yLmRpc3BhdGNoRXZlbnQocGFzdGVFdmVudCk7XG4gICAgaWYgKCFoYW5kbGVkIHx8IGVkaXRvci5pbm5lckhUTUwgPT09IGJlZm9yZSkge1xuICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnSW5zZXJ0aW9uIGNvdWxkIG5vdCBiZSBjb25maXJtZWQuIENoZWNrIHRoZSBlZGl0b3IgYmVmb3JlIHBhc3RpbmcgbWFudWFsbHkuJyB9O1xuICAgIH1cbiAgICByZXR1cm4geyBzdWNjZXNzOiB0cnVlLCBtZXRob2Q6ICdwcm9zZW1pcnJvci1wYXN0ZScgfTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogZS5tZXNzYWdlIH07XG4gIH1cbn1cblxuZnVuY3Rpb24gcmVuZGVyUGFzdGVIdG1sKG1hcmtkb3duKSB7XG4gIGNvbnN0IHRlbXBsYXRlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndGVtcGxhdGUnKTtcbiAgY29uc3QgcmFuZ2UgPSB0ZW1wbGF0ZS5jb250ZW50Lm93bmVyRG9jdW1lbnQuY3JlYXRlUmFuZ2UoKTtcbiAgdGVtcGxhdGUuY29udGVudC5hcHBlbmQocmFuZ2UuY3JlYXRlQ29udGV4dHVhbEZyYWdtZW50KEoyTS5tZF90b19odG1sKG1hcmtkb3duKSkpO1xuXG4gIGZvciAoY29uc3Qgbm9kZSBvZiBbLi4udGVtcGxhdGUuY29udGVudC5xdWVyeVNlbGVjdG9yQWxsKCcqJyldLnJldmVyc2UoKSkge1xuICAgIGlmIChub2RlLm5hbWVzcGFjZVVSSSAhPT0gJ2h0dHA6Ly93d3cudzMub3JnLzE5OTkveGh0bWwnIHx8IGRpc2NhcmRlZFRhZ3MuaGFzKG5vZGUudGFnTmFtZSkpIHtcbiAgICAgIG5vZGUucmVtb3ZlKCk7XG4gICAgfSBlbHNlIGlmICghcmljaFRleHRUYWdzLmhhcyhub2RlLnRhZ05hbWUpKSB7XG4gICAgICBub2RlLnJlcGxhY2VXaXRoKC4uLm5vZGUuY2hpbGROb2Rlcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGZvciAoY29uc3QgeyBuYW1lLCB2YWx1ZSB9IG9mIFsuLi5ub2RlLmF0dHJpYnV0ZXNdKSB7XG4gICAgICAgIGlmICghaXNQYXN0ZUF0dHJpYnV0ZShub2RlLnRhZ05hbWUsIG5hbWUsIHZhbHVlKSkgbm9kZS5yZW1vdmVBdHRyaWJ1dGUobmFtZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG4gIHJldHVybiB0ZW1wbGF0ZS5pbm5lckhUTUwudHJpbSgpO1xufVxuXG5mdW5jdGlvbiBpc1Bhc3RlQXR0cmlidXRlKHRhZywgbmFtZSwgdmFsdWUpIHtcbiAgaWYgKHRhZyA9PT0gJ09MJykgcmV0dXJuIG5hbWUgPT09ICdzdGFydCcgJiYgL14tP1xcZCskLy50ZXN0KHZhbHVlKTtcbiAgaWYgKHRhZyA9PT0gJ0NPREUnKSByZXR1cm4gbmFtZSA9PT0gJ2NsYXNzJyAmJiAvXmxhbmd1YWdlLVtcXHcrLV0rJC8udGVzdCh2YWx1ZSk7XG4gIGlmICh0YWcgPT09ICdJTUcnICYmIG5hbWUgPT09ICdhbHQnKSByZXR1cm4gdHJ1ZTtcblxuICBjb25zdCBsaW5rID0gdGFnID09PSAnQScgJiYgbmFtZSA9PT0gJ2hyZWYnO1xuICBjb25zdCBpbWFnZSA9IHRhZyA9PT0gJ0lNRycgJiYgbmFtZSA9PT0gJ3NyYyc7XG4gIGlmICghbGluayAmJiAhaW1hZ2UpIHJldHVybiBmYWxzZTtcbiAgaWYgKGltYWdlICYmIC9eZGF0YTppbWFnZVxcLyg/OnBuZ3xqcGVnfGdpZnx3ZWJwKTtiYXNlNjQsW1xcZGEteisvXSs9KiQvaS50ZXN0KHZhbHVlKSkgcmV0dXJuIHRydWU7XG4gIHRyeSB7XG4gICAgY29uc3QgeyBwcm90b2NvbCB9ID0gbmV3IFVSTCh2YWx1ZSk7XG4gICAgcmV0dXJuIHByb3RvY29sID09PSAnaHR0cHM6JyB8fCBwcm90b2NvbCA9PT0gJ2h0dHA6JyB8fCAobGluayAmJiBwcm90b2NvbCA9PT0gJ21haWx0bzonKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG59XG5cbmZ1bmN0aW9uIGluc2VydFZpYVRpbnlNQ0UoaHRtbCkge1xuICBpZiAoIWh0bWwpIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogJ1RoZXJlIGlzIG5vIHN1cHBvcnRlZCBjb250ZW50IHRvIHBhc3RlLicgfTtcbiAgdHJ5IHtcbiAgICBpZiAod2luZG93LnRpbnltY2U/LmFjdGl2ZUVkaXRvcikge1xuICAgICAgd2luZG93LnRpbnltY2UuYWN0aXZlRWRpdG9yLnNldENvbnRlbnQoaHRtbCk7XG4gICAgICByZXR1cm4geyBzdWNjZXNzOiB0cnVlLCBtZXRob2Q6ICd0aW55bWNlJyB9O1xuICAgIH1cbiAgICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6ICdUaW55TUNFIG5vdCBhY2Nlc3NpYmxlJyB9O1xuICB9IGNhdGNoIChlKSB7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiBlLm1lc3NhZ2UgfTtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBoYW5kbGVJbnNlcnRGcm9tQ2xpcGJvYXJkKCkge1xuICB0cnkge1xuICAgIGNvbnN0IG1hcmtkb3duID0gYXdhaXQgbmF2aWdhdG9yLmNsaXBib2FyZC5yZWFkVGV4dCgpO1xuICAgIGlmICghbWFya2Rvd24udHJpbSgpKSB7XG4gICAgICBzaG93Tm90aWZpY2F0aW9uKCdDbGlwYm9hcmQgaXMgZW1wdHknLCB0cnVlKTtcbiAgICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlIH07XG4gICAgfVxuICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IGluc2VydFRvRWRpdG9yKG1hcmtkb3duKTtcbiAgICBzaG93Tm90aWZpY2F0aW9uKHJlc3VsdC5zdWNjZXNzID8gJ0luc2VydGVkIGZyb20gY2xpcGJvYXJkIScgOiByZXN1bHQuZXJyb3IsICFyZXN1bHQuc3VjY2Vzcyk7XG4gICAgcmV0dXJuIHJlc3VsdDtcbiAgfSBjYXRjaCAoZSkge1xuICAgIHNob3dOb3RpZmljYXRpb24oJ0luc2VydCBmYWlsZWQ6ICcgKyBlLm1lc3NhZ2UsIHRydWUpO1xuICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogZS5tZXNzYWdlIH07XG4gIH1cbn1cbiIsICIvKipcbiAqIEhUTUwgRXhwb3J0ZXIgSXNsYW5kXG4gKiBSZXNwb25zaWJsZSBmb3IgZXhwb3J0aW5nIHRoZSBjdXJyZW50IHBhZ2UgYXMgYSBzZWxmLWNvbnRhaW5lZCBIVE1MIGZpbGUuXG4gKiBJbmxpbmVzIENTUyBzdHlsZXNoZWV0cyBhbmQgaW1hZ2VzICh2aWEgYmFja2dyb3VuZCBzY3JpcHQpLlxuICpcbiAqIEhhbmRsZXM6IGV4cG9ydFNpbmdsZUh0bWxcbiAqL1xuaW1wb3J0IHsgcmVnaXN0ZXJIYW5kbGVyIH0gZnJvbSAnLi9tZXNzYWdlLWJ1cy5qcyc7XG5pbXBvcnQgeyBmZXRjaFBhZ2VJbWFnZXMgfSBmcm9tICcuL2ltYWdlLWZldGNoLmpzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGluaXRIdG1sRXhwb3J0ZXJJc2xhbmQoKSB7XG4gIHJlZ2lzdGVySGFuZGxlcignZXhwb3J0U2luZ2xlSHRtbCcsIChtc2cpID0+IGV4cG9ydFNpbmdsZUh0bWwobXNnLm9wdGlvbnMpKTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gZXhwb3J0U2luZ2xlSHRtbChvcHRpb25zID0ge30pIHtcbiAgY29uc3QgeyBpbmxpbmVJbWFnZXMgPSB0cnVlIH0gPSBvcHRpb25zO1xuXG4gIHRyeSB7XG4gICAgLy8gMS4gSWRlbnRpZnkgYW5kIGNsb25lIHRhcmdldCBjb250ZW50XG4gICAgY29uc3QgY29udGVudEVsID0gZmluZENvbnRlbnRFbGVtZW50KCk7XG4gICAgY29uc3QgY2xvbmUgPSBjb250ZW50RWwuY2xvbmVOb2RlKHRydWUpO1xuXG4gICAgLy8gMi4gQ29sbGVjdCBhbmQgaW5saW5lIHN0eWxlc2hlZXRzXG4gICAgY29uc3QgaW5saW5lZFN0eWxlcyA9IGF3YWl0IGNvbGxlY3RTdHlsZXMoKTtcblxuICAgIC8vIDMuIEhhbmRsZSBpbWFnZXM6IGlubGluZSBhcyBiYXNlNjQgb3IgbG9jYWxpemUgdG8gcmVsYXRpdmUgcGF0aHNcbiAgICBsZXQgaW1hZ2VDb3VudCA9IDA7XG4gICAgbGV0IGltYWdlRmlsZXMgPSBbXTtcbiAgICBpZiAoaW5saW5lSW1hZ2VzKSB7XG4gICAgICBpbWFnZUNvdW50ID0gYXdhaXQgaW5saW5lSW1hZ2VzSW5DbG9uZShjbG9uZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGltYWdlRmlsZXMgPSBhd2FpdCBsb2NhbGl6ZUltYWdlc0luQ2xvbmUoY2xvbmUpO1xuICAgICAgaW1hZ2VDb3VudCA9IGltYWdlRmlsZXMubGVuZ3RoO1xuICAgIH1cblxuICAgIC8vIDQuIFJlcGxhY2UgdmlkZW9zIHdpdGggSFRNTDUgPHZpZGVvPiB0YWdzIHBvaW50aW5nIHRvIGxvY2FsIHJlbGF0aXZlIHBhdGhzXG4gICAgY29uc3QgbG9jYWxNZWRpYSA9IHJlcGxhY2VWaWRlb3NXaXRoTG9jYWwoY2xvbmUpO1xuXG4gICAgLy8gNS4gUmVwbGFjZSBub24tcHJldmlld2FibGUgZmlsZSBsaW5rcyB3aXRoIGxvY2FsIHJlbGF0aXZlIHBhdGhzXG4gICAgcmVwbGFjZUZpbGVMaW5rc1dpdGhMb2NhbChjbG9uZSwgbG9jYWxNZWRpYSk7XG5cbiAgICAvLyA2LiBTdHJpcCBzY3JpcHRzIGZvciBzZWN1cml0eVxuICAgIGZvciAoY29uc3Qgc2NyaXB0IG9mIGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoJ3NjcmlwdCcpKSB7XG4gICAgICBzY3JpcHQucmVtb3ZlKCk7XG4gICAgfVxuXG4gICAgLy8gNy4gQXNzZW1ibGUgc2VsZi1jb250YWluZWQgSFRNTFxuICAgIGNvbnN0IHRpdGxlID0gZG9jdW1lbnQudGl0bGU7XG4gICAgY29uc3QgZXNjVGl0bGUgPSBlc2NhcGVIdG1sKHRpdGxlKTtcbiAgICBjb25zdCBlc2NVcmwgPSBlc2NhcGVIdG1sKHdpbmRvdy5sb2NhdGlvbi5ocmVmKTtcblxuICAgIGNvbnN0IGh0bWxDb250ZW50ID0gW1xuICAgICAgJzwhRE9DVFlQRSBodG1sPicsXG4gICAgICBgPGh0bWwgbGFuZz1cIiR7ZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmxhbmcgfHwgJ2VuJ31cIj5gLFxuICAgICAgJzxoZWFkPicsXG4gICAgICAnICA8bWV0YSBjaGFyc2V0PVwiVVRGLThcIj4nLFxuICAgICAgJyAgPG1ldGEgbmFtZT1cInZpZXdwb3J0XCIgY29udGVudD1cIndpZHRoPWRldmljZS13aWR0aCwgaW5pdGlhbC1zY2FsZT0xLjBcIj4nLFxuICAgICAgYCAgPHRpdGxlPiR7ZXNjVGl0bGV9PC90aXRsZT5gLFxuICAgICAgJyAgPG1ldGEgbmFtZT1cImdlbmVyYXRvclwiIGNvbnRlbnQ9XCJXaWtpXHUyMTk0TWFya2Rvd24gRXh0ZW5zaW9uXCI+JyxcbiAgICAgIGAgIDxtZXRhIG5hbWU9XCJzb3VyY2UtdXJsXCIgY29udGVudD1cIiR7ZXNjVXJsfVwiPmAsXG4gICAgICBgICA8bWV0YSBuYW1lPVwiZXhwb3J0LWRhdGVcIiBjb250ZW50PVwiJHtuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCl9XCI+YCxcbiAgICAgICcgIDxzdHlsZT4nLFxuICAgICAgaW5saW5lZFN0eWxlcyxcbiAgICAgIExJR0hUQk9YX1NUWUxFUyxcbiAgICAgICcgIDwvc3R5bGU+JyxcbiAgICAgICc8L2hlYWQ+JyxcbiAgICAgICc8Ym9keT4nLFxuICAgICAgYCAgJHtjbG9uZS5vdXRlckhUTUx9YCxcbiAgICAgIExJR0hUQk9YX0hUTUwsXG4gICAgICBMSUdIVEJPWF9TQ1JJUFQsXG4gICAgICAnPC9ib2R5PicsXG4gICAgICAnPC9odG1sPicsXG4gICAgXS5qb2luKCdcXG4nKTtcblxuICAgIHJldHVybiB7XG4gICAgICBzdWNjZXNzOiB0cnVlLFxuICAgICAgaHRtbDogaHRtbENvbnRlbnQsXG4gICAgICB0aXRsZSxcbiAgICAgIGltYWdlQ291bnQsXG4gICAgICBzaXplOiBodG1sQ29udGVudC5sZW5ndGgsXG4gICAgICBsb2NhbE1lZGlhLCAvLyBmaWxlcyB0aGF0IG5lZWQgdG8gYmUgZG93bmxvYWRlZCBhbG9uZ3NpZGUgdGhlIEhUTUxcbiAgICAgIGltYWdlRmlsZXMsIC8vIGltYWdlcyB0byBkb3dubG9hZCB3aGVuIG5vdCBpbmxpbmVkIChlbXB0eSB3aGVuIGlubGluZUltYWdlcz10cnVlKVxuICAgIH07XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6IGUubWVzc2FnZSB9O1xuICB9XG59XG5cbmZ1bmN0aW9uIGZpbmRDb250ZW50RWxlbWVudCgpIHtcbiAgY29uc3Qgc2VsZWN0b3JzID0gW1xuICAgICdbZGF0YS10ZXN0aWQ9XCJwYWdlLWNvbnRlbnRcIl0nLFxuICAgICcjbWFpbi1jb250ZW50JyxcbiAgICAnLndpa2ktY29udGVudCcsXG4gICAgJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmZpZWxkLnJpY2gtdGV4dC5kZXNjcmlwdGlvblwiXScsXG4gICAgJyNkZXNjcmlwdGlvbi12YWwnLFxuICAgICdtYWluJyxcbiAgICAnYm9keScsXG4gIF07XG4gIGZvciAoY29uc3Qgc2VsIG9mIHNlbGVjdG9ycykge1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihzZWwpO1xuICAgIGlmIChlbCkgcmV0dXJuIGVsO1xuICB9XG4gIHJldHVybiBkb2N1bWVudC5ib2R5O1xufVxuXG5hc3luYyBmdW5jdGlvbiBjb2xsZWN0U3R5bGVzKCkge1xuICBjb25zdCBzdHlsZUNodW5rcyA9IFtdO1xuICBmb3IgKGNvbnN0IHNoZWV0IG9mIGRvY3VtZW50LnN0eWxlU2hlZXRzKSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJ1bGVzID0gWy4uLnNoZWV0LmNzc1J1bGVzXS5tYXAoKHIpID0+IHIuY3NzVGV4dCkuam9pbignXFxuJyk7XG4gICAgICBzdHlsZUNodW5rcy5wdXNoKHJ1bGVzKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGlmIChzaGVldC5ocmVmKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgY29uc3QgcmVzcCA9IGF3YWl0IGZldGNoKHNoZWV0LmhyZWYpO1xuICAgICAgICAgIGlmIChyZXNwLm9rKSBzdHlsZUNodW5rcy5wdXNoKGF3YWl0IHJlc3AudGV4dCgpKTtcbiAgICAgICAgfSBjYXRjaCB7IC8qIHVucmVhY2hhYmxlIHN0eWxlc2hlZXQgKi8gfVxuICAgICAgfVxuICAgIH1cbiAgfVxuICByZXR1cm4gc3R5bGVDaHVua3Muam9pbignXFxuXFxuJyk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGlubGluZUltYWdlc0luQ2xvbmUoY2xvbmUpIHtcbiAgY29uc3QgaW1ncyA9IGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoJ2ltZycpO1xuXG4gIC8vIENvbGxlY3QgYWxsIHVuaXF1ZSBVUkxzOiBwcmVmZXIgaGlnaGVzdCByZXNvbHV0aW9uIGZyb20gc3Jjc2V0LCBmYWxsYmFjayB0byBzcmNcbiAgY29uc3QgdXJsU2V0ID0gbmV3IFNldCgpO1xuICBjb25zdCBpbWdVcmxNYXAgPSBuZXcgTWFwKCk7IC8vIGltZyBlbGVtZW50IFx1MjE5MiBiZXN0IFVSTCB0byBmZXRjaFxuXG4gIGZvciAoY29uc3QgaW1nIG9mIGltZ3MpIHtcbiAgICBsZXQgYmVzdFVybCA9IGdldEhpZ2hlc3RSZXNTcmMoaW1nKTtcbiAgICAvLyBGYWxsYmFjayB0byBkYXRhLXNyYyBmb3IgbGF6eS1sb2FkZWQgaW1hZ2VzXG4gICAgaWYgKCghYmVzdFVybCB8fCBiZXN0VXJsLnN0YXJ0c1dpdGgoJ2RhdGE6JykpICYmIGltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3JjJykpIHtcbiAgICAgIGJlc3RVcmwgPSBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXNyYycpO1xuICAgIH1cbiAgICBpZiAoYmVzdFVybCAmJiAhYmVzdFVybC5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICB1cmxTZXQuYWRkKGJlc3RVcmwpO1xuICAgICAgaW1nVXJsTWFwLnNldChpbWcsIGJlc3RVcmwpO1xuICAgIH1cbiAgfVxuXG4gIGNvbnN0IHVybHMgPSBbLi4udXJsU2V0XTtcbiAgaWYgKHVybHMubGVuZ3RoID09PSAwKSByZXR1cm4gMDtcblxuICBjb25zdCBpbWFnZU1hcCA9IGF3YWl0IGZldGNoUGFnZUltYWdlcyh1cmxzKTtcblxuICBsZXQgY291bnQgPSAwO1xuICBmb3IgKGNvbnN0IGltZyBvZiBpbWdzKSB7XG4gICAgY29uc3QgYmVzdFVybCA9IGltZ1VybE1hcC5nZXQoaW1nKTtcbiAgICBpZiAoYmVzdFVybCAmJiBpbWFnZU1hcFtiZXN0VXJsXSAmJiBpbWFnZU1hcFtiZXN0VXJsXS5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICBpbWcuc2V0QXR0cmlidXRlKCdzcmMnLCBpbWFnZU1hcFtiZXN0VXJsXSk7XG4gICAgICAvLyBSZW1vdmUgc3Jjc2V0IHRvIHByZXZlbnQgYnJvd3NlciBmcm9tIHVzaW5nIGV4dGVybmFsIFVSTHNcbiAgICAgIGltZy5yZW1vdmVBdHRyaWJ1dGUoJ3NyY3NldCcpO1xuICAgICAgY291bnQrKztcbiAgICB9XG4gIH1cblxuICByZXR1cm4gY291bnQ7XG59XG5cbi8qKlxuICogUmV3cml0ZSA8aW1nIHNyYz4gaW4gY2xvbmUgdG8gbG9jYWwgcmVsYXRpdmUgcGF0aHMgKGltYWdlcy9pbWcwMS5wbmcpLlxuICogUmV0dXJucyBhcnJheSBvZiB7IHVybCwgbG9jYWxQYXRoLCBmaWxlbmFtZSB9IGZvciBwb3B1cCB0byBkb3dubG9hZC5cbiAqIFJlc29sdmUgcGFnZS1zY29wZWQgVVJMcyBiZWZvcmUgaGFuZGluZyBpbWFnZSBkb3dubG9hZHMgdG8gdGhlIGJhY2tncm91bmQuXG4gKi9cbmFzeW5jIGZ1bmN0aW9uIGxvY2FsaXplSW1hZ2VzSW5DbG9uZShjbG9uZSkge1xuICBjb25zdCBpbWdzID0gY2xvbmUucXVlcnlTZWxlY3RvckFsbCgnaW1nJyk7XG4gIGNvbnN0IGltYWdlRmlsZXMgPSBbXTtcbiAgY29uc3QgdXJsU2V0ID0gbmV3IFNldCgpO1xuICBjb25zdCBpbWdVcmxNYXAgPSBuZXcgTWFwKCk7XG5cbiAgZm9yIChjb25zdCBpbWcgb2YgaW1ncykge1xuICAgIGxldCBiZXN0VXJsID0gZ2V0SGlnaGVzdFJlc1NyYyhpbWcpO1xuICAgIGlmICgoIWJlc3RVcmwgfHwgYmVzdFVybC5zdGFydHNXaXRoKCdkYXRhOicpKSAmJiBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXNyYycpKSB7XG4gICAgICBiZXN0VXJsID0gaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS1zcmMnKTtcbiAgICB9XG4gICAgaWYgKGJlc3RVcmwgJiYgIWJlc3RVcmwuc3RhcnRzV2l0aCgnZGF0YTonKSkge1xuICAgICAgdXJsU2V0LmFkZChiZXN0VXJsKTtcbiAgICAgIGltZ1VybE1hcC5zZXQoaW1nLCBiZXN0VXJsKTtcbiAgICB9XG4gIH1cblxuICBpZiAodXJsU2V0LnNpemUgPT09IDApIHJldHVybiBpbWFnZUZpbGVzO1xuXG4gIGNvbnN0IHBhZ2VJbWFnZXMgPSBhd2FpdCBmZXRjaFBhZ2VJbWFnZXMoWy4uLnVybFNldF0uZmlsdGVyKCh1cmwpID0+IHVybC5zdGFydHNXaXRoKCdibG9iOicpKSk7XG4gIGNvbnN0IHVybFRvTG9jYWwgPSBuZXcgTWFwKCk7XG4gIGxldCBpZHggPSAwO1xuICBmb3IgKGNvbnN0IHVybCBvZiB1cmxTZXQpIHtcbiAgICBjb25zdCBkb3dubG9hZFVybCA9IHVybC5zdGFydHNXaXRoKCdibG9iOicpID8gcGFnZUltYWdlc1t1cmxdIDogZGVjb2RlSHRtbEVudGl0aWVzKHVybCk7XG4gICAgaWYgKCFkb3dubG9hZFVybCkgY29udGludWU7XG4gICAgaWR4Kys7XG4gICAgY29uc3Qgc3VidHlwZSA9IGRvd25sb2FkVXJsLm1hdGNoKC9eZGF0YTppbWFnZVxcLyhbXFx3ListXSspOy8pPy5bMV0gfHwgJ3BuZyc7XG4gICAgY29uc3QgZXh0ZW5zaW9uID0gc3VidHlwZS5yZXBsYWNlKC9eanBlZyQvLCAnanBnJykucmVwbGFjZSgvXnN2Z1xcK3htbCQvLCAnc3ZnJykucmVwbGFjZSgvXngtaWNvbiQvLCAnaWNvJyk7XG4gICAgY29uc3QgaW1nTmFtZSA9IGBpbWcke1N0cmluZyhpZHgpLnBhZFN0YXJ0KDIsICcwJyl9LiR7ZXh0ZW5zaW9ufWA7XG4gICAgY29uc3QgbG9jYWxQYXRoID0gYGltYWdlcy8ke2ltZ05hbWV9YDtcbiAgICB1cmxUb0xvY2FsLnNldCh1cmwsIHsgbG9jYWxQYXRoLCBmaWxlbmFtZTogaW1nTmFtZSB9KTtcbiAgICBpbWFnZUZpbGVzLnB1c2goe1xuICAgICAgdXJsOiBkb3dubG9hZFVybCxcbiAgICAgIGxvY2FsUGF0aCxcbiAgICAgIGZpbGVuYW1lOiBpbWdOYW1lLFxuICAgICAgdHlwZTogJ2ltYWdlJyxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIFJld3JpdGUgaW1nIHNyYyB0byBsb2NhbCBwYXRoc1xuICBmb3IgKGNvbnN0IGltZyBvZiBpbWdzKSB7XG4gICAgY29uc3QgYmVzdFVybCA9IGltZ1VybE1hcC5nZXQoaW1nKTtcbiAgICBpZiAoYmVzdFVybCAmJiB1cmxUb0xvY2FsLmhhcyhiZXN0VXJsKSkge1xuICAgICAgaW1nLnNldEF0dHJpYnV0ZSgnc3JjJywgdXJsVG9Mb2NhbC5nZXQoYmVzdFVybCkubG9jYWxQYXRoKTtcbiAgICAgIGltZy5yZW1vdmVBdHRyaWJ1dGUoJ3NyY3NldCcpO1xuICAgIH1cbiAgfVxuXG4gIHJldHVybiBpbWFnZUZpbGVzO1xufVxuXG4vKipcbiAqIEV4dHJhY3QgdGhlIGhpZ2hlc3QgcmVzb2x1dGlvbiBpbWFnZSBVUkwgZnJvbSBhbiA8aW1nPiBlbGVtZW50LlxuICogU3RyYXRlZ3k6XG4gKiAxLiBQaWNrIGhpZ2hlc3QgbXVsdGlwbGllciBmcm9tIHNyY3NldCAoMnggPiAxeClcbiAqIDIuIEZvciBBdGxhc3NpYW4gbWVkaWEgQ0ROIFVSTHMsIHJlcXVlc3QgbWF4IHJlc29sdXRpb24gYnlcbiAqICAgIHJlbW92aW5nIHdpZHRoL2hlaWdodCBjb25zdHJhaW50c1xuICovXG5mdW5jdGlvbiBnZXRIaWdoZXN0UmVzU3JjKGltZykge1xuICBsZXQgYmVzdFVybCA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuXG4gIC8vIENoZWNrIHNyY3NldCBmb3IgaGlnaGVyIHJlc29sdXRpb24gdmFyaWFudHNcbiAgY29uc3Qgc3Jjc2V0ID0gaW1nLmdldEF0dHJpYnV0ZSgnc3Jjc2V0Jyk7XG4gIGlmIChzcmNzZXQpIHtcbiAgICBjb25zdCBlbnRyaWVzID0gc3Jjc2V0LnNwbGl0KCcsJykubWFwKChlbnRyeSkgPT4ge1xuICAgICAgY29uc3QgcGFydHMgPSBlbnRyeS50cmltKCkuc3BsaXQoL1xccysvKTtcbiAgICAgIHJldHVybiB7IHVybDogcGFydHNbMF0sIG11bHRpcGxpZXI6IHBhcnNlRmxvYXQocGFydHNbMV0pIHx8IDEgfTtcbiAgICB9KTtcbiAgICBlbnRyaWVzLnNvcnQoKGEsIGIpID0+IGIubXVsdGlwbGllciAtIGEubXVsdGlwbGllcik7XG4gICAgaWYgKGVudHJpZXMubGVuZ3RoID4gMCAmJiBlbnRyaWVzWzBdLnVybCkge1xuICAgICAgYmVzdFVybCA9IGVudHJpZXNbMF0udXJsO1xuICAgIH1cbiAgfVxuXG4gIC8vIEZvciBBdGxhc3NpYW4gbWVkaWEgQ0ROOiByZXF1ZXN0IG9yaWdpbmFsL21heCByZXNvbHV0aW9uXG4gIGlmIChiZXN0VXJsKSB7XG4gICAgYmVzdFVybCA9IHVwZ3JhZGVBdGxhc3NpYW5NZWRpYVVybChiZXN0VXJsKTtcbiAgfVxuXG4gIHJldHVybiBiZXN0VXJsO1xufVxuXG4vKipcbiAqIFVwZ3JhZGUgQXRsYXNzaWFuIG1lZGlhIENETiBVUkxzIHRvIHJlcXVlc3QgbWF4aW11bSByZXNvbHV0aW9uLlxuICogbWVkaWEtY2RuLmF0bGFzc2lhbi5jb20gVVJMcyBhY2NlcHQgd2lkdGgvaGVpZ2h0IHBhcmFtcyB0aGF0IGxpbWl0IG91dHB1dC5cbiAqIEJ5IHNldHRpbmcgbGFyZ2UgdmFsdWVzIGFuZCBtb2RlPWZ1bGwtZml0LCB3ZSBnZXQgdGhlIG9yaWdpbmFsIGltYWdlLlxuICovXG5mdW5jdGlvbiB1cGdyYWRlQXRsYXNzaWFuTWVkaWFVcmwodXJsKSB7XG4gIGlmICghdXJsLmluY2x1ZGVzKCdtZWRpYS1jZG4uYXRsYXNzaWFuLmNvbScpICYmICF1cmwuaW5jbHVkZXMoJ21lZGlhLmF0bGFzc2lhbi5jb20nKSkge1xuICAgIHJldHVybiB1cmw7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJzZWQgPSBuZXcgVVJMKHVybCk7XG4gICAgLy8gUmVxdWVzdCBtYXhpbXVtIHJlc29sdXRpb25cbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnd2lkdGgnLCAnNDA5NicpO1xuICAgIHBhcnNlZC5zZWFyY2hQYXJhbXMuc2V0KCdoZWlnaHQnLCAnNDA5NicpO1xuICAgIHBhcnNlZC5zZWFyY2hQYXJhbXMuc2V0KCdtb2RlJywgJ2Z1bGwtZml0Jyk7XG4gICAgcmV0dXJuIHBhcnNlZC50b1N0cmluZygpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gdXJsO1xuICB9XG59XG5cbi8vIFx1MjUwMFx1MjUwMFx1MjUwMCBWaWRlbyAmIGZpbGUgbGluayBsb2NhbGl6YXRpb24gXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXG5cbi8qKlxuICogUmVwbGFjZSA8dmlkZW8+IGVsZW1lbnRzIGFuZCB2aWRlby1saWtlIG1lZGlhIGNhcmRzIHdpdGggSFRNTDUgPHZpZGVvPiB0YWdzXG4gKiBwb2ludGluZyB0byBsb2NhbCByZWxhdGl2ZSBwYXRocy4gUmV0dXJucyBsaXN0IG9mIG1lZGlhIHRvIGRvd25sb2FkLlxuICovXG5mdW5jdGlvbiByZXBsYWNlVmlkZW9zV2l0aExvY2FsKGNsb25lKSB7XG4gIGNvbnN0IG1lZGlhID0gW107IC8vIHsgdXJsLCBsb2NhbFBhdGgsIGZpbGVuYW1lLCB0eXBlIH1cbiAgbGV0IHZpZGVvSWR4ID0gMDtcblxuICAvLyBIYW5kbGUgPHZpZGVvPiB0YWdzXG4gIGNvbnN0IHZpZGVvcyA9IGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoJ3ZpZGVvJyk7XG4gIGZvciAoY29uc3QgdmlkZW8gb2YgdmlkZW9zKSB7XG4gICAgY29uc3Qgc3JjID0gdmlkZW8uZ2V0QXR0cmlidXRlKCdzcmMnKSB8fFxuICAgICAgdmlkZW8ucXVlcnlTZWxlY3Rvcignc291cmNlJyk/LmdldEF0dHJpYnV0ZSgnc3JjJyk7XG4gICAgaWYgKCFzcmMgfHwgc3JjLnN0YXJ0c1dpdGgoJ2RhdGE6JykpIGNvbnRpbnVlO1xuXG4gICAgdmlkZW9JZHgrKztcbiAgICBjb25zdCBuYW1lID0gdmlkZW8uZ2V0QXR0cmlidXRlKCdkYXRhLXRlc3QtbWVkaWEtbmFtZScpIHx8XG4gICAgICB2aWRlby5nZXRBdHRyaWJ1dGUoJ2RhdGEtbWVkaWEtbmFtZScpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWVGcm9tVXJsKHNyYykgfHxcbiAgICAgIGB2aWRlb18ke1N0cmluZyh2aWRlb0lkeCkucGFkU3RhcnQoMiwgJzAnKX0ubXA0YDtcbiAgICBjb25zdCBsb2NhbFBhdGggPSBgdmlkZW9zLyR7bmFtZX1gO1xuXG4gICAgLy8gUmVwbGFjZSB3aXRoIGNsZWFuIEhUTUw1IHZpZGVvIHBsYXllclxuICAgIGNvbnN0IG5ld1ZpZGVvID0gY2xvbmUub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KCd2aWRlbycpO1xuICAgIG5ld1ZpZGVvLnNldEF0dHJpYnV0ZSgnY29udHJvbHMnLCAnJyk7XG4gICAgbmV3VmlkZW8uc2V0QXR0cmlidXRlKCdwcmVsb2FkJywgJ21ldGFkYXRhJyk7XG4gICAgbmV3VmlkZW8uc2V0QXR0cmlidXRlKCdzcmMnLCBsb2NhbFBhdGgpO1xuICAgIG5ld1ZpZGVvLnN0eWxlLmNzc1RleHQgPSAnbWF4LXdpZHRoOjEwMCU7Ym9yZGVyLXJhZGl1czo2cHg7JztcbiAgICBpZiAodmlkZW8uZ2V0QXR0cmlidXRlKCdwb3N0ZXInKSkge1xuICAgICAgbmV3VmlkZW8uc2V0QXR0cmlidXRlKCdwb3N0ZXInLCB2aWRlby5nZXRBdHRyaWJ1dGUoJ3Bvc3RlcicpKTtcbiAgICB9XG4gICAgdmlkZW8ucmVwbGFjZVdpdGgobmV3VmlkZW8pO1xuXG4gICAgbWVkaWEucHVzaCh7XG4gICAgICB1cmw6IGRlY29kZUh0bWxFbnRpdGllcyh1cGdyYWRlQXRsYXNzaWFuTWVkaWFVcmwoc3JjKSksXG4gICAgICBsb2NhbFBhdGgsXG4gICAgICBmaWxlbmFtZTogbmFtZSxcbiAgICAgIHR5cGU6ICd2aWRlbycsXG4gICAgfSk7XG4gIH1cblxuICAvLyBIYW5kbGUgQ29uZmx1ZW5jZSB2aWRlbyBjYXJkcyAoZGl2IHdyYXBwZXJzIHRoYXQgY29udGFpbiB2aWRlbyBwbGF5ZXJzKVxuICAvLyBOT1RFOiBbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYVNpbmdsZVwiXSB3cmFwcyBBTEwgbWVkaWEgKGltYWdlcyArIHZpZGVvcykuXG4gIC8vIFdlIG11c3Qgc2tpcCBjYXJkcyB0aGF0IGNvbnRhaW4gPGltZz4gXHUyMDE0IHRob3NlIGFyZSBpbWFnZXMsIG5vdCB2aWRlb3MuXG4gIGNvbnN0IHZpZGVvQ2FyZHMgPSBjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKFxuICAgICdbZGF0YS10ZXN0aWQqPVwibWVkaWFcIl1bZGF0YS10eXBlPVwidmlkZW9cIl0sIFtkYXRhLW5vZGUtdHlwZT1cIm1lZGlhU2luZ2xlXCJdJ1xuICApO1xuICBmb3IgKGNvbnN0IGNhcmQgb2YgdmlkZW9DYXJkcykge1xuICAgIGNvbnN0IGlubmVyVmlkZW8gPSBjYXJkLnF1ZXJ5U2VsZWN0b3IoJ3ZpZGVvJyk7XG4gICAgaWYgKGlubmVyVmlkZW8pIGNvbnRpbnVlOyAvLyBhbHJlYWR5IGhhbmRsZWQgYWJvdmVcbiAgICAvLyBTa2lwIGltYWdlIG5vZGVzIFx1MjAxNCB0aGVzZSBhcmUgaGFuZGxlZCBieSBpbmxpbmVJbWFnZXNJbkNsb25lXG4gICAgaWYgKGNhcmQucXVlcnlTZWxlY3RvcignaW1nJykpIGNvbnRpbnVlO1xuICAgIGNvbnN0IHNyYyA9IGNhcmQucXVlcnlTZWxlY3RvcignW3NyY10nKT8uZ2V0QXR0cmlidXRlKCdzcmMnKTtcbiAgICBpZiAoIXNyYykgY29udGludWU7XG5cbiAgICB2aWRlb0lkeCsrO1xuICAgIGNvbnN0IG5hbWUgPSBjYXJkLmdldEF0dHJpYnV0ZSgnZGF0YS1tZWRpYS1uYW1lJykgfHxcbiAgICAgIGV4dHJhY3RGaWxlbmFtZUZyb21Vcmwoc3JjKSB8fFxuICAgICAgYHZpZGVvXyR7U3RyaW5nKHZpZGVvSWR4KS5wYWRTdGFydCgyLCAnMCcpfS5tcDRgO1xuICAgIGNvbnN0IGxvY2FsUGF0aCA9IGB2aWRlb3MvJHtuYW1lfWA7XG5cbiAgICBjb25zdCBuZXdWaWRlbyA9IGNsb25lLm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndmlkZW8nKTtcbiAgICBuZXdWaWRlby5zZXRBdHRyaWJ1dGUoJ2NvbnRyb2xzJywgJycpO1xuICAgIG5ld1ZpZGVvLnNldEF0dHJpYnV0ZSgncHJlbG9hZCcsICdtZXRhZGF0YScpO1xuICAgIG5ld1ZpZGVvLnNldEF0dHJpYnV0ZSgnc3JjJywgbG9jYWxQYXRoKTtcbiAgICBuZXdWaWRlby5zdHlsZS5jc3NUZXh0ID0gJ21heC13aWR0aDoxMDAlO2JvcmRlci1yYWRpdXM6NnB4Oyc7XG4gICAgY2FyZC5yZXBsYWNlV2l0aChuZXdWaWRlbyk7XG5cbiAgICBtZWRpYS5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKHVwZ3JhZGVBdGxhc3NpYW5NZWRpYVVybChzcmMpKSxcbiAgICAgIGxvY2FsUGF0aCxcbiAgICAgIGZpbGVuYW1lOiBuYW1lLFxuICAgICAgdHlwZTogJ3ZpZGVvJyxcbiAgICB9KTtcbiAgfVxuXG4gIHJldHVybiBtZWRpYTtcbn1cblxuLyoqXG4gKiBSZXBsYWNlIG5vbi1wcmV2aWV3YWJsZSBmaWxlIGxpbmtzIChQREZzLCB0ZXh0LCBkaWZmcywgZXRjLilcbiAqIHdpdGggbG9jYWwgcmVsYXRpdmUgcGF0aHMuIEFkZHMgdGhlbSB0byB0aGUgbWVkaWEgZG93bmxvYWQgbGlzdC5cbiAqL1xuZnVuY3Rpb24gcmVwbGFjZUZpbGVMaW5rc1dpdGhMb2NhbChjbG9uZSwgbWVkaWEpIHtcbiAgLy8gUHJldmlld2FibGUgaW4gYnJvd3NlcjogaW1hZ2VzIChhbHJlYWR5IGJhc2U2NCdkKSwgSFRNTFxuICBjb25zdCBwcmV2aWV3YWJsZUV4dCA9IC9cXC4ocG5nfGpwZ3xqcGVnfGdpZnxzdmd8d2VicHxodG1sfGh0bSkkL2k7XG4gIGxldCBmaWxlSWR4ID0gMDtcblxuICBjb25zdCBmaWxlTGlua3MgPSBjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKFxuICAgICdhW2hyZWYqPVwibWVkaWEtY2RuLmF0bGFzc2lhbi5jb21cIl0sIGFbaHJlZio9XCIvd2lraS9kb3dubG9hZC9cIl0sIGEuYXR0YWNobWVudC1saW5rLCBhW2RhdGEtYXR0YWNobWVudC1pZF0nXG4gICk7XG5cbiAgZm9yIChjb25zdCBsaW5rIG9mIGZpbGVMaW5rcykge1xuICAgIGNvbnN0IGhyZWYgPSBsaW5rLmdldEF0dHJpYnV0ZSgnaHJlZicpO1xuICAgIGlmICghaHJlZikgY29udGludWU7XG5cbiAgICAvLyBTa2lwIGltYWdlIGxpbmtzIChhbHJlYWR5IGlubGluZWQgYXMgYmFzZTY0KVxuICAgIGlmIChwcmV2aWV3YWJsZUV4dC50ZXN0KGhyZWYpKSBjb250aW51ZTtcbiAgICAvLyBTa2lwIGFuY2hvci1vbmx5IGxpbmtzXG4gICAgaWYgKGhyZWYuc3RhcnRzV2l0aCgnIycpKSBjb250aW51ZTtcblxuICAgIGZpbGVJZHgrKztcbiAgICBjb25zdCBuYW1lID0gbGluay5nZXRBdHRyaWJ1dGUoJ2Rvd25sb2FkJykgfHxcbiAgICAgIGxpbmsudGV4dENvbnRlbnQudHJpbSgpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWVGcm9tVXJsKGhyZWYpIHx8XG4gICAgICBgZmlsZV8ke1N0cmluZyhmaWxlSWR4KS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gICAgY29uc3QgbG9jYWxQYXRoID0gYGF0dGFjaG1lbnRzLyR7bmFtZX1gO1xuXG4gICAgLy8gVXBkYXRlIGhyZWYgdG8gbG9jYWwgcGF0aFxuICAgIGxpbmsuc2V0QXR0cmlidXRlKCdocmVmJywgbG9jYWxQYXRoKTtcbiAgICAvLyBBZGQgdmlzdWFsIGluZGljYXRvclxuICAgIGxpbmsuc2V0QXR0cmlidXRlKCd0aXRsZScsIGBMb2NhbCBmaWxlOiAke2xvY2FsUGF0aH1gKTtcblxuICAgIG1lZGlhLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXMoaHJlZiksXG4gICAgICBsb2NhbFBhdGgsXG4gICAgICBmaWxlbmFtZTogbmFtZSxcbiAgICAgIHR5cGU6ICdmaWxlJyxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIEFsc28gaGFuZGxlIGlubGluZSBmaWxlIGNhcmRzIChDb25mbHVlbmNlIG1lZGlhIGNhcmRzIGZvciBub24taW1hZ2UgZmlsZXMpXG4gIGNvbnN0IGlubGluZUNhcmRzID0gY2xvbmUucXVlcnlTZWxlY3RvckFsbChcbiAgICAnW2RhdGEtdGVzdGlkPVwibWVkaWEtaW5saW5lXCJdIGEsIFtkYXRhLXRlc3RpZD1cImlubGluZS1jYXJkLXJlc29sdmVkLXZpZXdcIl0gYSwgLmNvbmZsdWVuY2UtZW1iZWRkZWQtZmlsZSBhJ1xuICApO1xuICBmb3IgKGNvbnN0IGNhcmQgb2YgaW5saW5lQ2FyZHMpIHtcbiAgICBjb25zdCBocmVmID0gY2FyZC5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgICBpZiAoIWhyZWYgfHwgaHJlZi5zdGFydHNXaXRoKCcjJykgfHwgcHJldmlld2FibGVFeHQudGVzdChocmVmKSkgY29udGludWU7XG4gICAgaWYgKG1lZGlhLnNvbWUoKG0pID0+IG0udXJsID09PSBkZWNvZGVIdG1sRW50aXRpZXMoaHJlZikpKSBjb250aW51ZTsgLy8gYWxyZWFkeSBoYW5kbGVkXG5cbiAgICBmaWxlSWR4Kys7XG4gICAgY29uc3QgbmFtZSA9IGNhcmQudGV4dENvbnRlbnQudHJpbSgpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWVGcm9tVXJsKGhyZWYpIHx8XG4gICAgICBgZmlsZV8ke1N0cmluZyhmaWxlSWR4KS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gICAgY29uc3QgbG9jYWxQYXRoID0gYGF0dGFjaG1lbnRzLyR7bmFtZX1gO1xuXG4gICAgY2FyZC5zZXRBdHRyaWJ1dGUoJ2hyZWYnLCBsb2NhbFBhdGgpO1xuICAgIGNhcmQuc2V0QXR0cmlidXRlKCd0aXRsZScsIGBMb2NhbCBmaWxlOiAke2xvY2FsUGF0aH1gKTtcblxuICAgIG1lZGlhLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXMoaHJlZiksXG4gICAgICBsb2NhbFBhdGgsXG4gICAgICBmaWxlbmFtZTogbmFtZSxcbiAgICAgIHR5cGU6ICdmaWxlJyxcbiAgICB9KTtcbiAgfVxufVxuXG5mdW5jdGlvbiBleHRyYWN0RmlsZW5hbWVGcm9tVXJsKHVybCkge1xuICB0cnkge1xuICAgIGNvbnN0IHBhdGhuYW1lID0gbmV3IFVSTCh1cmwpLnBhdGhuYW1lO1xuICAgIGNvbnN0IHBhcnRzID0gcGF0aG5hbWUuc3BsaXQoJy8nKTtcbiAgICBjb25zdCBsYXN0ID0gcGFydHNbcGFydHMubGVuZ3RoIC0gMV07XG4gICAgcmV0dXJuIGxhc3QgJiYgbGFzdCAhPT0gJ2NkbicgPyBsYXN0IDogJyc7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiAnJztcbiAgfVxufVxuXG5mdW5jdGlvbiBkZWNvZGVIdG1sRW50aXRpZXMoc3RyKSB7XG4gIHJldHVybiBzdHIucmVwbGFjZSgvJmFtcDsvZywgJyYnKTtcbn1cblxuZnVuY3Rpb24gZXNjYXBlSHRtbChzdHIpIHtcbiAgY29uc3QgZGl2ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gIGRpdi50ZXh0Q29udGVudCA9IHN0cjtcbiAgcmV0dXJuIGRpdi5pbm5lckhUTUw7XG59XG5cbi8vIFx1MjUwMFx1MjUwMFx1MjUwMCBMaWdodGJveDogY2xpY2stdG8tem9vbSBmb3IgaW1hZ2VzIGluIGV4cG9ydGVkIEhUTUwgXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXG4vLyBTZWxmLWNvbnRhaW5lZCBDU1MgKyBIVE1MICsgSlMgaW5qZWN0ZWQgaW50byB0aGUgZXhwb3J0ZWQgZmlsZS5cbi8vIE5vIGV4dGVybmFsIGRlcGVuZGVuY2llcy4gS2V5Ym9hcmQgYWNjZXNzaWJsZSAoRXNjIHRvIGNsb3NlKS5cblxuY29uc3QgTElHSFRCT1hfU1RZTEVTID0gYFxuLyogXHUyNTAwXHUyNTAwIEltYWdlIExpZ2h0Ym94IFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMCAqL1xuYm9keSBpbWcge1xuICBjdXJzb3I6IHpvb20taW47XG4gIHRyYW5zaXRpb246IG9wYWNpdHkgMC4xNXM7XG59XG5ib2R5IGltZzpob3ZlciB7XG4gIG9wYWNpdHk6IDAuODU7XG59XG4ud20tbGlnaHRib3gtb3ZlcmxheSB7XG4gIGRpc3BsYXk6IG5vbmU7XG4gIHBvc2l0aW9uOiBmaXhlZDtcbiAgaW5zZXQ6IDA7XG4gIHotaW5kZXg6IDk5OTk5OTtcbiAgYmFja2dyb3VuZDogcmdiYSgwLCAwLCAwLCAwLjgyKTtcbiAgYmFja2Ryb3AtZmlsdGVyOiBibHVyKDRweCk7XG4gIC13ZWJraXQtYmFja2Ryb3AtZmlsdGVyOiBibHVyKDRweCk7XG4gIGp1c3RpZnktY29udGVudDogY2VudGVyO1xuICBhbGlnbi1pdGVtczogY2VudGVyO1xuICBjdXJzb3I6IHpvb20tb3V0O1xuICBhbmltYXRpb246IHdtLWxiLWZhZGVpbiAwLjJzIGVhc2U7XG59XG4ud20tbGlnaHRib3gtb3ZlcmxheS5hY3RpdmUge1xuICBkaXNwbGF5OiBmbGV4O1xufVxuLndtLWxpZ2h0Ym94LW92ZXJsYXkgaW1nIHtcbiAgbWF4LXdpZHRoOiA5MnZ3O1xuICBtYXgtaGVpZ2h0OiA5MHZoO1xuICBvYmplY3QtZml0OiBjb250YWluO1xuICBib3JkZXItcmFkaXVzOiA2cHg7XG4gIGJveC1zaGFkb3c6IDAgOHB4IDMycHggcmdiYSgwLDAsMCwwLjUpO1xuICBjdXJzb3I6IGRlZmF1bHQ7XG4gIGFuaW1hdGlvbjogd20tbGItem9vbWluIDAuMjVzIGVhc2U7XG59XG4ud20tbGlnaHRib3gtY2xvc2Uge1xuICBwb3NpdGlvbjogZml4ZWQ7XG4gIHRvcDogMTZweDtcbiAgcmlnaHQ6IDIwcHg7XG4gIHdpZHRoOiAzNnB4O1xuICBoZWlnaHQ6IDM2cHg7XG4gIGJvcmRlci1yYWRpdXM6IDUwJTtcbiAgYm9yZGVyOiBub25lO1xuICBiYWNrZ3JvdW5kOiByZ2JhKDI1NSwyNTUsMjU1LDAuMTUpO1xuICBjb2xvcjogd2hpdGU7XG4gIGZvbnQtc2l6ZTogMjBweDtcbiAgY3Vyc29yOiBwb2ludGVyO1xuICBkaXNwbGF5OiBmbGV4O1xuICBhbGlnbi1pdGVtczogY2VudGVyO1xuICBqdXN0aWZ5LWNvbnRlbnQ6IGNlbnRlcjtcbiAgdHJhbnNpdGlvbjogYmFja2dyb3VuZCAwLjE1cztcbiAgei1pbmRleDogMTAwMDAwMDtcbn1cbi53bS1saWdodGJveC1jbG9zZTpob3ZlciB7XG4gIGJhY2tncm91bmQ6IHJnYmEoMjU1LDI1NSwyNTUsMC4zKTtcbn1cbi53bS1saWdodGJveC1pbmZvIHtcbiAgcG9zaXRpb246IGZpeGVkO1xuICBib3R0b206IDE2cHg7XG4gIGxlZnQ6IDUwJTtcbiAgdHJhbnNmb3JtOiB0cmFuc2xhdGVYKC01MCUpO1xuICBjb2xvcjogcmdiYSgyNTUsMjU1LDI1NSwwLjcpO1xuICBmb250LXNpemU6IDEycHg7XG4gIGZvbnQtZmFtaWx5OiAtYXBwbGUtc3lzdGVtLCBCbGlua01hY1N5c3RlbUZvbnQsIHNhbnMtc2VyaWY7XG4gIGJhY2tncm91bmQ6IHJnYmEoMCwwLDAsMC41KTtcbiAgcGFkZGluZzogNHB4IDEycHg7XG4gIGJvcmRlci1yYWRpdXM6IDRweDtcbiAgcG9pbnRlci1ldmVudHM6IG5vbmU7XG59XG5Aa2V5ZnJhbWVzIHdtLWxiLWZhZGVpbiB7XG4gIGZyb20geyBvcGFjaXR5OiAwOyB9XG4gIHRvIHsgb3BhY2l0eTogMTsgfVxufVxuQGtleWZyYW1lcyB3bS1sYi16b29taW4ge1xuICBmcm9tIHsgdHJhbnNmb3JtOiBzY2FsZSgwLjg1KTsgb3BhY2l0eTogMDsgfVxuICB0byB7IHRyYW5zZm9ybTogc2NhbGUoMSk7IG9wYWNpdHk6IDE7IH1cbn1cbmA7XG5cbmNvbnN0IExJR0hUQk9YX0hUTUwgPSBgXG48ZGl2IGNsYXNzPVwid20tbGlnaHRib3gtb3ZlcmxheVwiIGlkPVwid21MaWdodGJveFwiPlxuICA8YnV0dG9uIGNsYXNzPVwid20tbGlnaHRib3gtY2xvc2VcIiBpZD1cIndtTGlnaHRib3hDbG9zZVwiIHRpdGxlPVwiQ2xvc2UgKEVzYylcIj4mdGltZXM7PC9idXR0b24+XG4gIDxpbWcgaWQ9XCJ3bUxpZ2h0Ym94SW1nXCIgc3JjPVwiXCIgYWx0PVwiXCI+XG4gIDxkaXYgY2xhc3M9XCJ3bS1saWdodGJveC1pbmZvXCIgaWQ9XCJ3bUxpZ2h0Ym94SW5mb1wiPjwvZGl2PlxuPC9kaXY+XG5gO1xuXG5jb25zdCBMSUdIVEJPWF9TQ1JJUFQgPSBgXG48c2NyaXB0PlxuKGZ1bmN0aW9uKCkge1xuICB2YXIgb3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3bUxpZ2h0Ym94Jyk7XG4gIHZhciBsYkltZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3bUxpZ2h0Ym94SW1nJyk7XG4gIHZhciBsYkluZm8gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd21MaWdodGJveEluZm8nKTtcbiAgdmFyIGNsb3NlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3dtTGlnaHRib3hDbG9zZScpO1xuICBpZiAoIW92ZXJsYXkpIHJldHVybjtcblxuICAvLyBDbGljayBhbnkgaW1hZ2UgdG8gb3BlbiBsaWdodGJveFxuICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGZ1bmN0aW9uKGUpIHtcbiAgICB2YXIgaW1nID0gZS50YXJnZXQuY2xvc2VzdCgnaW1nJyk7XG4gICAgaWYgKCFpbWcgfHwgaW1nLmlkID09PSAnd21MaWdodGJveEltZycpIHJldHVybjtcbiAgICBpZiAob3ZlcmxheS5jbGFzc0xpc3QuY29udGFpbnMoJ2FjdGl2ZScpKSByZXR1cm47XG5cbiAgICB2YXIgc3JjID0gaW1nLnNyYztcbiAgICB2YXIgYWx0ID0gaW1nLmFsdCB8fCBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXRlc3QtbWVkaWEtbmFtZScpIHx8ICcnO1xuICAgIHZhciBuYXRXID0gaW1nLm5hdHVyYWxXaWR0aDtcbiAgICB2YXIgbmF0SCA9IGltZy5uYXR1cmFsSGVpZ2h0O1xuXG4gICAgbGJJbWcuc3JjID0gc3JjO1xuICAgIGxiSW1nLmFsdCA9IGFsdDtcbiAgICBsYkluZm8udGV4dENvbnRlbnQgPSBhbHQgKyAobmF0VyA/ICcgKCcgKyBuYXRXICsgJyB4ICcgKyBuYXRIICsgJyknIDogJycpO1xuICAgIG92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnYWN0aXZlJyk7XG4gICAgZG9jdW1lbnQuYm9keS5zdHlsZS5vdmVyZmxvdyA9ICdoaWRkZW4nO1xuICB9KTtcblxuICAvLyBDbG9zZSBvbiBvdmVybGF5IGNsaWNrXG4gIG92ZXJsYXkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKSB7XG4gICAgaWYgKGUudGFyZ2V0ID09PSBsYkltZykgcmV0dXJuOyAvLyBkb24ndCBjbG9zZSB3aGVuIGNsaWNraW5nIHRoZSB6b29tZWQgaW1hZ2VcbiAgICBjbG9zZUxpZ2h0Ym94KCk7XG4gIH0pO1xuXG4gIC8vIENsb3NlIGJ1dHRvblxuICBjbG9zZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGNsb3NlTGlnaHRib3gpO1xuXG4gIC8vIEVzYyBrZXlcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIGZ1bmN0aW9uKGUpIHtcbiAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnICYmIG92ZXJsYXkuY2xhc3NMaXN0LmNvbnRhaW5zKCdhY3RpdmUnKSkge1xuICAgICAgY2xvc2VMaWdodGJveCgpO1xuICAgIH1cbiAgfSk7XG5cbiAgZnVuY3Rpb24gY2xvc2VMaWdodGJveCgpIHtcbiAgICBvdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpO1xuICAgIGRvY3VtZW50LmJvZHkuc3R5bGUub3ZlcmZsb3cgPSAnJztcbiAgICBsYkltZy5zcmMgPSAnJztcbiAgfVxufSkoKTtcbjxcXC9zY3JpcHQ+XG5gO1xuIiwgImZ1bmN0aW9uIGV4dGVuZChkZXN0aW5hdGlvbikge1xuICBmb3IgKHZhciBpID0gMTsgaSA8IGFyZ3VtZW50cy5sZW5ndGg7IGkrKykge1xuICAgIHZhciBzb3VyY2UgPSBhcmd1bWVudHNbaV07XG4gICAgZm9yICh2YXIga2V5IGluIHNvdXJjZSkge1xuICAgICAgaWYgKE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChzb3VyY2UsIGtleSkpIGRlc3RpbmF0aW9uW2tleV0gPSBzb3VyY2Vba2V5XTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGRlc3RpbmF0aW9uO1xufVxuZnVuY3Rpb24gcmVwZWF0KGNoYXJhY3RlciwgY291bnQpIHtcbiAgcmV0dXJuIEFycmF5KGNvdW50ICsgMSkuam9pbihjaGFyYWN0ZXIpO1xufVxuZnVuY3Rpb24gdHJpbUxlYWRpbmdOZXdsaW5lcyhzdHJpbmcpIHtcbiAgcmV0dXJuIHN0cmluZy5yZXBsYWNlKC9eXFxuKi8sICcnKTtcbn1cbmZ1bmN0aW9uIHRyaW1UcmFpbGluZ05ld2xpbmVzKHN0cmluZykge1xuICAvLyBhdm9pZCBtYXRjaC1hdC1lbmQgcmVnZXhwIGJvdHRsZW5lY2ssIHNlZSAjMzcwXG4gIHZhciBpbmRleEVuZCA9IHN0cmluZy5sZW5ndGg7XG4gIHdoaWxlIChpbmRleEVuZCA+IDAgJiYgc3RyaW5nW2luZGV4RW5kIC0gMV0gPT09ICdcXG4nKSBpbmRleEVuZC0tO1xuICByZXR1cm4gc3RyaW5nLnN1YnN0cmluZygwLCBpbmRleEVuZCk7XG59XG5mdW5jdGlvbiB0cmltTmV3bGluZXMoc3RyaW5nKSB7XG4gIHJldHVybiB0cmltVHJhaWxpbmdOZXdsaW5lcyh0cmltTGVhZGluZ05ld2xpbmVzKHN0cmluZykpO1xufVxudmFyIGJsb2NrRWxlbWVudHMgPSBbJ0FERFJFU1MnLCAnQVJUSUNMRScsICdBU0lERScsICdBVURJTycsICdCTE9DS1FVT1RFJywgJ0JPRFknLCAnQ0FOVkFTJywgJ0NFTlRFUicsICdERCcsICdESVInLCAnRElWJywgJ0RMJywgJ0RUJywgJ0ZJRUxEU0VUJywgJ0ZJR0NBUFRJT04nLCAnRklHVVJFJywgJ0ZPT1RFUicsICdGT1JNJywgJ0ZSQU1FU0VUJywgJ0gxJywgJ0gyJywgJ0gzJywgJ0g0JywgJ0g1JywgJ0g2JywgJ0hFQURFUicsICdIR1JPVVAnLCAnSFInLCAnSFRNTCcsICdJU0lOREVYJywgJ0xJJywgJ01BSU4nLCAnTUVOVScsICdOQVYnLCAnTk9GUkFNRVMnLCAnTk9TQ1JJUFQnLCAnT0wnLCAnT1VUUFVUJywgJ1AnLCAnUFJFJywgJ1NFQ1RJT04nLCAnVEFCTEUnLCAnVEJPRFknLCAnVEQnLCAnVEZPT1QnLCAnVEgnLCAnVEhFQUQnLCAnVFInLCAnVUwnXTtcbmZ1bmN0aW9uIGlzQmxvY2sobm9kZSkge1xuICByZXR1cm4gaXMobm9kZSwgYmxvY2tFbGVtZW50cyk7XG59XG52YXIgdm9pZEVsZW1lbnRzID0gWydBUkVBJywgJ0JBU0UnLCAnQlInLCAnQ09MJywgJ0NPTU1BTkQnLCAnRU1CRUQnLCAnSFInLCAnSU1HJywgJ0lOUFVUJywgJ0tFWUdFTicsICdMSU5LJywgJ01FVEEnLCAnUEFSQU0nLCAnU09VUkNFJywgJ1RSQUNLJywgJ1dCUiddO1xuZnVuY3Rpb24gaXNWb2lkKG5vZGUpIHtcbiAgcmV0dXJuIGlzKG5vZGUsIHZvaWRFbGVtZW50cyk7XG59XG5mdW5jdGlvbiBoYXNWb2lkKG5vZGUpIHtcbiAgcmV0dXJuIGhhcyhub2RlLCB2b2lkRWxlbWVudHMpO1xufVxudmFyIG1lYW5pbmdmdWxXaGVuQmxhbmtFbGVtZW50cyA9IFsnQScsICdUQUJMRScsICdUSEVBRCcsICdUQk9EWScsICdURk9PVCcsICdUSCcsICdURCcsICdJRlJBTUUnLCAnU0NSSVBUJywgJ0FVRElPJywgJ1ZJREVPJ107XG5mdW5jdGlvbiBpc01lYW5pbmdmdWxXaGVuQmxhbmsobm9kZSkge1xuICByZXR1cm4gaXMobm9kZSwgbWVhbmluZ2Z1bFdoZW5CbGFua0VsZW1lbnRzKTtcbn1cbmZ1bmN0aW9uIGhhc01lYW5pbmdmdWxXaGVuQmxhbmsobm9kZSkge1xuICByZXR1cm4gaGFzKG5vZGUsIG1lYW5pbmdmdWxXaGVuQmxhbmtFbGVtZW50cyk7XG59XG5mdW5jdGlvbiBpcyhub2RlLCB0YWdOYW1lcykge1xuICByZXR1cm4gdGFnTmFtZXMuaW5kZXhPZihub2RlLm5vZGVOYW1lKSA+PSAwO1xufVxuZnVuY3Rpb24gaGFzKG5vZGUsIHRhZ05hbWVzKSB7XG4gIHJldHVybiBub2RlLmdldEVsZW1lbnRzQnlUYWdOYW1lICYmIHRhZ05hbWVzLnNvbWUoZnVuY3Rpb24gKHRhZ05hbWUpIHtcbiAgICByZXR1cm4gbm9kZS5nZXRFbGVtZW50c0J5VGFnTmFtZSh0YWdOYW1lKS5sZW5ndGg7XG4gIH0pO1xufVxudmFyIG1hcmtkb3duRXNjYXBlcyA9IFtbL1xcXFwvZywgJ1xcXFxcXFxcJ10sIFsvXFwqL2csICdcXFxcKiddLCBbL14tL2csICdcXFxcLSddLCBbL15cXCsgL2csICdcXFxcKyAnXSwgWy9eKD0rKS9nLCAnXFxcXCQxJ10sIFsvXigjezEsNn0pIC9nLCAnXFxcXCQxICddLCBbL2AvZywgJ1xcXFxgJ10sIFsvXn5+fi9nLCAnXFxcXH5+fiddLCBbL1xcWy9nLCAnXFxcXFsnXSwgWy9cXF0vZywgJ1xcXFxdJ10sIFsvXj4vZywgJ1xcXFw+J10sIFsvXy9nLCAnXFxcXF8nXSwgWy9eKFxcZCspXFwuIC9nLCAnJDFcXFxcLiAnXV07XG5mdW5jdGlvbiBlc2NhcGVNYXJrZG93bihzdHJpbmcpIHtcbiAgcmV0dXJuIG1hcmtkb3duRXNjYXBlcy5yZWR1Y2UoZnVuY3Rpb24gKGFjY3VtdWxhdG9yLCBlc2NhcGUpIHtcbiAgICByZXR1cm4gYWNjdW11bGF0b3IucmVwbGFjZShlc2NhcGVbMF0sIGVzY2FwZVsxXSk7XG4gIH0sIHN0cmluZyk7XG59XG5cbnZhciBydWxlcyA9IHt9O1xucnVsZXMucGFyYWdyYXBoID0ge1xuICBmaWx0ZXI6ICdwJyxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50KSB7XG4gICAgcmV0dXJuICdcXG5cXG4nICsgY29udGVudCArICdcXG5cXG4nO1xuICB9XG59O1xucnVsZXMubGluZUJyZWFrID0ge1xuICBmaWx0ZXI6ICdicicsXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHJldHVybiBvcHRpb25zLmJyICsgJ1xcbic7XG4gIH1cbn07XG5ydWxlcy5oZWFkaW5nID0ge1xuICBmaWx0ZXI6IFsnaDEnLCAnaDInLCAnaDMnLCAnaDQnLCAnaDUnLCAnaDYnXSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgdmFyIGhMZXZlbCA9IE51bWJlcihub2RlLm5vZGVOYW1lLmNoYXJBdCgxKSk7XG4gICAgaWYgKG9wdGlvbnMuaGVhZGluZ1N0eWxlID09PSAnc2V0ZXh0JyAmJiBoTGV2ZWwgPCAzKSB7XG4gICAgICB2YXIgdW5kZXJsaW5lID0gcmVwZWF0KGhMZXZlbCA9PT0gMSA/ICc9JyA6ICctJywgY29udGVudC5sZW5ndGgpO1xuICAgICAgcmV0dXJuICdcXG5cXG4nICsgY29udGVudCArICdcXG4nICsgdW5kZXJsaW5lICsgJ1xcblxcbic7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybiAnXFxuXFxuJyArIHJlcGVhdCgnIycsIGhMZXZlbCkgKyAnICcgKyBjb250ZW50ICsgJ1xcblxcbic7XG4gICAgfVxuICB9XG59O1xucnVsZXMuYmxvY2txdW90ZSA9IHtcbiAgZmlsdGVyOiAnYmxvY2txdW90ZScsXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCkge1xuICAgIGNvbnRlbnQgPSB0cmltTmV3bGluZXMoY29udGVudCkucmVwbGFjZSgvXi9nbSwgJz4gJyk7XG4gICAgcmV0dXJuICdcXG5cXG4nICsgY29udGVudCArICdcXG5cXG4nO1xuICB9XG59O1xucnVsZXMubGlzdCA9IHtcbiAgZmlsdGVyOiBbJ3VsJywgJ29sJ10sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgIHZhciBwYXJlbnQgPSBub2RlLnBhcmVudE5vZGU7XG4gICAgaWYgKHBhcmVudC5ub2RlTmFtZSA9PT0gJ0xJJyAmJiBwYXJlbnQubGFzdEVsZW1lbnRDaGlsZCA9PT0gbm9kZSkge1xuICAgICAgcmV0dXJuICdcXG4nICsgY29udGVudDtcbiAgICB9IGVsc2Uge1xuICAgICAgcmV0dXJuICdcXG5cXG4nICsgY29udGVudCArICdcXG5cXG4nO1xuICAgIH1cbiAgfVxufTtcbnJ1bGVzLmxpc3RJdGVtID0ge1xuICBmaWx0ZXI6ICdsaScsXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHZhciBwcmVmaXggPSBvcHRpb25zLmJ1bGxldExpc3RNYXJrZXIgKyAnICAgJztcbiAgICB2YXIgcGFyZW50ID0gbm9kZS5wYXJlbnROb2RlO1xuICAgIGlmIChwYXJlbnQubm9kZU5hbWUgPT09ICdPTCcpIHtcbiAgICAgIHZhciBzdGFydCA9IHBhcmVudC5nZXRBdHRyaWJ1dGUoJ3N0YXJ0Jyk7XG4gICAgICB2YXIgaW5kZXggPSBBcnJheS5wcm90b3R5cGUuaW5kZXhPZi5jYWxsKHBhcmVudC5jaGlsZHJlbiwgbm9kZSk7XG4gICAgICBwcmVmaXggPSAoc3RhcnQgPyBOdW1iZXIoc3RhcnQpICsgaW5kZXggOiBpbmRleCArIDEpICsgJy4gICc7XG4gICAgfVxuICAgIHZhciBpc1BhcmFncmFwaCA9IC9cXG4kLy50ZXN0KGNvbnRlbnQpO1xuICAgIGNvbnRlbnQgPSB0cmltTmV3bGluZXMoY29udGVudCkgKyAoaXNQYXJhZ3JhcGggPyAnXFxuJyA6ICcnKTtcbiAgICBjb250ZW50ID0gY29udGVudC5yZXBsYWNlKC9cXG4vZ20sICdcXG4nICsgJyAnLnJlcGVhdChwcmVmaXgubGVuZ3RoKSk7IC8vIGluZGVudFxuICAgIHJldHVybiBwcmVmaXggKyBjb250ZW50ICsgKG5vZGUubmV4dFNpYmxpbmcgPyAnXFxuJyA6ICcnKTtcbiAgfVxufTtcbnJ1bGVzLmluZGVudGVkQ29kZUJsb2NrID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuIG9wdGlvbnMuY29kZUJsb2NrU3R5bGUgPT09ICdpbmRlbnRlZCcgJiYgbm9kZS5ub2RlTmFtZSA9PT0gJ1BSRScgJiYgbm9kZS5maXJzdENoaWxkICYmIG5vZGUuZmlyc3RDaGlsZC5ub2RlTmFtZSA9PT0gJ0NPREUnO1xuICB9LFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gJ1xcblxcbiAgICAnICsgbm9kZS5maXJzdENoaWxkLnRleHRDb250ZW50LnJlcGxhY2UoL1xcbi9nLCAnXFxuICAgICcpICsgJ1xcblxcbic7XG4gIH1cbn07XG5ydWxlcy5mZW5jZWRDb2RlQmxvY2sgPSB7XG4gIGZpbHRlcjogZnVuY3Rpb24gKG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gb3B0aW9ucy5jb2RlQmxvY2tTdHlsZSA9PT0gJ2ZlbmNlZCcgJiYgbm9kZS5ub2RlTmFtZSA9PT0gJ1BSRScgJiYgbm9kZS5maXJzdENoaWxkICYmIG5vZGUuZmlyc3RDaGlsZC5ub2RlTmFtZSA9PT0gJ0NPREUnO1xuICB9LFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICB2YXIgY2xhc3NOYW1lID0gbm9kZS5maXJzdENoaWxkLmdldEF0dHJpYnV0ZSgnY2xhc3MnKSB8fCAnJztcbiAgICB2YXIgbGFuZ3VhZ2UgPSAoY2xhc3NOYW1lLm1hdGNoKC9sYW5ndWFnZS0oXFxTKykvKSB8fCBbbnVsbCwgJyddKVsxXTtcbiAgICB2YXIgY29kZSA9IG5vZGUuZmlyc3RDaGlsZC50ZXh0Q29udGVudDtcbiAgICB2YXIgZmVuY2VDaGFyID0gb3B0aW9ucy5mZW5jZS5jaGFyQXQoMCk7XG4gICAgdmFyIGZlbmNlU2l6ZSA9IDM7XG4gICAgdmFyIGZlbmNlSW5Db2RlUmVnZXggPSBuZXcgUmVnRXhwKCdeJyArIGZlbmNlQ2hhciArICd7Myx9JywgJ2dtJyk7XG4gICAgdmFyIG1hdGNoO1xuICAgIHdoaWxlIChtYXRjaCA9IGZlbmNlSW5Db2RlUmVnZXguZXhlYyhjb2RlKSkge1xuICAgICAgaWYgKG1hdGNoWzBdLmxlbmd0aCA+PSBmZW5jZVNpemUpIHtcbiAgICAgICAgZmVuY2VTaXplID0gbWF0Y2hbMF0ubGVuZ3RoICsgMTtcbiAgICAgIH1cbiAgICB9XG4gICAgdmFyIGZlbmNlID0gcmVwZWF0KGZlbmNlQ2hhciwgZmVuY2VTaXplKTtcbiAgICByZXR1cm4gJ1xcblxcbicgKyBmZW5jZSArIGxhbmd1YWdlICsgJ1xcbicgKyBjb2RlLnJlcGxhY2UoL1xcbiQvLCAnJykgKyAnXFxuJyArIGZlbmNlICsgJ1xcblxcbic7XG4gIH1cbn07XG5ydWxlcy5ob3Jpem9udGFsUnVsZSA9IHtcbiAgZmlsdGVyOiAnaHInLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gJ1xcblxcbicgKyBvcHRpb25zLmhyICsgJ1xcblxcbic7XG4gIH1cbn07XG5ydWxlcy5pbmxpbmVMaW5rID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuIG9wdGlvbnMubGlua1N0eWxlID09PSAnaW5saW5lZCcgJiYgbm9kZS5ub2RlTmFtZSA9PT0gJ0EnICYmIG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJyk7XG4gIH0sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgIHZhciBocmVmID0gZXNjYXBlTGlua0Rlc3RpbmF0aW9uKG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJykpO1xuICAgIHZhciB0aXRsZSA9IGVzY2FwZUxpbmtUaXRsZShjbGVhbkF0dHJpYnV0ZShub2RlLmdldEF0dHJpYnV0ZSgndGl0bGUnKSkpO1xuICAgIHZhciB0aXRsZVBhcnQgPSB0aXRsZSA/ICcgXCInICsgdGl0bGUgKyAnXCInIDogJyc7XG4gICAgcmV0dXJuICdbJyArIGNvbnRlbnQgKyAnXSgnICsgaHJlZiArIHRpdGxlUGFydCArICcpJztcbiAgfVxufTtcbnJ1bGVzLnJlZmVyZW5jZUxpbmsgPSB7XG4gIGZpbHRlcjogZnVuY3Rpb24gKG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gb3B0aW9ucy5saW5rU3R5bGUgPT09ICdyZWZlcmVuY2VkJyAmJiBub2RlLm5vZGVOYW1lID09PSAnQScgJiYgbm9kZS5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgfSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgdmFyIGhyZWYgPSBlc2NhcGVMaW5rRGVzdGluYXRpb24obm9kZS5nZXRBdHRyaWJ1dGUoJ2hyZWYnKSk7XG4gICAgdmFyIHRpdGxlID0gY2xlYW5BdHRyaWJ1dGUobm9kZS5nZXRBdHRyaWJ1dGUoJ3RpdGxlJykpO1xuICAgIGlmICh0aXRsZSkgdGl0bGUgPSAnIFwiJyArIGVzY2FwZUxpbmtUaXRsZSh0aXRsZSkgKyAnXCInO1xuICAgIHZhciByZXBsYWNlbWVudDtcbiAgICB2YXIgcmVmZXJlbmNlO1xuICAgIHN3aXRjaCAob3B0aW9ucy5saW5rUmVmZXJlbmNlU3R5bGUpIHtcbiAgICAgIGNhc2UgJ2NvbGxhcHNlZCc6XG4gICAgICAgIHJlcGxhY2VtZW50ID0gJ1snICsgY29udGVudCArICddW10nO1xuICAgICAgICByZWZlcmVuY2UgPSAnWycgKyBjb250ZW50ICsgJ106ICcgKyBocmVmICsgdGl0bGU7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnc2hvcnRjdXQnOlxuICAgICAgICByZXBsYWNlbWVudCA9ICdbJyArIGNvbnRlbnQgKyAnXSc7XG4gICAgICAgIHJlZmVyZW5jZSA9ICdbJyArIGNvbnRlbnQgKyAnXTogJyArIGhyZWYgKyB0aXRsZTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB2YXIgaWQgPSB0aGlzLnJlZmVyZW5jZXMubGVuZ3RoICsgMTtcbiAgICAgICAgcmVwbGFjZW1lbnQgPSAnWycgKyBjb250ZW50ICsgJ11bJyArIGlkICsgJ10nO1xuICAgICAgICByZWZlcmVuY2UgPSAnWycgKyBpZCArICddOiAnICsgaHJlZiArIHRpdGxlO1xuICAgIH1cbiAgICB0aGlzLnJlZmVyZW5jZXMucHVzaChyZWZlcmVuY2UpO1xuICAgIHJldHVybiByZXBsYWNlbWVudDtcbiAgfSxcbiAgcmVmZXJlbmNlczogW10sXG4gIGFwcGVuZDogZnVuY3Rpb24gKG9wdGlvbnMpIHtcbiAgICB2YXIgcmVmZXJlbmNlcyA9ICcnO1xuICAgIGlmICh0aGlzLnJlZmVyZW5jZXMubGVuZ3RoKSB7XG4gICAgICByZWZlcmVuY2VzID0gJ1xcblxcbicgKyB0aGlzLnJlZmVyZW5jZXMuam9pbignXFxuJykgKyAnXFxuXFxuJztcbiAgICAgIHRoaXMucmVmZXJlbmNlcyA9IFtdOyAvLyBSZXNldCByZWZlcmVuY2VzXG4gICAgfVxuICAgIHJldHVybiByZWZlcmVuY2VzO1xuICB9XG59O1xucnVsZXMuZW1waGFzaXMgPSB7XG4gIGZpbHRlcjogWydlbScsICdpJ10sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIGlmICghY29udGVudC50cmltKCkpIHJldHVybiAnJztcbiAgICByZXR1cm4gb3B0aW9ucy5lbURlbGltaXRlciArIGNvbnRlbnQgKyBvcHRpb25zLmVtRGVsaW1pdGVyO1xuICB9XG59O1xucnVsZXMuc3Ryb25nID0ge1xuICBmaWx0ZXI6IFsnc3Ryb25nJywgJ2InXSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgaWYgKCFjb250ZW50LnRyaW0oKSkgcmV0dXJuICcnO1xuICAgIHJldHVybiBvcHRpb25zLnN0cm9uZ0RlbGltaXRlciArIGNvbnRlbnQgKyBvcHRpb25zLnN0cm9uZ0RlbGltaXRlcjtcbiAgfVxufTtcbnJ1bGVzLmNvZGUgPSB7XG4gIGZpbHRlcjogZnVuY3Rpb24gKG5vZGUpIHtcbiAgICB2YXIgaGFzU2libGluZ3MgPSBub2RlLnByZXZpb3VzU2libGluZyB8fCBub2RlLm5leHRTaWJsaW5nO1xuICAgIHZhciBpc0NvZGVCbG9jayA9IG5vZGUucGFyZW50Tm9kZS5ub2RlTmFtZSA9PT0gJ1BSRScgJiYgIWhhc1NpYmxpbmdzO1xuICAgIHJldHVybiBub2RlLm5vZGVOYW1lID09PSAnQ09ERScgJiYgIWlzQ29kZUJsb2NrO1xuICB9LFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQpIHtcbiAgICBpZiAoIWNvbnRlbnQpIHJldHVybiAnJztcbiAgICBjb250ZW50ID0gY29udGVudC5yZXBsYWNlKC9cXHI/XFxufFxcci9nLCAnICcpO1xuICAgIHZhciBleHRyYVNwYWNlID0gL15gfF4gLio/W14gXS4qICR8YCQvLnRlc3QoY29udGVudCkgPyAnICcgOiAnJztcbiAgICB2YXIgZGVsaW1pdGVyID0gJ2AnO1xuICAgIHZhciBtYXRjaGVzID0gY29udGVudC5tYXRjaCgvYCsvZ20pIHx8IFtdO1xuICAgIHdoaWxlIChtYXRjaGVzLmluZGV4T2YoZGVsaW1pdGVyKSAhPT0gLTEpIGRlbGltaXRlciA9IGRlbGltaXRlciArICdgJztcbiAgICByZXR1cm4gZGVsaW1pdGVyICsgZXh0cmFTcGFjZSArIGNvbnRlbnQgKyBleHRyYVNwYWNlICsgZGVsaW1pdGVyO1xuICB9XG59O1xucnVsZXMuaW1hZ2UgPSB7XG4gIGZpbHRlcjogJ2ltZycsXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgIHZhciBhbHQgPSBlc2NhcGVNYXJrZG93bihjbGVhbkF0dHJpYnV0ZShub2RlLmdldEF0dHJpYnV0ZSgnYWx0JykpKTtcbiAgICB2YXIgc3JjID0gZXNjYXBlTGlua0Rlc3RpbmF0aW9uKG5vZGUuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCAnJyk7XG4gICAgdmFyIHRpdGxlID0gY2xlYW5BdHRyaWJ1dGUobm9kZS5nZXRBdHRyaWJ1dGUoJ3RpdGxlJykpO1xuICAgIHZhciB0aXRsZVBhcnQgPSB0aXRsZSA/ICcgXCInICsgZXNjYXBlTGlua1RpdGxlKHRpdGxlKSArICdcIicgOiAnJztcbiAgICByZXR1cm4gc3JjID8gJyFbJyArIGFsdCArICddJyArICcoJyArIHNyYyArIHRpdGxlUGFydCArICcpJyA6ICcnO1xuICB9XG59O1xuZnVuY3Rpb24gY2xlYW5BdHRyaWJ1dGUoYXR0cmlidXRlKSB7XG4gIHJldHVybiBhdHRyaWJ1dGUgPyBhdHRyaWJ1dGUucmVwbGFjZSgvKFxcbitcXHMqKSsvZywgJ1xcbicpIDogJyc7XG59XG5mdW5jdGlvbiBlc2NhcGVMaW5rRGVzdGluYXRpb24oZGVzdGluYXRpb24pIHtcbiAgdmFyIGVzY2FwZWQgPSBkZXN0aW5hdGlvbi5yZXBsYWNlKC8oWzw+KCldKS9nLCAnXFxcXCQxJyk7XG4gIHJldHVybiBlc2NhcGVkLmluZGV4T2YoJyAnKSA+PSAwID8gJzwnICsgZXNjYXBlZCArICc+JyA6IGVzY2FwZWQ7XG59XG5mdW5jdGlvbiBlc2NhcGVMaW5rVGl0bGUodGl0bGUpIHtcbiAgcmV0dXJuIHRpdGxlLnJlcGxhY2UoL1wiL2csICdcXFxcXCInKTtcbn1cblxuLyoqXG4gKiBNYW5hZ2VzIGEgY29sbGVjdGlvbiBvZiBydWxlcyB1c2VkIHRvIGNvbnZlcnQgSFRNTCB0byBNYXJrZG93blxuICovXG5cbmZ1bmN0aW9uIFJ1bGVzKG9wdGlvbnMpIHtcbiAgdGhpcy5vcHRpb25zID0gb3B0aW9ucztcbiAgdGhpcy5fa2VlcCA9IFtdO1xuICB0aGlzLl9yZW1vdmUgPSBbXTtcbiAgdGhpcy5ibGFua1J1bGUgPSB7XG4gICAgcmVwbGFjZW1lbnQ6IG9wdGlvbnMuYmxhbmtSZXBsYWNlbWVudFxuICB9O1xuICB0aGlzLmtlZXBSZXBsYWNlbWVudCA9IG9wdGlvbnMua2VlcFJlcGxhY2VtZW50O1xuICB0aGlzLmRlZmF1bHRSdWxlID0ge1xuICAgIHJlcGxhY2VtZW50OiBvcHRpb25zLmRlZmF1bHRSZXBsYWNlbWVudFxuICB9O1xuICB0aGlzLmFycmF5ID0gW107XG4gIGZvciAodmFyIGtleSBpbiBvcHRpb25zLnJ1bGVzKSB0aGlzLmFycmF5LnB1c2gob3B0aW9ucy5ydWxlc1trZXldKTtcbn1cblJ1bGVzLnByb3RvdHlwZSA9IHtcbiAgYWRkOiBmdW5jdGlvbiAoa2V5LCBydWxlKSB7XG4gICAgdGhpcy5hcnJheS51bnNoaWZ0KHJ1bGUpO1xuICB9LFxuICBrZWVwOiBmdW5jdGlvbiAoZmlsdGVyKSB7XG4gICAgdGhpcy5fa2VlcC51bnNoaWZ0KHtcbiAgICAgIGZpbHRlcjogZmlsdGVyLFxuICAgICAgcmVwbGFjZW1lbnQ6IHRoaXMua2VlcFJlcGxhY2VtZW50XG4gICAgfSk7XG4gIH0sXG4gIHJlbW92ZTogZnVuY3Rpb24gKGZpbHRlcikge1xuICAgIHRoaXMuX3JlbW92ZS51bnNoaWZ0KHtcbiAgICAgIGZpbHRlcjogZmlsdGVyLFxuICAgICAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uICgpIHtcbiAgICAgICAgcmV0dXJuICcnO1xuICAgICAgfVxuICAgIH0pO1xuICB9LFxuICBmb3JOb2RlOiBmdW5jdGlvbiAobm9kZSkge1xuICAgIGlmIChub2RlLmlzQmxhbmspIHJldHVybiB0aGlzLmJsYW5rUnVsZTtcbiAgICB2YXIgcnVsZTtcbiAgICBpZiAocnVsZSA9IGZpbmRSdWxlKHRoaXMuYXJyYXksIG5vZGUsIHRoaXMub3B0aW9ucykpIHJldHVybiBydWxlO1xuICAgIGlmIChydWxlID0gZmluZFJ1bGUodGhpcy5fa2VlcCwgbm9kZSwgdGhpcy5vcHRpb25zKSkgcmV0dXJuIHJ1bGU7XG4gICAgaWYgKHJ1bGUgPSBmaW5kUnVsZSh0aGlzLl9yZW1vdmUsIG5vZGUsIHRoaXMub3B0aW9ucykpIHJldHVybiBydWxlO1xuICAgIHJldHVybiB0aGlzLmRlZmF1bHRSdWxlO1xuICB9LFxuICBmb3JFYWNoOiBmdW5jdGlvbiAoZm4pIHtcbiAgICBmb3IgKHZhciBpID0gMDsgaSA8IHRoaXMuYXJyYXkubGVuZ3RoOyBpKyspIGZuKHRoaXMuYXJyYXlbaV0sIGkpO1xuICB9XG59O1xuZnVuY3Rpb24gZmluZFJ1bGUocnVsZXMsIG5vZGUsIG9wdGlvbnMpIHtcbiAgZm9yICh2YXIgaSA9IDA7IGkgPCBydWxlcy5sZW5ndGg7IGkrKykge1xuICAgIHZhciBydWxlID0gcnVsZXNbaV07XG4gICAgaWYgKGZpbHRlclZhbHVlKHJ1bGUsIG5vZGUsIG9wdGlvbnMpKSByZXR1cm4gcnVsZTtcbiAgfVxuICByZXR1cm4gdW5kZWZpbmVkO1xufVxuZnVuY3Rpb24gZmlsdGVyVmFsdWUocnVsZSwgbm9kZSwgb3B0aW9ucykge1xuICB2YXIgZmlsdGVyID0gcnVsZS5maWx0ZXI7XG4gIGlmICh0eXBlb2YgZmlsdGVyID09PSAnc3RyaW5nJykge1xuICAgIGlmIChmaWx0ZXIgPT09IG5vZGUubm9kZU5hbWUudG9Mb3dlckNhc2UoKSkgcmV0dXJuIHRydWU7XG4gIH0gZWxzZSBpZiAoQXJyYXkuaXNBcnJheShmaWx0ZXIpKSB7XG4gICAgaWYgKGZpbHRlci5pbmRleE9mKG5vZGUubm9kZU5hbWUudG9Mb3dlckNhc2UoKSkgPiAtMSkgcmV0dXJuIHRydWU7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGZpbHRlciA9PT0gJ2Z1bmN0aW9uJykge1xuICAgIGlmIChmaWx0ZXIuY2FsbChydWxlLCBub2RlLCBvcHRpb25zKSkgcmV0dXJuIHRydWU7XG4gIH0gZWxzZSB7XG4gICAgdGhyb3cgbmV3IFR5cGVFcnJvcignYGZpbHRlcmAgbmVlZHMgdG8gYmUgYSBzdHJpbmcsIGFycmF5LCBvciBmdW5jdGlvbicpO1xuICB9XG59XG5cbi8qKlxuICogVGhlIGNvbGxhcHNlV2hpdGVzcGFjZSBmdW5jdGlvbiBpcyBhZGFwdGVkIGZyb20gY29sbGFwc2Utd2hpdGVzcGFjZVxuICogYnkgTHVjIFRoZXZlbmFyZC5cbiAqXG4gKiBUaGUgTUlUIExpY2Vuc2UgKE1JVClcbiAqXG4gKiBDb3B5cmlnaHQgKGMpIDIwMTQgTHVjIFRoZXZlbmFyZCA8bHVjdGhldmVuYXJkQGdtYWlsLmNvbT5cbiAqXG4gKiBQZXJtaXNzaW9uIGlzIGhlcmVieSBncmFudGVkLCBmcmVlIG9mIGNoYXJnZSwgdG8gYW55IHBlcnNvbiBvYnRhaW5pbmcgYSBjb3B5XG4gKiBvZiB0aGlzIHNvZnR3YXJlIGFuZCBhc3NvY2lhdGVkIGRvY3VtZW50YXRpb24gZmlsZXMgKHRoZSBcIlNvZnR3YXJlXCIpLCB0byBkZWFsXG4gKiBpbiB0aGUgU29mdHdhcmUgd2l0aG91dCByZXN0cmljdGlvbiwgaW5jbHVkaW5nIHdpdGhvdXQgbGltaXRhdGlvbiB0aGUgcmlnaHRzXG4gKiB0byB1c2UsIGNvcHksIG1vZGlmeSwgbWVyZ2UsIHB1Ymxpc2gsIGRpc3RyaWJ1dGUsIHN1YmxpY2Vuc2UsIGFuZC9vciBzZWxsXG4gKiBjb3BpZXMgb2YgdGhlIFNvZnR3YXJlLCBhbmQgdG8gcGVybWl0IHBlcnNvbnMgdG8gd2hvbSB0aGUgU29mdHdhcmUgaXNcbiAqIGZ1cm5pc2hlZCB0byBkbyBzbywgc3ViamVjdCB0byB0aGUgZm9sbG93aW5nIGNvbmRpdGlvbnM6XG4gKlxuICogVGhlIGFib3ZlIGNvcHlyaWdodCBub3RpY2UgYW5kIHRoaXMgcGVybWlzc2lvbiBub3RpY2Ugc2hhbGwgYmUgaW5jbHVkZWQgaW5cbiAqIGFsbCBjb3BpZXMgb3Igc3Vic3RhbnRpYWwgcG9ydGlvbnMgb2YgdGhlIFNvZnR3YXJlLlxuICpcbiAqIFRIRSBTT0ZUV0FSRSBJUyBQUk9WSURFRCBcIkFTIElTXCIsIFdJVEhPVVQgV0FSUkFOVFkgT0YgQU5ZIEtJTkQsIEVYUFJFU1MgT1JcbiAqIElNUExJRUQsIElOQ0xVRElORyBCVVQgTk9UIExJTUlURUQgVE8gVEhFIFdBUlJBTlRJRVMgT0YgTUVSQ0hBTlRBQklMSVRZLFxuICogRklUTkVTUyBGT1IgQSBQQVJUSUNVTEFSIFBVUlBPU0UgQU5EIE5PTklORlJJTkdFTUVOVC4gSU4gTk8gRVZFTlQgU0hBTEwgVEhFXG4gKiBBVVRIT1JTIE9SIENPUFlSSUdIVCBIT0xERVJTIEJFIExJQUJMRSBGT1IgQU5ZIENMQUlNLCBEQU1BR0VTIE9SIE9USEVSXG4gKiBMSUFCSUxJVFksIFdIRVRIRVIgSU4gQU4gQUNUSU9OIE9GIENPTlRSQUNULCBUT1JUIE9SIE9USEVSV0lTRSwgQVJJU0lORyBGUk9NLFxuICogT1VUIE9GIE9SIElOIENPTk5FQ1RJT04gV0lUSCBUSEUgU09GVFdBUkUgT1IgVEhFIFVTRSBPUiBPVEhFUiBERUFMSU5HUyBJTlxuICogVEhFIFNPRlRXQVJFLlxuICovXG5cbi8qKlxuICogY29sbGFwc2VXaGl0ZXNwYWNlKG9wdGlvbnMpIHJlbW92ZXMgZXh0cmFuZW91cyB3aGl0ZXNwYWNlIGZyb20gYW4gdGhlIGdpdmVuIGVsZW1lbnQuXG4gKlxuICogQHBhcmFtIHtPYmplY3R9IG9wdGlvbnNcbiAqL1xuZnVuY3Rpb24gY29sbGFwc2VXaGl0ZXNwYWNlKG9wdGlvbnMpIHtcbiAgdmFyIGVsZW1lbnQgPSBvcHRpb25zLmVsZW1lbnQ7XG4gIHZhciBpc0Jsb2NrID0gb3B0aW9ucy5pc0Jsb2NrO1xuICB2YXIgaXNWb2lkID0gb3B0aW9ucy5pc1ZvaWQ7XG4gIHZhciBpc1ByZSA9IG9wdGlvbnMuaXNQcmUgfHwgZnVuY3Rpb24gKG5vZGUpIHtcbiAgICByZXR1cm4gbm9kZS5ub2RlTmFtZSA9PT0gJ1BSRSc7XG4gIH07XG4gIGlmICghZWxlbWVudC5maXJzdENoaWxkIHx8IGlzUHJlKGVsZW1lbnQpKSByZXR1cm47XG4gIHZhciBwcmV2VGV4dCA9IG51bGw7XG4gIHZhciBrZWVwTGVhZGluZ1dzID0gZmFsc2U7XG4gIHZhciBwcmV2ID0gbnVsbDtcbiAgdmFyIG5vZGUgPSBuZXh0KHByZXYsIGVsZW1lbnQsIGlzUHJlKTtcbiAgd2hpbGUgKG5vZGUgIT09IGVsZW1lbnQpIHtcbiAgICBpZiAobm9kZS5ub2RlVHlwZSA9PT0gMyB8fCBub2RlLm5vZGVUeXBlID09PSA0KSB7XG4gICAgICAvLyBOb2RlLlRFWFRfTk9ERSBvciBOb2RlLkNEQVRBX1NFQ1RJT05fTk9ERVxuICAgICAgdmFyIHRleHQgPSBub2RlLmRhdGEucmVwbGFjZSgvWyBcXHJcXG5cXHRdKy9nLCAnICcpO1xuICAgICAgaWYgKCghcHJldlRleHQgfHwgLyAkLy50ZXN0KHByZXZUZXh0LmRhdGEpKSAmJiAha2VlcExlYWRpbmdXcyAmJiB0ZXh0WzBdID09PSAnICcpIHtcbiAgICAgICAgdGV4dCA9IHRleHQuc3Vic3RyKDEpO1xuICAgICAgfVxuXG4gICAgICAvLyBgdGV4dGAgbWlnaHQgYmUgZW1wdHkgYXQgdGhpcyBwb2ludC5cbiAgICAgIGlmICghdGV4dCkge1xuICAgICAgICBub2RlID0gcmVtb3ZlKG5vZGUpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIG5vZGUuZGF0YSA9IHRleHQ7XG4gICAgICBwcmV2VGV4dCA9IG5vZGU7XG4gICAgfSBlbHNlIGlmIChub2RlLm5vZGVUeXBlID09PSAxKSB7XG4gICAgICAvLyBOb2RlLkVMRU1FTlRfTk9ERVxuICAgICAgaWYgKGlzQmxvY2sobm9kZSkgfHwgbm9kZS5ub2RlTmFtZSA9PT0gJ0JSJykge1xuICAgICAgICBpZiAocHJldlRleHQpIHtcbiAgICAgICAgICBwcmV2VGV4dC5kYXRhID0gcHJldlRleHQuZGF0YS5yZXBsYWNlKC8gJC8sICcnKTtcbiAgICAgICAgfVxuICAgICAgICBwcmV2VGV4dCA9IG51bGw7XG4gICAgICAgIGtlZXBMZWFkaW5nV3MgPSBmYWxzZTtcbiAgICAgIH0gZWxzZSBpZiAoaXNWb2lkKG5vZGUpIHx8IGlzUHJlKG5vZGUpKSB7XG4gICAgICAgIC8vIEF2b2lkIHRyaW1taW5nIHNwYWNlIGFyb3VuZCBub24tYmxvY2ssIG5vbi1CUiB2b2lkIGVsZW1lbnRzIGFuZCBpbmxpbmUgUFJFLlxuICAgICAgICBwcmV2VGV4dCA9IG51bGw7XG4gICAgICAgIGtlZXBMZWFkaW5nV3MgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChwcmV2VGV4dCkge1xuICAgICAgICAvLyBEcm9wIHByb3RlY3Rpb24gaWYgc2V0IHByZXZpb3VzbHkuXG4gICAgICAgIGtlZXBMZWFkaW5nV3MgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgbm9kZSA9IHJlbW92ZShub2RlKTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cbiAgICB2YXIgbmV4dE5vZGUgPSBuZXh0KHByZXYsIG5vZGUsIGlzUHJlKTtcbiAgICBwcmV2ID0gbm9kZTtcbiAgICBub2RlID0gbmV4dE5vZGU7XG4gIH1cbiAgaWYgKHByZXZUZXh0KSB7XG4gICAgcHJldlRleHQuZGF0YSA9IHByZXZUZXh0LmRhdGEucmVwbGFjZSgvICQvLCAnJyk7XG4gICAgaWYgKCFwcmV2VGV4dC5kYXRhKSB7XG4gICAgICByZW1vdmUocHJldlRleHQpO1xuICAgIH1cbiAgfVxufVxuXG4vKipcbiAqIHJlbW92ZShub2RlKSByZW1vdmVzIHRoZSBnaXZlbiBub2RlIGZyb20gdGhlIERPTSBhbmQgcmV0dXJucyB0aGVcbiAqIG5leHQgbm9kZSBpbiB0aGUgc2VxdWVuY2UuXG4gKlxuICogQHBhcmFtIHtOb2RlfSBub2RlXG4gKiBAcmV0dXJuIHtOb2RlfSBub2RlXG4gKi9cbmZ1bmN0aW9uIHJlbW92ZShub2RlKSB7XG4gIHZhciBuZXh0ID0gbm9kZS5uZXh0U2libGluZyB8fCBub2RlLnBhcmVudE5vZGU7XG4gIG5vZGUucGFyZW50Tm9kZS5yZW1vdmVDaGlsZChub2RlKTtcbiAgcmV0dXJuIG5leHQ7XG59XG5cbi8qKlxuICogbmV4dChwcmV2LCBjdXJyZW50LCBpc1ByZSkgcmV0dXJucyB0aGUgbmV4dCBub2RlIGluIHRoZSBzZXF1ZW5jZSwgZ2l2ZW4gdGhlXG4gKiBjdXJyZW50IGFuZCBwcmV2aW91cyBub2Rlcy5cbiAqXG4gKiBAcGFyYW0ge05vZGV9IHByZXZcbiAqIEBwYXJhbSB7Tm9kZX0gY3VycmVudFxuICogQHBhcmFtIHtGdW5jdGlvbn0gaXNQcmVcbiAqIEByZXR1cm4ge05vZGV9XG4gKi9cbmZ1bmN0aW9uIG5leHQocHJldiwgY3VycmVudCwgaXNQcmUpIHtcbiAgaWYgKHByZXYgJiYgcHJldi5wYXJlbnROb2RlID09PSBjdXJyZW50IHx8IGlzUHJlKGN1cnJlbnQpKSB7XG4gICAgcmV0dXJuIGN1cnJlbnQubmV4dFNpYmxpbmcgfHwgY3VycmVudC5wYXJlbnROb2RlO1xuICB9XG4gIHJldHVybiBjdXJyZW50LmZpcnN0Q2hpbGQgfHwgY3VycmVudC5uZXh0U2libGluZyB8fCBjdXJyZW50LnBhcmVudE5vZGU7XG59XG5cbi8qXG4gKiBTZXQgdXAgd2luZG93IGZvciBOb2RlLmpzXG4gKi9cblxudmFyIHJvb3QgPSB0eXBlb2Ygd2luZG93ICE9PSAndW5kZWZpbmVkJyA/IHdpbmRvdyA6IHt9O1xuXG4vKlxuICogUGFyc2luZyBIVE1MIHN0cmluZ3NcbiAqL1xuXG5mdW5jdGlvbiBjYW5QYXJzZUhUTUxOYXRpdmVseSgpIHtcbiAgdmFyIFBhcnNlciA9IHJvb3QuRE9NUGFyc2VyO1xuICB2YXIgY2FuUGFyc2UgPSBmYWxzZTtcblxuICAvLyBBZGFwdGVkIGZyb20gaHR0cHM6Ly9naXN0LmdpdGh1Yi5jb20vMTEyOTAzMVxuICAvLyBGaXJlZm94L09wZXJhL0lFIHRocm93IGVycm9ycyBvbiB1bnN1cHBvcnRlZCB0eXBlc1xuICB0cnkge1xuICAgIC8vIFdlYktpdCByZXR1cm5zIG51bGwgb24gdW5zdXBwb3J0ZWQgdHlwZXNcbiAgICBpZiAobmV3IFBhcnNlcigpLnBhcnNlRnJvbVN0cmluZygnJywgJ3RleHQvaHRtbCcpKSB7XG4gICAgICBjYW5QYXJzZSA9IHRydWU7XG4gICAgfVxuICB9IGNhdGNoIChlKSB7fVxuICByZXR1cm4gY2FuUGFyc2U7XG59XG5mdW5jdGlvbiBjcmVhdGVIVE1MUGFyc2VyKCkge1xuICB2YXIgUGFyc2VyID0gZnVuY3Rpb24gKCkge307XG4gIHtcbiAgICBpZiAoc2hvdWxkVXNlQWN0aXZlWCgpKSB7XG4gICAgICBQYXJzZXIucHJvdG90eXBlLnBhcnNlRnJvbVN0cmluZyA9IGZ1bmN0aW9uIChzdHJpbmcpIHtcbiAgICAgICAgdmFyIGRvYyA9IG5ldyB3aW5kb3cuQWN0aXZlWE9iamVjdCgnaHRtbGZpbGUnKTtcbiAgICAgICAgZG9jLmRlc2lnbk1vZGUgPSAnb24nOyAvLyBkaXNhYmxlIG9uLXBhZ2Ugc2NyaXB0c1xuICAgICAgICBkb2Mub3BlbigpO1xuICAgICAgICBkb2Mud3JpdGUoc3RyaW5nKTtcbiAgICAgICAgZG9jLmNsb3NlKCk7XG4gICAgICAgIHJldHVybiBkb2M7XG4gICAgICB9O1xuICAgIH0gZWxzZSB7XG4gICAgICBQYXJzZXIucHJvdG90eXBlLnBhcnNlRnJvbVN0cmluZyA9IGZ1bmN0aW9uIChzdHJpbmcpIHtcbiAgICAgICAgdmFyIGRvYyA9IGRvY3VtZW50LmltcGxlbWVudGF0aW9uLmNyZWF0ZUhUTUxEb2N1bWVudCgnJyk7XG4gICAgICAgIGRvYy5vcGVuKCk7XG4gICAgICAgIGRvYy53cml0ZShzdHJpbmcpO1xuICAgICAgICBkb2MuY2xvc2UoKTtcbiAgICAgICAgcmV0dXJuIGRvYztcbiAgICAgIH07XG4gICAgfVxuICB9XG4gIHJldHVybiBQYXJzZXI7XG59XG5mdW5jdGlvbiBzaG91bGRVc2VBY3RpdmVYKCkge1xuICB2YXIgdXNlQWN0aXZlWCA9IGZhbHNlO1xuICB0cnkge1xuICAgIGRvY3VtZW50LmltcGxlbWVudGF0aW9uLmNyZWF0ZUhUTUxEb2N1bWVudCgnJykub3BlbigpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgaWYgKHJvb3QuQWN0aXZlWE9iamVjdCkgdXNlQWN0aXZlWCA9IHRydWU7XG4gIH1cbiAgcmV0dXJuIHVzZUFjdGl2ZVg7XG59XG52YXIgSFRNTFBhcnNlciA9IGNhblBhcnNlSFRNTE5hdGl2ZWx5KCkgPyByb290LkRPTVBhcnNlciA6IGNyZWF0ZUhUTUxQYXJzZXIoKTtcblxuZnVuY3Rpb24gUm9vdE5vZGUoaW5wdXQsIG9wdGlvbnMpIHtcbiAgdmFyIHJvb3Q7XG4gIGlmICh0eXBlb2YgaW5wdXQgPT09ICdzdHJpbmcnKSB7XG4gICAgdmFyIGRvYyA9IGh0bWxQYXJzZXIoKS5wYXJzZUZyb21TdHJpbmcoXG4gICAgLy8gRE9NIHBhcnNlcnMgYXJyYW5nZSBlbGVtZW50cyBpbiB0aGUgPGhlYWQ+IGFuZCA8Ym9keT4uXG4gICAgLy8gV3JhcHBpbmcgaW4gYSBjdXN0b20gZWxlbWVudCBlbnN1cmVzIGVsZW1lbnRzIGFyZSByZWxpYWJseSBhcnJhbmdlZCBpblxuICAgIC8vIGEgc2luZ2xlIGVsZW1lbnQuXG4gICAgJzx4LXR1cm5kb3duIGlkPVwidHVybmRvd24tcm9vdFwiPicgKyBpbnB1dCArICc8L3gtdHVybmRvd24+JywgJ3RleHQvaHRtbCcpO1xuICAgIHJvb3QgPSBkb2MuZ2V0RWxlbWVudEJ5SWQoJ3R1cm5kb3duLXJvb3QnKTtcbiAgfSBlbHNlIHtcbiAgICByb290ID0gaW5wdXQuY2xvbmVOb2RlKHRydWUpO1xuICB9XG4gIGNvbGxhcHNlV2hpdGVzcGFjZSh7XG4gICAgZWxlbWVudDogcm9vdCxcbiAgICBpc0Jsb2NrOiBpc0Jsb2NrLFxuICAgIGlzVm9pZDogaXNWb2lkLFxuICAgIGlzUHJlOiBvcHRpb25zLnByZWZvcm1hdHRlZENvZGUgPyBpc1ByZU9yQ29kZSA6IG51bGxcbiAgfSk7XG4gIHJldHVybiByb290O1xufVxudmFyIF9odG1sUGFyc2VyO1xuZnVuY3Rpb24gaHRtbFBhcnNlcigpIHtcbiAgX2h0bWxQYXJzZXIgPSBfaHRtbFBhcnNlciB8fCBuZXcgSFRNTFBhcnNlcigpO1xuICByZXR1cm4gX2h0bWxQYXJzZXI7XG59XG5mdW5jdGlvbiBpc1ByZU9yQ29kZShub2RlKSB7XG4gIHJldHVybiBub2RlLm5vZGVOYW1lID09PSAnUFJFJyB8fCBub2RlLm5vZGVOYW1lID09PSAnQ09ERSc7XG59XG5cbmZ1bmN0aW9uIE5vZGUobm9kZSwgb3B0aW9ucykge1xuICBub2RlLmlzQmxvY2sgPSBpc0Jsb2NrKG5vZGUpO1xuICBub2RlLmlzQ29kZSA9IG5vZGUubm9kZU5hbWUgPT09ICdDT0RFJyB8fCBub2RlLnBhcmVudE5vZGUuaXNDb2RlO1xuICBub2RlLmlzQmxhbmsgPSBpc0JsYW5rKG5vZGUpO1xuICBub2RlLmZsYW5raW5nV2hpdGVzcGFjZSA9IGZsYW5raW5nV2hpdGVzcGFjZShub2RlLCBvcHRpb25zKTtcbiAgcmV0dXJuIG5vZGU7XG59XG5mdW5jdGlvbiBpc0JsYW5rKG5vZGUpIHtcbiAgcmV0dXJuICFpc1ZvaWQobm9kZSkgJiYgIWlzTWVhbmluZ2Z1bFdoZW5CbGFuayhub2RlKSAmJiAvXlxccyokL2kudGVzdChub2RlLnRleHRDb250ZW50KSAmJiAhaGFzVm9pZChub2RlKSAmJiAhaGFzTWVhbmluZ2Z1bFdoZW5CbGFuayhub2RlKTtcbn1cbmZ1bmN0aW9uIGZsYW5raW5nV2hpdGVzcGFjZShub2RlLCBvcHRpb25zKSB7XG4gIGlmIChub2RlLmlzQmxvY2sgfHwgb3B0aW9ucy5wcmVmb3JtYXR0ZWRDb2RlICYmIG5vZGUuaXNDb2RlKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGxlYWRpbmc6ICcnLFxuICAgICAgdHJhaWxpbmc6ICcnXG4gICAgfTtcbiAgfVxuICB2YXIgZWRnZXMgPSBlZGdlV2hpdGVzcGFjZShub2RlLnRleHRDb250ZW50KTtcblxuICAvLyBhYmFuZG9uIGxlYWRpbmcgQVNDSUkgV1MgaWYgbGVmdC1mbGFua2VkIGJ5IEFTQ0lJIFdTXG4gIGlmIChlZGdlcy5sZWFkaW5nQXNjaWkgJiYgaXNGbGFua2VkQnlXaGl0ZXNwYWNlKCdsZWZ0Jywgbm9kZSwgb3B0aW9ucykpIHtcbiAgICBlZGdlcy5sZWFkaW5nID0gZWRnZXMubGVhZGluZ05vbkFzY2lpO1xuICB9XG5cbiAgLy8gYWJhbmRvbiB0cmFpbGluZyBBU0NJSSBXUyBpZiByaWdodC1mbGFua2VkIGJ5IEFTQ0lJIFdTXG4gIGlmIChlZGdlcy50cmFpbGluZ0FzY2lpICYmIGlzRmxhbmtlZEJ5V2hpdGVzcGFjZSgncmlnaHQnLCBub2RlLCBvcHRpb25zKSkge1xuICAgIGVkZ2VzLnRyYWlsaW5nID0gZWRnZXMudHJhaWxpbmdOb25Bc2NpaTtcbiAgfVxuICByZXR1cm4ge1xuICAgIGxlYWRpbmc6IGVkZ2VzLmxlYWRpbmcsXG4gICAgdHJhaWxpbmc6IGVkZ2VzLnRyYWlsaW5nXG4gIH07XG59XG5mdW5jdGlvbiBlZGdlV2hpdGVzcGFjZShzdHJpbmcpIHtcbiAgdmFyIG0gPSBzdHJpbmcubWF0Y2goL14oKFsgXFx0XFxyXFxuXSopKFxccyopKSg/Oig/PVxcUylbXFxzXFxTXSpcXFMpPygoXFxzKj8pKFsgXFx0XFxyXFxuXSopKSQvKTtcbiAgcmV0dXJuIHtcbiAgICBsZWFkaW5nOiBtWzFdLFxuICAgIC8vIHdob2xlIHN0cmluZyBmb3Igd2hpdGVzcGFjZS1vbmx5IHN0cmluZ3NcbiAgICBsZWFkaW5nQXNjaWk6IG1bMl0sXG4gICAgbGVhZGluZ05vbkFzY2lpOiBtWzNdLFxuICAgIHRyYWlsaW5nOiBtWzRdLFxuICAgIC8vIGVtcHR5IGZvciB3aGl0ZXNwYWNlLW9ubHkgc3RyaW5nc1xuICAgIHRyYWlsaW5nTm9uQXNjaWk6IG1bNV0sXG4gICAgdHJhaWxpbmdBc2NpaTogbVs2XVxuICB9O1xufVxuZnVuY3Rpb24gaXNGbGFua2VkQnlXaGl0ZXNwYWNlKHNpZGUsIG5vZGUsIG9wdGlvbnMpIHtcbiAgdmFyIHNpYmxpbmc7XG4gIHZhciByZWdFeHA7XG4gIHZhciBpc0ZsYW5rZWQ7XG4gIGlmIChzaWRlID09PSAnbGVmdCcpIHtcbiAgICBzaWJsaW5nID0gbm9kZS5wcmV2aW91c1NpYmxpbmc7XG4gICAgcmVnRXhwID0gLyAkLztcbiAgfSBlbHNlIHtcbiAgICBzaWJsaW5nID0gbm9kZS5uZXh0U2libGluZztcbiAgICByZWdFeHAgPSAvXiAvO1xuICB9XG4gIGlmIChzaWJsaW5nKSB7XG4gICAgaWYgKHNpYmxpbmcubm9kZVR5cGUgPT09IDMpIHtcbiAgICAgIGlzRmxhbmtlZCA9IHJlZ0V4cC50ZXN0KHNpYmxpbmcubm9kZVZhbHVlKTtcbiAgICB9IGVsc2UgaWYgKG9wdGlvbnMucHJlZm9ybWF0dGVkQ29kZSAmJiBzaWJsaW5nLm5vZGVOYW1lID09PSAnQ09ERScpIHtcbiAgICAgIGlzRmxhbmtlZCA9IGZhbHNlO1xuICAgIH0gZWxzZSBpZiAoc2libGluZy5ub2RlVHlwZSA9PT0gMSAmJiAhaXNCbG9jayhzaWJsaW5nKSkge1xuICAgICAgaXNGbGFua2VkID0gcmVnRXhwLnRlc3Qoc2libGluZy50ZXh0Q29udGVudCk7XG4gICAgfVxuICB9XG4gIHJldHVybiBpc0ZsYW5rZWQ7XG59XG5cbnZhciByZWR1Y2UgPSBBcnJheS5wcm90b3R5cGUucmVkdWNlO1xuZnVuY3Rpb24gVHVybmRvd25TZXJ2aWNlKG9wdGlvbnMpIHtcbiAgaWYgKCEodGhpcyBpbnN0YW5jZW9mIFR1cm5kb3duU2VydmljZSkpIHJldHVybiBuZXcgVHVybmRvd25TZXJ2aWNlKG9wdGlvbnMpO1xuICB2YXIgZGVmYXVsdHMgPSB7XG4gICAgcnVsZXM6IHJ1bGVzLFxuICAgIGhlYWRpbmdTdHlsZTogJ3NldGV4dCcsXG4gICAgaHI6ICcqICogKicsXG4gICAgYnVsbGV0TGlzdE1hcmtlcjogJyonLFxuICAgIGNvZGVCbG9ja1N0eWxlOiAnaW5kZW50ZWQnLFxuICAgIGZlbmNlOiAnYGBgJyxcbiAgICBlbURlbGltaXRlcjogJ18nLFxuICAgIHN0cm9uZ0RlbGltaXRlcjogJyoqJyxcbiAgICBsaW5rU3R5bGU6ICdpbmxpbmVkJyxcbiAgICBsaW5rUmVmZXJlbmNlU3R5bGU6ICdmdWxsJyxcbiAgICBicjogJyAgJyxcbiAgICBwcmVmb3JtYXR0ZWRDb2RlOiBmYWxzZSxcbiAgICBibGFua1JlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgICAgcmV0dXJuIG5vZGUuaXNCbG9jayA/ICdcXG5cXG4nIDogJyc7XG4gICAgfSxcbiAgICBrZWVwUmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgICByZXR1cm4gbm9kZS5pc0Jsb2NrID8gJ1xcblxcbicgKyBub2RlLm91dGVySFRNTCArICdcXG5cXG4nIDogbm9kZS5vdXRlckhUTUw7XG4gICAgfSxcbiAgICBkZWZhdWx0UmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgICByZXR1cm4gbm9kZS5pc0Jsb2NrID8gJ1xcblxcbicgKyBjb250ZW50ICsgJ1xcblxcbicgOiBjb250ZW50O1xuICAgIH1cbiAgfTtcbiAgdGhpcy5vcHRpb25zID0gZXh0ZW5kKHt9LCBkZWZhdWx0cywgb3B0aW9ucyk7XG4gIHRoaXMucnVsZXMgPSBuZXcgUnVsZXModGhpcy5vcHRpb25zKTtcbn1cblR1cm5kb3duU2VydmljZS5wcm90b3R5cGUgPSB7XG4gIC8qKlxuICAgKiBUaGUgZW50cnkgcG9pbnQgZm9yIGNvbnZlcnRpbmcgYSBzdHJpbmcgb3IgRE9NIG5vZGUgdG8gTWFya2Rvd25cbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ3xIVE1MRWxlbWVudH0gaW5wdXQgVGhlIHN0cmluZyBvciBET00gbm9kZSB0byBjb252ZXJ0XG4gICAqIEByZXR1cm5zIEEgTWFya2Rvd24gcmVwcmVzZW50YXRpb24gb2YgdGhlIGlucHV0XG4gICAqIEB0eXBlIFN0cmluZ1xuICAgKi9cblxuICB0dXJuZG93bjogZnVuY3Rpb24gKGlucHV0KSB7XG4gICAgaWYgKCFjYW5Db252ZXJ0KGlucHV0KSkge1xuICAgICAgdGhyb3cgbmV3IFR5cGVFcnJvcihpbnB1dCArICcgaXMgbm90IGEgc3RyaW5nLCBvciBhbiBlbGVtZW50L2RvY3VtZW50L2ZyYWdtZW50IG5vZGUuJyk7XG4gICAgfVxuICAgIGlmIChpbnB1dCA9PT0gJycpIHJldHVybiAnJztcbiAgICB2YXIgb3V0cHV0ID0gcHJvY2Vzcy5jYWxsKHRoaXMsIG5ldyBSb290Tm9kZShpbnB1dCwgdGhpcy5vcHRpb25zKSk7XG4gICAgcmV0dXJuIHBvc3RQcm9jZXNzLmNhbGwodGhpcywgb3V0cHV0KTtcbiAgfSxcbiAgLyoqXG4gICAqIEFkZCBvbmUgb3IgbW9yZSBwbHVnaW5zXG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtGdW5jdGlvbnxBcnJheX0gcGx1Z2luIFRoZSBwbHVnaW4gb3IgYXJyYXkgb2YgcGx1Z2lucyB0byBhZGRcbiAgICogQHJldHVybnMgVGhlIFR1cm5kb3duIGluc3RhbmNlIGZvciBjaGFpbmluZ1xuICAgKiBAdHlwZSBPYmplY3RcbiAgICovXG5cbiAgdXNlOiBmdW5jdGlvbiAocGx1Z2luKSB7XG4gICAgaWYgKEFycmF5LmlzQXJyYXkocGx1Z2luKSkge1xuICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBwbHVnaW4ubGVuZ3RoOyBpKyspIHRoaXMudXNlKHBsdWdpbltpXSk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgcGx1Z2luID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBwbHVnaW4odGhpcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRocm93IG5ldyBUeXBlRXJyb3IoJ3BsdWdpbiBtdXN0IGJlIGEgRnVuY3Rpb24gb3IgYW4gQXJyYXkgb2YgRnVuY3Rpb25zJyk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzO1xuICB9LFxuICAvKipcbiAgICogQWRkcyBhIHJ1bGVcbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ30ga2V5IFRoZSB1bmlxdWUga2V5IG9mIHRoZSBydWxlXG4gICAqIEBwYXJhbSB7T2JqZWN0fSBydWxlIFRoZSBydWxlXG4gICAqIEByZXR1cm5zIFRoZSBUdXJuZG93biBpbnN0YW5jZSBmb3IgY2hhaW5pbmdcbiAgICogQHR5cGUgT2JqZWN0XG4gICAqL1xuXG4gIGFkZFJ1bGU6IGZ1bmN0aW9uIChrZXksIHJ1bGUpIHtcbiAgICB0aGlzLnJ1bGVzLmFkZChrZXksIHJ1bGUpO1xuICAgIHJldHVybiB0aGlzO1xuICB9LFxuICAvKipcbiAgICogS2VlcCBhIG5vZGUgKGFzIEhUTUwpIHRoYXQgbWF0Y2hlcyB0aGUgZmlsdGVyXG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtTdHJpbmd8QXJyYXl8RnVuY3Rpb259IGZpbHRlciBUaGUgdW5pcXVlIGtleSBvZiB0aGUgcnVsZVxuICAgKiBAcmV0dXJucyBUaGUgVHVybmRvd24gaW5zdGFuY2UgZm9yIGNoYWluaW5nXG4gICAqIEB0eXBlIE9iamVjdFxuICAgKi9cblxuICBrZWVwOiBmdW5jdGlvbiAoZmlsdGVyKSB7XG4gICAgdGhpcy5ydWxlcy5rZWVwKGZpbHRlcik7XG4gICAgcmV0dXJuIHRoaXM7XG4gIH0sXG4gIC8qKlxuICAgKiBSZW1vdmUgYSBub2RlIHRoYXQgbWF0Y2hlcyB0aGUgZmlsdGVyXG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtTdHJpbmd8QXJyYXl8RnVuY3Rpb259IGZpbHRlciBUaGUgdW5pcXVlIGtleSBvZiB0aGUgcnVsZVxuICAgKiBAcmV0dXJucyBUaGUgVHVybmRvd24gaW5zdGFuY2UgZm9yIGNoYWluaW5nXG4gICAqIEB0eXBlIE9iamVjdFxuICAgKi9cblxuICByZW1vdmU6IGZ1bmN0aW9uIChmaWx0ZXIpIHtcbiAgICB0aGlzLnJ1bGVzLnJlbW92ZShmaWx0ZXIpO1xuICAgIHJldHVybiB0aGlzO1xuICB9LFxuICAvKipcbiAgICogRXNjYXBlcyBNYXJrZG93biBzeW50YXhcbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ30gc3RyaW5nIFRoZSBzdHJpbmcgdG8gZXNjYXBlXG4gICAqIEByZXR1cm5zIEEgc3RyaW5nIHdpdGggTWFya2Rvd24gc3ludGF4IGVzY2FwZWRcbiAgICogQHR5cGUgU3RyaW5nXG4gICAqL1xuXG4gIGVzY2FwZTogZnVuY3Rpb24gKHN0cmluZykge1xuICAgIHJldHVybiBlc2NhcGVNYXJrZG93bihzdHJpbmcpO1xuICB9XG59O1xuXG4vKipcbiAqIFJlZHVjZXMgYSBET00gbm9kZSBkb3duIHRvIGl0cyBNYXJrZG93biBzdHJpbmcgZXF1aXZhbGVudFxuICogQHByaXZhdGVcbiAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IHBhcmVudE5vZGUgVGhlIG5vZGUgdG8gY29udmVydFxuICogQHJldHVybnMgQWNjdW11bGF0b3Igd2l0aCBNYXJrZG93biByZXByZXNlbnRhdGlvbiBwYXJ0cyBvZiB0aGUgbm9kZVxuICogQHR5cGUgQXJyYXlcbiAqL1xuXG5mdW5jdGlvbiBwcm9jZXNzKHBhcmVudE5vZGUpIHtcbiAgdmFyIHNlbGYgPSB0aGlzO1xuICByZXR1cm4gcmVkdWNlLmNhbGwocGFyZW50Tm9kZS5jaGlsZE5vZGVzLCBmdW5jdGlvbiAob3V0cHV0LCBub2RlKSB7XG4gICAgbm9kZSA9IG5ldyBOb2RlKG5vZGUsIHNlbGYub3B0aW9ucyk7XG4gICAgdmFyIHJlcGxhY2VtZW50ID0gJyc7XG4gICAgaWYgKG5vZGUubm9kZVR5cGUgPT09IDMpIHtcbiAgICAgIHJlcGxhY2VtZW50ID0gbm9kZS5pc0NvZGUgPyBub2RlLm5vZGVWYWx1ZSA6IHNlbGYuZXNjYXBlKG5vZGUubm9kZVZhbHVlKTtcbiAgICB9IGVsc2UgaWYgKG5vZGUubm9kZVR5cGUgPT09IDEpIHtcbiAgICAgIHJlcGxhY2VtZW50ID0gcmVwbGFjZW1lbnRGb3JOb2RlLmNhbGwoc2VsZiwgbm9kZSk7XG4gICAgfVxuICAgIGpvaW4ob3V0cHV0LCByZXBsYWNlbWVudCk7XG4gICAgcmV0dXJuIG91dHB1dDtcbiAgfSwgW10pO1xufVxuXG4vKipcbiAqIEFwcGVuZHMgc3RyaW5ncyBhcyBlYWNoIHJ1bGUgcmVxdWlyZXMgYW5kIHRyaW1zIHRoZSBvdXRwdXRcbiAqIEBwcml2YXRlXG4gKiBAcGFyYW0ge0FycmF5fSBvdXRwdXQgVGhlIGNvbnZlcnNpb24gb3V0cHV0IGFjY3VtdWxhdG9yXG4gKiBAcmV0dXJucyBBIHRyaW1tZWQgdmVyc2lvbiBvZiB0aGUgb3VwdXRcbiAqIEB0eXBlIFN0cmluZ1xuICovXG5cbmZ1bmN0aW9uIHBvc3RQcm9jZXNzKG91dHB1dCkge1xuICB2YXIgc2VsZiA9IHRoaXM7XG4gIHRoaXMucnVsZXMuZm9yRWFjaChmdW5jdGlvbiAocnVsZSkge1xuICAgIGlmICh0eXBlb2YgcnVsZS5hcHBlbmQgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgIGpvaW4ob3V0cHV0LCBydWxlLmFwcGVuZChzZWxmLm9wdGlvbnMpKTtcbiAgICB9XG4gIH0pO1xuICByZXR1cm4gb3V0cHV0LmpvaW4oJycpLnJlcGxhY2UoL15bXFx0XFxyXFxuXSsvLCAnJykucmVwbGFjZSgvW1xcdFxcclxcblxcc10rJC8sICcnKTtcbn1cblxuLyoqXG4gKiBDb252ZXJ0cyBhbiBlbGVtZW50IG5vZGUgdG8gaXRzIE1hcmtkb3duIGVxdWl2YWxlbnRcbiAqIEBwcml2YXRlXG4gKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBub2RlIFRoZSBub2RlIHRvIGNvbnZlcnRcbiAqIEByZXR1cm5zIEEgTWFya2Rvd24gcmVwcmVzZW50YXRpb24gb2YgdGhlIG5vZGVcbiAqIEB0eXBlIFN0cmluZ1xuICovXG5cbmZ1bmN0aW9uIHJlcGxhY2VtZW50Rm9yTm9kZShub2RlKSB7XG4gIHZhciBydWxlID0gdGhpcy5ydWxlcy5mb3JOb2RlKG5vZGUpO1xuICB2YXIgY29udGVudCA9IHByb2Nlc3MuY2FsbCh0aGlzLCBub2RlKS5qb2luKCcnKTtcbiAgdmFyIHdoaXRlc3BhY2UgPSBub2RlLmZsYW5raW5nV2hpdGVzcGFjZTtcbiAgaWYgKHdoaXRlc3BhY2UubGVhZGluZyB8fCB3aGl0ZXNwYWNlLnRyYWlsaW5nKSBjb250ZW50ID0gY29udGVudC50cmltKCk7XG4gIHJldHVybiB3aGl0ZXNwYWNlLmxlYWRpbmcgKyBydWxlLnJlcGxhY2VtZW50KGNvbnRlbnQsIG5vZGUsIHRoaXMub3B0aW9ucykgKyB3aGl0ZXNwYWNlLnRyYWlsaW5nO1xufVxuXG4vKipcbiAqIEpvaW5zIHJlcGxhY2VtZW50IHdpdGggdGhlIGN1cnJlbnQgb3V0cHV0IGFjY3VtdWxhdG9yIHVzaW5nIHRoZSBhcHByb3ByaWF0ZSBudW1iZXIgb2YgbmV3IGxpbmVzXG4gKiAobWFrZXMgc3VyZSB0aGUgb25seSB0cmFpbGluZyB3aGl0ZXNwYWNlIHdpbGwgYmUgaW4gdGhlIGxhc3QgYXJyYXkgZWxlbWVudClcbiAqIEBwcml2YXRlXG4gKiBAcGFyYW0ge1N0cmluZ30gb3V0cHV0IFRoZSBjdXJyZW50IGNvbnZlcnNpb24gb3V0cHV0IGFjY3VtdWxhdG9yXG4gKiBAcGFyYW0ge1N0cmluZ30gcmVwbGFjZW1lbnQgVGhlIHN0cmluZyB0byBhcHBlbmQgdG8gdGhlIG91dHB1dFxuICovXG5cbmZ1bmN0aW9uIGpvaW4ob3V0cHV0LCByZXBsYWNlbWVudCkge1xuICB2YXIgdGFpbCA9IG91dHB1dC5wb3AoKSB8fCAnJztcbiAgdmFyIHMxID0gdHJpbVRyYWlsaW5nTmV3bGluZXModGFpbCk7XG4gIHZhciBzMiA9IHRyaW1MZWFkaW5nTmV3bGluZXMocmVwbGFjZW1lbnQpO1xuICB2YXIgbmxzID0gTWF0aC5tYXgodGFpbC5sZW5ndGggLSBzMS5sZW5ndGgsIHJlcGxhY2VtZW50Lmxlbmd0aCAtIHMyLmxlbmd0aCk7XG4gIHZhciBzZXBhcmF0b3IgPSAnXFxuXFxuJy5zdWJzdHJpbmcoMCwgbmxzKTtcbiAgaWYgKHMxKSBvdXRwdXQucHVzaChzMSk7XG4gIGlmIChzZXBhcmF0b3IpIG91dHB1dC5wdXNoKHNlcGFyYXRvcik7XG4gIGlmIChzMikgb3V0cHV0LnB1c2goczIpO1xufVxuXG4vKipcbiAqIERldGVybWluZXMgd2hldGhlciBhbiBpbnB1dCBjYW4gYmUgY29udmVydGVkXG4gKiBAcHJpdmF0ZVxuICogQHBhcmFtIHtTdHJpbmd8SFRNTEVsZW1lbnR9IGlucHV0IERlc2NyaWJlIHRoaXMgcGFyYW1ldGVyXG4gKiBAcmV0dXJucyBEZXNjcmliZSB3aGF0IGl0IHJldHVybnNcbiAqIEB0eXBlIFN0cmluZ3xPYmplY3R8QXJyYXl8Qm9vbGVhbnxOdW1iZXJcbiAqL1xuXG5mdW5jdGlvbiBjYW5Db252ZXJ0KGlucHV0KSB7XG4gIHJldHVybiBpbnB1dCAhPSBudWxsICYmICh0eXBlb2YgaW5wdXQgPT09ICdzdHJpbmcnIHx8IGlucHV0Lm5vZGVUeXBlICYmIChpbnB1dC5ub2RlVHlwZSA9PT0gMSB8fCBpbnB1dC5ub2RlVHlwZSA9PT0gOSB8fCBpbnB1dC5ub2RlVHlwZSA9PT0gMTEpKTtcbn1cblxuZXhwb3J0IHsgVHVybmRvd25TZXJ2aWNlIGFzIGRlZmF1bHQgfTtcbiIsICJ2YXIgaGlnaGxpZ2h0UmVnRXhwID0gL2hpZ2hsaWdodC0oPzooPzp0ZXh0fHNvdXJjZSktKT8oW2EtejAtOV0rKS9cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gaGlnaGxpZ2h0ZWRDb2RlQmxvY2sgKHR1cm5kb3duU2VydmljZSkge1xuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnaGlnaGxpZ2h0ZWRDb2RlQmxvY2snLCB7XG4gICAgZmlsdGVyOiBmdW5jdGlvbiAobm9kZSkge1xuICAgICAgdmFyIGZpcnN0Q2hpbGQgPSBub2RlLmZpcnN0Q2hpbGRcbiAgICAgIHJldHVybiAoXG4gICAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdESVYnICYmXG4gICAgICAgIGhpZ2hsaWdodFJlZ0V4cC50ZXN0KG5vZGUuY2xhc3NOYW1lKSAmJlxuICAgICAgICBmaXJzdENoaWxkICYmXG4gICAgICAgIGZpcnN0Q2hpbGQubm9kZU5hbWUgPT09ICdQUkUnXG4gICAgICApXG4gICAgfSxcbiAgICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICAgIHZhciBjbGFzc05hbWUgPSBub2RlLmNsYXNzTmFtZSB8fCAnJ1xuICAgICAgdmFyIGxhbmd1YWdlID0gKGNsYXNzTmFtZS5tYXRjaChoaWdobGlnaHRSZWdFeHApIHx8IFtudWxsLCAnJ10pWzFdXG5cbiAgICAgIHJldHVybiAoXG4gICAgICAgICdcXG5cXG4nICsgb3B0aW9ucy5mZW5jZSArIGxhbmd1YWdlICsgJ1xcbicgK1xuICAgICAgICBub2RlLmZpcnN0Q2hpbGQudGV4dENvbnRlbnQgK1xuICAgICAgICAnXFxuJyArIG9wdGlvbnMuZmVuY2UgKyAnXFxuXFxuJ1xuICAgICAgKVxuICAgIH1cbiAgfSlcbn1cbiIsICJleHBvcnQgZGVmYXVsdCBmdW5jdGlvbiBzdHJpa2V0aHJvdWdoICh0dXJuZG93blNlcnZpY2UpIHtcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ3N0cmlrZXRocm91Z2gnLCB7XG4gICAgZmlsdGVyOiBbJ2RlbCcsICdzJywgJ3N0cmlrZSddLFxuICAgIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCkge1xuICAgICAgcmV0dXJuICd+ficgKyBjb250ZW50ICsgJ35+J1xuICAgIH1cbiAgfSlcbn1cbiIsICJ2YXIgcnVsZXMgPSB7fVxuXG4vLyBIZWxwZXIgZnVuY3Rpb24gdG8gc2FmZWx5IGdldCB0ZXh0IGNvbnRlbnQgYW5kIGNsZWFuIGl0XG5mdW5jdGlvbiBjbGVhbkNlbGxDb250ZW50KGNvbnRlbnQpIHtcbiAgaWYgKCFjb250ZW50KSByZXR1cm4gJyAgICcgLy8gRGVmYXVsdCBlbXB0eSBjZWxsIGNvbnRlbnRcbiAgXG4gIC8vIENsZWFuIGFuZCBub3JtYWxpemUgY29udGVudFxuICBsZXQgY2xlYW5lZCA9IGNvbnRlbnRcbiAgICAudHJpbSgpXG4gICAgLnJlcGxhY2UoL1xccysvZywgJyAnKSAvLyBOb3JtYWxpemUgd2hpdGVzcGFjZVxuICAgIC5yZXBsYWNlKC9cXHwvZywgJ1xcXFx8JykgLy8gRXNjYXBlIHBpcGVzXG4gICAgLnJlcGxhY2UoL1xcXFwvZywgJ1xcXFxcXFxcJykgLy8gRXNjYXBlIGJhY2tzbGFzaGVzXG4gICAgLnJlcGxhY2UoL1xcbisvZywgJyAnKSAvLyBDb252ZXJ0IG5ld2xpbmVzIHRvIHNwYWNlc1xuICAgIC5yZXBsYWNlKC9cXHIrL2csICcgJykgLy8gQ29udmVydCBjYXJyaWFnZSByZXR1cm5zIHRvIHNwYWNlc1xuICBcbiAgLy8gSWYgY29udGVudCBpcyBzdGlsbCBlbXB0eSBvciBvbmx5IHdoaXRlc3BhY2UsIHByb3ZpZGUgZGVmYXVsdFxuICBpZiAoIWNsZWFuZWQgfHwgY2xlYW5lZC5tYXRjaCgvXlxccyokLykpIHtcbiAgICByZXR1cm4gJyAgICdcbiAgfVxuICBcbiAgLy8gRW5zdXJlIG1pbmltdW0gd2lkdGggZm9yIHRhYmxlIHJlYWRhYmlsaXR5XG4gIGlmIChjbGVhbmVkLmxlbmd0aCA8IDMpIHtcbiAgICBjbGVhbmVkICs9ICcgJy5yZXBlYXQoMyAtIGNsZWFuZWQubGVuZ3RoKVxuICB9XG4gIFxuICByZXR1cm4gY2xlYW5lZFxufVxuXG4vLyBFbmhhbmNlZCBjZWxsIHJlcGxhY2VtZW50IHdpdGggY29sc3BhbiBzdXBwb3J0XG5mdW5jdGlvbiBjZWxsKGNvbnRlbnQsIG5vZGUsIGluZGV4KSB7XG4gIGlmIChpbmRleCA9PT0gbnVsbCAmJiBub2RlICYmIG5vZGUucGFyZW50Tm9kZSkge1xuICAgIGluZGV4ID0gQXJyYXkucHJvdG90eXBlLmluZGV4T2YuY2FsbChub2RlLnBhcmVudE5vZGUuY2hpbGROb2Rlcywgbm9kZSlcbiAgfVxuICBpZiAoaW5kZXggPT09IG51bGwpIGluZGV4ID0gMFxuICBcbiAgdmFyIHByZWZpeCA9ICcgJ1xuICBpZiAoaW5kZXggPT09IDApIHByZWZpeCA9ICd8ICdcbiAgXG4gIGxldCBjZWxsQ29udGVudCA9IGNsZWFuQ2VsbENvbnRlbnQoY29udGVudClcbiAgXG4gIC8vIEhhbmRsZSBjb2xzcGFuIGJ5IGFkZGluZyBleHRyYSBlbXB0eSBjZWxsc1xuICBsZXQgY29sc3BhbiA9IDFcbiAgaWYgKG5vZGUgJiYgbm9kZS5nZXRBdHRyaWJ1dGUpIHtcbiAgICBjb2xzcGFuID0gcGFyc2VJbnQobm9kZS5nZXRBdHRyaWJ1dGUoJ2NvbHNwYW4nKSB8fCAnMScsIDEwKVxuICAgIGlmIChpc05hTihjb2xzcGFuKSB8fCBjb2xzcGFuIDwgMSkgY29sc3BhbiA9IDFcbiAgfVxuICBcbiAgbGV0IHJlc3VsdCA9IHByZWZpeCArIGNlbGxDb250ZW50ICsgJyB8J1xuICBcbiAgLy8gQWRkIGVtcHR5IGNlbGxzIGZvciBjb2xzcGFuXG4gIGZvciAobGV0IGkgPSAxOyBpIDwgY29sc3BhbjsgaSsrKSB7XG4gICAgcmVzdWx0ICs9ICcgICB8J1xuICB9XG4gIFxuICByZXR1cm4gcmVzdWx0XG59XG5cbi8vIENoZWNrIGlmIHRoaXMgaXMgYSBoZWFkaW5nIHJvdyAoZW5oYW5jZWQgZm9yIGVkZ2UgY2FzZXMpXG5mdW5jdGlvbiBpc0hlYWRpbmdSb3codHIpIHtcbiAgaWYgKCF0ciB8fCAhdHIucGFyZW50Tm9kZSkgcmV0dXJuIGZhbHNlXG4gIFxuICB2YXIgcGFyZW50Tm9kZSA9IHRyLnBhcmVudE5vZGVcbiAgXG4gIC8vIENoZWNrIGlmIHBhcmVudCBpcyBUSEVBRFxuICBpZiAocGFyZW50Tm9kZS5ub2RlTmFtZSA9PT0gJ1RIRUFEJykgcmV0dXJuIHRydWVcbiAgXG4gIC8vIENoZWNrIGlmIGl0J3MgdGhlIGZpcnN0IHJvdyBhbmQgY29udGFpbnMgVEggZWxlbWVudHNcbiAgaWYgKHBhcmVudE5vZGUuZmlyc3RDaGlsZCA9PT0gdHIgJiYgXG4gICAgICAocGFyZW50Tm9kZS5ub2RlTmFtZSA9PT0gJ1RBQkxFJyB8fCBwYXJlbnROb2RlLm5vZGVOYW1lID09PSAnVEJPRFknKSkge1xuICAgIFxuICAgIC8vIENoZWNrIGlmIGFsbCBjaGlsZCBub2RlcyBhcmUgVEggKGlnbm9yZSB0ZXh0IG5vZGVzKVxuICAgIHZhciBjZWxsTm9kZXMgPSBBcnJheS5wcm90b3R5cGUuZmlsdGVyLmNhbGwodHIuY2hpbGROb2RlcywgZnVuY3Rpb24obikge1xuICAgICAgcmV0dXJuIG4ubm9kZVR5cGUgPT09IDEgLy8gRWxlbWVudCBub2RlcyBvbmx5XG4gICAgfSlcbiAgICBcbiAgICBpZiAoY2VsbE5vZGVzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIGZhbHNlXG4gICAgXG4gICAgcmV0dXJuIEFycmF5LnByb3RvdHlwZS5ldmVyeS5jYWxsKGNlbGxOb2RlcywgZnVuY3Rpb24gKG4pIHsgXG4gICAgICByZXR1cm4gbi5ub2RlTmFtZSA9PT0gJ1RIJyBcbiAgICB9KVxuICB9XG4gIFxuICByZXR1cm4gZmFsc2Vcbn1cblxuLy8gR2V0IHRhYmxlIGNvbHVtbiBjb3VudCAoaGFuZGxlcyBlZGdlIGNhc2VzKVxuZnVuY3Rpb24gZ2V0VGFibGVDb2xDb3VudCh0YWJsZSkge1xuICBpZiAoIXRhYmxlIHx8ICF0YWJsZS5yb3dzKSByZXR1cm4gMFxuICBcbiAgbGV0IG1heENvbHMgPSAwXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgdGFibGUucm93cy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IHJvdyA9IHRhYmxlLnJvd3NbaV1cbiAgICBpZiAoIXJvdyB8fCAhcm93LmNoaWxkTm9kZXMpIGNvbnRpbnVlXG4gICAgXG4gICAgbGV0IGNvbENvdW50ID0gMFxuICAgIGZvciAobGV0IGogPSAwOyBqIDwgcm93LmNoaWxkTm9kZXMubGVuZ3RoOyBqKyspIHtcbiAgICAgIGNvbnN0IGNlbGwgPSByb3cuY2hpbGROb2Rlc1tqXVxuICAgICAgaWYgKGNlbGwubm9kZVR5cGUgPT09IDEgJiYgKGNlbGwubm9kZU5hbWUgPT09ICdURCcgfHwgY2VsbC5ub2RlTmFtZSA9PT0gJ1RIJykpIHtcbiAgICAgICAgY29uc3QgY29sc3BhbiA9IHBhcnNlSW50KGNlbGwuZ2V0QXR0cmlidXRlKCdjb2xzcGFuJykgfHwgJzEnLCAxMClcbiAgICAgICAgY29sQ291bnQgKz0gaXNOYU4oY29sc3BhbikgPyAxIDogTWF0aC5tYXgoMSwgY29sc3BhbilcbiAgICAgIH1cbiAgICB9XG4gICAgXG4gICAgaWYgKGNvbENvdW50ID4gbWF4Q29scykgbWF4Q29scyA9IGNvbENvdW50XG4gIH1cbiAgXG4gIHJldHVybiBtYXhDb2xzXG59XG5cbi8vIENoZWNrIGlmIHRhYmxlIHNob3VsZCBiZSBza2lwcGVkICh0b28gc2ltcGxlIG9yIG1hbGZvcm1lZClcbmZ1bmN0aW9uIHNob3VsZFNraXBUYWJsZSh0YWJsZSkge1xuICBpZiAoIXRhYmxlKSByZXR1cm4gdHJ1ZVxuICBcbiAgLy8gU2tpcCBjb21wbGV0ZWx5IGVtcHR5IHRhYmxlc1xuICBpZiAoIXRhYmxlLnJvd3MgfHwgdGFibGUucm93cy5sZW5ndGggPT09IDApIHJldHVybiB0cnVlXG4gIFxuICAvLyBDb3VudCBhY3R1YWwgY29udGVudCBjZWxsc1xuICBsZXQgY29udGVudENlbGxzID0gMFxuICBsZXQgdG90YWxDZWxscyA9IDBcbiAgXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgdGFibGUucm93cy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IHJvdyA9IHRhYmxlLnJvd3NbaV1cbiAgICBpZiAoIXJvdyB8fCAhcm93LmNoaWxkTm9kZXMpIGNvbnRpbnVlXG4gICAgXG4gICAgZm9yIChsZXQgaiA9IDA7IGogPCByb3cuY2hpbGROb2Rlcy5sZW5ndGg7IGorKykge1xuICAgICAgY29uc3QgY2VsbCA9IHJvdy5jaGlsZE5vZGVzW2pdXG4gICAgICBpZiAoY2VsbC5ub2RlVHlwZSA9PT0gMSAmJiAoY2VsbC5ub2RlTmFtZSA9PT0gJ1REJyB8fCBjZWxsLm5vZGVOYW1lID09PSAnVEgnKSkge1xuICAgICAgICB0b3RhbENlbGxzKytcbiAgICAgICAgaWYgKGNlbGwudGV4dENvbnRlbnQgJiYgY2VsbC50ZXh0Q29udGVudC50cmltKCkpIHtcbiAgICAgICAgICBjb250ZW50Q2VsbHMrK1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG4gIFxuICAvLyBTa2lwIGlmIG5vIGNlbGxzIG9yIG9ubHkgb25lIGNlbGwgd2l0aCBubyBtZWFuaW5nZnVsIGNvbnRlbnRcbiAgaWYgKHRvdGFsQ2VsbHMgPT09IDApIHJldHVybiB0cnVlXG4gIGlmICh0b3RhbENlbGxzID09PSAxICYmIGNvbnRlbnRDZWxscyA9PT0gMCkgcmV0dXJuIHRydWVcbiAgXG4gIHJldHVybiBmYWxzZVxufVxuXG5ydWxlcy50YWJsZUNlbGwgPSB7XG4gIGZpbHRlcjogWyd0aCcsICd0ZCddLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICByZXR1cm4gY2VsbChjb250ZW50LCBub2RlLCBudWxsKVxuICB9XG59XG5cbnJ1bGVzLnRhYmxlUm93ID0ge1xuICBmaWx0ZXI6ICd0cicsXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgIC8vIFNraXAgZW1wdHkgcm93c1xuICAgIGlmICghY29udGVudCB8fCAhY29udGVudC50cmltKCkpIHJldHVybiAnJ1xuICAgIFxuICAgIHZhciBib3JkZXJDZWxscyA9ICcnXG4gICAgXG4gICAgLy8gQWRkIHNlcGFyYXRvciByb3cgZm9yIGhlYWRpbmdcbiAgICBpZiAoaXNIZWFkaW5nUm93KG5vZGUpKSB7XG4gICAgICBjb25zdCB0YWJsZSA9IG5vZGUuY2xvc2VzdCgndGFibGUnKVxuICAgICAgaWYgKHRhYmxlKSB7XG4gICAgICAgIGNvbnN0IGNvbENvdW50ID0gZ2V0VGFibGVDb2xDb3VudCh0YWJsZSlcbiAgICAgICAgXG4gICAgICAgIGlmIChjb2xDb3VudCA+IDApIHtcbiAgICAgICAgICBmb3IgKHZhciBpID0gMDsgaSA8IGNvbENvdW50OyBpKyspIHtcbiAgICAgICAgICAgIGNvbnN0IHByZWZpeCA9IGkgPT09IDAgPyAnfCAnIDogJyAnXG4gICAgICAgICAgICBib3JkZXJDZWxscyArPSBwcmVmaXggKyAnLS0tJyArICcgfCdcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gICAgXG4gICAgcmV0dXJuICdcXG4nICsgY29udGVudCArIChib3JkZXJDZWxscyA/ICdcXG4nICsgYm9yZGVyQ2VsbHMgOiAnJylcbiAgfVxufVxuXG5ydWxlcy50YWJsZSA9IHtcbiAgZmlsdGVyOiAndGFibGUnLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICAvLyBDaGVjayBpZiB0YWJsZSBzaG91bGQgYmUgc2tpcHBlZFxuICAgIGlmIChzaG91bGRTa2lwVGFibGUobm9kZSkpIHtcbiAgICAgIHJldHVybiAnJ1xuICAgIH1cbiAgICBcbiAgICAvLyBDbGVhbiB1cCBjb250ZW50IChyZW1vdmUgZXh0cmEgbmV3bGluZXMpXG4gICAgY29udGVudCA9IGNvbnRlbnQucmVwbGFjZSgvXFxuKy9nLCAnXFxuJykudHJpbSgpXG4gICAgXG4gICAgLy8gSWYgbm8gY29udGVudCBhZnRlciBjbGVhbmluZywgcmV0dXJuIGVtcHR5XG4gICAgaWYgKCFjb250ZW50KSByZXR1cm4gJydcbiAgICBcbiAgICAvLyBTcGxpdCBpbnRvIGxpbmVzIGFuZCBmaWx0ZXIgb3V0IGVtcHR5IGxpbmVzXG4gICAgY29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KCdcXG4nKS5maWx0ZXIobGluZSA9PiBsaW5lLnRyaW0oKSlcbiAgICBcbiAgICBpZiAobGluZXMubGVuZ3RoID09PSAwKSByZXR1cm4gJydcbiAgICBcbiAgICAvLyBDaGVjayBpZiB3ZSBuZWVkIHRvIGFkZCBhIGhlYWRlciByb3dcbiAgICBjb25zdCBoYXNIZWFkZXJTZXBhcmF0b3IgPSBsaW5lcy5sZW5ndGggPj0gMiAmJiAvXFx8XFxzKi0rLy50ZXN0KGxpbmVzWzFdKVxuICAgIFxuICAgIGxldCByZXN1bHQgPSBsaW5lcy5qb2luKCdcXG4nKVxuICAgIFxuICAgIC8vIElmIG5vIGhlYWRlciBzZXBhcmF0b3IgZXhpc3RzLCBhZGQgYSBzaW1wbGUgb25lXG4gICAgaWYgKCFoYXNIZWFkZXJTZXBhcmF0b3IgJiYgbGluZXMubGVuZ3RoID49IDEpIHtcbiAgICAgIGNvbnN0IGZpcnN0TGluZSA9IGxpbmVzWzBdXG4gICAgICBjb25zdCBjb2xDb3VudCA9IChmaXJzdExpbmUubWF0Y2goL1xcfC9nKSB8fCBbXSkubGVuZ3RoIC0gMVxuICAgICAgXG4gICAgICBpZiAoY29sQ291bnQgPiAwKSB7XG4gICAgICAgIGxldCBzZXBhcmF0b3IgPSAnfCdcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb2xDb3VudDsgaSsrKSB7XG4gICAgICAgICAgc2VwYXJhdG9yICs9ICcgLS0tIHwnXG4gICAgICAgIH1cbiAgICAgICAgXG4gICAgICAgIC8vIEluc2VydCBzZXBhcmF0b3IgYWZ0ZXIgZmlyc3QgbGluZVxuICAgICAgICBjb25zdCByZXN1bHRMaW5lcyA9IFtsaW5lc1swXSwgc2VwYXJhdG9yLCAuLi5saW5lcy5zbGljZSgxKV1cbiAgICAgICAgcmVzdWx0ID0gcmVzdWx0TGluZXMuam9pbignXFxuJylcbiAgICAgIH1cbiAgICB9XG4gICAgXG4gICAgcmV0dXJuICdcXG5cXG4nICsgcmVzdWx0ICsgJ1xcblxcbidcbiAgfVxufVxuXG4vLyBSZW1vdmUgdGFibGUgc2VjdGlvbnMgYnV0IGtlZXAgY29udGVudFxucnVsZXMudGFibGVTZWN0aW9uID0ge1xuICBmaWx0ZXI6IFsndGhlYWQnLCAndGJvZHknLCAndGZvb3QnXSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50KSB7XG4gICAgcmV0dXJuIGNvbnRlbnRcbiAgfVxufVxuXG4vLyBSZW1vdmUgY2FwdGlvbnMgYW5kIGNvbGdyb3Vwc1xucnVsZXMudGFibGVDYXB0aW9uID0ge1xuICBmaWx0ZXI6IFsnY2FwdGlvbiddLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24oKSB7IHJldHVybiAnJyB9XG59XG5cbnJ1bGVzLnRhYmxlQ29sZ3JvdXAgPSB7XG4gIGZpbHRlcjogWydjb2xncm91cCcsICdjb2wnXSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uKCkgeyByZXR1cm4gJycgfVxufVxuXG5leHBvcnQgZGVmYXVsdCBmdW5jdGlvbiB0YWJsZXModHVybmRvd25TZXJ2aWNlKSB7XG4gIGZvciAodmFyIGtleSBpbiBydWxlcykge1xuICAgIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKGtleSwgcnVsZXNba2V5XSlcbiAgfVxufVxuIiwgImV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIHRhc2tMaXN0SXRlbXMgKHR1cm5kb3duU2VydmljZSkge1xuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgndGFza0xpc3RJdGVtcycsIHtcbiAgICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlKSB7XG4gICAgICByZXR1cm4gbm9kZS50eXBlID09PSAnY2hlY2tib3gnICYmIG5vZGUucGFyZW50Tm9kZS5ub2RlTmFtZSA9PT0gJ0xJJ1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgICByZXR1cm4gKG5vZGUuY2hlY2tlZCA/ICdbeF0nIDogJ1sgXScpICsgJyAnXG4gICAgfVxuICB9KVxufVxuIiwgImltcG9ydCBoaWdobGlnaHRlZENvZGVCbG9jayBmcm9tICcuL2hpZ2hsaWdodGVkLWNvZGUtYmxvY2suanMnXG5pbXBvcnQgc3RyaWtldGhyb3VnaCBmcm9tICcuL3N0cmlrZXRocm91Z2guanMnXG5pbXBvcnQgdGFibGVzIGZyb20gJy4vdGFibGVzLmpzJ1xuaW1wb3J0IHRhc2tMaXN0SXRlbXMgZnJvbSAnLi90YXNrLWxpc3QtaXRlbXMuanMnXG5cbmZ1bmN0aW9uIGdmbSAodHVybmRvd25TZXJ2aWNlKSB7XG4gIHR1cm5kb3duU2VydmljZS51c2UoW1xuICAgIGhpZ2hsaWdodGVkQ29kZUJsb2NrLFxuICAgIHN0cmlrZXRocm91Z2gsXG4gICAgdGFibGVzLFxuICAgIHRhc2tMaXN0SXRlbXNcbiAgXSlcbn1cblxuZXhwb3J0IHsgZ2ZtLCBoaWdobGlnaHRlZENvZGVCbG9jaywgc3RyaWtldGhyb3VnaCwgdGFibGVzLCB0YXNrTGlzdEl0ZW1zIH1cbmV4cG9ydCBkZWZhdWx0IGdmbSAiLCAiLyoqXG4gKiBQbHVnaW46IENvbmZsdWVuY2UgUGFuZWwgTWFjcm9zXG4gKiBDb252ZXJ0cyBpbmZvL3dhcm5pbmcvbm90ZS90aXAgcGFuZWxzIHRvIGJsb2NrcXVvdGUgZm9ybWF0LlxuICogQGltcGxlbWVudHMge1R1cm5kb3duUGx1Z2lufVxuICovXG5leHBvcnQgZnVuY3Rpb24gY29uZmx1ZW5jZVBhbmVsc1BsdWdpbih0dXJuZG93blNlcnZpY2UpIHtcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VQYW5lbCcsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgaWYgKG5vZGUubm9kZU5hbWUgIT09ICdESVYnKSByZXR1cm4gZmFsc2U7XG4gICAgICBjb25zdCBjbCA9IG5vZGUuY2xhc3NMaXN0O1xuICAgICAgcmV0dXJuIChcbiAgICAgICAgY2wuY29udGFpbnMoJ2NvbmZsdWVuY2UtaW5mb3JtYXRpb24tbWFjcm8nKSB8fFxuICAgICAgICBjbC5jb250YWlucygncGFuZWwnKSB8fFxuICAgICAgICBjbC5jb250YWlucygnY29uZmx1ZW5jZS1pbmZvcm1hdGlvbi1tYWNyby1pbmZvcm1hdGlvbicpIHx8XG4gICAgICAgIGNsLmNvbnRhaW5zKCdjb25mbHVlbmNlLWluZm9ybWF0aW9uLW1hY3JvLXdhcm5pbmcnKSB8fFxuICAgICAgICBjbC5jb250YWlucygnY29uZmx1ZW5jZS1pbmZvcm1hdGlvbi1tYWNyby1ub3RlJykgfHxcbiAgICAgICAgY2wuY29udGFpbnMoJ2NvbmZsdWVuY2UtaW5mb3JtYXRpb24tbWFjcm8tdGlwJylcbiAgICAgICk7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudChjb250ZW50LCBub2RlKSB7XG4gICAgICBjb25zdCBtYWNyb05hbWUgPVxuICAgICAgICBub2RlLmRhdGFzZXQ/Lm1hY3JvTmFtZSB8fFxuICAgICAgICBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1tYWNyby1uYW1lJykgfHxcbiAgICAgICAgZGV0ZWN0UGFuZWxUeXBlKG5vZGUpO1xuICAgICAgY29uc3QgbGFiZWwgPSBtYWNyb05hbWUudG9VcHBlckNhc2UoKTtcbiAgICAgIGNvbnN0IGJvZHkgPSBjb250ZW50LnRyaW0oKS5yZXBsYWNlKC9cXG4vZywgJ1xcbj4gJyk7XG4gICAgICByZXR1cm4gYFxcbj4gKioke2xhYmVsfToqKiAke2JvZHl9XFxuXFxuYDtcbiAgICB9LFxuICB9KTtcbn1cblxuZnVuY3Rpb24gZGV0ZWN0UGFuZWxUeXBlKG5vZGUpIHtcbiAgY29uc3QgY2wgPSBub2RlLmNsYXNzTGlzdDtcbiAgaWYgKGNsLmNvbnRhaW5zKCdjb25mbHVlbmNlLWluZm9ybWF0aW9uLW1hY3JvLXdhcm5pbmcnKSkgcmV0dXJuICd3YXJuaW5nJztcbiAgaWYgKGNsLmNvbnRhaW5zKCdjb25mbHVlbmNlLWluZm9ybWF0aW9uLW1hY3JvLW5vdGUnKSkgcmV0dXJuICdub3RlJztcbiAgaWYgKGNsLmNvbnRhaW5zKCdjb25mbHVlbmNlLWluZm9ybWF0aW9uLW1hY3JvLXRpcCcpKSByZXR1cm4gJ3RpcCc7XG4gIHJldHVybiAnaW5mbyc7XG59XG4iLCAiLyoqXG4gKiBQbHVnaW46IENvbmZsdWVuY2UgQ29kZSBCbG9ja3NcbiAqIENvbnZlcnRzIENvbmZsdWVuY2UgY29kZSBwYW5lbHMvYmxvY2tzIHRvIGZlbmNlZCBjb2RlIGJsb2NrcyAoYGBgKS5cbiAqIFN1cHBvcnRzIGJvdGggU2VydmVyL0RDIGFuZCBDbG91ZCBIVE1MIHN0cnVjdHVyZXMuXG4gKiBAaW1wbGVtZW50cyB7VHVybmRvd25QbHVnaW59XG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb25mbHVlbmNlQ29kZVBsdWdpbih0dXJuZG93blNlcnZpY2UpIHtcbiAgLy8gXHUyNTAwXHUyNTAwIFJ1bGUgMTogQ29uZmx1ZW5jZSBTZXJ2ZXIvREMgXHUyMDE0IGRpdi5jb2RlLnBhbmVsIFx1MjUwMFx1MjUwMFxuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnY29uZmx1ZW5jZUNvZGVQYW5lbCcsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgcmV0dXJuIChcbiAgICAgICAgbm9kZS5ub2RlTmFtZSA9PT0gJ0RJVicgJiZcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuY29udGFpbnMoJ2NvZGUnKSAmJlxuICAgICAgICBub2RlLmNsYXNzTGlzdC5jb250YWlucygncGFuZWwnKVxuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICBjb25zdCBwYXJhbVN0ciA9XG4gICAgICAgIG5vZGUucXVlcnlTZWxlY3RvcignLmNvZGUnKT8uZGF0YXNldD8uc3ludGF4aGlnaGxpZ2h0ZXJQYXJhbXMgfHwgJyc7XG4gICAgICBjb25zdCBsYW5nID0gZXh0cmFjdExhbmcocGFyYW1TdHIpO1xuICAgICAgY29uc3QgY29kZUVsID0gbm9kZS5xdWVyeVNlbGVjdG9yKCdwcmUnKTtcbiAgICAgIGNvbnN0IGNvZGUgPSBjb2RlRWwgPyBjb2RlRWwudGV4dENvbnRlbnQgOiBfY29udGVudC50cmltKCk7XG4gICAgICByZXR1cm4gYFxcblxcYFxcYFxcYCR7bGFuZ31cXG4ke2NvZGV9XFxuXFxgXFxgXFxgXFxuYDtcbiAgICB9LFxuICB9KTtcblxuICAvLyBcdTI1MDBcdTI1MDAgUnVsZSAyOiBDb25mbHVlbmNlIENsb3VkIFx1MjAxNCBkaXZbZGF0YS1ub2RlLXR5cGU9XCJjb2RlQmxvY2tcIl0gXHUyNTAwXHUyNTAwXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlQ2xvdWRDb2RlQmxvY2snLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIHJldHVybiAoXG4gICAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdESVYnICYmXG4gICAgICAgIChub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1ub2RlLXR5cGUnKSA9PT0gJ2NvZGVCbG9jaycgfHxcbiAgICAgICAgIG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCdjb2RlLWJsb2NrJykpXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIGNvbnN0IGxhbmcgPVxuICAgICAgICBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1sYW5ndWFnZScpIHx8XG4gICAgICAgIG5vZGUuZGF0YXNldD8ubGFuZ3VhZ2UgfHxcbiAgICAgICAgJyc7XG4gICAgICBjb25zdCBjb2RlID0gZXh0cmFjdENvZGVUZXh0KG5vZGUpO1xuICAgICAgcmV0dXJuIGBcXG5cXGBcXGBcXGAke2xhbmd9XFxuJHtjb2RlfVxcblxcYFxcYFxcYFxcbmA7XG4gICAgfSxcbiAgfSk7XG5cbiAgLy8gXHUyNTAwXHUyNTAwIFJ1bGUgMzogQ29uZmx1ZW5jZSBtYWNybyB0YWJsZS1iYXNlZCBjb2RlIGJsb2NrcyBcdTI1MDBcdTI1MDBcbiAgLy8gPHRhYmxlIGRhdGEtbWFjcm8tbmFtZT1cImNvZGVcIj4gb3Igd2l0aCBjbGFzcyBcInd5c2l3eWctbWFjcm9cIlxuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnY29uZmx1ZW5jZUNvZGVNYWNyb1RhYmxlJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICBpZiAobm9kZS5ub2RlTmFtZSAhPT0gJ1RBQkxFJykgcmV0dXJuIGZhbHNlO1xuICAgICAgcmV0dXJuIChcbiAgICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtbWFjcm8tbmFtZScpID09PSAnY29kZScgfHxcbiAgICAgICAgKG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCd3eXNpd3lnLW1hY3JvJykgJiZcbiAgICAgICAgIG5vZGUucXVlcnlTZWxlY3RvcigncHJlJykpXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIGNvbnN0IHBhcmFtU3RyID1cbiAgICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtbWFjcm8tcGFyYW1ldGVycycpIHx8XG4gICAgICAgIG5vZGUuZ2V0QXR0cmlidXRlKCdkYXRhLXN5bnRheGhpZ2hsaWdodGVyLXBhcmFtcycpIHx8ICcnO1xuICAgICAgY29uc3QgbGFuZyA9IGV4dHJhY3RMYW5nKHBhcmFtU3RyKTtcbiAgICAgIGNvbnN0IHByZSA9IG5vZGUucXVlcnlTZWxlY3RvcigncHJlJyk7XG4gICAgICBjb25zdCBjb2RlID0gcHJlID8gcHJlLnRleHRDb250ZW50IDogX2NvbnRlbnQudHJpbSgpO1xuICAgICAgcmV0dXJuIGBcXG5cXGBcXGBcXGAke2xhbmd9XFxuJHtjb2RlfVxcblxcYFxcYFxcYFxcbmA7XG4gICAgfSxcbiAgfSk7XG5cbiAgLy8gXHUyNTAwXHUyNTAwIFJ1bGUgNDogcHJlIHdpdGggQ29uZmx1ZW5jZS1zcGVjaWZpYyBhdHRyaWJ1dGVzIFx1MjUwMFx1MjUwMFxuICAvLyBDYXRjaGVzIDxwcmU+IHdpdGggZGF0YS1zeW50YXhoaWdobGlnaHRlci1wYXJhbXMgb3IgY2xhc3M9XCJzeW50YXhoaWdobGlnaHRlci0qXCJcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VQcmVCbG9jaycsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgaWYgKG5vZGUubm9kZU5hbWUgIT09ICdQUkUnKSByZXR1cm4gZmFsc2U7XG4gICAgICByZXR1cm4gISEoXG4gICAgICAgIG5vZGUuZ2V0QXR0cmlidXRlKCdkYXRhLXN5bnRheGhpZ2hsaWdodGVyLXBhcmFtcycpIHx8XG4gICAgICAgIG5vZGUuY2xhc3NOYW1lLm1hdGNoKC9zeW50YXhoaWdobGlnaHRlci8pIHx8XG4gICAgICAgIC8vIENvbmZsdWVuY2UgQ2xvdWQ6IDxwcmU+IGluc2lkZSBjb2RlQmxvY2sgd3JhcHBlciAoYWxyZWFkeSBoYW5kbGVkIGJ5IHJ1bGUgMixcbiAgICAgICAgLy8gYnV0IGNhdGNoIHN0YW5kYWxvbmUgb25lcylcbiAgICAgICAgbm9kZS5wYXJlbnRFbGVtZW50Py5nZXRBdHRyaWJ1dGUoJ2RhdGEtbm9kZS10eXBlJykgPT09ICdjb2RlQmxvY2snXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIC8vIFNraXAgaWYgcGFyZW50IGlzIGFscmVhZHkgaGFuZGxlZCBieSBydWxlIDJcbiAgICAgIGlmIChub2RlLnBhcmVudEVsZW1lbnQ/LmdldEF0dHJpYnV0ZSgnZGF0YS1ub2RlLXR5cGUnKSA9PT0gJ2NvZGVCbG9jaycpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlOyAvLyBsZXQgcnVsZSAyIGhhbmRsZSBpdFxuICAgICAgfVxuICAgICAgY29uc3QgcGFyYW1TdHIgPSBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1zeW50YXhoaWdobGlnaHRlci1wYXJhbXMnKSB8fCAnJztcbiAgICAgIGNvbnN0IGxhbmcgPSBleHRyYWN0TGFuZyhwYXJhbVN0cik7XG4gICAgICBjb25zdCBjb2RlID0gbm9kZS50ZXh0Q29udGVudDtcbiAgICAgIHJldHVybiBgXFxuXFxgXFxgXFxgJHtsYW5nfVxcbiR7Y29kZX1cXG5cXGBcXGBcXGBcXG5gO1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIFx1MjUwMFx1MjUwMCBSdWxlIDU6IEdlbmVyaWMgPHByZT48Y29kZT4gXHUyMDE0IGltcHJvdmUgVHVybmRvd24ncyBkZWZhdWx0IFx1MjUwMFx1MjUwMFxuICAvLyBUdXJuZG93biBoYW5kbGVzIHRoaXMgbmF0aXZlbHksIGJ1dCBzb21ldGltZXMgbG9zZXMgbmV3bGluZXNcbiAgLy8gd2hlbiA8Y29kZT4gY29udGFpbnMgPHNwYW4+IHdyYXBwZXJzIChzeW50YXggaGlnaGxpZ2h0aW5nKS5cbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ3ByZUNvZGVXaXRoU3BhbnMnLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIGlmIChub2RlLm5vZGVOYW1lICE9PSAnUFJFJykgcmV0dXJuIGZhbHNlO1xuICAgICAgY29uc3QgY29kZSA9IG5vZGUucXVlcnlTZWxlY3RvcignY29kZScpO1xuICAgICAgaWYgKCFjb2RlKSByZXR1cm4gZmFsc2U7XG4gICAgICAvLyBPbmx5IGludGVyY2VwdCBpZiBjb2RlIGNvbnRhaW5zIGNoaWxkIGVsZW1lbnRzIChzcGFucyBmb3Igc3ludGF4IGhpZ2hsaWdodClcbiAgICAgIHJldHVybiBjb2RlLmNoaWxkcmVuLmxlbmd0aCA+IDA7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudChfY29udGVudCwgbm9kZSkge1xuICAgICAgY29uc3QgY29kZUVsID0gbm9kZS5xdWVyeVNlbGVjdG9yKCdjb2RlJyk7XG4gICAgICBjb25zdCBsYW5nID1cbiAgICAgICAgZXh0cmFjdExhbmdGcm9tQ2xhc3MoY29kZUVsLmNsYXNzTmFtZSkgfHxcbiAgICAgICAgZXh0cmFjdExhbmdGcm9tQ2xhc3Mobm9kZS5jbGFzc05hbWUpIHx8XG4gICAgICAgICcnO1xuICAgICAgY29uc3QgY29kZSA9IGV4dHJhY3RDb2RlVGV4dChub2RlKTtcbiAgICAgIHJldHVybiBgXFxuXFxgXFxgXFxgJHtsYW5nfVxcbiR7Y29kZX1cXG5cXGBcXGBcXGBcXG5gO1xuICAgIH0sXG4gIH0pO1xufVxuXG4vKipcbiAqIEV4dHJhY3QgbGFuZ3VhZ2UgZnJvbSBDb25mbHVlbmNlIHN5bnRheGhpZ2hsaWdodGVyIHBhcmFtcyBzdHJpbmcuXG4gKiBlLmcuIFwiYnJ1c2g6IGJhc2g7IGd1dHRlcjogdHJ1ZVwiIFx1MjE5MiBcImJhc2hcIlxuICovXG5mdW5jdGlvbiBleHRyYWN0TGFuZyhwYXJhbVN0cikge1xuICBjb25zdCBtYXRjaCA9IHBhcmFtU3RyLm1hdGNoKC9icnVzaDpcXHMqKFxcdyspLyk7XG4gIHJldHVybiBtYXRjaCA/IG5vcm1hbGl6ZUxhbmd1YWdlKG1hdGNoWzFdKSA6ICcnO1xufVxuXG4vKipcbiAqIEV4dHJhY3QgbGFuZ3VhZ2UgZnJvbSBDU1MgY2xhc3MgbmFtZXMuXG4gKiBlLmcuIFwibGFuZ3VhZ2UtYmFzaFwiLCBcImxhbmctanNcIiwgXCJicnVzaC1weXRob25cIlxuICovXG5mdW5jdGlvbiBleHRyYWN0TGFuZ0Zyb21DbGFzcyhjbGFzc05hbWUpIHtcbiAgaWYgKCFjbGFzc05hbWUpIHJldHVybiAnJztcbiAgY29uc3QgbWF0Y2ggPSBjbGFzc05hbWUubWF0Y2goLyg/Omxhbmd1YWdlfGxhbmd8YnJ1c2gpLShcXHcrKS8pO1xuICByZXR1cm4gbWF0Y2ggPyBub3JtYWxpemVMYW5ndWFnZShtYXRjaFsxXSkgOiAnJztcbn1cblxuLyoqXG4gKiBOb3JtYWxpemUgY29tbW9uIGxhbmd1YWdlIGFsaWFzZXMgdG8gc3RhbmRhcmQgbmFtZXMuXG4gKi9cbmZ1bmN0aW9uIG5vcm1hbGl6ZUxhbmd1YWdlKGxhbmcpIHtcbiAgY29uc3QgYWxpYXNlcyA9IHtcbiAgICBqczogJ2phdmFzY3JpcHQnLFxuICAgIHRzOiAndHlwZXNjcmlwdCcsXG4gICAgcHk6ICdweXRob24nLFxuICAgIHJiOiAncnVieScsXG4gICAgc2g6ICdiYXNoJyxcbiAgICBzaGVsbDogJ2Jhc2gnLFxuICAgIHltbDogJ3lhbWwnLFxuICB9O1xuICByZXR1cm4gYWxpYXNlc1tsYW5nLnRvTG93ZXJDYXNlKCldIHx8IGxhbmcudG9Mb3dlckNhc2UoKTtcbn1cblxuLyoqXG4gKiBFeHRyYWN0IHBsYWluIHRleHQgY29kZSBmcm9tIGEgbm9kZSwgcHJlc2VydmluZyBsaW5lIGJyZWFrcy5cbiAqIEhhbmRsZXMgPHNwYW4+LXdyYXBwZWQgbGluZXMsIDxicj4gdGFncywgYW5kIHBsYWluIHRleHQuXG4gKi9cbmZ1bmN0aW9uIGV4dHJhY3RDb2RlVGV4dChub2RlKSB7XG4gIGNvbnN0IGNvZGVFbCA9IG5vZGUucXVlcnlTZWxlY3RvcignY29kZScpIHx8IG5vZGUucXVlcnlTZWxlY3RvcigncHJlJykgfHwgbm9kZTtcblxuICAvLyBJZiBpdCBoYXMgY2hpbGQgZWxlbWVudHMgKHNwYW5zIGZvciBzeW50YXggaGlnaGxpZ2h0aW5nKSwgd2FsayB0aGUgRE9NXG4gIGlmIChjb2RlRWwuY2hpbGRyZW4ubGVuZ3RoID4gMCkge1xuICAgIGxldCB0ZXh0ID0gJyc7XG4gICAgZm9yIChjb25zdCBjaGlsZCBvZiBjb2RlRWwuY2hpbGROb2Rlcykge1xuICAgICAgaWYgKGNoaWxkLm5vZGVUeXBlID09PSAzKSB7XG4gICAgICAgIC8vIFRleHQgbm9kZVxuICAgICAgICB0ZXh0ICs9IGNoaWxkLnRleHRDb250ZW50O1xuICAgICAgfSBlbHNlIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0JSJykge1xuICAgICAgICB0ZXh0ICs9ICdcXG4nO1xuICAgICAgfSBlbHNlIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ1NQQU4nIHx8IGNoaWxkLm5vZGVOYW1lID09PSAnRElWJykge1xuICAgICAgICAvLyBTcGFuLXdyYXBwZWQgbGluZSBvciBkaXYgbGluZVxuICAgICAgICB0ZXh0ICs9IGNoaWxkLnRleHRDb250ZW50O1xuICAgICAgICAvLyBBZGQgbmV3bGluZSBhZnRlciBibG9jay1sZXZlbCBlbGVtZW50cyBvciBpZiBuZXh0IHNpYmxpbmcgaXNuJ3QgaW5saW5lXG4gICAgICAgIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0RJVicpIHtcbiAgICAgICAgICB0ZXh0ICs9ICdcXG4nO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0ZXh0ICs9IGNoaWxkLnRleHRDb250ZW50O1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdGV4dC5yZXBsYWNlKC9cXG4kLywgJycpOyAvLyB0cmltIHRyYWlsaW5nIG5ld2xpbmVcbiAgfVxuXG4gIHJldHVybiBjb2RlRWwudGV4dENvbnRlbnQ7XG59XG4iLCAiLyoqXG4gKiBQbHVnaW46IENvbmZsdWVuY2UgVGFibGVzXG4gKiBIYW5kbGVzIENvbmZsdWVuY2UgQ2xvdWQgdGFibGVzIHdoZXJlOlxuICogLSBIZWFkZXIgcm93ICg8dGg+KSBpcyBpbnNpZGUgPHRib2R5PiAobm8gPHRoZWFkPilcbiAqIC0gQ2VsbHMgY29udGFpbiA8cD4sIDxkaXY+LCBvciBvdGhlciBibG9jay1sZXZlbCB3cmFwcGVyc1xuICogLSBUYWJsZSBtYXkgYmUgbmVzdGVkIGluc2lkZSBjb250YWluZXIgZGl2c1xuICpcbiAqIFRoaXMgcnVsZSB0YWtlcyBwcmlvcml0eSBvdmVyIHRoZSBHRk0gdGFibGUgcnVsZXMgYnkgcHJvY2Vzc2luZ1xuICogdGhlIDx0YWJsZT4gZWxlbWVudCBkaXJlY3RseSBhbmQgZXh0cmFjdGluZyBjbGVhbiBjb250ZW50LlxuICogQGltcGxlbWVudHMge1R1cm5kb3duUGx1Z2lufVxuICovXG5leHBvcnQgZnVuY3Rpb24gY29uZmx1ZW5jZVRhYmxlc1BsdWdpbih0dXJuZG93blNlcnZpY2UpIHtcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VUYWJsZScsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgaWYgKG5vZGUubm9kZU5hbWUgIT09ICdUQUJMRScpIHJldHVybiBmYWxzZTtcbiAgICAgIGlmICghbm9kZS5yb3dzIHx8IG5vZGUucm93cy5sZW5ndGggPT09IDApIHJldHVybiBmYWxzZTtcbiAgICAgIC8vIFNraXAgZHVwbGljYXRlIHN0aWNreSBoZWFkZXIgdGFibGVzIChDb25mbHVlbmNlIHJlbmRlcnMgMiBjb3BpZXMpXG4gICAgICBjb25zdCB3cmFwcGVyID0gbm9kZS5jbG9zZXN0KCcucG0tdGFibGUtc3RpY2t5LXdyYXBwZXInKTtcbiAgICAgIGlmICh3cmFwcGVyKSByZXR1cm4gZmFsc2U7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICBjb25zdCByb3dzID0gZXh0cmFjdFJvd3Mobm9kZSk7XG4gICAgICBpZiAocm93cy5sZW5ndGggPT09IDApIHJldHVybiAnJztcblxuICAgICAgLy8gRGV0ZWN0IGhlYWRlciByb3c6IGZpcnN0IHJvdyB3aXRoIGFsbCA8dGg+IGNlbGxzLCBvciA8dGhlYWQ+IHJvd1xuICAgICAgbGV0IGhlYWRlclJvdyA9IG51bGw7XG4gICAgICBsZXQgYm9keVJvd3MgPSByb3dzO1xuXG4gICAgICBpZiAocm93cy5sZW5ndGggPiAwICYmIHJvd3NbMF0uaXNIZWFkZXIpIHtcbiAgICAgICAgaGVhZGVyUm93ID0gcm93c1swXTtcbiAgICAgICAgYm9keVJvd3MgPSByb3dzLnNsaWNlKDEpO1xuICAgICAgfVxuXG4gICAgICAvLyBJZiBubyBoZWFkZXIgZGV0ZWN0ZWQgYnV0IHRhYmxlIGhhcyByb3dzLCB1c2UgZmlyc3Qgcm93IGFzIGhlYWRlclxuICAgICAgLy8gKE1hcmtkb3duIHJlcXVpcmVzIGEgaGVhZGVyIHJvdylcbiAgICAgIGlmICghaGVhZGVyUm93ICYmIGJvZHlSb3dzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgaGVhZGVyUm93ID0gYm9keVJvd3NbMF07XG4gICAgICAgIGJvZHlSb3dzID0gYm9keVJvd3Muc2xpY2UoMSk7XG4gICAgICB9XG5cbiAgICAgIGlmICghaGVhZGVyUm93KSByZXR1cm4gJyc7XG5cbiAgICAgIC8vIERldGVybWluZSBjb2x1bW4gY291bnQgZnJvbSB0aGUgd2lkZXN0IHJvd1xuICAgICAgY29uc3QgY29sQ291bnQgPSBNYXRoLm1heChcbiAgICAgICAgaGVhZGVyUm93LmNlbGxzLmxlbmd0aCxcbiAgICAgICAgLi4uYm9keVJvd3MubWFwKChyKSA9PiByLmNlbGxzLmxlbmd0aClcbiAgICAgICk7XG5cbiAgICAgIGlmIChjb2xDb3VudCA9PT0gMCkgcmV0dXJuICcnO1xuXG4gICAgICAvLyBQYWQgcm93cyB0byBjb25zaXN0ZW50IGNvbHVtbiBjb3VudFxuICAgICAgY29uc3QgcGFkUm93ID0gKGNlbGxzKSA9PiB7XG4gICAgICAgIHdoaWxlIChjZWxscy5sZW5ndGggPCBjb2xDb3VudCkgY2VsbHMucHVzaCgnJyk7XG4gICAgICAgIHJldHVybiBjZWxscztcbiAgICAgIH07XG5cbiAgICAgIC8vIEJ1aWxkIG1hcmtkb3duIHRhYmxlXG4gICAgICBjb25zdCBsaW5lcyA9IFtdO1xuXG4gICAgICAvLyBIZWFkZXJcbiAgICAgIGNvbnN0IGhDZWxscyA9IHBhZFJvdyhbLi4uaGVhZGVyUm93LmNlbGxzXSk7XG4gICAgICBsaW5lcy5wdXNoKCd8ICcgKyBoQ2VsbHMuam9pbignIHwgJykgKyAnIHwnKTtcblxuICAgICAgLy8gU2VwYXJhdG9yXG4gICAgICBsaW5lcy5wdXNoKCd8ICcgKyBoQ2VsbHMubWFwKCgpID0+ICctLS0nKS5qb2luKCcgfCAnKSArICcgfCcpO1xuXG4gICAgICAvLyBCb2R5IHJvd3NcbiAgICAgIGZvciAoY29uc3Qgcm93IG9mIGJvZHlSb3dzKSB7XG4gICAgICAgIGNvbnN0IGJDZWxscyA9IHBhZFJvdyhbLi4ucm93LmNlbGxzXSk7XG4gICAgICAgIGxpbmVzLnB1c2goJ3wgJyArIGJDZWxscy5qb2luKCcgfCAnKSArICcgfCcpO1xuICAgICAgfVxuXG4gICAgICByZXR1cm4gJ1xcblxcbicgKyBsaW5lcy5qb2luKCdcXG4nKSArICdcXG5cXG4nO1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIFByZXZlbnQgR0ZNIHRhYmxlIHJ1bGVzIGZyb20gYWxzbyBwcm9jZXNzaW5nIHRhYmxlIHBhcnRzXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlVGFibGVTZWN0aW9uJywge1xuICAgIGZpbHRlcjogWyd0aGVhZCcsICd0Ym9keScsICd0Zm9vdCddLFxuICAgIHJlcGxhY2VtZW50KGNvbnRlbnQpIHtcbiAgICAgIHJldHVybiBjb250ZW50O1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIFN0cmlwIGR1cGxpY2F0ZSBzdGlja3kgaGVhZGVyIHRhYmxlcyAoQ29uZmx1ZW5jZSByZW5kZXJzIGhlYWRlciB0d2ljZSlcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VTdGlja3lIZWFkZXInLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIGlmIChub2RlLm5vZGVOYW1lICE9PSAnRElWJykgcmV0dXJuIGZhbHNlO1xuICAgICAgcmV0dXJuIG5vZGUuY2xhc3NMaXN0Py5jb250YWlucygncG0tdGFibGUtc3RpY2t5LXdyYXBwZXInKSB8fFxuICAgICAgICAobm9kZS5jbGFzc0xpc3Q/LmNvbnRhaW5zKCdwbS10YWJsZS1jb250YWluZXInKSAmJiBub2RlLmNsYXNzTGlzdD8uY29udGFpbnMoJ2lzLXN0aWNreScpKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KCkge1xuICAgICAgcmV0dXJuICcnOyAvLyBkaXNjYXJkIGVudGlyZWx5IFx1MjAxNCB0aGUgcmVhbCB0YWJsZSBpcyBpbiBwbS10YWJsZS13cmFwcGVyXG4gICAgfSxcbiAgfSk7XG59XG5cbi8qKlxuICogRXh0cmFjdCByb3dzIGZyb20gYSB0YWJsZSBlbGVtZW50LCBwcmVzZXJ2aW5nIGhlYWRlci9ib2R5IGRpc3RpbmN0aW9uLlxuICovXG5mdW5jdGlvbiBleHRyYWN0Um93cyh0YWJsZSkge1xuICBjb25zdCByb3dzID0gW107XG5cbiAgZm9yIChjb25zdCB0ciBvZiBBcnJheS5mcm9tKHRhYmxlLnF1ZXJ5U2VsZWN0b3JBbGwoJ3RyJykpKSB7XG4gICAgaWYgKHRyLnBhcmVudE5vZGUgIT09IHRhYmxlICYmIHRyLnBhcmVudE5vZGUucGFyZW50Tm9kZSAhPT0gdGFibGUpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGNlbGxzID0gW107XG4gICAgbGV0IGlzSGVhZGVyID0gZmFsc2U7XG4gICAgbGV0IHRoQ291bnQgPSAwO1xuICAgIGxldCBjZWxsQ291bnQgPSAwO1xuXG4gICAgZm9yIChjb25zdCBjaGlsZCBvZiBBcnJheS5mcm9tKHRyLmNoaWxkTm9kZXMpKSB7XG4gICAgICBpZiAoY2hpbGQubm9kZVR5cGUgIT09IDEpIGNvbnRpbnVlOyAvLyBza2lwIHRleHQgbm9kZXNcbiAgICAgIGlmIChjaGlsZC5ub2RlTmFtZSAhPT0gJ1REJyAmJiBjaGlsZC5ub2RlTmFtZSAhPT0gJ1RIJykgY29udGludWU7XG5cbiAgICAgIGNlbGxDb3VudCsrO1xuICAgICAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnVEgnKSB0aENvdW50Kys7XG5cbiAgICAgIGNvbnN0IHRleHQgPSBjbGVhbkNlbGxDb250ZW50KGNoaWxkKTtcbiAgICAgIGNlbGxzLnB1c2godGV4dCk7XG4gICAgfVxuXG4gICAgLy8gQSBoZWFkZXIgcm93ID0gYWxsIGNlbGxzIGFyZSA8dGg+LCBvciByb3cgaXMgaW5zaWRlIDx0aGVhZD5cbiAgICBpZiAoY2VsbENvdW50ID4gMCAmJiB0aENvdW50ID09PSBjZWxsQ291bnQpIGlzSGVhZGVyID0gdHJ1ZTtcbiAgICBpZiAodHIucGFyZW50Tm9kZT8ubm9kZU5hbWUgPT09ICdUSEVBRCcpIGlzSGVhZGVyID0gdHJ1ZTtcblxuICAgIGlmIChjZWxscy5sZW5ndGggPiAwKSB7XG4gICAgICByb3dzLnB1c2goeyBjZWxscywgaXNIZWFkZXIgfSk7XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIHJvd3M7XG59XG5cbi8qKlxuICogRXh0cmFjdCBjbGVhbiB0ZXh0IGZyb20gYSB0YWJsZSBjZWxsLlxuICogSGFuZGxlcyA8cD4sIDxkaXY+LCA8c3Bhbj4sIGlubGluZSBjb2RlLCBsaW5rcywgaW1hZ2VzLCBhbmQgQ29uZmx1ZW5jZSBtZWRpYSB3cmFwcGVycy5cbiAqL1xuZnVuY3Rpb24gY2xlYW5DZWxsQ29udGVudChjZWxsKSB7XG4gIC8vIFByaW9yaXR5OiBjaGVjayBmb3IgYW55IDxpbWc+IGFueXdoZXJlIGluIHRoZSBjZWxsIGZpcnN0LlxuICAvLyBDb25mbHVlbmNlIHdyYXBzIGltYWdlcyBpbiBkZWVwIHN0cnVjdHVyZXMgKG1lZGlhU2luZ2xlID4gYSA+IGRpdiA+IC4uLiksXG4gIC8vIGFuZCB0aGUgdmlzaWJsZSB0ZXh0IGlzIGp1c3QgXCJPcGVuIGltYWdlLXh4eC5wbmdcIiB3aGljaCBpcyB1c2VsZXNzLlxuICBjb25zdCBpbWdzID0gY2VsbC5xdWVyeVNlbGVjdG9yQWxsKCdpbWcnKTtcbiAgaWYgKGltZ3MubGVuZ3RoID4gMCkge1xuICAgIGNvbnN0IHBhcnRzID0gW107XG4gICAgLy8gQ29sbGVjdCBhbGwgaW1hZ2VzXG4gICAgZm9yIChjb25zdCBpbWcgb2YgQXJyYXkuZnJvbShpbWdzKSkge1xuICAgICAgY29uc3QgYWx0ID0gaW1nLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgICBjb25zdCBzcmMgPSBpbWcuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXNyYycpIHx8ICcnO1xuICAgICAgaWYgKHNyYykgcGFydHMucHVzaChgIVske2FsdH1dKCR7c3JjfSlgKTtcbiAgICB9XG4gICAgLy8gQWxzbyBjb2xsZWN0IG5vbi1pbWFnZSB0ZXh0IGZyb20gdGhlIGNlbGwgKHRoZXJlIG1heSBiZSBtaXhlZCBjb250ZW50KVxuICAgIGNvbnN0IHRleHRPbmx5ID0gZXh0cmFjdE5vbkltYWdlVGV4dChjZWxsKTtcbiAgICBpZiAodGV4dE9ubHkpIHBhcnRzLnVuc2hpZnQodGV4dE9ubHkpO1xuICAgIHJldHVybiBwYXJ0cy5qb2luKCcgJylcbiAgICAgIC5yZXBsYWNlKC9cXG4vZywgJyAnKVxuICAgICAgLnJlcGxhY2UoL1xccysvZywgJyAnKVxuICAgICAgLnRyaW0oKVxuICAgICAgLnJlcGxhY2UoL1xcfC9nLCAnXFxcXHwnKTtcbiAgfVxuXG4gIC8vIE5vIGltYWdlcyBcdTIwMTQgcHJvY2VzcyBjaGlsZHJlbiBub3JtYWxseVxuICBsZXQgdGV4dCA9ICcnO1xuXG4gIGZvciAoY29uc3QgY2hpbGQgb2YgQXJyYXkuZnJvbShjZWxsLmNoaWxkTm9kZXMpKSB7XG4gICAgdGV4dCArPSBwcm9jZXNzTm9kZShjaGlsZCk7XG4gIH1cblxuICAvLyBDbGVhbiB1cDogY29sbGFwc2Ugd2hpdGVzcGFjZSwgdHJpbSwgZXNjYXBlIHBpcGVzXG4gIHJldHVybiB0ZXh0XG4gICAgLnJlcGxhY2UoL1xcbi9nLCAnICcpXG4gICAgLnJlcGxhY2UoL1xccysvZywgJyAnKVxuICAgIC50cmltKClcbiAgICAucmVwbGFjZSgvXFx8L2csICdcXFxcfCcpO1xufVxuXG4vKipcbiAqIEV4dHJhY3QgdGV4dCBjb250ZW50IGZyb20gYSBjZWxsLCBleGNsdWRpbmcgYW55IDxpbWc+IGVsZW1lbnRzLFxuICogQ29uZmx1ZW5jZSBtZWRpYSB3cmFwcGVycywgc29ydGluZyBpY29ucywgYW5kIGZhbGxiYWNrIGJ1dHRvbnMuXG4gKi9cbmZ1bmN0aW9uIGV4dHJhY3ROb25JbWFnZVRleHQoY2VsbCkge1xuICBjb25zdCBjbG9uZSA9IGNlbGwuY2xvbmVOb2RlKHRydWUpO1xuICAvLyBSZW1vdmUgaW1hZ2VzLCBtZWRpYSB3cmFwcGVycywgc29ydGluZyBpY29ucywgYW5kIGZhbGxiYWNrIGJ1dHRvbnNcbiAgY29uc3QgcmVtb3ZlU2VsZWN0b3JzID0gW1xuICAgICdpbWcnLFxuICAgICdbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYVNpbmdsZVwiXScsXG4gICAgJ1tkYXRhLW5vZGUtdHlwZT1cIm1lZGlhXCJdJyxcbiAgICAnZmlndXJlJywgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAvLyBzb3J0aW5nIGljb25zIGluIGhlYWRlcnNcbiAgICAnYnV0dG9uJywgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAvLyBcIk9wZW4gaW1hZ2UteHh4XCIgZmFsbGJhY2sgYnV0dG9uc1xuICAgICcuYWstcmVuZGVyZXItdGFibGVIZWFkZXItc29ydGluZy1pY29uJywgICAgIC8vIHNvcnRpbmcgaWNvbiB3cmFwcGVyc1xuICAgICdbZGF0YS10ZXN0aWQ9XCJtZWRpYS1iYWRnZXNcIl0nLCAgICAgICAgICAgICAgLy8gbWVkaWEgYmFkZ2Ugb3ZlcmxheXNcbiAgXS5qb2luKCcsICcpO1xuICBmb3IgKGNvbnN0IGVsIG9mIEFycmF5LmZyb20oY2xvbmUucXVlcnlTZWxlY3RvckFsbChyZW1vdmVTZWxlY3RvcnMpKSkge1xuICAgIGVsLnJlbW92ZSgpO1xuICB9XG4gIC8vIFJlbW92ZSBcIk9wZW4gaW1hZ2UtLi4uXCIgb3IgXCJPcGVuIFNjcmVlbnNob3QuLi5cIiB0ZXh0IGxlZnQgYnkgQ29uZmx1ZW5jZVxuICBjb25zdCB0ZXh0ID0gY2xvbmUudGV4dENvbnRlbnRcbiAgICAucmVwbGFjZSgvT3BlbiAoaW1hZ2V8U2NyZWVuc2hvdClbXlxcbl0qL2csICcnKVxuICAgIC50cmltKCk7XG4gIHJldHVybiB0ZXh0O1xufVxuXG4vKipcbiAqIFByb2Nlc3MgYSBzaW5nbGUgRE9NIG5vZGUgaW50byBtYXJrZG93biB0ZXh0LlxuICovXG5mdW5jdGlvbiBwcm9jZXNzTm9kZShjaGlsZCkge1xuICBpZiAoY2hpbGQubm9kZVR5cGUgPT09IDMpIHtcbiAgICByZXR1cm4gY2hpbGQudGV4dENvbnRlbnQ7XG4gIH1cbiAgLy8gU2tpcCBDb25mbHVlbmNlIFVJIGVsZW1lbnRzIChzb3J0aW5nIGljb25zLCBmYWxsYmFjayBidXR0b25zLCBtZWRpYSBiYWRnZXMpXG4gIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0ZJR1VSRScpIHJldHVybiAnJztcbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQlVUVE9OJykgcmV0dXJuICcnO1xuICBpZiAoY2hpbGQuZ2V0QXR0cmlidXRlPy4oJ2RhdGEtdGVzdGlkJykgPT09ICdtZWRpYS1iYWRnZXMnKSByZXR1cm4gJyc7XG4gIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ1AnKSB7XG4gICAgcmV0dXJuICcgJyArIGNsZWFuSW5saW5lQ29udGVudChjaGlsZCk7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQlInKSB7XG4gICAgcmV0dXJuICcgJztcbiAgfVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdDT0RFJykge1xuICAgIHJldHVybiAnYCcgKyBjaGlsZC50ZXh0Q29udGVudCArICdgJztcbiAgfVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdQUkUnKSB7XG4gICAgcmV0dXJuICdgJyArIGNoaWxkLnRleHRDb250ZW50LnRyaW0oKSArICdgJztcbiAgfVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdBJykge1xuICAgIC8vIENoZWNrIGlmIGxpbmsgd3JhcHMgYW4gaW1hZ2VcbiAgICBjb25zdCBpbWcgPSBjaGlsZC5xdWVyeVNlbGVjdG9yKCdpbWcnKTtcbiAgICBpZiAoaW1nKSB7XG4gICAgICBjb25zdCBhbHQgPSBpbWcuZ2V0QXR0cmlidXRlKCdhbHQnKSB8fCAnJztcbiAgICAgIGNvbnN0IHNyYyA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyYycpIHx8IGltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3JjJykgfHwgJyc7XG4gICAgICByZXR1cm4gc3JjID8gYCFbJHthbHR9XSgke3NyY30pYCA6ICcnO1xuICAgIH1cbiAgICBjb25zdCBocmVmID0gY2hpbGQuZ2V0QXR0cmlidXRlKCdocmVmJykgfHwgJyc7XG4gICAgY29uc3QgbGlua1RleHQgPSBjaGlsZC50ZXh0Q29udGVudC50cmltKCk7XG4gICAgcmV0dXJuIGhyZWYgPyBgWyR7bGlua1RleHR9XSgke2hyZWZ9KWAgOiBsaW5rVGV4dDtcbiAgfVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdTVFJPTkcnIHx8IGNoaWxkLm5vZGVOYW1lID09PSAnQicpIHtcbiAgICByZXR1cm4gJyoqJyArIGNoaWxkLnRleHRDb250ZW50ICsgJyoqJztcbiAgfVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdFTScgfHwgY2hpbGQubm9kZU5hbWUgPT09ICdJJykge1xuICAgIHJldHVybiAnKicgKyBjaGlsZC50ZXh0Q29udGVudCArICcqJztcbiAgfVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdJTUcnKSB7XG4gICAgY29uc3QgYWx0ID0gY2hpbGQuZ2V0QXR0cmlidXRlKCdhbHQnKSB8fCAnJztcbiAgICBjb25zdCBzcmMgPSBjaGlsZC5nZXRBdHRyaWJ1dGUoJ3NyYycpIHx8IGNoaWxkLmdldEF0dHJpYnV0ZSgnZGF0YS1zcmMnKSB8fCAnJztcbiAgICByZXR1cm4gYCFbJHthbHR9XSgke3NyY30pYDtcbiAgfVxuICAvLyBHZW5lcmljOiByZWN1cnNlXG4gIHJldHVybiBjbGVhbklubGluZUNvbnRlbnQoY2hpbGQpO1xufVxuXG4vKipcbiAqIEV4dHJhY3QgaW5saW5lIGNvbnRlbnQgZnJvbSBhbiBlbGVtZW50LCBoYW5kbGluZyBiYXNpYyBmb3JtYXR0aW5nLlxuICovXG5mdW5jdGlvbiBjbGVhbklubGluZUNvbnRlbnQoZWwpIHtcbiAgbGV0IHRleHQgPSAnJztcbiAgZm9yIChjb25zdCBjaGlsZCBvZiBBcnJheS5mcm9tKGVsLmNoaWxkTm9kZXMpKSB7XG4gICAgaWYgKGNoaWxkLm5vZGVUeXBlID09PSAzKSB7XG4gICAgICB0ZXh0ICs9IGNoaWxkLnRleHRDb250ZW50O1xuICAgIH0gZWxzZSBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdDT0RFJykge1xuICAgICAgdGV4dCArPSAnYCcgKyBjaGlsZC50ZXh0Q29udGVudCArICdgJztcbiAgICB9IGVsc2UgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQScpIHtcbiAgICAgIGNvbnN0IGhyZWYgPSBjaGlsZC5nZXRBdHRyaWJ1dGUoJ2hyZWYnKSB8fCAnJztcbiAgICAgIGNvbnN0IGxpbmtUZXh0ID0gY2hpbGQudGV4dENvbnRlbnQudHJpbSgpO1xuICAgICAgdGV4dCArPSBocmVmID8gYFske2xpbmtUZXh0fV0oJHtocmVmfSlgIDogbGlua1RleHQ7XG4gICAgfSBlbHNlIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ1NUUk9ORycgfHwgY2hpbGQubm9kZU5hbWUgPT09ICdCJykge1xuICAgICAgdGV4dCArPSAnKionICsgY2hpbGQudGV4dENvbnRlbnQgKyAnKionO1xuICAgIH0gZWxzZSBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdFTScgfHwgY2hpbGQubm9kZU5hbWUgPT09ICdJJykge1xuICAgICAgdGV4dCArPSAnKicgKyBjaGlsZC50ZXh0Q29udGVudCArICcqJztcbiAgICB9IGVsc2UgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQlInKSB7XG4gICAgICB0ZXh0ICs9ICcgJztcbiAgICB9IGVsc2UgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnSU1HJykge1xuICAgICAgY29uc3QgYWx0ID0gY2hpbGQuZ2V0QXR0cmlidXRlKCdhbHQnKSB8fCAnJztcbiAgICAgIGNvbnN0IHNyYyA9IGNoaWxkLmdldEF0dHJpYnV0ZSgnc3JjJykgfHwgJyc7XG4gICAgICB0ZXh0ICs9IGAhWyR7YWx0fV0oJHtzcmN9KWA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRleHQgKz0gY2hpbGQudGV4dENvbnRlbnQ7XG4gICAgfVxuICB9XG4gIHJldHVybiB0ZXh0O1xufVxuIiwgIi8qKlxuICogUGx1Z2luOiBDb25mbHVlbmNlIFVzZXIgTWVudGlvbnMgJiBTdGF0dXMgTWFjcm9zXG4gKiBDb252ZXJ0cyB1c2VyIGxpbmtzIHRvIEBtZW50aW9ucyBhbmQgc3RhdHVzIGJhZGdlcyB0byBpbmxpbmUgY29kZS5cbiAqIEBpbXBsZW1lbnRzIHtUdXJuZG93blBsdWdpbn1cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbmZsdWVuY2VNZW50aW9uc1BsdWdpbih0dXJuZG93blNlcnZpY2UpIHtcbiAgLy8gVXNlciBtZW50aW9uc1xuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnY29uZmx1ZW5jZU1lbnRpb24nLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIHJldHVybiAoXG4gICAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdBJyAmJlxuICAgICAgICAobm9kZS5jbGFzc0xpc3QuY29udGFpbnMoJ2NvbmZsdWVuY2UtdXNlcmxpbmsnKSB8fFxuICAgICAgICAgIG5vZGUuZGF0YXNldD8udXNlcm5hbWUgIT0gbnVsbClcbiAgICAgICk7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudChfY29udGVudCwgbm9kZSkge1xuICAgICAgY29uc3QgbmFtZSA9IG5vZGUudGV4dENvbnRlbnQudHJpbSgpO1xuICAgICAgcmV0dXJuIGBAJHtuYW1lfWA7XG4gICAgfSxcbiAgfSk7XG5cbiAgLy8gU3RhdHVzIG1hY3JvIChjb2xvcmVkIGxhYmVscyBsaWtlIFwiSU4gUFJPR1JFU1NcIiwgXCJET05FXCIpXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlU3RhdHVzJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICByZXR1cm4gKFxuICAgICAgICBub2RlLm5vZGVOYW1lID09PSAnU1BBTicgJiZcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuY29udGFpbnMoJ3N0YXR1cy1tYWNybycpXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIHJldHVybiBgXFxgJHtub2RlLnRleHRDb250ZW50LnRyaW0oKX1cXGBgO1xuICAgIH0sXG4gIH0pO1xufVxuIiwgIi8qKlxuICogUGx1Z2luOiBKaXJhIElzc3VlIExpbmtzICYgRW1vdGljb25zXG4gKiBDb252ZXJ0cyBpc3N1ZS1saW5rIGFuY2hvcnMgdG8gW0tFWV0odXJsKSBhbmQgZW1vdGljb24gaW1hZ2VzIHRvIHRleHQuXG4gKiBAaW1wbGVtZW50cyB7VHVybmRvd25QbHVnaW59XG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBqaXJhSXNzdWVzUGx1Z2luKHR1cm5kb3duU2VydmljZSkge1xuICAvLyBJc3N1ZSBrZXkgbGlua3MgKGUuZy4gUFJPSi0xMjMpXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdqaXJhSXNzdWVMaW5rJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICByZXR1cm4gKFxuICAgICAgICBub2RlLm5vZGVOYW1lID09PSAnQScgJiZcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuY29udGFpbnMoJ2lzc3VlLWxpbmsnKVxuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICBjb25zdCBrZXkgPSBub2RlLmRhdGFzZXQ/Lmlzc3VlS2V5IHx8IG5vZGUudGV4dENvbnRlbnQudHJpbSgpO1xuICAgICAgY29uc3QgaHJlZiA9IG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJykgfHwgJyc7XG4gICAgICByZXR1cm4gYFske2tleX1dKCR7aHJlZn0pYDtcbiAgICB9LFxuICB9KTtcblxuICAvLyBFbW90aWNvbiBpbWFnZXMgXHUyMTkyIGFsdCB0ZXh0XG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdqaXJhRW1vdGljb24nLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIHJldHVybiAoXG4gICAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdJTUcnICYmXG4gICAgICAgIG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCdlbW90aWNvbicpXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIHJldHVybiBub2RlLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgfSxcbiAgfSk7XG59XG4iLCAiLyoqXG4gKiBQbHVnaW46IEJhc2U2NCBJbWFnZSBJbmxpbmluZ1xuICogUmVwbGFjZXMgPGltZz4gc3JjIHdpdGggZGF0YSBVUklzIGZyb20gYSBwcmUtZmV0Y2hlZCBtYXAuXG4gKiBGYWN0b3J5IGZ1bmN0aW9uOiBjcmVhdGVzIGEgcGx1Z2luIGJvdW5kIHRvIGEgc3BlY2lmaWMgVVJMXHUyMTkyZGF0YVVSSSBtYXAuXG4gKiBAcGFyYW0ge01hcDxzdHJpbmcsc3RyaW5nPn0gaW1hZ2VCYXNlNjRNYXAgLSBVUkwgXHUyMTkyIGRhdGEgVVJJIG1hcHBpbmdcbiAqIEByZXR1cm5zIHtUdXJuZG93blBsdWdpbn1cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUJhc2U2NEltYWdlc1BsdWdpbihpbWFnZUJhc2U2NE1hcCkge1xuICByZXR1cm4gZnVuY3Rpb24gYmFzZTY0SW1hZ2VzUGx1Z2luKHR1cm5kb3duU2VydmljZSkge1xuICAgIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdiYXNlNjRJbWFnZXMnLCB7XG4gICAgICBmaWx0ZXI6ICdpbWcnLFxuICAgICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgICAgY29uc3Qgc3JjID0gbm9kZS5nZXRBdHRyaWJ1dGUoJ3NyYycpIHx8ICcnO1xuICAgICAgICBjb25zdCBhbHQgPSBub2RlLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgICAgIGNvbnN0IHJlc29sdmVkU3JjID0gaW1hZ2VCYXNlNjRNYXAuZ2V0KHNyYykgfHwgc3JjO1xuICAgICAgICByZXR1cm4gYCFbJHthbHR9XSgke3Jlc29sdmVkU3JjfSlgO1xuICAgICAgfSxcbiAgICB9KTtcbiAgfTtcbn1cbiIsICIvKipcbiAqIFBsdWdpbiBSZWdpc3RyeVxuICogQ2VudHJhbCBleHBvcnQgcG9pbnQgZm9yIGFsbCBUdXJuZG93biBwbHVnaW5zLlxuICogTmV3IHBsdWdpbnMgY2FuIGJlIGFkZGVkIGhlcmUgd2l0aG91dCBtb2RpZnlpbmcgc3RyYXRlZ3kgY29kZSAoT3Blbi1DbG9zZWQpLlxuICovXG5leHBvcnQgeyBjb25mbHVlbmNlUGFuZWxzUGx1Z2luIH0gZnJvbSAnLi9jb25mbHVlbmNlLXBhbmVscy5qcyc7XG5leHBvcnQgeyBjb25mbHVlbmNlQ29kZVBsdWdpbiB9IGZyb20gJy4vY29uZmx1ZW5jZS1jb2RlLmpzJztcbmV4cG9ydCB7IGNvbmZsdWVuY2VUYWJsZXNQbHVnaW4gfSBmcm9tICcuL2NvbmZsdWVuY2UtdGFibGVzLmpzJztcbmV4cG9ydCB7IGNvbmZsdWVuY2VNZW50aW9uc1BsdWdpbiB9IGZyb20gJy4vY29uZmx1ZW5jZS1tZW50aW9ucy5qcyc7XG5leHBvcnQgeyBqaXJhSXNzdWVzUGx1Z2luIH0gZnJvbSAnLi9qaXJhLWlzc3Vlcy5qcyc7XG5leHBvcnQgeyBjcmVhdGVCYXNlNjRJbWFnZXNQbHVnaW4gfSBmcm9tICcuL2Jhc2U2NC1pbWFnZXMuanMnO1xuIiwgIi8qKlxuICogTWFya2Rvd24gU3RyYXRlZ3lcbiAqIENvbnZlcnRzIEhUTUwgKGZyb20gSmlyYS9Db25mbHVlbmNlIERPTSkgdG8gTWFya2Rvd24uXG4gKiBVc2VzIFR1cm5kb3duIGFzIHRoZSBjb3JlIGVuZ2luZSB3aXRoIGEgcGx1Z2luIGFyY2hpdGVjdHVyZS5cbiAqXG4gKiBAaW1wbGVtZW50cyB7Q29udmVyc2lvblN0cmF0ZWd5fVxuICovXG5pbXBvcnQgVHVybmRvd25TZXJ2aWNlIGZyb20gJ3R1cm5kb3duJztcbmltcG9ydCB7IGdmbSB9IGZyb20gJ0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtJztcbmltcG9ydCB7XG4gIGNvbmZsdWVuY2VQYW5lbHNQbHVnaW4sXG4gIGNvbmZsdWVuY2VDb2RlUGx1Z2luLFxuICBjb25mbHVlbmNlVGFibGVzUGx1Z2luLFxuICBjb25mbHVlbmNlTWVudGlvbnNQbHVnaW4sXG4gIGppcmFJc3N1ZXNQbHVnaW4sXG4gIGNyZWF0ZUJhc2U2NEltYWdlc1BsdWdpbixcbn0gZnJvbSAnLi4vcGx1Z2lucy9pbmRleC5qcyc7XG5cbmV4cG9ydCBjbGFzcyBNYXJrZG93blN0cmF0ZWd5IHtcbiAgLyoqIEB0eXBlIHtzdHJpbmd9ICovXG4gIGdldCBuYW1lKCkge1xuICAgIHJldHVybiAnbWFya2Rvd24nO1xuICB9XG5cbiAgLyoqXG4gICAqIENvbnZlcnQgSFRNTCB0byBNYXJrZG93bi5cbiAgICogQHBhcmFtIHtzdHJpbmd9IGh0bWxcbiAgICogQHBhcmFtIHtPYmplY3R9IFtvcHRpb25zXVxuICAgKiBAcGFyYW0ge01hcDxzdHJpbmcsc3RyaW5nPn0gW29wdGlvbnMuaW1hZ2VCYXNlNjRNYXBdXG4gICAqIEBwYXJhbSB7T2JqZWN0fSBbb3B0aW9ucy5tZXRhZGF0YV1cbiAgICogQHJldHVybnMge3N0cmluZ31cbiAgICovXG4gIGNvbnZlcnQoaHRtbCwgb3B0aW9ucyA9IHt9KSB7XG4gICAgY29uc3QgeyBpbWFnZUJhc2U2NE1hcCwgbWV0YWRhdGEgfSA9IG9wdGlvbnM7XG4gICAgY29uc3Qgc2VydmljZSA9IHRoaXMuX2NyZWF0ZVNlcnZpY2UoaW1hZ2VCYXNlNjRNYXApO1xuICAgIGxldCBtZCA9IHNlcnZpY2UudHVybmRvd24oaHRtbCk7XG5cbiAgICBpZiAobWV0YWRhdGEgJiYgT2JqZWN0LmtleXMobWV0YWRhdGEpLmxlbmd0aCA+IDApIHtcbiAgICAgIG1kID0gdGhpcy5fYnVpbGRGcm9udE1hdHRlcihtZXRhZGF0YSkgKyBtZDtcbiAgICB9XG5cbiAgICByZXR1cm4gbWQ7XG4gIH1cblxuICAvKipcbiAgICogQ3JlYXRlIGFuZCBjb25maWd1cmUgYSBUdXJuZG93biBpbnN0YW5jZSB3aXRoIGFsbCBwbHVnaW5zLlxuICAgKiBAcHJpdmF0ZVxuICAgKi9cbiAgX2NyZWF0ZVNlcnZpY2UoaW1hZ2VCYXNlNjRNYXApIHtcbiAgICBjb25zdCBzZXJ2aWNlID0gbmV3IFR1cm5kb3duU2VydmljZSh7XG4gICAgICBoZWFkaW5nU3R5bGU6ICdhdHgnLFxuICAgICAgY29kZUJsb2NrU3R5bGU6ICdmZW5jZWQnLFxuICAgICAgYnVsbGV0TGlzdE1hcmtlcjogJy0nLFxuICAgICAgZW1EZWxpbWl0ZXI6ICcqJyxcbiAgICB9KTtcblxuICAgIC8vIENvcmUgR0ZNIHN1cHBvcnRcbiAgICBzZXJ2aWNlLnVzZShnZm0pO1xuXG4gICAgLy8gQ29uZmx1ZW5jZSBwbHVnaW5zXG4gICAgc2VydmljZS51c2UoY29uZmx1ZW5jZVBhbmVsc1BsdWdpbik7XG4gICAgc2VydmljZS51c2UoY29uZmx1ZW5jZUNvZGVQbHVnaW4pO1xuICAgIHNlcnZpY2UudXNlKGNvbmZsdWVuY2VUYWJsZXNQbHVnaW4pO1xuICAgIHNlcnZpY2UudXNlKGNvbmZsdWVuY2VNZW50aW9uc1BsdWdpbik7XG5cbiAgICAvLyBKaXJhIHBsdWdpbnNcbiAgICBzZXJ2aWNlLnVzZShqaXJhSXNzdWVzUGx1Z2luKTtcblxuICAgIC8vIEJhc2U2NCBpbWFnZSBpbmxpbmluZyAoY29uZGl0aW9uYWwpXG4gICAgaWYgKGltYWdlQmFzZTY0TWFwICYmIGltYWdlQmFzZTY0TWFwLnNpemUgPiAwKSB7XG4gICAgICBzZXJ2aWNlLnVzZShjcmVhdGVCYXNlNjRJbWFnZXNQbHVnaW4oaW1hZ2VCYXNlNjRNYXApKTtcbiAgICB9XG5cbiAgICByZXR1cm4gc2VydmljZTtcbiAgfVxuXG4gIC8qKlxuICAgKiBCdWlsZCBZQU1MIGZyb250IG1hdHRlciBmcm9tIG1ldGFkYXRhIG9iamVjdC5cbiAgICogQHByaXZhdGVcbiAgICovXG4gIF9idWlsZEZyb250TWF0dGVyKG1ldGFkYXRhKSB7XG4gICAgY29uc3QgZW50cmllcyA9IE9iamVjdC5lbnRyaWVzKG1ldGFkYXRhKVxuICAgICAgLm1hcCgoW2tleSwgdmFsdWVdKSA9PiBgJHtrZXl9OiAke0pTT04uc3RyaW5naWZ5KHZhbHVlKX1gKVxuICAgICAgLmpvaW4oJ1xcbicpO1xuICAgIHJldHVybiBgLS0tXFxuJHtlbnRyaWVzfVxcbi0tLVxcblxcbmA7XG4gIH1cbn1cbiIsICIvKipcbiAqIENsaXBib2FyZCBleHBvcnQgZm9yIGtleWJvYXJkIHNob3J0Y3V0cyBhbmQgY29udGV4dCBtZW51cy5cbiAqL1xuaW1wb3J0IHsgTWFya2Rvd25TdHJhdGVneSB9IGZyb20gJy4uL2NvbnZlcnRlci9zdHJhdGVnaWVzL21hcmtkb3duLmpzJztcbmltcG9ydCB7IHJlZ2lzdGVySGFuZGxlciB9IGZyb20gJy4vbWVzc2FnZS1idXMuanMnO1xuaW1wb3J0IHsgc2hvd05vdGlmaWNhdGlvbiB9IGZyb20gJy4vbm90aWZpY2F0aW9uLmpzJztcblxuY29uc3QgbWFya2Rvd25TdHJhdGVneSA9IG5ldyBNYXJrZG93blN0cmF0ZWd5KCk7XG5cbmV4cG9ydCBmdW5jdGlvbiBpbml0U2hvcnRjdXRIYW5kbGVySXNsYW5kKCkge1xuICByZWdpc3RlckhhbmRsZXIoJ2NvbnZlcnRBbmRDb3B5JywgKG1zZykgPT4gaGFuZGxlQ29udmVydEFuZENvcHkobXNnKSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGhhbmRsZUNvbnZlcnRBbmRDb3B5KHsgaHRtbCwgbWV0YWRhdGEgfSkge1xuICB0cnkge1xuICAgIGNvbnN0IG1hcmtkb3duID0gbWFya2Rvd25TdHJhdGVneS5jb252ZXJ0KGh0bWwsIHsgbWV0YWRhdGEgfSk7XG4gICAgYXdhaXQgbmF2aWdhdG9yLmNsaXBib2FyZC53cml0ZVRleHQobWFya2Rvd24pO1xuICAgIHNob3dOb3RpZmljYXRpb24oJ0NvcGllZCBhcyBNYXJrZG93biEnKTtcbiAgICByZXR1cm4geyBzdWNjZXNzOiB0cnVlIH07XG4gIH0gY2F0Y2ggKGUpIHtcbiAgICBzaG93Tm90aWZpY2F0aW9uKCdDb3B5IGZhaWxlZDogJyArIGUubWVzc2FnZSwgdHJ1ZSk7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiBlLm1lc3NhZ2UgfTtcbiAgfVxufVxuIiwgIi8qKlxuICogQXR0YWNobWVudCBDb2xsZWN0b3IgSXNsYW5kXG4gKiBDb2xsZWN0cyBhbGwgYXR0YWNobWVudHMgKGltYWdlcyArIGZpbGVzKSBmcm9tIEppcmEvQ29uZmx1ZW5jZSBwYWdlcy5cbiAqIFJldHVybnMgc3RydWN0dXJlZCBkYXRhIGZvciBkb3dubG9hZGluZyBpbnRvIG9yZ2FuaXplZCBmb2xkZXJzLlxuICpcbiAqIEhhbmRsZXM6IGNvbGxlY3RBdHRhY2htZW50c1xuICovXG5pbXBvcnQgeyByZWdpc3RlckhhbmRsZXIgfSBmcm9tICcuL21lc3NhZ2UtYnVzLmpzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGluaXRBdHRhY2htZW50Q29sbGVjdG9ySXNsYW5kKCkge1xuICByZWdpc3RlckhhbmRsZXIoJ2NvbGxlY3RBdHRhY2htZW50cycsICgpID0+IFByb21pc2UucmVzb2x2ZShjb2xsZWN0QXR0YWNobWVudHMoKSkpO1xufVxuXG5mdW5jdGlvbiBjb2xsZWN0QXR0YWNobWVudHMoKSB7XG4gIGNvbnN0IGF0dGFjaG1lbnRzID0ge1xuICAgIGltYWdlczogW10sXG4gICAgZmlsZXM6IFtdLFxuICAgIHBhZ2VUaXRsZTogc2FuaXRpemVGb3JGb2xkZXIoZG9jdW1lbnQudGl0bGUpLFxuICB9O1xuXG4gIC8vIDEuIENvbGxlY3QgYWxsIGltYWdlcyBmcm9tIHRoZSBwYWdlIGNvbnRlbnRcbiAgY29uc3QgY29udGVudEVsID1cbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCdbZGF0YS10ZXN0aWQ9XCJwYWdlLWNvbnRlbnRcIl0nKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNtYWluLWNvbnRlbnQnKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmZpZWxkLnJpY2gtdGV4dC5kZXNjcmlwdGlvblwiXScpIHx8XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI2Rlc2NyaXB0aW9uLXZhbCcpIHx8XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignbWFpbicpIHx8XG4gICAgZG9jdW1lbnQuYm9keTtcblxuICBjb25zdCBpbWdzID0gY29udGVudEVsLnF1ZXJ5U2VsZWN0b3JBbGwoJ2ltZycpO1xuICBjb25zdCBzZWVuVXJscyA9IG5ldyBTZXQoKTtcblxuICBmb3IgKGNvbnN0IGltZyBvZiBpbWdzKSB7XG4gICAgY29uc3QgdXJsID0gZ2V0QmVzdEltYWdlVXJsKGltZyk7XG4gICAgaWYgKCF1cmwgfHwgdXJsLnN0YXJ0c1dpdGgoJ2RhdGE6JykgfHwgc2VlblVybHMuaGFzKHVybCkpIGNvbnRpbnVlO1xuICAgIHNlZW5VcmxzLmFkZCh1cmwpO1xuXG4gICAgY29uc3QgYWx0ID0gaW1nLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgY29uc3QgbWVkaWFOYW1lID0gaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS10ZXN0LW1lZGlhLW5hbWUnKSB8fCAnJztcbiAgICBjb25zdCBmaWxlbmFtZSA9IG1lZGlhTmFtZSB8fCBhbHQgfHwgZXh0cmFjdEZpbGVuYW1lKHVybCkgfHwgYGltYWdlXyR7c2VlblVybHMuc2l6ZX1gO1xuXG4gICAgYXR0YWNobWVudHMuaW1hZ2VzLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXModXJsKSxcbiAgICAgIGZpbGVuYW1lOiBzYW5pdGl6ZUZpbGVuYW1lKGZpbGVuYW1lKSxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIDIuIENvbGxlY3QgZmlsZSBhdHRhY2htZW50cyBmcm9tIENvbmZsdWVuY2UgYXR0YWNobWVudCBwYW5lbFxuICBjb25zdCBhdHRhY2hMaW5rcyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoXG4gICAgJ1tkYXRhLXRlc3RpZD1cImF0dGFjaG1lbnQtcGFuZWxcIl0gYVtocmVmXSwgLmF0dGFjaG1lbnQtY29udGVudCBhW2hyZWZdLCAuYXR0YWNobWVudHMgYVtkb3dubG9hZF0nXG4gICk7XG4gIGZvciAoY29uc3QgbGluayBvZiBhdHRhY2hMaW5rcykge1xuICAgIGNvbnN0IGhyZWYgPSBsaW5rLmdldEF0dHJpYnV0ZSgnaHJlZicpO1xuICAgIGlmICghaHJlZiB8fCBzZWVuVXJscy5oYXMoaHJlZikpIGNvbnRpbnVlO1xuICAgIHNlZW5VcmxzLmFkZChocmVmKTtcblxuICAgIGNvbnN0IGZpbGVuYW1lID0gbGluay5nZXRBdHRyaWJ1dGUoJ2Rvd25sb2FkJykgfHxcbiAgICAgIGxpbmsudGV4dENvbnRlbnQudHJpbSgpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWUoaHJlZik7XG5cbiAgICBhdHRhY2htZW50cy5maWxlcy5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKG5ldyBVUkwoaHJlZiwgd2luZG93LmxvY2F0aW9uLmhyZWYpLnRvU3RyaW5nKCkpLFxuICAgICAgZmlsZW5hbWU6IHNhbml0aXplRmlsZW5hbWUoZmlsZW5hbWUpLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gMy4gQ29sbGVjdCBmcm9tIEppcmEgYXR0YWNobWVudCBzZWN0aW9uXG4gIGNvbnN0IGppcmFBdHRhY2htZW50cyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoXG4gICAgJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmlzc3VlLWJhc2UuZm91bmRhdGlvbi5hdHRhY2htZW50LXBhbmVsXCJdIGFbaHJlZl0sIC5hdHRhY2htZW50LXRodW1iIGFbaHJlZl0nXG4gICk7XG4gIGZvciAoY29uc3QgbGluayBvZiBqaXJhQXR0YWNobWVudHMpIHtcbiAgICBjb25zdCBocmVmID0gbGluay5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgICBpZiAoIWhyZWYgfHwgc2VlblVybHMuaGFzKGhyZWYpKSBjb250aW51ZTtcbiAgICBzZWVuVXJscy5hZGQoaHJlZik7XG5cbiAgICBjb25zdCBmaWxlbmFtZSA9IGxpbmsuZ2V0QXR0cmlidXRlKCdkb3dubG9hZCcpIHx8XG4gICAgICBsaW5rLnF1ZXJ5U2VsZWN0b3IoJ2ltZycpPy5nZXRBdHRyaWJ1dGUoJ2FsdCcpIHx8XG4gICAgICBsaW5rLnRleHRDb250ZW50LnRyaW0oKSB8fFxuICAgICAgZXh0cmFjdEZpbGVuYW1lKGhyZWYpO1xuXG4gICAgYXR0YWNobWVudHMuZmlsZXMucHVzaCh7XG4gICAgICB1cmw6IGRlY29kZUh0bWxFbnRpdGllcyhuZXcgVVJMKGhyZWYsIHdpbmRvdy5sb2NhdGlvbi5ocmVmKS50b1N0cmluZygpKSxcbiAgICAgIGZpbGVuYW1lOiBzYW5pdGl6ZUZpbGVuYW1lKGZpbGVuYW1lKSxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIDQuIENvbGxlY3QgaW5saW5lIGZpbGUgYXR0YWNobWVudHMgKENvbmZsdWVuY2UgbWVkaWEgY2FyZHMsIHNtYXJ0IGxpbmtzLCBpbmxpbmUgY2FyZHMpXG4gIC8vICAgIFRoZXNlIGFyZSBub24taW1hZ2UgZmlsZXMgZW1iZWRkZWQgaW5saW5lIChlLmcuLCAudHh0LCAucGRmLCAuZGlmZilcbiAgY29uc3QgaW5saW5lRmlsZVNlbGVjdG9ycyA9IFtcbiAgICAvLyBDb25mbHVlbmNlIENsb3VkOiBpbmxpbmUgbWVkaWEgY2FyZHNcbiAgICAnW2RhdGEtdGVzdGlkPVwibWVkaWEtaW5saW5lXCJdIGFbaHJlZl0nLFxuICAgICdbZGF0YS10ZXN0aWQ9XCJtZWRpYS1maWxlLWNhcmQtdmlld1wiXSBhW2hyZWZdJyxcbiAgICAnW2RhdGEtdGVzdGlkPVwiaW5saW5lLWNhcmQtcmVzb2x2ZWQtdmlld1wiXSBhW2hyZWZdJyxcbiAgICAvLyBDb25mbHVlbmNlIENsb3VkOiBtZWRpYSBzaW5nbGUgKG5vbi1pbWFnZSBmaWxlcylcbiAgICAnW2RhdGEtbm9kZS10eXBlPVwibWVkaWFTaW5nbGVcIl0gYVtocmVmXScsXG4gICAgJ1tkYXRhLW5vZGUtdHlwZT1cIm1lZGlhSW5saW5lXCJdIGFbaHJlZl0nLFxuICAgIC8vIENvbmZsdWVuY2U6IGVtYmVkZGVkIGZpbGUgd3JhcHBlclxuICAgICcuY29uZmx1ZW5jZS1lbWJlZGRlZC1maWxlIGFbaHJlZl0nLFxuICAgICdzcGFuLmNvbmZsdWVuY2UtZW1iZWRkZWQtZmlsZS13cmFwcGVyIGFbaHJlZl0nLFxuICAgIC8vIFNtYXJ0IGxpbmtzIC8gYmxvY2sgY2FyZHNcbiAgICAnW2RhdGEtdGVzdGlkPVwiYmxvY2stY2FyZC1yZXNvbHZlZC12aWV3XCJdIGFbaHJlZl0nLFxuICAgICdbZGF0YS10ZXN0aWQ9XCJzbWFydC1ibG9jay10aXRsZS1yZXNvbHZlZC12aWV3XCJdJyxcbiAgICAvLyBHZW5lcmljOiBsaW5rcyB0byBBdGxhc3NpYW4gbWVkaWEgQ0ROIGZpbGVzIChub24taW1hZ2UpXG4gICAgJ2FbaHJlZio9XCJtZWRpYS1jZG4uYXRsYXNzaWFuLmNvbS9maWxlL1wiXScsXG4gICAgJ2FbaHJlZio9XCIvd2lraS9kb3dubG9hZC9hdHRhY2htZW50cy9cIl0nLFxuICAgICdhW2hyZWYqPVwiL3dpa2kvZG93bmxvYWQvdGh1bWJuYWlscy9cIl0nLFxuICAgIC8vIEppcmE6IGF0dGFjaG1lbnQgbGlua3MgaW4gZGVzY3JpcHRpb24vY29tbWVudHNcbiAgICAnYS5hdHRhY2htZW50LWxpbmtbaHJlZl0nLFxuICAgICdhW2RhdGEtYXR0YWNobWVudC1pZF1baHJlZl0nLFxuICBdO1xuXG4gIGNvbnN0IGlubGluZUZpbGVzID0gY29udGVudEVsLnF1ZXJ5U2VsZWN0b3JBbGwoaW5saW5lRmlsZVNlbGVjdG9ycy5qb2luKCcsICcpKTtcbiAgZm9yIChjb25zdCBlbCBvZiBpbmxpbmVGaWxlcykge1xuICAgIGNvbnN0IGhyZWYgPSBlbC5nZXRBdHRyaWJ1dGUoJ2hyZWYnKSB8fCBlbC5jbG9zZXN0KCdhJyk/LmdldEF0dHJpYnV0ZSgnaHJlZicpO1xuICAgIGlmICghaHJlZiB8fCBzZWVuVXJscy5oYXMoaHJlZikpIGNvbnRpbnVlO1xuXG4gICAgLy8gU2tpcCBpZiBpdCdzIGFuIGltYWdlIFVSTCB3ZSBhbHJlYWR5IGNvbGxlY3RlZFxuICAgIGlmICgvXFwuKHBuZ3xqcGd8anBlZ3xnaWZ8c3ZnfHdlYnApKFxcP3wkKS9pLnRlc3QoaHJlZikpIGNvbnRpbnVlO1xuXG4gICAgc2VlblVybHMuYWRkKGhyZWYpO1xuXG4gICAgY29uc3QgZmlsZW5hbWUgPVxuICAgICAgZWwuZ2V0QXR0cmlidXRlKCdkb3dubG9hZCcpIHx8XG4gICAgICBlbC5nZXRBdHRyaWJ1dGUoJ2RhdGEtdGVzdGlkJyk/LmluY2x1ZGVzKCd0aXRsZScpICYmIGVsLnRleHRDb250ZW50LnRyaW0oKSB8fFxuICAgICAgZWwudGV4dENvbnRlbnQudHJpbSgpIHx8XG4gICAgICBlbC5jbG9zZXN0KCdbZGF0YS1maWxlbmFtZV0nKT8uZ2V0QXR0cmlidXRlKCdkYXRhLWZpbGVuYW1lJykgfHxcbiAgICAgIGV4dHJhY3RGaWxlbmFtZShocmVmKTtcblxuICAgIGlmIChmaWxlbmFtZSkge1xuICAgICAgYXR0YWNobWVudHMuZmlsZXMucHVzaCh7XG4gICAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKG5ldyBVUkwoaHJlZiwgd2luZG93LmxvY2F0aW9uLmhyZWYpLnRvU3RyaW5nKCkpLFxuICAgICAgICBmaWxlbmFtZTogc2FuaXRpemVGaWxlbmFtZShmaWxlbmFtZSksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICAvLyA1LiBDb2xsZWN0IGZyb20gZGF0YS1maWxlaWQgYXR0cmlidXRlcyAoQ29uZmx1ZW5jZSBtZWRpYSBub2RlcyB3aXRob3V0IHZpc2libGUgbGlua3MpXG4gIGNvbnN0IG1lZGlhTm9kZXMgPSBjb250ZW50RWwucXVlcnlTZWxlY3RvckFsbCgnW2RhdGEtZmlsZWlkXScpO1xuICBmb3IgKGNvbnN0IG5vZGUgb2YgbWVkaWFOb2Rlcykge1xuICAgIGlmIChub2RlLnRhZ05hbWUgPT09ICdJTUcnKSBjb250aW51ZTsgLy8gaW1hZ2VzIGFscmVhZHkgaGFuZGxlZFxuICAgIGNvbnN0IGZpbGVJZCA9IG5vZGUuZ2V0QXR0cmlidXRlKCdkYXRhLWZpbGVpZCcpO1xuICAgIGNvbnN0IGNvbGxlY3Rpb24gPSBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1maWxlY29sbGVjdGlvbicpIHx8ICcnO1xuICAgIGlmICghZmlsZUlkIHx8IHNlZW5VcmxzLmhhcyhmaWxlSWQpKSBjb250aW51ZTtcbiAgICBzZWVuVXJscy5hZGQoZmlsZUlkKTtcblxuICAgIC8vIENvbnN0cnVjdCB0aGUgZG93bmxvYWQgVVJMIGZyb20gZmlsZSBJRFxuICAgIGNvbnN0IG1lZGlhTmFtZSA9IG5vZGUuZ2V0QXR0cmlidXRlKCdkYXRhLXRlc3QtbWVkaWEtbmFtZScpIHx8XG4gICAgICBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1tZWRpYS1uYW1lJykgfHxcbiAgICAgIG5vZGUuY2xvc2VzdCgnW2RhdGEtbWVkaWEtbmFtZV0nKT8uZ2V0QXR0cmlidXRlKCdkYXRhLW1lZGlhLW5hbWUnKSB8fFxuICAgICAgbm9kZS50ZXh0Q29udGVudC50cmltKCkgfHxcbiAgICAgIGZpbGVJZDtcblxuICAgIC8vIFVzZSB0aGUgQ29uZmx1ZW5jZSBkb3dubG9hZCBBUEkgVVJMIHBhdHRlcm5cbiAgICBjb25zdCBiYXNlVXJsID0gd2luZG93LmxvY2F0aW9uLm9yaWdpbjtcbiAgICBjb25zdCBkb3dubG9hZFVybCA9IGAke2Jhc2VVcmx9L3dpa2kvcmVzdC9hcGkvbWVkaWFmaWxlLyR7ZmlsZUlkfS9jb250ZW50YDtcblxuICAgIGF0dGFjaG1lbnRzLmZpbGVzLnB1c2goe1xuICAgICAgdXJsOiBkb3dubG9hZFVybCxcbiAgICAgIGZpbGVuYW1lOiBzYW5pdGl6ZUZpbGVuYW1lKG1lZGlhTmFtZSksXG4gICAgfSk7XG4gIH1cblxuICAvLyA2LiBDb2xsZWN0IHZpZGVvcyAoPHZpZGVvPiwgPHNvdXJjZT4sIENvbmZsdWVuY2UgdmlkZW8gcGxheWVycylcbiAgY29uc3QgdmlkZW9zID0gY29udGVudEVsLnF1ZXJ5U2VsZWN0b3JBbGwoJ3ZpZGVvJyk7XG4gIGZvciAoY29uc3QgdmlkZW8gb2YgdmlkZW9zKSB7XG4gICAgLy8gVHJ5IDxzb3VyY2U+IGNoaWxkcmVuIGZpcnN0LCB0aGVuIHZpZGVvIHNyY1xuICAgIGNvbnN0IHNvdXJjZXMgPSB2aWRlby5xdWVyeVNlbGVjdG9yQWxsKCdzb3VyY2Vbc3JjXScpO1xuICAgIGNvbnN0IHNyY0xpc3QgPSBzb3VyY2VzLmxlbmd0aCA+IDBcbiAgICAgID8gWy4uLnNvdXJjZXNdLm1hcCgocykgPT4gcy5nZXRBdHRyaWJ1dGUoJ3NyYycpKVxuICAgICAgOiBbdmlkZW8uZ2V0QXR0cmlidXRlKCdzcmMnKV07XG5cbiAgICBmb3IgKGNvbnN0IHNyYyBvZiBzcmNMaXN0KSB7XG4gICAgICBpZiAoIXNyYyB8fCBzcmMuc3RhcnRzV2l0aCgnZGF0YTonKSB8fCBzZWVuVXJscy5oYXMoc3JjKSkgY29udGludWU7XG4gICAgICBzZWVuVXJscy5hZGQoc3JjKTtcbiAgICAgIGNvbnN0IG5hbWUgPSB2aWRlby5nZXRBdHRyaWJ1dGUoJ2RhdGEtdGVzdC1tZWRpYS1uYW1lJykgfHxcbiAgICAgICAgdmlkZW8uZ2V0QXR0cmlidXRlKCdkYXRhLW1lZGlhLW5hbWUnKSB8fFxuICAgICAgICBleHRyYWN0RmlsZW5hbWUoc3JjKSB8fCBgdmlkZW9fJHtzZWVuVXJscy5zaXplfWA7XG4gICAgICBhdHRhY2htZW50cy5maWxlcy5wdXNoKHtcbiAgICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXModXBncmFkZU1lZGlhVXJsKHNyYykpLFxuICAgICAgICBmaWxlbmFtZTogc2FuaXRpemVGaWxlbmFtZShuYW1lKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8vIDcuIENvbGxlY3QgQ29uZmx1ZW5jZSBtZWRpYSBjYXJkcyB0aGF0IGFyZSB2aWRlb3MgKHBvc3RlciBhdHRyaWJ1dGUgPSB2aWRlbyB0aHVtYm5haWwpXG4gIGNvbnN0IHZpZGVvQ2FyZHMgPSBjb250ZW50RWwucXVlcnlTZWxlY3RvckFsbChcbiAgICAnW2RhdGEtdGVzdGlkPVwibWVkaWEtY2FyZC12aWV3XCJdIHZpZGVvW3NyY10sIFtkYXRhLXR5cGU9XCJ2aWRlb1wiXSBbc3JjXSwgW2RhdGEtdGVzdGlkKj1cInZpZGVvXCJdIFtzcmNdJ1xuICApO1xuICBmb3IgKGNvbnN0IHZjIG9mIHZpZGVvQ2FyZHMpIHtcbiAgICBjb25zdCBzcmMgPSB2Yy5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICAgIGlmICghc3JjIHx8IHNyYy5zdGFydHNXaXRoKCdkYXRhOicpIHx8IHNlZW5VcmxzLmhhcyhzcmMpKSBjb250aW51ZTtcbiAgICBzZWVuVXJscy5hZGQoc3JjKTtcbiAgICBjb25zdCBuYW1lID0gdmMuY2xvc2VzdCgnW2RhdGEtbWVkaWEtbmFtZV0nKT8uZ2V0QXR0cmlidXRlKCdkYXRhLW1lZGlhLW5hbWUnKSB8fFxuICAgICAgdmMuY2xvc2VzdCgnW2RhdGEtZmlsZW5hbWVdJyk/LmdldEF0dHJpYnV0ZSgnZGF0YS1maWxlbmFtZScpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWUoc3JjKSB8fCAndmlkZW8nO1xuICAgIGF0dGFjaG1lbnRzLmZpbGVzLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXModXBncmFkZU1lZGlhVXJsKHNyYykpLFxuICAgICAgZmlsZW5hbWU6IHNhbml0aXplRmlsZW5hbWUobmFtZSksXG4gICAgfSk7XG4gIH1cblxuICAvLyA4LiBDYXRjaCBhbnkgcmVtYWluaW5nIG1lZGlhIENETiBsaW5rcyAodmlkZW8vYXVkaW8vZmlsZSkgbm90IHlldCBjb2xsZWN0ZWRcbiAgY29uc3QgbWVkaWFDZG5MaW5rcyA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yQWxsKCdhW2hyZWYqPVwibWVkaWEtY2RuLmF0bGFzc2lhbi5jb21cIl0nKTtcbiAgZm9yIChjb25zdCBsaW5rIG9mIG1lZGlhQ2RuTGlua3MpIHtcbiAgICBjb25zdCBocmVmID0gbGluay5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgICBpZiAoIWhyZWYgfHwgc2VlblVybHMuaGFzKGhyZWYpKSBjb250aW51ZTtcbiAgICBzZWVuVXJscy5hZGQoaHJlZik7XG4gICAgY29uc3QgbmFtZSA9IGxpbmsudGV4dENvbnRlbnQudHJpbSgpIHx8IGV4dHJhY3RGaWxlbmFtZShocmVmKSB8fCAnZmlsZSc7XG4gICAgYXR0YWNobWVudHMuZmlsZXMucHVzaCh7XG4gICAgICB1cmw6IGRlY29kZUh0bWxFbnRpdGllcyhocmVmKSxcbiAgICAgIGZpbGVuYW1lOiBzYW5pdGl6ZUZpbGVuYW1lKG5hbWUpLFxuICAgIH0pO1xuICB9XG5cbiAgcmV0dXJuIGF0dGFjaG1lbnRzO1xufVxuXG5mdW5jdGlvbiBnZXRCZXN0SW1hZ2VVcmwoaW1nKSB7XG4gIGNvbnN0IHNyY3NldCA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyY3NldCcpO1xuICBpZiAoc3Jjc2V0KSB7XG4gICAgY29uc3QgZW50cmllcyA9IHNyY3NldC5zcGxpdCgnLCcpLm1hcCgoZSkgPT4ge1xuICAgICAgY29uc3QgcGFydHMgPSBlLnRyaW0oKS5zcGxpdCgvXFxzKy8pO1xuICAgICAgcmV0dXJuIHsgdXJsOiBwYXJ0c1swXSwgbXVsdDogcGFyc2VGbG9hdChwYXJ0c1sxXSkgfHwgMSB9O1xuICAgIH0pO1xuICAgIGVudHJpZXMuc29ydCgoYSwgYikgPT4gYi5tdWx0IC0gYS5tdWx0KTtcbiAgICBpZiAoZW50cmllc1swXT8udXJsKSB7XG4gICAgICByZXR1cm4gdXBncmFkZU1lZGlhVXJsKGVudHJpZXNbMF0udXJsKTtcbiAgICB9XG4gIH1cbiAgY29uc3Qgc3JjID0gaW1nLmdldEF0dHJpYnV0ZSgnc3JjJyk7XG4gIHJldHVybiBzcmMgPyB1cGdyYWRlTWVkaWFVcmwoc3JjKSA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHVwZ3JhZGVNZWRpYVVybCh1cmwpIHtcbiAgaWYgKCF1cmwuaW5jbHVkZXMoJ21lZGlhLWNkbi5hdGxhc3NpYW4uY29tJykgJiYgIXVybC5pbmNsdWRlcygnbWVkaWEuYXRsYXNzaWFuLmNvbScpKSB7XG4gICAgcmV0dXJuIHVybDtcbiAgfVxuICB0cnkge1xuICAgIGNvbnN0IHBhcnNlZCA9IG5ldyBVUkwodXJsKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnd2lkdGgnLCAnNDA5NicpO1xuICAgIHBhcnNlZC5zZWFyY2hQYXJhbXMuc2V0KCdoZWlnaHQnLCAnNDA5NicpO1xuICAgIHBhcnNlZC5zZWFyY2hQYXJhbXMuc2V0KCdtb2RlJywgJ2Z1bGwtZml0Jyk7XG4gICAgcmV0dXJuIHBhcnNlZC50b1N0cmluZygpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gdXJsO1xuICB9XG59XG5cbmZ1bmN0aW9uIGV4dHJhY3RGaWxlbmFtZSh1cmwpIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBwYXRobmFtZSA9IG5ldyBVUkwodXJsKS5wYXRobmFtZTtcbiAgICBjb25zdCBwYXJ0cyA9IHBhdGhuYW1lLnNwbGl0KCcvJyk7XG4gICAgcmV0dXJuIHBhcnRzW3BhcnRzLmxlbmd0aCAtIDFdIHx8ICcnO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gJyc7XG4gIH1cbn1cblxuZnVuY3Rpb24gc2FuaXRpemVGaWxlbmFtZShuYW1lKSB7XG4gIHJldHVybiBuYW1lXG4gICAgLnJlcGxhY2UoL1s8PjpcIi9cXFxcfD8qXFx4MDAtXFx4MWZdL2csICcnKVxuICAgIC5yZXBsYWNlKC9cXHMrL2csICdfJylcbiAgICAuc3Vic3RyaW5nKDAsIDEyMClcbiAgICB8fCAnZmlsZSc7XG59XG5cbmZ1bmN0aW9uIHNhbml0aXplRm9yRm9sZGVyKG5hbWUpIHtcbiAgcmV0dXJuIG5hbWVcbiAgICAucmVwbGFjZSgvWzw+OlwiL1xcXFx8PypcXHgwMC1cXHgxZl0vZywgJycpXG4gICAgLnJlcGxhY2UoL1xccysvZywgJ18nKVxuICAgIC5zdWJzdHJpbmcoMCwgODApXG4gICAgfHwgJ2V4cG9ydCc7XG59XG5cbmZ1bmN0aW9uIGRlY29kZUh0bWxFbnRpdGllcyhzdHIpIHtcbiAgcmV0dXJuIHN0ci5yZXBsYWNlKC8mYW1wOy9nLCAnJicpO1xufVxuIiwgIi8qKlxuICogSXNsYW5kcyBPcmNoZXN0cmF0b3JcbiAqIEVudHJ5IHBvaW50IGZvciB0aGUgY29udGVudCBzY3JpcHQuXG4gKiBJbml0aWFsaXplcyB0aGUgbWVzc2FnZSBidXMgYW5kIGFsbCBpc2xhbmRzLlxuICpcbiAqIEVhY2ggaXNsYW5kIGlzIHNlbGYtY29udGFpbmVkIGFuZCBjb21tdW5pY2F0ZXMgb25seSB0aHJvdWdoIHRoZSBtZXNzYWdlIGJ1cy5cbiAqIE5ldyBpc2xhbmRzIGNhbiBiZSBhZGRlZCBoZXJlIHdpdGhvdXQgbW9kaWZ5aW5nIGV4aXN0aW5nIG9uZXMgKE9wZW4tQ2xvc2VkKS5cbiAqL1xuaW1wb3J0IHsgaW5pdE1lc3NhZ2VCdXMgfSBmcm9tICcuL21lc3NhZ2UtYnVzLmpzJztcbmltcG9ydCB7IGluaXRFeHRyYWN0b3JJc2xhbmQgfSBmcm9tICcuL2V4dHJhY3Rvci5qcyc7XG5pbXBvcnQgeyBpbml0SW5zZXJ0ZXJJc2xhbmQgfSBmcm9tICcuL2luc2VydGVyLmpzJztcbmltcG9ydCB7IGluaXRIdG1sRXhwb3J0ZXJJc2xhbmQgfSBmcm9tICcuL2h0bWwtZXhwb3J0ZXIuanMnO1xuaW1wb3J0IHsgaW5pdFNob3J0Y3V0SGFuZGxlcklzbGFuZCB9IGZyb20gJy4vc2hvcnRjdXQtaGFuZGxlci5qcyc7XG5pbXBvcnQgeyBpbml0QXR0YWNobWVudENvbGxlY3RvcklzbGFuZCB9IGZyb20gJy4vYXR0YWNobWVudC1jb2xsZWN0b3IuanMnO1xuXG4vLyBCb290IHNlcXVlbmNlOiBpbml0aWFsaXplIG1lc3NhZ2UgYnVzLCB0aGVuIHJlZ2lzdGVyIGFsbCBpc2xhbmRzXG5pbml0TWVzc2FnZUJ1cygpO1xuaW5pdEV4dHJhY3RvcklzbGFuZCgpO1xuaW5pdEluc2VydGVySXNsYW5kKCk7XG5pbml0SHRtbEV4cG9ydGVySXNsYW5kKCk7XG5pbml0U2hvcnRjdXRIYW5kbGVySXNsYW5kKCk7XG5pbml0QXR0YWNobWVudENvbGxlY3RvcklzbGFuZCgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQWlCTyxXQUFTLGdCQUFnQixhQUFhLFNBQVM7QUFDcEQsUUFBSSxTQUFTLElBQUksV0FBVyxHQUFHO0FBQzdCLGNBQVEsS0FBSyx5Q0FBeUMsV0FBVyxHQUFHO0FBQUEsSUFDdEU7QUFDQSxhQUFTLElBQUksYUFBYSxPQUFPO0FBQUEsRUFDbkM7QUFNTyxXQUFTLGlCQUFpQjtBQUMvQixZQUFRLFFBQVEsVUFBVSxZQUFZLENBQUMsU0FBUyxZQUFZO0FBQzFELFlBQU0sVUFBVSxTQUFTLElBQUksUUFBUSxJQUFJO0FBQ3pDLFVBQUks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b3BUZXN0IiwgImxleGVyIiwgIlRva2VuaXplciIsICJvcHRpb25zIiwgImxpc3QiLCAibGluayIsICJtYW5nbGUiLCAic21hcnR5cGFudHMiLCAiTGV4ZXIiLCAicnVsZXMiLCAibmV4dCIsICJpbmxpbmUiLCAiUmVuZGVyZXIiLCAiVGV4dFJlbmRlcmVyIiwgIlNsdWdnZXIiLCAic2x1ZyIsICJQYXJzZXIiLCAicGFyc2UiLCAicGFyc2VyIiwgInBhcnNlSW5saW5lIiwgImNlbGwiLCAiSG9va3MiLCAiZG9uZSIsICJzcmMiLCAidG9rZW5zIiwgImh0bWwiLCAiYXJncyIsICJfbG9vcCIsICJwcm9wIiwgIl9sb29wMiIsICJfbG9vcDMiLCAicmV0IiwgIl9sb29wNCIsICJKMk0iLCAiSjJNIiwgImVzY2FwZUh0bWwiLCAicnVsZXMiLCAicnVsZXMiLCAiaXNCbG9jayIsICJpc1ZvaWQiLCAibm9kZSIsICJuZXh0IiwgInJvb3QiLCAiY2VsbCIsICJydWxlcyIsICJjbGVhbkNlbGxDb250ZW50IiwgImNlbGwiLCAiZGVjb2RlSHRtbEVudGl0aWVzIl0KfQo=
