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

  // src/islands/extractor.js
  function initExtractorIsland() {
    registerHandler("getPageInfo", () => Promise.resolve(getPageInfo()));
    registerHandler("extractPageContent", (msg) => Promise.resolve(extractContent(msg.options)));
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
        imageFiles = localizeImagesInClone(clone);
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
    const imageMap = await sendToBackground({
      type: "fetchImagesAsBase64",
      urls
    });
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
  function localizeImagesInClone(clone) {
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
    const urlToLocal = /* @__PURE__ */ new Map();
    let idx = 0;
    for (const url of urlSet) {
      idx++;
      const imgName = `img${String(idx).padStart(2, "0")}.png`;
      const localPath = `images/${imgName}`;
      urlToLocal.set(url, { localPath, filename: imgName });
      imageFiles.push({
        url: decodeHtmlEntities(url),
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2lzbGFuZHMvbWVzc2FnZS1idXMuanMiLCAiLi4vc3JjL2lzbGFuZHMvZXh0cmFjdG9yLmpzIiwgIi4uL25vZGVfbW9kdWxlcy9tYXJrZWQvbGliL21hcmtlZC5janMiLCAiLi4vbm9kZV9tb2R1bGVzL2ppcmEybWQvaW5kZXguanMiLCAiLi4vc3JjL2lzbGFuZHMvbm90aWZpY2F0aW9uLmpzIiwgIi4uL3NyYy9pc2xhbmRzL2luc2VydGVyLmpzIiwgIi4uL3NyYy9pc2xhbmRzL2h0bWwtZXhwb3J0ZXIuanMiLCAiLi4vbm9kZV9tb2R1bGVzL3R1cm5kb3duL2xpYi90dXJuZG93bi5icm93c2VyLmVzLmpzIiwgIi4uL25vZGVfbW9kdWxlcy9AdHJ1dG8vdHVybmRvd24tcGx1Z2luLWdmbS9zcmMvaGlnaGxpZ2h0ZWQtY29kZS1ibG9jay5qcyIsICIuLi9ub2RlX21vZHVsZXMvQHRydXRvL3R1cm5kb3duLXBsdWdpbi1nZm0vc3JjL3N0cmlrZXRocm91Z2guanMiLCAiLi4vbm9kZV9tb2R1bGVzL0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtL3NyYy90YWJsZXMuanMiLCAiLi4vbm9kZV9tb2R1bGVzL0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtL3NyYy90YXNrLWxpc3QtaXRlbXMuanMiLCAiLi4vbm9kZV9tb2R1bGVzL0B0cnV0by90dXJuZG93bi1wbHVnaW4tZ2ZtL3NyYy9pbmRleC5qcyIsICIuLi9zcmMvY29udmVydGVyL3BsdWdpbnMvY29uZmx1ZW5jZS1wYW5lbHMuanMiLCAiLi4vc3JjL2NvbnZlcnRlci9wbHVnaW5zL2NvbmZsdWVuY2UtY29kZS5qcyIsICIuLi9zcmMvY29udmVydGVyL3BsdWdpbnMvY29uZmx1ZW5jZS10YWJsZXMuanMiLCAiLi4vc3JjL2NvbnZlcnRlci9wbHVnaW5zL2NvbmZsdWVuY2UtbWVudGlvbnMuanMiLCAiLi4vc3JjL2NvbnZlcnRlci9wbHVnaW5zL2ppcmEtaXNzdWVzLmpzIiwgIi4uL3NyYy9jb252ZXJ0ZXIvcGx1Z2lucy9iYXNlNjQtaW1hZ2VzLmpzIiwgIi4uL3NyYy9jb252ZXJ0ZXIvcGx1Z2lucy9pbmRleC5qcyIsICIuLi9zcmMvY29udmVydGVyL3N0cmF0ZWdpZXMvbWFya2Rvd24uanMiLCAiLi4vc3JjL2lzbGFuZHMvc2hvcnRjdXQtaGFuZGxlci5qcyIsICIuLi9zcmMvaXNsYW5kcy9hdHRhY2htZW50LWNvbGxlY3Rvci5qcyIsICIuLi9zcmMvaXNsYW5kcy9pbmRleC5qcyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBNZXNzYWdlIEJ1c1xuICogRGVjb3VwbGVkIGV2ZW50LWRyaXZlbiBjb21tdW5pY2F0aW9uIGxheWVyIGZvciBpc2xhbmRzLlxuICogRWFjaCBpc2xhbmQgcmVnaXN0ZXJzIGhhbmRsZXJzOyB0aGUgYnVzIHJvdXRlcyBpbmNvbWluZyBleHRlbnNpb24gbWVzc2FnZXMuXG4gKlxuICogRm9sbG93cyBNZWRpYXRvciBQYXR0ZXJuIFx1MjAxNCBpc2xhbmRzIGRvbid0IGtub3cgYWJvdXQgZWFjaCBvdGhlcixcbiAqIHRoZXkgb25seSBpbnRlcmFjdCB0aHJvdWdoIHRoZSBidXMuXG4gKi9cblxuLyoqIEB0eXBlIHtNYXA8c3RyaW5nLCAobWVzc2FnZTogYW55KSA9PiBQcm9taXNlPGFueT4+fSAqL1xuY29uc3QgaGFuZGxlcnMgPSBuZXcgTWFwKCk7XG5cbi8qKlxuICogUmVnaXN0ZXIgYSBtZXNzYWdlIGhhbmRsZXIgZm9yIGEgc3BlY2lmaWMgbWVzc2FnZSB0eXBlLlxuICogQHBhcmFtIHtzdHJpbmd9IG1lc3NhZ2VUeXBlXG4gKiBAcGFyYW0geyhtZXNzYWdlOiBhbnkpID0+IFByb21pc2U8YW55Pn0gaGFuZGxlclxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJIYW5kbGVyKG1lc3NhZ2VUeXBlLCBoYW5kbGVyKSB7XG4gIGlmIChoYW5kbGVycy5oYXMobWVzc2FnZVR5cGUpKSB7XG4gICAgY29uc29sZS53YXJuKGBbTWVzc2FnZUJ1c10gT3ZlcndyaXRpbmcgaGFuZGxlciBmb3IgXCIke21lc3NhZ2VUeXBlfVwiYCk7XG4gIH1cbiAgaGFuZGxlcnMuc2V0KG1lc3NhZ2VUeXBlLCBoYW5kbGVyKTtcbn1cblxuLyoqXG4gKiBJbml0aWFsaXplIHRoZSBtZXNzYWdlIGJ1cyBcdTIwMTQgY29ubmVjdHMgdG8gYnJvd3Nlci5ydW50aW1lLm9uTWVzc2FnZS5cbiAqIE11c3QgYmUgY2FsbGVkIG9uY2UgZHVyaW5nIGNvbnRlbnQgc2NyaXB0IGluaXRpYWxpemF0aW9uLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5pdE1lc3NhZ2VCdXMoKSB7XG4gIGJyb3dzZXIucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKG1lc3NhZ2UsIF9zZW5kZXIpID0+IHtcbiAgICBjb25zdCBoYW5kbGVyID0gaGFuZGxlcnMuZ2V0KG1lc3NhZ2UudHlwZSk7XG4gICAgaWYgKGhhbmRsZXIpIHtcbiAgICAgIHJldHVybiBoYW5kbGVyKG1lc3NhZ2UpO1xuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7IC8vIE5vdCBoYW5kbGVkXG4gIH0pO1xufVxuXG4vKipcbiAqIFNlbmQgYSBtZXNzYWdlIHRvIHRoZSBiYWNrZ3JvdW5kIHNjcmlwdC5cbiAqIEBwYXJhbSB7T2JqZWN0fSBtZXNzYWdlXG4gKiBAcmV0dXJucyB7UHJvbWlzZTxhbnk+fVxuICovXG5leHBvcnQgZnVuY3Rpb24gc2VuZFRvQmFja2dyb3VuZChtZXNzYWdlKSB7XG4gIHJldHVybiBicm93c2VyLnJ1bnRpbWUuc2VuZE1lc3NhZ2UobWVzc2FnZSk7XG59XG4iLCAiLyoqXG4gKiBFeHRyYWN0b3IgSXNsYW5kXG4gKiBSZXNwb25zaWJsZSBmb3IgZXh0cmFjdGluZyBjb250ZW50IGFuZCBtZXRhZGF0YSBmcm9tIEppcmEvQ29uZmx1ZW5jZSBwYWdlcy5cbiAqIFNlbGYtY29udGFpbmVkIG1vZHVsZSBcdTIwMTQgbWFuYWdlcyBpdHMgb3duIGxpZmVjeWNsZSBhbmQgc3RhdGUuXG4gKlxuICogSGFuZGxlczogZ2V0UGFnZUluZm8sIGV4dHJhY3RQYWdlQ29udGVudFxuICovXG5pbXBvcnQgeyByZWdpc3RlckhhbmRsZXIgfSBmcm9tICcuL21lc3NhZ2UtYnVzLmpzJztcblxuY29uc3QgamlyYURlc2NyaXB0aW9uID0gJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmZpZWxkLnJpY2gtdGV4dC5kZXNjcmlwdGlvblwiXSwgI2Rlc2NyaXB0aW9uLXZhbCc7XG5jb25zdCBqaXJhU3VtbWFyeSA9ICdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5pc3N1ZS1iYXNlLmZvdW5kYXRpb24uc3VtbWFyeS5oZWFkaW5nXCJdLCAjc3VtbWFyeS12YWwnO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5pdEV4dHJhY3RvcklzbGFuZCgpIHtcbiAgcmVnaXN0ZXJIYW5kbGVyKCdnZXRQYWdlSW5mbycsICgpID0+IFByb21pc2UucmVzb2x2ZShnZXRQYWdlSW5mbygpKSk7XG4gIHJlZ2lzdGVySGFuZGxlcignZXh0cmFjdFBhZ2VDb250ZW50JywgKG1zZykgPT4gUHJvbWlzZS5yZXNvbHZlKGV4dHJhY3RDb250ZW50KG1zZy5vcHRpb25zKSkpO1xufVxuXG4vLyBcdTI1MDBcdTI1MDBcdTI1MDAgUGFnZSBEZXRlY3Rpb24gXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXG5cbmZ1bmN0aW9uIGdldFBhZ2VJbmZvKCkge1xuICByZXR1cm4ge1xuICAgIGlzQ29uZmx1ZW5jZTogZGV0ZWN0Q29uZmx1ZW5jZSgpLFxuICAgIGlzSmlyYTogZGV0ZWN0SmlyYSgpLFxuICAgIGlzRWRpdGluZzogZGV0ZWN0RWRpdG9yKCksXG4gICAgdXJsOiB3aW5kb3cubG9jYXRpb24uaHJlZixcbiAgICB0aXRsZTogZG9jdW1lbnQudGl0bGUsXG4gIH07XG59XG5cbmZ1bmN0aW9uIGRldGVjdENvbmZsdWVuY2UoKSB7XG4gIHJldHVybiAhIShcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCdbZGF0YS10ZXN0aWQ9XCJwYWdlLWNvbnRlbnRcIl0sIC53aWtpLWNvbnRlbnQnKSB8fFxuICAgICh3aW5kb3cubG9jYXRpb24uaG9zdG5hbWUuZW5kc1dpdGgoJy5hdGxhc3NpYW4ubmV0JykgJiYgL15cXC93aWtpKD86XFwvfCQpLy50ZXN0KHdpbmRvdy5sb2NhdGlvbi5wYXRobmFtZSkpIHx8XG4gICAgKCFkb2N1bWVudC5xdWVyeVNlbGVjdG9yKGAjamlyYSwgJHtqaXJhRGVzY3JpcHRpb259LCAke2ppcmFTdW1tYXJ5fWApICYmXG4gICAgICAoZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI21haW4tY29udGVudCcpIHx8IGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LmNvbnRhaW5zKCd0aGVtZS1kZWZhdWx0JykpKVxuICApO1xufVxuXG5mdW5jdGlvbiBkZXRlY3RKaXJhKCkge1xuICByZXR1cm4gISEoXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI2ppcmEnKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXRlc3RpZD1cImlzc3VlLnZpZXdzLmlzc3VlLWJhc2UuZm91bmRhdGlvbi5zdW1tYXJ5LmhlYWRpbmdcIl0nKSB8fFxuICAgIHdpbmRvdy5sb2NhdGlvbi5ob3N0bmFtZS5pbmNsdWRlcygnYXRsYXNzaWFuLm5ldCcpXG4gICk7XG59XG5cbmZ1bmN0aW9uIGRldGVjdEVkaXRvcigpIHtcbiAgcmV0dXJuICEhKFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tjb250ZW50ZWRpdGFibGU9XCJ0cnVlXCJdJykgfHxcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcuUHJvc2VNaXJyb3InKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN0aW55bWNlJylcbiAgKTtcbn1cblxuLy8gXHUyNTAwXHUyNTAwXHUyNTAwIENvbnRlbnQgRXh0cmFjdGlvbiBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcblxuZnVuY3Rpb24gZXh0cmFjdENvbnRlbnQob3B0aW9ucyA9IHt9KSB7XG4gIGNvbnN0IHsgaW5jbHVkZU1ldGFkYXRhID0gdHJ1ZSwgc2VsZWN0ZWRPbmx5ID0gZmFsc2UgfSA9IG9wdGlvbnM7XG5cbiAgbGV0IGh0bWwgPSAnJztcbiAgY29uc3Qgc2VsZWN0aW9uID0gd2luZG93LmdldFNlbGVjdGlvbigpO1xuXG4gIGlmIChzZWxlY3RlZE9ubHkgJiYgc2VsZWN0aW9uICYmICFzZWxlY3Rpb24uaXNDb2xsYXBzZWQpIHtcbiAgICBjb25zdCByYW5nZSA9IHNlbGVjdGlvbi5nZXRSYW5nZUF0KDApO1xuICAgIGNvbnN0IGNvbnRhaW5lciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChyYW5nZS5jbG9uZUNvbnRlbnRzKCkpO1xuICAgIGh0bWwgPSBjb250YWluZXIuaW5uZXJIVE1MO1xuICB9IGVsc2Uge1xuICAgIGh0bWwgPSBleHRyYWN0RnVsbENvbnRlbnQoKTtcbiAgfVxuXG4gIGNvbnN0IG1ldGFkYXRhID0gaW5jbHVkZU1ldGFkYXRhID8gZXh0cmFjdE1ldGFkYXRhKCkgOiB7fTtcbiAgLy8gQWx3YXlzIGNvbGxlY3QgaW1hZ2UgVVJMcyBcdTIwMTQgdGhlIGZsYWcgb25seSBjb250cm9scyBiYXNlNjQgZW1iZWRkaW5nIGluIHBvcHVwXG4gIGNvbnN0IGltYWdlVXJscyA9IGNvbGxlY3RJbWFnZVVybHMoaHRtbCk7XG5cbiAgcmV0dXJuIHsgaHRtbCwgbWV0YWRhdGEsIGltYWdlVXJscyB9O1xufVxuXG5mdW5jdGlvbiBleHRyYWN0RnVsbENvbnRlbnQoKSB7XG4gIGNvbnN0IGNsb3VkUGFnZSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXRlc3RpZD1cInBhZ2UtY29udGVudFwiXScpO1xuICBpZiAoY2xvdWRQYWdlKSByZXR1cm4gY2xvdWRQYWdlLmlubmVySFRNTDtcblxuICBjb25zdCBqaXJhRGVzYyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoamlyYURlc2NyaXB0aW9uKTtcbiAgaWYgKGppcmFEZXNjKSB7XG4gICAgY29uc3Qgc3VtbWFyeSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoamlyYVN1bW1hcnkpO1xuICAgIGNvbnN0IHRpdGxlSHRtbCA9IHN1bW1hcnkgPyBgPGgxPiR7ZXNjYXBlSHRtbChzdW1tYXJ5LnRleHRDb250ZW50KX08L2gxPmAgOiAnJztcbiAgICBjb25zdCByZW5kZXJlZCA9IGppcmFEZXNjLnF1ZXJ5U2VsZWN0b3IoJy5hay1yZW5kZXJlci1kb2N1bWVudCcpIHx8IGppcmFEZXNjO1xuICAgIHJldHVybiB0aXRsZUh0bWwgKyByZW5kZXJlZC5pbm5lckhUTUw7XG4gIH1cblxuICBjb25zdCBjb25mbHVlbmNlID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLndpa2ktY29udGVudCcpO1xuICBpZiAoY29uZmx1ZW5jZSkgcmV0dXJuIGNvbmZsdWVuY2UuaW5uZXJIVE1MO1xuXG4gIGNvbnN0IGNvbW1lbnRzID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChcbiAgICAnW2RhdGEtdGVzdGlkPVwiaXNzdWUuYWN0aXZpdHkuY29tbWVudHMtbGlzdFwiXSA6aXMoLmFrLXJlbmRlcmVyLWRvY3VtZW50LCAudXNlci1jb250ZW50LWJsb2NrOm5vdCg6aGFzKC5hay1yZW5kZXJlci1kb2N1bWVudCkpKSwgLmFjdGl2aXR5LWNvbW1lbnQgLmFjdGlvbi1ib2R5J1xuICApO1xuICBpZiAoY29tbWVudHMubGVuZ3RoID4gMCkge1xuICAgIHJldHVybiBbLi4uY29tbWVudHNdLm1hcCgoY29tbWVudCkgPT4gY29tbWVudC5pbm5lckhUTUwpLmpvaW4oJ1xcbjxocj5cXG4nKTtcbiAgfVxuXG4gIGNvbnN0IG1haW4gPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcudXNlci1jb250ZW50LWJsb2NrJykgfHxcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjbWFpbi1jb250ZW50LCBtYWluLCBbcm9sZT1cIm1haW5cIl0nKTtcbiAgcmV0dXJuIG1haW4gPyBtYWluLmlubmVySFRNTCA6ICcnO1xufVxuXG5mdW5jdGlvbiBleHRyYWN0TWV0YWRhdGEoKSB7XG4gIGNvbnN0IG1ldGEgPSB7XG4gICAgdGl0bGU6IGRvY3VtZW50LnRpdGxlLFxuICAgIHVybDogd2luZG93LmxvY2F0aW9uLmhyZWYsXG4gICAgZXhwb3J0ZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxuICB9O1xuXG4gIGNvbnN0IHNlbGVjdG9ycyA9IHtcbiAgICBzcGFjZUtleTogJ21ldGFbbmFtZT1cImFqcy1zcGFjZS1rZXlcIl0nLFxuICAgIHBhZ2VJZDogJ21ldGFbbmFtZT1cImFqcy1wYWdlLWlkXCJdJyxcbiAgfTtcblxuICBmb3IgKGNvbnN0IFtrZXksIHNlbF0gb2YgT2JqZWN0LmVudHJpZXMoc2VsZWN0b3JzKSkge1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihzZWwpO1xuICAgIGlmIChlbCkgbWV0YVtrZXldID0gZWwuY29udGVudDtcbiAgfVxuXG4gIGNvbnN0IGF1dGhvciA9XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLnBhZ2UtbWV0YWRhdGEtbW9kaWZpY2F0aW9uLWluZm8gLmF1dGhvcicpIHx8XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignW2RhdGEtdGVzdGlkPVwicGFnZS1tZXRhZGF0YS1iYW5uZXItLWxhc3QtbW9kaWZpZWQtYnlcIl0nKTtcbiAgaWYgKGF1dGhvcikgbWV0YS5hdXRob3IgPSBhdXRob3IudGV4dENvbnRlbnQudHJpbSgpO1xuXG4gIGNvbnN0IGxhYmVscyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5sYWJlbC1saXN0IC5sYWJlbCwgW2RhdGEtdGVzdGlkPVwibGFiZWxcIl0nKTtcbiAgaWYgKGxhYmVscy5sZW5ndGggPiAwKSBtZXRhLmxhYmVscyA9IFsuLi5sYWJlbHNdLm1hcCgobCkgPT4gbC50ZXh0Q29udGVudC50cmltKCkpO1xuXG4gIGNvbnN0IGlzc3VlS2V5ID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihcbiAgICAnW2RhdGEtdGVzdGlkPVwiaXNzdWUudmlld3MuaXNzdWUtYmFzZS5mb3VuZGF0aW9uLmJyZWFkY3J1bWJzLmN1cnJlbnQtaXNzdWUuaXRlbVwiXSwgI2tleS12YWwnXG4gICk7XG4gIGlmIChpc3N1ZUtleSkgbWV0YS5pc3N1ZUtleSA9IGlzc3VlS2V5LnRleHRDb250ZW50LnRyaW0oKTtcblxuICBjb25zdCBzdGF0dXMgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKFxuICAgICdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5pc3N1ZS1iYXNlLmZvdW5kYXRpb24uc3RhdHVzLnN0YXR1cy1maWVsZC13cmFwcGVyXCJdJ1xuICApO1xuICBpZiAoc3RhdHVzKSBtZXRhLnN0YXR1cyA9IHN0YXR1cy50ZXh0Q29udGVudC50cmltKCk7XG5cbiAgcmV0dXJuIG1ldGE7XG59XG5cbmZ1bmN0aW9uIGNvbGxlY3RJbWFnZVVybHMoaHRtbCkge1xuICBpZiAoIWh0bWwpIHJldHVybiBbXTtcbiAgY29uc3QgcGFyc2VyID0gbmV3IERPTVBhcnNlcigpO1xuICBjb25zdCBkb2MgPSBwYXJzZXIucGFyc2VGcm9tU3RyaW5nKGh0bWwsICd0ZXh0L2h0bWwnKTtcbiAgY29uc3QgdXJscyA9IG5ldyBTZXQoKTtcblxuICAvLyAxLiBTdGFuZGFyZCA8aW1nPiB0YWdzXG4gIGZvciAoY29uc3QgaW1nIG9mIGRvYy5xdWVyeVNlbGVjdG9yQWxsKCdpbWcnKSkge1xuICAgIGNvbnN0IHNyYyA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICAgIGlmIChzcmMgJiYgIXNyYy5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICB1cmxzLmFkZChzcmMpO1xuICAgIH1cbiAgICAvLyBBbHNvIGNoZWNrIGRhdGEtc3JjIChsYXp5LWxvYWRlZCBpbWFnZXMpXG4gICAgY29uc3QgZGF0YVNyYyA9IGltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3JjJyk7XG4gICAgaWYgKGRhdGFTcmMgJiYgIWRhdGFTcmMuc3RhcnRzV2l0aCgnZGF0YTonKSkge1xuICAgICAgdXJscy5hZGQoZGF0YVNyYyk7XG4gICAgfVxuICB9XG5cbiAgLy8gMi4gQ29uZmx1ZW5jZSBtZWRpYVNpbmdsZSBpbWFnZSBub2RlcyB0aGF0IG1heSB1c2UgYmFja2dyb3VuZC1pbWFnZSBvclxuICAvLyAgICBoYXZlIHNyYyBvbiBub24taW1nIGVsZW1lbnRzIChlLmcuIDxkaXYgc3R5bGU9XCJiYWNrZ3JvdW5kLWltYWdlOnVybCguLi4pXCI+KVxuICBmb3IgKGNvbnN0IG1lZGlhIG9mIGRvYy5xdWVyeVNlbGVjdG9yQWxsKCdbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYVNpbmdsZVwiXSwgW2RhdGEtbm9kZS10eXBlPVwibWVkaWFcIl0nKSkge1xuICAgIC8vIENoZWNrIGZvciBpbWcgaW5zaWRlIChtYXkgYWxyZWFkeSBiZSBjb2xsZWN0ZWQgYWJvdmUpXG4gICAgY29uc3QgaW1nID0gbWVkaWEucXVlcnlTZWxlY3RvcignaW1nJyk7XG4gICAgaWYgKGltZykge1xuICAgICAgY29uc3Qgc3JjID0gaW1nLmdldEF0dHJpYnV0ZSgnc3JjJykgfHwgaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS1zcmMnKTtcbiAgICAgIGlmIChzcmMgJiYgIXNyYy5zdGFydHNXaXRoKCdkYXRhOicpICYmICF1cmxzLmhhcyhzcmMpKSB7XG4gICAgICAgIHVybHMuYWRkKHNyYyk7XG4gICAgICB9XG4gICAgfVxuICAgIC8vIENoZWNrIGZvciBlbGVtZW50cyB3aXRoIHNyYyBhdHRyaWJ1dGUgdGhhdCBhcmVuJ3QgaW1nL3ZpZGVvXG4gICAgZm9yIChjb25zdCBlbCBvZiBtZWRpYS5xdWVyeVNlbGVjdG9yQWxsKCdbc3JjXScpKSB7XG4gICAgICBpZiAoZWwudGFnTmFtZSA9PT0gJ1ZJREVPJyB8fCBlbC50YWdOYW1lID09PSAnU09VUkNFJykgY29udGludWU7XG4gICAgICBjb25zdCBzcmMgPSBlbC5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICAgICAgaWYgKHNyYyAmJiAhc3JjLnN0YXJ0c1dpdGgoJ2RhdGE6JykgJiYgIXVybHMuaGFzKHNyYykpIHtcbiAgICAgICAgdXJscy5hZGQoc3JjKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gWy4uLnVybHNdO1xufVxuXG4vKipcbiAqIFJlcXVlc3QgbWF4IHJlc29sdXRpb24gZnJvbSBBdGxhc3NpYW4gbWVkaWEgQ0ROIGJ5IGFkanVzdGluZyBVUkwgcGFyYW1zLlxuICovXG5mdW5jdGlvbiB1cGdyYWRlQXRsYXNzaWFuTWVkaWFVcmwodXJsKSB7XG4gIGlmICghdXJsLmluY2x1ZGVzKCdtZWRpYS1jZG4uYXRsYXNzaWFuLmNvbScpICYmICF1cmwuaW5jbHVkZXMoJ21lZGlhLmF0bGFzc2lhbi5jb20nKSkge1xuICAgIHJldHVybiB1cmw7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJzZWQgPSBuZXcgVVJMKHVybCk7XG4gICAgcGFyc2VkLnNlYXJjaFBhcmFtcy5zZXQoJ3dpZHRoJywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnaGVpZ2h0JywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnbW9kZScsICdmdWxsLWZpdCcpO1xuICAgIHJldHVybiBwYXJzZWQudG9TdHJpbmcoKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIHVybDtcbiAgfVxufVxuXG5mdW5jdGlvbiBlc2NhcGVIdG1sKHN0cikge1xuICBjb25zdCBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgZGl2LnRleHRDb250ZW50ID0gc3RyO1xuICByZXR1cm4gZGl2LmlubmVySFRNTDtcbn1cbiIsICIvKipcbiAqIG1hcmtlZCB2NC4zLjAgLSBhIG1hcmtkb3duIHBhcnNlclxuICogQ29weXJpZ2h0IChjKSAyMDExLTIwMjMsIENocmlzdG9waGVyIEplZmZyZXkuIChNSVQgTGljZW5zZWQpXG4gKiBodHRwczovL2dpdGh1Yi5jb20vbWFya2VkanMvbWFya2VkXG4gKi9cblxuLyoqXG4gKiBETyBOT1QgRURJVCBUSElTIEZJTEVcbiAqIFRoZSBjb2RlIGluIHRoaXMgZmlsZSBpcyBnZW5lcmF0ZWQgZnJvbSBmaWxlcyBpbiAuL3NyYy9cbiAqL1xuXG4ndXNlIHN0cmljdCc7XG5cbmZ1bmN0aW9uIF9kZWZpbmVQcm9wZXJ0aWVzKHRhcmdldCwgcHJvcHMpIHtcbiAgZm9yICh2YXIgaSA9IDA7IGkgPCBwcm9wcy5sZW5ndGg7IGkrKykge1xuICAgIHZhciBkZXNjcmlwdG9yID0gcHJvcHNbaV07XG4gICAgZGVzY3JpcHRvci5lbnVtZXJhYmxlID0gZGVzY3JpcHRvci5lbnVtZXJhYmxlIHx8IGZhbHNlO1xuICAgIGRlc2NyaXB0b3IuY29uZmlndXJhYmxlID0gdHJ1ZTtcbiAgICBpZiAoXCJ2YWx1ZVwiIGluIGRlc2NyaXB0b3IpIGRlc2NyaXB0b3Iud3JpdGFibGUgPSB0cnVlO1xuICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eSh0YXJnZXQsIF90b1Byb3BlcnR5S2V5KGRlc2NyaXB0b3Iua2V5KSwgZGVzY3JpcHRvcik7XG4gIH1cbn1cbmZ1bmN0aW9uIF9jcmVhdGVDbGFzcyhDb25zdHJ1Y3RvciwgcHJvdG9Qcm9wcywgc3RhdGljUHJvcHMpIHtcbiAgaWYgKHByb3RvUHJvcHMpIF9kZWZpbmVQcm9wZXJ0aWVzKENvbnN0cnVjdG9yLnByb3RvdHlwZSwgcHJvdG9Qcm9wcyk7XG4gIGlmIChzdGF0aWNQcm9wcykgX2RlZmluZVByb3BlcnRpZXMoQ29uc3RydWN0b3IsIHN0YXRpY1Byb3BzKTtcbiAgT2JqZWN0LmRlZmluZVByb3BlcnR5KENvbnN0cnVjdG9yLCBcInByb3RvdHlwZVwiLCB7XG4gICAgd3JpdGFibGU6IGZhbHNlXG4gIH0pO1xuICByZXR1cm4gQ29uc3RydWN0b3I7XG59XG5mdW5jdGlvbiBfZXh0ZW5kcygpIHtcbiAgX2V4dGVuZHMgPSBPYmplY3QuYXNzaWduID8gT2JqZWN0LmFzc2lnbi5iaW5kKCkgOiBmdW5jdGlvbiAodGFyZ2V0KSB7XG4gICAgZm9yICh2YXIgaSA9IDE7IGkgPCBhcmd1bWVudHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciBzb3VyY2UgPSBhcmd1bWVudHNbaV07XG4gICAgICBmb3IgKHZhciBrZXkgaW4gc291cmNlKSB7XG4gICAgICAgIGlmIChPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5LmNhbGwoc291cmNlLCBrZXkpKSB7XG4gICAgICAgICAgdGFyZ2V0W2tleV0gPSBzb3VyY2Vba2V5XTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdGFyZ2V0O1xuICB9O1xuICByZXR1cm4gX2V4dGVuZHMuYXBwbHkodGhpcywgYXJndW1lbnRzKTtcbn1cbmZ1bmN0aW9uIF91bnN1cHBvcnRlZEl0ZXJhYmxlVG9BcnJheShvLCBtaW5MZW4pIHtcbiAgaWYgKCFvKSByZXR1cm47XG4gIGlmICh0eXBlb2YgbyA9PT0gXCJzdHJpbmdcIikgcmV0dXJuIF9hcnJheUxpa2VUb0FycmF5KG8sIG1pbkxlbik7XG4gIHZhciBuID0gT2JqZWN0LnByb3RvdHlwZS50b1N0cmluZy5jYWxsKG8pLnNsaWNlKDgsIC0xKTtcbiAgaWYgKG4gPT09IFwiT2JqZWN0XCIgJiYgby5jb25zdHJ1Y3RvcikgbiA9IG8uY29uc3RydWN0b3IubmFtZTtcbiAgaWYgKG4gPT09IFwiTWFwXCIgfHwgbiA9PT0gXCJTZXRcIikgcmV0dXJuIEFycmF5LmZyb20obyk7XG4gIGlmIChuID09PSBcIkFyZ3VtZW50c1wiIHx8IC9eKD86VWl8SSludCg/Ojh8MTZ8MzIpKD86Q2xhbXBlZCk/QXJyYXkkLy50ZXN0KG4pKSByZXR1cm4gX2FycmF5TGlrZVRvQXJyYXkobywgbWluTGVuKTtcbn1cbmZ1bmN0aW9uIF9hcnJheUxpa2VUb0FycmF5KGFyciwgbGVuKSB7XG4gIGlmIChsZW4gPT0gbnVsbCB8fCBsZW4gPiBhcnIubGVuZ3RoKSBsZW4gPSBhcnIubGVuZ3RoO1xuICBmb3IgKHZhciBpID0gMCwgYXJyMiA9IG5ldyBBcnJheShsZW4pOyBpIDwgbGVuOyBpKyspIGFycjJbaV0gPSBhcnJbaV07XG4gIHJldHVybiBhcnIyO1xufVxuZnVuY3Rpb24gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZShvLCBhbGxvd0FycmF5TGlrZSkge1xuICB2YXIgaXQgPSB0eXBlb2YgU3ltYm9sICE9PSBcInVuZGVmaW5lZFwiICYmIG9bU3ltYm9sLml0ZXJhdG9yXSB8fCBvW1wiQEBpdGVyYXRvclwiXTtcbiAgaWYgKGl0KSByZXR1cm4gKGl0ID0gaXQuY2FsbChvKSkubmV4dC5iaW5kKGl0KTtcbiAgaWYgKEFycmF5LmlzQXJyYXkobykgfHwgKGl0ID0gX3Vuc3VwcG9ydGVkSXRlcmFibGVUb0FycmF5KG8pKSB8fCBhbGxvd0FycmF5TGlrZSAmJiBvICYmIHR5cGVvZiBvLmxlbmd0aCA9PT0gXCJudW1iZXJcIikge1xuICAgIGlmIChpdCkgbyA9IGl0O1xuICAgIHZhciBpID0gMDtcbiAgICByZXR1cm4gZnVuY3Rpb24gKCkge1xuICAgICAgaWYgKGkgPj0gby5sZW5ndGgpIHJldHVybiB7XG4gICAgICAgIGRvbmU6IHRydWVcbiAgICAgIH07XG4gICAgICByZXR1cm4ge1xuICAgICAgICBkb25lOiBmYWxzZSxcbiAgICAgICAgdmFsdWU6IG9baSsrXVxuICAgICAgfTtcbiAgICB9O1xuICB9XG4gIHRocm93IG5ldyBUeXBlRXJyb3IoXCJJbnZhbGlkIGF0dGVtcHQgdG8gaXRlcmF0ZSBub24taXRlcmFibGUgaW5zdGFuY2UuXFxuSW4gb3JkZXIgdG8gYmUgaXRlcmFibGUsIG5vbi1hcnJheSBvYmplY3RzIG11c3QgaGF2ZSBhIFtTeW1ib2wuaXRlcmF0b3JdKCkgbWV0aG9kLlwiKTtcbn1cbmZ1bmN0aW9uIF90b1ByaW1pdGl2ZShpbnB1dCwgaGludCkge1xuICBpZiAodHlwZW9mIGlucHV0ICE9PSBcIm9iamVjdFwiIHx8IGlucHV0ID09PSBudWxsKSByZXR1cm4gaW5wdXQ7XG4gIHZhciBwcmltID0gaW5wdXRbU3ltYm9sLnRvUHJpbWl0aXZlXTtcbiAgaWYgKHByaW0gIT09IHVuZGVmaW5lZCkge1xuICAgIHZhciByZXMgPSBwcmltLmNhbGwoaW5wdXQsIGhpbnQgfHwgXCJkZWZhdWx0XCIpO1xuICAgIGlmICh0eXBlb2YgcmVzICE9PSBcIm9iamVjdFwiKSByZXR1cm4gcmVzO1xuICAgIHRocm93IG5ldyBUeXBlRXJyb3IoXCJAQHRvUHJpbWl0aXZlIG11c3QgcmV0dXJuIGEgcHJpbWl0aXZlIHZhbHVlLlwiKTtcbiAgfVxuICByZXR1cm4gKGhpbnQgPT09IFwic3RyaW5nXCIgPyBTdHJpbmcgOiBOdW1iZXIpKGlucHV0KTtcbn1cbmZ1bmN0aW9uIF90b1Byb3BlcnR5S2V5KGFyZykge1xuICB2YXIga2V5ID0gX3RvUHJpbWl0aXZlKGFyZywgXCJzdHJpbmdcIik7XG4gIHJldHVybiB0eXBlb2Yga2V5ID09PSBcInN5bWJvbFwiID8ga2V5IDogU3RyaW5nKGtleSk7XG59XG5cbmZ1bmN0aW9uIGdldERlZmF1bHRzKCkge1xuICByZXR1cm4ge1xuICAgIGFzeW5jOiBmYWxzZSxcbiAgICBiYXNlVXJsOiBudWxsLFxuICAgIGJyZWFrczogZmFsc2UsXG4gICAgZXh0ZW5zaW9uczogbnVsbCxcbiAgICBnZm06IHRydWUsXG4gICAgaGVhZGVySWRzOiB0cnVlLFxuICAgIGhlYWRlclByZWZpeDogJycsXG4gICAgaGlnaGxpZ2h0OiBudWxsLFxuICAgIGhvb2tzOiBudWxsLFxuICAgIGxhbmdQcmVmaXg6ICdsYW5ndWFnZS0nLFxuICAgIG1hbmdsZTogdHJ1ZSxcbiAgICBwZWRhbnRpYzogZmFsc2UsXG4gICAgcmVuZGVyZXI6IG51bGwsXG4gICAgc2FuaXRpemU6IGZhbHNlLFxuICAgIHNhbml0aXplcjogbnVsbCxcbiAgICBzaWxlbnQ6IGZhbHNlLFxuICAgIHNtYXJ0eXBhbnRzOiBmYWxzZSxcbiAgICB0b2tlbml6ZXI6IG51bGwsXG4gICAgd2Fsa1Rva2VuczogbnVsbCxcbiAgICB4aHRtbDogZmFsc2VcbiAgfTtcbn1cbmV4cG9ydHMuZGVmYXVsdHMgPSBnZXREZWZhdWx0cygpO1xuZnVuY3Rpb24gY2hhbmdlRGVmYXVsdHMobmV3RGVmYXVsdHMpIHtcbiAgZXhwb3J0cy5kZWZhdWx0cyA9IG5ld0RlZmF1bHRzO1xufVxuXG4vKipcbiAqIEhlbHBlcnNcbiAqL1xudmFyIGVzY2FwZVRlc3QgPSAvWyY8PlwiJ10vO1xudmFyIGVzY2FwZVJlcGxhY2UgPSBuZXcgUmVnRXhwKGVzY2FwZVRlc3Quc291cmNlLCAnZycpO1xudmFyIGVzY2FwZVRlc3ROb0VuY29kZSA9IC9bPD5cIiddfCYoPyEoI1xcZHsxLDd9fCNbWHhdW2EtZkEtRjAtOV17MSw2fXxcXHcrKTspLztcbnZhciBlc2NhcGVSZXBsYWNlTm9FbmNvZGUgPSBuZXcgUmVnRXhwKGVzY2FwZVRlc3ROb0VuY29kZS5zb3VyY2UsICdnJyk7XG52YXIgZXNjYXBlUmVwbGFjZW1lbnRzID0ge1xuICAnJic6ICcmYW1wOycsXG4gICc8JzogJyZsdDsnLFxuICAnPic6ICcmZ3Q7JyxcbiAgJ1wiJzogJyZxdW90OycsXG4gIFwiJ1wiOiAnJiMzOTsnXG59O1xudmFyIGdldEVzY2FwZVJlcGxhY2VtZW50ID0gZnVuY3Rpb24gZ2V0RXNjYXBlUmVwbGFjZW1lbnQoY2gpIHtcbiAgcmV0dXJuIGVzY2FwZVJlcGxhY2VtZW50c1tjaF07XG59O1xuZnVuY3Rpb24gZXNjYXBlKGh0bWwsIGVuY29kZSkge1xuICBpZiAoZW5jb2RlKSB7XG4gICAgaWYgKGVzY2FwZVRlc3QudGVzdChodG1sKSkge1xuICAgICAgcmV0dXJuIGh0bWwucmVwbGFjZShlc2NhcGVSZXBsYWNlLCBnZXRFc2NhcGVSZXBsYWNlbWVudCk7XG4gICAgfVxuICB9IGVsc2Uge1xuICAgIGlmIChlc2NhcGVUZXN0Tm9FbmNvZGUudGVzdChodG1sKSkge1xuICAgICAgcmV0dXJuIGh0bWwucmVwbGFjZShlc2NhcGVSZXBsYWNlTm9FbmNvZGUsIGdldEVzY2FwZVJlcGxhY2VtZW50KTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGh0bWw7XG59XG52YXIgdW5lc2NhcGVUZXN0ID0gLyYoIyg/OlxcZCspfCg/OiN4WzAtOUEtRmEtZl0rKXwoPzpcXHcrKSk7Py9pZztcblxuLyoqXG4gKiBAcGFyYW0ge3N0cmluZ30gaHRtbFxuICovXG5mdW5jdGlvbiB1bmVzY2FwZShodG1sKSB7XG4gIC8vIGV4cGxpY2l0bHkgbWF0Y2ggZGVjaW1hbCwgaGV4LCBhbmQgbmFtZWQgSFRNTCBlbnRpdGllc1xuICByZXR1cm4gaHRtbC5yZXBsYWNlKHVuZXNjYXBlVGVzdCwgZnVuY3Rpb24gKF8sIG4pIHtcbiAgICBuID0gbi50b0xvd2VyQ2FzZSgpO1xuICAgIGlmIChuID09PSAnY29sb24nKSByZXR1cm4gJzonO1xuICAgIGlmIChuLmNoYXJBdCgwKSA9PT0gJyMnKSB7XG4gICAgICByZXR1cm4gbi5jaGFyQXQoMSkgPT09ICd4JyA/IFN0cmluZy5mcm9tQ2hhckNvZGUocGFyc2VJbnQobi5zdWJzdHJpbmcoMiksIDE2KSkgOiBTdHJpbmcuZnJvbUNoYXJDb2RlKCtuLnN1YnN0cmluZygxKSk7XG4gICAgfVxuICAgIHJldHVybiAnJztcbiAgfSk7XG59XG52YXIgY2FyZXQgPSAvKF58W15cXFtdKVxcXi9nO1xuXG4vKipcbiAqIEBwYXJhbSB7c3RyaW5nIHwgUmVnRXhwfSByZWdleFxuICogQHBhcmFtIHtzdHJpbmd9IG9wdFxuICovXG5mdW5jdGlvbiBlZGl0KHJlZ2V4LCBvcHQpIHtcbiAgcmVnZXggPSB0eXBlb2YgcmVnZXggPT09ICdzdHJpbmcnID8gcmVnZXggOiByZWdleC5zb3VyY2U7XG4gIG9wdCA9IG9wdCB8fCAnJztcbiAgdmFyIG9iaiA9IHtcbiAgICByZXBsYWNlOiBmdW5jdGlvbiByZXBsYWNlKG5hbWUsIHZhbCkge1xuICAgICAgdmFsID0gdmFsLnNvdXJjZSB8fCB2YWw7XG4gICAgICB2YWwgPSB2YWwucmVwbGFjZShjYXJldCwgJyQxJyk7XG4gICAgICByZWdleCA9IHJlZ2V4LnJlcGxhY2UobmFtZSwgdmFsKTtcbiAgICAgIHJldHVybiBvYmo7XG4gICAgfSxcbiAgICBnZXRSZWdleDogZnVuY3Rpb24gZ2V0UmVnZXgoKSB7XG4gICAgICByZXR1cm4gbmV3IFJlZ0V4cChyZWdleCwgb3B0KTtcbiAgICB9XG4gIH07XG4gIHJldHVybiBvYmo7XG59XG52YXIgbm9uV29yZEFuZENvbG9uVGVzdCA9IC9bXlxcdzpdL2c7XG52YXIgb3JpZ2luSW5kZXBlbmRlbnRVcmwgPSAvXiR8XlthLXpdW2EtejAtOSsuLV0qOnxeWz8jXS9pO1xuXG4vKipcbiAqIEBwYXJhbSB7Ym9vbGVhbn0gc2FuaXRpemVcbiAqIEBwYXJhbSB7c3RyaW5nfSBiYXNlXG4gKiBAcGFyYW0ge3N0cmluZ30gaHJlZlxuICovXG5mdW5jdGlvbiBjbGVhblVybChzYW5pdGl6ZSwgYmFzZSwgaHJlZikge1xuICBpZiAoc2FuaXRpemUpIHtcbiAgICB2YXIgcHJvdDtcbiAgICB0cnkge1xuICAgICAgcHJvdCA9IGRlY29kZVVSSUNvbXBvbmVudCh1bmVzY2FwZShocmVmKSkucmVwbGFjZShub25Xb3JkQW5kQ29sb25UZXN0LCAnJykudG9Mb3dlckNhc2UoKTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgaWYgKHByb3QuaW5kZXhPZignamF2YXNjcmlwdDonKSA9PT0gMCB8fCBwcm90LmluZGV4T2YoJ3Zic2NyaXB0OicpID09PSAwIHx8IHByb3QuaW5kZXhPZignZGF0YTonKSA9PT0gMCkge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG4gIGlmIChiYXNlICYmICFvcmlnaW5JbmRlcGVuZGVudFVybC50ZXN0KGhyZWYpKSB7XG4gICAgaHJlZiA9IHJlc29sdmVVcmwoYmFzZSwgaHJlZik7XG4gIH1cbiAgdHJ5IHtcbiAgICBocmVmID0gZW5jb2RlVVJJKGhyZWYpLnJlcGxhY2UoLyUyNS9nLCAnJScpO1xuICB9IGNhdGNoIChlKSB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgcmV0dXJuIGhyZWY7XG59XG52YXIgYmFzZVVybHMgPSB7fTtcbnZhciBqdXN0RG9tYWluID0gL15bXjpdKzpcXC8qW14vXSokLztcbnZhciBwcm90b2NvbCA9IC9eKFteOl0rOilbXFxzXFxTXSokLztcbnZhciBkb21haW4gPSAvXihbXjpdKzpcXC8qW14vXSopW1xcc1xcU10qJC87XG5cbi8qKlxuICogQHBhcmFtIHtzdHJpbmd9IGJhc2VcbiAqIEBwYXJhbSB7c3RyaW5nfSBocmVmXG4gKi9cbmZ1bmN0aW9uIHJlc29sdmVVcmwoYmFzZSwgaHJlZikge1xuICBpZiAoIWJhc2VVcmxzWycgJyArIGJhc2VdKSB7XG4gICAgLy8gd2UgY2FuIGlnbm9yZSBldmVyeXRoaW5nIGluIGJhc2UgYWZ0ZXIgdGhlIGxhc3Qgc2xhc2ggb2YgaXRzIHBhdGggY29tcG9uZW50LFxuICAgIC8vIGJ1dCB3ZSBtaWdodCBuZWVkIHRvIGFkZCBfdGhhdF9cbiAgICAvLyBodHRwczovL3Rvb2xzLmlldGYub3JnL2h0bWwvcmZjMzk4NiNzZWN0aW9uLTNcbiAgICBpZiAoanVzdERvbWFpbi50ZXN0KGJhc2UpKSB7XG4gICAgICBiYXNlVXJsc1snICcgKyBiYXNlXSA9IGJhc2UgKyAnLyc7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJhc2VVcmxzWycgJyArIGJhc2VdID0gcnRyaW0oYmFzZSwgJy8nLCB0cnVlKTtcbiAgICB9XG4gIH1cbiAgYmFzZSA9IGJhc2VVcmxzWycgJyArIGJhc2VdO1xuICB2YXIgcmVsYXRpdmVCYXNlID0gYmFzZS5pbmRleE9mKCc6JykgPT09IC0xO1xuICBpZiAoaHJlZi5zdWJzdHJpbmcoMCwgMikgPT09ICcvLycpIHtcbiAgICBpZiAocmVsYXRpdmVCYXNlKSB7XG4gICAgICByZXR1cm4gaHJlZjtcbiAgICB9XG4gICAgcmV0dXJuIGJhc2UucmVwbGFjZShwcm90b2NvbCwgJyQxJykgKyBocmVmO1xuICB9IGVsc2UgaWYgKGhyZWYuY2hhckF0KDApID09PSAnLycpIHtcbiAgICBpZiAocmVsYXRpdmVCYXNlKSB7XG4gICAgICByZXR1cm4gaHJlZjtcbiAgICB9XG4gICAgcmV0dXJuIGJhc2UucmVwbGFjZShkb21haW4sICckMScpICsgaHJlZjtcbiAgfSBlbHNlIHtcbiAgICByZXR1cm4gYmFzZSArIGhyZWY7XG4gIH1cbn1cbnZhciBub29wVGVzdCA9IHtcbiAgZXhlYzogZnVuY3Rpb24gbm9vcFRlc3QoKSB7fVxufTtcbmZ1bmN0aW9uIHNwbGl0Q2VsbHModGFibGVSb3csIGNvdW50KSB7XG4gIC8vIGVuc3VyZSB0aGF0IGV2ZXJ5IGNlbGwtZGVsaW1pdGluZyBwaXBlIGhhcyBhIHNwYWNlXG4gIC8vIGJlZm9yZSBpdCB0byBkaXN0aW5ndWlzaCBpdCBmcm9tIGFuIGVzY2FwZWQgcGlwZVxuICB2YXIgcm93ID0gdGFibGVSb3cucmVwbGFjZSgvXFx8L2csIGZ1bmN0aW9uIChtYXRjaCwgb2Zmc2V0LCBzdHIpIHtcbiAgICAgIHZhciBlc2NhcGVkID0gZmFsc2UsXG4gICAgICAgIGN1cnIgPSBvZmZzZXQ7XG4gICAgICB3aGlsZSAoLS1jdXJyID49IDAgJiYgc3RyW2N1cnJdID09PSAnXFxcXCcpIHtcbiAgICAgICAgZXNjYXBlZCA9ICFlc2NhcGVkO1xuICAgICAgfVxuICAgICAgaWYgKGVzY2FwZWQpIHtcbiAgICAgICAgLy8gb2RkIG51bWJlciBvZiBzbGFzaGVzIG1lYW5zIHwgaXMgZXNjYXBlZFxuICAgICAgICAvLyBzbyB3ZSBsZWF2ZSBpdCBhbG9uZVxuICAgICAgICByZXR1cm4gJ3wnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gYWRkIHNwYWNlIGJlZm9yZSB1bmVzY2FwZWQgfFxuICAgICAgICByZXR1cm4gJyB8JztcbiAgICAgIH1cbiAgICB9KSxcbiAgICBjZWxscyA9IHJvdy5zcGxpdCgvIFxcfC8pO1xuICB2YXIgaSA9IDA7XG5cbiAgLy8gRmlyc3QvbGFzdCBjZWxsIGluIGEgcm93IGNhbm5vdCBiZSBlbXB0eSBpZiBpdCBoYXMgbm8gbGVhZGluZy90cmFpbGluZyBwaXBlXG4gIGlmICghY2VsbHNbMF0udHJpbSgpKSB7XG4gICAgY2VsbHMuc2hpZnQoKTtcbiAgfVxuICBpZiAoY2VsbHMubGVuZ3RoID4gMCAmJiAhY2VsbHNbY2VsbHMubGVuZ3RoIC0gMV0udHJpbSgpKSB7XG4gICAgY2VsbHMucG9wKCk7XG4gIH1cbiAgaWYgKGNlbGxzLmxlbmd0aCA+IGNvdW50KSB7XG4gICAgY2VsbHMuc3BsaWNlKGNvdW50KTtcbiAgfSBlbHNlIHtcbiAgICB3aGlsZSAoY2VsbHMubGVuZ3RoIDwgY291bnQpIHtcbiAgICAgIGNlbGxzLnB1c2goJycpO1xuICAgIH1cbiAgfVxuICBmb3IgKDsgaSA8IGNlbGxzLmxlbmd0aDsgaSsrKSB7XG4gICAgLy8gbGVhZGluZyBvciB0cmFpbGluZyB3aGl0ZXNwYWNlIGlzIGlnbm9yZWQgcGVyIHRoZSBnZm0gc3BlY1xuICAgIGNlbGxzW2ldID0gY2VsbHNbaV0udHJpbSgpLnJlcGxhY2UoL1xcXFxcXHwvZywgJ3wnKTtcbiAgfVxuICByZXR1cm4gY2VsbHM7XG59XG5cbi8qKlxuICogUmVtb3ZlIHRyYWlsaW5nICdjJ3MuIEVxdWl2YWxlbnQgdG8gc3RyLnJlcGxhY2UoL2MqJC8sICcnKS5cbiAqIC9jKiQvIGlzIHZ1bG5lcmFibGUgdG8gUkVET1MuXG4gKlxuICogQHBhcmFtIHtzdHJpbmd9IHN0clxuICogQHBhcmFtIHtzdHJpbmd9IGNcbiAqIEBwYXJhbSB7Ym9vbGVhbn0gaW52ZXJ0IFJlbW92ZSBzdWZmaXggb2Ygbm9uLWMgY2hhcnMgaW5zdGVhZC4gRGVmYXVsdCBmYWxzZXkuXG4gKi9cbmZ1bmN0aW9uIHJ0cmltKHN0ciwgYywgaW52ZXJ0KSB7XG4gIHZhciBsID0gc3RyLmxlbmd0aDtcbiAgaWYgKGwgPT09IDApIHtcbiAgICByZXR1cm4gJyc7XG4gIH1cblxuICAvLyBMZW5ndGggb2Ygc3VmZml4IG1hdGNoaW5nIHRoZSBpbnZlcnQgY29uZGl0aW9uLlxuICB2YXIgc3VmZkxlbiA9IDA7XG5cbiAgLy8gU3RlcCBsZWZ0IHVudGlsIHdlIGZhaWwgdG8gbWF0Y2ggdGhlIGludmVydCBjb25kaXRpb24uXG4gIHdoaWxlIChzdWZmTGVuIDwgbCkge1xuICAgIHZhciBjdXJyQ2hhciA9IHN0ci5jaGFyQXQobCAtIHN1ZmZMZW4gLSAxKTtcbiAgICBpZiAoY3VyckNoYXIgPT09IGMgJiYgIWludmVydCkge1xuICAgICAgc3VmZkxlbisrO1xuICAgIH0gZWxzZSBpZiAoY3VyckNoYXIgIT09IGMgJiYgaW52ZXJ0KSB7XG4gICAgICBzdWZmTGVuKys7XG4gICAgfSBlbHNlIHtcbiAgICAgIGJyZWFrO1xuICAgIH1cbiAgfVxuICByZXR1cm4gc3RyLnNsaWNlKDAsIGwgLSBzdWZmTGVuKTtcbn1cbmZ1bmN0aW9uIGZpbmRDbG9zaW5nQnJhY2tldChzdHIsIGIpIHtcbiAgaWYgKHN0ci5pbmRleE9mKGJbMV0pID09PSAtMSkge1xuICAgIHJldHVybiAtMTtcbiAgfVxuICB2YXIgbCA9IHN0ci5sZW5ndGg7XG4gIHZhciBsZXZlbCA9IDAsXG4gICAgaSA9IDA7XG4gIGZvciAoOyBpIDwgbDsgaSsrKSB7XG4gICAgaWYgKHN0cltpXSA9PT0gJ1xcXFwnKSB7XG4gICAgICBpKys7XG4gICAgfSBlbHNlIGlmIChzdHJbaV0gPT09IGJbMF0pIHtcbiAgICAgIGxldmVsKys7XG4gICAgfSBlbHNlIGlmIChzdHJbaV0gPT09IGJbMV0pIHtcbiAgICAgIGxldmVsLS07XG4gICAgICBpZiAobGV2ZWwgPCAwKSB7XG4gICAgICAgIHJldHVybiBpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuICByZXR1cm4gLTE7XG59XG5mdW5jdGlvbiBjaGVja1Nhbml0aXplRGVwcmVjYXRpb24ob3B0KSB7XG4gIGlmIChvcHQgJiYgb3B0LnNhbml0aXplICYmICFvcHQuc2lsZW50KSB7XG4gICAgY29uc29sZS53YXJuKCdtYXJrZWQoKTogc2FuaXRpemUgYW5kIHNhbml0aXplciBwYXJhbWV0ZXJzIGFyZSBkZXByZWNhdGVkIHNpbmNlIHZlcnNpb24gMC43LjAsIHNob3VsZCBub3QgYmUgdXNlZCBhbmQgd2lsbCBiZSByZW1vdmVkIGluIHRoZSBmdXR1cmUuIFJlYWQgbW9yZSBoZXJlOiBodHRwczovL21hcmtlZC5qcy5vcmcvIy9VU0lOR19BRFZBTkNFRC5tZCNvcHRpb25zJyk7XG4gIH1cbn1cblxuLy8gY29waWVkIGZyb20gaHR0cHM6Ly9zdGFja292ZXJmbG93LmNvbS9hLzU0NTAxMTMvODA2Nzc3XG4vKipcbiAqIEBwYXJhbSB7c3RyaW5nfSBwYXR0ZXJuXG4gKiBAcGFyYW0ge251bWJlcn0gY291bnRcbiAqL1xuZnVuY3Rpb24gcmVwZWF0U3RyaW5nKHBhdHRlcm4sIGNvdW50KSB7XG4gIGlmIChjb3VudCA8IDEpIHtcbiAgICByZXR1cm4gJyc7XG4gIH1cbiAgdmFyIHJlc3VsdCA9ICcnO1xuICB3aGlsZSAoY291bnQgPiAxKSB7XG4gICAgaWYgKGNvdW50ICYgMSkge1xuICAgICAgcmVzdWx0ICs9IHBhdHRlcm47XG4gICAgfVxuICAgIGNvdW50ID4+PSAxO1xuICAgIHBhdHRlcm4gKz0gcGF0dGVybjtcbiAgfVxuICByZXR1cm4gcmVzdWx0ICsgcGF0dGVybjtcbn1cblxuZnVuY3Rpb24gb3V0cHV0TGluayhjYXAsIGxpbmssIHJhdywgbGV4ZXIpIHtcbiAgdmFyIGhyZWYgPSBsaW5rLmhyZWY7XG4gIHZhciB0aXRsZSA9IGxpbmsudGl0bGUgPyBlc2NhcGUobGluay50aXRsZSkgOiBudWxsO1xuICB2YXIgdGV4dCA9IGNhcFsxXS5yZXBsYWNlKC9cXFxcKFtcXFtcXF1dKS9nLCAnJDEnKTtcbiAgaWYgKGNhcFswXS5jaGFyQXQoMCkgIT09ICchJykge1xuICAgIGxleGVyLnN0YXRlLmluTGluayA9IHRydWU7XG4gICAgdmFyIHRva2VuID0ge1xuICAgICAgdHlwZTogJ2xpbmsnLFxuICAgICAgcmF3OiByYXcsXG4gICAgICBocmVmOiBocmVmLFxuICAgICAgdGl0bGU6IHRpdGxlLFxuICAgICAgdGV4dDogdGV4dCxcbiAgICAgIHRva2VuczogbGV4ZXIuaW5saW5lVG9rZW5zKHRleHQpXG4gICAgfTtcbiAgICBsZXhlci5zdGF0ZS5pbkxpbmsgPSBmYWxzZTtcbiAgICByZXR1cm4gdG9rZW47XG4gIH1cbiAgcmV0dXJuIHtcbiAgICB0eXBlOiAnaW1hZ2UnLFxuICAgIHJhdzogcmF3LFxuICAgIGhyZWY6IGhyZWYsXG4gICAgdGl0bGU6IHRpdGxlLFxuICAgIHRleHQ6IGVzY2FwZSh0ZXh0KVxuICB9O1xufVxuZnVuY3Rpb24gaW5kZW50Q29kZUNvbXBlbnNhdGlvbihyYXcsIHRleHQpIHtcbiAgdmFyIG1hdGNoSW5kZW50VG9Db2RlID0gcmF3Lm1hdGNoKC9eKFxccyspKD86YGBgKS8pO1xuICBpZiAobWF0Y2hJbmRlbnRUb0NvZGUgPT09IG51bGwpIHtcbiAgICByZXR1cm4gdGV4dDtcbiAgfVxuICB2YXIgaW5kZW50VG9Db2RlID0gbWF0Y2hJbmRlbnRUb0NvZGVbMV07XG4gIHJldHVybiB0ZXh0LnNwbGl0KCdcXG4nKS5tYXAoZnVuY3Rpb24gKG5vZGUpIHtcbiAgICB2YXIgbWF0Y2hJbmRlbnRJbk5vZGUgPSBub2RlLm1hdGNoKC9eXFxzKy8pO1xuICAgIGlmIChtYXRjaEluZGVudEluTm9kZSA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIG5vZGU7XG4gICAgfVxuICAgIHZhciBpbmRlbnRJbk5vZGUgPSBtYXRjaEluZGVudEluTm9kZVswXTtcbiAgICBpZiAoaW5kZW50SW5Ob2RlLmxlbmd0aCA+PSBpbmRlbnRUb0NvZGUubGVuZ3RoKSB7XG4gICAgICByZXR1cm4gbm9kZS5zbGljZShpbmRlbnRUb0NvZGUubGVuZ3RoKTtcbiAgICB9XG4gICAgcmV0dXJuIG5vZGU7XG4gIH0pLmpvaW4oJ1xcbicpO1xufVxuXG4vKipcbiAqIFRva2VuaXplclxuICovXG52YXIgVG9rZW5pemVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gVG9rZW5pemVyKG9wdGlvbnMpIHtcbiAgICB0aGlzLm9wdGlvbnMgPSBvcHRpb25zIHx8IGV4cG9ydHMuZGVmYXVsdHM7XG4gIH1cbiAgdmFyIF9wcm90byA9IFRva2VuaXplci5wcm90b3R5cGU7XG4gIF9wcm90by5zcGFjZSA9IGZ1bmN0aW9uIHNwYWNlKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLm5ld2xpbmUuZXhlYyhzcmMpO1xuICAgIGlmIChjYXAgJiYgY2FwWzBdLmxlbmd0aCA+IDApIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdzcGFjZScsXG4gICAgICAgIHJhdzogY2FwWzBdXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmNvZGUgPSBmdW5jdGlvbiBjb2RlKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmNvZGUuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciB0ZXh0ID0gY2FwWzBdLnJlcGxhY2UoL14gezEsNH0vZ20sICcnKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdjb2RlJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIGNvZGVCbG9ja1N0eWxlOiAnaW5kZW50ZWQnLFxuICAgICAgICB0ZXh0OiAhdGhpcy5vcHRpb25zLnBlZGFudGljID8gcnRyaW0odGV4dCwgJ1xcbicpIDogdGV4dFxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5mZW5jZXMgPSBmdW5jdGlvbiBmZW5jZXMoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2suZmVuY2VzLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgcmF3ID0gY2FwWzBdO1xuICAgICAgdmFyIHRleHQgPSBpbmRlbnRDb2RlQ29tcGVuc2F0aW9uKHJhdywgY2FwWzNdIHx8ICcnKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdjb2RlJyxcbiAgICAgICAgcmF3OiByYXcsXG4gICAgICAgIGxhbmc6IGNhcFsyXSA/IGNhcFsyXS50cmltKCkucmVwbGFjZSh0aGlzLnJ1bGVzLmlubGluZS5fZXNjYXBlcywgJyQxJykgOiBjYXBbMl0sXG4gICAgICAgIHRleHQ6IHRleHRcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uaGVhZGluZyA9IGZ1bmN0aW9uIGhlYWRpbmcoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2suaGVhZGluZy5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgdmFyIHRleHQgPSBjYXBbMl0udHJpbSgpO1xuXG4gICAgICAvLyByZW1vdmUgdHJhaWxpbmcgI3NcbiAgICAgIGlmICgvIyQvLnRlc3QodGV4dCkpIHtcbiAgICAgICAgdmFyIHRyaW1tZWQgPSBydHJpbSh0ZXh0LCAnIycpO1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljKSB7XG4gICAgICAgICAgdGV4dCA9IHRyaW1tZWQudHJpbSgpO1xuICAgICAgICB9IGVsc2UgaWYgKCF0cmltbWVkIHx8IC8gJC8udGVzdCh0cmltbWVkKSkge1xuICAgICAgICAgIC8vIENvbW1vbk1hcmsgcmVxdWlyZXMgc3BhY2UgYmVmb3JlIHRyYWlsaW5nICNzXG4gICAgICAgICAgdGV4dCA9IHRyaW1tZWQudHJpbSgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAnaGVhZGluZycsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICBkZXB0aDogY2FwWzFdLmxlbmd0aCxcbiAgICAgICAgdGV4dDogdGV4dCxcbiAgICAgICAgdG9rZW5zOiB0aGlzLmxleGVyLmlubGluZSh0ZXh0KVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5ociA9IGZ1bmN0aW9uIGhyKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmhyLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAnaHInLFxuICAgICAgICByYXc6IGNhcFswXVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5ibG9ja3F1b3RlID0gZnVuY3Rpb24gYmxvY2txdW90ZShzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5ibG9jay5ibG9ja3F1b3RlLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dCA9IGNhcFswXS5yZXBsYWNlKC9eICo+WyBcXHRdPy9nbSwgJycpO1xuICAgICAgdmFyIHRvcCA9IHRoaXMubGV4ZXIuc3RhdGUudG9wO1xuICAgICAgdGhpcy5sZXhlci5zdGF0ZS50b3AgPSB0cnVlO1xuICAgICAgdmFyIHRva2VucyA9IHRoaXMubGV4ZXIuYmxvY2tUb2tlbnModGV4dCk7XG4gICAgICB0aGlzLmxleGVyLnN0YXRlLnRvcCA9IHRvcDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdibG9ja3F1b3RlJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRva2VuczogdG9rZW5zLFxuICAgICAgICB0ZXh0OiB0ZXh0XG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmxpc3QgPSBmdW5jdGlvbiBsaXN0KHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmxpc3QuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciByYXcsIGlzdGFzaywgaXNjaGVja2VkLCBpbmRlbnQsIGksIGJsYW5rTGluZSwgZW5kc1dpdGhCbGFua0xpbmUsIGxpbmUsIG5leHRMaW5lLCByYXdMaW5lLCBpdGVtQ29udGVudHMsIGVuZEVhcmx5O1xuICAgICAgdmFyIGJ1bGwgPSBjYXBbMV0udHJpbSgpO1xuICAgICAgdmFyIGlzb3JkZXJlZCA9IGJ1bGwubGVuZ3RoID4gMTtcbiAgICAgIHZhciBsaXN0ID0ge1xuICAgICAgICB0eXBlOiAnbGlzdCcsXG4gICAgICAgIHJhdzogJycsXG4gICAgICAgIG9yZGVyZWQ6IGlzb3JkZXJlZCxcbiAgICAgICAgc3RhcnQ6IGlzb3JkZXJlZCA/ICtidWxsLnNsaWNlKDAsIC0xKSA6ICcnLFxuICAgICAgICBsb29zZTogZmFsc2UsXG4gICAgICAgIGl0ZW1zOiBbXVxuICAgICAgfTtcbiAgICAgIGJ1bGwgPSBpc29yZGVyZWQgPyBcIlxcXFxkezEsOX1cXFxcXCIgKyBidWxsLnNsaWNlKC0xKSA6IFwiXFxcXFwiICsgYnVsbDtcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMucGVkYW50aWMpIHtcbiAgICAgICAgYnVsbCA9IGlzb3JkZXJlZCA/IGJ1bGwgOiAnWyorLV0nO1xuICAgICAgfVxuXG4gICAgICAvLyBHZXQgbmV4dCBsaXN0IGl0ZW1cbiAgICAgIHZhciBpdGVtUmVnZXggPSBuZXcgUmVnRXhwKFwiXiggezAsM31cIiArIGJ1bGwgKyBcIikoKD86W1xcdCBdW15cXFxcbl0qKT8oPzpcXFxcbnwkKSlcIik7XG5cbiAgICAgIC8vIENoZWNrIGlmIGN1cnJlbnQgYnVsbGV0IHBvaW50IGNhbiBzdGFydCBhIG5ldyBMaXN0IEl0ZW1cbiAgICAgIHdoaWxlIChzcmMpIHtcbiAgICAgICAgZW5kRWFybHkgPSBmYWxzZTtcbiAgICAgICAgaWYgKCEoY2FwID0gaXRlbVJlZ2V4LmV4ZWMoc3JjKSkpIHtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgICBpZiAodGhpcy5ydWxlcy5ibG9jay5oci50ZXN0KHNyYykpIHtcbiAgICAgICAgICAvLyBFbmQgbGlzdCBpZiBidWxsZXQgd2FzIGFjdHVhbGx5IEhSIChwb3NzaWJseSBtb3ZlIGludG8gaXRlbVJlZ2V4PylcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgICByYXcgPSBjYXBbMF07XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcocmF3Lmxlbmd0aCk7XG4gICAgICAgIGxpbmUgPSBjYXBbMl0uc3BsaXQoJ1xcbicsIDEpWzBdLnJlcGxhY2UoL15cXHQrLywgZnVuY3Rpb24gKHQpIHtcbiAgICAgICAgICByZXR1cm4gJyAnLnJlcGVhdCgzICogdC5sZW5ndGgpO1xuICAgICAgICB9KTtcbiAgICAgICAgbmV4dExpbmUgPSBzcmMuc3BsaXQoJ1xcbicsIDEpWzBdO1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljKSB7XG4gICAgICAgICAgaW5kZW50ID0gMjtcbiAgICAgICAgICBpdGVtQ29udGVudHMgPSBsaW5lLnRyaW1MZWZ0KCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaW5kZW50ID0gY2FwWzJdLnNlYXJjaCgvW14gXS8pOyAvLyBGaW5kIGZpcnN0IG5vbi1zcGFjZSBjaGFyXG4gICAgICAgICAgaW5kZW50ID0gaW5kZW50ID4gNCA/IDEgOiBpbmRlbnQ7IC8vIFRyZWF0IGluZGVudGVkIGNvZGUgYmxvY2tzICg+IDQgc3BhY2VzKSBhcyBoYXZpbmcgb25seSAxIGluZGVudFxuICAgICAgICAgIGl0ZW1Db250ZW50cyA9IGxpbmUuc2xpY2UoaW5kZW50KTtcbiAgICAgICAgICBpbmRlbnQgKz0gY2FwWzFdLmxlbmd0aDtcbiAgICAgICAgfVxuICAgICAgICBibGFua0xpbmUgPSBmYWxzZTtcbiAgICAgICAgaWYgKCFsaW5lICYmIC9eICokLy50ZXN0KG5leHRMaW5lKSkge1xuICAgICAgICAgIC8vIEl0ZW1zIGJlZ2luIHdpdGggYXQgbW9zdCBvbmUgYmxhbmsgbGluZVxuICAgICAgICAgIHJhdyArPSBuZXh0TGluZSArICdcXG4nO1xuICAgICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcobmV4dExpbmUubGVuZ3RoICsgMSk7XG4gICAgICAgICAgZW5kRWFybHkgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIGlmICghZW5kRWFybHkpIHtcbiAgICAgICAgICB2YXIgbmV4dEJ1bGxldFJlZ2V4ID0gbmV3IFJlZ0V4cChcIl4gezAsXCIgKyBNYXRoLm1pbigzLCBpbmRlbnQgLSAxKSArIFwifSg/OlsqKy1dfFxcXFxkezEsOX1bLildKSgoPzpbIFxcdF1bXlxcXFxuXSopPyg/OlxcXFxufCQpKVwiKTtcbiAgICAgICAgICB2YXIgaHJSZWdleCA9IG5ldyBSZWdFeHAoXCJeIHswLFwiICsgTWF0aC5taW4oMywgaW5kZW50IC0gMSkgKyBcIn0oKD86LSAqKXszLH18KD86XyAqKXszLH18KD86XFxcXCogKil7Myx9KSg/OlxcXFxuK3wkKVwiKTtcbiAgICAgICAgICB2YXIgZmVuY2VzQmVnaW5SZWdleCA9IG5ldyBSZWdFeHAoXCJeIHswLFwiICsgTWF0aC5taW4oMywgaW5kZW50IC0gMSkgKyBcIn0oPzpgYGB8fn5+KVwiKTtcbiAgICAgICAgICB2YXIgaGVhZGluZ0JlZ2luUmVnZXggPSBuZXcgUmVnRXhwKFwiXiB7MCxcIiArIE1hdGgubWluKDMsIGluZGVudCAtIDEpICsgXCJ9I1wiKTtcblxuICAgICAgICAgIC8vIENoZWNrIGlmIGZvbGxvd2luZyBsaW5lcyBzaG91bGQgYmUgaW5jbHVkZWQgaW4gTGlzdCBJdGVtXG4gICAgICAgICAgd2hpbGUgKHNyYykge1xuICAgICAgICAgICAgcmF3TGluZSA9IHNyYy5zcGxpdCgnXFxuJywgMSlbMF07XG4gICAgICAgICAgICBuZXh0TGluZSA9IHJhd0xpbmU7XG5cbiAgICAgICAgICAgIC8vIFJlLWFsaWduIHRvIGZvbGxvdyBjb21tb25tYXJrIG5lc3RpbmcgcnVsZXNcbiAgICAgICAgICAgIGlmICh0aGlzLm9wdGlvbnMucGVkYW50aWMpIHtcbiAgICAgICAgICAgICAgbmV4dExpbmUgPSBuZXh0TGluZS5yZXBsYWNlKC9eIHsxLDR9KD89KCB7NH0pKlteIF0pL2csICcgICcpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAvLyBFbmQgbGlzdCBpdGVtIGlmIGZvdW5kIGNvZGUgZmVuY2VzXG4gICAgICAgICAgICBpZiAoZmVuY2VzQmVnaW5SZWdleC50ZXN0KG5leHRMaW5lKSkge1xuICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgLy8gRW5kIGxpc3QgaXRlbSBpZiBmb3VuZCBzdGFydCBvZiBuZXcgaGVhZGluZ1xuICAgICAgICAgICAgaWYgKGhlYWRpbmdCZWdpblJlZ2V4LnRlc3QobmV4dExpbmUpKSB7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAvLyBFbmQgbGlzdCBpdGVtIGlmIGZvdW5kIHN0YXJ0IG9mIG5ldyBidWxsZXRcbiAgICAgICAgICAgIGlmIChuZXh0QnVsbGV0UmVnZXgudGVzdChuZXh0TGluZSkpIHtcbiAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIC8vIEhvcml6b250YWwgcnVsZSBmb3VuZFxuICAgICAgICAgICAgaWYgKGhyUmVnZXgudGVzdChzcmMpKSB7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKG5leHRMaW5lLnNlYXJjaCgvW14gXS8pID49IGluZGVudCB8fCAhbmV4dExpbmUudHJpbSgpKSB7XG4gICAgICAgICAgICAgIC8vIERlZGVudCBpZiBwb3NzaWJsZVxuICAgICAgICAgICAgICBpdGVtQ29udGVudHMgKz0gJ1xcbicgKyBuZXh0TGluZS5zbGljZShpbmRlbnQpO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgLy8gbm90IGVub3VnaCBpbmRlbnRhdGlvblxuICAgICAgICAgICAgICBpZiAoYmxhbmtMaW5lKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgICAvLyBwYXJhZ3JhcGggY29udGludWF0aW9uIHVubGVzcyBsYXN0IGxpbmUgd2FzIGEgZGlmZmVyZW50IGJsb2NrIGxldmVsIGVsZW1lbnRcbiAgICAgICAgICAgICAgaWYgKGxpbmUuc2VhcmNoKC9bXiBdLykgPj0gNCkge1xuICAgICAgICAgICAgICAgIC8vIGluZGVudGVkIGNvZGUgYmxvY2tcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBpZiAoZmVuY2VzQmVnaW5SZWdleC50ZXN0KGxpbmUpKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgaWYgKGhlYWRpbmdCZWdpblJlZ2V4LnRlc3QobGluZSkpIHtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBpZiAoaHJSZWdleC50ZXN0KGxpbmUpKSB7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgaXRlbUNvbnRlbnRzICs9ICdcXG4nICsgbmV4dExpbmU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoIWJsYW5rTGluZSAmJiAhbmV4dExpbmUudHJpbSgpKSB7XG4gICAgICAgICAgICAgIC8vIENoZWNrIGlmIGN1cnJlbnQgbGluZSBpcyBibGFua1xuICAgICAgICAgICAgICBibGFua0xpbmUgPSB0cnVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3ICs9IHJhd0xpbmUgKyAnXFxuJztcbiAgICAgICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcocmF3TGluZS5sZW5ndGggKyAxKTtcbiAgICAgICAgICAgIGxpbmUgPSBuZXh0TGluZS5zbGljZShpbmRlbnQpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAoIWxpc3QubG9vc2UpIHtcbiAgICAgICAgICAvLyBJZiB0aGUgcHJldmlvdXMgaXRlbSBlbmRlZCB3aXRoIGEgYmxhbmsgbGluZSwgdGhlIGxpc3QgaXMgbG9vc2VcbiAgICAgICAgICBpZiAoZW5kc1dpdGhCbGFua0xpbmUpIHtcbiAgICAgICAgICAgIGxpc3QubG9vc2UgPSB0cnVlO1xuICAgICAgICAgIH0gZWxzZSBpZiAoL1xcbiAqXFxuICokLy50ZXN0KHJhdykpIHtcbiAgICAgICAgICAgIGVuZHNXaXRoQmxhbmtMaW5lID0gdHJ1ZTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBDaGVjayBmb3IgdGFzayBsaXN0IGl0ZW1zXG4gICAgICAgIGlmICh0aGlzLm9wdGlvbnMuZ2ZtKSB7XG4gICAgICAgICAgaXN0YXNrID0gL15cXFtbIHhYXVxcXSAvLmV4ZWMoaXRlbUNvbnRlbnRzKTtcbiAgICAgICAgICBpZiAoaXN0YXNrKSB7XG4gICAgICAgICAgICBpc2NoZWNrZWQgPSBpc3Rhc2tbMF0gIT09ICdbIF0gJztcbiAgICAgICAgICAgIGl0ZW1Db250ZW50cyA9IGl0ZW1Db250ZW50cy5yZXBsYWNlKC9eXFxbWyB4WF1cXF0gKy8sICcnKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgbGlzdC5pdGVtcy5wdXNoKHtcbiAgICAgICAgICB0eXBlOiAnbGlzdF9pdGVtJyxcbiAgICAgICAgICByYXc6IHJhdyxcbiAgICAgICAgICB0YXNrOiAhIWlzdGFzayxcbiAgICAgICAgICBjaGVja2VkOiBpc2NoZWNrZWQsXG4gICAgICAgICAgbG9vc2U6IGZhbHNlLFxuICAgICAgICAgIHRleHQ6IGl0ZW1Db250ZW50c1xuICAgICAgICB9KTtcbiAgICAgICAgbGlzdC5yYXcgKz0gcmF3O1xuICAgICAgfVxuXG4gICAgICAvLyBEbyBub3QgY29uc3VtZSBuZXdsaW5lcyBhdCBlbmQgb2YgZmluYWwgaXRlbS4gQWx0ZXJuYXRpdmVseSwgbWFrZSBpdGVtUmVnZXggKnN0YXJ0KiB3aXRoIGFueSBuZXdsaW5lcyB0byBzaW1wbGlmeS9zcGVlZCB1cCBlbmRzV2l0aEJsYW5rTGluZSBsb2dpY1xuICAgICAgbGlzdC5pdGVtc1tsaXN0Lml0ZW1zLmxlbmd0aCAtIDFdLnJhdyA9IHJhdy50cmltUmlnaHQoKTtcbiAgICAgIGxpc3QuaXRlbXNbbGlzdC5pdGVtcy5sZW5ndGggLSAxXS50ZXh0ID0gaXRlbUNvbnRlbnRzLnRyaW1SaWdodCgpO1xuICAgICAgbGlzdC5yYXcgPSBsaXN0LnJhdy50cmltUmlnaHQoKTtcbiAgICAgIHZhciBsID0gbGlzdC5pdGVtcy5sZW5ndGg7XG5cbiAgICAgIC8vIEl0ZW0gY2hpbGQgdG9rZW5zIGhhbmRsZWQgaGVyZSBhdCBlbmQgYmVjYXVzZSB3ZSBuZWVkZWQgdG8gaGF2ZSB0aGUgZmluYWwgaXRlbSB0byB0cmltIGl0IGZpcnN0XG4gICAgICBmb3IgKGkgPSAwOyBpIDwgbDsgaSsrKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUudG9wID0gZmFsc2U7XG4gICAgICAgIGxpc3QuaXRlbXNbaV0udG9rZW5zID0gdGhpcy5sZXhlci5ibG9ja1Rva2VucyhsaXN0Lml0ZW1zW2ldLnRleHQsIFtdKTtcbiAgICAgICAgaWYgKCFsaXN0Lmxvb3NlKSB7XG4gICAgICAgICAgLy8gQ2hlY2sgaWYgbGlzdCBzaG91bGQgYmUgbG9vc2VcbiAgICAgICAgICB2YXIgc3BhY2VycyA9IGxpc3QuaXRlbXNbaV0udG9rZW5zLmZpbHRlcihmdW5jdGlvbiAodCkge1xuICAgICAgICAgICAgcmV0dXJuIHQudHlwZSA9PT0gJ3NwYWNlJztcbiAgICAgICAgICB9KTtcbiAgICAgICAgICB2YXIgaGFzTXVsdGlwbGVMaW5lQnJlYWtzID0gc3BhY2Vycy5sZW5ndGggPiAwICYmIHNwYWNlcnMuc29tZShmdW5jdGlvbiAodCkge1xuICAgICAgICAgICAgcmV0dXJuIC9cXG4uKlxcbi8udGVzdCh0LnJhdyk7XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgbGlzdC5sb29zZSA9IGhhc011bHRpcGxlTGluZUJyZWFrcztcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBTZXQgYWxsIGl0ZW1zIHRvIGxvb3NlIGlmIGxpc3QgaXMgbG9vc2VcbiAgICAgIGlmIChsaXN0Lmxvb3NlKSB7XG4gICAgICAgIGZvciAoaSA9IDA7IGkgPCBsOyBpKyspIHtcbiAgICAgICAgICBsaXN0Lml0ZW1zW2ldLmxvb3NlID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgcmV0dXJuIGxpc3Q7XG4gICAgfVxuICB9O1xuICBfcHJvdG8uaHRtbCA9IGZ1bmN0aW9uIGh0bWwoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2suaHRtbC5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgdmFyIHRva2VuID0ge1xuICAgICAgICB0eXBlOiAnaHRtbCcsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICBwcmU6ICF0aGlzLm9wdGlvbnMuc2FuaXRpemVyICYmIChjYXBbMV0gPT09ICdwcmUnIHx8IGNhcFsxXSA9PT0gJ3NjcmlwdCcgfHwgY2FwWzFdID09PSAnc3R5bGUnKSxcbiAgICAgICAgdGV4dDogY2FwWzBdXG4gICAgICB9O1xuICAgICAgaWYgKHRoaXMub3B0aW9ucy5zYW5pdGl6ZSkge1xuICAgICAgICB2YXIgdGV4dCA9IHRoaXMub3B0aW9ucy5zYW5pdGl6ZXIgPyB0aGlzLm9wdGlvbnMuc2FuaXRpemVyKGNhcFswXSkgOiBlc2NhcGUoY2FwWzBdKTtcbiAgICAgICAgdG9rZW4udHlwZSA9ICdwYXJhZ3JhcGgnO1xuICAgICAgICB0b2tlbi50ZXh0ID0gdGV4dDtcbiAgICAgICAgdG9rZW4udG9rZW5zID0gdGhpcy5sZXhlci5pbmxpbmUodGV4dCk7XG4gICAgICB9XG4gICAgICByZXR1cm4gdG9rZW47XG4gICAgfVxuICB9O1xuICBfcHJvdG8uZGVmID0gZnVuY3Rpb24gZGVmKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmJsb2NrLmRlZi5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgdmFyIHRhZyA9IGNhcFsxXS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1xccysvZywgJyAnKTtcbiAgICAgIHZhciBocmVmID0gY2FwWzJdID8gY2FwWzJdLnJlcGxhY2UoL148KC4qKT4kLywgJyQxJykucmVwbGFjZSh0aGlzLnJ1bGVzLmlubGluZS5fZXNjYXBlcywgJyQxJykgOiAnJztcbiAgICAgIHZhciB0aXRsZSA9IGNhcFszXSA/IGNhcFszXS5zdWJzdHJpbmcoMSwgY2FwWzNdLmxlbmd0aCAtIDEpLnJlcGxhY2UodGhpcy5ydWxlcy5pbmxpbmUuX2VzY2FwZXMsICckMScpIDogY2FwWzNdO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2RlZicsXG4gICAgICAgIHRhZzogdGFnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgaHJlZjogaHJlZixcbiAgICAgICAgdGl0bGU6IHRpdGxlXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLnRhYmxlID0gZnVuY3Rpb24gdGFibGUoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2sudGFibGUuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciBpdGVtID0ge1xuICAgICAgICB0eXBlOiAndGFibGUnLFxuICAgICAgICBoZWFkZXI6IHNwbGl0Q2VsbHMoY2FwWzFdKS5tYXAoZnVuY3Rpb24gKGMpIHtcbiAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgdGV4dDogY1xuICAgICAgICAgIH07XG4gICAgICAgIH0pLFxuICAgICAgICBhbGlnbjogY2FwWzJdLnJlcGxhY2UoL14gKnxcXHwgKiQvZywgJycpLnNwbGl0KC8gKlxcfCAqLyksXG4gICAgICAgIHJvd3M6IGNhcFszXSAmJiBjYXBbM10udHJpbSgpID8gY2FwWzNdLnJlcGxhY2UoL1xcblsgXFx0XSokLywgJycpLnNwbGl0KCdcXG4nKSA6IFtdXG4gICAgICB9O1xuICAgICAgaWYgKGl0ZW0uaGVhZGVyLmxlbmd0aCA9PT0gaXRlbS5hbGlnbi5sZW5ndGgpIHtcbiAgICAgICAgaXRlbS5yYXcgPSBjYXBbMF07XG4gICAgICAgIHZhciBsID0gaXRlbS5hbGlnbi5sZW5ndGg7XG4gICAgICAgIHZhciBpLCBqLCBrLCByb3c7XG4gICAgICAgIGZvciAoaSA9IDA7IGkgPCBsOyBpKyspIHtcbiAgICAgICAgICBpZiAoL14gKi0rOiAqJC8udGVzdChpdGVtLmFsaWduW2ldKSkge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9ICdyaWdodCc7XG4gICAgICAgICAgfSBlbHNlIGlmICgvXiAqOi0rOiAqJC8udGVzdChpdGVtLmFsaWduW2ldKSkge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9ICdjZW50ZXInO1xuICAgICAgICAgIH0gZWxzZSBpZiAoL14gKjotKyAqJC8udGVzdChpdGVtLmFsaWduW2ldKSkge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9ICdsZWZ0JztcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgaXRlbS5hbGlnbltpXSA9IG51bGw7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGwgPSBpdGVtLnJvd3MubGVuZ3RoO1xuICAgICAgICBmb3IgKGkgPSAwOyBpIDwgbDsgaSsrKSB7XG4gICAgICAgICAgaXRlbS5yb3dzW2ldID0gc3BsaXRDZWxscyhpdGVtLnJvd3NbaV0sIGl0ZW0uaGVhZGVyLmxlbmd0aCkubWFwKGZ1bmN0aW9uIChjKSB7XG4gICAgICAgICAgICByZXR1cm4ge1xuICAgICAgICAgICAgICB0ZXh0OiBjXG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH0pO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gcGFyc2UgY2hpbGQgdG9rZW5zIGluc2lkZSBoZWFkZXJzIGFuZCBjZWxsc1xuXG4gICAgICAgIC8vIGhlYWRlciBjaGlsZCB0b2tlbnNcbiAgICAgICAgbCA9IGl0ZW0uaGVhZGVyLmxlbmd0aDtcbiAgICAgICAgZm9yIChqID0gMDsgaiA8IGw7IGorKykge1xuICAgICAgICAgIGl0ZW0uaGVhZGVyW2pdLnRva2VucyA9IHRoaXMubGV4ZXIuaW5saW5lKGl0ZW0uaGVhZGVyW2pdLnRleHQpO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gY2VsbCBjaGlsZCB0b2tlbnNcbiAgICAgICAgbCA9IGl0ZW0ucm93cy5sZW5ndGg7XG4gICAgICAgIGZvciAoaiA9IDA7IGogPCBsOyBqKyspIHtcbiAgICAgICAgICByb3cgPSBpdGVtLnJvd3Nbal07XG4gICAgICAgICAgZm9yIChrID0gMDsgayA8IHJvdy5sZW5ndGg7IGsrKykge1xuICAgICAgICAgICAgcm93W2tdLnRva2VucyA9IHRoaXMubGV4ZXIuaW5saW5lKHJvd1trXS50ZXh0KTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGl0ZW07XG4gICAgICB9XG4gICAgfVxuICB9O1xuICBfcHJvdG8ubGhlYWRpbmcgPSBmdW5jdGlvbiBsaGVhZGluZyhzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5ibG9jay5saGVhZGluZy5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2hlYWRpbmcnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgZGVwdGg6IGNhcFsyXS5jaGFyQXQoMCkgPT09ICc9JyA/IDEgOiAyLFxuICAgICAgICB0ZXh0OiBjYXBbMV0sXG4gICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmUoY2FwWzFdKVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by5wYXJhZ3JhcGggPSBmdW5jdGlvbiBwYXJhZ3JhcGgoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2sucGFyYWdyYXBoLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dCA9IGNhcFsxXS5jaGFyQXQoY2FwWzFdLmxlbmd0aCAtIDEpID09PSAnXFxuJyA/IGNhcFsxXS5zbGljZSgwLCAtMSkgOiBjYXBbMV07XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAncGFyYWdyYXBoJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IHRleHQsXG4gICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmUodGV4dClcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8udGV4dCA9IGZ1bmN0aW9uIHRleHQoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuYmxvY2sudGV4dC5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ3RleHQnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgdGV4dDogY2FwWzBdLFxuICAgICAgICB0b2tlbnM6IHRoaXMubGV4ZXIuaW5saW5lKGNhcFswXSlcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uZXNjYXBlID0gZnVuY3Rpb24gZXNjYXBlJDEoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuaW5saW5lLmVzY2FwZS5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2VzY2FwZScsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICB0ZXh0OiBlc2NhcGUoY2FwWzFdKVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by50YWcgPSBmdW5jdGlvbiB0YWcoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuaW5saW5lLnRhZy5leGVjKHNyYyk7XG4gICAgaWYgKGNhcCkge1xuICAgICAgaWYgKCF0aGlzLmxleGVyLnN0YXRlLmluTGluayAmJiAvXjxhIC9pLnRlc3QoY2FwWzBdKSkge1xuICAgICAgICB0aGlzLmxleGVyLnN0YXRlLmluTGluayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMubGV4ZXIuc3RhdGUuaW5MaW5rICYmIC9ePFxcL2E+L2kudGVzdChjYXBbMF0pKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUuaW5MaW5rID0gZmFsc2U7XG4gICAgICB9XG4gICAgICBpZiAoIXRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayAmJiAvXjwocHJlfGNvZGV8a2JkfHNjcmlwdCkoXFxzfD4pL2kudGVzdChjYXBbMF0pKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayAmJiAvXjxcXC8ocHJlfGNvZGV8a2JkfHNjcmlwdCkoXFxzfD4pL2kudGVzdChjYXBbMF0pKSB7XG4gICAgICAgIHRoaXMubGV4ZXIuc3RhdGUuaW5SYXdCbG9jayA9IGZhbHNlO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogdGhpcy5vcHRpb25zLnNhbml0aXplID8gJ3RleHQnIDogJ2h0bWwnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgaW5MaW5rOiB0aGlzLmxleGVyLnN0YXRlLmluTGluayxcbiAgICAgICAgaW5SYXdCbG9jazogdGhpcy5sZXhlci5zdGF0ZS5pblJhd0Jsb2NrLFxuICAgICAgICB0ZXh0OiB0aGlzLm9wdGlvbnMuc2FuaXRpemUgPyB0aGlzLm9wdGlvbnMuc2FuaXRpemVyID8gdGhpcy5vcHRpb25zLnNhbml0aXplcihjYXBbMF0pIDogZXNjYXBlKGNhcFswXSkgOiBjYXBbMF1cbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8ubGluayA9IGZ1bmN0aW9uIGxpbmsoc3JjKSB7XG4gICAgdmFyIGNhcCA9IHRoaXMucnVsZXMuaW5saW5lLmxpbmsuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciB0cmltbWVkVXJsID0gY2FwWzJdLnRyaW0oKTtcbiAgICAgIGlmICghdGhpcy5vcHRpb25zLnBlZGFudGljICYmIC9ePC8udGVzdCh0cmltbWVkVXJsKSkge1xuICAgICAgICAvLyBjb21tb25tYXJrIHJlcXVpcmVzIG1hdGNoaW5nIGFuZ2xlIGJyYWNrZXRzXG4gICAgICAgIGlmICghLz4kLy50ZXN0KHRyaW1tZWRVcmwpKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gZW5kaW5nIGFuZ2xlIGJyYWNrZXQgY2Fubm90IGJlIGVzY2FwZWRcbiAgICAgICAgdmFyIHJ0cmltU2xhc2ggPSBydHJpbSh0cmltbWVkVXJsLnNsaWNlKDAsIC0xKSwgJ1xcXFwnKTtcbiAgICAgICAgaWYgKCh0cmltbWVkVXJsLmxlbmd0aCAtIHJ0cmltU2xhc2gubGVuZ3RoKSAlIDIgPT09IDApIHtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIGZpbmQgY2xvc2luZyBwYXJlbnRoZXNpc1xuICAgICAgICB2YXIgbGFzdFBhcmVuSW5kZXggPSBmaW5kQ2xvc2luZ0JyYWNrZXQoY2FwWzJdLCAnKCknKTtcbiAgICAgICAgaWYgKGxhc3RQYXJlbkluZGV4ID4gLTEpIHtcbiAgICAgICAgICB2YXIgc3RhcnQgPSBjYXBbMF0uaW5kZXhPZignIScpID09PSAwID8gNSA6IDQ7XG4gICAgICAgICAgdmFyIGxpbmtMZW4gPSBzdGFydCArIGNhcFsxXS5sZW5ndGggKyBsYXN0UGFyZW5JbmRleDtcbiAgICAgICAgICBjYXBbMl0gPSBjYXBbMl0uc3Vic3RyaW5nKDAsIGxhc3RQYXJlbkluZGV4KTtcbiAgICAgICAgICBjYXBbMF0gPSBjYXBbMF0uc3Vic3RyaW5nKDAsIGxpbmtMZW4pLnRyaW0oKTtcbiAgICAgICAgICBjYXBbM10gPSAnJztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgdmFyIGhyZWYgPSBjYXBbMl07XG4gICAgICB2YXIgdGl0bGUgPSAnJztcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMucGVkYW50aWMpIHtcbiAgICAgICAgLy8gc3BsaXQgcGVkYW50aWMgaHJlZiBhbmQgdGl0bGVcbiAgICAgICAgdmFyIGxpbmsgPSAvXihbXidcIl0qW15cXHNdKVxccysoWydcIl0pKC4qKVxcMi8uZXhlYyhocmVmKTtcbiAgICAgICAgaWYgKGxpbmspIHtcbiAgICAgICAgICBocmVmID0gbGlua1sxXTtcbiAgICAgICAgICB0aXRsZSA9IGxpbmtbM107XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRpdGxlID0gY2FwWzNdID8gY2FwWzNdLnNsaWNlKDEsIC0xKSA6ICcnO1xuICAgICAgfVxuICAgICAgaHJlZiA9IGhyZWYudHJpbSgpO1xuICAgICAgaWYgKC9ePC8udGVzdChocmVmKSkge1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljICYmICEvPiQvLnRlc3QodHJpbW1lZFVybCkpIHtcbiAgICAgICAgICAvLyBwZWRhbnRpYyBhbGxvd3Mgc3RhcnRpbmcgYW5nbGUgYnJhY2tldCB3aXRob3V0IGVuZGluZyBhbmdsZSBicmFja2V0XG4gICAgICAgICAgaHJlZiA9IGhyZWYuc2xpY2UoMSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaHJlZiA9IGhyZWYuc2xpY2UoMSwgLTEpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICByZXR1cm4gb3V0cHV0TGluayhjYXAsIHtcbiAgICAgICAgaHJlZjogaHJlZiA/IGhyZWYucmVwbGFjZSh0aGlzLnJ1bGVzLmlubGluZS5fZXNjYXBlcywgJyQxJykgOiBocmVmLFxuICAgICAgICB0aXRsZTogdGl0bGUgPyB0aXRsZS5yZXBsYWNlKHRoaXMucnVsZXMuaW5saW5lLl9lc2NhcGVzLCAnJDEnKSA6IHRpdGxlXG4gICAgICB9LCBjYXBbMF0sIHRoaXMubGV4ZXIpO1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLnJlZmxpbmsgPSBmdW5jdGlvbiByZWZsaW5rKHNyYywgbGlua3MpIHtcbiAgICB2YXIgY2FwO1xuICAgIGlmICgoY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUucmVmbGluay5leGVjKHNyYykpIHx8IChjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS5ub2xpbmsuZXhlYyhzcmMpKSkge1xuICAgICAgdmFyIGxpbmsgPSAoY2FwWzJdIHx8IGNhcFsxXSkucmVwbGFjZSgvXFxzKy9nLCAnICcpO1xuICAgICAgbGluayA9IGxpbmtzW2xpbmsudG9Mb3dlckNhc2UoKV07XG4gICAgICBpZiAoIWxpbmspIHtcbiAgICAgICAgdmFyIHRleHQgPSBjYXBbMF0uY2hhckF0KDApO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHR5cGU6ICd0ZXh0JyxcbiAgICAgICAgICByYXc6IHRleHQsXG4gICAgICAgICAgdGV4dDogdGV4dFxuICAgICAgICB9O1xuICAgICAgfVxuICAgICAgcmV0dXJuIG91dHB1dExpbmsoY2FwLCBsaW5rLCBjYXBbMF0sIHRoaXMubGV4ZXIpO1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmVtU3Ryb25nID0gZnVuY3Rpb24gZW1TdHJvbmcoc3JjLCBtYXNrZWRTcmMsIHByZXZDaGFyKSB7XG4gICAgaWYgKHByZXZDaGFyID09PSB2b2lkIDApIHtcbiAgICAgIHByZXZDaGFyID0gJyc7XG4gICAgfVxuICAgIHZhciBtYXRjaCA9IHRoaXMucnVsZXMuaW5saW5lLmVtU3Ryb25nLmxEZWxpbS5leGVjKHNyYyk7XG4gICAgaWYgKCFtYXRjaCkgcmV0dXJuO1xuXG4gICAgLy8gXyBjYW4ndCBiZSBiZXR3ZWVuIHR3byBhbHBoYW51bWVyaWNzLiBcXHB7TH1cXHB7Tn0gaW5jbHVkZXMgbm9uLWVuZ2xpc2ggYWxwaGFiZXQvbnVtYmVycyBhcyB3ZWxsXG4gICAgaWYgKG1hdGNoWzNdICYmIHByZXZDaGFyLm1hdGNoKC8oPzpbMC05QS1aYS16XFx4QUFcXHhCMlxceEIzXFx4QjVcXHhCOVxceEJBXFx4QkMtXFx4QkVcXHhDMC1cXHhENlxceEQ4LVxceEY2XFx4RjgtXFx1MDJDMVxcdTAyQzYtXFx1MDJEMVxcdTAyRTAtXFx1MDJFNFxcdTAyRUNcXHUwMkVFXFx1MDM3MC1cXHUwMzc0XFx1MDM3NlxcdTAzNzdcXHUwMzdBLVxcdTAzN0RcXHUwMzdGXFx1MDM4NlxcdTAzODgtXFx1MDM4QVxcdTAzOENcXHUwMzhFLVxcdTAzQTFcXHUwM0EzLVxcdTAzRjVcXHUwM0Y3LVxcdTA0ODFcXHUwNDhBLVxcdTA1MkZcXHUwNTMxLVxcdTA1NTZcXHUwNTU5XFx1MDU2MC1cXHUwNTg4XFx1MDVEMC1cXHUwNUVBXFx1MDVFRi1cXHUwNUYyXFx1MDYyMC1cXHUwNjRBXFx1MDY2MC1cXHUwNjY5XFx1MDY2RVxcdTA2NkZcXHUwNjcxLVxcdTA2RDNcXHUwNkQ1XFx1MDZFNVxcdTA2RTZcXHUwNkVFLVxcdTA2RkNcXHUwNkZGXFx1MDcxMFxcdTA3MTItXFx1MDcyRlxcdTA3NEQtXFx1MDdBNVxcdTA3QjFcXHUwN0MwLVxcdTA3RUFcXHUwN0Y0XFx1MDdGNVxcdTA3RkFcXHUwODAwLVxcdTA4MTVcXHUwODFBXFx1MDgyNFxcdTA4MjhcXHUwODQwLVxcdTA4NThcXHUwODYwLVxcdTA4NkFcXHUwODcwLVxcdTA4ODdcXHUwODg5LVxcdTA4OEVcXHUwOEEwLVxcdTA4QzlcXHUwOTA0LVxcdTA5MzlcXHUwOTNEXFx1MDk1MFxcdTA5NTgtXFx1MDk2MVxcdTA5NjYtXFx1MDk2RlxcdTA5NzEtXFx1MDk4MFxcdTA5ODUtXFx1MDk4Q1xcdTA5OEZcXHUwOTkwXFx1MDk5My1cXHUwOUE4XFx1MDlBQS1cXHUwOUIwXFx1MDlCMlxcdTA5QjYtXFx1MDlCOVxcdTA5QkRcXHUwOUNFXFx1MDlEQ1xcdTA5RERcXHUwOURGLVxcdTA5RTFcXHUwOUU2LVxcdTA5RjFcXHUwOUY0LVxcdTA5RjlcXHUwOUZDXFx1MEEwNS1cXHUwQTBBXFx1MEEwRlxcdTBBMTBcXHUwQTEzLVxcdTBBMjhcXHUwQTJBLVxcdTBBMzBcXHUwQTMyXFx1MEEzM1xcdTBBMzVcXHUwQTM2XFx1MEEzOFxcdTBBMzlcXHUwQTU5LVxcdTBBNUNcXHUwQTVFXFx1MEE2Ni1cXHUwQTZGXFx1MEE3Mi1cXHUwQTc0XFx1MEE4NS1cXHUwQThEXFx1MEE4Ri1cXHUwQTkxXFx1MEE5My1cXHUwQUE4XFx1MEFBQS1cXHUwQUIwXFx1MEFCMlxcdTBBQjNcXHUwQUI1LVxcdTBBQjlcXHUwQUJEXFx1MEFEMFxcdTBBRTBcXHUwQUUxXFx1MEFFNi1cXHUwQUVGXFx1MEFGOVxcdTBCMDUtXFx1MEIwQ1xcdTBCMEZcXHUwQjEwXFx1MEIxMy1cXHUwQjI4XFx1MEIyQS1cXHUwQjMwXFx1MEIzMlxcdTBCMzNcXHUwQjM1LVxcdTBCMzlcXHUwQjNEXFx1MEI1Q1xcdTBCNURcXHUwQjVGLVxcdTBCNjFcXHUwQjY2LVxcdTBCNkZcXHUwQjcxLVxcdTBCNzdcXHUwQjgzXFx1MEI4NS1cXHUwQjhBXFx1MEI4RS1cXHUwQjkwXFx1MEI5Mi1cXHUwQjk1XFx1MEI5OVxcdTBCOUFcXHUwQjlDXFx1MEI5RVxcdTBCOUZcXHUwQkEzXFx1MEJBNFxcdTBCQTgtXFx1MEJBQVxcdTBCQUUtXFx1MEJCOVxcdTBCRDBcXHUwQkU2LVxcdTBCRjJcXHUwQzA1LVxcdTBDMENcXHUwQzBFLVxcdTBDMTBcXHUwQzEyLVxcdTBDMjhcXHUwQzJBLVxcdTBDMzlcXHUwQzNEXFx1MEM1OC1cXHUwQzVBXFx1MEM1RFxcdTBDNjBcXHUwQzYxXFx1MEM2Ni1cXHUwQzZGXFx1MEM3OC1cXHUwQzdFXFx1MEM4MFxcdTBDODUtXFx1MEM4Q1xcdTBDOEUtXFx1MEM5MFxcdTBDOTItXFx1MENBOFxcdTBDQUEtXFx1MENCM1xcdTBDQjUtXFx1MENCOVxcdTBDQkRcXHUwQ0REXFx1MENERVxcdTBDRTBcXHUwQ0UxXFx1MENFNi1cXHUwQ0VGXFx1MENGMVxcdTBDRjJcXHUwRDA0LVxcdTBEMENcXHUwRDBFLVxcdTBEMTBcXHUwRDEyLVxcdTBEM0FcXHUwRDNEXFx1MEQ0RVxcdTBENTQtXFx1MEQ1NlxcdTBENTgtXFx1MEQ2MVxcdTBENjYtXFx1MEQ3OFxcdTBEN0EtXFx1MEQ3RlxcdTBEODUtXFx1MEQ5NlxcdTBEOUEtXFx1MERCMVxcdTBEQjMtXFx1MERCQlxcdTBEQkRcXHUwREMwLVxcdTBEQzZcXHUwREU2LVxcdTBERUZcXHUwRTAxLVxcdTBFMzBcXHUwRTMyXFx1MEUzM1xcdTBFNDAtXFx1MEU0NlxcdTBFNTAtXFx1MEU1OVxcdTBFODFcXHUwRTgyXFx1MEU4NFxcdTBFODYtXFx1MEU4QVxcdTBFOEMtXFx1MEVBM1xcdTBFQTVcXHUwRUE3LVxcdTBFQjBcXHUwRUIyXFx1MEVCM1xcdTBFQkRcXHUwRUMwLVxcdTBFQzRcXHUwRUM2XFx1MEVEMC1cXHUwRUQ5XFx1MEVEQy1cXHUwRURGXFx1MEYwMFxcdTBGMjAtXFx1MEYzM1xcdTBGNDAtXFx1MEY0N1xcdTBGNDktXFx1MEY2Q1xcdTBGODgtXFx1MEY4Q1xcdTEwMDAtXFx1MTAyQVxcdTEwM0YtXFx1MTA0OVxcdTEwNTAtXFx1MTA1NVxcdTEwNUEtXFx1MTA1RFxcdTEwNjFcXHUxMDY1XFx1MTA2NlxcdTEwNkUtXFx1MTA3MFxcdTEwNzUtXFx1MTA4MVxcdTEwOEVcXHUxMDkwLVxcdTEwOTlcXHUxMEEwLVxcdTEwQzVcXHUxMEM3XFx1MTBDRFxcdTEwRDAtXFx1MTBGQVxcdTEwRkMtXFx1MTI0OFxcdTEyNEEtXFx1MTI0RFxcdTEyNTAtXFx1MTI1NlxcdTEyNThcXHUxMjVBLVxcdTEyNURcXHUxMjYwLVxcdTEyODhcXHUxMjhBLVxcdTEyOERcXHUxMjkwLVxcdTEyQjBcXHUxMkIyLVxcdTEyQjVcXHUxMkI4LVxcdTEyQkVcXHUxMkMwXFx1MTJDMi1cXHUxMkM1XFx1MTJDOC1cXHUxMkQ2XFx1MTJEOC1cXHUxMzEwXFx1MTMxMi1cXHUxMzE1XFx1MTMxOC1cXHUxMzVBXFx1MTM2OS1cXHUxMzdDXFx1MTM4MC1cXHUxMzhGXFx1MTNBMC1cXHUxM0Y1XFx1MTNGOC1cXHUxM0ZEXFx1MTQwMS1cXHUxNjZDXFx1MTY2Ri1cXHUxNjdGXFx1MTY4MS1cXHUxNjlBXFx1MTZBMC1cXHUxNkVBXFx1MTZFRS1cXHUxNkY4XFx1MTcwMC1cXHUxNzExXFx1MTcxRi1cXHUxNzMxXFx1MTc0MC1cXHUxNzUxXFx1MTc2MC1cXHUxNzZDXFx1MTc2RS1cXHUxNzcwXFx1MTc4MC1cXHUxN0IzXFx1MTdEN1xcdTE3RENcXHUxN0UwLVxcdTE3RTlcXHUxN0YwLVxcdTE3RjlcXHUxODEwLVxcdTE4MTlcXHUxODIwLVxcdTE4NzhcXHUxODgwLVxcdTE4ODRcXHUxODg3LVxcdTE4QThcXHUxOEFBXFx1MThCMC1cXHUxOEY1XFx1MTkwMC1cXHUxOTFFXFx1MTk0Ni1cXHUxOTZEXFx1MTk3MC1cXHUxOTc0XFx1MTk4MC1cXHUxOUFCXFx1MTlCMC1cXHUxOUM5XFx1MTlEMC1cXHUxOURBXFx1MUEwMC1cXHUxQTE2XFx1MUEyMC1cXHUxQTU0XFx1MUE4MC1cXHUxQTg5XFx1MUE5MC1cXHUxQTk5XFx1MUFBN1xcdTFCMDUtXFx1MUIzM1xcdTFCNDUtXFx1MUI0Q1xcdTFCNTAtXFx1MUI1OVxcdTFCODMtXFx1MUJBMFxcdTFCQUUtXFx1MUJFNVxcdTFDMDAtXFx1MUMyM1xcdTFDNDAtXFx1MUM0OVxcdTFDNEQtXFx1MUM3RFxcdTFDODAtXFx1MUM4OFxcdTFDOTAtXFx1MUNCQVxcdTFDQkQtXFx1MUNCRlxcdTFDRTktXFx1MUNFQ1xcdTFDRUUtXFx1MUNGM1xcdTFDRjVcXHUxQ0Y2XFx1MUNGQVxcdTFEMDAtXFx1MURCRlxcdTFFMDAtXFx1MUYxNVxcdTFGMTgtXFx1MUYxRFxcdTFGMjAtXFx1MUY0NVxcdTFGNDgtXFx1MUY0RFxcdTFGNTAtXFx1MUY1N1xcdTFGNTlcXHUxRjVCXFx1MUY1RFxcdTFGNUYtXFx1MUY3RFxcdTFGODAtXFx1MUZCNFxcdTFGQjYtXFx1MUZCQ1xcdTFGQkVcXHUxRkMyLVxcdTFGQzRcXHUxRkM2LVxcdTFGQ0NcXHUxRkQwLVxcdTFGRDNcXHUxRkQ2LVxcdTFGREJcXHUxRkUwLVxcdTFGRUNcXHUxRkYyLVxcdTFGRjRcXHUxRkY2LVxcdTFGRkNcXHUyMDcwXFx1MjA3MVxcdTIwNzQtXFx1MjA3OVxcdTIwN0YtXFx1MjA4OVxcdTIwOTAtXFx1MjA5Q1xcdTIxMDJcXHUyMTA3XFx1MjEwQS1cXHUyMTEzXFx1MjExNVxcdTIxMTktXFx1MjExRFxcdTIxMjRcXHUyMTI2XFx1MjEyOFxcdTIxMkEtXFx1MjEyRFxcdTIxMkYtXFx1MjEzOVxcdTIxM0MtXFx1MjEzRlxcdTIxNDUtXFx1MjE0OVxcdTIxNEVcXHUyMTUwLVxcdTIxODlcXHUyNDYwLVxcdTI0OUJcXHUyNEVBLVxcdTI0RkZcXHUyNzc2LVxcdTI3OTNcXHUyQzAwLVxcdTJDRTRcXHUyQ0VCLVxcdTJDRUVcXHUyQ0YyXFx1MkNGM1xcdTJDRkRcXHUyRDAwLVxcdTJEMjVcXHUyRDI3XFx1MkQyRFxcdTJEMzAtXFx1MkQ2N1xcdTJENkZcXHUyRDgwLVxcdTJEOTZcXHUyREEwLVxcdTJEQTZcXHUyREE4LVxcdTJEQUVcXHUyREIwLVxcdTJEQjZcXHUyREI4LVxcdTJEQkVcXHUyREMwLVxcdTJEQzZcXHUyREM4LVxcdTJEQ0VcXHUyREQwLVxcdTJERDZcXHUyREQ4LVxcdTJEREVcXHUyRTJGXFx1MzAwNS1cXHUzMDA3XFx1MzAyMS1cXHUzMDI5XFx1MzAzMS1cXHUzMDM1XFx1MzAzOC1cXHUzMDNDXFx1MzA0MS1cXHUzMDk2XFx1MzA5RC1cXHUzMDlGXFx1MzBBMS1cXHUzMEZBXFx1MzBGQy1cXHUzMEZGXFx1MzEwNS1cXHUzMTJGXFx1MzEzMS1cXHUzMThFXFx1MzE5Mi1cXHUzMTk1XFx1MzFBMC1cXHUzMUJGXFx1MzFGMC1cXHUzMUZGXFx1MzIyMC1cXHUzMjI5XFx1MzI0OC1cXHUzMjRGXFx1MzI1MS1cXHUzMjVGXFx1MzI4MC1cXHUzMjg5XFx1MzJCMS1cXHUzMkJGXFx1MzQwMC1cXHU0REJGXFx1NEUwMC1cXHVBNDhDXFx1QTREMC1cXHVBNEZEXFx1QTUwMC1cXHVBNjBDXFx1QTYxMC1cXHVBNjJCXFx1QTY0MC1cXHVBNjZFXFx1QTY3Ri1cXHVBNjlEXFx1QTZBMC1cXHVBNkVGXFx1QTcxNy1cXHVBNzFGXFx1QTcyMi1cXHVBNzg4XFx1QTc4Qi1cXHVBN0NBXFx1QTdEMFxcdUE3RDFcXHVBN0QzXFx1QTdENS1cXHVBN0Q5XFx1QTdGMi1cXHVBODAxXFx1QTgwMy1cXHVBODA1XFx1QTgwNy1cXHVBODBBXFx1QTgwQy1cXHVBODIyXFx1QTgzMC1cXHVBODM1XFx1QTg0MC1cXHVBODczXFx1QTg4Mi1cXHVBOEIzXFx1QThEMC1cXHVBOEQ5XFx1QThGMi1cXHVBOEY3XFx1QThGQlxcdUE4RkRcXHVBOEZFXFx1QTkwMC1cXHVBOTI1XFx1QTkzMC1cXHVBOTQ2XFx1QTk2MC1cXHVBOTdDXFx1QTk4NC1cXHVBOUIyXFx1QTlDRi1cXHVBOUQ5XFx1QTlFMC1cXHVBOUU0XFx1QTlFNi1cXHVBOUZFXFx1QUEwMC1cXHVBQTI4XFx1QUE0MC1cXHVBQTQyXFx1QUE0NC1cXHVBQTRCXFx1QUE1MC1cXHVBQTU5XFx1QUE2MC1cXHVBQTc2XFx1QUE3QVxcdUFBN0UtXFx1QUFBRlxcdUFBQjFcXHVBQUI1XFx1QUFCNlxcdUFBQjktXFx1QUFCRFxcdUFBQzBcXHVBQUMyXFx1QUFEQi1cXHVBQUREXFx1QUFFMC1cXHVBQUVBXFx1QUFGMi1cXHVBQUY0XFx1QUIwMS1cXHVBQjA2XFx1QUIwOS1cXHVBQjBFXFx1QUIxMS1cXHVBQjE2XFx1QUIyMC1cXHVBQjI2XFx1QUIyOC1cXHVBQjJFXFx1QUIzMC1cXHVBQjVBXFx1QUI1Qy1cXHVBQjY5XFx1QUI3MC1cXHVBQkUyXFx1QUJGMC1cXHVBQkY5XFx1QUMwMC1cXHVEN0EzXFx1RDdCMC1cXHVEN0M2XFx1RDdDQi1cXHVEN0ZCXFx1RjkwMC1cXHVGQTZEXFx1RkE3MC1cXHVGQUQ5XFx1RkIwMC1cXHVGQjA2XFx1RkIxMy1cXHVGQjE3XFx1RkIxRFxcdUZCMUYtXFx1RkIyOFxcdUZCMkEtXFx1RkIzNlxcdUZCMzgtXFx1RkIzQ1xcdUZCM0VcXHVGQjQwXFx1RkI0MVxcdUZCNDNcXHVGQjQ0XFx1RkI0Ni1cXHVGQkIxXFx1RkJEMy1cXHVGRDNEXFx1RkQ1MC1cXHVGRDhGXFx1RkQ5Mi1cXHVGREM3XFx1RkRGMC1cXHVGREZCXFx1RkU3MC1cXHVGRTc0XFx1RkU3Ni1cXHVGRUZDXFx1RkYxMC1cXHVGRjE5XFx1RkYyMS1cXHVGRjNBXFx1RkY0MS1cXHVGRjVBXFx1RkY2Ni1cXHVGRkJFXFx1RkZDMi1cXHVGRkM3XFx1RkZDQS1cXHVGRkNGXFx1RkZEMi1cXHVGRkQ3XFx1RkZEQS1cXHVGRkRDXXxcXHVEODAwW1xcdURDMDAtXFx1REMwQlxcdURDMEQtXFx1REMyNlxcdURDMjgtXFx1REMzQVxcdURDM0NcXHVEQzNEXFx1REMzRi1cXHVEQzREXFx1REM1MC1cXHVEQzVEXFx1REM4MC1cXHVEQ0ZBXFx1REQwNy1cXHVERDMzXFx1REQ0MC1cXHVERDc4XFx1REQ4QVxcdUREOEJcXHVERTgwLVxcdURFOUNcXHVERUEwLVxcdURFRDBcXHVERUUxLVxcdURFRkJcXHVERjAwLVxcdURGMjNcXHVERjJELVxcdURGNEFcXHVERjUwLVxcdURGNzVcXHVERjgwLVxcdURGOURcXHVERkEwLVxcdURGQzNcXHVERkM4LVxcdURGQ0ZcXHVERkQxLVxcdURGRDVdfFxcdUQ4MDFbXFx1REMwMC1cXHVEQzlEXFx1RENBMC1cXHVEQ0E5XFx1RENCMC1cXHVEQ0QzXFx1RENEOC1cXHVEQ0ZCXFx1REQwMC1cXHVERDI3XFx1REQzMC1cXHVERDYzXFx1REQ3MC1cXHVERDdBXFx1REQ3Qy1cXHVERDhBXFx1REQ4Qy1cXHVERDkyXFx1REQ5NFxcdUREOTVcXHVERDk3LVxcdUREQTFcXHVEREEzLVxcdUREQjFcXHVEREIzLVxcdUREQjlcXHVEREJCXFx1RERCQ1xcdURFMDAtXFx1REYzNlxcdURGNDAtXFx1REY1NVxcdURGNjAtXFx1REY2N1xcdURGODAtXFx1REY4NVxcdURGODctXFx1REZCMFxcdURGQjItXFx1REZCQV18XFx1RDgwMltcXHVEQzAwLVxcdURDMDVcXHVEQzA4XFx1REMwQS1cXHVEQzM1XFx1REMzN1xcdURDMzhcXHVEQzNDXFx1REMzRi1cXHVEQzU1XFx1REM1OC1cXHVEQzc2XFx1REM3OS1cXHVEQzlFXFx1RENBNy1cXHVEQ0FGXFx1RENFMC1cXHVEQ0YyXFx1RENGNFxcdURDRjVcXHVEQ0ZCLVxcdUREMUJcXHVERDIwLVxcdUREMzlcXHVERDgwLVxcdUREQjdcXHVEREJDLVxcdUREQ0ZcXHVEREQyLVxcdURFMDBcXHVERTEwLVxcdURFMTNcXHVERTE1LVxcdURFMTdcXHVERTE5LVxcdURFMzVcXHVERTQwLVxcdURFNDhcXHVERTYwLVxcdURFN0VcXHVERTgwLVxcdURFOUZcXHVERUMwLVxcdURFQzdcXHVERUM5LVxcdURFRTRcXHVERUVCLVxcdURFRUZcXHVERjAwLVxcdURGMzVcXHVERjQwLVxcdURGNTVcXHVERjU4LVxcdURGNzJcXHVERjc4LVxcdURGOTFcXHVERkE5LVxcdURGQUZdfFxcdUQ4MDNbXFx1REMwMC1cXHVEQzQ4XFx1REM4MC1cXHVEQ0IyXFx1RENDMC1cXHVEQ0YyXFx1RENGQS1cXHVERDIzXFx1REQzMC1cXHVERDM5XFx1REU2MC1cXHVERTdFXFx1REU4MC1cXHVERUE5XFx1REVCMFxcdURFQjFcXHVERjAwLVxcdURGMjdcXHVERjMwLVxcdURGNDVcXHVERjUxLVxcdURGNTRcXHVERjcwLVxcdURGODFcXHVERkIwLVxcdURGQ0JcXHVERkUwLVxcdURGRjZdfFxcdUQ4MDRbXFx1REMwMy1cXHVEQzM3XFx1REM1Mi1cXHVEQzZGXFx1REM3MVxcdURDNzJcXHVEQzc1XFx1REM4My1cXHVEQ0FGXFx1RENEMC1cXHVEQ0U4XFx1RENGMC1cXHVEQ0Y5XFx1REQwMy1cXHVERDI2XFx1REQzNi1cXHVERDNGXFx1REQ0NFxcdURENDdcXHVERDUwLVxcdURENzJcXHVERDc2XFx1REQ4My1cXHVEREIyXFx1RERDMS1cXHVEREM0XFx1REREMC1cXHVERERBXFx1REREQ1xcdURERTEtXFx1RERGNFxcdURFMDAtXFx1REUxMVxcdURFMTMtXFx1REUyQlxcdURFODAtXFx1REU4NlxcdURFODhcXHVERThBLVxcdURFOERcXHVERThGLVxcdURFOURcXHVERTlGLVxcdURFQThcXHVERUIwLVxcdURFREVcXHVERUYwLVxcdURFRjlcXHVERjA1LVxcdURGMENcXHVERjBGXFx1REYxMFxcdURGMTMtXFx1REYyOFxcdURGMkEtXFx1REYzMFxcdURGMzJcXHVERjMzXFx1REYzNS1cXHVERjM5XFx1REYzRFxcdURGNTBcXHVERjVELVxcdURGNjFdfFxcdUQ4MDVbXFx1REMwMC1cXHVEQzM0XFx1REM0Ny1cXHVEQzRBXFx1REM1MC1cXHVEQzU5XFx1REM1Ri1cXHVEQzYxXFx1REM4MC1cXHVEQ0FGXFx1RENDNFxcdURDQzVcXHVEQ0M3XFx1RENEMC1cXHVEQ0Q5XFx1REQ4MC1cXHVEREFFXFx1REREOC1cXHVERERCXFx1REUwMC1cXHVERTJGXFx1REU0NFxcdURFNTAtXFx1REU1OVxcdURFODAtXFx1REVBQVxcdURFQjhcXHVERUMwLVxcdURFQzlcXHVERjAwLVxcdURGMUFcXHVERjMwLVxcdURGM0JcXHVERjQwLVxcdURGNDZdfFxcdUQ4MDZbXFx1REMwMC1cXHVEQzJCXFx1RENBMC1cXHVEQ0YyXFx1RENGRi1cXHVERDA2XFx1REQwOVxcdUREMEMtXFx1REQxM1xcdUREMTVcXHVERDE2XFx1REQxOC1cXHVERDJGXFx1REQzRlxcdURENDFcXHVERDUwLVxcdURENTlcXHVEREEwLVxcdUREQTdcXHVEREFBLVxcdURERDBcXHVEREUxXFx1RERFM1xcdURFMDBcXHVERTBCLVxcdURFMzJcXHVERTNBXFx1REU1MFxcdURFNUMtXFx1REU4OVxcdURFOURcXHVERUIwLVxcdURFRjhdfFxcdUQ4MDdbXFx1REMwMC1cXHVEQzA4XFx1REMwQS1cXHVEQzJFXFx1REM0MFxcdURDNTAtXFx1REM2Q1xcdURDNzItXFx1REM4RlxcdUREMDAtXFx1REQwNlxcdUREMDhcXHVERDA5XFx1REQwQi1cXHVERDMwXFx1REQ0NlxcdURENTAtXFx1REQ1OVxcdURENjAtXFx1REQ2NVxcdURENjdcXHVERDY4XFx1REQ2QS1cXHVERDg5XFx1REQ5OFxcdUREQTAtXFx1RERBOVxcdURFRTAtXFx1REVGMlxcdURGQjBcXHVERkMwLVxcdURGRDRdfFxcdUQ4MDhbXFx1REMwMC1cXHVERjk5XXxcXHVEODA5W1xcdURDMDAtXFx1REM2RVxcdURDODAtXFx1REQ0M118XFx1RDgwQltcXHVERjkwLVxcdURGRjBdfFtcXHVEODBDXFx1RDgxQy1cXHVEODIwXFx1RDgyMlxcdUQ4NDAtXFx1RDg2OFxcdUQ4NkEtXFx1RDg2Q1xcdUQ4NkYtXFx1RDg3MlxcdUQ4NzQtXFx1RDg3OVxcdUQ4ODAtXFx1RDg4M11bXFx1REMwMC1cXHVERkZGXXxcXHVEODBEW1xcdURDMDAtXFx1REMyRV18XFx1RDgxMVtcXHVEQzAwLVxcdURFNDZdfFxcdUQ4MUFbXFx1REMwMC1cXHVERTM4XFx1REU0MC1cXHVERTVFXFx1REU2MC1cXHVERTY5XFx1REU3MC1cXHVERUJFXFx1REVDMC1cXHVERUM5XFx1REVEMC1cXHVERUVEXFx1REYwMC1cXHVERjJGXFx1REY0MC1cXHVERjQzXFx1REY1MC1cXHVERjU5XFx1REY1Qi1cXHVERjYxXFx1REY2My1cXHVERjc3XFx1REY3RC1cXHVERjhGXXxcXHVEODFCW1xcdURFNDAtXFx1REU5NlxcdURGMDAtXFx1REY0QVxcdURGNTBcXHVERjkzLVxcdURGOUZcXHVERkUwXFx1REZFMVxcdURGRTNdfFxcdUQ4MjFbXFx1REMwMC1cXHVERkY3XXxcXHVEODIzW1xcdURDMDAtXFx1RENENVxcdUREMDAtXFx1REQwOF18XFx1RDgyQltcXHVERkYwLVxcdURGRjNcXHVERkY1LVxcdURGRkJcXHVERkZEXFx1REZGRV18XFx1RDgyQ1tcXHVEQzAwLVxcdUREMjJcXHVERDUwLVxcdURENTJcXHVERDY0LVxcdURENjdcXHVERDcwLVxcdURFRkJdfFxcdUQ4MkZbXFx1REMwMC1cXHVEQzZBXFx1REM3MC1cXHVEQzdDXFx1REM4MC1cXHVEQzg4XFx1REM5MC1cXHVEQzk5XXxcXHVEODM0W1xcdURFRTAtXFx1REVGM1xcdURGNjAtXFx1REY3OF18XFx1RDgzNVtcXHVEQzAwLVxcdURDNTRcXHVEQzU2LVxcdURDOUNcXHVEQzlFXFx1REM5RlxcdURDQTJcXHVEQ0E1XFx1RENBNlxcdURDQTktXFx1RENBQ1xcdURDQUUtXFx1RENCOVxcdURDQkJcXHVEQ0JELVxcdURDQzNcXHVEQ0M1LVxcdUREMDVcXHVERDA3LVxcdUREMEFcXHVERDBELVxcdUREMTRcXHVERDE2LVxcdUREMUNcXHVERDFFLVxcdUREMzlcXHVERDNCLVxcdUREM0VcXHVERDQwLVxcdURENDRcXHVERDQ2XFx1REQ0QS1cXHVERDUwXFx1REQ1Mi1cXHVERUE1XFx1REVBOC1cXHVERUMwXFx1REVDMi1cXHVERURBXFx1REVEQy1cXHVERUZBXFx1REVGQy1cXHVERjE0XFx1REYxNi1cXHVERjM0XFx1REYzNi1cXHVERjRFXFx1REY1MC1cXHVERjZFXFx1REY3MC1cXHVERjg4XFx1REY4QS1cXHVERkE4XFx1REZBQS1cXHVERkMyXFx1REZDNC1cXHVERkNCXFx1REZDRS1cXHVERkZGXXxcXHVEODM3W1xcdURGMDAtXFx1REYxRV18XFx1RDgzOFtcXHVERDAwLVxcdUREMkNcXHVERDM3LVxcdUREM0RcXHVERDQwLVxcdURENDlcXHVERDRFXFx1REU5MC1cXHVERUFEXFx1REVDMC1cXHVERUVCXFx1REVGMC1cXHVERUY5XXxcXHVEODM5W1xcdURGRTAtXFx1REZFNlxcdURGRTgtXFx1REZFQlxcdURGRURcXHVERkVFXFx1REZGMC1cXHVERkZFXXxcXHVEODNBW1xcdURDMDAtXFx1RENDNFxcdURDQzctXFx1RENDRlxcdUREMDAtXFx1REQ0M1xcdURENEJcXHVERDUwLVxcdURENTldfFxcdUQ4M0JbXFx1REM3MS1cXHVEQ0FCXFx1RENBRC1cXHVEQ0FGXFx1RENCMS1cXHVEQ0I0XFx1REQwMS1cXHVERDJEXFx1REQyRi1cXHVERDNEXFx1REUwMC1cXHVERTAzXFx1REUwNS1cXHVERTFGXFx1REUyMVxcdURFMjJcXHVERTI0XFx1REUyN1xcdURFMjktXFx1REUzMlxcdURFMzQtXFx1REUzN1xcdURFMzlcXHVERTNCXFx1REU0MlxcdURFNDdcXHVERTQ5XFx1REU0QlxcdURFNEQtXFx1REU0RlxcdURFNTFcXHVERTUyXFx1REU1NFxcdURFNTdcXHVERTU5XFx1REU1QlxcdURFNURcXHVERTVGXFx1REU2MVxcdURFNjJcXHVERTY0XFx1REU2Ny1cXHVERTZBXFx1REU2Qy1cXHVERTcyXFx1REU3NC1cXHVERTc3XFx1REU3OS1cXHVERTdDXFx1REU3RVxcdURFODAtXFx1REU4OVxcdURFOEItXFx1REU5QlxcdURFQTEtXFx1REVBM1xcdURFQTUtXFx1REVBOVxcdURFQUItXFx1REVCQl18XFx1RDgzQ1tcXHVERDAwLVxcdUREMENdfFxcdUQ4M0VbXFx1REZGMC1cXHVERkY5XXxcXHVEODY5W1xcdURDMDAtXFx1REVERlxcdURGMDAtXFx1REZGRl18XFx1RDg2RFtcXHVEQzAwLVxcdURGMzhcXHVERjQwLVxcdURGRkZdfFxcdUQ4NkVbXFx1REMwMC1cXHVEQzFEXFx1REMyMC1cXHVERkZGXXxcXHVEODczW1xcdURDMDAtXFx1REVBMVxcdURFQjAtXFx1REZGRl18XFx1RDg3QVtcXHVEQzAwLVxcdURGRTBdfFxcdUQ4N0VbXFx1REMwMC1cXHVERTFEXXxcXHVEODg0W1xcdURDMDAtXFx1REY0QV0pLykpIHJldHVybjtcbiAgICB2YXIgbmV4dENoYXIgPSBtYXRjaFsxXSB8fCBtYXRjaFsyXSB8fCAnJztcbiAgICBpZiAoIW5leHRDaGFyIHx8IG5leHRDaGFyICYmIChwcmV2Q2hhciA9PT0gJycgfHwgdGhpcy5ydWxlcy5pbmxpbmUucHVuY3R1YXRpb24uZXhlYyhwcmV2Q2hhcikpKSB7XG4gICAgICB2YXIgbExlbmd0aCA9IG1hdGNoWzBdLmxlbmd0aCAtIDE7XG4gICAgICB2YXIgckRlbGltLFxuICAgICAgICByTGVuZ3RoLFxuICAgICAgICBkZWxpbVRvdGFsID0gbExlbmd0aCxcbiAgICAgICAgbWlkRGVsaW1Ub3RhbCA9IDA7XG4gICAgICB2YXIgZW5kUmVnID0gbWF0Y2hbMF1bMF0gPT09ICcqJyA/IHRoaXMucnVsZXMuaW5saW5lLmVtU3Ryb25nLnJEZWxpbUFzdCA6IHRoaXMucnVsZXMuaW5saW5lLmVtU3Ryb25nLnJEZWxpbVVuZDtcbiAgICAgIGVuZFJlZy5sYXN0SW5kZXggPSAwO1xuXG4gICAgICAvLyBDbGlwIG1hc2tlZFNyYyB0byBzYW1lIHNlY3Rpb24gb2Ygc3RyaW5nIGFzIHNyYyAobW92ZSB0byBsZXhlcj8pXG4gICAgICBtYXNrZWRTcmMgPSBtYXNrZWRTcmMuc2xpY2UoLTEgKiBzcmMubGVuZ3RoICsgbExlbmd0aCk7XG4gICAgICB3aGlsZSAoKG1hdGNoID0gZW5kUmVnLmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgICByRGVsaW0gPSBtYXRjaFsxXSB8fCBtYXRjaFsyXSB8fCBtYXRjaFszXSB8fCBtYXRjaFs0XSB8fCBtYXRjaFs1XSB8fCBtYXRjaFs2XTtcbiAgICAgICAgaWYgKCFyRGVsaW0pIGNvbnRpbnVlOyAvLyBza2lwIHNpbmdsZSAqIGluIF9fYWJjKmFiY19fXG5cbiAgICAgICAgckxlbmd0aCA9IHJEZWxpbS5sZW5ndGg7XG4gICAgICAgIGlmIChtYXRjaFszXSB8fCBtYXRjaFs0XSkge1xuICAgICAgICAgIC8vIGZvdW5kIGFub3RoZXIgTGVmdCBEZWxpbVxuICAgICAgICAgIGRlbGltVG90YWwgKz0gckxlbmd0aDtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfSBlbHNlIGlmIChtYXRjaFs1XSB8fCBtYXRjaFs2XSkge1xuICAgICAgICAgIC8vIGVpdGhlciBMZWZ0IG9yIFJpZ2h0IERlbGltXG4gICAgICAgICAgaWYgKGxMZW5ndGggJSAzICYmICEoKGxMZW5ndGggKyByTGVuZ3RoKSAlIDMpKSB7XG4gICAgICAgICAgICBtaWREZWxpbVRvdGFsICs9IHJMZW5ndGg7XG4gICAgICAgICAgICBjb250aW51ZTsgLy8gQ29tbW9uTWFyayBFbXBoYXNpcyBSdWxlcyA5LTEwXG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgZGVsaW1Ub3RhbCAtPSByTGVuZ3RoO1xuICAgICAgICBpZiAoZGVsaW1Ub3RhbCA+IDApIGNvbnRpbnVlOyAvLyBIYXZlbid0IGZvdW5kIGVub3VnaCBjbG9zaW5nIGRlbGltaXRlcnNcblxuICAgICAgICAvLyBSZW1vdmUgZXh0cmEgY2hhcmFjdGVycy4gKmEqKiogLT4gKmEqXG4gICAgICAgIHJMZW5ndGggPSBNYXRoLm1pbihyTGVuZ3RoLCByTGVuZ3RoICsgZGVsaW1Ub3RhbCArIG1pZERlbGltVG90YWwpO1xuICAgICAgICB2YXIgcmF3ID0gc3JjLnNsaWNlKDAsIGxMZW5ndGggKyBtYXRjaC5pbmRleCArIChtYXRjaFswXS5sZW5ndGggLSByRGVsaW0ubGVuZ3RoKSArIHJMZW5ndGgpO1xuXG4gICAgICAgIC8vIENyZWF0ZSBgZW1gIGlmIHNtYWxsZXN0IGRlbGltaXRlciBoYXMgb2RkIGNoYXIgY291bnQuICphKioqXG4gICAgICAgIGlmIChNYXRoLm1pbihsTGVuZ3RoLCByTGVuZ3RoKSAlIDIpIHtcbiAgICAgICAgICB2YXIgX3RleHQgPSByYXcuc2xpY2UoMSwgLTEpO1xuICAgICAgICAgIHJldHVybiB7XG4gICAgICAgICAgICB0eXBlOiAnZW0nLFxuICAgICAgICAgICAgcmF3OiByYXcsXG4gICAgICAgICAgICB0ZXh0OiBfdGV4dCxcbiAgICAgICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmVUb2tlbnMoX3RleHQpXG4gICAgICAgICAgfTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIENyZWF0ZSAnc3Ryb25nJyBpZiBzbWFsbGVzdCBkZWxpbWl0ZXIgaGFzIGV2ZW4gY2hhciBjb3VudC4gKiphKioqXG4gICAgICAgIHZhciB0ZXh0ID0gcmF3LnNsaWNlKDIsIC0yKTtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICB0eXBlOiAnc3Ryb25nJyxcbiAgICAgICAgICByYXc6IHJhdyxcbiAgICAgICAgICB0ZXh0OiB0ZXh0LFxuICAgICAgICAgIHRva2VuczogdGhpcy5sZXhlci5pbmxpbmVUb2tlbnModGV4dClcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gIH07XG4gIF9wcm90by5jb2Rlc3BhbiA9IGZ1bmN0aW9uIGNvZGVzcGFuKHNyYykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS5jb2RlLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dCA9IGNhcFsyXS5yZXBsYWNlKC9cXG4vZywgJyAnKTtcbiAgICAgIHZhciBoYXNOb25TcGFjZUNoYXJzID0gL1teIF0vLnRlc3QodGV4dCk7XG4gICAgICB2YXIgaGFzU3BhY2VDaGFyc09uQm90aEVuZHMgPSAvXiAvLnRlc3QodGV4dCkgJiYgLyAkLy50ZXN0KHRleHQpO1xuICAgICAgaWYgKGhhc05vblNwYWNlQ2hhcnMgJiYgaGFzU3BhY2VDaGFyc09uQm90aEVuZHMpIHtcbiAgICAgICAgdGV4dCA9IHRleHQuc3Vic3RyaW5nKDEsIHRleHQubGVuZ3RoIC0gMSk7XG4gICAgICB9XG4gICAgICB0ZXh0ID0gZXNjYXBlKHRleHQsIHRydWUpO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2NvZGVzcGFuJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IHRleHRcbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uYnIgPSBmdW5jdGlvbiBicihzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUuYnIuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdicicsXG4gICAgICAgIHJhdzogY2FwWzBdXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmRlbCA9IGZ1bmN0aW9uIGRlbChzcmMpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUuZGVsLmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAnZGVsJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IGNhcFsyXSxcbiAgICAgICAgdG9rZW5zOiB0aGlzLmxleGVyLmlubGluZVRva2VucyhjYXBbMl0pXG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgX3Byb3RvLmF1dG9saW5rID0gZnVuY3Rpb24gYXV0b2xpbmsoc3JjLCBtYW5nbGUpIHtcbiAgICB2YXIgY2FwID0gdGhpcy5ydWxlcy5pbmxpbmUuYXV0b2xpbmsuZXhlYyhzcmMpO1xuICAgIGlmIChjYXApIHtcbiAgICAgIHZhciB0ZXh0LCBocmVmO1xuICAgICAgaWYgKGNhcFsyXSA9PT0gJ0AnKSB7XG4gICAgICAgIHRleHQgPSBlc2NhcGUodGhpcy5vcHRpb25zLm1hbmdsZSA/IG1hbmdsZShjYXBbMV0pIDogY2FwWzFdKTtcbiAgICAgICAgaHJlZiA9ICdtYWlsdG86JyArIHRleHQ7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0ZXh0ID0gZXNjYXBlKGNhcFsxXSk7XG4gICAgICAgIGhyZWYgPSB0ZXh0O1xuICAgICAgfVxuICAgICAgcmV0dXJuIHtcbiAgICAgICAgdHlwZTogJ2xpbmsnLFxuICAgICAgICByYXc6IGNhcFswXSxcbiAgICAgICAgdGV4dDogdGV4dCxcbiAgICAgICAgaHJlZjogaHJlZixcbiAgICAgICAgdG9rZW5zOiBbe1xuICAgICAgICAgIHR5cGU6ICd0ZXh0JyxcbiAgICAgICAgICByYXc6IHRleHQsXG4gICAgICAgICAgdGV4dDogdGV4dFxuICAgICAgICB9XVxuICAgICAgfTtcbiAgICB9XG4gIH07XG4gIF9wcm90by51cmwgPSBmdW5jdGlvbiB1cmwoc3JjLCBtYW5nbGUpIHtcbiAgICB2YXIgY2FwO1xuICAgIGlmIChjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS51cmwuZXhlYyhzcmMpKSB7XG4gICAgICB2YXIgdGV4dCwgaHJlZjtcbiAgICAgIGlmIChjYXBbMl0gPT09ICdAJykge1xuICAgICAgICB0ZXh0ID0gZXNjYXBlKHRoaXMub3B0aW9ucy5tYW5nbGUgPyBtYW5nbGUoY2FwWzBdKSA6IGNhcFswXSk7XG4gICAgICAgIGhyZWYgPSAnbWFpbHRvOicgKyB0ZXh0O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gZG8gZXh0ZW5kZWQgYXV0b2xpbmsgcGF0aCB2YWxpZGF0aW9uXG4gICAgICAgIHZhciBwcmV2Q2FwWmVybztcbiAgICAgICAgZG8ge1xuICAgICAgICAgIHByZXZDYXBaZXJvID0gY2FwWzBdO1xuICAgICAgICAgIGNhcFswXSA9IHRoaXMucnVsZXMuaW5saW5lLl9iYWNrcGVkYWwuZXhlYyhjYXBbMF0pWzBdO1xuICAgICAgICB9IHdoaWxlIChwcmV2Q2FwWmVybyAhPT0gY2FwWzBdKTtcbiAgICAgICAgdGV4dCA9IGVzY2FwZShjYXBbMF0pO1xuICAgICAgICBpZiAoY2FwWzFdID09PSAnd3d3LicpIHtcbiAgICAgICAgICBocmVmID0gJ2h0dHA6Ly8nICsgY2FwWzBdO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGhyZWYgPSBjYXBbMF07XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6ICdsaW5rJyxcbiAgICAgICAgcmF3OiBjYXBbMF0sXG4gICAgICAgIHRleHQ6IHRleHQsXG4gICAgICAgIGhyZWY6IGhyZWYsXG4gICAgICAgIHRva2VuczogW3tcbiAgICAgICAgICB0eXBlOiAndGV4dCcsXG4gICAgICAgICAgcmF3OiB0ZXh0LFxuICAgICAgICAgIHRleHQ6IHRleHRcbiAgICAgICAgfV1cbiAgICAgIH07XG4gICAgfVxuICB9O1xuICBfcHJvdG8uaW5saW5lVGV4dCA9IGZ1bmN0aW9uIGlubGluZVRleHQoc3JjLCBzbWFydHlwYW50cykge1xuICAgIHZhciBjYXAgPSB0aGlzLnJ1bGVzLmlubGluZS50ZXh0LmV4ZWMoc3JjKTtcbiAgICBpZiAoY2FwKSB7XG4gICAgICB2YXIgdGV4dDtcbiAgICAgIGlmICh0aGlzLmxleGVyLnN0YXRlLmluUmF3QmxvY2spIHtcbiAgICAgICAgdGV4dCA9IHRoaXMub3B0aW9ucy5zYW5pdGl6ZSA/IHRoaXMub3B0aW9ucy5zYW5pdGl6ZXIgPyB0aGlzLm9wdGlvbnMuc2FuaXRpemVyKGNhcFswXSkgOiBlc2NhcGUoY2FwWzBdKSA6IGNhcFswXTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRleHQgPSBlc2NhcGUodGhpcy5vcHRpb25zLnNtYXJ0eXBhbnRzID8gc21hcnR5cGFudHMoY2FwWzBdKSA6IGNhcFswXSk7XG4gICAgICB9XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiAndGV4dCcsXG4gICAgICAgIHJhdzogY2FwWzBdLFxuICAgICAgICB0ZXh0OiB0ZXh0XG4gICAgICB9O1xuICAgIH1cbiAgfTtcbiAgcmV0dXJuIFRva2VuaXplcjtcbn0oKTtcblxuLyoqXG4gKiBCbG9jay1MZXZlbCBHcmFtbWFyXG4gKi9cbnZhciBibG9jayA9IHtcbiAgbmV3bGluZTogL14oPzogKig/OlxcbnwkKSkrLyxcbiAgY29kZTogL14oIHs0fVteXFxuXSsoPzpcXG4oPzogKig/OlxcbnwkKSkqKT8pKy8sXG4gIGZlbmNlczogL14gezAsM30oYHszLH0oPz1bXmBcXG5dKig/OlxcbnwkKSl8fnszLH0pKFteXFxuXSopKD86XFxufCQpKD86fChbXFxzXFxTXSo/KSg/OlxcbnwkKSkoPzogezAsM31cXDFbfmBdKiAqKD89XFxufCQpfCQpLyxcbiAgaHI6IC9eIHswLDN9KCg/Oi1bXFx0IF0qKXszLH18KD86X1sgXFx0XSopezMsfXwoPzpcXCpbIFxcdF0qKXszLH0pKD86XFxuK3wkKS8sXG4gIGhlYWRpbmc6IC9eIHswLDN9KCN7MSw2fSkoPz1cXHN8JCkoLiopKD86XFxuK3wkKS8sXG4gIGJsb2NrcXVvdGU6IC9eKCB7MCwzfT4gPyhwYXJhZ3JhcGh8W15cXG5dKikoPzpcXG58JCkpKy8sXG4gIGxpc3Q6IC9eKCB7MCwzfWJ1bGwpKFsgXFx0XVteXFxuXSs/KT8oPzpcXG58JCkvLFxuICBodG1sOiAnXiB7MCwzfSg/OicgLy8gb3B0aW9uYWwgaW5kZW50YXRpb25cbiAgKyAnPChzY3JpcHR8cHJlfHN0eWxlfHRleHRhcmVhKVtcXFxccz5dW1xcXFxzXFxcXFNdKj8oPzo8L1xcXFwxPlteXFxcXG5dKlxcXFxuK3wkKScgLy8gKDEpXG4gICsgJ3xjb21tZW50W15cXFxcbl0qKFxcXFxuK3wkKScgLy8gKDIpXG4gICsgJ3w8XFxcXD9bXFxcXHNcXFxcU10qPyg/OlxcXFw/PlxcXFxuKnwkKScgLy8gKDMpXG4gICsgJ3w8IVtBLVpdW1xcXFxzXFxcXFNdKj8oPzo+XFxcXG4qfCQpJyAvLyAoNClcbiAgKyAnfDwhXFxcXFtDREFUQVxcXFxbW1xcXFxzXFxcXFNdKj8oPzpcXFxcXVxcXFxdPlxcXFxuKnwkKScgLy8gKDUpXG4gICsgJ3w8Lz8odGFnKSg/OiArfFxcXFxufC8/PilbXFxcXHNcXFxcU10qPyg/Oig/OlxcXFxuICopK1xcXFxufCQpJyAvLyAoNilcbiAgKyAnfDwoPyFzY3JpcHR8cHJlfHN0eWxlfHRleHRhcmVhKShbYS16XVtcXFxcdy1dKikoPzphdHRyaWJ1dGUpKj8gKi8/Pig/PVsgXFxcXHRdKig/OlxcXFxufCQpKVtcXFxcc1xcXFxTXSo/KD86KD86XFxcXG4gKikrXFxcXG58JCknIC8vICg3KSBvcGVuIHRhZ1xuICArICd8PC8oPyFzY3JpcHR8cHJlfHN0eWxlfHRleHRhcmVhKVthLXpdW1xcXFx3LV0qXFxcXHMqPig/PVsgXFxcXHRdKig/OlxcXFxufCQpKVtcXFxcc1xcXFxTXSo/KD86KD86XFxcXG4gKikrXFxcXG58JCknIC8vICg3KSBjbG9zaW5nIHRhZ1xuICArICcpJyxcbiAgZGVmOiAvXiB7MCwzfVxcWyhsYWJlbClcXF06ICooPzpcXG4gKik/KFtePFxcc11bXlxcc10qfDwuKj8+KSg/Oig/OiArKD86XFxuICopP3wgKlxcbiAqKSh0aXRsZSkpPyAqKD86XFxuK3wkKS8sXG4gIHRhYmxlOiBub29wVGVzdCxcbiAgbGhlYWRpbmc6IC9eKCg/Oi58XFxuKD8hXFxuKSkrPylcXG4gezAsM30oPSt8LSspICooPzpcXG4rfCQpLyxcbiAgLy8gcmVnZXggdGVtcGxhdGUsIHBsYWNlaG9sZGVycyB3aWxsIGJlIHJlcGxhY2VkIGFjY29yZGluZyB0byBkaWZmZXJlbnQgcGFyYWdyYXBoXG4gIC8vIGludGVycnVwdGlvbiBydWxlcyBvZiBjb21tb25tYXJrIGFuZCB0aGUgb3JpZ2luYWwgbWFya2Rvd24gc3BlYzpcbiAgX3BhcmFncmFwaDogL14oW15cXG5dKyg/Olxcbig/IWhyfGhlYWRpbmd8bGhlYWRpbmd8YmxvY2txdW90ZXxmZW5jZXN8bGlzdHxodG1sfHRhYmxlfCArXFxuKVteXFxuXSspKikvLFxuICB0ZXh0OiAvXlteXFxuXSsvXG59O1xuYmxvY2suX2xhYmVsID0gLyg/IVxccypcXF0pKD86XFxcXC58W15cXFtcXF1cXFxcXSkrLztcbmJsb2NrLl90aXRsZSA9IC8oPzpcIig/OlxcXFxcIj98W15cIlxcXFxdKSpcInwnW14nXFxuXSooPzpcXG5bXidcXG5dKykqXFxuPyd8XFwoW14oKV0qXFwpKS87XG5ibG9jay5kZWYgPSBlZGl0KGJsb2NrLmRlZikucmVwbGFjZSgnbGFiZWwnLCBibG9jay5fbGFiZWwpLnJlcGxhY2UoJ3RpdGxlJywgYmxvY2suX3RpdGxlKS5nZXRSZWdleCgpO1xuYmxvY2suYnVsbGV0ID0gLyg/OlsqKy1dfFxcZHsxLDl9Wy4pXSkvO1xuYmxvY2subGlzdEl0ZW1TdGFydCA9IGVkaXQoL14oICopKGJ1bGwpICovKS5yZXBsYWNlKCdidWxsJywgYmxvY2suYnVsbGV0KS5nZXRSZWdleCgpO1xuYmxvY2subGlzdCA9IGVkaXQoYmxvY2subGlzdCkucmVwbGFjZSgvYnVsbC9nLCBibG9jay5idWxsZXQpLnJlcGxhY2UoJ2hyJywgJ1xcXFxuKyg/PVxcXFwxPyg/Oig/Oi0gKil7Myx9fCg/Ol8gKil7Myx9fCg/OlxcXFwqICopezMsfSkoPzpcXFxcbit8JCkpJykucmVwbGFjZSgnZGVmJywgJ1xcXFxuKyg/PScgKyBibG9jay5kZWYuc291cmNlICsgJyknKS5nZXRSZWdleCgpO1xuYmxvY2suX3RhZyA9ICdhZGRyZXNzfGFydGljbGV8YXNpZGV8YmFzZXxiYXNlZm9udHxibG9ja3F1b3RlfGJvZHl8Y2FwdGlvbicgKyAnfGNlbnRlcnxjb2x8Y29sZ3JvdXB8ZGR8ZGV0YWlsc3xkaWFsb2d8ZGlyfGRpdnxkbHxkdHxmaWVsZHNldHxmaWdjYXB0aW9uJyArICd8ZmlndXJlfGZvb3Rlcnxmb3JtfGZyYW1lfGZyYW1lc2V0fGhbMS02XXxoZWFkfGhlYWRlcnxocnxodG1sfGlmcmFtZScgKyAnfGxlZ2VuZHxsaXxsaW5rfG1haW58bWVudXxtZW51aXRlbXxtZXRhfG5hdnxub2ZyYW1lc3xvbHxvcHRncm91cHxvcHRpb24nICsgJ3xwfHBhcmFtfHNlY3Rpb258c291cmNlfHN1bW1hcnl8dGFibGV8dGJvZHl8dGR8dGZvb3R8dGh8dGhlYWR8dGl0bGV8dHInICsgJ3x0cmFja3x1bCc7XG5ibG9jay5fY29tbWVudCA9IC88IS0tKD8hLT8+KVtcXHNcXFNdKj8oPzotLT58JCkvO1xuYmxvY2suaHRtbCA9IGVkaXQoYmxvY2suaHRtbCwgJ2knKS5yZXBsYWNlKCdjb21tZW50JywgYmxvY2suX2NvbW1lbnQpLnJlcGxhY2UoJ3RhZycsIGJsb2NrLl90YWcpLnJlcGxhY2UoJ2F0dHJpYnV0ZScsIC8gK1thLXpBLVo6X11bXFx3LjotXSooPzogKj0gKlwiW15cIlxcbl0qXCJ8ICo9IConW14nXFxuXSonfCAqPSAqW15cXHNcIic9PD5gXSspPy8pLmdldFJlZ2V4KCk7XG5ibG9jay5wYXJhZ3JhcGggPSBlZGl0KGJsb2NrLl9wYXJhZ3JhcGgpLnJlcGxhY2UoJ2hyJywgYmxvY2suaHIpLnJlcGxhY2UoJ2hlYWRpbmcnLCAnIHswLDN9I3sxLDZ9ICcpLnJlcGxhY2UoJ3xsaGVhZGluZycsICcnKSAvLyBzZXRleCBoZWFkaW5ncyBkb24ndCBpbnRlcnJ1cHQgY29tbW9ubWFyayBwYXJhZ3JhcGhzXG4ucmVwbGFjZSgnfHRhYmxlJywgJycpLnJlcGxhY2UoJ2Jsb2NrcXVvdGUnLCAnIHswLDN9PicpLnJlcGxhY2UoJ2ZlbmNlcycsICcgezAsM30oPzpgezMsfSg/PVteYFxcXFxuXSpcXFxcbil8fnszLH0pW15cXFxcbl0qXFxcXG4nKS5yZXBsYWNlKCdsaXN0JywgJyB7MCwzfSg/OlsqKy1dfDFbLildKSAnKSAvLyBvbmx5IGxpc3RzIHN0YXJ0aW5nIGZyb20gMSBjYW4gaW50ZXJydXB0XG4ucmVwbGFjZSgnaHRtbCcsICc8Lz8oPzp0YWcpKD86ICt8XFxcXG58Lz8+KXw8KD86c2NyaXB0fHByZXxzdHlsZXx0ZXh0YXJlYXwhLS0pJykucmVwbGFjZSgndGFnJywgYmxvY2suX3RhZykgLy8gcGFycyBjYW4gYmUgaW50ZXJydXB0ZWQgYnkgdHlwZSAoNikgaHRtbCBibG9ja3Ncbi5nZXRSZWdleCgpO1xuYmxvY2suYmxvY2txdW90ZSA9IGVkaXQoYmxvY2suYmxvY2txdW90ZSkucmVwbGFjZSgncGFyYWdyYXBoJywgYmxvY2sucGFyYWdyYXBoKS5nZXRSZWdleCgpO1xuXG4vKipcbiAqIE5vcm1hbCBCbG9jayBHcmFtbWFyXG4gKi9cblxuYmxvY2subm9ybWFsID0gX2V4dGVuZHMoe30sIGJsb2NrKTtcblxuLyoqXG4gKiBHRk0gQmxvY2sgR3JhbW1hclxuICovXG5cbmJsb2NrLmdmbSA9IF9leHRlbmRzKHt9LCBibG9jay5ub3JtYWwsIHtcbiAgdGFibGU6ICdeICooW15cXFxcbiBdLipcXFxcfC4qKVxcXFxuJyAvLyBIZWFkZXJcbiAgKyAnIHswLDN9KD86XFxcXHwgKik/KDo/LSs6PyAqKD86XFxcXHwgKjo/LSs6PyAqKSopKD86XFxcXHwgKik/JyAvLyBBbGlnblxuICArICcoPzpcXFxcbigoPzooPyEgKlxcXFxufGhyfGhlYWRpbmd8YmxvY2txdW90ZXxjb2RlfGZlbmNlc3xsaXN0fGh0bWwpLiooPzpcXFxcbnwkKSkqKVxcXFxuKnwkKScgLy8gQ2VsbHNcbn0pO1xuXG5ibG9jay5nZm0udGFibGUgPSBlZGl0KGJsb2NrLmdmbS50YWJsZSkucmVwbGFjZSgnaHInLCBibG9jay5ocikucmVwbGFjZSgnaGVhZGluZycsICcgezAsM30jezEsNn0gJykucmVwbGFjZSgnYmxvY2txdW90ZScsICcgezAsM30+JykucmVwbGFjZSgnY29kZScsICcgezR9W15cXFxcbl0nKS5yZXBsYWNlKCdmZW5jZXMnLCAnIHswLDN9KD86YHszLH0oPz1bXmBcXFxcbl0qXFxcXG4pfH57Myx9KVteXFxcXG5dKlxcXFxuJykucmVwbGFjZSgnbGlzdCcsICcgezAsM30oPzpbKistXXwxWy4pXSkgJykgLy8gb25seSBsaXN0cyBzdGFydGluZyBmcm9tIDEgY2FuIGludGVycnVwdFxuLnJlcGxhY2UoJ2h0bWwnLCAnPC8/KD86dGFnKSg/OiArfFxcXFxufC8/Pil8PCg/OnNjcmlwdHxwcmV8c3R5bGV8dGV4dGFyZWF8IS0tKScpLnJlcGxhY2UoJ3RhZycsIGJsb2NrLl90YWcpIC8vIHRhYmxlcyBjYW4gYmUgaW50ZXJydXB0ZWQgYnkgdHlwZSAoNikgaHRtbCBibG9ja3Ncbi5nZXRSZWdleCgpO1xuYmxvY2suZ2ZtLnBhcmFncmFwaCA9IGVkaXQoYmxvY2suX3BhcmFncmFwaCkucmVwbGFjZSgnaHInLCBibG9jay5ocikucmVwbGFjZSgnaGVhZGluZycsICcgezAsM30jezEsNn0gJykucmVwbGFjZSgnfGxoZWFkaW5nJywgJycpIC8vIHNldGV4IGhlYWRpbmdzIGRvbid0IGludGVycnVwdCBjb21tb25tYXJrIHBhcmFncmFwaHNcbi5yZXBsYWNlKCd0YWJsZScsIGJsb2NrLmdmbS50YWJsZSkgLy8gaW50ZXJydXB0IHBhcmFncmFwaHMgd2l0aCB0YWJsZVxuLnJlcGxhY2UoJ2Jsb2NrcXVvdGUnLCAnIHswLDN9PicpLnJlcGxhY2UoJ2ZlbmNlcycsICcgezAsM30oPzpgezMsfSg/PVteYFxcXFxuXSpcXFxcbil8fnszLH0pW15cXFxcbl0qXFxcXG4nKS5yZXBsYWNlKCdsaXN0JywgJyB7MCwzfSg/OlsqKy1dfDFbLildKSAnKSAvLyBvbmx5IGxpc3RzIHN0YXJ0aW5nIGZyb20gMSBjYW4gaW50ZXJydXB0XG4ucmVwbGFjZSgnaHRtbCcsICc8Lz8oPzp0YWcpKD86ICt8XFxcXG58Lz8+KXw8KD86c2NyaXB0fHByZXxzdHlsZXx0ZXh0YXJlYXwhLS0pJykucmVwbGFjZSgndGFnJywgYmxvY2suX3RhZykgLy8gcGFycyBjYW4gYmUgaW50ZXJydXB0ZWQgYnkgdHlwZSAoNikgaHRtbCBibG9ja3Ncbi5nZXRSZWdleCgpO1xuLyoqXG4gKiBQZWRhbnRpYyBncmFtbWFyIChvcmlnaW5hbCBKb2huIEdydWJlcidzIGxvb3NlIG1hcmtkb3duIHNwZWNpZmljYXRpb24pXG4gKi9cblxuYmxvY2sucGVkYW50aWMgPSBfZXh0ZW5kcyh7fSwgYmxvY2subm9ybWFsLCB7XG4gIGh0bWw6IGVkaXQoJ14gKig/OmNvbW1lbnQgKig/OlxcXFxufFxcXFxzKiQpJyArICd8PCh0YWcpW1xcXFxzXFxcXFNdKz88L1xcXFwxPiAqKD86XFxcXG57Mix9fFxcXFxzKiQpJyAvLyBjbG9zZWQgdGFnXG4gICsgJ3w8dGFnKD86XCJbXlwiXSpcInxcXCdbXlxcJ10qXFwnfFxcXFxzW15cXCdcIi8+XFxcXHNdKikqPy8/PiAqKD86XFxcXG57Mix9fFxcXFxzKiQpKScpLnJlcGxhY2UoJ2NvbW1lbnQnLCBibG9jay5fY29tbWVudCkucmVwbGFjZSgvdGFnL2csICcoPyEoPzonICsgJ2F8ZW18c3Ryb25nfHNtYWxsfHN8Y2l0ZXxxfGRmbnxhYmJyfGRhdGF8dGltZXxjb2RlfHZhcnxzYW1wfGtiZHxzdWInICsgJ3xzdXB8aXxifHV8bWFya3xydWJ5fHJ0fHJwfGJkaXxiZG98c3Bhbnxicnx3YnJ8aW5zfGRlbHxpbWcpJyArICdcXFxcYilcXFxcdysoPyE6fFteXFxcXHdcXFxcc0BdKkApXFxcXGInKS5nZXRSZWdleCgpLFxuICBkZWY6IC9eICpcXFsoW15cXF1dKylcXF06ICo8PyhbXlxccz5dKyk+Pyg/OiArKFtcIihdW15cXG5dK1tcIildKSk/ICooPzpcXG4rfCQpLyxcbiAgaGVhZGluZzogL14oI3sxLDZ9KSguKikoPzpcXG4rfCQpLyxcbiAgZmVuY2VzOiBub29wVGVzdCxcbiAgLy8gZmVuY2VzIG5vdCBzdXBwb3J0ZWRcbiAgbGhlYWRpbmc6IC9eKC4rPylcXG4gezAsM30oPSt8LSspICooPzpcXG4rfCQpLyxcbiAgcGFyYWdyYXBoOiBlZGl0KGJsb2NrLm5vcm1hbC5fcGFyYWdyYXBoKS5yZXBsYWNlKCdocicsIGJsb2NrLmhyKS5yZXBsYWNlKCdoZWFkaW5nJywgJyAqI3sxLDZ9ICpbXlxcbl0nKS5yZXBsYWNlKCdsaGVhZGluZycsIGJsb2NrLmxoZWFkaW5nKS5yZXBsYWNlKCdibG9ja3F1b3RlJywgJyB7MCwzfT4nKS5yZXBsYWNlKCd8ZmVuY2VzJywgJycpLnJlcGxhY2UoJ3xsaXN0JywgJycpLnJlcGxhY2UoJ3xodG1sJywgJycpLmdldFJlZ2V4KClcbn0pO1xuXG4vKipcbiAqIElubGluZS1MZXZlbCBHcmFtbWFyXG4gKi9cbnZhciBpbmxpbmUgPSB7XG4gIGVzY2FwZTogL15cXFxcKFshXCIjJCUmJygpKissXFwtLi86Ozw9Pj9AXFxbXFxdXFxcXF5fYHt8fX5dKS8sXG4gIGF1dG9saW5rOiAvXjwoc2NoZW1lOlteXFxzXFx4MDAtXFx4MWY8Pl0qfGVtYWlsKT4vLFxuICB1cmw6IG5vb3BUZXN0LFxuICB0YWc6ICdeY29tbWVudCcgKyAnfF48L1thLXpBLVpdW1xcXFx3Oi1dKlxcXFxzKj4nIC8vIHNlbGYtY2xvc2luZyB0YWdcbiAgKyAnfF48W2EtekEtWl1bXFxcXHctXSooPzphdHRyaWJ1dGUpKj9cXFxccyovPz4nIC8vIG9wZW4gdGFnXG4gICsgJ3xePFxcXFw/W1xcXFxzXFxcXFNdKj9cXFxcPz4nIC8vIHByb2Nlc3NpbmcgaW5zdHJ1Y3Rpb24sIGUuZy4gPD9waHAgPz5cbiAgKyAnfF48IVthLXpBLVpdK1xcXFxzW1xcXFxzXFxcXFNdKj8+JyAvLyBkZWNsYXJhdGlvbiwgZS5nLiA8IURPQ1RZUEUgaHRtbD5cbiAgKyAnfF48IVxcXFxbQ0RBVEFcXFxcW1tcXFxcc1xcXFxTXSo/XFxcXF1cXFxcXT4nLFxuICAvLyBDREFUQSBzZWN0aW9uXG4gIGxpbms6IC9eIT9cXFsobGFiZWwpXFxdXFwoXFxzKihocmVmKSg/OlxccysodGl0bGUpKT9cXHMqXFwpLyxcbiAgcmVmbGluazogL14hP1xcWyhsYWJlbClcXF1cXFsocmVmKVxcXS8sXG4gIG5vbGluazogL14hP1xcWyhyZWYpXFxdKD86XFxbXFxdKT8vLFxuICByZWZsaW5rU2VhcmNoOiAncmVmbGlua3xub2xpbmsoPyFcXFxcKCknLFxuICBlbVN0cm9uZzoge1xuICAgIGxEZWxpbTogL14oPzpcXCorKD86KFtwdW5jdF9dKXxbXlxccypdKSl8Xl8rKD86KFtwdW5jdCpdKXwoW15cXHNfXSkpLyxcbiAgICAvLyAgICAgICAgKDEpIGFuZCAoMikgY2FuIG9ubHkgYmUgYSBSaWdodCBEZWxpbWl0ZXIuICgzKSBhbmQgKDQpIGNhbiBvbmx5IGJlIExlZnQuICAoNSkgYW5kICg2KSBjYW4gYmUgZWl0aGVyIExlZnQgb3IgUmlnaHQuXG4gICAgLy8gICAgICAgICAgKCkgU2tpcCBvcnBoYW4gaW5zaWRlIHN0cm9uZyAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgKCkgQ29uc3VtZSB0byBkZWxpbSAgICAgKDEpICMqKiogICAgICAgICAgICAgICAgKDIpIGEqKiojLCBhKioqICAgICAgICAgICAgICAgICAgICAgICAgICAgICAoMykgIyoqKmEsICoqKmEgICAgICAgICAgICAgICAgICg0KSAqKiojICAgICAgICAgICAgICAoNSkgIyoqKiMgICAgICAgICAgICAgICAgICg2KSBhKioqYVxuICAgIHJEZWxpbUFzdDogL14oPzpbXl8qXFxcXF18XFxcXC4pKj9cXF9cXF8oPzpbXl8qXFxcXF18XFxcXC4pKj9cXCooPzpbXl8qXFxcXF18XFxcXC4pKj8oPz1cXF9cXF8pfCg/OlteKlxcXFxdfFxcXFwuKSsoPz1bXipdKXxbcHVuY3RfXShcXCorKSg/PVtcXHNdfCQpfCg/OltecHVuY3QqX1xcc1xcXFxdfFxcXFwuKShcXCorKSg/PVtwdW5jdF9cXHNdfCQpfFtwdW5jdF9cXHNdKFxcKispKD89W15wdW5jdCpfXFxzXSl8W1xcc10oXFwqKykoPz1bcHVuY3RfXSl8W3B1bmN0X10oXFwqKykoPz1bcHVuY3RfXSl8KD86W15wdW5jdCpfXFxzXFxcXF18XFxcXC4pKFxcKispKD89W15wdW5jdCpfXFxzXSkvLFxuICAgIHJEZWxpbVVuZDogL14oPzpbXl8qXFxcXF18XFxcXC4pKj9cXCpcXCooPzpbXl8qXFxcXF18XFxcXC4pKj9cXF8oPzpbXl8qXFxcXF18XFxcXC4pKj8oPz1cXCpcXCopfCg/OlteX1xcXFxdfFxcXFwuKSsoPz1bXl9dKXxbcHVuY3QqXShcXF8rKSg/PVtcXHNdfCQpfCg/OltecHVuY3QqX1xcc1xcXFxdfFxcXFwuKShcXF8rKSg/PVtwdW5jdCpcXHNdfCQpfFtwdW5jdCpcXHNdKFxcXyspKD89W15wdW5jdCpfXFxzXSl8W1xcc10oXFxfKykoPz1bcHVuY3QqXSl8W3B1bmN0Kl0oXFxfKykoPz1bcHVuY3QqXSkvIC8vIF4tIE5vdCBhbGxvd2VkIGZvciBfXG4gIH0sXG5cbiAgY29kZTogL14oYCspKFteYF18W15gXVtcXHNcXFNdKj9bXmBdKVxcMSg/IWApLyxcbiAgYnI6IC9eKCB7Mix9fFxcXFwpXFxuKD8hXFxzKiQpLyxcbiAgZGVsOiBub29wVGVzdCxcbiAgdGV4dDogL14oYCt8W15gXSkoPzooPz0gezIsfVxcbil8W1xcc1xcU10qPyg/Oig/PVtcXFxcPCFcXFtgKl9dfFxcYl98JCl8W14gXSg/PSB7Mix9XFxuKSkpLyxcbiAgcHVuY3R1YXRpb246IC9eKFtcXHNwdW5jdHVhdGlvbl0pL1xufTtcblxuLy8gbGlzdCBvZiBwdW5jdHVhdGlvbiBtYXJrcyBmcm9tIENvbW1vbk1hcmsgc3BlY1xuLy8gd2l0aG91dCAqIGFuZCBfIHRvIGhhbmRsZSB0aGUgZGlmZmVyZW50IGVtcGhhc2lzIG1hcmtlcnMgKiBhbmQgX1xuaW5saW5lLl9wdW5jdHVhdGlvbiA9ICchXCIjJCUmXFwnKCkrXFxcXC0uLC86Ozw9Pj9AXFxcXFtcXFxcXWBee3x9fic7XG5pbmxpbmUucHVuY3R1YXRpb24gPSBlZGl0KGlubGluZS5wdW5jdHVhdGlvbikucmVwbGFjZSgvcHVuY3R1YXRpb24vZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcblxuLy8gc2VxdWVuY2VzIGVtIHNob3VsZCBza2lwIG92ZXIgW3RpdGxlXShsaW5rKSwgYGNvZGVgLCA8aHRtbD5cbmlubGluZS5ibG9ja1NraXAgPSAvXFxbW15cXF1dKj9cXF1cXChbXlxcKV0qP1xcKXxgW15gXSo/YHw8W14+XSo/Pi9nO1xuLy8gbG9va2JlaGluZCBpcyBub3QgYXZhaWxhYmxlIG9uIFNhZmFyaSBhcyBvZiB2ZXJzaW9uIDE2XG4vLyBpbmxpbmUuZXNjYXBlZEVtU3QgPSAvKD88PSg/Ol58W15cXFxcKSg/OlxcXFxbXl0pKilcXFxcWypfXS9nO1xuaW5saW5lLmVzY2FwZWRFbVN0ID0gLyg/Ol58W15cXFxcXSkoPzpcXFxcXFxcXCkqXFxcXFsqX10vZztcbmlubGluZS5fY29tbWVudCA9IGVkaXQoYmxvY2suX2NvbW1lbnQpLnJlcGxhY2UoJyg/Oi0tPnwkKScsICctLT4nKS5nZXRSZWdleCgpO1xuaW5saW5lLmVtU3Ryb25nLmxEZWxpbSA9IGVkaXQoaW5saW5lLmVtU3Ryb25nLmxEZWxpbSkucmVwbGFjZSgvcHVuY3QvZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcbmlubGluZS5lbVN0cm9uZy5yRGVsaW1Bc3QgPSBlZGl0KGlubGluZS5lbVN0cm9uZy5yRGVsaW1Bc3QsICdnJykucmVwbGFjZSgvcHVuY3QvZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcbmlubGluZS5lbVN0cm9uZy5yRGVsaW1VbmQgPSBlZGl0KGlubGluZS5lbVN0cm9uZy5yRGVsaW1VbmQsICdnJykucmVwbGFjZSgvcHVuY3QvZywgaW5saW5lLl9wdW5jdHVhdGlvbikuZ2V0UmVnZXgoKTtcbmlubGluZS5fZXNjYXBlcyA9IC9cXFxcKFshXCIjJCUmJygpKissXFwtLi86Ozw9Pj9AXFxbXFxdXFxcXF5fYHt8fX5dKS9nO1xuaW5saW5lLl9zY2hlbWUgPSAvW2EtekEtWl1bYS16QS1aMC05Ky4tXXsxLDMxfS87XG5pbmxpbmUuX2VtYWlsID0gL1thLXpBLVowLTkuISMkJSYnKisvPT9eX2B7fH1+LV0rKEApW2EtekEtWjAtOV0oPzpbYS16QS1aMC05LV17MCw2MX1bYS16QS1aMC05XSk/KD86XFwuW2EtekEtWjAtOV0oPzpbYS16QS1aMC05LV17MCw2MX1bYS16QS1aMC05XSk/KSsoPyFbLV9dKS87XG5pbmxpbmUuYXV0b2xpbmsgPSBlZGl0KGlubGluZS5hdXRvbGluaykucmVwbGFjZSgnc2NoZW1lJywgaW5saW5lLl9zY2hlbWUpLnJlcGxhY2UoJ2VtYWlsJywgaW5saW5lLl9lbWFpbCkuZ2V0UmVnZXgoKTtcbmlubGluZS5fYXR0cmlidXRlID0gL1xccytbYS16QS1aOl9dW1xcdy46LV0qKD86XFxzKj1cXHMqXCJbXlwiXSpcInxcXHMqPVxccyonW14nXSonfFxccyo9XFxzKlteXFxzXCInPTw+YF0rKT8vO1xuaW5saW5lLnRhZyA9IGVkaXQoaW5saW5lLnRhZykucmVwbGFjZSgnY29tbWVudCcsIGlubGluZS5fY29tbWVudCkucmVwbGFjZSgnYXR0cmlidXRlJywgaW5saW5lLl9hdHRyaWJ1dGUpLmdldFJlZ2V4KCk7XG5pbmxpbmUuX2xhYmVsID0gLyg/OlxcWyg/OlxcXFwufFteXFxbXFxdXFxcXF0pKlxcXXxcXFxcLnxgW15gXSpgfFteXFxbXFxdXFxcXGBdKSo/LztcbmlubGluZS5faHJlZiA9IC88KD86XFxcXC58W15cXG48PlxcXFxdKSs+fFteXFxzXFx4MDAtXFx4MWZdKi87XG5pbmxpbmUuX3RpdGxlID0gL1wiKD86XFxcXFwiP3xbXlwiXFxcXF0pKlwifCcoPzpcXFxcJz98W14nXFxcXF0pKid8XFwoKD86XFxcXFxcKT98W14pXFxcXF0pKlxcKS87XG5pbmxpbmUubGluayA9IGVkaXQoaW5saW5lLmxpbmspLnJlcGxhY2UoJ2xhYmVsJywgaW5saW5lLl9sYWJlbCkucmVwbGFjZSgnaHJlZicsIGlubGluZS5faHJlZikucmVwbGFjZSgndGl0bGUnLCBpbmxpbmUuX3RpdGxlKS5nZXRSZWdleCgpO1xuaW5saW5lLnJlZmxpbmsgPSBlZGl0KGlubGluZS5yZWZsaW5rKS5yZXBsYWNlKCdsYWJlbCcsIGlubGluZS5fbGFiZWwpLnJlcGxhY2UoJ3JlZicsIGJsb2NrLl9sYWJlbCkuZ2V0UmVnZXgoKTtcbmlubGluZS5ub2xpbmsgPSBlZGl0KGlubGluZS5ub2xpbmspLnJlcGxhY2UoJ3JlZicsIGJsb2NrLl9sYWJlbCkuZ2V0UmVnZXgoKTtcbmlubGluZS5yZWZsaW5rU2VhcmNoID0gZWRpdChpbmxpbmUucmVmbGlua1NlYXJjaCwgJ2cnKS5yZXBsYWNlKCdyZWZsaW5rJywgaW5saW5lLnJlZmxpbmspLnJlcGxhY2UoJ25vbGluaycsIGlubGluZS5ub2xpbmspLmdldFJlZ2V4KCk7XG5cbi8qKlxuICogTm9ybWFsIElubGluZSBHcmFtbWFyXG4gKi9cblxuaW5saW5lLm5vcm1hbCA9IF9leHRlbmRzKHt9LCBpbmxpbmUpO1xuXG4vKipcbiAqIFBlZGFudGljIElubGluZSBHcmFtbWFyXG4gKi9cblxuaW5saW5lLnBlZGFudGljID0gX2V4dGVuZHMoe30sIGlubGluZS5ub3JtYWwsIHtcbiAgc3Ryb25nOiB7XG4gICAgc3RhcnQ6IC9eX198XFwqXFwqLyxcbiAgICBtaWRkbGU6IC9eX18oPz1cXFMpKFtcXHNcXFNdKj9cXFMpX18oPyFfKXxeXFwqXFwqKD89XFxTKShbXFxzXFxTXSo/XFxTKVxcKlxcKig/IVxcKikvLFxuICAgIGVuZEFzdDogL1xcKlxcKig/IVxcKikvZyxcbiAgICBlbmRVbmQ6IC9fXyg/IV8pL2dcbiAgfSxcbiAgZW06IHtcbiAgICBzdGFydDogL15ffFxcKi8sXG4gICAgbWlkZGxlOiAvXigpXFwqKD89XFxTKShbXFxzXFxTXSo/XFxTKVxcKig/IVxcKil8Xl8oPz1cXFMpKFtcXHNcXFNdKj9cXFMpXyg/IV8pLyxcbiAgICBlbmRBc3Q6IC9cXCooPyFcXCopL2csXG4gICAgZW5kVW5kOiAvXyg/IV8pL2dcbiAgfSxcbiAgbGluazogZWRpdCgvXiE/XFxbKGxhYmVsKVxcXVxcKCguKj8pXFwpLykucmVwbGFjZSgnbGFiZWwnLCBpbmxpbmUuX2xhYmVsKS5nZXRSZWdleCgpLFxuICByZWZsaW5rOiBlZGl0KC9eIT9cXFsobGFiZWwpXFxdXFxzKlxcWyhbXlxcXV0qKVxcXS8pLnJlcGxhY2UoJ2xhYmVsJywgaW5saW5lLl9sYWJlbCkuZ2V0UmVnZXgoKVxufSk7XG5cbi8qKlxuICogR0ZNIElubGluZSBHcmFtbWFyXG4gKi9cblxuaW5saW5lLmdmbSA9IF9leHRlbmRzKHt9LCBpbmxpbmUubm9ybWFsLCB7XG4gIGVzY2FwZTogZWRpdChpbmxpbmUuZXNjYXBlKS5yZXBsYWNlKCddKScsICd+fF0pJykuZ2V0UmVnZXgoKSxcbiAgX2V4dGVuZGVkX2VtYWlsOiAvW0EtWmEtejAtOS5fKy1dKyhAKVthLXpBLVowLTktX10rKD86XFwuW2EtekEtWjAtOS1fXSpbYS16QS1aMC05XSkrKD8hWy1fXSkvLFxuICB1cmw6IC9eKCg/OmZ0cHxodHRwcz8pOlxcL1xcL3x3d3dcXC4pKD86W2EtekEtWjAtOVxcLV0rXFwuPykrW15cXHM8XSp8XmVtYWlsLyxcbiAgX2JhY2twZWRhbDogLyg/OltePyEuLDo7Kl8nXCJ+KCkmXSt8XFwoW14pXSpcXCl8Jig/IVthLXpBLVowLTldKzskKXxbPyEuLDo7Kl8nXCJ+KV0rKD8hJCkpKy8sXG4gIGRlbDogL14ofn4/KSg/PVteXFxzfl0pKFtcXHNcXFNdKj9bXlxcc35dKVxcMSg/PVtefl18JCkvLFxuICB0ZXh0OiAvXihbYH5dK3xbXmB+XSkoPzooPz0gezIsfVxcbil8KD89W2EtekEtWjAtOS4hIyQlJicqK1xcLz0/X2B7XFx8fX4tXStAKXxbXFxzXFxTXSo/KD86KD89W1xcXFw8IVxcW2Aqfl9dfFxcYl98aHR0cHM/OlxcL1xcL3xmdHA6XFwvXFwvfHd3d1xcLnwkKXxbXiBdKD89IHsyLH1cXG4pfFteYS16QS1aMC05LiEjJCUmJyorXFwvPT9fYHtcXHx9fi1dKD89W2EtekEtWjAtOS4hIyQlJicqK1xcLz0/X2B7XFx8fX4tXStAKSkpL1xufSk7XG5pbmxpbmUuZ2ZtLnVybCA9IGVkaXQoaW5saW5lLmdmbS51cmwsICdpJykucmVwbGFjZSgnZW1haWwnLCBpbmxpbmUuZ2ZtLl9leHRlbmRlZF9lbWFpbCkuZ2V0UmVnZXgoKTtcbi8qKlxuICogR0ZNICsgTGluZSBCcmVha3MgSW5saW5lIEdyYW1tYXJcbiAqL1xuXG5pbmxpbmUuYnJlYWtzID0gX2V4dGVuZHMoe30sIGlubGluZS5nZm0sIHtcbiAgYnI6IGVkaXQoaW5saW5lLmJyKS5yZXBsYWNlKCd7Mix9JywgJyonKS5nZXRSZWdleCgpLFxuICB0ZXh0OiBlZGl0KGlubGluZS5nZm0udGV4dCkucmVwbGFjZSgnXFxcXGJfJywgJ1xcXFxiX3wgezIsfVxcXFxuJykucmVwbGFjZSgvXFx7MixcXH0vZywgJyonKS5nZXRSZWdleCgpXG59KTtcblxuLyoqXG4gKiBzbWFydHlwYW50cyB0ZXh0IHJlcGxhY2VtZW50XG4gKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICovXG5mdW5jdGlvbiBzbWFydHlwYW50cyh0ZXh0KSB7XG4gIHJldHVybiB0ZXh0XG4gIC8vIGVtLWRhc2hlc1xuICAucmVwbGFjZSgvLS0tL2csIFwiXFx1MjAxNFwiKVxuICAvLyBlbi1kYXNoZXNcbiAgLnJlcGxhY2UoLy0tL2csIFwiXFx1MjAxM1wiKVxuICAvLyBvcGVuaW5nIHNpbmdsZXNcbiAgLnJlcGxhY2UoLyhefFstXFx1MjAxNC8oXFxbe1wiXFxzXSknL2csIFwiJDFcXHUyMDE4XCIpXG4gIC8vIGNsb3Npbmcgc2luZ2xlcyAmIGFwb3N0cm9waGVzXG4gIC5yZXBsYWNlKC8nL2csIFwiXFx1MjAxOVwiKVxuICAvLyBvcGVuaW5nIGRvdWJsZXNcbiAgLnJlcGxhY2UoLyhefFstXFx1MjAxNC8oXFxbe1xcdTIwMThcXHNdKVwiL2csIFwiJDFcXHUyMDFDXCIpXG4gIC8vIGNsb3NpbmcgZG91Ymxlc1xuICAucmVwbGFjZSgvXCIvZywgXCJcXHUyMDFEXCIpXG4gIC8vIGVsbGlwc2VzXG4gIC5yZXBsYWNlKC9cXC57M30vZywgXCJcXHUyMDI2XCIpO1xufVxuXG4vKipcbiAqIG1hbmdsZSBlbWFpbCBhZGRyZXNzZXNcbiAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gKi9cbmZ1bmN0aW9uIG1hbmdsZSh0ZXh0KSB7XG4gIHZhciBvdXQgPSAnJyxcbiAgICBpLFxuICAgIGNoO1xuICB2YXIgbCA9IHRleHQubGVuZ3RoO1xuICBmb3IgKGkgPSAwOyBpIDwgbDsgaSsrKSB7XG4gICAgY2ggPSB0ZXh0LmNoYXJDb2RlQXQoaSk7XG4gICAgaWYgKE1hdGgucmFuZG9tKCkgPiAwLjUpIHtcbiAgICAgIGNoID0gJ3gnICsgY2gudG9TdHJpbmcoMTYpO1xuICAgIH1cbiAgICBvdXQgKz0gJyYjJyArIGNoICsgJzsnO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbi8qKlxuICogQmxvY2sgTGV4ZXJcbiAqL1xudmFyIExleGVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gTGV4ZXIob3B0aW9ucykge1xuICAgIHRoaXMudG9rZW5zID0gW107XG4gICAgdGhpcy50b2tlbnMubGlua3MgPSBPYmplY3QuY3JlYXRlKG51bGwpO1xuICAgIHRoaXMub3B0aW9ucyA9IG9wdGlvbnMgfHwgZXhwb3J0cy5kZWZhdWx0cztcbiAgICB0aGlzLm9wdGlvbnMudG9rZW5pemVyID0gdGhpcy5vcHRpb25zLnRva2VuaXplciB8fCBuZXcgVG9rZW5pemVyKCk7XG4gICAgdGhpcy50b2tlbml6ZXIgPSB0aGlzLm9wdGlvbnMudG9rZW5pemVyO1xuICAgIHRoaXMudG9rZW5pemVyLm9wdGlvbnMgPSB0aGlzLm9wdGlvbnM7XG4gICAgdGhpcy50b2tlbml6ZXIubGV4ZXIgPSB0aGlzO1xuICAgIHRoaXMuaW5saW5lUXVldWUgPSBbXTtcbiAgICB0aGlzLnN0YXRlID0ge1xuICAgICAgaW5MaW5rOiBmYWxzZSxcbiAgICAgIGluUmF3QmxvY2s6IGZhbHNlLFxuICAgICAgdG9wOiB0cnVlXG4gICAgfTtcbiAgICB2YXIgcnVsZXMgPSB7XG4gICAgICBibG9jazogYmxvY2subm9ybWFsLFxuICAgICAgaW5saW5lOiBpbmxpbmUubm9ybWFsXG4gICAgfTtcbiAgICBpZiAodGhpcy5vcHRpb25zLnBlZGFudGljKSB7XG4gICAgICBydWxlcy5ibG9jayA9IGJsb2NrLnBlZGFudGljO1xuICAgICAgcnVsZXMuaW5saW5lID0gaW5saW5lLnBlZGFudGljO1xuICAgIH0gZWxzZSBpZiAodGhpcy5vcHRpb25zLmdmbSkge1xuICAgICAgcnVsZXMuYmxvY2sgPSBibG9jay5nZm07XG4gICAgICBpZiAodGhpcy5vcHRpb25zLmJyZWFrcykge1xuICAgICAgICBydWxlcy5pbmxpbmUgPSBpbmxpbmUuYnJlYWtzO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcnVsZXMuaW5saW5lID0gaW5saW5lLmdmbTtcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy50b2tlbml6ZXIucnVsZXMgPSBydWxlcztcbiAgfVxuXG4gIC8qKlxuICAgKiBFeHBvc2UgUnVsZXNcbiAgICovXG4gIC8qKlxuICAgKiBTdGF0aWMgTGV4IE1ldGhvZFxuICAgKi9cbiAgTGV4ZXIubGV4ID0gZnVuY3Rpb24gbGV4KHNyYywgb3B0aW9ucykge1xuICAgIHZhciBsZXhlciA9IG5ldyBMZXhlcihvcHRpb25zKTtcbiAgICByZXR1cm4gbGV4ZXIubGV4KHNyYyk7XG4gIH1cblxuICAvKipcbiAgICogU3RhdGljIExleCBJbmxpbmUgTWV0aG9kXG4gICAqLztcbiAgTGV4ZXIubGV4SW5saW5lID0gZnVuY3Rpb24gbGV4SW5saW5lKHNyYywgb3B0aW9ucykge1xuICAgIHZhciBsZXhlciA9IG5ldyBMZXhlcihvcHRpb25zKTtcbiAgICByZXR1cm4gbGV4ZXIuaW5saW5lVG9rZW5zKHNyYyk7XG4gIH1cblxuICAvKipcbiAgICogUHJlcHJvY2Vzc2luZ1xuICAgKi87XG4gIHZhciBfcHJvdG8gPSBMZXhlci5wcm90b3R5cGU7XG4gIF9wcm90by5sZXggPSBmdW5jdGlvbiBsZXgoc3JjKSB7XG4gICAgc3JjID0gc3JjLnJlcGxhY2UoL1xcclxcbnxcXHIvZywgJ1xcbicpO1xuICAgIHRoaXMuYmxvY2tUb2tlbnMoc3JjLCB0aGlzLnRva2Vucyk7XG4gICAgdmFyIG5leHQ7XG4gICAgd2hpbGUgKG5leHQgPSB0aGlzLmlubGluZVF1ZXVlLnNoaWZ0KCkpIHtcbiAgICAgIHRoaXMuaW5saW5lVG9rZW5zKG5leHQuc3JjLCBuZXh0LnRva2Vucyk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzLnRva2VucztcbiAgfVxuXG4gIC8qKlxuICAgKiBMZXhpbmdcbiAgICovO1xuICBfcHJvdG8uYmxvY2tUb2tlbnMgPSBmdW5jdGlvbiBibG9ja1Rva2VucyhzcmMsIHRva2Vucykge1xuICAgIHZhciBfdGhpcyA9IHRoaXM7XG4gICAgaWYgKHRva2VucyA9PT0gdm9pZCAwKSB7XG4gICAgICB0b2tlbnMgPSBbXTtcbiAgICB9XG4gICAgaWYgKHRoaXMub3B0aW9ucy5wZWRhbnRpYykge1xuICAgICAgc3JjID0gc3JjLnJlcGxhY2UoL1xcdC9nLCAnICAgICcpLnJlcGxhY2UoL14gKyQvZ20sICcnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgc3JjID0gc3JjLnJlcGxhY2UoL14oICopKFxcdCspL2dtLCBmdW5jdGlvbiAoXywgbGVhZGluZywgdGFicykge1xuICAgICAgICByZXR1cm4gbGVhZGluZyArICcgICAgJy5yZXBlYXQodGFicy5sZW5ndGgpO1xuICAgICAgfSk7XG4gICAgfVxuICAgIHZhciB0b2tlbiwgbGFzdFRva2VuLCBjdXRTcmMsIGxhc3RQYXJhZ3JhcGhDbGlwcGVkO1xuICAgIHdoaWxlIChzcmMpIHtcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5ibG9jayAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5ibG9jay5zb21lKGZ1bmN0aW9uIChleHRUb2tlbml6ZXIpIHtcbiAgICAgICAgaWYgKHRva2VuID0gZXh0VG9rZW5pemVyLmNhbGwoe1xuICAgICAgICAgIGxleGVyOiBfdGhpc1xuICAgICAgICB9LCBzcmMsIHRva2VucykpIHtcbiAgICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9KSkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gbmV3bGluZVxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIuc3BhY2Uoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICBpZiAodG9rZW4ucmF3Lmxlbmd0aCA9PT0gMSAmJiB0b2tlbnMubGVuZ3RoID4gMCkge1xuICAgICAgICAgIC8vIGlmIHRoZXJlJ3MgYSBzaW5nbGUgXFxuIGFzIGEgc3BhY2VyLCBpdCdzIHRlcm1pbmF0aW5nIHRoZSBsYXN0IGxpbmUsXG4gICAgICAgICAgLy8gc28gbW92ZSBpdCB0aGVyZSBzbyB0aGF0IHdlIGRvbid0IGdldCB1bmVjZXNzYXJ5IHBhcmFncmFwaCB0YWdzXG4gICAgICAgICAgdG9rZW5zW3Rva2Vucy5sZW5ndGggLSAxXS5yYXcgKz0gJ1xcbic7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBjb2RlXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5jb2RlKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgbGFzdFRva2VuID0gdG9rZW5zW3Rva2Vucy5sZW5ndGggLSAxXTtcbiAgICAgICAgLy8gQW4gaW5kZW50ZWQgY29kZSBibG9jayBjYW5ub3QgaW50ZXJydXB0IGEgcGFyYWdyYXBoLlxuICAgICAgICBpZiAobGFzdFRva2VuICYmIChsYXN0VG9rZW4udHlwZSA9PT0gJ3BhcmFncmFwaCcgfHwgbGFzdFRva2VuLnR5cGUgPT09ICd0ZXh0JykpIHtcbiAgICAgICAgICBsYXN0VG9rZW4ucmF3ICs9ICdcXG4nICsgdG9rZW4ucmF3O1xuICAgICAgICAgIGxhc3RUb2tlbi50ZXh0ICs9ICdcXG4nICsgdG9rZW4udGV4dDtcbiAgICAgICAgICB0aGlzLmlubGluZVF1ZXVlW3RoaXMuaW5saW5lUXVldWUubGVuZ3RoIC0gMV0uc3JjID0gbGFzdFRva2VuLnRleHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBmZW5jZXNcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmZlbmNlcyhzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGhlYWRpbmdcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmhlYWRpbmcoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBoclxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIuaHIoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBibG9ja3F1b3RlXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5ibG9ja3F1b3RlKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gbGlzdFxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIubGlzdChzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGh0bWxcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmh0bWwoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBkZWZcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmRlZihzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2Vuc1t0b2tlbnMubGVuZ3RoIC0gMV07XG4gICAgICAgIGlmIChsYXN0VG9rZW4gJiYgKGxhc3RUb2tlbi50eXBlID09PSAncGFyYWdyYXBoJyB8fCBsYXN0VG9rZW4udHlwZSA9PT0gJ3RleHQnKSkge1xuICAgICAgICAgIGxhc3RUb2tlbi5yYXcgKz0gJ1xcbicgKyB0b2tlbi5yYXc7XG4gICAgICAgICAgbGFzdFRva2VuLnRleHQgKz0gJ1xcbicgKyB0b2tlbi5yYXc7XG4gICAgICAgICAgdGhpcy5pbmxpbmVRdWV1ZVt0aGlzLmlubGluZVF1ZXVlLmxlbmd0aCAtIDFdLnNyYyA9IGxhc3RUb2tlbi50ZXh0O1xuICAgICAgICB9IGVsc2UgaWYgKCF0aGlzLnRva2Vucy5saW5rc1t0b2tlbi50YWddKSB7XG4gICAgICAgICAgdGhpcy50b2tlbnMubGlua3NbdG9rZW4udGFnXSA9IHtcbiAgICAgICAgICAgIGhyZWY6IHRva2VuLmhyZWYsXG4gICAgICAgICAgICB0aXRsZTogdG9rZW4udGl0bGVcbiAgICAgICAgICB9O1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0YWJsZSAoZ2ZtKVxuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIudGFibGUoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBsaGVhZGluZ1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIubGhlYWRpbmcoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0b3AtbGV2ZWwgcGFyYWdyYXBoXG4gICAgICAvLyBwcmV2ZW50IHBhcmFncmFwaCBjb25zdW1pbmcgZXh0ZW5zaW9ucyBieSBjbGlwcGluZyAnc3JjJyB0byBleHRlbnNpb24gc3RhcnRcbiAgICAgIGN1dFNyYyA9IHNyYztcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5zdGFydEJsb2NrKSB7XG4gICAgICAgIChmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgdmFyIHN0YXJ0SW5kZXggPSBJbmZpbml0eTtcbiAgICAgICAgICB2YXIgdGVtcFNyYyA9IHNyYy5zbGljZSgxKTtcbiAgICAgICAgICB2YXIgdGVtcFN0YXJ0ID0gdm9pZCAwO1xuICAgICAgICAgIF90aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5zdGFydEJsb2NrLmZvckVhY2goZnVuY3Rpb24gKGdldFN0YXJ0SW5kZXgpIHtcbiAgICAgICAgICAgIHRlbXBTdGFydCA9IGdldFN0YXJ0SW5kZXguY2FsbCh7XG4gICAgICAgICAgICAgIGxleGVyOiB0aGlzXG4gICAgICAgICAgICB9LCB0ZW1wU3JjKTtcbiAgICAgICAgICAgIGlmICh0eXBlb2YgdGVtcFN0YXJ0ID09PSAnbnVtYmVyJyAmJiB0ZW1wU3RhcnQgPj0gMCkge1xuICAgICAgICAgICAgICBzdGFydEluZGV4ID0gTWF0aC5taW4oc3RhcnRJbmRleCwgdGVtcFN0YXJ0KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBpZiAoc3RhcnRJbmRleCA8IEluZmluaXR5ICYmIHN0YXJ0SW5kZXggPj0gMCkge1xuICAgICAgICAgICAgY3V0U3JjID0gc3JjLnN1YnN0cmluZygwLCBzdGFydEluZGV4ICsgMSk7XG4gICAgICAgICAgfVxuICAgICAgICB9KSgpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc3RhdGUudG9wICYmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLnBhcmFncmFwaChjdXRTcmMpKSkge1xuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbnNbdG9rZW5zLmxlbmd0aCAtIDFdO1xuICAgICAgICBpZiAobGFzdFBhcmFncmFwaENsaXBwZWQgJiYgbGFzdFRva2VuLnR5cGUgPT09ICdwYXJhZ3JhcGgnKSB7XG4gICAgICAgICAgbGFzdFRva2VuLnJhdyArPSAnXFxuJyArIHRva2VuLnJhdztcbiAgICAgICAgICBsYXN0VG9rZW4udGV4dCArPSAnXFxuJyArIHRva2VuLnRleHQ7XG4gICAgICAgICAgdGhpcy5pbmxpbmVRdWV1ZS5wb3AoKTtcbiAgICAgICAgICB0aGlzLmlubGluZVF1ZXVlW3RoaXMuaW5saW5lUXVldWUubGVuZ3RoIC0gMV0uc3JjID0gbGFzdFRva2VuLnRleHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGxhc3RQYXJhZ3JhcGhDbGlwcGVkID0gY3V0U3JjLmxlbmd0aCAhPT0gc3JjLmxlbmd0aDtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIHRleHRcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLnRleHQoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbnNbdG9rZW5zLmxlbmd0aCAtIDFdO1xuICAgICAgICBpZiAobGFzdFRva2VuICYmIGxhc3RUb2tlbi50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICBsYXN0VG9rZW4ucmF3ICs9ICdcXG4nICsgdG9rZW4ucmF3O1xuICAgICAgICAgIGxhc3RUb2tlbi50ZXh0ICs9ICdcXG4nICsgdG9rZW4udGV4dDtcbiAgICAgICAgICB0aGlzLmlubGluZVF1ZXVlLnBvcCgpO1xuICAgICAgICAgIHRoaXMuaW5saW5lUXVldWVbdGhpcy5pbmxpbmVRdWV1ZS5sZW5ndGggLSAxXS5zcmMgPSBsYXN0VG9rZW4udGV4dDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIH1cbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBpZiAoc3JjKSB7XG4gICAgICAgIHZhciBlcnJNc2cgPSAnSW5maW5pdGUgbG9vcCBvbiBieXRlOiAnICsgc3JjLmNoYXJDb2RlQXQoMCk7XG4gICAgICAgIGlmICh0aGlzLm9wdGlvbnMuc2lsZW50KSB7XG4gICAgICAgICAgY29uc29sZS5lcnJvcihlcnJNc2cpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihlcnJNc2cpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuc3RhdGUudG9wID0gdHJ1ZTtcbiAgICByZXR1cm4gdG9rZW5zO1xuICB9O1xuICBfcHJvdG8uaW5saW5lID0gZnVuY3Rpb24gaW5saW5lKHNyYywgdG9rZW5zKSB7XG4gICAgaWYgKHRva2VucyA9PT0gdm9pZCAwKSB7XG4gICAgICB0b2tlbnMgPSBbXTtcbiAgICB9XG4gICAgdGhpcy5pbmxpbmVRdWV1ZS5wdXNoKHtcbiAgICAgIHNyYzogc3JjLFxuICAgICAgdG9rZW5zOiB0b2tlbnNcbiAgICB9KTtcbiAgICByZXR1cm4gdG9rZW5zO1xuICB9XG5cbiAgLyoqXG4gICAqIExleGluZy9Db21waWxpbmdcbiAgICovO1xuICBfcHJvdG8uaW5saW5lVG9rZW5zID0gZnVuY3Rpb24gaW5saW5lVG9rZW5zKHNyYywgdG9rZW5zKSB7XG4gICAgdmFyIF90aGlzMiA9IHRoaXM7XG4gICAgaWYgKHRva2VucyA9PT0gdm9pZCAwKSB7XG4gICAgICB0b2tlbnMgPSBbXTtcbiAgICB9XG4gICAgdmFyIHRva2VuLCBsYXN0VG9rZW4sIGN1dFNyYztcblxuICAgIC8vIFN0cmluZyB3aXRoIGxpbmtzIG1hc2tlZCB0byBhdm9pZCBpbnRlcmZlcmVuY2Ugd2l0aCBlbSBhbmQgc3Ryb25nXG4gICAgdmFyIG1hc2tlZFNyYyA9IHNyYztcbiAgICB2YXIgbWF0Y2g7XG4gICAgdmFyIGtlZXBQcmV2Q2hhciwgcHJldkNoYXI7XG5cbiAgICAvLyBNYXNrIG91dCByZWZsaW5rc1xuICAgIGlmICh0aGlzLnRva2Vucy5saW5rcykge1xuICAgICAgdmFyIGxpbmtzID0gT2JqZWN0LmtleXModGhpcy50b2tlbnMubGlua3MpO1xuICAgICAgaWYgKGxpbmtzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgd2hpbGUgKChtYXRjaCA9IHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5yZWZsaW5rU2VhcmNoLmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgICAgIGlmIChsaW5rcy5pbmNsdWRlcyhtYXRjaFswXS5zbGljZShtYXRjaFswXS5sYXN0SW5kZXhPZignWycpICsgMSwgLTEpKSkge1xuICAgICAgICAgICAgbWFza2VkU3JjID0gbWFza2VkU3JjLnNsaWNlKDAsIG1hdGNoLmluZGV4KSArICdbJyArIHJlcGVhdFN0cmluZygnYScsIG1hdGNoWzBdLmxlbmd0aCAtIDIpICsgJ10nICsgbWFza2VkU3JjLnNsaWNlKHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5yZWZsaW5rU2VhcmNoLmxhc3RJbmRleCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIC8vIE1hc2sgb3V0IG90aGVyIGJsb2Nrc1xuICAgIHdoaWxlICgobWF0Y2ggPSB0aGlzLnRva2VuaXplci5ydWxlcy5pbmxpbmUuYmxvY2tTa2lwLmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgbWFza2VkU3JjID0gbWFza2VkU3JjLnNsaWNlKDAsIG1hdGNoLmluZGV4KSArICdbJyArIHJlcGVhdFN0cmluZygnYScsIG1hdGNoWzBdLmxlbmd0aCAtIDIpICsgJ10nICsgbWFza2VkU3JjLnNsaWNlKHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5ibG9ja1NraXAubGFzdEluZGV4KTtcbiAgICB9XG5cbiAgICAvLyBNYXNrIG91dCBlc2NhcGVkIGVtICYgc3Ryb25nIGRlbGltaXRlcnNcbiAgICB3aGlsZSAoKG1hdGNoID0gdGhpcy50b2tlbml6ZXIucnVsZXMuaW5saW5lLmVzY2FwZWRFbVN0LmV4ZWMobWFza2VkU3JjKSkgIT0gbnVsbCkge1xuICAgICAgbWFza2VkU3JjID0gbWFza2VkU3JjLnNsaWNlKDAsIG1hdGNoLmluZGV4ICsgbWF0Y2hbMF0ubGVuZ3RoIC0gMikgKyAnKysnICsgbWFza2VkU3JjLnNsaWNlKHRoaXMudG9rZW5pemVyLnJ1bGVzLmlubGluZS5lc2NhcGVkRW1TdC5sYXN0SW5kZXgpO1xuICAgICAgdGhpcy50b2tlbml6ZXIucnVsZXMuaW5saW5lLmVzY2FwZWRFbVN0Lmxhc3RJbmRleC0tO1xuICAgIH1cbiAgICB3aGlsZSAoc3JjKSB7XG4gICAgICBpZiAoIWtlZXBQcmV2Q2hhcikge1xuICAgICAgICBwcmV2Q2hhciA9ICcnO1xuICAgICAgfVxuICAgICAga2VlcFByZXZDaGFyID0gZmFsc2U7XG5cbiAgICAgIC8vIGV4dGVuc2lvbnNcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5pbmxpbmUgJiYgdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMuaW5saW5lLnNvbWUoZnVuY3Rpb24gKGV4dFRva2VuaXplcikge1xuICAgICAgICBpZiAodG9rZW4gPSBleHRUb2tlbml6ZXIuY2FsbCh7XG4gICAgICAgICAgbGV4ZXI6IF90aGlzMlxuICAgICAgICB9LCBzcmMsIHRva2VucykpIHtcbiAgICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9KSkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gZXNjYXBlXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5lc2NhcGUoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0YWdcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLnRhZyhzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2Vuc1t0b2tlbnMubGVuZ3RoIC0gMV07XG4gICAgICAgIGlmIChsYXN0VG9rZW4gJiYgdG9rZW4udHlwZSA9PT0gJ3RleHQnICYmIGxhc3RUb2tlbi50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICBsYXN0VG9rZW4ucmF3ICs9IHRva2VuLnJhdztcbiAgICAgICAgICBsYXN0VG9rZW4udGV4dCArPSB0b2tlbi50ZXh0O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgfVxuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gbGlua1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIubGluayhzcmMpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIHJlZmxpbmssIG5vbGlua1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIucmVmbGluayhzcmMsIHRoaXMudG9rZW5zLmxpbmtzKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICBsYXN0VG9rZW4gPSB0b2tlbnNbdG9rZW5zLmxlbmd0aCAtIDFdO1xuICAgICAgICBpZiAobGFzdFRva2VuICYmIHRva2VuLnR5cGUgPT09ICd0ZXh0JyAmJiBsYXN0VG9rZW4udHlwZSA9PT0gJ3RleHQnKSB7XG4gICAgICAgICAgbGFzdFRva2VuLnJhdyArPSB0b2tlbi5yYXc7XG4gICAgICAgICAgbGFzdFRva2VuLnRleHQgKz0gdG9rZW4udGV4dDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIH1cbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGVtICYgc3Ryb25nXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5lbVN0cm9uZyhzcmMsIG1hc2tlZFNyYywgcHJldkNoYXIpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIGNvZGVcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmNvZGVzcGFuKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gYnJcbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmJyKHNyYykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gZGVsIChnZm0pXG4gICAgICBpZiAodG9rZW4gPSB0aGlzLnRva2VuaXplci5kZWwoc3JjKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBhdXRvbGlua1xuICAgICAgaWYgKHRva2VuID0gdGhpcy50b2tlbml6ZXIuYXV0b2xpbmsoc3JjLCBtYW5nbGUpKSB7XG4gICAgICAgIHNyYyA9IHNyYy5zdWJzdHJpbmcodG9rZW4ucmF3Lmxlbmd0aCk7XG4gICAgICAgIHRva2Vucy5wdXNoKHRva2VuKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIHVybCAoZ2ZtKVxuICAgICAgaWYgKCF0aGlzLnN0YXRlLmluTGluayAmJiAodG9rZW4gPSB0aGlzLnRva2VuaXplci51cmwoc3JjLCBtYW5nbGUpKSkge1xuICAgICAgICBzcmMgPSBzcmMuc3Vic3RyaW5nKHRva2VuLnJhdy5sZW5ndGgpO1xuICAgICAgICB0b2tlbnMucHVzaCh0b2tlbik7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyB0ZXh0XG4gICAgICAvLyBwcmV2ZW50IGlubGluZVRleHQgY29uc3VtaW5nIGV4dGVuc2lvbnMgYnkgY2xpcHBpbmcgJ3NyYycgdG8gZXh0ZW5zaW9uIHN0YXJ0XG4gICAgICBjdXRTcmMgPSBzcmM7XG4gICAgICBpZiAodGhpcy5vcHRpb25zLmV4dGVuc2lvbnMgJiYgdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMuc3RhcnRJbmxpbmUpIHtcbiAgICAgICAgKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICB2YXIgc3RhcnRJbmRleCA9IEluZmluaXR5O1xuICAgICAgICAgIHZhciB0ZW1wU3JjID0gc3JjLnNsaWNlKDEpO1xuICAgICAgICAgIHZhciB0ZW1wU3RhcnQgPSB2b2lkIDA7XG4gICAgICAgICAgX3RoaXMyLm9wdGlvbnMuZXh0ZW5zaW9ucy5zdGFydElubGluZS5mb3JFYWNoKGZ1bmN0aW9uIChnZXRTdGFydEluZGV4KSB7XG4gICAgICAgICAgICB0ZW1wU3RhcnQgPSBnZXRTdGFydEluZGV4LmNhbGwoe1xuICAgICAgICAgICAgICBsZXhlcjogdGhpc1xuICAgICAgICAgICAgfSwgdGVtcFNyYyk7XG4gICAgICAgICAgICBpZiAodHlwZW9mIHRlbXBTdGFydCA9PT0gJ251bWJlcicgJiYgdGVtcFN0YXJ0ID49IDApIHtcbiAgICAgICAgICAgICAgc3RhcnRJbmRleCA9IE1hdGgubWluKHN0YXJ0SW5kZXgsIHRlbXBTdGFydCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgaWYgKHN0YXJ0SW5kZXggPCBJbmZpbml0eSAmJiBzdGFydEluZGV4ID49IDApIHtcbiAgICAgICAgICAgIGN1dFNyYyA9IHNyYy5zdWJzdHJpbmcoMCwgc3RhcnRJbmRleCArIDEpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSkoKTtcbiAgICAgIH1cbiAgICAgIGlmICh0b2tlbiA9IHRoaXMudG9rZW5pemVyLmlubGluZVRleHQoY3V0U3JjLCBzbWFydHlwYW50cykpIHtcbiAgICAgICAgc3JjID0gc3JjLnN1YnN0cmluZyh0b2tlbi5yYXcubGVuZ3RoKTtcbiAgICAgICAgaWYgKHRva2VuLnJhdy5zbGljZSgtMSkgIT09ICdfJykge1xuICAgICAgICAgIC8vIFRyYWNrIHByZXZDaGFyIGJlZm9yZSBzdHJpbmcgb2YgX19fXyBzdGFydGVkXG4gICAgICAgICAgcHJldkNoYXIgPSB0b2tlbi5yYXcuc2xpY2UoLTEpO1xuICAgICAgICB9XG4gICAgICAgIGtlZXBQcmV2Q2hhciA9IHRydWU7XG4gICAgICAgIGxhc3RUb2tlbiA9IHRva2Vuc1t0b2tlbnMubGVuZ3RoIC0gMV07XG4gICAgICAgIGlmIChsYXN0VG9rZW4gJiYgbGFzdFRva2VuLnR5cGUgPT09ICd0ZXh0Jykge1xuICAgICAgICAgIGxhc3RUb2tlbi5yYXcgKz0gdG9rZW4ucmF3O1xuICAgICAgICAgIGxhc3RUb2tlbi50ZXh0ICs9IHRva2VuLnRleHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdG9rZW5zLnB1c2godG9rZW4pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgaWYgKHNyYykge1xuICAgICAgICB2YXIgZXJyTXNnID0gJ0luZmluaXRlIGxvb3Agb24gYnl0ZTogJyArIHNyYy5jaGFyQ29kZUF0KDApO1xuICAgICAgICBpZiAodGhpcy5vcHRpb25zLnNpbGVudCkge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoZXJyTXNnKTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoZXJyTXNnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gdG9rZW5zO1xuICB9O1xuICBfY3JlYXRlQ2xhc3MoTGV4ZXIsIG51bGwsIFt7XG4gICAga2V5OiBcInJ1bGVzXCIsXG4gICAgZ2V0OiBmdW5jdGlvbiBnZXQoKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBibG9jazogYmxvY2ssXG4gICAgICAgIGlubGluZTogaW5saW5lXG4gICAgICB9O1xuICAgIH1cbiAgfV0pO1xuICByZXR1cm4gTGV4ZXI7XG59KCk7XG5cbi8qKlxuICogUmVuZGVyZXJcbiAqL1xudmFyIFJlbmRlcmVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gUmVuZGVyZXIob3B0aW9ucykge1xuICAgIHRoaXMub3B0aW9ucyA9IG9wdGlvbnMgfHwgZXhwb3J0cy5kZWZhdWx0cztcbiAgfVxuICB2YXIgX3Byb3RvID0gUmVuZGVyZXIucHJvdG90eXBlO1xuICBfcHJvdG8uY29kZSA9IGZ1bmN0aW9uIGNvZGUoX2NvZGUsIGluZm9zdHJpbmcsIGVzY2FwZWQpIHtcbiAgICB2YXIgbGFuZyA9IChpbmZvc3RyaW5nIHx8ICcnKS5tYXRjaCgvXFxTKi8pWzBdO1xuICAgIGlmICh0aGlzLm9wdGlvbnMuaGlnaGxpZ2h0KSB7XG4gICAgICB2YXIgb3V0ID0gdGhpcy5vcHRpb25zLmhpZ2hsaWdodChfY29kZSwgbGFuZyk7XG4gICAgICBpZiAob3V0ICE9IG51bGwgJiYgb3V0ICE9PSBfY29kZSkge1xuICAgICAgICBlc2NhcGVkID0gdHJ1ZTtcbiAgICAgICAgX2NvZGUgPSBvdXQ7XG4gICAgICB9XG4gICAgfVxuICAgIF9jb2RlID0gX2NvZGUucmVwbGFjZSgvXFxuJC8sICcnKSArICdcXG4nO1xuICAgIGlmICghbGFuZykge1xuICAgICAgcmV0dXJuICc8cHJlPjxjb2RlPicgKyAoZXNjYXBlZCA/IF9jb2RlIDogZXNjYXBlKF9jb2RlLCB0cnVlKSkgKyAnPC9jb2RlPjwvcHJlPlxcbic7XG4gICAgfVxuICAgIHJldHVybiAnPHByZT48Y29kZSBjbGFzcz1cIicgKyB0aGlzLm9wdGlvbnMubGFuZ1ByZWZpeCArIGVzY2FwZShsYW5nKSArICdcIj4nICsgKGVzY2FwZWQgPyBfY29kZSA6IGVzY2FwZShfY29kZSwgdHJ1ZSkpICsgJzwvY29kZT48L3ByZT5cXG4nO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBxdW90ZVxuICAgKi87XG4gIF9wcm90by5ibG9ja3F1b3RlID0gZnVuY3Rpb24gYmxvY2txdW90ZShxdW90ZSkge1xuICAgIHJldHVybiBcIjxibG9ja3F1b3RlPlxcblwiICsgcXVvdGUgKyBcIjwvYmxvY2txdW90ZT5cXG5cIjtcbiAgfTtcbiAgX3Byb3RvLmh0bWwgPSBmdW5jdGlvbiBodG1sKF9odG1sKSB7XG4gICAgcmV0dXJuIF9odG1sO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqIEBwYXJhbSB7c3RyaW5nfSBsZXZlbFxuICAgKiBAcGFyYW0ge3N0cmluZ30gcmF3XG4gICAqIEBwYXJhbSB7YW55fSBzbHVnZ2VyXG4gICAqLztcbiAgX3Byb3RvLmhlYWRpbmcgPSBmdW5jdGlvbiBoZWFkaW5nKHRleHQsIGxldmVsLCByYXcsIHNsdWdnZXIpIHtcbiAgICBpZiAodGhpcy5vcHRpb25zLmhlYWRlcklkcykge1xuICAgICAgdmFyIGlkID0gdGhpcy5vcHRpb25zLmhlYWRlclByZWZpeCArIHNsdWdnZXIuc2x1ZyhyYXcpO1xuICAgICAgcmV0dXJuIFwiPGhcIiArIGxldmVsICsgXCIgaWQ9XFxcIlwiICsgaWQgKyBcIlxcXCI+XCIgKyB0ZXh0ICsgXCI8L2hcIiArIGxldmVsICsgXCI+XFxuXCI7XG4gICAgfVxuXG4gICAgLy8gaWdub3JlIElEc1xuICAgIHJldHVybiBcIjxoXCIgKyBsZXZlbCArIFwiPlwiICsgdGV4dCArIFwiPC9oXCIgKyBsZXZlbCArIFwiPlxcblwiO1xuICB9O1xuICBfcHJvdG8uaHIgPSBmdW5jdGlvbiBocigpIHtcbiAgICByZXR1cm4gdGhpcy5vcHRpb25zLnhodG1sID8gJzxoci8+XFxuJyA6ICc8aHI+XFxuJztcbiAgfTtcbiAgX3Byb3RvLmxpc3QgPSBmdW5jdGlvbiBsaXN0KGJvZHksIG9yZGVyZWQsIHN0YXJ0KSB7XG4gICAgdmFyIHR5cGUgPSBvcmRlcmVkID8gJ29sJyA6ICd1bCcsXG4gICAgICBzdGFydGF0dCA9IG9yZGVyZWQgJiYgc3RhcnQgIT09IDEgPyAnIHN0YXJ0PVwiJyArIHN0YXJ0ICsgJ1wiJyA6ICcnO1xuICAgIHJldHVybiAnPCcgKyB0eXBlICsgc3RhcnRhdHQgKyAnPlxcbicgKyBib2R5ICsgJzwvJyArIHR5cGUgKyAnPlxcbic7XG4gIH1cblxuICAvKipcbiAgICogQHBhcmFtIHtzdHJpbmd9IHRleHRcbiAgICovO1xuICBfcHJvdG8ubGlzdGl0ZW0gPSBmdW5jdGlvbiBsaXN0aXRlbSh0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPGxpPlwiICsgdGV4dCArIFwiPC9saT5cXG5cIjtcbiAgfTtcbiAgX3Byb3RvLmNoZWNrYm94ID0gZnVuY3Rpb24gY2hlY2tib3goY2hlY2tlZCkge1xuICAgIHJldHVybiAnPGlucHV0ICcgKyAoY2hlY2tlZCA/ICdjaGVja2VkPVwiXCIgJyA6ICcnKSArICdkaXNhYmxlZD1cIlwiIHR5cGU9XCJjaGVja2JveFwiJyArICh0aGlzLm9wdGlvbnMueGh0bWwgPyAnIC8nIDogJycpICsgJz4gJztcbiAgfVxuXG4gIC8qKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICAgKi87XG4gIF9wcm90by5wYXJhZ3JhcGggPSBmdW5jdGlvbiBwYXJhZ3JhcGgodGV4dCkge1xuICAgIHJldHVybiBcIjxwPlwiICsgdGV4dCArIFwiPC9wPlxcblwiO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBoZWFkZXJcbiAgICogQHBhcmFtIHtzdHJpbmd9IGJvZHlcbiAgICovO1xuICBfcHJvdG8udGFibGUgPSBmdW5jdGlvbiB0YWJsZShoZWFkZXIsIGJvZHkpIHtcbiAgICBpZiAoYm9keSkgYm9keSA9IFwiPHRib2R5PlwiICsgYm9keSArIFwiPC90Ym9keT5cIjtcbiAgICByZXR1cm4gJzx0YWJsZT5cXG4nICsgJzx0aGVhZD5cXG4nICsgaGVhZGVyICsgJzwvdGhlYWQ+XFxuJyArIGJvZHkgKyAnPC90YWJsZT5cXG4nO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBjb250ZW50XG4gICAqLztcbiAgX3Byb3RvLnRhYmxlcm93ID0gZnVuY3Rpb24gdGFibGVyb3coY29udGVudCkge1xuICAgIHJldHVybiBcIjx0cj5cXG5cIiArIGNvbnRlbnQgKyBcIjwvdHI+XFxuXCI7XG4gIH07XG4gIF9wcm90by50YWJsZWNlbGwgPSBmdW5jdGlvbiB0YWJsZWNlbGwoY29udGVudCwgZmxhZ3MpIHtcbiAgICB2YXIgdHlwZSA9IGZsYWdzLmhlYWRlciA/ICd0aCcgOiAndGQnO1xuICAgIHZhciB0YWcgPSBmbGFncy5hbGlnbiA/IFwiPFwiICsgdHlwZSArIFwiIGFsaWduPVxcXCJcIiArIGZsYWdzLmFsaWduICsgXCJcXFwiPlwiIDogXCI8XCIgKyB0eXBlICsgXCI+XCI7XG4gICAgcmV0dXJuIHRhZyArIGNvbnRlbnQgKyAoXCI8L1wiICsgdHlwZSArIFwiPlxcblwiKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBzcGFuIGxldmVsIHJlbmRlcmVyXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqLztcbiAgX3Byb3RvLnN0cm9uZyA9IGZ1bmN0aW9uIHN0cm9uZyh0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPHN0cm9uZz5cIiArIHRleHQgKyBcIjwvc3Ryb25nPlwiO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqLztcbiAgX3Byb3RvLmVtID0gZnVuY3Rpb24gZW0odGV4dCkge1xuICAgIHJldHVybiBcIjxlbT5cIiArIHRleHQgKyBcIjwvZW0+XCI7XG4gIH1cblxuICAvKipcbiAgICogQHBhcmFtIHtzdHJpbmd9IHRleHRcbiAgICovO1xuICBfcHJvdG8uY29kZXNwYW4gPSBmdW5jdGlvbiBjb2Rlc3Bhbih0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPGNvZGU+XCIgKyB0ZXh0ICsgXCI8L2NvZGU+XCI7XG4gIH07XG4gIF9wcm90by5iciA9IGZ1bmN0aW9uIGJyKCkge1xuICAgIHJldHVybiB0aGlzLm9wdGlvbnMueGh0bWwgPyAnPGJyLz4nIDogJzxicj4nO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0ZXh0XG4gICAqLztcbiAgX3Byb3RvLmRlbCA9IGZ1bmN0aW9uIGRlbCh0ZXh0KSB7XG4gICAgcmV0dXJuIFwiPGRlbD5cIiArIHRleHQgKyBcIjwvZGVsPlwiO1xuICB9XG5cbiAgLyoqXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBocmVmXG4gICAqIEBwYXJhbSB7c3RyaW5nfSB0aXRsZVxuICAgKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICAgKi87XG4gIF9wcm90by5saW5rID0gZnVuY3Rpb24gbGluayhocmVmLCB0aXRsZSwgdGV4dCkge1xuICAgIGhyZWYgPSBjbGVhblVybCh0aGlzLm9wdGlvbnMuc2FuaXRpemUsIHRoaXMub3B0aW9ucy5iYXNlVXJsLCBocmVmKTtcbiAgICBpZiAoaHJlZiA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHRleHQ7XG4gICAgfVxuICAgIHZhciBvdXQgPSAnPGEgaHJlZj1cIicgKyBocmVmICsgJ1wiJztcbiAgICBpZiAodGl0bGUpIHtcbiAgICAgIG91dCArPSAnIHRpdGxlPVwiJyArIHRpdGxlICsgJ1wiJztcbiAgICB9XG4gICAgb3V0ICs9ICc+JyArIHRleHQgKyAnPC9hPic7XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIC8qKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gaHJlZlxuICAgKiBAcGFyYW0ge3N0cmluZ30gdGl0bGVcbiAgICogQHBhcmFtIHtzdHJpbmd9IHRleHRcbiAgICovO1xuICBfcHJvdG8uaW1hZ2UgPSBmdW5jdGlvbiBpbWFnZShocmVmLCB0aXRsZSwgdGV4dCkge1xuICAgIGhyZWYgPSBjbGVhblVybCh0aGlzLm9wdGlvbnMuc2FuaXRpemUsIHRoaXMub3B0aW9ucy5iYXNlVXJsLCBocmVmKTtcbiAgICBpZiAoaHJlZiA9PT0gbnVsbCkge1xuICAgICAgcmV0dXJuIHRleHQ7XG4gICAgfVxuICAgIHZhciBvdXQgPSBcIjxpbWcgc3JjPVxcXCJcIiArIGhyZWYgKyBcIlxcXCIgYWx0PVxcXCJcIiArIHRleHQgKyBcIlxcXCJcIjtcbiAgICBpZiAodGl0bGUpIHtcbiAgICAgIG91dCArPSBcIiB0aXRsZT1cXFwiXCIgKyB0aXRsZSArIFwiXFxcIlwiO1xuICAgIH1cbiAgICBvdXQgKz0gdGhpcy5vcHRpb25zLnhodG1sID8gJy8+JyA6ICc+JztcbiAgICByZXR1cm4gb3V0O1xuICB9O1xuICBfcHJvdG8udGV4dCA9IGZ1bmN0aW9uIHRleHQoX3RleHQpIHtcbiAgICByZXR1cm4gX3RleHQ7XG4gIH07XG4gIHJldHVybiBSZW5kZXJlcjtcbn0oKTtcblxuLyoqXG4gKiBUZXh0UmVuZGVyZXJcbiAqIHJldHVybnMgb25seSB0aGUgdGV4dHVhbCBwYXJ0IG9mIHRoZSB0b2tlblxuICovXG52YXIgVGV4dFJlbmRlcmVyID0gLyojX19QVVJFX18qL2Z1bmN0aW9uICgpIHtcbiAgZnVuY3Rpb24gVGV4dFJlbmRlcmVyKCkge31cbiAgdmFyIF9wcm90byA9IFRleHRSZW5kZXJlci5wcm90b3R5cGU7XG4gIC8vIG5vIG5lZWQgZm9yIGJsb2NrIGxldmVsIHJlbmRlcmVyc1xuICBfcHJvdG8uc3Ryb25nID0gZnVuY3Rpb24gc3Ryb25nKHRleHQpIHtcbiAgICByZXR1cm4gdGV4dDtcbiAgfTtcbiAgX3Byb3RvLmVtID0gZnVuY3Rpb24gZW0odGV4dCkge1xuICAgIHJldHVybiB0ZXh0O1xuICB9O1xuICBfcHJvdG8uY29kZXNwYW4gPSBmdW5jdGlvbiBjb2Rlc3Bhbih0ZXh0KSB7XG4gICAgcmV0dXJuIHRleHQ7XG4gIH07XG4gIF9wcm90by5kZWwgPSBmdW5jdGlvbiBkZWwodGV4dCkge1xuICAgIHJldHVybiB0ZXh0O1xuICB9O1xuICBfcHJvdG8uaHRtbCA9IGZ1bmN0aW9uIGh0bWwodGV4dCkge1xuICAgIHJldHVybiB0ZXh0O1xuICB9O1xuICBfcHJvdG8udGV4dCA9IGZ1bmN0aW9uIHRleHQoX3RleHQpIHtcbiAgICByZXR1cm4gX3RleHQ7XG4gIH07XG4gIF9wcm90by5saW5rID0gZnVuY3Rpb24gbGluayhocmVmLCB0aXRsZSwgdGV4dCkge1xuICAgIHJldHVybiAnJyArIHRleHQ7XG4gIH07XG4gIF9wcm90by5pbWFnZSA9IGZ1bmN0aW9uIGltYWdlKGhyZWYsIHRpdGxlLCB0ZXh0KSB7XG4gICAgcmV0dXJuICcnICsgdGV4dDtcbiAgfTtcbiAgX3Byb3RvLmJyID0gZnVuY3Rpb24gYnIoKSB7XG4gICAgcmV0dXJuICcnO1xuICB9O1xuICByZXR1cm4gVGV4dFJlbmRlcmVyO1xufSgpO1xuXG4vKipcbiAqIFNsdWdnZXIgZ2VuZXJhdGVzIGhlYWRlciBpZFxuICovXG52YXIgU2x1Z2dlciA9IC8qI19fUFVSRV9fKi9mdW5jdGlvbiAoKSB7XG4gIGZ1bmN0aW9uIFNsdWdnZXIoKSB7XG4gICAgdGhpcy5zZWVuID0ge307XG4gIH1cblxuICAvKipcbiAgICogQHBhcmFtIHtzdHJpbmd9IHZhbHVlXG4gICAqL1xuICB2YXIgX3Byb3RvID0gU2x1Z2dlci5wcm90b3R5cGU7XG4gIF9wcm90by5zZXJpYWxpemUgPSBmdW5jdGlvbiBzZXJpYWxpemUodmFsdWUpIHtcbiAgICByZXR1cm4gdmFsdWUudG9Mb3dlckNhc2UoKS50cmltKClcbiAgICAvLyByZW1vdmUgaHRtbCB0YWdzXG4gICAgLnJlcGxhY2UoLzxbIVxcL2Etel0uKj8+L2lnLCAnJylcbiAgICAvLyByZW1vdmUgdW53YW50ZWQgY2hhcnNcbiAgICAucmVwbGFjZSgvW1xcdTIwMDAtXFx1MjA2RlxcdTJFMDAtXFx1MkU3RlxcXFwnIVwiIyQlJigpKissLi86Ozw9Pj9AW1xcXV5ge3x9fl0vZywgJycpLnJlcGxhY2UoL1xccy9nLCAnLScpO1xuICB9XG5cbiAgLyoqXG4gICAqIEZpbmRzIHRoZSBuZXh0IHNhZmUgKHVuaXF1ZSkgc2x1ZyB0byB1c2VcbiAgICogQHBhcmFtIHtzdHJpbmd9IG9yaWdpbmFsU2x1Z1xuICAgKiBAcGFyYW0ge2Jvb2xlYW59IGlzRHJ5UnVuXG4gICAqLztcbiAgX3Byb3RvLmdldE5leHRTYWZlU2x1ZyA9IGZ1bmN0aW9uIGdldE5leHRTYWZlU2x1ZyhvcmlnaW5hbFNsdWcsIGlzRHJ5UnVuKSB7XG4gICAgdmFyIHNsdWcgPSBvcmlnaW5hbFNsdWc7XG4gICAgdmFyIG9jY3VyZW5jZUFjY3VtdWxhdG9yID0gMDtcbiAgICBpZiAodGhpcy5zZWVuLmhhc093blByb3BlcnR5KHNsdWcpKSB7XG4gICAgICBvY2N1cmVuY2VBY2N1bXVsYXRvciA9IHRoaXMuc2VlbltvcmlnaW5hbFNsdWddO1xuICAgICAgZG8ge1xuICAgICAgICBvY2N1cmVuY2VBY2N1bXVsYXRvcisrO1xuICAgICAgICBzbHVnID0gb3JpZ2luYWxTbHVnICsgJy0nICsgb2NjdXJlbmNlQWNjdW11bGF0b3I7XG4gICAgICB9IHdoaWxlICh0aGlzLnNlZW4uaGFzT3duUHJvcGVydHkoc2x1ZykpO1xuICAgIH1cbiAgICBpZiAoIWlzRHJ5UnVuKSB7XG4gICAgICB0aGlzLnNlZW5bb3JpZ2luYWxTbHVnXSA9IG9jY3VyZW5jZUFjY3VtdWxhdG9yO1xuICAgICAgdGhpcy5zZWVuW3NsdWddID0gMDtcbiAgICB9XG4gICAgcmV0dXJuIHNsdWc7XG4gIH1cblxuICAvKipcbiAgICogQ29udmVydCBzdHJpbmcgdG8gdW5pcXVlIGlkXG4gICAqIEBwYXJhbSB7b2JqZWN0fSBbb3B0aW9uc11cbiAgICogQHBhcmFtIHtib29sZWFufSBbb3B0aW9ucy5kcnlydW5dIEdlbmVyYXRlcyB0aGUgbmV4dCB1bmlxdWUgc2x1ZyB3aXRob3V0XG4gICAqIHVwZGF0aW5nIHRoZSBpbnRlcm5hbCBhY2N1bXVsYXRvci5cbiAgICovO1xuICBfcHJvdG8uc2x1ZyA9IGZ1bmN0aW9uIHNsdWcodmFsdWUsIG9wdGlvbnMpIHtcbiAgICBpZiAob3B0aW9ucyA9PT0gdm9pZCAwKSB7XG4gICAgICBvcHRpb25zID0ge307XG4gICAgfVxuICAgIHZhciBzbHVnID0gdGhpcy5zZXJpYWxpemUodmFsdWUpO1xuICAgIHJldHVybiB0aGlzLmdldE5leHRTYWZlU2x1ZyhzbHVnLCBvcHRpb25zLmRyeXJ1bik7XG4gIH07XG4gIHJldHVybiBTbHVnZ2VyO1xufSgpO1xuXG4vKipcbiAqIFBhcnNpbmcgJiBDb21waWxpbmdcbiAqL1xudmFyIFBhcnNlciA9IC8qI19fUFVSRV9fKi9mdW5jdGlvbiAoKSB7XG4gIGZ1bmN0aW9uIFBhcnNlcihvcHRpb25zKSB7XG4gICAgdGhpcy5vcHRpb25zID0gb3B0aW9ucyB8fCBleHBvcnRzLmRlZmF1bHRzO1xuICAgIHRoaXMub3B0aW9ucy5yZW5kZXJlciA9IHRoaXMub3B0aW9ucy5yZW5kZXJlciB8fCBuZXcgUmVuZGVyZXIoKTtcbiAgICB0aGlzLnJlbmRlcmVyID0gdGhpcy5vcHRpb25zLnJlbmRlcmVyO1xuICAgIHRoaXMucmVuZGVyZXIub3B0aW9ucyA9IHRoaXMub3B0aW9ucztcbiAgICB0aGlzLnRleHRSZW5kZXJlciA9IG5ldyBUZXh0UmVuZGVyZXIoKTtcbiAgICB0aGlzLnNsdWdnZXIgPSBuZXcgU2x1Z2dlcigpO1xuICB9XG5cbiAgLyoqXG4gICAqIFN0YXRpYyBQYXJzZSBNZXRob2RcbiAgICovXG4gIFBhcnNlci5wYXJzZSA9IGZ1bmN0aW9uIHBhcnNlKHRva2Vucywgb3B0aW9ucykge1xuICAgIHZhciBwYXJzZXIgPSBuZXcgUGFyc2VyKG9wdGlvbnMpO1xuICAgIHJldHVybiBwYXJzZXIucGFyc2UodG9rZW5zKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBTdGF0aWMgUGFyc2UgSW5saW5lIE1ldGhvZFxuICAgKi87XG4gIFBhcnNlci5wYXJzZUlubGluZSA9IGZ1bmN0aW9uIHBhcnNlSW5saW5lKHRva2Vucywgb3B0aW9ucykge1xuICAgIHZhciBwYXJzZXIgPSBuZXcgUGFyc2VyKG9wdGlvbnMpO1xuICAgIHJldHVybiBwYXJzZXIucGFyc2VJbmxpbmUodG9rZW5zKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBQYXJzZSBMb29wXG4gICAqLztcbiAgdmFyIF9wcm90byA9IFBhcnNlci5wcm90b3R5cGU7XG4gIF9wcm90by5wYXJzZSA9IGZ1bmN0aW9uIHBhcnNlKHRva2VucywgdG9wKSB7XG4gICAgaWYgKHRvcCA9PT0gdm9pZCAwKSB7XG4gICAgICB0b3AgPSB0cnVlO1xuICAgIH1cbiAgICB2YXIgb3V0ID0gJycsXG4gICAgICBpLFxuICAgICAgaixcbiAgICAgIGssXG4gICAgICBsMixcbiAgICAgIGwzLFxuICAgICAgcm93LFxuICAgICAgY2VsbCxcbiAgICAgIGhlYWRlcixcbiAgICAgIGJvZHksXG4gICAgICB0b2tlbixcbiAgICAgIG9yZGVyZWQsXG4gICAgICBzdGFydCxcbiAgICAgIGxvb3NlLFxuICAgICAgaXRlbUJvZHksXG4gICAgICBpdGVtLFxuICAgICAgY2hlY2tlZCxcbiAgICAgIHRhc2ssXG4gICAgICBjaGVja2JveCxcbiAgICAgIHJldDtcbiAgICB2YXIgbCA9IHRva2Vucy5sZW5ndGg7XG4gICAgZm9yIChpID0gMDsgaSA8IGw7IGkrKykge1xuICAgICAgdG9rZW4gPSB0b2tlbnNbaV07XG5cbiAgICAgIC8vIFJ1biBhbnkgcmVuZGVyZXIgZXh0ZW5zaW9uc1xuICAgICAgaWYgKHRoaXMub3B0aW9ucy5leHRlbnNpb25zICYmIHRoaXMub3B0aW9ucy5leHRlbnNpb25zLnJlbmRlcmVycyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5yZW5kZXJlcnNbdG9rZW4udHlwZV0pIHtcbiAgICAgICAgcmV0ID0gdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMucmVuZGVyZXJzW3Rva2VuLnR5cGVdLmNhbGwoe1xuICAgICAgICAgIHBhcnNlcjogdGhpc1xuICAgICAgICB9LCB0b2tlbik7XG4gICAgICAgIGlmIChyZXQgIT09IGZhbHNlIHx8ICFbJ3NwYWNlJywgJ2hyJywgJ2hlYWRpbmcnLCAnY29kZScsICd0YWJsZScsICdibG9ja3F1b3RlJywgJ2xpc3QnLCAnaHRtbCcsICdwYXJhZ3JhcGgnLCAndGV4dCddLmluY2x1ZGVzKHRva2VuLnR5cGUpKSB7XG4gICAgICAgICAgb3V0ICs9IHJldCB8fCAnJztcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgc3dpdGNoICh0b2tlbi50eXBlKSB7XG4gICAgICAgIGNhc2UgJ3NwYWNlJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2hyJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5ocigpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdoZWFkaW5nJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5oZWFkaW5nKHRoaXMucGFyc2VJbmxpbmUodG9rZW4udG9rZW5zKSwgdG9rZW4uZGVwdGgsIHVuZXNjYXBlKHRoaXMucGFyc2VJbmxpbmUodG9rZW4udG9rZW5zLCB0aGlzLnRleHRSZW5kZXJlcikpLCB0aGlzLnNsdWdnZXIpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdjb2RlJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5jb2RlKHRva2VuLnRleHQsIHRva2VuLmxhbmcsIHRva2VuLmVzY2FwZWQpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICd0YWJsZSc6XG4gICAgICAgICAge1xuICAgICAgICAgICAgaGVhZGVyID0gJyc7XG5cbiAgICAgICAgICAgIC8vIGhlYWRlclxuICAgICAgICAgICAgY2VsbCA9ICcnO1xuICAgICAgICAgICAgbDIgPSB0b2tlbi5oZWFkZXIubGVuZ3RoO1xuICAgICAgICAgICAgZm9yIChqID0gMDsgaiA8IGwyOyBqKyspIHtcbiAgICAgICAgICAgICAgY2VsbCArPSB0aGlzLnJlbmRlcmVyLnRhYmxlY2VsbCh0aGlzLnBhcnNlSW5saW5lKHRva2VuLmhlYWRlcltqXS50b2tlbnMpLCB7XG4gICAgICAgICAgICAgICAgaGVhZGVyOiB0cnVlLFxuICAgICAgICAgICAgICAgIGFsaWduOiB0b2tlbi5hbGlnbltqXVxuICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGhlYWRlciArPSB0aGlzLnJlbmRlcmVyLnRhYmxlcm93KGNlbGwpO1xuICAgICAgICAgICAgYm9keSA9ICcnO1xuICAgICAgICAgICAgbDIgPSB0b2tlbi5yb3dzLmxlbmd0aDtcbiAgICAgICAgICAgIGZvciAoaiA9IDA7IGogPCBsMjsgaisrKSB7XG4gICAgICAgICAgICAgIHJvdyA9IHRva2VuLnJvd3Nbal07XG4gICAgICAgICAgICAgIGNlbGwgPSAnJztcbiAgICAgICAgICAgICAgbDMgPSByb3cubGVuZ3RoO1xuICAgICAgICAgICAgICBmb3IgKGsgPSAwOyBrIDwgbDM7IGsrKykge1xuICAgICAgICAgICAgICAgIGNlbGwgKz0gdGhpcy5yZW5kZXJlci50YWJsZWNlbGwodGhpcy5wYXJzZUlubGluZShyb3dba10udG9rZW5zKSwge1xuICAgICAgICAgICAgICAgICAgaGVhZGVyOiBmYWxzZSxcbiAgICAgICAgICAgICAgICAgIGFsaWduOiB0b2tlbi5hbGlnbltrXVxuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIGJvZHkgKz0gdGhpcy5yZW5kZXJlci50YWJsZXJvdyhjZWxsKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCArPSB0aGlzLnJlbmRlcmVyLnRhYmxlKGhlYWRlciwgYm9keSk7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2Jsb2NrcXVvdGUnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIGJvZHkgPSB0aGlzLnBhcnNlKHRva2VuLnRva2Vucyk7XG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5ibG9ja3F1b3RlKGJvZHkpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdsaXN0JzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvcmRlcmVkID0gdG9rZW4ub3JkZXJlZDtcbiAgICAgICAgICAgIHN0YXJ0ID0gdG9rZW4uc3RhcnQ7XG4gICAgICAgICAgICBsb29zZSA9IHRva2VuLmxvb3NlO1xuICAgICAgICAgICAgbDIgPSB0b2tlbi5pdGVtcy5sZW5ndGg7XG4gICAgICAgICAgICBib2R5ID0gJyc7XG4gICAgICAgICAgICBmb3IgKGogPSAwOyBqIDwgbDI7IGorKykge1xuICAgICAgICAgICAgICBpdGVtID0gdG9rZW4uaXRlbXNbal07XG4gICAgICAgICAgICAgIGNoZWNrZWQgPSBpdGVtLmNoZWNrZWQ7XG4gICAgICAgICAgICAgIHRhc2sgPSBpdGVtLnRhc2s7XG4gICAgICAgICAgICAgIGl0ZW1Cb2R5ID0gJyc7XG4gICAgICAgICAgICAgIGlmIChpdGVtLnRhc2spIHtcbiAgICAgICAgICAgICAgICBjaGVja2JveCA9IHRoaXMucmVuZGVyZXIuY2hlY2tib3goY2hlY2tlZCk7XG4gICAgICAgICAgICAgICAgaWYgKGxvb3NlKSB7XG4gICAgICAgICAgICAgICAgICBpZiAoaXRlbS50b2tlbnMubGVuZ3RoID4gMCAmJiBpdGVtLnRva2Vuc1swXS50eXBlID09PSAncGFyYWdyYXBoJykge1xuICAgICAgICAgICAgICAgICAgICBpdGVtLnRva2Vuc1swXS50ZXh0ID0gY2hlY2tib3ggKyAnICcgKyBpdGVtLnRva2Vuc1swXS50ZXh0O1xuICAgICAgICAgICAgICAgICAgICBpZiAoaXRlbS50b2tlbnNbMF0udG9rZW5zICYmIGl0ZW0udG9rZW5zWzBdLnRva2Vucy5sZW5ndGggPiAwICYmIGl0ZW0udG9rZW5zWzBdLnRva2Vuc1swXS50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICAgICAgICAgICAgICBpdGVtLnRva2Vuc1swXS50b2tlbnNbMF0udGV4dCA9IGNoZWNrYm94ICsgJyAnICsgaXRlbS50b2tlbnNbMF0udG9rZW5zWzBdLnRleHQ7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgICAgICAgIGl0ZW0udG9rZW5zLnVuc2hpZnQoe1xuICAgICAgICAgICAgICAgICAgICAgIHR5cGU6ICd0ZXh0JyxcbiAgICAgICAgICAgICAgICAgICAgICB0ZXh0OiBjaGVja2JveFxuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgICAgaXRlbUJvZHkgKz0gY2hlY2tib3g7XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIGl0ZW1Cb2R5ICs9IHRoaXMucGFyc2UoaXRlbS50b2tlbnMsIGxvb3NlKTtcbiAgICAgICAgICAgICAgYm9keSArPSB0aGlzLnJlbmRlcmVyLmxpc3RpdGVtKGl0ZW1Cb2R5LCB0YXNrLCBjaGVja2VkKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCArPSB0aGlzLnJlbmRlcmVyLmxpc3QoYm9keSwgb3JkZXJlZCwgc3RhcnQpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdodG1sJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICAvLyBUT0RPIHBhcnNlIGlubGluZSBjb250ZW50IGlmIHBhcmFtZXRlciBtYXJrZG93bj0xXG4gICAgICAgICAgICBvdXQgKz0gdGhpcy5yZW5kZXJlci5odG1sKHRva2VuLnRleHQpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdwYXJhZ3JhcGgnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIG91dCArPSB0aGlzLnJlbmRlcmVyLnBhcmFncmFwaCh0aGlzLnBhcnNlSW5saW5lKHRva2VuLnRva2VucykpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICd0ZXh0JzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBib2R5ID0gdG9rZW4udG9rZW5zID8gdGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMpIDogdG9rZW4udGV4dDtcbiAgICAgICAgICAgIHdoaWxlIChpICsgMSA8IGwgJiYgdG9rZW5zW2kgKyAxXS50eXBlID09PSAndGV4dCcpIHtcbiAgICAgICAgICAgICAgdG9rZW4gPSB0b2tlbnNbKytpXTtcbiAgICAgICAgICAgICAgYm9keSArPSAnXFxuJyArICh0b2tlbi50b2tlbnMgPyB0aGlzLnBhcnNlSW5saW5lKHRva2VuLnRva2VucykgOiB0b2tlbi50ZXh0KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCArPSB0b3AgPyB0aGlzLnJlbmRlcmVyLnBhcmFncmFwaChib2R5KSA6IGJvZHk7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgIGRlZmF1bHQ6XG4gICAgICAgICAge1xuICAgICAgICAgICAgdmFyIGVyck1zZyA9ICdUb2tlbiB3aXRoIFwiJyArIHRva2VuLnR5cGUgKyAnXCIgdHlwZSB3YXMgbm90IGZvdW5kLic7XG4gICAgICAgICAgICBpZiAodGhpcy5vcHRpb25zLnNpbGVudCkge1xuICAgICAgICAgICAgICBjb25zb2xlLmVycm9yKGVyck1zZyk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcihlcnJNc2cpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIC8qKlxuICAgKiBQYXJzZSBJbmxpbmUgVG9rZW5zXG4gICAqLztcbiAgX3Byb3RvLnBhcnNlSW5saW5lID0gZnVuY3Rpb24gcGFyc2VJbmxpbmUodG9rZW5zLCByZW5kZXJlcikge1xuICAgIHJlbmRlcmVyID0gcmVuZGVyZXIgfHwgdGhpcy5yZW5kZXJlcjtcbiAgICB2YXIgb3V0ID0gJycsXG4gICAgICBpLFxuICAgICAgdG9rZW4sXG4gICAgICByZXQ7XG4gICAgdmFyIGwgPSB0b2tlbnMubGVuZ3RoO1xuICAgIGZvciAoaSA9IDA7IGkgPCBsOyBpKyspIHtcbiAgICAgIHRva2VuID0gdG9rZW5zW2ldO1xuXG4gICAgICAvLyBSdW4gYW55IHJlbmRlcmVyIGV4dGVuc2lvbnNcbiAgICAgIGlmICh0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucyAmJiB0aGlzLm9wdGlvbnMuZXh0ZW5zaW9ucy5yZW5kZXJlcnMgJiYgdGhpcy5vcHRpb25zLmV4dGVuc2lvbnMucmVuZGVyZXJzW3Rva2VuLnR5cGVdKSB7XG4gICAgICAgIHJldCA9IHRoaXMub3B0aW9ucy5leHRlbnNpb25zLnJlbmRlcmVyc1t0b2tlbi50eXBlXS5jYWxsKHtcbiAgICAgICAgICBwYXJzZXI6IHRoaXNcbiAgICAgICAgfSwgdG9rZW4pO1xuICAgICAgICBpZiAocmV0ICE9PSBmYWxzZSB8fCAhWydlc2NhcGUnLCAnaHRtbCcsICdsaW5rJywgJ2ltYWdlJywgJ3N0cm9uZycsICdlbScsICdjb2Rlc3BhbicsICdicicsICdkZWwnLCAndGV4dCddLmluY2x1ZGVzKHRva2VuLnR5cGUpKSB7XG4gICAgICAgICAgb3V0ICs9IHJldCB8fCAnJztcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgc3dpdGNoICh0b2tlbi50eXBlKSB7XG4gICAgICAgIGNhc2UgJ2VzY2FwZSc6XG4gICAgICAgICAge1xuICAgICAgICAgICAgb3V0ICs9IHJlbmRlcmVyLnRleHQodG9rZW4udGV4dCk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2h0bWwnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIG91dCArPSByZW5kZXJlci5odG1sKHRva2VuLnRleHQpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdsaW5rJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIubGluayh0b2tlbi5ocmVmLCB0b2tlbi50aXRsZSwgdGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMsIHJlbmRlcmVyKSk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2ltYWdlJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuaW1hZ2UodG9rZW4uaHJlZiwgdG9rZW4udGl0bGUsIHRva2VuLnRleHQpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICdzdHJvbmcnOlxuICAgICAgICAgIHtcbiAgICAgICAgICAgIG91dCArPSByZW5kZXJlci5zdHJvbmcodGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMsIHJlbmRlcmVyKSk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2VtJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuZW0odGhpcy5wYXJzZUlubGluZSh0b2tlbi50b2tlbnMsIHJlbmRlcmVyKSk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2NvZGVzcGFuJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuY29kZXNwYW4odG9rZW4udGV4dCk7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIGNhc2UgJ2JyJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuYnIoKTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgY2FzZSAnZGVsJzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIuZGVsKHRoaXMucGFyc2VJbmxpbmUodG9rZW4udG9rZW5zLCByZW5kZXJlcikpO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICBjYXNlICd0ZXh0JzpcbiAgICAgICAgICB7XG4gICAgICAgICAgICBvdXQgKz0gcmVuZGVyZXIudGV4dCh0b2tlbi50ZXh0KTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICB7XG4gICAgICAgICAgICB2YXIgZXJyTXNnID0gJ1Rva2VuIHdpdGggXCInICsgdG9rZW4udHlwZSArICdcIiB0eXBlIHdhcyBub3QgZm91bmQuJztcbiAgICAgICAgICAgIGlmICh0aGlzLm9wdGlvbnMuc2lsZW50KSB7XG4gICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoZXJyTXNnKTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGVyck1zZyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gb3V0O1xuICB9O1xuICByZXR1cm4gUGFyc2VyO1xufSgpO1xuXG52YXIgSG9va3MgPSAvKiNfX1BVUkVfXyovZnVuY3Rpb24gKCkge1xuICBmdW5jdGlvbiBIb29rcyhvcHRpb25zKSB7XG4gICAgdGhpcy5vcHRpb25zID0gb3B0aW9ucyB8fCBleHBvcnRzLmRlZmF1bHRzO1xuICB9XG4gIHZhciBfcHJvdG8gPSBIb29rcy5wcm90b3R5cGU7XG4gIC8qKlxuICAgKiBQcm9jZXNzIG1hcmtkb3duIGJlZm9yZSBtYXJrZWRcbiAgICovXG4gIF9wcm90by5wcmVwcm9jZXNzID0gZnVuY3Rpb24gcHJlcHJvY2VzcyhtYXJrZG93bikge1xuICAgIHJldHVybiBtYXJrZG93bjtcbiAgfVxuXG4gIC8qKlxuICAgKiBQcm9jZXNzIEhUTUwgYWZ0ZXIgbWFya2VkIGlzIGZpbmlzaGVkXG4gICAqLztcbiAgX3Byb3RvLnBvc3Rwcm9jZXNzID0gZnVuY3Rpb24gcG9zdHByb2Nlc3MoaHRtbCkge1xuICAgIHJldHVybiBodG1sO1xuICB9O1xuICByZXR1cm4gSG9va3M7XG59KCk7XG5Ib29rcy5wYXNzVGhyb3VnaEhvb2tzID0gbmV3IFNldChbJ3ByZXByb2Nlc3MnLCAncG9zdHByb2Nlc3MnXSk7XG5cbmZ1bmN0aW9uIG9uRXJyb3Ioc2lsZW50LCBhc3luYywgY2FsbGJhY2spIHtcbiAgcmV0dXJuIGZ1bmN0aW9uIChlKSB7XG4gICAgZS5tZXNzYWdlICs9ICdcXG5QbGVhc2UgcmVwb3J0IHRoaXMgdG8gaHR0cHM6Ly9naXRodWIuY29tL21hcmtlZGpzL21hcmtlZC4nO1xuICAgIGlmIChzaWxlbnQpIHtcbiAgICAgIHZhciBtc2cgPSAnPHA+QW4gZXJyb3Igb2NjdXJyZWQ6PC9wPjxwcmU+JyArIGVzY2FwZShlLm1lc3NhZ2UgKyAnJywgdHJ1ZSkgKyAnPC9wcmU+JztcbiAgICAgIGlmIChhc3luYykge1xuICAgICAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKG1zZyk7XG4gICAgICB9XG4gICAgICBpZiAoY2FsbGJhY2spIHtcbiAgICAgICAgY2FsbGJhY2sobnVsbCwgbXNnKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgcmV0dXJuIG1zZztcbiAgICB9XG4gICAgaWYgKGFzeW5jKSB7XG4gICAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QoZSk7XG4gICAgfVxuICAgIGlmIChjYWxsYmFjaykge1xuICAgICAgY2FsbGJhY2soZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRocm93IGU7XG4gIH07XG59XG5mdW5jdGlvbiBwYXJzZU1hcmtkb3duKGxleGVyLCBwYXJzZXIpIHtcbiAgcmV0dXJuIGZ1bmN0aW9uIChzcmMsIG9wdCwgY2FsbGJhY2spIHtcbiAgICBpZiAodHlwZW9mIG9wdCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgY2FsbGJhY2sgPSBvcHQ7XG4gICAgICBvcHQgPSBudWxsO1xuICAgIH1cbiAgICB2YXIgb3JpZ09wdCA9IF9leHRlbmRzKHt9LCBvcHQpO1xuICAgIG9wdCA9IF9leHRlbmRzKHt9LCBtYXJrZWQuZGVmYXVsdHMsIG9yaWdPcHQpO1xuICAgIHZhciB0aHJvd0Vycm9yID0gb25FcnJvcihvcHQuc2lsZW50LCBvcHQuYXN5bmMsIGNhbGxiYWNrKTtcblxuICAgIC8vIHRocm93IGVycm9yIGluIGNhc2Ugb2Ygbm9uIHN0cmluZyBpbnB1dFxuICAgIGlmICh0eXBlb2Ygc3JjID09PSAndW5kZWZpbmVkJyB8fCBzcmMgPT09IG51bGwpIHtcbiAgICAgIHJldHVybiB0aHJvd0Vycm9yKG5ldyBFcnJvcignbWFya2VkKCk6IGlucHV0IHBhcmFtZXRlciBpcyB1bmRlZmluZWQgb3IgbnVsbCcpKTtcbiAgICB9XG4gICAgaWYgKHR5cGVvZiBzcmMgIT09ICdzdHJpbmcnKSB7XG4gICAgICByZXR1cm4gdGhyb3dFcnJvcihuZXcgRXJyb3IoJ21hcmtlZCgpOiBpbnB1dCBwYXJhbWV0ZXIgaXMgb2YgdHlwZSAnICsgT2JqZWN0LnByb3RvdHlwZS50b1N0cmluZy5jYWxsKHNyYykgKyAnLCBzdHJpbmcgZXhwZWN0ZWQnKSk7XG4gICAgfVxuICAgIGNoZWNrU2FuaXRpemVEZXByZWNhdGlvbihvcHQpO1xuICAgIGlmIChvcHQuaG9va3MpIHtcbiAgICAgIG9wdC5ob29rcy5vcHRpb25zID0gb3B0O1xuICAgIH1cbiAgICBpZiAoY2FsbGJhY2spIHtcbiAgICAgIHZhciBoaWdobGlnaHQgPSBvcHQuaGlnaGxpZ2h0O1xuICAgICAgdmFyIHRva2VucztcbiAgICAgIHRyeSB7XG4gICAgICAgIGlmIChvcHQuaG9va3MpIHtcbiAgICAgICAgICBzcmMgPSBvcHQuaG9va3MucHJlcHJvY2VzcyhzcmMpO1xuICAgICAgICB9XG4gICAgICAgIHRva2VucyA9IGxleGVyKHNyYywgb3B0KTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgcmV0dXJuIHRocm93RXJyb3IoZSk7XG4gICAgICB9XG4gICAgICB2YXIgZG9uZSA9IGZ1bmN0aW9uIGRvbmUoZXJyKSB7XG4gICAgICAgIHZhciBvdXQ7XG4gICAgICAgIGlmICghZXJyKSB7XG4gICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGlmIChvcHQud2Fsa1Rva2Vucykge1xuICAgICAgICAgICAgICBtYXJrZWQud2Fsa1Rva2Vucyh0b2tlbnMsIG9wdC53YWxrVG9rZW5zKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG91dCA9IHBhcnNlcih0b2tlbnMsIG9wdCk7XG4gICAgICAgICAgICBpZiAob3B0Lmhvb2tzKSB7XG4gICAgICAgICAgICAgIG91dCA9IG9wdC5ob29rcy5wb3N0cHJvY2VzcyhvdXQpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgIGVyciA9IGU7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIG9wdC5oaWdobGlnaHQgPSBoaWdobGlnaHQ7XG4gICAgICAgIHJldHVybiBlcnIgPyB0aHJvd0Vycm9yKGVycikgOiBjYWxsYmFjayhudWxsLCBvdXQpO1xuICAgICAgfTtcbiAgICAgIGlmICghaGlnaGxpZ2h0IHx8IGhpZ2hsaWdodC5sZW5ndGggPCAzKSB7XG4gICAgICAgIHJldHVybiBkb25lKCk7XG4gICAgICB9XG4gICAgICBkZWxldGUgb3B0LmhpZ2hsaWdodDtcbiAgICAgIGlmICghdG9rZW5zLmxlbmd0aCkgcmV0dXJuIGRvbmUoKTtcbiAgICAgIHZhciBwZW5kaW5nID0gMDtcbiAgICAgIG1hcmtlZC53YWxrVG9rZW5zKHRva2VucywgZnVuY3Rpb24gKHRva2VuKSB7XG4gICAgICAgIGlmICh0b2tlbi50eXBlID09PSAnY29kZScpIHtcbiAgICAgICAgICBwZW5kaW5nKys7XG4gICAgICAgICAgc2V0VGltZW91dChmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICBoaWdobGlnaHQodG9rZW4udGV4dCwgdG9rZW4ubGFuZywgZnVuY3Rpb24gKGVyciwgY29kZSkge1xuICAgICAgICAgICAgICBpZiAoZXJyKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIGRvbmUoZXJyKTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBpZiAoY29kZSAhPSBudWxsICYmIGNvZGUgIT09IHRva2VuLnRleHQpIHtcbiAgICAgICAgICAgICAgICB0b2tlbi50ZXh0ID0gY29kZTtcbiAgICAgICAgICAgICAgICB0b2tlbi5lc2NhcGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICBwZW5kaW5nLS07XG4gICAgICAgICAgICAgIGlmIChwZW5kaW5nID09PSAwKSB7XG4gICAgICAgICAgICAgICAgZG9uZSgpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICB9LCAwKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgICBpZiAocGVuZGluZyA9PT0gMCkge1xuICAgICAgICBkb25lKCk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChvcHQuYXN5bmMpIHtcbiAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUob3B0Lmhvb2tzID8gb3B0Lmhvb2tzLnByZXByb2Nlc3Moc3JjKSA6IHNyYykudGhlbihmdW5jdGlvbiAoc3JjKSB7XG4gICAgICAgIHJldHVybiBsZXhlcihzcmMsIG9wdCk7XG4gICAgICB9KS50aGVuKGZ1bmN0aW9uICh0b2tlbnMpIHtcbiAgICAgICAgcmV0dXJuIG9wdC53YWxrVG9rZW5zID8gUHJvbWlzZS5hbGwobWFya2VkLndhbGtUb2tlbnModG9rZW5zLCBvcHQud2Fsa1Rva2VucykpLnRoZW4oZnVuY3Rpb24gKCkge1xuICAgICAgICAgIHJldHVybiB0b2tlbnM7XG4gICAgICAgIH0pIDogdG9rZW5zO1xuICAgICAgfSkudGhlbihmdW5jdGlvbiAodG9rZW5zKSB7XG4gICAgICAgIHJldHVybiBwYXJzZXIodG9rZW5zLCBvcHQpO1xuICAgICAgfSkudGhlbihmdW5jdGlvbiAoaHRtbCkge1xuICAgICAgICByZXR1cm4gb3B0Lmhvb2tzID8gb3B0Lmhvb2tzLnBvc3Rwcm9jZXNzKGh0bWwpIDogaHRtbDtcbiAgICAgIH0pW1wiY2F0Y2hcIl0odGhyb3dFcnJvcik7XG4gICAgfVxuICAgIHRyeSB7XG4gICAgICBpZiAob3B0Lmhvb2tzKSB7XG4gICAgICAgIHNyYyA9IG9wdC5ob29rcy5wcmVwcm9jZXNzKHNyYyk7XG4gICAgICB9XG4gICAgICB2YXIgX3Rva2VucyA9IGxleGVyKHNyYywgb3B0KTtcbiAgICAgIGlmIChvcHQud2Fsa1Rva2Vucykge1xuICAgICAgICBtYXJrZWQud2Fsa1Rva2VucyhfdG9rZW5zLCBvcHQud2Fsa1Rva2Vucyk7XG4gICAgICB9XG4gICAgICB2YXIgaHRtbCA9IHBhcnNlcihfdG9rZW5zLCBvcHQpO1xuICAgICAgaWYgKG9wdC5ob29rcykge1xuICAgICAgICBodG1sID0gb3B0Lmhvb2tzLnBvc3Rwcm9jZXNzKGh0bWwpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIGh0bWw7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgcmV0dXJuIHRocm93RXJyb3IoZSk7XG4gICAgfVxuICB9O1xufVxuXG4vKipcbiAqIE1hcmtlZFxuICovXG5mdW5jdGlvbiBtYXJrZWQoc3JjLCBvcHQsIGNhbGxiYWNrKSB7XG4gIHJldHVybiBwYXJzZU1hcmtkb3duKExleGVyLmxleCwgUGFyc2VyLnBhcnNlKShzcmMsIG9wdCwgY2FsbGJhY2spO1xufVxuXG4vKipcbiAqIE9wdGlvbnNcbiAqL1xuXG5tYXJrZWQub3B0aW9ucyA9IG1hcmtlZC5zZXRPcHRpb25zID0gZnVuY3Rpb24gKG9wdCkge1xuICBtYXJrZWQuZGVmYXVsdHMgPSBfZXh0ZW5kcyh7fSwgbWFya2VkLmRlZmF1bHRzLCBvcHQpO1xuICBjaGFuZ2VEZWZhdWx0cyhtYXJrZWQuZGVmYXVsdHMpO1xuICByZXR1cm4gbWFya2VkO1xufTtcbm1hcmtlZC5nZXREZWZhdWx0cyA9IGdldERlZmF1bHRzO1xubWFya2VkLmRlZmF1bHRzID0gZXhwb3J0cy5kZWZhdWx0cztcblxuLyoqXG4gKiBVc2UgRXh0ZW5zaW9uXG4gKi9cblxubWFya2VkLnVzZSA9IGZ1bmN0aW9uICgpIHtcbiAgdmFyIGV4dGVuc2lvbnMgPSBtYXJrZWQuZGVmYXVsdHMuZXh0ZW5zaW9ucyB8fCB7XG4gICAgcmVuZGVyZXJzOiB7fSxcbiAgICBjaGlsZFRva2Vuczoge31cbiAgfTtcbiAgZm9yICh2YXIgX2xlbiA9IGFyZ3VtZW50cy5sZW5ndGgsIGFyZ3MgPSBuZXcgQXJyYXkoX2xlbiksIF9rZXkgPSAwOyBfa2V5IDwgX2xlbjsgX2tleSsrKSB7XG4gICAgYXJnc1tfa2V5XSA9IGFyZ3VtZW50c1tfa2V5XTtcbiAgfVxuICBhcmdzLmZvckVhY2goZnVuY3Rpb24gKHBhY2spIHtcbiAgICAvLyBjb3B5IG9wdGlvbnMgdG8gbmV3IG9iamVjdFxuICAgIHZhciBvcHRzID0gX2V4dGVuZHMoe30sIHBhY2spO1xuXG4gICAgLy8gc2V0IGFzeW5jIHRvIHRydWUgaWYgaXQgd2FzIHNldCB0byB0cnVlIGJlZm9yZVxuICAgIG9wdHMuYXN5bmMgPSBtYXJrZWQuZGVmYXVsdHMuYXN5bmMgfHwgb3B0cy5hc3luYyB8fCBmYWxzZTtcblxuICAgIC8vID09LS0gUGFyc2UgXCJhZGRvblwiIGV4dGVuc2lvbnMgLS09PSAvL1xuICAgIGlmIChwYWNrLmV4dGVuc2lvbnMpIHtcbiAgICAgIHBhY2suZXh0ZW5zaW9ucy5mb3JFYWNoKGZ1bmN0aW9uIChleHQpIHtcbiAgICAgICAgaWYgKCFleHQubmFtZSkge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcignZXh0ZW5zaW9uIG5hbWUgcmVxdWlyZWQnKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoZXh0LnJlbmRlcmVyKSB7XG4gICAgICAgICAgLy8gUmVuZGVyZXIgZXh0ZW5zaW9uc1xuICAgICAgICAgIHZhciBwcmV2UmVuZGVyZXIgPSBleHRlbnNpb25zLnJlbmRlcmVyc1tleHQubmFtZV07XG4gICAgICAgICAgaWYgKHByZXZSZW5kZXJlcikge1xuICAgICAgICAgICAgLy8gUmVwbGFjZSBleHRlbnNpb24gd2l0aCBmdW5jIHRvIHJ1biBuZXcgZXh0ZW5zaW9uIGJ1dCBmYWxsIGJhY2sgaWYgZmFsc2VcbiAgICAgICAgICAgIGV4dGVuc2lvbnMucmVuZGVyZXJzW2V4dC5uYW1lXSA9IGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgICAgZm9yICh2YXIgX2xlbjIgPSBhcmd1bWVudHMubGVuZ3RoLCBhcmdzID0gbmV3IEFycmF5KF9sZW4yKSwgX2tleTIgPSAwOyBfa2V5MiA8IF9sZW4yOyBfa2V5MisrKSB7XG4gICAgICAgICAgICAgICAgYXJnc1tfa2V5Ml0gPSBhcmd1bWVudHNbX2tleTJdO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHZhciByZXQgPSBleHQucmVuZGVyZXIuYXBwbHkodGhpcywgYXJncyk7XG4gICAgICAgICAgICAgIGlmIChyZXQgPT09IGZhbHNlKSB7XG4gICAgICAgICAgICAgICAgcmV0ID0gcHJldlJlbmRlcmVyLmFwcGx5KHRoaXMsIGFyZ3MpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHJldHVybiByZXQ7XG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBleHRlbnNpb25zLnJlbmRlcmVyc1tleHQubmFtZV0gPSBleHQucmVuZGVyZXI7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChleHQudG9rZW5pemVyKSB7XG4gICAgICAgICAgLy8gVG9rZW5pemVyIEV4dGVuc2lvbnNcbiAgICAgICAgICBpZiAoIWV4dC5sZXZlbCB8fCBleHQubGV2ZWwgIT09ICdibG9jaycgJiYgZXh0LmxldmVsICE9PSAnaW5saW5lJykge1xuICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFwiZXh0ZW5zaW9uIGxldmVsIG11c3QgYmUgJ2Jsb2NrJyBvciAnaW5saW5lJ1wiKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKGV4dGVuc2lvbnNbZXh0LmxldmVsXSkge1xuICAgICAgICAgICAgZXh0ZW5zaW9uc1tleHQubGV2ZWxdLnVuc2hpZnQoZXh0LnRva2VuaXplcik7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGV4dGVuc2lvbnNbZXh0LmxldmVsXSA9IFtleHQudG9rZW5pemVyXTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKGV4dC5zdGFydCkge1xuICAgICAgICAgICAgLy8gRnVuY3Rpb24gdG8gY2hlY2sgZm9yIHN0YXJ0IG9mIHRva2VuXG4gICAgICAgICAgICBpZiAoZXh0LmxldmVsID09PSAnYmxvY2snKSB7XG4gICAgICAgICAgICAgIGlmIChleHRlbnNpb25zLnN0YXJ0QmxvY2spIHtcbiAgICAgICAgICAgICAgICBleHRlbnNpb25zLnN0YXJ0QmxvY2sucHVzaChleHQuc3RhcnQpO1xuICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIGV4dGVuc2lvbnMuc3RhcnRCbG9jayA9IFtleHQuc3RhcnRdO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9IGVsc2UgaWYgKGV4dC5sZXZlbCA9PT0gJ2lubGluZScpIHtcbiAgICAgICAgICAgICAgaWYgKGV4dGVuc2lvbnMuc3RhcnRJbmxpbmUpIHtcbiAgICAgICAgICAgICAgICBleHRlbnNpb25zLnN0YXJ0SW5saW5lLnB1c2goZXh0LnN0YXJ0KTtcbiAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICBleHRlbnNpb25zLnN0YXJ0SW5saW5lID0gW2V4dC5zdGFydF07XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKGV4dC5jaGlsZFRva2Vucykge1xuICAgICAgICAgIC8vIENoaWxkIHRva2VucyB0byBiZSB2aXNpdGVkIGJ5IHdhbGtUb2tlbnNcbiAgICAgICAgICBleHRlbnNpb25zLmNoaWxkVG9rZW5zW2V4dC5uYW1lXSA9IGV4dC5jaGlsZFRva2VucztcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgICBvcHRzLmV4dGVuc2lvbnMgPSBleHRlbnNpb25zO1xuICAgIH1cblxuICAgIC8vID09LS0gUGFyc2UgXCJvdmVyd3JpdGVcIiBleHRlbnNpb25zIC0tPT0gLy9cbiAgICBpZiAocGFjay5yZW5kZXJlcikge1xuICAgICAgKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgdmFyIHJlbmRlcmVyID0gbWFya2VkLmRlZmF1bHRzLnJlbmRlcmVyIHx8IG5ldyBSZW5kZXJlcigpO1xuICAgICAgICB2YXIgX2xvb3AgPSBmdW5jdGlvbiBfbG9vcChwcm9wKSB7XG4gICAgICAgICAgdmFyIHByZXZSZW5kZXJlciA9IHJlbmRlcmVyW3Byb3BdO1xuICAgICAgICAgIC8vIFJlcGxhY2UgcmVuZGVyZXIgd2l0aCBmdW5jIHRvIHJ1biBleHRlbnNpb24sIGJ1dCBmYWxsIGJhY2sgaWYgZmFsc2VcbiAgICAgICAgICByZW5kZXJlcltwcm9wXSA9IGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgIGZvciAodmFyIF9sZW4zID0gYXJndW1lbnRzLmxlbmd0aCwgYXJncyA9IG5ldyBBcnJheShfbGVuMyksIF9rZXkzID0gMDsgX2tleTMgPCBfbGVuMzsgX2tleTMrKykge1xuICAgICAgICAgICAgICBhcmdzW19rZXkzXSA9IGFyZ3VtZW50c1tfa2V5M107XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB2YXIgcmV0ID0gcGFjay5yZW5kZXJlcltwcm9wXS5hcHBseShyZW5kZXJlciwgYXJncyk7XG4gICAgICAgICAgICBpZiAocmV0ID09PSBmYWxzZSkge1xuICAgICAgICAgICAgICByZXQgPSBwcmV2UmVuZGVyZXIuYXBwbHkocmVuZGVyZXIsIGFyZ3MpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuIHJldDtcbiAgICAgICAgICB9O1xuICAgICAgICB9O1xuICAgICAgICBmb3IgKHZhciBwcm9wIGluIHBhY2sucmVuZGVyZXIpIHtcbiAgICAgICAgICBfbG9vcChwcm9wKTtcbiAgICAgICAgfVxuICAgICAgICBvcHRzLnJlbmRlcmVyID0gcmVuZGVyZXI7XG4gICAgICB9KSgpO1xuICAgIH1cbiAgICBpZiAocGFjay50b2tlbml6ZXIpIHtcbiAgICAgIChmdW5jdGlvbiAoKSB7XG4gICAgICAgIHZhciB0b2tlbml6ZXIgPSBtYXJrZWQuZGVmYXVsdHMudG9rZW5pemVyIHx8IG5ldyBUb2tlbml6ZXIoKTtcbiAgICAgICAgdmFyIF9sb29wMiA9IGZ1bmN0aW9uIF9sb29wMihwcm9wKSB7XG4gICAgICAgICAgdmFyIHByZXZUb2tlbml6ZXIgPSB0b2tlbml6ZXJbcHJvcF07XG4gICAgICAgICAgLy8gUmVwbGFjZSB0b2tlbml6ZXIgd2l0aCBmdW5jIHRvIHJ1biBleHRlbnNpb24sIGJ1dCBmYWxsIGJhY2sgaWYgZmFsc2VcbiAgICAgICAgICB0b2tlbml6ZXJbcHJvcF0gPSBmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICBmb3IgKHZhciBfbGVuNCA9IGFyZ3VtZW50cy5sZW5ndGgsIGFyZ3MgPSBuZXcgQXJyYXkoX2xlbjQpLCBfa2V5NCA9IDA7IF9rZXk0IDwgX2xlbjQ7IF9rZXk0KyspIHtcbiAgICAgICAgICAgICAgYXJnc1tfa2V5NF0gPSBhcmd1bWVudHNbX2tleTRdO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdmFyIHJldCA9IHBhY2sudG9rZW5pemVyW3Byb3BdLmFwcGx5KHRva2VuaXplciwgYXJncyk7XG4gICAgICAgICAgICBpZiAocmV0ID09PSBmYWxzZSkge1xuICAgICAgICAgICAgICByZXQgPSBwcmV2VG9rZW5pemVyLmFwcGx5KHRva2VuaXplciwgYXJncyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gcmV0O1xuICAgICAgICAgIH07XG4gICAgICAgIH07XG4gICAgICAgIGZvciAodmFyIHByb3AgaW4gcGFjay50b2tlbml6ZXIpIHtcbiAgICAgICAgICBfbG9vcDIocHJvcCk7XG4gICAgICAgIH1cbiAgICAgICAgb3B0cy50b2tlbml6ZXIgPSB0b2tlbml6ZXI7XG4gICAgICB9KSgpO1xuICAgIH1cblxuICAgIC8vID09LS0gUGFyc2UgSG9va3MgZXh0ZW5zaW9ucyAtLT09IC8vXG4gICAgaWYgKHBhY2suaG9va3MpIHtcbiAgICAgIChmdW5jdGlvbiAoKSB7XG4gICAgICAgIHZhciBob29rcyA9IG1hcmtlZC5kZWZhdWx0cy5ob29rcyB8fCBuZXcgSG9va3MoKTtcbiAgICAgICAgdmFyIF9sb29wMyA9IGZ1bmN0aW9uIF9sb29wMyhwcm9wKSB7XG4gICAgICAgICAgdmFyIHByZXZIb29rID0gaG9va3NbcHJvcF07XG4gICAgICAgICAgaWYgKEhvb2tzLnBhc3NUaHJvdWdoSG9va3MuaGFzKHByb3ApKSB7XG4gICAgICAgICAgICBob29rc1twcm9wXSA9IGZ1bmN0aW9uIChhcmcpIHtcbiAgICAgICAgICAgICAgaWYgKG1hcmtlZC5kZWZhdWx0cy5hc3luYykge1xuICAgICAgICAgICAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUocGFjay5ob29rc1twcm9wXS5jYWxsKGhvb2tzLCBhcmcpKS50aGVuKGZ1bmN0aW9uIChyZXQpIHtcbiAgICAgICAgICAgICAgICAgIHJldHVybiBwcmV2SG9vay5jYWxsKGhvb2tzLCByZXQpO1xuICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHZhciByZXQgPSBwYWNrLmhvb2tzW3Byb3BdLmNhbGwoaG9va3MsIGFyZyk7XG4gICAgICAgICAgICAgIHJldHVybiBwcmV2SG9vay5jYWxsKGhvb2tzLCByZXQpO1xuICAgICAgICAgICAgfTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgaG9va3NbcHJvcF0gPSBmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICAgIGZvciAodmFyIF9sZW41ID0gYXJndW1lbnRzLmxlbmd0aCwgYXJncyA9IG5ldyBBcnJheShfbGVuNSksIF9rZXk1ID0gMDsgX2tleTUgPCBfbGVuNTsgX2tleTUrKykge1xuICAgICAgICAgICAgICAgIGFyZ3NbX2tleTVdID0gYXJndW1lbnRzW19rZXk1XTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICB2YXIgcmV0ID0gcGFjay5ob29rc1twcm9wXS5hcHBseShob29rcywgYXJncyk7XG4gICAgICAgICAgICAgIGlmIChyZXQgPT09IGZhbHNlKSB7XG4gICAgICAgICAgICAgICAgcmV0ID0gcHJldkhvb2suYXBwbHkoaG9va3MsIGFyZ3MpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIHJldHVybiByZXQ7XG4gICAgICAgICAgICB9O1xuICAgICAgICAgIH1cbiAgICAgICAgfTtcbiAgICAgICAgZm9yICh2YXIgcHJvcCBpbiBwYWNrLmhvb2tzKSB7XG4gICAgICAgICAgX2xvb3AzKHByb3ApO1xuICAgICAgICB9XG4gICAgICAgIG9wdHMuaG9va3MgPSBob29rcztcbiAgICAgIH0pKCk7XG4gICAgfVxuXG4gICAgLy8gPT0tLSBQYXJzZSBXYWxrVG9rZW5zIGV4dGVuc2lvbnMgLS09PSAvL1xuICAgIGlmIChwYWNrLndhbGtUb2tlbnMpIHtcbiAgICAgIHZhciBfd2Fsa1Rva2VucyA9IG1hcmtlZC5kZWZhdWx0cy53YWxrVG9rZW5zO1xuICAgICAgb3B0cy53YWxrVG9rZW5zID0gZnVuY3Rpb24gKHRva2VuKSB7XG4gICAgICAgIHZhciB2YWx1ZXMgPSBbXTtcbiAgICAgICAgdmFsdWVzLnB1c2gocGFjay53YWxrVG9rZW5zLmNhbGwodGhpcywgdG9rZW4pKTtcbiAgICAgICAgaWYgKF93YWxrVG9rZW5zKSB7XG4gICAgICAgICAgdmFsdWVzID0gdmFsdWVzLmNvbmNhdChfd2Fsa1Rva2Vucy5jYWxsKHRoaXMsIHRva2VuKSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHZhbHVlcztcbiAgICAgIH07XG4gICAgfVxuICAgIG1hcmtlZC5zZXRPcHRpb25zKG9wdHMpO1xuICB9KTtcbn07XG5cbi8qKlxuICogUnVuIGNhbGxiYWNrIGZvciBldmVyeSB0b2tlblxuICovXG5cbm1hcmtlZC53YWxrVG9rZW5zID0gZnVuY3Rpb24gKHRva2VucywgY2FsbGJhY2spIHtcbiAgdmFyIHZhbHVlcyA9IFtdO1xuICB2YXIgX2xvb3A0ID0gZnVuY3Rpb24gX2xvb3A0KCkge1xuICAgIHZhciB0b2tlbiA9IF9zdGVwLnZhbHVlO1xuICAgIHZhbHVlcyA9IHZhbHVlcy5jb25jYXQoY2FsbGJhY2suY2FsbChtYXJrZWQsIHRva2VuKSk7XG4gICAgc3dpdGNoICh0b2tlbi50eXBlKSB7XG4gICAgICBjYXNlICd0YWJsZSc6XG4gICAgICAgIHtcbiAgICAgICAgICBmb3IgKHZhciBfaXRlcmF0b3IyID0gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZSh0b2tlbi5oZWFkZXIpLCBfc3RlcDI7ICEoX3N0ZXAyID0gX2l0ZXJhdG9yMigpKS5kb25lOykge1xuICAgICAgICAgICAgdmFyIGNlbGwgPSBfc3RlcDIudmFsdWU7XG4gICAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKGNlbGwudG9rZW5zLCBjYWxsYmFjaykpO1xuICAgICAgICAgIH1cbiAgICAgICAgICBmb3IgKHZhciBfaXRlcmF0b3IzID0gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZSh0b2tlbi5yb3dzKSwgX3N0ZXAzOyAhKF9zdGVwMyA9IF9pdGVyYXRvcjMoKSkuZG9uZTspIHtcbiAgICAgICAgICAgIHZhciByb3cgPSBfc3RlcDMudmFsdWU7XG4gICAgICAgICAgICBmb3IgKHZhciBfaXRlcmF0b3I0ID0gX2NyZWF0ZUZvck9mSXRlcmF0b3JIZWxwZXJMb29zZShyb3cpLCBfc3RlcDQ7ICEoX3N0ZXA0ID0gX2l0ZXJhdG9yNCgpKS5kb25lOykge1xuICAgICAgICAgICAgICB2YXIgX2NlbGwgPSBfc3RlcDQudmFsdWU7XG4gICAgICAgICAgICAgIHZhbHVlcyA9IHZhbHVlcy5jb25jYXQobWFya2VkLndhbGtUb2tlbnMoX2NlbGwudG9rZW5zLCBjYWxsYmFjaykpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgY2FzZSAnbGlzdCc6XG4gICAgICAgIHtcbiAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKHRva2VuLml0ZW1zLCBjYWxsYmFjaykpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICBkZWZhdWx0OlxuICAgICAgICB7XG4gICAgICAgICAgaWYgKG1hcmtlZC5kZWZhdWx0cy5leHRlbnNpb25zICYmIG1hcmtlZC5kZWZhdWx0cy5leHRlbnNpb25zLmNoaWxkVG9rZW5zICYmIG1hcmtlZC5kZWZhdWx0cy5leHRlbnNpb25zLmNoaWxkVG9rZW5zW3Rva2VuLnR5cGVdKSB7XG4gICAgICAgICAgICAvLyBXYWxrIGFueSBleHRlbnNpb25zXG4gICAgICAgICAgICBtYXJrZWQuZGVmYXVsdHMuZXh0ZW5zaW9ucy5jaGlsZFRva2Vuc1t0b2tlbi50eXBlXS5mb3JFYWNoKGZ1bmN0aW9uIChjaGlsZFRva2Vucykge1xuICAgICAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKHRva2VuW2NoaWxkVG9rZW5zXSwgY2FsbGJhY2spKTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH0gZWxzZSBpZiAodG9rZW4udG9rZW5zKSB7XG4gICAgICAgICAgICB2YWx1ZXMgPSB2YWx1ZXMuY29uY2F0KG1hcmtlZC53YWxrVG9rZW5zKHRva2VuLnRva2VucywgY2FsbGJhY2spKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gIH07XG4gIGZvciAodmFyIF9pdGVyYXRvciA9IF9jcmVhdGVGb3JPZkl0ZXJhdG9ySGVscGVyTG9vc2UodG9rZW5zKSwgX3N0ZXA7ICEoX3N0ZXAgPSBfaXRlcmF0b3IoKSkuZG9uZTspIHtcbiAgICBfbG9vcDQoKTtcbiAgfVxuICByZXR1cm4gdmFsdWVzO1xufTtcblxuLyoqXG4gKiBQYXJzZSBJbmxpbmVcbiAqIEBwYXJhbSB7c3RyaW5nfSBzcmNcbiAqL1xubWFya2VkLnBhcnNlSW5saW5lID0gcGFyc2VNYXJrZG93bihMZXhlci5sZXhJbmxpbmUsIFBhcnNlci5wYXJzZUlubGluZSk7XG5cbi8qKlxuICogRXhwb3NlXG4gKi9cbm1hcmtlZC5QYXJzZXIgPSBQYXJzZXI7XG5tYXJrZWQucGFyc2VyID0gUGFyc2VyLnBhcnNlO1xubWFya2VkLlJlbmRlcmVyID0gUmVuZGVyZXI7XG5tYXJrZWQuVGV4dFJlbmRlcmVyID0gVGV4dFJlbmRlcmVyO1xubWFya2VkLkxleGVyID0gTGV4ZXI7XG5tYXJrZWQubGV4ZXIgPSBMZXhlci5sZXg7XG5tYXJrZWQuVG9rZW5pemVyID0gVG9rZW5pemVyO1xubWFya2VkLlNsdWdnZXIgPSBTbHVnZ2VyO1xubWFya2VkLkhvb2tzID0gSG9va3M7XG5tYXJrZWQucGFyc2UgPSBtYXJrZWQ7XG52YXIgb3B0aW9ucyA9IG1hcmtlZC5vcHRpb25zO1xudmFyIHNldE9wdGlvbnMgPSBtYXJrZWQuc2V0T3B0aW9ucztcbnZhciB1c2UgPSBtYXJrZWQudXNlO1xudmFyIHdhbGtUb2tlbnMgPSBtYXJrZWQud2Fsa1Rva2VucztcbnZhciBwYXJzZUlubGluZSA9IG1hcmtlZC5wYXJzZUlubGluZTtcbnZhciBwYXJzZSA9IG1hcmtlZDtcbnZhciBwYXJzZXIgPSBQYXJzZXIucGFyc2U7XG52YXIgbGV4ZXIgPSBMZXhlci5sZXg7XG5cbmV4cG9ydHMuSG9va3MgPSBIb29rcztcbmV4cG9ydHMuTGV4ZXIgPSBMZXhlcjtcbmV4cG9ydHMuUGFyc2VyID0gUGFyc2VyO1xuZXhwb3J0cy5SZW5kZXJlciA9IFJlbmRlcmVyO1xuZXhwb3J0cy5TbHVnZ2VyID0gU2x1Z2dlcjtcbmV4cG9ydHMuVGV4dFJlbmRlcmVyID0gVGV4dFJlbmRlcmVyO1xuZXhwb3J0cy5Ub2tlbml6ZXIgPSBUb2tlbml6ZXI7XG5leHBvcnRzLmdldERlZmF1bHRzID0gZ2V0RGVmYXVsdHM7XG5leHBvcnRzLmxleGVyID0gbGV4ZXI7XG5leHBvcnRzLm1hcmtlZCA9IG1hcmtlZDtcbmV4cG9ydHMub3B0aW9ucyA9IG9wdGlvbnM7XG5leHBvcnRzLnBhcnNlID0gcGFyc2U7XG5leHBvcnRzLnBhcnNlSW5saW5lID0gcGFyc2VJbmxpbmU7XG5leHBvcnRzLnBhcnNlciA9IHBhcnNlcjtcbmV4cG9ydHMuc2V0T3B0aW9ucyA9IHNldE9wdGlvbnM7XG5leHBvcnRzLnVzZSA9IHVzZTtcbmV4cG9ydHMud2Fsa1Rva2VucyA9IHdhbGtUb2tlbnM7XG4iLCAiY29uc3QgeyBtYXJrZWQgfSA9IHJlcXVpcmUoJ21hcmtlZCcpO1xuXG5tYXJrZWQuc2V0T3B0aW9ucyh7IGJyZWFrczogdHJ1ZSwgc21hcnR5UGFudHM6IHRydWUgfSk7XG5cbmNsYXNzIEoyTSB7XG4gICAgLyoqXG4gICAgICogQ29udmVydHMgYSBNYXJrZG93biBzdHJpbmcgaW50byBIVE1MIChqdXN0IGEgd3JhcHBlciB0byBNYXJrZWQncyBwYXJzZSBtZXRob2QpLlxuICAgICAqXG4gICAgICogQHN0YXRpY1xuICAgICAqIEBwYXJhbSB7c3RyaW5nfSBzdHIgLSBTdHJpbmcgdG8gY29udmVydCBmcm9tIE1hcmtkb3duIHRvIEhUTUxcbiAgICAgKiBAcmV0dXJucyB7c3RyaW5nfSBUaGUgSFRNTCByZXN1bHRcbiAgICAgKi9cbiAgICBzdGF0aWMgbWRfdG9faHRtbChzdHIpIHtcbiAgICAgICAgcmV0dXJuIG1hcmtlZC5wYXJzZShzdHIpO1xuICAgIH1cblxuICAgIC8qKlxuICAgICAqIENvbnZlcnRzIGEgSmlyYSBXaWtpIHN0cmluZyBpbnRvIEhUTUwuXG4gICAgICpcbiAgICAgKiBAc3RhdGljXG4gICAgICogQHBhcmFtIHtzdHJpbmd9IHN0ciAtIFN0cmluZyB0byBjb252ZXJ0IGZyb20gSmlyYSBXaWtpIHN5bnRheCB0byBIVE1MXG4gICAgICogQHJldHVybnMge3N0cmluZ30gVGhlIEhUTUwgcmVzdWx0XG4gICAgICovXG4gICAgc3RhdGljIGppcmFfdG9faHRtbChzdHIpIHtcbiAgICAgICAgcmV0dXJuIG1hcmtlZC5wYXJzZShKMk0udG9fbWFya2Rvd24oc3RyKSk7XG4gICAgfVxuXG4gICAgLyoqXG4gICAgICogQ29udmVydHMgYSBKaXJhIFdpa2kgc3RyaW5nIGludG8gTWFya2Rvd24uXG4gICAgICpcbiAgICAgKiBAc3RhdGljXG4gICAgICogQHBhcmFtIHtzdHJpbmd9IHN0ciAtIEppcmEgV2lraSBzdHJpbmcgdG8gY29udmVydCB0byBNYXJrZG93blxuICAgICAqIEByZXR1cm5zIHtzdHJpbmd9IFRoZSBNYXJrZG93biByZXN1bHRcbiAgICAgKi9cbiAgICBzdGF0aWMgdG9fbWFya2Rvd24oc3RyKSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICBzdHJcbiAgICAgICAgICAgICAgICAvLyBVbi1PcmRlcmVkIExpc3RzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL15bIFxcdF0qKFxcKispXFxzKy9nbSwgKG1hdGNoLCBzdGFycykgPT4ge1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gYCR7QXJyYXkoc3RhcnMubGVuZ3RoKS5qb2luKCcgICcpfSogYDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIE9yZGVyZWQgbGlzdHNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXlsgXFx0XSooIyspXFxzKy9nbSwgKG1hdGNoLCBudW1zKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBgJHtBcnJheShudW1zLmxlbmd0aCkuam9pbignICAgJyl9MS4gYDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIEhlYWRlcnMgMS02XG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL15oKFswLTZdKVxcLiguKikkL2dtLCAobWF0Y2gsIGxldmVsLCBjb250ZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBBcnJheShwYXJzZUludChsZXZlbCwgMTApICsgMSkuam9pbignIycpICsgY29udGVudDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIEJvbGRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFwqKFxcUy4qKVxcKi9nLCAnKiokMSoqJylcbiAgICAgICAgICAgICAgICAvLyBJdGFsaWNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXyhcXFMuKilfL2csICcqJDEqJylcbiAgICAgICAgICAgICAgICAvLyBNb25vc3BhY2VkIHRleHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFx7XFx7KFtefV0rKVxcfVxcfS9nLCAnYCQxYCcpXG4gICAgICAgICAgICAgICAgLy8gQ2l0YXRpb25zIChidWdneSlcbiAgICAgICAgICAgICAgICAvLyAucmVwbGFjZSgvXFw/XFw/KCg/Oi5bXj9dfFteP10uKSspXFw/XFw/L2csICc8Y2l0ZT4kMTwvY2l0ZT4nKVxuICAgICAgICAgICAgICAgIC8vIEluc2VydHNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFwrKFteK10qKVxcKy9nLCAnPGlucz4kMTwvaW5zPicpXG4gICAgICAgICAgICAgICAgLy8gU3VwZXJzY3JpcHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxeKFteXl0qKVxcXi9nLCAnPHN1cD4kMTwvc3VwPicpXG4gICAgICAgICAgICAgICAgLy8gU3Vic2NyaXB0XG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL34oW15+XSopfi9nLCAnPHN1Yj4kMTwvc3ViPicpXG4gICAgICAgICAgICAgICAgLy8gU3RyaWtldGhyb3VnaFxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8oXFxzKyktKFxcUysuKj9cXFMpLShcXHMrKS9nLCAnJDF+fiQyfn4kMycpXG4gICAgICAgICAgICAgICAgLy8gQ29kZSBCbG9ja1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKFxuICAgICAgICAgICAgICAgICAgICAvXFx7Y29kZSg6KFthLXpdKykpPyhbOnxdPyh0aXRsZXxib3JkZXJTdHlsZXxib3JkZXJDb2xvcnxib3JkZXJXaWR0aHxiZ0NvbG9yfHRpdGxlQkdDb2xvcik9Lis/KSpcXH0oW15dKj8pXFxuP1xce2NvZGVcXH0vZ20sXG4gICAgICAgICAgICAgICAgICAgICdgYGAkMiQ1XFxuYGBgJ1xuICAgICAgICAgICAgICAgIClcbiAgICAgICAgICAgICAgICAvLyBQcmUtZm9ybWF0dGVkIHRleHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgve25vZm9ybWF0fS9nLCAnYGBgJylcbiAgICAgICAgICAgICAgICAvLyBVbi1uYW1lZCBMaW5rc1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9cXFsoW158XSs/KVxcXS9nLCAnPCQxPicpXG4gICAgICAgICAgICAgICAgLy8gSW1hZ2VzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoLyEoLispIS9nLCAnIVtdKCQxKScpXG4gICAgICAgICAgICAgICAgLy8gTmFtZWQgTGlua3NcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxbKC4rPylcXHwoLis/KVxcXS9nLCAnWyQxXSgkMiknKVxuICAgICAgICAgICAgICAgIC8vIFNpbmdsZSBQYXJhZ3JhcGggQmxvY2txdW90ZVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9eYnFcXC5cXHMrL2dtLCAnPiAnKVxuICAgICAgICAgICAgICAgIC8vIFJlbW92ZSBjb2xvcjogdW5zdXBwb3J0ZWQgaW4gbWRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFx7Y29sb3I6W159XStcXH0oW15dKj8pXFx7Y29sb3JcXH0vZ20sICckMScpXG4gICAgICAgICAgICAgICAgLy8gcGFuZWwgaW50byB0YWJsZVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9cXHtwYW5lbDp0aXRsZT0oW159XSopXFx9XFxuPyhbXl0qPylcXG4/XFx7cGFuZWxcXH0vZ20sICdcXG58ICQxIHxcXG58IC0tLSB8XFxufCAkMiB8JylcbiAgICAgICAgICAgICAgICAvLyB0YWJsZSBoZWFkZXJcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXlsgXFx0XSooKD86XFx8XFx8Lio/KStcXHxcXHwpWyBcXHRdKiQvZ20sIChtYXRjaCwgaGVhZGVycykgPT4ge1xuICAgICAgICAgICAgICAgICAgICBjb25zdCBzaW5nbGVCYXJyZWQgPSBoZWFkZXJzLnJlcGxhY2UoL1xcfFxcfC9nLCAnfCcpO1xuICAgICAgICAgICAgICAgICAgICByZXR1cm4gYFxcbiR7c2luZ2xlQmFycmVkfVxcbiR7c2luZ2xlQmFycmVkLnJlcGxhY2UoL1xcfFtefF0rL2csICd8IC0tLSAnKX1gO1xuICAgICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgICAgLy8gcmVtb3ZlIGxlYWRpbmctc3BhY2Ugb2YgdGFibGUgaGVhZGVycyBhbmQgcm93c1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9eWyBcXHRdKlxcfC9nbSwgJ3wnKVxuICAgICAgICApO1xuICAgICAgICAvLyAvLyByZW1vdmUgdW50ZXJtaW5hdGVkIGluc2VydHMgYWNyb3NzIHRhYmxlIGNlbGxzXG4gICAgICAgIC8vIC5yZXBsYWNlKC9cXHwoW148XSopPGlucz4oPyFbXnxdKjxcXC9pbnM+KShbXnxdKilcXHwvZywgKF8sIHByZWNlZGluZywgZm9sbG93aW5nKSA9PiB7XG4gICAgICAgIC8vICAgICByZXR1cm4gYHwke3ByZWNlZGluZ30rJHtmb2xsb3dpbmd9fGA7XG4gICAgICAgIC8vIH0pXG4gICAgICAgIC8vIC8vIHJlbW92ZSB1bm9wZW5lZCBpbnNlcnRzIGFjcm9zcyB0YWJsZSBjZWxsc1xuICAgICAgICAvLyAucmVwbGFjZSgvXFx8KD88IVtefF0qPGlucz4pKFtePF0qKTxcXC9pbnM+KFtefF0qKVxcfC9nLCAoXywgcHJlY2VkaW5nLCBmb2xsb3dpbmcpID0+IHtcbiAgICAgICAgLy8gICAgIHJldHVybiBgfCR7cHJlY2VkaW5nfSske2ZvbGxvd2luZ318YDtcbiAgICAgICAgLy8gfSk7XG4gICAgfVxuXG4gICAgLyoqXG4gICAgICogQ29udmVydHMgYSBNYXJrZG93biBzdHJpbmcgaW50byBKaXJhIFdpa2kgc3ludGF4LlxuICAgICAqXG4gICAgICogQHN0YXRpY1xuICAgICAqIEBwYXJhbSB7c3RyaW5nfSBzdHIgLSBNYXJrZG93biBzdHJpbmcgdG8gY29udmVydCB0byBKaXJhIFdpa2kgc3ludGF4XG4gICAgICogQHJldHVybnMge3N0cmluZ30gVGhlIEppcmEgV2lraSBzeW50YXggcmVzdWx0XG4gICAgICovXG4gICAgc3RhdGljIHRvX2ppcmEoc3RyKSB7XG4gICAgICAgIGNvbnN0IG1hcCA9IHtcbiAgICAgICAgICAgIC8vIGNpdGU6ICc/PycsXG4gICAgICAgICAgICBkZWw6ICctJyxcbiAgICAgICAgICAgIGluczogJysnLFxuICAgICAgICAgICAgc3VwOiAnXicsXG4gICAgICAgICAgICBzdWI6ICd+JyxcbiAgICAgICAgfTtcblxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgICAgc3RyXG4gICAgICAgICAgICAgICAgLy8gVGFibGVzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoXG4gICAgICAgICAgICAgICAgICAgIC9eXFxuKCg/OlxcfC4qPykrXFx8KVsgXFx0XSpcXG4oKD86XFx8XFxzKj8tezMsfVxccyo/KStcXHwpWyBcXHRdKlxcbigoPzooPzpcXHwuKj8pK1xcfFsgXFx0XSpcXG4pKikkL2dtLFxuICAgICAgICAgICAgICAgICAgICAobWF0Y2gsIGhlYWRlckxpbmUsIHNlcGFyYXRvckxpbmUsIHJvd3N0cikgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgY29uc3QgaGVhZGVycyA9IGhlYWRlckxpbmUubWF0Y2goL1tefF0rKD89XFx8KS9nKTtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHNlcGFyYXRvcnMgPSBzZXBhcmF0b3JMaW5lLm1hdGNoKC9bXnxdKyg/PVxcfCkvZyk7XG4gICAgICAgICAgICAgICAgICAgICAgICBpZiAoaGVhZGVycy5sZW5ndGggIT09IHNlcGFyYXRvcnMubGVuZ3RoKSByZXR1cm4gbWF0Y2g7XG5cbiAgICAgICAgICAgICAgICAgICAgICAgIGNvbnN0IHJvd3MgPSByb3dzdHIuc3BsaXQoJ1xcbicpO1xuICAgICAgICAgICAgICAgICAgICAgICAgaWYgKHJvd3MubGVuZ3RoID09PSAyICYmIGhlYWRlcnMubGVuZ3RoID09PSAxKVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC8vIFBhbmVsXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGB7cGFuZWw6dGl0bGU9JHtoZWFkZXJzWzBdLnRyaW0oKX19XFxuJHtyb3dzdHJcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgLnJlcGxhY2UoL15cXHwoLiopWyBcXHRdKlxcfC8sICckMScpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC50cmltKCl9XFxue3BhbmVsfVxcbmA7XG5cbiAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBgfHwke2hlYWRlcnMuam9pbignfHwnKX18fFxcbiR7cm93c3RyfWA7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICApXG4gICAgICAgICAgICAgICAgLy8gQm9sZCwgSXRhbGljLCBhbmQgQ29tYmluZWQgKGJvbGQraXRhbGljKVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8oWypfXSspKFxcUy4qPylcXDEvZywgKG1hdGNoLCB3cmFwcGVyLCBjb250ZW50KSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHN3aXRjaCAod3JhcHBlci5sZW5ndGgpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNhc2UgMTpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gYF8ke2NvbnRlbnR9X2A7XG4gICAgICAgICAgICAgICAgICAgICAgICBjYXNlIDI6XG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGAqJHtjb250ZW50fSpgO1xuICAgICAgICAgICAgICAgICAgICAgICAgY2FzZSAzOlxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIHJldHVybiBgXyoke2NvbnRlbnR9Kl9gO1xuICAgICAgICAgICAgICAgICAgICAgICAgZGVmYXVsdDpcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICByZXR1cm4gd3JhcHBlciArIGNvbnRlbnQgKyB3cmFwcGVyO1xuICAgICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBBbGwgSGVhZGVycyAoIyBmb3JtYXQpXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL14oWyNdKykoLio/KSQvZ20sIChtYXRjaCwgbGV2ZWwsIGNvbnRlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGBoJHtsZXZlbC5sZW5ndGh9LiR7Y29udGVudH1gO1xuICAgICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgICAgLy8gSGVhZGVycyAoSDEgYW5kIEgyIHVuZGVybGluZXMpXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL14oLio/KVxcbihbPS1dKykkL2dtLCAobWF0Y2gsIGNvbnRlbnQsIGxldmVsKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBgaCR7bGV2ZWxbMF0gPT09ICc9JyA/IDEgOiAyfS4gJHtjb250ZW50fWA7XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBPcmRlcmVkIGxpc3RzXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL14oWyBcXHRdKilcXGQrXFwuXFxzKy9nbSwgKG1hdGNoLCBzcGFjZXMpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGAke0FycmF5KE1hdGguZmxvb3Ioc3BhY2VzLmxlbmd0aCAvIDMpICsgMSlcbiAgICAgICAgICAgICAgICAgICAgICAgIC5maWxsKCcjJylcbiAgICAgICAgICAgICAgICAgICAgICAgIC5qb2luKCcnKX0gYDtcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIFVuLU9yZGVyZWQgTGlzdHNcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXihbIFxcdF0qKVxcKlxccysvZ20sIChtYXRjaCwgc3BhY2VzKSA9PiB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiBgJHtBcnJheShNYXRoLmZsb29yKHNwYWNlcy5sZW5ndGggLyAyICsgMSkpXG4gICAgICAgICAgICAgICAgICAgICAgICAuZmlsbCgnKicpXG4gICAgICAgICAgICAgICAgICAgICAgICAuam9pbignJyl9IGA7XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBIZWFkZXJzIChoMSBvciBoMikgKGxpbmVzIFwidW5kZXJsaW5lZFwiIGJ5IC0tLS0gb3IgPT09PT0pXG4gICAgICAgICAgICAgICAgLy8gQ2l0YXRpb25zLCBJbnNlcnRzLCBTdWJzY3JpcHRzLCBTdXBlcnNjcmlwdHMsIGFuZCBTdHJpa2V0aHJvdWdoc1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKG5ldyBSZWdFeHAoYDwoJHtPYmplY3Qua2V5cyhtYXApLmpvaW4oJ3wnKX0pPiguKj8pPC9cXFxcMT5gLCAnZycpLCAobWF0Y2gsIGZyb20sIGNvbnRlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgY29uc3QgdG8gPSBtYXBbZnJvbV07XG4gICAgICAgICAgICAgICAgICAgIHJldHVybiB0byArIGNvbnRlbnQgKyB0bztcbiAgICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAgIC8vIE90aGVyIGtpbmQgb2Ygc3RyaWtldGhyb3VnaFxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8oXFxzKyl+figuKj8pfn4oXFxzKykvZywgJyQxLSQyLSQzJylcbiAgICAgICAgICAgICAgICAvLyBOYW1lZC9Vbi1OYW1lZCBDb2RlIEJsb2NrXG4gICAgICAgICAgICAgICAgLnJlcGxhY2UoL2BgYCguK1xcbik/KCg/Oi58XFxuKSo/KWBgYC9nLCAobWF0Y2gsIHN5bnQsIGNvbnRlbnQpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgbGV0IGNvZGUgPSAne2NvZGV9JztcbiAgICAgICAgICAgICAgICAgICAgaWYgKHN5bnQpIHtcbiAgICAgICAgICAgICAgICAgICAgICAgIGNvZGUgPSBge2NvZGU6JHtzeW50LnJlcGxhY2UoL1xcbi9nLCAnJyl9fVxcbmA7XG4gICAgICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICAgICAgcmV0dXJuIGAke2NvZGV9JHtjb250ZW50fXtjb2RlfWA7XG4gICAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgICAvLyBJbmxpbmUtUHJlZm9ybWF0dGVkIFRleHRcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvYChbXmBdKylgL2csICd7eyQxfX0nKVxuICAgICAgICAgICAgICAgIC8vIEltYWdlc1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC8hXFxbW15cXF1dKlxcXVxcKChbXildKylcXCkvZywgJyEkMSEnKVxuICAgICAgICAgICAgICAgIC8vIE5hbWVkIExpbmtcbiAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxbKFteXFxdXSspXFxdXFwoKFteKV0rKVxcKS9nLCAnWyQxfCQyXScpXG4gICAgICAgICAgICAgICAgLy8gVW4tTmFtZWQgTGlua1xuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC88KFtePl0rKT4vZywgJ1skMV0nKVxuICAgICAgICAgICAgICAgIC8vIFNpbmdsZSBQYXJhZ3JhcGggQmxvY2txdW90ZVxuICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9ePi9nbSwgJ2JxLicpXG4gICAgICAgICk7XG4gICAgfVxufVxuXG5tb2R1bGUuZXhwb3J0cyA9IEoyTTtcbiIsICIvKipcbiAqIE5vdGlmaWNhdGlvbiBJc2xhbmQgKHNoYXJlZCB1dGlsaXR5KVxuICogVmlzdWFsIHRvYXN0IG5vdGlmaWNhdGlvbnMgZm9yIGtleWJvYXJkIHNob3J0Y3V0IC8gY29udGV4dCBtZW51IGFjdGlvbnMuXG4gKi9cblxuY29uc3QgTk9USUZJQ0FUSU9OX0lEID0gJ3dpa2ktbWQtbm90aWZpY2F0aW9uJztcbmNvbnN0IERJU1BMQVlfTVMgPSAyMDAwO1xuY29uc3QgRkFERV9NUyA9IDMwMDtcblxuLyoqXG4gKiBTaG93IGEgdG9hc3Qgbm90aWZpY2F0aW9uIG9uIHRoZSBjdXJyZW50IHBhZ2UuXG4gKiBAcGFyYW0ge3N0cmluZ30gdGV4dFxuICogQHBhcmFtIHtib29sZWFufSBbaXNFcnJvcj1mYWxzZV1cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNob3dOb3RpZmljYXRpb24odGV4dCwgaXNFcnJvciA9IGZhbHNlKSB7XG4gIGNvbnN0IGV4aXN0aW5nID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoTk9USUZJQ0FUSU9OX0lEKTtcbiAgaWYgKGV4aXN0aW5nKSBleGlzdGluZy5yZW1vdmUoKTtcblxuICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICBlbC5pZCA9IE5PVElGSUNBVElPTl9JRDtcbiAgZWwudGV4dENvbnRlbnQgPSB0ZXh0O1xuXG4gIE9iamVjdC5hc3NpZ24oZWwuc3R5bGUsIHtcbiAgICBwb3NpdGlvbjogJ2ZpeGVkJyxcbiAgICB0b3A6ICcxNnB4JyxcbiAgICByaWdodDogJzE2cHgnLFxuICAgIHBhZGRpbmc6ICcxMHB4IDE4cHgnLFxuICAgIGJvcmRlclJhZGl1czogJzhweCcsXG4gICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICBmb250V2VpZ2h0OiAnNTAwJyxcbiAgICB6SW5kZXg6ICc5OTk5OTknLFxuICAgIGJhY2tncm91bmQ6IGlzRXJyb3IgPyAnI2RlMzUwYicgOiAnIzAwODc1YScsXG4gICAgY29sb3I6ICd3aGl0ZScsXG4gICAgYm94U2hhZG93OiAnMCA0cHggMTJweCByZ2JhKDAsMCwwLDAuMiknLFxuICAgIHRyYW5zaXRpb246ICdvcGFjaXR5IDAuM3MnLFxuICAgIGZvbnRGYW1pbHk6ICctYXBwbGUtc3lzdGVtLCBCbGlua01hY1N5c3RlbUZvbnQsIHNhbnMtc2VyaWYnLFxuICB9KTtcblxuICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKGVsKTtcblxuICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICBlbC5zdHlsZS5vcGFjaXR5ID0gJzAnO1xuICAgIHNldFRpbWVvdXQoKCkgPT4gZWwucmVtb3ZlKCksIEZBREVfTVMpO1xuICB9LCBESVNQTEFZX01TKTtcbn1cbiIsICIvKipcbiAqIEluc2VydHMgTWFya2Rvd24gaW50byBKaXJhIGFuZCBDb25mbHVlbmNlIGVkaXRvcnMuXG4gKi9cbmltcG9ydCBKMk0gZnJvbSAnamlyYTJtZCc7XG5pbXBvcnQgeyByZWdpc3RlckhhbmRsZXIgfSBmcm9tICcuL21lc3NhZ2UtYnVzLmpzJztcbmltcG9ydCB7IHNob3dOb3RpZmljYXRpb24gfSBmcm9tICcuL25vdGlmaWNhdGlvbi5qcyc7XG5cbmNvbnN0IHJpY2hUZXh0VGFncyA9IG5ldyBTZXQoJ1AgQlIgSFIgSDEgSDIgSDMgSDQgSDUgSDYgU1RST05HIEIgRU0gSSBTIERFTCBCTE9DS1FVT1RFIFVMIE9MIExJIFBSRSBDT0RFIEEgSU1HIFRBQkxFIFRIRUFEIFRCT0RZIFRGT09UIFRSIFRIIFREJy5zcGxpdCgnICcpKTtcbmNvbnN0IGRpc2NhcmRlZFRhZ3MgPSBuZXcgU2V0KCdTQ1JJUFQgU1RZTEUgVEVNUExBVEUgSUZSQU1FIE9CSkVDVCBFTUJFRCBTVkcgTUFUSCBCVVRUT04gSU5QVVQgU0VMRUNUIFRFWFRBUkVBIE5PU0NSSVBUJy5zcGxpdCgnICcpKTtcblxuZXhwb3J0IGZ1bmN0aW9uIGluaXRJbnNlcnRlcklzbGFuZCgpIHtcbiAgcmVnaXN0ZXJIYW5kbGVyKCdpbnNlcnRNYXJrZG93blRvSmlyYScsICh7IG1hcmtkb3duLCBqaXJhTWFya3VwIH0pID0+IGluc2VydFRvRWRpdG9yKG1hcmtkb3duLCBqaXJhTWFya3VwKSk7XG4gIHJlZ2lzdGVySGFuZGxlcignaW5zZXJ0RnJvbUNsaXBib2FyZCcsIGhhbmRsZUluc2VydEZyb21DbGlwYm9hcmQpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBpbnNlcnRUb0VkaXRvcihtYXJrZG93biwgamlyYU1hcmt1cCA9IG1hcmtkb3duKSB7XG4gIGNvbnN0IGVkaXRvcnMgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLlByb3NlTWlycm9yW2NvbnRlbnRlZGl0YWJsZT1cInRydWVcIl0nKV1cbiAgICAuZmlsdGVyKChlZGl0b3IpID0+IGVkaXRvci5nZXRDbGllbnRSZWN0cygpLmxlbmd0aCA+IDAgJiYgZ2V0Q29tcHV0ZWRTdHlsZShlZGl0b3IpLnZpc2liaWxpdHkgPT09ICd2aXNpYmxlJyk7XG5cbiAgaWYgKGVkaXRvcnMubGVuZ3RoID4gMCkge1xuICAgIGNvbnN0IHNlbGVjdGlvbiA9IHdpbmRvdy5nZXRTZWxlY3Rpb24oKTtcbiAgICBjb25zdCBlZGl0b3IgPSBlZGl0b3JzLmZpbmQoKGNhbmRpZGF0ZSkgPT4gY29udGFpbnNTZWxlY3Rpb24oY2FuZGlkYXRlLCBzZWxlY3Rpb24pKSB8fFxuICAgICAgZWRpdG9ycy5maW5kKChjYW5kaWRhdGUpID0+IGNhbmRpZGF0ZS5jb250YWlucyhkb2N1bWVudC5hY3RpdmVFbGVtZW50KSkgfHxcbiAgICAgIChlZGl0b3JzLmxlbmd0aCA9PT0gMSA/IGVkaXRvcnNbMF0gOiBudWxsKTtcbiAgICBpZiAoIWVkaXRvcikgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnRm9jdXMgdGhlIGVkaXRvciB5b3Ugd2FudCB0byBwYXN0ZSBpbnRvIGFuZCB0cnkgYWdhaW4uJyB9O1xuICAgIHJldHVybiBpbnNlcnRWaWFQcm9zZU1pcnJvcihlZGl0b3IsIG1hcmtkb3duLCBzZWxlY3Rpb24pO1xuICB9XG5cbiAgaWYgKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN0aW55bWNlLCAubWNlLWNvbnRlbnQtYm9keScpKSB7XG4gICAgcmV0dXJuIGluc2VydFZpYVRpbnlNQ0UocmVuZGVyUGFzdGVIdG1sKG1hcmtkb3duKSk7XG4gIH1cblxuICBjb25zdCB0ZXh0YXJlYSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoXG4gICAgJ3RleHRhcmVhW25hbWU9XCJkZXNjcmlwdGlvblwiXSwgdGV4dGFyZWFbbmFtZT1cImNvbW1lbnRcIl0sIHRleHRhcmVhLndpa2ktZWRpdCdcbiAgKTtcbiAgaWYgKHRleHRhcmVhKSB7XG4gICAgdGV4dGFyZWEudmFsdWUgPSBqaXJhTWFya3VwO1xuICAgIHRleHRhcmVhLmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdpbnB1dCcsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgdGV4dGFyZWEuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2NoYW5nZScsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogdHJ1ZSwgbWV0aG9kOiAndGV4dGFyZWEnIH07XG4gIH1cblxuICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6ICdObyBlZGl0YWJsZSBmaWVsZCBmb3VuZC4gUGxlYXNlIG9wZW4gYW4gZWRpdG9yIGZpcnN0LicgfTtcbn1cblxuZnVuY3Rpb24gY29udGFpbnNTZWxlY3Rpb24oZWRpdG9yLCBzZWxlY3Rpb24pIHtcbiAgcmV0dXJuIHNlbGVjdGlvbj8ucmFuZ2VDb3VudCA+IDAgJiZcbiAgICBlZGl0b3IuY29udGFpbnMoc2VsZWN0aW9uLmFuY2hvck5vZGUpICYmIGVkaXRvci5jb250YWlucyhzZWxlY3Rpb24uZm9jdXNOb2RlKTtcbn1cblxuZnVuY3Rpb24gd2FpdEZvckVkaXRvclVwZGF0ZSgpIHtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHJlc29sdmUpKSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGluc2VydFZpYVByb3NlTWlycm9yKGVkaXRvciwgbWFya2Rvd24sIHNlbGVjdGlvbikge1xuICB0cnkge1xuICAgIGNvbnN0IGh0bWwgPSByZW5kZXJQYXN0ZUh0bWwobWFya2Rvd24pO1xuICAgIGlmICghaHRtbCkgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnVGhlcmUgaXMgbm8gc3VwcG9ydGVkIGNvbnRlbnQgdG8gcGFzdGUuJyB9O1xuXG4gICAgY29uc3QgaGFzU2VsZWN0aW9uID0gY29udGFpbnNTZWxlY3Rpb24oZWRpdG9yLCBzZWxlY3Rpb24pO1xuICAgIGNvbnN0IHJhbmdlID0gaGFzU2VsZWN0aW9uID8gc2VsZWN0aW9uLmdldFJhbmdlQXQoMCkuY2xvbmVSYW5nZSgpIDogZG9jdW1lbnQuY3JlYXRlUmFuZ2UoKTtcbiAgICBpZiAoIWhhc1NlbGVjdGlvbikge1xuICAgICAgbGV0IGVuZCA9IGVkaXRvcjtcbiAgICAgIHdoaWxlIChlbmQubGFzdENoaWxkICYmICFlbmQubGFzdENoaWxkLm1hdGNoZXM/LignW2NvbnRlbnRlZGl0YWJsZT1cImZhbHNlXCJdLCBiciwgaW1nLCBocicpKSB7XG4gICAgICAgIGVuZCA9IGVuZC5sYXN0Q2hpbGQ7XG4gICAgICB9XG4gICAgICBpZiAoZW5kLmxhc3RDaGlsZD8ubWF0Y2hlcz8uKCdici5Qcm9zZU1pcnJvci10cmFpbGluZ0JyZWFrJykpIHtcbiAgICAgICAgcmFuZ2Uuc2V0U3RhcnRCZWZvcmUoZW5kLmxhc3RDaGlsZCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICByYW5nZS5zZWxlY3ROb2RlQ29udGVudHMoZW5kKTtcbiAgICAgIH1cbiAgICAgIHJhbmdlLmNvbGxhcHNlKGZhbHNlKTtcbiAgICB9XG4gICAgaWYgKCFlZGl0b3IubWF0Y2hlcygnOmZvY3VzLXdpdGhpbicpKSB7XG4gICAgICBlZGl0b3IuZm9jdXMoKTtcbiAgICAgIGF3YWl0IHdhaXRGb3JFZGl0b3JVcGRhdGUoKTtcbiAgICB9XG4gICAgaWYgKCFlZGl0b3IubWF0Y2hlcygnOmZvY3VzLXdpdGhpbicpKSB7XG4gICAgICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6ICdUaGUgZWRpdG9yIGxvc3QgZm9jdXMuIFNldCB0aGUgY3Vyc29yIGFuZCB0cnkgYWdhaW4uJyB9O1xuICAgIH1cbiAgICBzZWxlY3Rpb24ucmVtb3ZlQWxsUmFuZ2VzKCk7XG4gICAgc2VsZWN0aW9uLmFkZFJhbmdlKHJhbmdlLmNsb25lUmFuZ2UoKSk7XG5cbiAgICAvLyBMZXQgdGhlIGVkaXRvciBzeW5jaHJvbml6ZSBpdHMgb3duIHNlbGVjdGlvbiBiZWZvcmUgaXQgaGFuZGxlcyBwYXN0ZS5cbiAgICBhd2FpdCB3YWl0Rm9yRWRpdG9yVXBkYXRlKCk7XG4gICAgaWYgKCFlZGl0b3IubWF0Y2hlcygnOmZvY3VzLXdpdGhpbicpIHx8ICFjb250YWluc1NlbGVjdGlvbihlZGl0b3IsIHNlbGVjdGlvbikgfHxcbiAgICAgICAgcmFuZ2UuY29tcGFyZUJvdW5kYXJ5UG9pbnRzKFJhbmdlLlNUQVJUX1RPX1NUQVJULCBzZWxlY3Rpb24uZ2V0UmFuZ2VBdCgwKSkgIT09IDAgfHxcbiAgICAgICAgcmFuZ2UuY29tcGFyZUJvdW5kYXJ5UG9pbnRzKFJhbmdlLkVORF9UT19FTkQsIHNlbGVjdGlvbi5nZXRSYW5nZUF0KDApKSAhPT0gMCkge1xuICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnVGhlIGVkaXRvciBzZWxlY3Rpb24gY2hhbmdlZC4gU2V0IHRoZSBjdXJzb3IgYW5kIHRyeSBhZ2Fpbi4nIH07XG4gICAgfVxuXG4gICAgY29uc3QgY2xpcGJvYXJkRGF0YSA9IG5ldyBEYXRhVHJhbnNmZXIoKTtcbiAgICAvLyBQcm9zZU1pcnJvciBvdGhlcndpc2UgbWVyZ2VzIHRoZSBmaXJzdCBvcGVuIGJsb2NrIGludG8gdGhlIGN1cnJlbnQgcGFyYWdyYXBoLlxuICAgIGNvbnN0IHBhc3RlSHRtbCA9IC9ePCg/OmhbMS02XXxvbHx1bHxwcmV8YmxvY2txdW90ZXx0YWJsZXxocilcXGIvLnRlc3QoaHRtbClcbiAgICAgID8gYDxkaXYgZGF0YS1wbS1zbGljZT1cIjAgMCBbXVwiPiR7aHRtbH08L2Rpdj5gXG4gICAgICA6IGh0bWw7XG4gICAgY2xpcGJvYXJkRGF0YS5zZXREYXRhKCd0ZXh0L2h0bWwnLCBwYXN0ZUh0bWwpO1xuICAgIGNsaXBib2FyZERhdGEuc2V0RGF0YSgndGV4dC9wbGFpbicsIG1hcmtkb3duKTtcbiAgICBjb25zdCBwYXN0ZUV2ZW50ID0gbmV3IENsaXBib2FyZEV2ZW50KCdwYXN0ZScsIHsgYnViYmxlczogdHJ1ZSwgY2FuY2VsYWJsZTogdHJ1ZSwgY2xpcGJvYXJkRGF0YSB9KTtcbiAgICBpZiAocGFzdGVFdmVudC53cmFwcGVkSlNPYmplY3QgJiYgdHlwZW9mIGNsb25lSW50byA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgLy8gR2Vja28gaXNvbGF0ZXMgc3ludGhldGljIGNsaXBib2FyZCBlbnRyaWVzIGZyb20gcGFnZSBsaXN0ZW5lcnMuXG4gICAgICBjb25zdCBwYXN0ZURhdGEgPSB7ICd0ZXh0L2h0bWwnOiBwYXN0ZUh0bWwsICd0ZXh0L3BsYWluJzogbWFya2Rvd24gfTtcbiAgICAgIGNvbnN0IHBhZ2VDbGlwYm9hcmQgPSBjbG9uZUludG8oe1xuICAgICAgICB0eXBlczogT2JqZWN0LmtleXMocGFzdGVEYXRhKSxcbiAgICAgICAgZmlsZXM6IFtdLFxuICAgICAgICBpdGVtczogW10sXG4gICAgICAgIGdldERhdGE6ICh0eXBlKSA9PiB0eXBlID09PSAndGV4dC9odG1sJyB8fCB0eXBlID09PSAndGV4dC9wbGFpbicgPyBwYXN0ZURhdGFbdHlwZV0gOiAnJyxcbiAgICAgIH0sIHdpbmRvdywgeyBjbG9uZUZ1bmN0aW9uczogdHJ1ZSB9KTtcbiAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eShwYXN0ZUV2ZW50LndyYXBwZWRKU09iamVjdCwgJ2NsaXBib2FyZERhdGEnLCB7IHZhbHVlOiBwYWdlQ2xpcGJvYXJkIH0pO1xuICAgIH1cbiAgICBjb25zdCBiZWZvcmUgPSBlZGl0b3IuaW5uZXJIVE1MO1xuICAgIGNvbnN0IGhhbmRsZWQgPSAhZWRpdG9yLmRpc3BhdGNoRXZlbnQocGFzdGVFdmVudCk7XG4gICAgaWYgKCFoYW5kbGVkIHx8IGVkaXRvci5pbm5lckhUTUwgPT09IGJlZm9yZSkge1xuICAgICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiAnSW5zZXJ0aW9uIGNvdWxkIG5vdCBiZSBjb25maXJtZWQuIENoZWNrIHRoZSBlZGl0b3IgYmVmb3JlIHBhc3RpbmcgbWFudWFsbHkuJyB9O1xuICAgIH1cbiAgICByZXR1cm4geyBzdWNjZXNzOiB0cnVlLCBtZXRob2Q6ICdwcm9zZW1pcnJvci1wYXN0ZScgfTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogZS5tZXNzYWdlIH07XG4gIH1cbn1cblxuZnVuY3Rpb24gcmVuZGVyUGFzdGVIdG1sKG1hcmtkb3duKSB7XG4gIGNvbnN0IHRlbXBsYXRlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndGVtcGxhdGUnKTtcbiAgY29uc3QgcmFuZ2UgPSB0ZW1wbGF0ZS5jb250ZW50Lm93bmVyRG9jdW1lbnQuY3JlYXRlUmFuZ2UoKTtcbiAgdGVtcGxhdGUuY29udGVudC5hcHBlbmQocmFuZ2UuY3JlYXRlQ29udGV4dHVhbEZyYWdtZW50KEoyTS5tZF90b19odG1sKG1hcmtkb3duKSkpO1xuXG4gIGZvciAoY29uc3Qgbm9kZSBvZiBbLi4udGVtcGxhdGUuY29udGVudC5xdWVyeVNlbGVjdG9yQWxsKCcqJyldLnJldmVyc2UoKSkge1xuICAgIGlmIChub2RlLm5hbWVzcGFjZVVSSSAhPT0gJ2h0dHA6Ly93d3cudzMub3JnLzE5OTkveGh0bWwnIHx8IGRpc2NhcmRlZFRhZ3MuaGFzKG5vZGUudGFnTmFtZSkpIHtcbiAgICAgIG5vZGUucmVtb3ZlKCk7XG4gICAgfSBlbHNlIGlmICghcmljaFRleHRUYWdzLmhhcyhub2RlLnRhZ05hbWUpKSB7XG4gICAgICBub2RlLnJlcGxhY2VXaXRoKC4uLm5vZGUuY2hpbGROb2Rlcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGZvciAoY29uc3QgeyBuYW1lLCB2YWx1ZSB9IG9mIFsuLi5ub2RlLmF0dHJpYnV0ZXNdKSB7XG4gICAgICAgIGlmICghaXNQYXN0ZUF0dHJpYnV0ZShub2RlLnRhZ05hbWUsIG5hbWUsIHZhbHVlKSkgbm9kZS5yZW1vdmVBdHRyaWJ1dGUobmFtZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG4gIHJldHVybiB0ZW1wbGF0ZS5pbm5lckhUTUwudHJpbSgpO1xufVxuXG5mdW5jdGlvbiBpc1Bhc3RlQXR0cmlidXRlKHRhZywgbmFtZSwgdmFsdWUpIHtcbiAgaWYgKHRhZyA9PT0gJ09MJykgcmV0dXJuIG5hbWUgPT09ICdzdGFydCcgJiYgL14tP1xcZCskLy50ZXN0KHZhbHVlKTtcbiAgaWYgKHRhZyA9PT0gJ0NPREUnKSByZXR1cm4gbmFtZSA9PT0gJ2NsYXNzJyAmJiAvXmxhbmd1YWdlLVtcXHcrLV0rJC8udGVzdCh2YWx1ZSk7XG4gIGlmICh0YWcgPT09ICdJTUcnICYmIG5hbWUgPT09ICdhbHQnKSByZXR1cm4gdHJ1ZTtcblxuICBjb25zdCBsaW5rID0gdGFnID09PSAnQScgJiYgbmFtZSA9PT0gJ2hyZWYnO1xuICBjb25zdCBpbWFnZSA9IHRhZyA9PT0gJ0lNRycgJiYgbmFtZSA9PT0gJ3NyYyc7XG4gIGlmICghbGluayAmJiAhaW1hZ2UpIHJldHVybiBmYWxzZTtcbiAgaWYgKGltYWdlICYmIC9eZGF0YTppbWFnZVxcLyg/OnBuZ3xqcGVnfGdpZnx3ZWJwKTtiYXNlNjQsW1xcZGEteisvXSs9KiQvaS50ZXN0KHZhbHVlKSkgcmV0dXJuIHRydWU7XG4gIHRyeSB7XG4gICAgY29uc3QgeyBwcm90b2NvbCB9ID0gbmV3IFVSTCh2YWx1ZSk7XG4gICAgcmV0dXJuIHByb3RvY29sID09PSAnaHR0cHM6JyB8fCBwcm90b2NvbCA9PT0gJ2h0dHA6JyB8fCAobGluayAmJiBwcm90b2NvbCA9PT0gJ21haWx0bzonKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9XG59XG5cbmZ1bmN0aW9uIGluc2VydFZpYVRpbnlNQ0UoaHRtbCkge1xuICBpZiAoIWh0bWwpIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogJ1RoZXJlIGlzIG5vIHN1cHBvcnRlZCBjb250ZW50IHRvIHBhc3RlLicgfTtcbiAgdHJ5IHtcbiAgICBpZiAod2luZG93LnRpbnltY2U/LmFjdGl2ZUVkaXRvcikge1xuICAgICAgd2luZG93LnRpbnltY2UuYWN0aXZlRWRpdG9yLnNldENvbnRlbnQoaHRtbCk7XG4gICAgICByZXR1cm4geyBzdWNjZXNzOiB0cnVlLCBtZXRob2Q6ICd0aW55bWNlJyB9O1xuICAgIH1cbiAgICByZXR1cm4geyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6ICdUaW55TUNFIG5vdCBhY2Nlc3NpYmxlJyB9O1xuICB9IGNhdGNoIChlKSB7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiBlLm1lc3NhZ2UgfTtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBoYW5kbGVJbnNlcnRGcm9tQ2xpcGJvYXJkKCkge1xuICB0cnkge1xuICAgIGNvbnN0IG1hcmtkb3duID0gYXdhaXQgbmF2aWdhdG9yLmNsaXBib2FyZC5yZWFkVGV4dCgpO1xuICAgIGlmICghbWFya2Rvd24udHJpbSgpKSB7XG4gICAgICBzaG93Tm90aWZpY2F0aW9uKCdDbGlwYm9hcmQgaXMgZW1wdHknLCB0cnVlKTtcbiAgICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlIH07XG4gICAgfVxuICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IGluc2VydFRvRWRpdG9yKG1hcmtkb3duKTtcbiAgICBzaG93Tm90aWZpY2F0aW9uKHJlc3VsdC5zdWNjZXNzID8gJ0luc2VydGVkIGZyb20gY2xpcGJvYXJkIScgOiByZXN1bHQuZXJyb3IsICFyZXN1bHQuc3VjY2Vzcyk7XG4gICAgcmV0dXJuIHJlc3VsdDtcbiAgfSBjYXRjaCAoZSkge1xuICAgIHNob3dOb3RpZmljYXRpb24oJ0luc2VydCBmYWlsZWQ6ICcgKyBlLm1lc3NhZ2UsIHRydWUpO1xuICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogZS5tZXNzYWdlIH07XG4gIH1cbn1cbiIsICIvKipcbiAqIEhUTUwgRXhwb3J0ZXIgSXNsYW5kXG4gKiBSZXNwb25zaWJsZSBmb3IgZXhwb3J0aW5nIHRoZSBjdXJyZW50IHBhZ2UgYXMgYSBzZWxmLWNvbnRhaW5lZCBIVE1MIGZpbGUuXG4gKiBJbmxpbmVzIENTUyBzdHlsZXNoZWV0cyBhbmQgaW1hZ2VzICh2aWEgYmFja2dyb3VuZCBzY3JpcHQpLlxuICpcbiAqIEhhbmRsZXM6IGV4cG9ydFNpbmdsZUh0bWxcbiAqL1xuaW1wb3J0IHsgcmVnaXN0ZXJIYW5kbGVyLCBzZW5kVG9CYWNrZ3JvdW5kIH0gZnJvbSAnLi9tZXNzYWdlLWJ1cy5qcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBpbml0SHRtbEV4cG9ydGVySXNsYW5kKCkge1xuICByZWdpc3RlckhhbmRsZXIoJ2V4cG9ydFNpbmdsZUh0bWwnLCAobXNnKSA9PiBleHBvcnRTaW5nbGVIdG1sKG1zZy5vcHRpb25zKSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGV4cG9ydFNpbmdsZUh0bWwob3B0aW9ucyA9IHt9KSB7XG4gIGNvbnN0IHsgaW5saW5lSW1hZ2VzID0gdHJ1ZSB9ID0gb3B0aW9ucztcblxuICB0cnkge1xuICAgIC8vIDEuIElkZW50aWZ5IGFuZCBjbG9uZSB0YXJnZXQgY29udGVudFxuICAgIGNvbnN0IGNvbnRlbnRFbCA9IGZpbmRDb250ZW50RWxlbWVudCgpO1xuICAgIGNvbnN0IGNsb25lID0gY29udGVudEVsLmNsb25lTm9kZSh0cnVlKTtcblxuICAgIC8vIDIuIENvbGxlY3QgYW5kIGlubGluZSBzdHlsZXNoZWV0c1xuICAgIGNvbnN0IGlubGluZWRTdHlsZXMgPSBhd2FpdCBjb2xsZWN0U3R5bGVzKCk7XG5cbiAgICAvLyAzLiBIYW5kbGUgaW1hZ2VzOiBpbmxpbmUgYXMgYmFzZTY0IG9yIGxvY2FsaXplIHRvIHJlbGF0aXZlIHBhdGhzXG4gICAgbGV0IGltYWdlQ291bnQgPSAwO1xuICAgIGxldCBpbWFnZUZpbGVzID0gW107XG4gICAgaWYgKGlubGluZUltYWdlcykge1xuICAgICAgaW1hZ2VDb3VudCA9IGF3YWl0IGlubGluZUltYWdlc0luQ2xvbmUoY2xvbmUpO1xuICAgIH0gZWxzZSB7XG4gICAgICBpbWFnZUZpbGVzID0gbG9jYWxpemVJbWFnZXNJbkNsb25lKGNsb25lKTtcbiAgICAgIGltYWdlQ291bnQgPSBpbWFnZUZpbGVzLmxlbmd0aDtcbiAgICB9XG5cbiAgICAvLyA0LiBSZXBsYWNlIHZpZGVvcyB3aXRoIEhUTUw1IDx2aWRlbz4gdGFncyBwb2ludGluZyB0byBsb2NhbCByZWxhdGl2ZSBwYXRoc1xuICAgIGNvbnN0IGxvY2FsTWVkaWEgPSByZXBsYWNlVmlkZW9zV2l0aExvY2FsKGNsb25lKTtcblxuICAgIC8vIDUuIFJlcGxhY2Ugbm9uLXByZXZpZXdhYmxlIGZpbGUgbGlua3Mgd2l0aCBsb2NhbCByZWxhdGl2ZSBwYXRoc1xuICAgIHJlcGxhY2VGaWxlTGlua3NXaXRoTG9jYWwoY2xvbmUsIGxvY2FsTWVkaWEpO1xuXG4gICAgLy8gNi4gU3RyaXAgc2NyaXB0cyBmb3Igc2VjdXJpdHlcbiAgICBmb3IgKGNvbnN0IHNjcmlwdCBvZiBjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCdzY3JpcHQnKSkge1xuICAgICAgc2NyaXB0LnJlbW92ZSgpO1xuICAgIH1cblxuICAgIC8vIDcuIEFzc2VtYmxlIHNlbGYtY29udGFpbmVkIEhUTUxcbiAgICBjb25zdCB0aXRsZSA9IGRvY3VtZW50LnRpdGxlO1xuICAgIGNvbnN0IGVzY1RpdGxlID0gZXNjYXBlSHRtbCh0aXRsZSk7XG4gICAgY29uc3QgZXNjVXJsID0gZXNjYXBlSHRtbCh3aW5kb3cubG9jYXRpb24uaHJlZik7XG5cbiAgICBjb25zdCBodG1sQ29udGVudCA9IFtcbiAgICAgICc8IURPQ1RZUEUgaHRtbD4nLFxuICAgICAgYDxodG1sIGxhbmc9XCIke2RvY3VtZW50LmRvY3VtZW50RWxlbWVudC5sYW5nIHx8ICdlbid9XCI+YCxcbiAgICAgICc8aGVhZD4nLFxuICAgICAgJyAgPG1ldGEgY2hhcnNldD1cIlVURi04XCI+JyxcbiAgICAgICcgIDxtZXRhIG5hbWU9XCJ2aWV3cG9ydFwiIGNvbnRlbnQ9XCJ3aWR0aD1kZXZpY2Utd2lkdGgsIGluaXRpYWwtc2NhbGU9MS4wXCI+JyxcbiAgICAgIGAgIDx0aXRsZT4ke2VzY1RpdGxlfTwvdGl0bGU+YCxcbiAgICAgICcgIDxtZXRhIG5hbWU9XCJnZW5lcmF0b3JcIiBjb250ZW50PVwiV2lraVx1MjE5NE1hcmtkb3duIEV4dGVuc2lvblwiPicsXG4gICAgICBgICA8bWV0YSBuYW1lPVwic291cmNlLXVybFwiIGNvbnRlbnQ9XCIke2VzY1VybH1cIj5gLFxuICAgICAgYCAgPG1ldGEgbmFtZT1cImV4cG9ydC1kYXRlXCIgY29udGVudD1cIiR7bmV3IERhdGUoKS50b0lTT1N0cmluZygpfVwiPmAsXG4gICAgICAnICA8c3R5bGU+JyxcbiAgICAgIGlubGluZWRTdHlsZXMsXG4gICAgICBMSUdIVEJPWF9TVFlMRVMsXG4gICAgICAnICA8L3N0eWxlPicsXG4gICAgICAnPC9oZWFkPicsXG4gICAgICAnPGJvZHk+JyxcbiAgICAgIGAgICR7Y2xvbmUub3V0ZXJIVE1MfWAsXG4gICAgICBMSUdIVEJPWF9IVE1MLFxuICAgICAgTElHSFRCT1hfU0NSSVBULFxuICAgICAgJzwvYm9keT4nLFxuICAgICAgJzwvaHRtbD4nLFxuICAgIF0uam9pbignXFxuJyk7XG5cbiAgICByZXR1cm4ge1xuICAgICAgc3VjY2VzczogdHJ1ZSxcbiAgICAgIGh0bWw6IGh0bWxDb250ZW50LFxuICAgICAgdGl0bGUsXG4gICAgICBpbWFnZUNvdW50LFxuICAgICAgc2l6ZTogaHRtbENvbnRlbnQubGVuZ3RoLFxuICAgICAgbG9jYWxNZWRpYSwgLy8gZmlsZXMgdGhhdCBuZWVkIHRvIGJlIGRvd25sb2FkZWQgYWxvbmdzaWRlIHRoZSBIVE1MXG4gICAgICBpbWFnZUZpbGVzLCAvLyBpbWFnZXMgdG8gZG93bmxvYWQgd2hlbiBub3QgaW5saW5lZCAoZW1wdHkgd2hlbiBpbmxpbmVJbWFnZXM9dHJ1ZSlcbiAgICB9O1xuICB9IGNhdGNoIChlKSB7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogZmFsc2UsIGVycm9yOiBlLm1lc3NhZ2UgfTtcbiAgfVxufVxuXG5mdW5jdGlvbiBmaW5kQ29udGVudEVsZW1lbnQoKSB7XG4gIGNvbnN0IHNlbGVjdG9ycyA9IFtcbiAgICAnW2RhdGEtdGVzdGlkPVwicGFnZS1jb250ZW50XCJdJyxcbiAgICAnI21haW4tY29udGVudCcsXG4gICAgJy53aWtpLWNvbnRlbnQnLFxuICAgICdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5maWVsZC5yaWNoLXRleHQuZGVzY3JpcHRpb25cIl0nLFxuICAgICcjZGVzY3JpcHRpb24tdmFsJyxcbiAgICAnbWFpbicsXG4gICAgJ2JvZHknLFxuICBdO1xuICBmb3IgKGNvbnN0IHNlbCBvZiBzZWxlY3RvcnMpIHtcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3Ioc2VsKTtcbiAgICBpZiAoZWwpIHJldHVybiBlbDtcbiAgfVxuICByZXR1cm4gZG9jdW1lbnQuYm9keTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gY29sbGVjdFN0eWxlcygpIHtcbiAgY29uc3Qgc3R5bGVDaHVua3MgPSBbXTtcbiAgZm9yIChjb25zdCBzaGVldCBvZiBkb2N1bWVudC5zdHlsZVNoZWV0cykge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBydWxlcyA9IFsuLi5zaGVldC5jc3NSdWxlc10ubWFwKChyKSA9PiByLmNzc1RleHQpLmpvaW4oJ1xcbicpO1xuICAgICAgc3R5bGVDaHVua3MucHVzaChydWxlcyk7XG4gICAgfSBjYXRjaCB7XG4gICAgICBpZiAoc2hlZXQuaHJlZikge1xuICAgICAgICB0cnkge1xuICAgICAgICAgIGNvbnN0IHJlc3AgPSBhd2FpdCBmZXRjaChzaGVldC5ocmVmKTtcbiAgICAgICAgICBpZiAocmVzcC5vaykgc3R5bGVDaHVua3MucHVzaChhd2FpdCByZXNwLnRleHQoKSk7XG4gICAgICAgIH0gY2F0Y2ggeyAvKiB1bnJlYWNoYWJsZSBzdHlsZXNoZWV0ICovIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHN0eWxlQ2h1bmtzLmpvaW4oJ1xcblxcbicpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBpbmxpbmVJbWFnZXNJbkNsb25lKGNsb25lKSB7XG4gIGNvbnN0IGltZ3MgPSBjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCdpbWcnKTtcblxuICAvLyBDb2xsZWN0IGFsbCB1bmlxdWUgVVJMczogcHJlZmVyIGhpZ2hlc3QgcmVzb2x1dGlvbiBmcm9tIHNyY3NldCwgZmFsbGJhY2sgdG8gc3JjXG4gIGNvbnN0IHVybFNldCA9IG5ldyBTZXQoKTtcbiAgY29uc3QgaW1nVXJsTWFwID0gbmV3IE1hcCgpOyAvLyBpbWcgZWxlbWVudCBcdTIxOTIgYmVzdCBVUkwgdG8gZmV0Y2hcblxuICBmb3IgKGNvbnN0IGltZyBvZiBpbWdzKSB7XG4gICAgbGV0IGJlc3RVcmwgPSBnZXRIaWdoZXN0UmVzU3JjKGltZyk7XG4gICAgLy8gRmFsbGJhY2sgdG8gZGF0YS1zcmMgZm9yIGxhenktbG9hZGVkIGltYWdlc1xuICAgIGlmICgoIWJlc3RVcmwgfHwgYmVzdFVybC5zdGFydHNXaXRoKCdkYXRhOicpKSAmJiBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXNyYycpKSB7XG4gICAgICBiZXN0VXJsID0gaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS1zcmMnKTtcbiAgICB9XG4gICAgaWYgKGJlc3RVcmwgJiYgIWJlc3RVcmwuc3RhcnRzV2l0aCgnZGF0YTonKSkge1xuICAgICAgdXJsU2V0LmFkZChiZXN0VXJsKTtcbiAgICAgIGltZ1VybE1hcC5zZXQoaW1nLCBiZXN0VXJsKTtcbiAgICB9XG4gIH1cblxuICBjb25zdCB1cmxzID0gWy4uLnVybFNldF07XG4gIGlmICh1cmxzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIDA7XG5cbiAgY29uc3QgaW1hZ2VNYXAgPSBhd2FpdCBzZW5kVG9CYWNrZ3JvdW5kKHtcbiAgICB0eXBlOiAnZmV0Y2hJbWFnZXNBc0Jhc2U2NCcsXG4gICAgdXJscyxcbiAgfSk7XG5cbiAgbGV0IGNvdW50ID0gMDtcbiAgZm9yIChjb25zdCBpbWcgb2YgaW1ncykge1xuICAgIGNvbnN0IGJlc3RVcmwgPSBpbWdVcmxNYXAuZ2V0KGltZyk7XG4gICAgaWYgKGJlc3RVcmwgJiYgaW1hZ2VNYXBbYmVzdFVybF0gJiYgaW1hZ2VNYXBbYmVzdFVybF0uc3RhcnRzV2l0aCgnZGF0YTonKSkge1xuICAgICAgaW1nLnNldEF0dHJpYnV0ZSgnc3JjJywgaW1hZ2VNYXBbYmVzdFVybF0pO1xuICAgICAgLy8gUmVtb3ZlIHNyY3NldCB0byBwcmV2ZW50IGJyb3dzZXIgZnJvbSB1c2luZyBleHRlcm5hbCBVUkxzXG4gICAgICBpbWcucmVtb3ZlQXR0cmlidXRlKCdzcmNzZXQnKTtcbiAgICAgIGNvdW50Kys7XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIGNvdW50O1xufVxuXG4vKipcbiAqIFJld3JpdGUgPGltZyBzcmM+IGluIGNsb25lIHRvIGxvY2FsIHJlbGF0aXZlIHBhdGhzIChpbWFnZXMvaW1nMDEucG5nKS5cbiAqIFJldHVybnMgYXJyYXkgb2YgeyB1cmwsIGxvY2FsUGF0aCwgZmlsZW5hbWUgfSBmb3IgcG9wdXAgdG8gZG93bmxvYWQuXG4gKiBNaXJyb3JzIGlubGluZUltYWdlc0luQ2xvbmUncyBVUkwgcmVzb2x1dGlvbiBidXQgd2l0aG91dCBmZXRjaGluZy5cbiAqL1xuZnVuY3Rpb24gbG9jYWxpemVJbWFnZXNJbkNsb25lKGNsb25lKSB7XG4gIGNvbnN0IGltZ3MgPSBjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCdpbWcnKTtcbiAgY29uc3QgaW1hZ2VGaWxlcyA9IFtdO1xuICBjb25zdCB1cmxTZXQgPSBuZXcgU2V0KCk7XG4gIGNvbnN0IGltZ1VybE1hcCA9IG5ldyBNYXAoKTtcblxuICBmb3IgKGNvbnN0IGltZyBvZiBpbWdzKSB7XG4gICAgbGV0IGJlc3RVcmwgPSBnZXRIaWdoZXN0UmVzU3JjKGltZyk7XG4gICAgaWYgKCghYmVzdFVybCB8fCBiZXN0VXJsLnN0YXJ0c1dpdGgoJ2RhdGE6JykpICYmIGltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3JjJykpIHtcbiAgICAgIGJlc3RVcmwgPSBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXNyYycpO1xuICAgIH1cbiAgICBpZiAoYmVzdFVybCAmJiAhYmVzdFVybC5zdGFydHNXaXRoKCdkYXRhOicpKSB7XG4gICAgICB1cmxTZXQuYWRkKGJlc3RVcmwpO1xuICAgICAgaW1nVXJsTWFwLnNldChpbWcsIGJlc3RVcmwpO1xuICAgIH1cbiAgfVxuXG4gIGlmICh1cmxTZXQuc2l6ZSA9PT0gMCkgcmV0dXJuIGltYWdlRmlsZXM7XG5cbiAgLy8gQnVpbGQgVVJMXHUyMTkybG9jYWxQYXRoIG1hcHBpbmdcbiAgY29uc3QgdXJsVG9Mb2NhbCA9IG5ldyBNYXAoKTtcbiAgbGV0IGlkeCA9IDA7XG4gIGZvciAoY29uc3QgdXJsIG9mIHVybFNldCkge1xuICAgIGlkeCsrO1xuICAgIGNvbnN0IGltZ05hbWUgPSBgaW1nJHtTdHJpbmcoaWR4KS5wYWRTdGFydCgyLCAnMCcpfS5wbmdgO1xuICAgIGNvbnN0IGxvY2FsUGF0aCA9IGBpbWFnZXMvJHtpbWdOYW1lfWA7XG4gICAgdXJsVG9Mb2NhbC5zZXQodXJsLCB7IGxvY2FsUGF0aCwgZmlsZW5hbWU6IGltZ05hbWUgfSk7XG4gICAgaW1hZ2VGaWxlcy5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKHVybCksXG4gICAgICBsb2NhbFBhdGgsXG4gICAgICBmaWxlbmFtZTogaW1nTmFtZSxcbiAgICAgIHR5cGU6ICdpbWFnZScsXG4gICAgfSk7XG4gIH1cblxuICAvLyBSZXdyaXRlIGltZyBzcmMgdG8gbG9jYWwgcGF0aHNcbiAgZm9yIChjb25zdCBpbWcgb2YgaW1ncykge1xuICAgIGNvbnN0IGJlc3RVcmwgPSBpbWdVcmxNYXAuZ2V0KGltZyk7XG4gICAgaWYgKGJlc3RVcmwgJiYgdXJsVG9Mb2NhbC5oYXMoYmVzdFVybCkpIHtcbiAgICAgIGltZy5zZXRBdHRyaWJ1dGUoJ3NyYycsIHVybFRvTG9jYWwuZ2V0KGJlc3RVcmwpLmxvY2FsUGF0aCk7XG4gICAgICBpbWcucmVtb3ZlQXR0cmlidXRlKCdzcmNzZXQnKTtcbiAgICB9XG4gIH1cblxuICByZXR1cm4gaW1hZ2VGaWxlcztcbn1cblxuLyoqXG4gKiBFeHRyYWN0IHRoZSBoaWdoZXN0IHJlc29sdXRpb24gaW1hZ2UgVVJMIGZyb20gYW4gPGltZz4gZWxlbWVudC5cbiAqIFN0cmF0ZWd5OlxuICogMS4gUGljayBoaWdoZXN0IG11bHRpcGxpZXIgZnJvbSBzcmNzZXQgKDJ4ID4gMXgpXG4gKiAyLiBGb3IgQXRsYXNzaWFuIG1lZGlhIENETiBVUkxzLCByZXF1ZXN0IG1heCByZXNvbHV0aW9uIGJ5XG4gKiAgICByZW1vdmluZyB3aWR0aC9oZWlnaHQgY29uc3RyYWludHNcbiAqL1xuZnVuY3Rpb24gZ2V0SGlnaGVzdFJlc1NyYyhpbWcpIHtcbiAgbGV0IGJlc3RVcmwgPSBpbWcuZ2V0QXR0cmlidXRlKCdzcmMnKTtcblxuICAvLyBDaGVjayBzcmNzZXQgZm9yIGhpZ2hlciByZXNvbHV0aW9uIHZhcmlhbnRzXG4gIGNvbnN0IHNyY3NldCA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyY3NldCcpO1xuICBpZiAoc3Jjc2V0KSB7XG4gICAgY29uc3QgZW50cmllcyA9IHNyY3NldC5zcGxpdCgnLCcpLm1hcCgoZW50cnkpID0+IHtcbiAgICAgIGNvbnN0IHBhcnRzID0gZW50cnkudHJpbSgpLnNwbGl0KC9cXHMrLyk7XG4gICAgICByZXR1cm4geyB1cmw6IHBhcnRzWzBdLCBtdWx0aXBsaWVyOiBwYXJzZUZsb2F0KHBhcnRzWzFdKSB8fCAxIH07XG4gICAgfSk7XG4gICAgZW50cmllcy5zb3J0KChhLCBiKSA9PiBiLm11bHRpcGxpZXIgLSBhLm11bHRpcGxpZXIpO1xuICAgIGlmIChlbnRyaWVzLmxlbmd0aCA+IDAgJiYgZW50cmllc1swXS51cmwpIHtcbiAgICAgIGJlc3RVcmwgPSBlbnRyaWVzWzBdLnVybDtcbiAgICB9XG4gIH1cblxuICAvLyBGb3IgQXRsYXNzaWFuIG1lZGlhIENETjogcmVxdWVzdCBvcmlnaW5hbC9tYXggcmVzb2x1dGlvblxuICBpZiAoYmVzdFVybCkge1xuICAgIGJlc3RVcmwgPSB1cGdyYWRlQXRsYXNzaWFuTWVkaWFVcmwoYmVzdFVybCk7XG4gIH1cblxuICByZXR1cm4gYmVzdFVybDtcbn1cblxuLyoqXG4gKiBVcGdyYWRlIEF0bGFzc2lhbiBtZWRpYSBDRE4gVVJMcyB0byByZXF1ZXN0IG1heGltdW0gcmVzb2x1dGlvbi5cbiAqIG1lZGlhLWNkbi5hdGxhc3NpYW4uY29tIFVSTHMgYWNjZXB0IHdpZHRoL2hlaWdodCBwYXJhbXMgdGhhdCBsaW1pdCBvdXRwdXQuXG4gKiBCeSBzZXR0aW5nIGxhcmdlIHZhbHVlcyBhbmQgbW9kZT1mdWxsLWZpdCwgd2UgZ2V0IHRoZSBvcmlnaW5hbCBpbWFnZS5cbiAqL1xuZnVuY3Rpb24gdXBncmFkZUF0bGFzc2lhbk1lZGlhVXJsKHVybCkge1xuICBpZiAoIXVybC5pbmNsdWRlcygnbWVkaWEtY2RuLmF0bGFzc2lhbi5jb20nKSAmJiAhdXJsLmluY2x1ZGVzKCdtZWRpYS5hdGxhc3NpYW4uY29tJykpIHtcbiAgICByZXR1cm4gdXJsO1xuICB9XG4gIHRyeSB7XG4gICAgY29uc3QgcGFyc2VkID0gbmV3IFVSTCh1cmwpO1xuICAgIC8vIFJlcXVlc3QgbWF4aW11bSByZXNvbHV0aW9uXG4gICAgcGFyc2VkLnNlYXJjaFBhcmFtcy5zZXQoJ3dpZHRoJywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnaGVpZ2h0JywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnbW9kZScsICdmdWxsLWZpdCcpO1xuICAgIHJldHVybiBwYXJzZWQudG9TdHJpbmcoKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIHVybDtcbiAgfVxufVxuXG4vLyBcdTI1MDBcdTI1MDBcdTI1MDAgVmlkZW8gJiBmaWxlIGxpbmsgbG9jYWxpemF0aW9uIFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFxuXG4vKipcbiAqIFJlcGxhY2UgPHZpZGVvPiBlbGVtZW50cyBhbmQgdmlkZW8tbGlrZSBtZWRpYSBjYXJkcyB3aXRoIEhUTUw1IDx2aWRlbz4gdGFnc1xuICogcG9pbnRpbmcgdG8gbG9jYWwgcmVsYXRpdmUgcGF0aHMuIFJldHVybnMgbGlzdCBvZiBtZWRpYSB0byBkb3dubG9hZC5cbiAqL1xuZnVuY3Rpb24gcmVwbGFjZVZpZGVvc1dpdGhMb2NhbChjbG9uZSkge1xuICBjb25zdCBtZWRpYSA9IFtdOyAvLyB7IHVybCwgbG9jYWxQYXRoLCBmaWxlbmFtZSwgdHlwZSB9XG4gIGxldCB2aWRlb0lkeCA9IDA7XG5cbiAgLy8gSGFuZGxlIDx2aWRlbz4gdGFnc1xuICBjb25zdCB2aWRlb3MgPSBjbG9uZS5xdWVyeVNlbGVjdG9yQWxsKCd2aWRlbycpO1xuICBmb3IgKGNvbnN0IHZpZGVvIG9mIHZpZGVvcykge1xuICAgIGNvbnN0IHNyYyA9IHZpZGVvLmdldEF0dHJpYnV0ZSgnc3JjJykgfHxcbiAgICAgIHZpZGVvLnF1ZXJ5U2VsZWN0b3IoJ3NvdXJjZScpPy5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICAgIGlmICghc3JjIHx8IHNyYy5zdGFydHNXaXRoKCdkYXRhOicpKSBjb250aW51ZTtcblxuICAgIHZpZGVvSWR4Kys7XG4gICAgY29uc3QgbmFtZSA9IHZpZGVvLmdldEF0dHJpYnV0ZSgnZGF0YS10ZXN0LW1lZGlhLW5hbWUnKSB8fFxuICAgICAgdmlkZW8uZ2V0QXR0cmlidXRlKCdkYXRhLW1lZGlhLW5hbWUnKSB8fFxuICAgICAgZXh0cmFjdEZpbGVuYW1lRnJvbVVybChzcmMpIHx8XG4gICAgICBgdmlkZW9fJHtTdHJpbmcodmlkZW9JZHgpLnBhZFN0YXJ0KDIsICcwJyl9Lm1wNGA7XG4gICAgY29uc3QgbG9jYWxQYXRoID0gYHZpZGVvcy8ke25hbWV9YDtcblxuICAgIC8vIFJlcGxhY2Ugd2l0aCBjbGVhbiBIVE1MNSB2aWRlbyBwbGF5ZXJcbiAgICBjb25zdCBuZXdWaWRlbyA9IGNsb25lLm93bmVyRG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndmlkZW8nKTtcbiAgICBuZXdWaWRlby5zZXRBdHRyaWJ1dGUoJ2NvbnRyb2xzJywgJycpO1xuICAgIG5ld1ZpZGVvLnNldEF0dHJpYnV0ZSgncHJlbG9hZCcsICdtZXRhZGF0YScpO1xuICAgIG5ld1ZpZGVvLnNldEF0dHJpYnV0ZSgnc3JjJywgbG9jYWxQYXRoKTtcbiAgICBuZXdWaWRlby5zdHlsZS5jc3NUZXh0ID0gJ21heC13aWR0aDoxMDAlO2JvcmRlci1yYWRpdXM6NnB4Oyc7XG4gICAgaWYgKHZpZGVvLmdldEF0dHJpYnV0ZSgncG9zdGVyJykpIHtcbiAgICAgIG5ld1ZpZGVvLnNldEF0dHJpYnV0ZSgncG9zdGVyJywgdmlkZW8uZ2V0QXR0cmlidXRlKCdwb3N0ZXInKSk7XG4gICAgfVxuICAgIHZpZGVvLnJlcGxhY2VXaXRoKG5ld1ZpZGVvKTtcblxuICAgIG1lZGlhLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXModXBncmFkZUF0bGFzc2lhbk1lZGlhVXJsKHNyYykpLFxuICAgICAgbG9jYWxQYXRoLFxuICAgICAgZmlsZW5hbWU6IG5hbWUsXG4gICAgICB0eXBlOiAndmlkZW8nLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gSGFuZGxlIENvbmZsdWVuY2UgdmlkZW8gY2FyZHMgKGRpdiB3cmFwcGVycyB0aGF0IGNvbnRhaW4gdmlkZW8gcGxheWVycylcbiAgLy8gTk9URTogW2RhdGEtbm9kZS10eXBlPVwibWVkaWFTaW5nbGVcIl0gd3JhcHMgQUxMIG1lZGlhIChpbWFnZXMgKyB2aWRlb3MpLlxuICAvLyBXZSBtdXN0IHNraXAgY2FyZHMgdGhhdCBjb250YWluIDxpbWc+IFx1MjAxNCB0aG9zZSBhcmUgaW1hZ2VzLCBub3QgdmlkZW9zLlxuICBjb25zdCB2aWRlb0NhcmRzID0gY2xvbmUucXVlcnlTZWxlY3RvckFsbChcbiAgICAnW2RhdGEtdGVzdGlkKj1cIm1lZGlhXCJdW2RhdGEtdHlwZT1cInZpZGVvXCJdLCBbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYVNpbmdsZVwiXSdcbiAgKTtcbiAgZm9yIChjb25zdCBjYXJkIG9mIHZpZGVvQ2FyZHMpIHtcbiAgICBjb25zdCBpbm5lclZpZGVvID0gY2FyZC5xdWVyeVNlbGVjdG9yKCd2aWRlbycpO1xuICAgIGlmIChpbm5lclZpZGVvKSBjb250aW51ZTsgLy8gYWxyZWFkeSBoYW5kbGVkIGFib3ZlXG4gICAgLy8gU2tpcCBpbWFnZSBub2RlcyBcdTIwMTQgdGhlc2UgYXJlIGhhbmRsZWQgYnkgaW5saW5lSW1hZ2VzSW5DbG9uZVxuICAgIGlmIChjYXJkLnF1ZXJ5U2VsZWN0b3IoJ2ltZycpKSBjb250aW51ZTtcbiAgICBjb25zdCBzcmMgPSBjYXJkLnF1ZXJ5U2VsZWN0b3IoJ1tzcmNdJyk/LmdldEF0dHJpYnV0ZSgnc3JjJyk7XG4gICAgaWYgKCFzcmMpIGNvbnRpbnVlO1xuXG4gICAgdmlkZW9JZHgrKztcbiAgICBjb25zdCBuYW1lID0gY2FyZC5nZXRBdHRyaWJ1dGUoJ2RhdGEtbWVkaWEtbmFtZScpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWVGcm9tVXJsKHNyYykgfHxcbiAgICAgIGB2aWRlb18ke1N0cmluZyh2aWRlb0lkeCkucGFkU3RhcnQoMiwgJzAnKX0ubXA0YDtcbiAgICBjb25zdCBsb2NhbFBhdGggPSBgdmlkZW9zLyR7bmFtZX1gO1xuXG4gICAgY29uc3QgbmV3VmlkZW8gPSBjbG9uZS5vd25lckRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3ZpZGVvJyk7XG4gICAgbmV3VmlkZW8uc2V0QXR0cmlidXRlKCdjb250cm9scycsICcnKTtcbiAgICBuZXdWaWRlby5zZXRBdHRyaWJ1dGUoJ3ByZWxvYWQnLCAnbWV0YWRhdGEnKTtcbiAgICBuZXdWaWRlby5zZXRBdHRyaWJ1dGUoJ3NyYycsIGxvY2FsUGF0aCk7XG4gICAgbmV3VmlkZW8uc3R5bGUuY3NzVGV4dCA9ICdtYXgtd2lkdGg6MTAwJTtib3JkZXItcmFkaXVzOjZweDsnO1xuICAgIGNhcmQucmVwbGFjZVdpdGgobmV3VmlkZW8pO1xuXG4gICAgbWVkaWEucHVzaCh7XG4gICAgICB1cmw6IGRlY29kZUh0bWxFbnRpdGllcyh1cGdyYWRlQXRsYXNzaWFuTWVkaWFVcmwoc3JjKSksXG4gICAgICBsb2NhbFBhdGgsXG4gICAgICBmaWxlbmFtZTogbmFtZSxcbiAgICAgIHR5cGU6ICd2aWRlbycsXG4gICAgfSk7XG4gIH1cblxuICByZXR1cm4gbWVkaWE7XG59XG5cbi8qKlxuICogUmVwbGFjZSBub24tcHJldmlld2FibGUgZmlsZSBsaW5rcyAoUERGcywgdGV4dCwgZGlmZnMsIGV0Yy4pXG4gKiB3aXRoIGxvY2FsIHJlbGF0aXZlIHBhdGhzLiBBZGRzIHRoZW0gdG8gdGhlIG1lZGlhIGRvd25sb2FkIGxpc3QuXG4gKi9cbmZ1bmN0aW9uIHJlcGxhY2VGaWxlTGlua3NXaXRoTG9jYWwoY2xvbmUsIG1lZGlhKSB7XG4gIC8vIFByZXZpZXdhYmxlIGluIGJyb3dzZXI6IGltYWdlcyAoYWxyZWFkeSBiYXNlNjQnZCksIEhUTUxcbiAgY29uc3QgcHJldmlld2FibGVFeHQgPSAvXFwuKHBuZ3xqcGd8anBlZ3xnaWZ8c3ZnfHdlYnB8aHRtbHxodG0pJC9pO1xuICBsZXQgZmlsZUlkeCA9IDA7XG5cbiAgY29uc3QgZmlsZUxpbmtzID0gY2xvbmUucXVlcnlTZWxlY3RvckFsbChcbiAgICAnYVtocmVmKj1cIm1lZGlhLWNkbi5hdGxhc3NpYW4uY29tXCJdLCBhW2hyZWYqPVwiL3dpa2kvZG93bmxvYWQvXCJdLCBhLmF0dGFjaG1lbnQtbGluaywgYVtkYXRhLWF0dGFjaG1lbnQtaWRdJ1xuICApO1xuXG4gIGZvciAoY29uc3QgbGluayBvZiBmaWxlTGlua3MpIHtcbiAgICBjb25zdCBocmVmID0gbGluay5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgICBpZiAoIWhyZWYpIGNvbnRpbnVlO1xuXG4gICAgLy8gU2tpcCBpbWFnZSBsaW5rcyAoYWxyZWFkeSBpbmxpbmVkIGFzIGJhc2U2NClcbiAgICBpZiAocHJldmlld2FibGVFeHQudGVzdChocmVmKSkgY29udGludWU7XG4gICAgLy8gU2tpcCBhbmNob3Itb25seSBsaW5rc1xuICAgIGlmIChocmVmLnN0YXJ0c1dpdGgoJyMnKSkgY29udGludWU7XG5cbiAgICBmaWxlSWR4Kys7XG4gICAgY29uc3QgbmFtZSA9IGxpbmsuZ2V0QXR0cmlidXRlKCdkb3dubG9hZCcpIHx8XG4gICAgICBsaW5rLnRleHRDb250ZW50LnRyaW0oKSB8fFxuICAgICAgZXh0cmFjdEZpbGVuYW1lRnJvbVVybChocmVmKSB8fFxuICAgICAgYGZpbGVfJHtTdHJpbmcoZmlsZUlkeCkucGFkU3RhcnQoMiwgJzAnKX1gO1xuICAgIGNvbnN0IGxvY2FsUGF0aCA9IGBhdHRhY2htZW50cy8ke25hbWV9YDtcblxuICAgIC8vIFVwZGF0ZSBocmVmIHRvIGxvY2FsIHBhdGhcbiAgICBsaW5rLnNldEF0dHJpYnV0ZSgnaHJlZicsIGxvY2FsUGF0aCk7XG4gICAgLy8gQWRkIHZpc3VhbCBpbmRpY2F0b3JcbiAgICBsaW5rLnNldEF0dHJpYnV0ZSgndGl0bGUnLCBgTG9jYWwgZmlsZTogJHtsb2NhbFBhdGh9YCk7XG5cbiAgICBtZWRpYS5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKGhyZWYpLFxuICAgICAgbG9jYWxQYXRoLFxuICAgICAgZmlsZW5hbWU6IG5hbWUsXG4gICAgICB0eXBlOiAnZmlsZScsXG4gICAgfSk7XG4gIH1cblxuICAvLyBBbHNvIGhhbmRsZSBpbmxpbmUgZmlsZSBjYXJkcyAoQ29uZmx1ZW5jZSBtZWRpYSBjYXJkcyBmb3Igbm9uLWltYWdlIGZpbGVzKVxuICBjb25zdCBpbmxpbmVDYXJkcyA9IGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwoXG4gICAgJ1tkYXRhLXRlc3RpZD1cIm1lZGlhLWlubGluZVwiXSBhLCBbZGF0YS10ZXN0aWQ9XCJpbmxpbmUtY2FyZC1yZXNvbHZlZC12aWV3XCJdIGEsIC5jb25mbHVlbmNlLWVtYmVkZGVkLWZpbGUgYSdcbiAgKTtcbiAgZm9yIChjb25zdCBjYXJkIG9mIGlubGluZUNhcmRzKSB7XG4gICAgY29uc3QgaHJlZiA9IGNhcmQuZ2V0QXR0cmlidXRlKCdocmVmJyk7XG4gICAgaWYgKCFocmVmIHx8IGhyZWYuc3RhcnRzV2l0aCgnIycpIHx8IHByZXZpZXdhYmxlRXh0LnRlc3QoaHJlZikpIGNvbnRpbnVlO1xuICAgIGlmIChtZWRpYS5zb21lKChtKSA9PiBtLnVybCA9PT0gZGVjb2RlSHRtbEVudGl0aWVzKGhyZWYpKSkgY29udGludWU7IC8vIGFscmVhZHkgaGFuZGxlZFxuXG4gICAgZmlsZUlkeCsrO1xuICAgIGNvbnN0IG5hbWUgPSBjYXJkLnRleHRDb250ZW50LnRyaW0oKSB8fFxuICAgICAgZXh0cmFjdEZpbGVuYW1lRnJvbVVybChocmVmKSB8fFxuICAgICAgYGZpbGVfJHtTdHJpbmcoZmlsZUlkeCkucGFkU3RhcnQoMiwgJzAnKX1gO1xuICAgIGNvbnN0IGxvY2FsUGF0aCA9IGBhdHRhY2htZW50cy8ke25hbWV9YDtcblxuICAgIGNhcmQuc2V0QXR0cmlidXRlKCdocmVmJywgbG9jYWxQYXRoKTtcbiAgICBjYXJkLnNldEF0dHJpYnV0ZSgndGl0bGUnLCBgTG9jYWwgZmlsZTogJHtsb2NhbFBhdGh9YCk7XG5cbiAgICBtZWRpYS5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKGhyZWYpLFxuICAgICAgbG9jYWxQYXRoLFxuICAgICAgZmlsZW5hbWU6IG5hbWUsXG4gICAgICB0eXBlOiAnZmlsZScsXG4gICAgfSk7XG4gIH1cbn1cblxuZnVuY3Rpb24gZXh0cmFjdEZpbGVuYW1lRnJvbVVybCh1cmwpIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBwYXRobmFtZSA9IG5ldyBVUkwodXJsKS5wYXRobmFtZTtcbiAgICBjb25zdCBwYXJ0cyA9IHBhdGhuYW1lLnNwbGl0KCcvJyk7XG4gICAgY29uc3QgbGFzdCA9IHBhcnRzW3BhcnRzLmxlbmd0aCAtIDFdO1xuICAgIHJldHVybiBsYXN0ICYmIGxhc3QgIT09ICdjZG4nID8gbGFzdCA6ICcnO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gJyc7XG4gIH1cbn1cblxuZnVuY3Rpb24gZGVjb2RlSHRtbEVudGl0aWVzKHN0cikge1xuICByZXR1cm4gc3RyLnJlcGxhY2UoLyZhbXA7L2csICcmJyk7XG59XG5cbmZ1bmN0aW9uIGVzY2FwZUh0bWwoc3RyKSB7XG4gIGNvbnN0IGRpdiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICBkaXYudGV4dENvbnRlbnQgPSBzdHI7XG4gIHJldHVybiBkaXYuaW5uZXJIVE1MO1xufVxuXG4vLyBcdTI1MDBcdTI1MDBcdTI1MDAgTGlnaHRib3g6IGNsaWNrLXRvLXpvb20gZm9yIGltYWdlcyBpbiBleHBvcnRlZCBIVE1MIFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFxuLy8gU2VsZi1jb250YWluZWQgQ1NTICsgSFRNTCArIEpTIGluamVjdGVkIGludG8gdGhlIGV4cG9ydGVkIGZpbGUuXG4vLyBObyBleHRlcm5hbCBkZXBlbmRlbmNpZXMuIEtleWJvYXJkIGFjY2Vzc2libGUgKEVzYyB0byBjbG9zZSkuXG5cbmNvbnN0IExJR0hUQk9YX1NUWUxFUyA9IGBcbi8qIFx1MjUwMFx1MjUwMCBJbWFnZSBMaWdodGJveCBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDAgKi9cbmJvZHkgaW1nIHtcbiAgY3Vyc29yOiB6b29tLWluO1xuICB0cmFuc2l0aW9uOiBvcGFjaXR5IDAuMTVzO1xufVxuYm9keSBpbWc6aG92ZXIge1xuICBvcGFjaXR5OiAwLjg1O1xufVxuLndtLWxpZ2h0Ym94LW92ZXJsYXkge1xuICBkaXNwbGF5OiBub25lO1xuICBwb3NpdGlvbjogZml4ZWQ7XG4gIGluc2V0OiAwO1xuICB6LWluZGV4OiA5OTk5OTk7XG4gIGJhY2tncm91bmQ6IHJnYmEoMCwgMCwgMCwgMC44Mik7XG4gIGJhY2tkcm9wLWZpbHRlcjogYmx1cig0cHgpO1xuICAtd2Via2l0LWJhY2tkcm9wLWZpbHRlcjogYmx1cig0cHgpO1xuICBqdXN0aWZ5LWNvbnRlbnQ6IGNlbnRlcjtcbiAgYWxpZ24taXRlbXM6IGNlbnRlcjtcbiAgY3Vyc29yOiB6b29tLW91dDtcbiAgYW5pbWF0aW9uOiB3bS1sYi1mYWRlaW4gMC4ycyBlYXNlO1xufVxuLndtLWxpZ2h0Ym94LW92ZXJsYXkuYWN0aXZlIHtcbiAgZGlzcGxheTogZmxleDtcbn1cbi53bS1saWdodGJveC1vdmVybGF5IGltZyB7XG4gIG1heC13aWR0aDogOTJ2dztcbiAgbWF4LWhlaWdodDogOTB2aDtcbiAgb2JqZWN0LWZpdDogY29udGFpbjtcbiAgYm9yZGVyLXJhZGl1czogNnB4O1xuICBib3gtc2hhZG93OiAwIDhweCAzMnB4IHJnYmEoMCwwLDAsMC41KTtcbiAgY3Vyc29yOiBkZWZhdWx0O1xuICBhbmltYXRpb246IHdtLWxiLXpvb21pbiAwLjI1cyBlYXNlO1xufVxuLndtLWxpZ2h0Ym94LWNsb3NlIHtcbiAgcG9zaXRpb246IGZpeGVkO1xuICB0b3A6IDE2cHg7XG4gIHJpZ2h0OiAyMHB4O1xuICB3aWR0aDogMzZweDtcbiAgaGVpZ2h0OiAzNnB4O1xuICBib3JkZXItcmFkaXVzOiA1MCU7XG4gIGJvcmRlcjogbm9uZTtcbiAgYmFja2dyb3VuZDogcmdiYSgyNTUsMjU1LDI1NSwwLjE1KTtcbiAgY29sb3I6IHdoaXRlO1xuICBmb250LXNpemU6IDIwcHg7XG4gIGN1cnNvcjogcG9pbnRlcjtcbiAgZGlzcGxheTogZmxleDtcbiAgYWxpZ24taXRlbXM6IGNlbnRlcjtcbiAganVzdGlmeS1jb250ZW50OiBjZW50ZXI7XG4gIHRyYW5zaXRpb246IGJhY2tncm91bmQgMC4xNXM7XG4gIHotaW5kZXg6IDEwMDAwMDA7XG59XG4ud20tbGlnaHRib3gtY2xvc2U6aG92ZXIge1xuICBiYWNrZ3JvdW5kOiByZ2JhKDI1NSwyNTUsMjU1LDAuMyk7XG59XG4ud20tbGlnaHRib3gtaW5mbyB7XG4gIHBvc2l0aW9uOiBmaXhlZDtcbiAgYm90dG9tOiAxNnB4O1xuICBsZWZ0OiA1MCU7XG4gIHRyYW5zZm9ybTogdHJhbnNsYXRlWCgtNTAlKTtcbiAgY29sb3I6IHJnYmEoMjU1LDI1NSwyNTUsMC43KTtcbiAgZm9udC1zaXplOiAxMnB4O1xuICBmb250LWZhbWlseTogLWFwcGxlLXN5c3RlbSwgQmxpbmtNYWNTeXN0ZW1Gb250LCBzYW5zLXNlcmlmO1xuICBiYWNrZ3JvdW5kOiByZ2JhKDAsMCwwLDAuNSk7XG4gIHBhZGRpbmc6IDRweCAxMnB4O1xuICBib3JkZXItcmFkaXVzOiA0cHg7XG4gIHBvaW50ZXItZXZlbnRzOiBub25lO1xufVxuQGtleWZyYW1lcyB3bS1sYi1mYWRlaW4ge1xuICBmcm9tIHsgb3BhY2l0eTogMDsgfVxuICB0byB7IG9wYWNpdHk6IDE7IH1cbn1cbkBrZXlmcmFtZXMgd20tbGItem9vbWluIHtcbiAgZnJvbSB7IHRyYW5zZm9ybTogc2NhbGUoMC44NSk7IG9wYWNpdHk6IDA7IH1cbiAgdG8geyB0cmFuc2Zvcm06IHNjYWxlKDEpOyBvcGFjaXR5OiAxOyB9XG59XG5gO1xuXG5jb25zdCBMSUdIVEJPWF9IVE1MID0gYFxuPGRpdiBjbGFzcz1cIndtLWxpZ2h0Ym94LW92ZXJsYXlcIiBpZD1cIndtTGlnaHRib3hcIj5cbiAgPGJ1dHRvbiBjbGFzcz1cIndtLWxpZ2h0Ym94LWNsb3NlXCIgaWQ9XCJ3bUxpZ2h0Ym94Q2xvc2VcIiB0aXRsZT1cIkNsb3NlIChFc2MpXCI+JnRpbWVzOzwvYnV0dG9uPlxuICA8aW1nIGlkPVwid21MaWdodGJveEltZ1wiIHNyYz1cIlwiIGFsdD1cIlwiPlxuICA8ZGl2IGNsYXNzPVwid20tbGlnaHRib3gtaW5mb1wiIGlkPVwid21MaWdodGJveEluZm9cIj48L2Rpdj5cbjwvZGl2PlxuYDtcblxuY29uc3QgTElHSFRCT1hfU0NSSVBUID0gYFxuPHNjcmlwdD5cbihmdW5jdGlvbigpIHtcbiAgdmFyIG92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd21MaWdodGJveCcpO1xuICB2YXIgbGJJbWcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd21MaWdodGJveEltZycpO1xuICB2YXIgbGJJbmZvID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3dtTGlnaHRib3hJbmZvJyk7XG4gIHZhciBjbG9zZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3bUxpZ2h0Ym94Q2xvc2UnKTtcbiAgaWYgKCFvdmVybGF5KSByZXR1cm47XG5cbiAgLy8gQ2xpY2sgYW55IGltYWdlIHRvIG9wZW4gbGlnaHRib3hcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKSB7XG4gICAgdmFyIGltZyA9IGUudGFyZ2V0LmNsb3Nlc3QoJ2ltZycpO1xuICAgIGlmICghaW1nIHx8IGltZy5pZCA9PT0gJ3dtTGlnaHRib3hJbWcnKSByZXR1cm47XG4gICAgaWYgKG92ZXJsYXkuY2xhc3NMaXN0LmNvbnRhaW5zKCdhY3RpdmUnKSkgcmV0dXJuO1xuXG4gICAgdmFyIHNyYyA9IGltZy5zcmM7XG4gICAgdmFyIGFsdCA9IGltZy5hbHQgfHwgaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS10ZXN0LW1lZGlhLW5hbWUnKSB8fCAnJztcbiAgICB2YXIgbmF0VyA9IGltZy5uYXR1cmFsV2lkdGg7XG4gICAgdmFyIG5hdEggPSBpbWcubmF0dXJhbEhlaWdodDtcblxuICAgIGxiSW1nLnNyYyA9IHNyYztcbiAgICBsYkltZy5hbHQgPSBhbHQ7XG4gICAgbGJJbmZvLnRleHRDb250ZW50ID0gYWx0ICsgKG5hdFcgPyAnICgnICsgbmF0VyArICcgeCAnICsgbmF0SCArICcpJyA6ICcnKTtcbiAgICBvdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2FjdGl2ZScpO1xuICAgIGRvY3VtZW50LmJvZHkuc3R5bGUub3ZlcmZsb3cgPSAnaGlkZGVuJztcbiAgfSk7XG5cbiAgLy8gQ2xvc2Ugb24gb3ZlcmxheSBjbGlja1xuICBvdmVybGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24oZSkge1xuICAgIGlmIChlLnRhcmdldCA9PT0gbGJJbWcpIHJldHVybjsgLy8gZG9uJ3QgY2xvc2Ugd2hlbiBjbGlja2luZyB0aGUgem9vbWVkIGltYWdlXG4gICAgY2xvc2VMaWdodGJveCgpO1xuICB9KTtcblxuICAvLyBDbG9zZSBidXR0b25cbiAgY2xvc2VCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBjbG9zZUxpZ2h0Ym94KTtcblxuICAvLyBFc2Mga2V5XG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBmdW5jdGlvbihlKSB7XG4gICAgaWYgKGUua2V5ID09PSAnRXNjYXBlJyAmJiBvdmVybGF5LmNsYXNzTGlzdC5jb250YWlucygnYWN0aXZlJykpIHtcbiAgICAgIGNsb3NlTGlnaHRib3goKTtcbiAgICB9XG4gIH0pO1xuXG4gIGZ1bmN0aW9uIGNsb3NlTGlnaHRib3goKSB7XG4gICAgb3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUnKTtcbiAgICBkb2N1bWVudC5ib2R5LnN0eWxlLm92ZXJmbG93ID0gJyc7XG4gICAgbGJJbWcuc3JjID0gJyc7XG4gIH1cbn0pKCk7XG48XFwvc2NyaXB0PlxuYDtcbiIsICJmdW5jdGlvbiBleHRlbmQoZGVzdGluYXRpb24pIHtcbiAgZm9yICh2YXIgaSA9IDE7IGkgPCBhcmd1bWVudHMubGVuZ3RoOyBpKyspIHtcbiAgICB2YXIgc291cmNlID0gYXJndW1lbnRzW2ldO1xuICAgIGZvciAodmFyIGtleSBpbiBzb3VyY2UpIHtcbiAgICAgIGlmIChPYmplY3QucHJvdG90eXBlLmhhc093blByb3BlcnR5LmNhbGwoc291cmNlLCBrZXkpKSBkZXN0aW5hdGlvbltrZXldID0gc291cmNlW2tleV07XG4gICAgfVxuICB9XG4gIHJldHVybiBkZXN0aW5hdGlvbjtcbn1cbmZ1bmN0aW9uIHJlcGVhdChjaGFyYWN0ZXIsIGNvdW50KSB7XG4gIHJldHVybiBBcnJheShjb3VudCArIDEpLmpvaW4oY2hhcmFjdGVyKTtcbn1cbmZ1bmN0aW9uIHRyaW1MZWFkaW5nTmV3bGluZXMoc3RyaW5nKSB7XG4gIHJldHVybiBzdHJpbmcucmVwbGFjZSgvXlxcbiovLCAnJyk7XG59XG5mdW5jdGlvbiB0cmltVHJhaWxpbmdOZXdsaW5lcyhzdHJpbmcpIHtcbiAgLy8gYXZvaWQgbWF0Y2gtYXQtZW5kIHJlZ2V4cCBib3R0bGVuZWNrLCBzZWUgIzM3MFxuICB2YXIgaW5kZXhFbmQgPSBzdHJpbmcubGVuZ3RoO1xuICB3aGlsZSAoaW5kZXhFbmQgPiAwICYmIHN0cmluZ1tpbmRleEVuZCAtIDFdID09PSAnXFxuJykgaW5kZXhFbmQtLTtcbiAgcmV0dXJuIHN0cmluZy5zdWJzdHJpbmcoMCwgaW5kZXhFbmQpO1xufVxuZnVuY3Rpb24gdHJpbU5ld2xpbmVzKHN0cmluZykge1xuICByZXR1cm4gdHJpbVRyYWlsaW5nTmV3bGluZXModHJpbUxlYWRpbmdOZXdsaW5lcyhzdHJpbmcpKTtcbn1cbnZhciBibG9ja0VsZW1lbnRzID0gWydBRERSRVNTJywgJ0FSVElDTEUnLCAnQVNJREUnLCAnQVVESU8nLCAnQkxPQ0tRVU9URScsICdCT0RZJywgJ0NBTlZBUycsICdDRU5URVInLCAnREQnLCAnRElSJywgJ0RJVicsICdETCcsICdEVCcsICdGSUVMRFNFVCcsICdGSUdDQVBUSU9OJywgJ0ZJR1VSRScsICdGT09URVInLCAnRk9STScsICdGUkFNRVNFVCcsICdIMScsICdIMicsICdIMycsICdINCcsICdINScsICdINicsICdIRUFERVInLCAnSEdST1VQJywgJ0hSJywgJ0hUTUwnLCAnSVNJTkRFWCcsICdMSScsICdNQUlOJywgJ01FTlUnLCAnTkFWJywgJ05PRlJBTUVTJywgJ05PU0NSSVBUJywgJ09MJywgJ09VVFBVVCcsICdQJywgJ1BSRScsICdTRUNUSU9OJywgJ1RBQkxFJywgJ1RCT0RZJywgJ1REJywgJ1RGT09UJywgJ1RIJywgJ1RIRUFEJywgJ1RSJywgJ1VMJ107XG5mdW5jdGlvbiBpc0Jsb2NrKG5vZGUpIHtcbiAgcmV0dXJuIGlzKG5vZGUsIGJsb2NrRWxlbWVudHMpO1xufVxudmFyIHZvaWRFbGVtZW50cyA9IFsnQVJFQScsICdCQVNFJywgJ0JSJywgJ0NPTCcsICdDT01NQU5EJywgJ0VNQkVEJywgJ0hSJywgJ0lNRycsICdJTlBVVCcsICdLRVlHRU4nLCAnTElOSycsICdNRVRBJywgJ1BBUkFNJywgJ1NPVVJDRScsICdUUkFDSycsICdXQlInXTtcbmZ1bmN0aW9uIGlzVm9pZChub2RlKSB7XG4gIHJldHVybiBpcyhub2RlLCB2b2lkRWxlbWVudHMpO1xufVxuZnVuY3Rpb24gaGFzVm9pZChub2RlKSB7XG4gIHJldHVybiBoYXMobm9kZSwgdm9pZEVsZW1lbnRzKTtcbn1cbnZhciBtZWFuaW5nZnVsV2hlbkJsYW5rRWxlbWVudHMgPSBbJ0EnLCAnVEFCTEUnLCAnVEhFQUQnLCAnVEJPRFknLCAnVEZPT1QnLCAnVEgnLCAnVEQnLCAnSUZSQU1FJywgJ1NDUklQVCcsICdBVURJTycsICdWSURFTyddO1xuZnVuY3Rpb24gaXNNZWFuaW5nZnVsV2hlbkJsYW5rKG5vZGUpIHtcbiAgcmV0dXJuIGlzKG5vZGUsIG1lYW5pbmdmdWxXaGVuQmxhbmtFbGVtZW50cyk7XG59XG5mdW5jdGlvbiBoYXNNZWFuaW5nZnVsV2hlbkJsYW5rKG5vZGUpIHtcbiAgcmV0dXJuIGhhcyhub2RlLCBtZWFuaW5nZnVsV2hlbkJsYW5rRWxlbWVudHMpO1xufVxuZnVuY3Rpb24gaXMobm9kZSwgdGFnTmFtZXMpIHtcbiAgcmV0dXJuIHRhZ05hbWVzLmluZGV4T2Yobm9kZS5ub2RlTmFtZSkgPj0gMDtcbn1cbmZ1bmN0aW9uIGhhcyhub2RlLCB0YWdOYW1lcykge1xuICByZXR1cm4gbm9kZS5nZXRFbGVtZW50c0J5VGFnTmFtZSAmJiB0YWdOYW1lcy5zb21lKGZ1bmN0aW9uICh0YWdOYW1lKSB7XG4gICAgcmV0dXJuIG5vZGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUodGFnTmFtZSkubGVuZ3RoO1xuICB9KTtcbn1cbnZhciBtYXJrZG93bkVzY2FwZXMgPSBbWy9cXFxcL2csICdcXFxcXFxcXCddLCBbL1xcKi9nLCAnXFxcXConXSwgWy9eLS9nLCAnXFxcXC0nXSwgWy9eXFwrIC9nLCAnXFxcXCsgJ10sIFsvXig9KykvZywgJ1xcXFwkMSddLCBbL14oI3sxLDZ9KSAvZywgJ1xcXFwkMSAnXSwgWy9gL2csICdcXFxcYCddLCBbL15+fn4vZywgJ1xcXFx+fn4nXSwgWy9cXFsvZywgJ1xcXFxbJ10sIFsvXFxdL2csICdcXFxcXSddLCBbL14+L2csICdcXFxcPiddLCBbL18vZywgJ1xcXFxfJ10sIFsvXihcXGQrKVxcLiAvZywgJyQxXFxcXC4gJ11dO1xuZnVuY3Rpb24gZXNjYXBlTWFya2Rvd24oc3RyaW5nKSB7XG4gIHJldHVybiBtYXJrZG93bkVzY2FwZXMucmVkdWNlKGZ1bmN0aW9uIChhY2N1bXVsYXRvciwgZXNjYXBlKSB7XG4gICAgcmV0dXJuIGFjY3VtdWxhdG9yLnJlcGxhY2UoZXNjYXBlWzBdLCBlc2NhcGVbMV0pO1xuICB9LCBzdHJpbmcpO1xufVxuXG52YXIgcnVsZXMgPSB7fTtcbnJ1bGVzLnBhcmFncmFwaCA9IHtcbiAgZmlsdGVyOiAncCcsXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCkge1xuICAgIHJldHVybiAnXFxuXFxuJyArIGNvbnRlbnQgKyAnXFxuXFxuJztcbiAgfVxufTtcbnJ1bGVzLmxpbmVCcmVhayA9IHtcbiAgZmlsdGVyOiAnYnInLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gb3B0aW9ucy5iciArICdcXG4nO1xuICB9XG59O1xucnVsZXMuaGVhZGluZyA9IHtcbiAgZmlsdGVyOiBbJ2gxJywgJ2gyJywgJ2gzJywgJ2g0JywgJ2g1JywgJ2g2J10sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHZhciBoTGV2ZWwgPSBOdW1iZXIobm9kZS5ub2RlTmFtZS5jaGFyQXQoMSkpO1xuICAgIGlmIChvcHRpb25zLmhlYWRpbmdTdHlsZSA9PT0gJ3NldGV4dCcgJiYgaExldmVsIDwgMykge1xuICAgICAgdmFyIHVuZGVybGluZSA9IHJlcGVhdChoTGV2ZWwgPT09IDEgPyAnPScgOiAnLScsIGNvbnRlbnQubGVuZ3RoKTtcbiAgICAgIHJldHVybiAnXFxuXFxuJyArIGNvbnRlbnQgKyAnXFxuJyArIHVuZGVybGluZSArICdcXG5cXG4nO1xuICAgIH0gZWxzZSB7XG4gICAgICByZXR1cm4gJ1xcblxcbicgKyByZXBlYXQoJyMnLCBoTGV2ZWwpICsgJyAnICsgY29udGVudCArICdcXG5cXG4nO1xuICAgIH1cbiAgfVxufTtcbnJ1bGVzLmJsb2NrcXVvdGUgPSB7XG4gIGZpbHRlcjogJ2Jsb2NrcXVvdGUnLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQpIHtcbiAgICBjb250ZW50ID0gdHJpbU5ld2xpbmVzKGNvbnRlbnQpLnJlcGxhY2UoL14vZ20sICc+ICcpO1xuICAgIHJldHVybiAnXFxuXFxuJyArIGNvbnRlbnQgKyAnXFxuXFxuJztcbiAgfVxufTtcbnJ1bGVzLmxpc3QgPSB7XG4gIGZpbHRlcjogWyd1bCcsICdvbCddLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICB2YXIgcGFyZW50ID0gbm9kZS5wYXJlbnROb2RlO1xuICAgIGlmIChwYXJlbnQubm9kZU5hbWUgPT09ICdMSScgJiYgcGFyZW50Lmxhc3RFbGVtZW50Q2hpbGQgPT09IG5vZGUpIHtcbiAgICAgIHJldHVybiAnXFxuJyArIGNvbnRlbnQ7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybiAnXFxuXFxuJyArIGNvbnRlbnQgKyAnXFxuXFxuJztcbiAgICB9XG4gIH1cbn07XG5ydWxlcy5saXN0SXRlbSA9IHtcbiAgZmlsdGVyOiAnbGknLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICB2YXIgcHJlZml4ID0gb3B0aW9ucy5idWxsZXRMaXN0TWFya2VyICsgJyAgICc7XG4gICAgdmFyIHBhcmVudCA9IG5vZGUucGFyZW50Tm9kZTtcbiAgICBpZiAocGFyZW50Lm5vZGVOYW1lID09PSAnT0wnKSB7XG4gICAgICB2YXIgc3RhcnQgPSBwYXJlbnQuZ2V0QXR0cmlidXRlKCdzdGFydCcpO1xuICAgICAgdmFyIGluZGV4ID0gQXJyYXkucHJvdG90eXBlLmluZGV4T2YuY2FsbChwYXJlbnQuY2hpbGRyZW4sIG5vZGUpO1xuICAgICAgcHJlZml4ID0gKHN0YXJ0ID8gTnVtYmVyKHN0YXJ0KSArIGluZGV4IDogaW5kZXggKyAxKSArICcuICAnO1xuICAgIH1cbiAgICB2YXIgaXNQYXJhZ3JhcGggPSAvXFxuJC8udGVzdChjb250ZW50KTtcbiAgICBjb250ZW50ID0gdHJpbU5ld2xpbmVzKGNvbnRlbnQpICsgKGlzUGFyYWdyYXBoID8gJ1xcbicgOiAnJyk7XG4gICAgY29udGVudCA9IGNvbnRlbnQucmVwbGFjZSgvXFxuL2dtLCAnXFxuJyArICcgJy5yZXBlYXQocHJlZml4Lmxlbmd0aCkpOyAvLyBpbmRlbnRcbiAgICByZXR1cm4gcHJlZml4ICsgY29udGVudCArIChub2RlLm5leHRTaWJsaW5nID8gJ1xcbicgOiAnJyk7XG4gIH1cbn07XG5ydWxlcy5pbmRlbnRlZENvZGVCbG9jayA9IHtcbiAgZmlsdGVyOiBmdW5jdGlvbiAobm9kZSwgb3B0aW9ucykge1xuICAgIHJldHVybiBvcHRpb25zLmNvZGVCbG9ja1N0eWxlID09PSAnaW5kZW50ZWQnICYmIG5vZGUubm9kZU5hbWUgPT09ICdQUkUnICYmIG5vZGUuZmlyc3RDaGlsZCAmJiBub2RlLmZpcnN0Q2hpbGQubm9kZU5hbWUgPT09ICdDT0RFJztcbiAgfSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuICdcXG5cXG4gICAgJyArIG5vZGUuZmlyc3RDaGlsZC50ZXh0Q29udGVudC5yZXBsYWNlKC9cXG4vZywgJ1xcbiAgICAnKSArICdcXG5cXG4nO1xuICB9XG59O1xucnVsZXMuZmVuY2VkQ29kZUJsb2NrID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuIG9wdGlvbnMuY29kZUJsb2NrU3R5bGUgPT09ICdmZW5jZWQnICYmIG5vZGUubm9kZU5hbWUgPT09ICdQUkUnICYmIG5vZGUuZmlyc3RDaGlsZCAmJiBub2RlLmZpcnN0Q2hpbGQubm9kZU5hbWUgPT09ICdDT0RFJztcbiAgfSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgdmFyIGNsYXNzTmFtZSA9IG5vZGUuZmlyc3RDaGlsZC5nZXRBdHRyaWJ1dGUoJ2NsYXNzJykgfHwgJyc7XG4gICAgdmFyIGxhbmd1YWdlID0gKGNsYXNzTmFtZS5tYXRjaCgvbGFuZ3VhZ2UtKFxcUyspLykgfHwgW251bGwsICcnXSlbMV07XG4gICAgdmFyIGNvZGUgPSBub2RlLmZpcnN0Q2hpbGQudGV4dENvbnRlbnQ7XG4gICAgdmFyIGZlbmNlQ2hhciA9IG9wdGlvbnMuZmVuY2UuY2hhckF0KDApO1xuICAgIHZhciBmZW5jZVNpemUgPSAzO1xuICAgIHZhciBmZW5jZUluQ29kZVJlZ2V4ID0gbmV3IFJlZ0V4cCgnXicgKyBmZW5jZUNoYXIgKyAnezMsfScsICdnbScpO1xuICAgIHZhciBtYXRjaDtcbiAgICB3aGlsZSAobWF0Y2ggPSBmZW5jZUluQ29kZVJlZ2V4LmV4ZWMoY29kZSkpIHtcbiAgICAgIGlmIChtYXRjaFswXS5sZW5ndGggPj0gZmVuY2VTaXplKSB7XG4gICAgICAgIGZlbmNlU2l6ZSA9IG1hdGNoWzBdLmxlbmd0aCArIDE7XG4gICAgICB9XG4gICAgfVxuICAgIHZhciBmZW5jZSA9IHJlcGVhdChmZW5jZUNoYXIsIGZlbmNlU2l6ZSk7XG4gICAgcmV0dXJuICdcXG5cXG4nICsgZmVuY2UgKyBsYW5ndWFnZSArICdcXG4nICsgY29kZS5yZXBsYWNlKC9cXG4kLywgJycpICsgJ1xcbicgKyBmZW5jZSArICdcXG5cXG4nO1xuICB9XG59O1xucnVsZXMuaG9yaXpvbnRhbFJ1bGUgPSB7XG4gIGZpbHRlcjogJ2hyJyxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuICdcXG5cXG4nICsgb3B0aW9ucy5ociArICdcXG5cXG4nO1xuICB9XG59O1xucnVsZXMuaW5saW5lTGluayA9IHtcbiAgZmlsdGVyOiBmdW5jdGlvbiAobm9kZSwgb3B0aW9ucykge1xuICAgIHJldHVybiBvcHRpb25zLmxpbmtTdHlsZSA9PT0gJ2lubGluZWQnICYmIG5vZGUubm9kZU5hbWUgPT09ICdBJyAmJiBub2RlLmdldEF0dHJpYnV0ZSgnaHJlZicpO1xuICB9LFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICB2YXIgaHJlZiA9IGVzY2FwZUxpbmtEZXN0aW5hdGlvbihub2RlLmdldEF0dHJpYnV0ZSgnaHJlZicpKTtcbiAgICB2YXIgdGl0bGUgPSBlc2NhcGVMaW5rVGl0bGUoY2xlYW5BdHRyaWJ1dGUobm9kZS5nZXRBdHRyaWJ1dGUoJ3RpdGxlJykpKTtcbiAgICB2YXIgdGl0bGVQYXJ0ID0gdGl0bGUgPyAnIFwiJyArIHRpdGxlICsgJ1wiJyA6ICcnO1xuICAgIHJldHVybiAnWycgKyBjb250ZW50ICsgJ10oJyArIGhyZWYgKyB0aXRsZVBhcnQgKyAnKSc7XG4gIH1cbn07XG5ydWxlcy5yZWZlcmVuY2VMaW5rID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuIG9wdGlvbnMubGlua1N0eWxlID09PSAncmVmZXJlbmNlZCcgJiYgbm9kZS5ub2RlTmFtZSA9PT0gJ0EnICYmIG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJyk7XG4gIH0sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHZhciBocmVmID0gZXNjYXBlTGlua0Rlc3RpbmF0aW9uKG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJykpO1xuICAgIHZhciB0aXRsZSA9IGNsZWFuQXR0cmlidXRlKG5vZGUuZ2V0QXR0cmlidXRlKCd0aXRsZScpKTtcbiAgICBpZiAodGl0bGUpIHRpdGxlID0gJyBcIicgKyBlc2NhcGVMaW5rVGl0bGUodGl0bGUpICsgJ1wiJztcbiAgICB2YXIgcmVwbGFjZW1lbnQ7XG4gICAgdmFyIHJlZmVyZW5jZTtcbiAgICBzd2l0Y2ggKG9wdGlvbnMubGlua1JlZmVyZW5jZVN0eWxlKSB7XG4gICAgICBjYXNlICdjb2xsYXBzZWQnOlxuICAgICAgICByZXBsYWNlbWVudCA9ICdbJyArIGNvbnRlbnQgKyAnXVtdJztcbiAgICAgICAgcmVmZXJlbmNlID0gJ1snICsgY29udGVudCArICddOiAnICsgaHJlZiArIHRpdGxlO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ3Nob3J0Y3V0JzpcbiAgICAgICAgcmVwbGFjZW1lbnQgPSAnWycgKyBjb250ZW50ICsgJ10nO1xuICAgICAgICByZWZlcmVuY2UgPSAnWycgKyBjb250ZW50ICsgJ106ICcgKyBocmVmICsgdGl0bGU7XG4gICAgICAgIGJyZWFrO1xuICAgICAgZGVmYXVsdDpcbiAgICAgICAgdmFyIGlkID0gdGhpcy5yZWZlcmVuY2VzLmxlbmd0aCArIDE7XG4gICAgICAgIHJlcGxhY2VtZW50ID0gJ1snICsgY29udGVudCArICddWycgKyBpZCArICddJztcbiAgICAgICAgcmVmZXJlbmNlID0gJ1snICsgaWQgKyAnXTogJyArIGhyZWYgKyB0aXRsZTtcbiAgICB9XG4gICAgdGhpcy5yZWZlcmVuY2VzLnB1c2gocmVmZXJlbmNlKTtcbiAgICByZXR1cm4gcmVwbGFjZW1lbnQ7XG4gIH0sXG4gIHJlZmVyZW5jZXM6IFtdLFxuICBhcHBlbmQ6IGZ1bmN0aW9uIChvcHRpb25zKSB7XG4gICAgdmFyIHJlZmVyZW5jZXMgPSAnJztcbiAgICBpZiAodGhpcy5yZWZlcmVuY2VzLmxlbmd0aCkge1xuICAgICAgcmVmZXJlbmNlcyA9ICdcXG5cXG4nICsgdGhpcy5yZWZlcmVuY2VzLmpvaW4oJ1xcbicpICsgJ1xcblxcbic7XG4gICAgICB0aGlzLnJlZmVyZW5jZXMgPSBbXTsgLy8gUmVzZXQgcmVmZXJlbmNlc1xuICAgIH1cbiAgICByZXR1cm4gcmVmZXJlbmNlcztcbiAgfVxufTtcbnJ1bGVzLmVtcGhhc2lzID0ge1xuICBmaWx0ZXI6IFsnZW0nLCAnaSddLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICBpZiAoIWNvbnRlbnQudHJpbSgpKSByZXR1cm4gJyc7XG4gICAgcmV0dXJuIG9wdGlvbnMuZW1EZWxpbWl0ZXIgKyBjb250ZW50ICsgb3B0aW9ucy5lbURlbGltaXRlcjtcbiAgfVxufTtcbnJ1bGVzLnN0cm9uZyA9IHtcbiAgZmlsdGVyOiBbJ3N0cm9uZycsICdiJ10sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIGlmICghY29udGVudC50cmltKCkpIHJldHVybiAnJztcbiAgICByZXR1cm4gb3B0aW9ucy5zdHJvbmdEZWxpbWl0ZXIgKyBjb250ZW50ICsgb3B0aW9ucy5zdHJvbmdEZWxpbWl0ZXI7XG4gIH1cbn07XG5ydWxlcy5jb2RlID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlKSB7XG4gICAgdmFyIGhhc1NpYmxpbmdzID0gbm9kZS5wcmV2aW91c1NpYmxpbmcgfHwgbm9kZS5uZXh0U2libGluZztcbiAgICB2YXIgaXNDb2RlQmxvY2sgPSBub2RlLnBhcmVudE5vZGUubm9kZU5hbWUgPT09ICdQUkUnICYmICFoYXNTaWJsaW5ncztcbiAgICByZXR1cm4gbm9kZS5ub2RlTmFtZSA9PT0gJ0NPREUnICYmICFpc0NvZGVCbG9jaztcbiAgfSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50KSB7XG4gICAgaWYgKCFjb250ZW50KSByZXR1cm4gJyc7XG4gICAgY29udGVudCA9IGNvbnRlbnQucmVwbGFjZSgvXFxyP1xcbnxcXHIvZywgJyAnKTtcbiAgICB2YXIgZXh0cmFTcGFjZSA9IC9eYHxeIC4qP1teIF0uKiAkfGAkLy50ZXN0KGNvbnRlbnQpID8gJyAnIDogJyc7XG4gICAgdmFyIGRlbGltaXRlciA9ICdgJztcbiAgICB2YXIgbWF0Y2hlcyA9IGNvbnRlbnQubWF0Y2goL2ArL2dtKSB8fCBbXTtcbiAgICB3aGlsZSAobWF0Y2hlcy5pbmRleE9mKGRlbGltaXRlcikgIT09IC0xKSBkZWxpbWl0ZXIgPSBkZWxpbWl0ZXIgKyAnYCc7XG4gICAgcmV0dXJuIGRlbGltaXRlciArIGV4dHJhU3BhY2UgKyBjb250ZW50ICsgZXh0cmFTcGFjZSArIGRlbGltaXRlcjtcbiAgfVxufTtcbnJ1bGVzLmltYWdlID0ge1xuICBmaWx0ZXI6ICdpbWcnLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICB2YXIgYWx0ID0gZXNjYXBlTWFya2Rvd24oY2xlYW5BdHRyaWJ1dGUobm9kZS5nZXRBdHRyaWJ1dGUoJ2FsdCcpKSk7XG4gICAgdmFyIHNyYyA9IGVzY2FwZUxpbmtEZXN0aW5hdGlvbihub2RlLmdldEF0dHJpYnV0ZSgnc3JjJykgfHwgJycpO1xuICAgIHZhciB0aXRsZSA9IGNsZWFuQXR0cmlidXRlKG5vZGUuZ2V0QXR0cmlidXRlKCd0aXRsZScpKTtcbiAgICB2YXIgdGl0bGVQYXJ0ID0gdGl0bGUgPyAnIFwiJyArIGVzY2FwZUxpbmtUaXRsZSh0aXRsZSkgKyAnXCInIDogJyc7XG4gICAgcmV0dXJuIHNyYyA/ICchWycgKyBhbHQgKyAnXScgKyAnKCcgKyBzcmMgKyB0aXRsZVBhcnQgKyAnKScgOiAnJztcbiAgfVxufTtcbmZ1bmN0aW9uIGNsZWFuQXR0cmlidXRlKGF0dHJpYnV0ZSkge1xuICByZXR1cm4gYXR0cmlidXRlID8gYXR0cmlidXRlLnJlcGxhY2UoLyhcXG4rXFxzKikrL2csICdcXG4nKSA6ICcnO1xufVxuZnVuY3Rpb24gZXNjYXBlTGlua0Rlc3RpbmF0aW9uKGRlc3RpbmF0aW9uKSB7XG4gIHZhciBlc2NhcGVkID0gZGVzdGluYXRpb24ucmVwbGFjZSgvKFs8PigpXSkvZywgJ1xcXFwkMScpO1xuICByZXR1cm4gZXNjYXBlZC5pbmRleE9mKCcgJykgPj0gMCA/ICc8JyArIGVzY2FwZWQgKyAnPicgOiBlc2NhcGVkO1xufVxuZnVuY3Rpb24gZXNjYXBlTGlua1RpdGxlKHRpdGxlKSB7XG4gIHJldHVybiB0aXRsZS5yZXBsYWNlKC9cIi9nLCAnXFxcXFwiJyk7XG59XG5cbi8qKlxuICogTWFuYWdlcyBhIGNvbGxlY3Rpb24gb2YgcnVsZXMgdXNlZCB0byBjb252ZXJ0IEhUTUwgdG8gTWFya2Rvd25cbiAqL1xuXG5mdW5jdGlvbiBSdWxlcyhvcHRpb25zKSB7XG4gIHRoaXMub3B0aW9ucyA9IG9wdGlvbnM7XG4gIHRoaXMuX2tlZXAgPSBbXTtcbiAgdGhpcy5fcmVtb3ZlID0gW107XG4gIHRoaXMuYmxhbmtSdWxlID0ge1xuICAgIHJlcGxhY2VtZW50OiBvcHRpb25zLmJsYW5rUmVwbGFjZW1lbnRcbiAgfTtcbiAgdGhpcy5rZWVwUmVwbGFjZW1lbnQgPSBvcHRpb25zLmtlZXBSZXBsYWNlbWVudDtcbiAgdGhpcy5kZWZhdWx0UnVsZSA9IHtcbiAgICByZXBsYWNlbWVudDogb3B0aW9ucy5kZWZhdWx0UmVwbGFjZW1lbnRcbiAgfTtcbiAgdGhpcy5hcnJheSA9IFtdO1xuICBmb3IgKHZhciBrZXkgaW4gb3B0aW9ucy5ydWxlcykgdGhpcy5hcnJheS5wdXNoKG9wdGlvbnMucnVsZXNba2V5XSk7XG59XG5SdWxlcy5wcm90b3R5cGUgPSB7XG4gIGFkZDogZnVuY3Rpb24gKGtleSwgcnVsZSkge1xuICAgIHRoaXMuYXJyYXkudW5zaGlmdChydWxlKTtcbiAgfSxcbiAga2VlcDogZnVuY3Rpb24gKGZpbHRlcikge1xuICAgIHRoaXMuX2tlZXAudW5zaGlmdCh7XG4gICAgICBmaWx0ZXI6IGZpbHRlcixcbiAgICAgIHJlcGxhY2VtZW50OiB0aGlzLmtlZXBSZXBsYWNlbWVudFxuICAgIH0pO1xuICB9LFxuICByZW1vdmU6IGZ1bmN0aW9uIChmaWx0ZXIpIHtcbiAgICB0aGlzLl9yZW1vdmUudW5zaGlmdCh7XG4gICAgICBmaWx0ZXI6IGZpbHRlcixcbiAgICAgIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoKSB7XG4gICAgICAgIHJldHVybiAnJztcbiAgICAgIH1cbiAgICB9KTtcbiAgfSxcbiAgZm9yTm9kZTogZnVuY3Rpb24gKG5vZGUpIHtcbiAgICBpZiAobm9kZS5pc0JsYW5rKSByZXR1cm4gdGhpcy5ibGFua1J1bGU7XG4gICAgdmFyIHJ1bGU7XG4gICAgaWYgKHJ1bGUgPSBmaW5kUnVsZSh0aGlzLmFycmF5LCBub2RlLCB0aGlzLm9wdGlvbnMpKSByZXR1cm4gcnVsZTtcbiAgICBpZiAocnVsZSA9IGZpbmRSdWxlKHRoaXMuX2tlZXAsIG5vZGUsIHRoaXMub3B0aW9ucykpIHJldHVybiBydWxlO1xuICAgIGlmIChydWxlID0gZmluZFJ1bGUodGhpcy5fcmVtb3ZlLCBub2RlLCB0aGlzLm9wdGlvbnMpKSByZXR1cm4gcnVsZTtcbiAgICByZXR1cm4gdGhpcy5kZWZhdWx0UnVsZTtcbiAgfSxcbiAgZm9yRWFjaDogZnVuY3Rpb24gKGZuKSB7XG4gICAgZm9yICh2YXIgaSA9IDA7IGkgPCB0aGlzLmFycmF5Lmxlbmd0aDsgaSsrKSBmbih0aGlzLmFycmF5W2ldLCBpKTtcbiAgfVxufTtcbmZ1bmN0aW9uIGZpbmRSdWxlKHJ1bGVzLCBub2RlLCBvcHRpb25zKSB7XG4gIGZvciAodmFyIGkgPSAwOyBpIDwgcnVsZXMubGVuZ3RoOyBpKyspIHtcbiAgICB2YXIgcnVsZSA9IHJ1bGVzW2ldO1xuICAgIGlmIChmaWx0ZXJWYWx1ZShydWxlLCBub2RlLCBvcHRpb25zKSkgcmV0dXJuIHJ1bGU7XG4gIH1cbiAgcmV0dXJuIHVuZGVmaW5lZDtcbn1cbmZ1bmN0aW9uIGZpbHRlclZhbHVlKHJ1bGUsIG5vZGUsIG9wdGlvbnMpIHtcbiAgdmFyIGZpbHRlciA9IHJ1bGUuZmlsdGVyO1xuICBpZiAodHlwZW9mIGZpbHRlciA9PT0gJ3N0cmluZycpIHtcbiAgICBpZiAoZmlsdGVyID09PSBub2RlLm5vZGVOYW1lLnRvTG93ZXJDYXNlKCkpIHJldHVybiB0cnVlO1xuICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoZmlsdGVyKSkge1xuICAgIGlmIChmaWx0ZXIuaW5kZXhPZihub2RlLm5vZGVOYW1lLnRvTG93ZXJDYXNlKCkpID4gLTEpIHJldHVybiB0cnVlO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBmaWx0ZXIgPT09ICdmdW5jdGlvbicpIHtcbiAgICBpZiAoZmlsdGVyLmNhbGwocnVsZSwgbm9kZSwgb3B0aW9ucykpIHJldHVybiB0cnVlO1xuICB9IGVsc2Uge1xuICAgIHRocm93IG5ldyBUeXBlRXJyb3IoJ2BmaWx0ZXJgIG5lZWRzIHRvIGJlIGEgc3RyaW5nLCBhcnJheSwgb3IgZnVuY3Rpb24nKTtcbiAgfVxufVxuXG4vKipcbiAqIFRoZSBjb2xsYXBzZVdoaXRlc3BhY2UgZnVuY3Rpb24gaXMgYWRhcHRlZCBmcm9tIGNvbGxhcHNlLXdoaXRlc3BhY2VcbiAqIGJ5IEx1YyBUaGV2ZW5hcmQuXG4gKlxuICogVGhlIE1JVCBMaWNlbnNlIChNSVQpXG4gKlxuICogQ29weXJpZ2h0IChjKSAyMDE0IEx1YyBUaGV2ZW5hcmQgPGx1Y3RoZXZlbmFyZEBnbWFpbC5jb20+XG4gKlxuICogUGVybWlzc2lvbiBpcyBoZXJlYnkgZ3JhbnRlZCwgZnJlZSBvZiBjaGFyZ2UsIHRvIGFueSBwZXJzb24gb2J0YWluaW5nIGEgY29weVxuICogb2YgdGhpcyBzb2Z0d2FyZSBhbmQgYXNzb2NpYXRlZCBkb2N1bWVudGF0aW9uIGZpbGVzICh0aGUgXCJTb2Z0d2FyZVwiKSwgdG8gZGVhbFxuICogaW4gdGhlIFNvZnR3YXJlIHdpdGhvdXQgcmVzdHJpY3Rpb24sIGluY2x1ZGluZyB3aXRob3V0IGxpbWl0YXRpb24gdGhlIHJpZ2h0c1xuICogdG8gdXNlLCBjb3B5LCBtb2RpZnksIG1lcmdlLCBwdWJsaXNoLCBkaXN0cmlidXRlLCBzdWJsaWNlbnNlLCBhbmQvb3Igc2VsbFxuICogY29waWVzIG9mIHRoZSBTb2Z0d2FyZSwgYW5kIHRvIHBlcm1pdCBwZXJzb25zIHRvIHdob20gdGhlIFNvZnR3YXJlIGlzXG4gKiBmdXJuaXNoZWQgdG8gZG8gc28sIHN1YmplY3QgdG8gdGhlIGZvbGxvd2luZyBjb25kaXRpb25zOlxuICpcbiAqIFRoZSBhYm92ZSBjb3B5cmlnaHQgbm90aWNlIGFuZCB0aGlzIHBlcm1pc3Npb24gbm90aWNlIHNoYWxsIGJlIGluY2x1ZGVkIGluXG4gKiBhbGwgY29waWVzIG9yIHN1YnN0YW50aWFsIHBvcnRpb25zIG9mIHRoZSBTb2Z0d2FyZS5cbiAqXG4gKiBUSEUgU09GVFdBUkUgSVMgUFJPVklERUQgXCJBUyBJU1wiLCBXSVRIT1VUIFdBUlJBTlRZIE9GIEFOWSBLSU5ELCBFWFBSRVNTIE9SXG4gKiBJTVBMSUVELCBJTkNMVURJTkcgQlVUIE5PVCBMSU1JVEVEIFRPIFRIRSBXQVJSQU5USUVTIE9GIE1FUkNIQU5UQUJJTElUWSxcbiAqIEZJVE5FU1MgRk9SIEEgUEFSVElDVUxBUiBQVVJQT1NFIEFORCBOT05JTkZSSU5HRU1FTlQuIElOIE5PIEVWRU5UIFNIQUxMIFRIRVxuICogQVVUSE9SUyBPUiBDT1BZUklHSFQgSE9MREVSUyBCRSBMSUFCTEUgRk9SIEFOWSBDTEFJTSwgREFNQUdFUyBPUiBPVEhFUlxuICogTElBQklMSVRZLCBXSEVUSEVSIElOIEFOIEFDVElPTiBPRiBDT05UUkFDVCwgVE9SVCBPUiBPVEhFUldJU0UsIEFSSVNJTkcgRlJPTSxcbiAqIE9VVCBPRiBPUiBJTiBDT05ORUNUSU9OIFdJVEggVEhFIFNPRlRXQVJFIE9SIFRIRSBVU0UgT1IgT1RIRVIgREVBTElOR1MgSU5cbiAqIFRIRSBTT0ZUV0FSRS5cbiAqL1xuXG4vKipcbiAqIGNvbGxhcHNlV2hpdGVzcGFjZShvcHRpb25zKSByZW1vdmVzIGV4dHJhbmVvdXMgd2hpdGVzcGFjZSBmcm9tIGFuIHRoZSBnaXZlbiBlbGVtZW50LlxuICpcbiAqIEBwYXJhbSB7T2JqZWN0fSBvcHRpb25zXG4gKi9cbmZ1bmN0aW9uIGNvbGxhcHNlV2hpdGVzcGFjZShvcHRpb25zKSB7XG4gIHZhciBlbGVtZW50ID0gb3B0aW9ucy5lbGVtZW50O1xuICB2YXIgaXNCbG9jayA9IG9wdGlvbnMuaXNCbG9jaztcbiAgdmFyIGlzVm9pZCA9IG9wdGlvbnMuaXNWb2lkO1xuICB2YXIgaXNQcmUgPSBvcHRpb25zLmlzUHJlIHx8IGZ1bmN0aW9uIChub2RlKSB7XG4gICAgcmV0dXJuIG5vZGUubm9kZU5hbWUgPT09ICdQUkUnO1xuICB9O1xuICBpZiAoIWVsZW1lbnQuZmlyc3RDaGlsZCB8fCBpc1ByZShlbGVtZW50KSkgcmV0dXJuO1xuICB2YXIgcHJldlRleHQgPSBudWxsO1xuICB2YXIga2VlcExlYWRpbmdXcyA9IGZhbHNlO1xuICB2YXIgcHJldiA9IG51bGw7XG4gIHZhciBub2RlID0gbmV4dChwcmV2LCBlbGVtZW50LCBpc1ByZSk7XG4gIHdoaWxlIChub2RlICE9PSBlbGVtZW50KSB7XG4gICAgaWYgKG5vZGUubm9kZVR5cGUgPT09IDMgfHwgbm9kZS5ub2RlVHlwZSA9PT0gNCkge1xuICAgICAgLy8gTm9kZS5URVhUX05PREUgb3IgTm9kZS5DREFUQV9TRUNUSU9OX05PREVcbiAgICAgIHZhciB0ZXh0ID0gbm9kZS5kYXRhLnJlcGxhY2UoL1sgXFxyXFxuXFx0XSsvZywgJyAnKTtcbiAgICAgIGlmICgoIXByZXZUZXh0IHx8IC8gJC8udGVzdChwcmV2VGV4dC5kYXRhKSkgJiYgIWtlZXBMZWFkaW5nV3MgJiYgdGV4dFswXSA9PT0gJyAnKSB7XG4gICAgICAgIHRleHQgPSB0ZXh0LnN1YnN0cigxKTtcbiAgICAgIH1cblxuICAgICAgLy8gYHRleHRgIG1pZ2h0IGJlIGVtcHR5IGF0IHRoaXMgcG9pbnQuXG4gICAgICBpZiAoIXRleHQpIHtcbiAgICAgICAgbm9kZSA9IHJlbW92ZShub2RlKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBub2RlLmRhdGEgPSB0ZXh0O1xuICAgICAgcHJldlRleHQgPSBub2RlO1xuICAgIH0gZWxzZSBpZiAobm9kZS5ub2RlVHlwZSA9PT0gMSkge1xuICAgICAgLy8gTm9kZS5FTEVNRU5UX05PREVcbiAgICAgIGlmIChpc0Jsb2NrKG5vZGUpIHx8IG5vZGUubm9kZU5hbWUgPT09ICdCUicpIHtcbiAgICAgICAgaWYgKHByZXZUZXh0KSB7XG4gICAgICAgICAgcHJldlRleHQuZGF0YSA9IHByZXZUZXh0LmRhdGEucmVwbGFjZSgvICQvLCAnJyk7XG4gICAgICAgIH1cbiAgICAgICAgcHJldlRleHQgPSBudWxsO1xuICAgICAgICBrZWVwTGVhZGluZ1dzID0gZmFsc2U7XG4gICAgICB9IGVsc2UgaWYgKGlzVm9pZChub2RlKSB8fCBpc1ByZShub2RlKSkge1xuICAgICAgICAvLyBBdm9pZCB0cmltbWluZyBzcGFjZSBhcm91bmQgbm9uLWJsb2NrLCBub24tQlIgdm9pZCBlbGVtZW50cyBhbmQgaW5saW5lIFBSRS5cbiAgICAgICAgcHJldlRleHQgPSBudWxsO1xuICAgICAgICBrZWVwTGVhZGluZ1dzID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSBpZiAocHJldlRleHQpIHtcbiAgICAgICAgLy8gRHJvcCBwcm90ZWN0aW9uIGlmIHNldCBwcmV2aW91c2x5LlxuICAgICAgICBrZWVwTGVhZGluZ1dzID0gZmFsc2U7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIG5vZGUgPSByZW1vdmUobm9kZSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG4gICAgdmFyIG5leHROb2RlID0gbmV4dChwcmV2LCBub2RlLCBpc1ByZSk7XG4gICAgcHJldiA9IG5vZGU7XG4gICAgbm9kZSA9IG5leHROb2RlO1xuICB9XG4gIGlmIChwcmV2VGV4dCkge1xuICAgIHByZXZUZXh0LmRhdGEgPSBwcmV2VGV4dC5kYXRhLnJlcGxhY2UoLyAkLywgJycpO1xuICAgIGlmICghcHJldlRleHQuZGF0YSkge1xuICAgICAgcmVtb3ZlKHByZXZUZXh0KTtcbiAgICB9XG4gIH1cbn1cblxuLyoqXG4gKiByZW1vdmUobm9kZSkgcmVtb3ZlcyB0aGUgZ2l2ZW4gbm9kZSBmcm9tIHRoZSBET00gYW5kIHJldHVybnMgdGhlXG4gKiBuZXh0IG5vZGUgaW4gdGhlIHNlcXVlbmNlLlxuICpcbiAqIEBwYXJhbSB7Tm9kZX0gbm9kZVxuICogQHJldHVybiB7Tm9kZX0gbm9kZVxuICovXG5mdW5jdGlvbiByZW1vdmUobm9kZSkge1xuICB2YXIgbmV4dCA9IG5vZGUubmV4dFNpYmxpbmcgfHwgbm9kZS5wYXJlbnROb2RlO1xuICBub2RlLnBhcmVudE5vZGUucmVtb3ZlQ2hpbGQobm9kZSk7XG4gIHJldHVybiBuZXh0O1xufVxuXG4vKipcbiAqIG5leHQocHJldiwgY3VycmVudCwgaXNQcmUpIHJldHVybnMgdGhlIG5leHQgbm9kZSBpbiB0aGUgc2VxdWVuY2UsIGdpdmVuIHRoZVxuICogY3VycmVudCBhbmQgcHJldmlvdXMgbm9kZXMuXG4gKlxuICogQHBhcmFtIHtOb2RlfSBwcmV2XG4gKiBAcGFyYW0ge05vZGV9IGN1cnJlbnRcbiAqIEBwYXJhbSB7RnVuY3Rpb259IGlzUHJlXG4gKiBAcmV0dXJuIHtOb2RlfVxuICovXG5mdW5jdGlvbiBuZXh0KHByZXYsIGN1cnJlbnQsIGlzUHJlKSB7XG4gIGlmIChwcmV2ICYmIHByZXYucGFyZW50Tm9kZSA9PT0gY3VycmVudCB8fCBpc1ByZShjdXJyZW50KSkge1xuICAgIHJldHVybiBjdXJyZW50Lm5leHRTaWJsaW5nIHx8IGN1cnJlbnQucGFyZW50Tm9kZTtcbiAgfVxuICByZXR1cm4gY3VycmVudC5maXJzdENoaWxkIHx8IGN1cnJlbnQubmV4dFNpYmxpbmcgfHwgY3VycmVudC5wYXJlbnROb2RlO1xufVxuXG4vKlxuICogU2V0IHVwIHdpbmRvdyBmb3IgTm9kZS5qc1xuICovXG5cbnZhciByb290ID0gdHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgPyB3aW5kb3cgOiB7fTtcblxuLypcbiAqIFBhcnNpbmcgSFRNTCBzdHJpbmdzXG4gKi9cblxuZnVuY3Rpb24gY2FuUGFyc2VIVE1MTmF0aXZlbHkoKSB7XG4gIHZhciBQYXJzZXIgPSByb290LkRPTVBhcnNlcjtcbiAgdmFyIGNhblBhcnNlID0gZmFsc2U7XG5cbiAgLy8gQWRhcHRlZCBmcm9tIGh0dHBzOi8vZ2lzdC5naXRodWIuY29tLzExMjkwMzFcbiAgLy8gRmlyZWZveC9PcGVyYS9JRSB0aHJvdyBlcnJvcnMgb24gdW5zdXBwb3J0ZWQgdHlwZXNcbiAgdHJ5IHtcbiAgICAvLyBXZWJLaXQgcmV0dXJucyBudWxsIG9uIHVuc3VwcG9ydGVkIHR5cGVzXG4gICAgaWYgKG5ldyBQYXJzZXIoKS5wYXJzZUZyb21TdHJpbmcoJycsICd0ZXh0L2h0bWwnKSkge1xuICAgICAgY2FuUGFyc2UgPSB0cnVlO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge31cbiAgcmV0dXJuIGNhblBhcnNlO1xufVxuZnVuY3Rpb24gY3JlYXRlSFRNTFBhcnNlcigpIHtcbiAgdmFyIFBhcnNlciA9IGZ1bmN0aW9uICgpIHt9O1xuICB7XG4gICAgaWYgKHNob3VsZFVzZUFjdGl2ZVgoKSkge1xuICAgICAgUGFyc2VyLnByb3RvdHlwZS5wYXJzZUZyb21TdHJpbmcgPSBmdW5jdGlvbiAoc3RyaW5nKSB7XG4gICAgICAgIHZhciBkb2MgPSBuZXcgd2luZG93LkFjdGl2ZVhPYmplY3QoJ2h0bWxmaWxlJyk7XG4gICAgICAgIGRvYy5kZXNpZ25Nb2RlID0gJ29uJzsgLy8gZGlzYWJsZSBvbi1wYWdlIHNjcmlwdHNcbiAgICAgICAgZG9jLm9wZW4oKTtcbiAgICAgICAgZG9jLndyaXRlKHN0cmluZyk7XG4gICAgICAgIGRvYy5jbG9zZSgpO1xuICAgICAgICByZXR1cm4gZG9jO1xuICAgICAgfTtcbiAgICB9IGVsc2Uge1xuICAgICAgUGFyc2VyLnByb3RvdHlwZS5wYXJzZUZyb21TdHJpbmcgPSBmdW5jdGlvbiAoc3RyaW5nKSB7XG4gICAgICAgIHZhciBkb2MgPSBkb2N1bWVudC5pbXBsZW1lbnRhdGlvbi5jcmVhdGVIVE1MRG9jdW1lbnQoJycpO1xuICAgICAgICBkb2Mub3BlbigpO1xuICAgICAgICBkb2Mud3JpdGUoc3RyaW5nKTtcbiAgICAgICAgZG9jLmNsb3NlKCk7XG4gICAgICAgIHJldHVybiBkb2M7XG4gICAgICB9O1xuICAgIH1cbiAgfVxuICByZXR1cm4gUGFyc2VyO1xufVxuZnVuY3Rpb24gc2hvdWxkVXNlQWN0aXZlWCgpIHtcbiAgdmFyIHVzZUFjdGl2ZVggPSBmYWxzZTtcbiAgdHJ5IHtcbiAgICBkb2N1bWVudC5pbXBsZW1lbnRhdGlvbi5jcmVhdGVIVE1MRG9jdW1lbnQoJycpLm9wZW4oKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGlmIChyb290LkFjdGl2ZVhPYmplY3QpIHVzZUFjdGl2ZVggPSB0cnVlO1xuICB9XG4gIHJldHVybiB1c2VBY3RpdmVYO1xufVxudmFyIEhUTUxQYXJzZXIgPSBjYW5QYXJzZUhUTUxOYXRpdmVseSgpID8gcm9vdC5ET01QYXJzZXIgOiBjcmVhdGVIVE1MUGFyc2VyKCk7XG5cbmZ1bmN0aW9uIFJvb3ROb2RlKGlucHV0LCBvcHRpb25zKSB7XG4gIHZhciByb290O1xuICBpZiAodHlwZW9mIGlucHV0ID09PSAnc3RyaW5nJykge1xuICAgIHZhciBkb2MgPSBodG1sUGFyc2VyKCkucGFyc2VGcm9tU3RyaW5nKFxuICAgIC8vIERPTSBwYXJzZXJzIGFycmFuZ2UgZWxlbWVudHMgaW4gdGhlIDxoZWFkPiBhbmQgPGJvZHk+LlxuICAgIC8vIFdyYXBwaW5nIGluIGEgY3VzdG9tIGVsZW1lbnQgZW5zdXJlcyBlbGVtZW50cyBhcmUgcmVsaWFibHkgYXJyYW5nZWQgaW5cbiAgICAvLyBhIHNpbmdsZSBlbGVtZW50LlxuICAgICc8eC10dXJuZG93biBpZD1cInR1cm5kb3duLXJvb3RcIj4nICsgaW5wdXQgKyAnPC94LXR1cm5kb3duPicsICd0ZXh0L2h0bWwnKTtcbiAgICByb290ID0gZG9jLmdldEVsZW1lbnRCeUlkKCd0dXJuZG93bi1yb290Jyk7XG4gIH0gZWxzZSB7XG4gICAgcm9vdCA9IGlucHV0LmNsb25lTm9kZSh0cnVlKTtcbiAgfVxuICBjb2xsYXBzZVdoaXRlc3BhY2Uoe1xuICAgIGVsZW1lbnQ6IHJvb3QsXG4gICAgaXNCbG9jazogaXNCbG9jayxcbiAgICBpc1ZvaWQ6IGlzVm9pZCxcbiAgICBpc1ByZTogb3B0aW9ucy5wcmVmb3JtYXR0ZWRDb2RlID8gaXNQcmVPckNvZGUgOiBudWxsXG4gIH0pO1xuICByZXR1cm4gcm9vdDtcbn1cbnZhciBfaHRtbFBhcnNlcjtcbmZ1bmN0aW9uIGh0bWxQYXJzZXIoKSB7XG4gIF9odG1sUGFyc2VyID0gX2h0bWxQYXJzZXIgfHwgbmV3IEhUTUxQYXJzZXIoKTtcbiAgcmV0dXJuIF9odG1sUGFyc2VyO1xufVxuZnVuY3Rpb24gaXNQcmVPckNvZGUobm9kZSkge1xuICByZXR1cm4gbm9kZS5ub2RlTmFtZSA9PT0gJ1BSRScgfHwgbm9kZS5ub2RlTmFtZSA9PT0gJ0NPREUnO1xufVxuXG5mdW5jdGlvbiBOb2RlKG5vZGUsIG9wdGlvbnMpIHtcbiAgbm9kZS5pc0Jsb2NrID0gaXNCbG9jayhub2RlKTtcbiAgbm9kZS5pc0NvZGUgPSBub2RlLm5vZGVOYW1lID09PSAnQ09ERScgfHwgbm9kZS5wYXJlbnROb2RlLmlzQ29kZTtcbiAgbm9kZS5pc0JsYW5rID0gaXNCbGFuayhub2RlKTtcbiAgbm9kZS5mbGFua2luZ1doaXRlc3BhY2UgPSBmbGFua2luZ1doaXRlc3BhY2Uobm9kZSwgb3B0aW9ucyk7XG4gIHJldHVybiBub2RlO1xufVxuZnVuY3Rpb24gaXNCbGFuayhub2RlKSB7XG4gIHJldHVybiAhaXNWb2lkKG5vZGUpICYmICFpc01lYW5pbmdmdWxXaGVuQmxhbmsobm9kZSkgJiYgL15cXHMqJC9pLnRlc3Qobm9kZS50ZXh0Q29udGVudCkgJiYgIWhhc1ZvaWQobm9kZSkgJiYgIWhhc01lYW5pbmdmdWxXaGVuQmxhbmsobm9kZSk7XG59XG5mdW5jdGlvbiBmbGFua2luZ1doaXRlc3BhY2Uobm9kZSwgb3B0aW9ucykge1xuICBpZiAobm9kZS5pc0Jsb2NrIHx8IG9wdGlvbnMucHJlZm9ybWF0dGVkQ29kZSAmJiBub2RlLmlzQ29kZSkge1xuICAgIHJldHVybiB7XG4gICAgICBsZWFkaW5nOiAnJyxcbiAgICAgIHRyYWlsaW5nOiAnJ1xuICAgIH07XG4gIH1cbiAgdmFyIGVkZ2VzID0gZWRnZVdoaXRlc3BhY2Uobm9kZS50ZXh0Q29udGVudCk7XG5cbiAgLy8gYWJhbmRvbiBsZWFkaW5nIEFTQ0lJIFdTIGlmIGxlZnQtZmxhbmtlZCBieSBBU0NJSSBXU1xuICBpZiAoZWRnZXMubGVhZGluZ0FzY2lpICYmIGlzRmxhbmtlZEJ5V2hpdGVzcGFjZSgnbGVmdCcsIG5vZGUsIG9wdGlvbnMpKSB7XG4gICAgZWRnZXMubGVhZGluZyA9IGVkZ2VzLmxlYWRpbmdOb25Bc2NpaTtcbiAgfVxuXG4gIC8vIGFiYW5kb24gdHJhaWxpbmcgQVNDSUkgV1MgaWYgcmlnaHQtZmxhbmtlZCBieSBBU0NJSSBXU1xuICBpZiAoZWRnZXMudHJhaWxpbmdBc2NpaSAmJiBpc0ZsYW5rZWRCeVdoaXRlc3BhY2UoJ3JpZ2h0Jywgbm9kZSwgb3B0aW9ucykpIHtcbiAgICBlZGdlcy50cmFpbGluZyA9IGVkZ2VzLnRyYWlsaW5nTm9uQXNjaWk7XG4gIH1cbiAgcmV0dXJuIHtcbiAgICBsZWFkaW5nOiBlZGdlcy5sZWFkaW5nLFxuICAgIHRyYWlsaW5nOiBlZGdlcy50cmFpbGluZ1xuICB9O1xufVxuZnVuY3Rpb24gZWRnZVdoaXRlc3BhY2Uoc3RyaW5nKSB7XG4gIHZhciBtID0gc3RyaW5nLm1hdGNoKC9eKChbIFxcdFxcclxcbl0qKShcXHMqKSkoPzooPz1cXFMpW1xcc1xcU10qXFxTKT8oKFxccyo/KShbIFxcdFxcclxcbl0qKSkkLyk7XG4gIHJldHVybiB7XG4gICAgbGVhZGluZzogbVsxXSxcbiAgICAvLyB3aG9sZSBzdHJpbmcgZm9yIHdoaXRlc3BhY2Utb25seSBzdHJpbmdzXG4gICAgbGVhZGluZ0FzY2lpOiBtWzJdLFxuICAgIGxlYWRpbmdOb25Bc2NpaTogbVszXSxcbiAgICB0cmFpbGluZzogbVs0XSxcbiAgICAvLyBlbXB0eSBmb3Igd2hpdGVzcGFjZS1vbmx5IHN0cmluZ3NcbiAgICB0cmFpbGluZ05vbkFzY2lpOiBtWzVdLFxuICAgIHRyYWlsaW5nQXNjaWk6IG1bNl1cbiAgfTtcbn1cbmZ1bmN0aW9uIGlzRmxhbmtlZEJ5V2hpdGVzcGFjZShzaWRlLCBub2RlLCBvcHRpb25zKSB7XG4gIHZhciBzaWJsaW5nO1xuICB2YXIgcmVnRXhwO1xuICB2YXIgaXNGbGFua2VkO1xuICBpZiAoc2lkZSA9PT0gJ2xlZnQnKSB7XG4gICAgc2libGluZyA9IG5vZGUucHJldmlvdXNTaWJsaW5nO1xuICAgIHJlZ0V4cCA9IC8gJC87XG4gIH0gZWxzZSB7XG4gICAgc2libGluZyA9IG5vZGUubmV4dFNpYmxpbmc7XG4gICAgcmVnRXhwID0gL14gLztcbiAgfVxuICBpZiAoc2libGluZykge1xuICAgIGlmIChzaWJsaW5nLm5vZGVUeXBlID09PSAzKSB7XG4gICAgICBpc0ZsYW5rZWQgPSByZWdFeHAudGVzdChzaWJsaW5nLm5vZGVWYWx1ZSk7XG4gICAgfSBlbHNlIGlmIChvcHRpb25zLnByZWZvcm1hdHRlZENvZGUgJiYgc2libGluZy5ub2RlTmFtZSA9PT0gJ0NPREUnKSB7XG4gICAgICBpc0ZsYW5rZWQgPSBmYWxzZTtcbiAgICB9IGVsc2UgaWYgKHNpYmxpbmcubm9kZVR5cGUgPT09IDEgJiYgIWlzQmxvY2soc2libGluZykpIHtcbiAgICAgIGlzRmxhbmtlZCA9IHJlZ0V4cC50ZXN0KHNpYmxpbmcudGV4dENvbnRlbnQpO1xuICAgIH1cbiAgfVxuICByZXR1cm4gaXNGbGFua2VkO1xufVxuXG52YXIgcmVkdWNlID0gQXJyYXkucHJvdG90eXBlLnJlZHVjZTtcbmZ1bmN0aW9uIFR1cm5kb3duU2VydmljZShvcHRpb25zKSB7XG4gIGlmICghKHRoaXMgaW5zdGFuY2VvZiBUdXJuZG93blNlcnZpY2UpKSByZXR1cm4gbmV3IFR1cm5kb3duU2VydmljZShvcHRpb25zKTtcbiAgdmFyIGRlZmF1bHRzID0ge1xuICAgIHJ1bGVzOiBydWxlcyxcbiAgICBoZWFkaW5nU3R5bGU6ICdzZXRleHQnLFxuICAgIGhyOiAnKiAqIConLFxuICAgIGJ1bGxldExpc3RNYXJrZXI6ICcqJyxcbiAgICBjb2RlQmxvY2tTdHlsZTogJ2luZGVudGVkJyxcbiAgICBmZW5jZTogJ2BgYCcsXG4gICAgZW1EZWxpbWl0ZXI6ICdfJyxcbiAgICBzdHJvbmdEZWxpbWl0ZXI6ICcqKicsXG4gICAgbGlua1N0eWxlOiAnaW5saW5lZCcsXG4gICAgbGlua1JlZmVyZW5jZVN0eWxlOiAnZnVsbCcsXG4gICAgYnI6ICcgICcsXG4gICAgcHJlZm9ybWF0dGVkQ29kZTogZmFsc2UsXG4gICAgYmxhbmtSZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICAgIHJldHVybiBub2RlLmlzQmxvY2sgPyAnXFxuXFxuJyA6ICcnO1xuICAgIH0sXG4gICAga2VlcFJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgICAgcmV0dXJuIG5vZGUuaXNCbG9jayA/ICdcXG5cXG4nICsgbm9kZS5vdXRlckhUTUwgKyAnXFxuXFxuJyA6IG5vZGUub3V0ZXJIVE1MO1xuICAgIH0sXG4gICAgZGVmYXVsdFJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgICAgcmV0dXJuIG5vZGUuaXNCbG9jayA/ICdcXG5cXG4nICsgY29udGVudCArICdcXG5cXG4nIDogY29udGVudDtcbiAgICB9XG4gIH07XG4gIHRoaXMub3B0aW9ucyA9IGV4dGVuZCh7fSwgZGVmYXVsdHMsIG9wdGlvbnMpO1xuICB0aGlzLnJ1bGVzID0gbmV3IFJ1bGVzKHRoaXMub3B0aW9ucyk7XG59XG5UdXJuZG93blNlcnZpY2UucHJvdG90eXBlID0ge1xuICAvKipcbiAgICogVGhlIGVudHJ5IHBvaW50IGZvciBjb252ZXJ0aW5nIGEgc3RyaW5nIG9yIERPTSBub2RlIHRvIE1hcmtkb3duXG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtTdHJpbmd8SFRNTEVsZW1lbnR9IGlucHV0IFRoZSBzdHJpbmcgb3IgRE9NIG5vZGUgdG8gY29udmVydFxuICAgKiBAcmV0dXJucyBBIE1hcmtkb3duIHJlcHJlc2VudGF0aW9uIG9mIHRoZSBpbnB1dFxuICAgKiBAdHlwZSBTdHJpbmdcbiAgICovXG5cbiAgdHVybmRvd246IGZ1bmN0aW9uIChpbnB1dCkge1xuICAgIGlmICghY2FuQ29udmVydChpbnB1dCkpIHtcbiAgICAgIHRocm93IG5ldyBUeXBlRXJyb3IoaW5wdXQgKyAnIGlzIG5vdCBhIHN0cmluZywgb3IgYW4gZWxlbWVudC9kb2N1bWVudC9mcmFnbWVudCBub2RlLicpO1xuICAgIH1cbiAgICBpZiAoaW5wdXQgPT09ICcnKSByZXR1cm4gJyc7XG4gICAgdmFyIG91dHB1dCA9IHByb2Nlc3MuY2FsbCh0aGlzLCBuZXcgUm9vdE5vZGUoaW5wdXQsIHRoaXMub3B0aW9ucykpO1xuICAgIHJldHVybiBwb3N0UHJvY2Vzcy5jYWxsKHRoaXMsIG91dHB1dCk7XG4gIH0sXG4gIC8qKlxuICAgKiBBZGQgb25lIG9yIG1vcmUgcGx1Z2luc1xuICAgKiBAcHVibGljXG4gICAqIEBwYXJhbSB7RnVuY3Rpb258QXJyYXl9IHBsdWdpbiBUaGUgcGx1Z2luIG9yIGFycmF5IG9mIHBsdWdpbnMgdG8gYWRkXG4gICAqIEByZXR1cm5zIFRoZSBUdXJuZG93biBpbnN0YW5jZSBmb3IgY2hhaW5pbmdcbiAgICogQHR5cGUgT2JqZWN0XG4gICAqL1xuXG4gIHVzZTogZnVuY3Rpb24gKHBsdWdpbikge1xuICAgIGlmIChBcnJheS5pc0FycmF5KHBsdWdpbikpIHtcbiAgICAgIGZvciAodmFyIGkgPSAwOyBpIDwgcGx1Z2luLmxlbmd0aDsgaSsrKSB0aGlzLnVzZShwbHVnaW5baV0pO1xuICAgIH0gZWxzZSBpZiAodHlwZW9mIHBsdWdpbiA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgcGx1Z2luKHRoaXMpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdwbHVnaW4gbXVzdCBiZSBhIEZ1bmN0aW9uIG9yIGFuIEFycmF5IG9mIEZ1bmN0aW9ucycpO1xuICAgIH1cbiAgICByZXR1cm4gdGhpcztcbiAgfSxcbiAgLyoqXG4gICAqIEFkZHMgYSBydWxlXG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtTdHJpbmd9IGtleSBUaGUgdW5pcXVlIGtleSBvZiB0aGUgcnVsZVxuICAgKiBAcGFyYW0ge09iamVjdH0gcnVsZSBUaGUgcnVsZVxuICAgKiBAcmV0dXJucyBUaGUgVHVybmRvd24gaW5zdGFuY2UgZm9yIGNoYWluaW5nXG4gICAqIEB0eXBlIE9iamVjdFxuICAgKi9cblxuICBhZGRSdWxlOiBmdW5jdGlvbiAoa2V5LCBydWxlKSB7XG4gICAgdGhpcy5ydWxlcy5hZGQoa2V5LCBydWxlKTtcbiAgICByZXR1cm4gdGhpcztcbiAgfSxcbiAgLyoqXG4gICAqIEtlZXAgYSBub2RlIChhcyBIVE1MKSB0aGF0IG1hdGNoZXMgdGhlIGZpbHRlclxuICAgKiBAcHVibGljXG4gICAqIEBwYXJhbSB7U3RyaW5nfEFycmF5fEZ1bmN0aW9ufSBmaWx0ZXIgVGhlIHVuaXF1ZSBrZXkgb2YgdGhlIHJ1bGVcbiAgICogQHJldHVybnMgVGhlIFR1cm5kb3duIGluc3RhbmNlIGZvciBjaGFpbmluZ1xuICAgKiBAdHlwZSBPYmplY3RcbiAgICovXG5cbiAga2VlcDogZnVuY3Rpb24gKGZpbHRlcikge1xuICAgIHRoaXMucnVsZXMua2VlcChmaWx0ZXIpO1xuICAgIHJldHVybiB0aGlzO1xuICB9LFxuICAvKipcbiAgICogUmVtb3ZlIGEgbm9kZSB0aGF0IG1hdGNoZXMgdGhlIGZpbHRlclxuICAgKiBAcHVibGljXG4gICAqIEBwYXJhbSB7U3RyaW5nfEFycmF5fEZ1bmN0aW9ufSBmaWx0ZXIgVGhlIHVuaXF1ZSBrZXkgb2YgdGhlIHJ1bGVcbiAgICogQHJldHVybnMgVGhlIFR1cm5kb3duIGluc3RhbmNlIGZvciBjaGFpbmluZ1xuICAgKiBAdHlwZSBPYmplY3RcbiAgICovXG5cbiAgcmVtb3ZlOiBmdW5jdGlvbiAoZmlsdGVyKSB7XG4gICAgdGhpcy5ydWxlcy5yZW1vdmUoZmlsdGVyKTtcbiAgICByZXR1cm4gdGhpcztcbiAgfSxcbiAgLyoqXG4gICAqIEVzY2FwZXMgTWFya2Rvd24gc3ludGF4XG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtTdHJpbmd9IHN0cmluZyBUaGUgc3RyaW5nIHRvIGVzY2FwZVxuICAgKiBAcmV0dXJucyBBIHN0cmluZyB3aXRoIE1hcmtkb3duIHN5bnRheCBlc2NhcGVkXG4gICAqIEB0eXBlIFN0cmluZ1xuICAgKi9cblxuICBlc2NhcGU6IGZ1bmN0aW9uIChzdHJpbmcpIHtcbiAgICByZXR1cm4gZXNjYXBlTWFya2Rvd24oc3RyaW5nKTtcbiAgfVxufTtcblxuLyoqXG4gKiBSZWR1Y2VzIGEgRE9NIG5vZGUgZG93biB0byBpdHMgTWFya2Rvd24gc3RyaW5nIGVxdWl2YWxlbnRcbiAqIEBwcml2YXRlXG4gKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBwYXJlbnROb2RlIFRoZSBub2RlIHRvIGNvbnZlcnRcbiAqIEByZXR1cm5zIEFjY3VtdWxhdG9yIHdpdGggTWFya2Rvd24gcmVwcmVzZW50YXRpb24gcGFydHMgb2YgdGhlIG5vZGVcbiAqIEB0eXBlIEFycmF5XG4gKi9cblxuZnVuY3Rpb24gcHJvY2VzcyhwYXJlbnROb2RlKSB7XG4gIHZhciBzZWxmID0gdGhpcztcbiAgcmV0dXJuIHJlZHVjZS5jYWxsKHBhcmVudE5vZGUuY2hpbGROb2RlcywgZnVuY3Rpb24gKG91dHB1dCwgbm9kZSkge1xuICAgIG5vZGUgPSBuZXcgTm9kZShub2RlLCBzZWxmLm9wdGlvbnMpO1xuICAgIHZhciByZXBsYWNlbWVudCA9ICcnO1xuICAgIGlmIChub2RlLm5vZGVUeXBlID09PSAzKSB7XG4gICAgICByZXBsYWNlbWVudCA9IG5vZGUuaXNDb2RlID8gbm9kZS5ub2RlVmFsdWUgOiBzZWxmLmVzY2FwZShub2RlLm5vZGVWYWx1ZSk7XG4gICAgfSBlbHNlIGlmIChub2RlLm5vZGVUeXBlID09PSAxKSB7XG4gICAgICByZXBsYWNlbWVudCA9IHJlcGxhY2VtZW50Rm9yTm9kZS5jYWxsKHNlbGYsIG5vZGUpO1xuICAgIH1cbiAgICBqb2luKG91dHB1dCwgcmVwbGFjZW1lbnQpO1xuICAgIHJldHVybiBvdXRwdXQ7XG4gIH0sIFtdKTtcbn1cblxuLyoqXG4gKiBBcHBlbmRzIHN0cmluZ3MgYXMgZWFjaCBydWxlIHJlcXVpcmVzIGFuZCB0cmltcyB0aGUgb3V0cHV0XG4gKiBAcHJpdmF0ZVxuICogQHBhcmFtIHtBcnJheX0gb3V0cHV0IFRoZSBjb252ZXJzaW9uIG91dHB1dCBhY2N1bXVsYXRvclxuICogQHJldHVybnMgQSB0cmltbWVkIHZlcnNpb24gb2YgdGhlIG91cHV0XG4gKiBAdHlwZSBTdHJpbmdcbiAqL1xuXG5mdW5jdGlvbiBwb3N0UHJvY2VzcyhvdXRwdXQpIHtcbiAgdmFyIHNlbGYgPSB0aGlzO1xuICB0aGlzLnJ1bGVzLmZvckVhY2goZnVuY3Rpb24gKHJ1bGUpIHtcbiAgICBpZiAodHlwZW9mIHJ1bGUuYXBwZW5kID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBqb2luKG91dHB1dCwgcnVsZS5hcHBlbmQoc2VsZi5vcHRpb25zKSk7XG4gICAgfVxuICB9KTtcbiAgcmV0dXJuIG91dHB1dC5qb2luKCcnKS5yZXBsYWNlKC9eW1xcdFxcclxcbl0rLywgJycpLnJlcGxhY2UoL1tcXHRcXHJcXG5cXHNdKyQvLCAnJyk7XG59XG5cbi8qKlxuICogQ29udmVydHMgYW4gZWxlbWVudCBub2RlIHRvIGl0cyBNYXJrZG93biBlcXVpdmFsZW50XG4gKiBAcHJpdmF0ZVxuICogQHBhcmFtIHtIVE1MRWxlbWVudH0gbm9kZSBUaGUgbm9kZSB0byBjb252ZXJ0XG4gKiBAcmV0dXJucyBBIE1hcmtkb3duIHJlcHJlc2VudGF0aW9uIG9mIHRoZSBub2RlXG4gKiBAdHlwZSBTdHJpbmdcbiAqL1xuXG5mdW5jdGlvbiByZXBsYWNlbWVudEZvck5vZGUobm9kZSkge1xuICB2YXIgcnVsZSA9IHRoaXMucnVsZXMuZm9yTm9kZShub2RlKTtcbiAgdmFyIGNvbnRlbnQgPSBwcm9jZXNzLmNhbGwodGhpcywgbm9kZSkuam9pbignJyk7XG4gIHZhciB3aGl0ZXNwYWNlID0gbm9kZS5mbGFua2luZ1doaXRlc3BhY2U7XG4gIGlmICh3aGl0ZXNwYWNlLmxlYWRpbmcgfHwgd2hpdGVzcGFjZS50cmFpbGluZykgY29udGVudCA9IGNvbnRlbnQudHJpbSgpO1xuICByZXR1cm4gd2hpdGVzcGFjZS5sZWFkaW5nICsgcnVsZS5yZXBsYWNlbWVudChjb250ZW50LCBub2RlLCB0aGlzLm9wdGlvbnMpICsgd2hpdGVzcGFjZS50cmFpbGluZztcbn1cblxuLyoqXG4gKiBKb2lucyByZXBsYWNlbWVudCB3aXRoIHRoZSBjdXJyZW50IG91dHB1dCBhY2N1bXVsYXRvciB1c2luZyB0aGUgYXBwcm9wcmlhdGUgbnVtYmVyIG9mIG5ldyBsaW5lc1xuICogKG1ha2VzIHN1cmUgdGhlIG9ubHkgdHJhaWxpbmcgd2hpdGVzcGFjZSB3aWxsIGJlIGluIHRoZSBsYXN0IGFycmF5IGVsZW1lbnQpXG4gKiBAcHJpdmF0ZVxuICogQHBhcmFtIHtTdHJpbmd9IG91dHB1dCBUaGUgY3VycmVudCBjb252ZXJzaW9uIG91dHB1dCBhY2N1bXVsYXRvclxuICogQHBhcmFtIHtTdHJpbmd9IHJlcGxhY2VtZW50IFRoZSBzdHJpbmcgdG8gYXBwZW5kIHRvIHRoZSBvdXRwdXRcbiAqL1xuXG5mdW5jdGlvbiBqb2luKG91dHB1dCwgcmVwbGFjZW1lbnQpIHtcbiAgdmFyIHRhaWwgPSBvdXRwdXQucG9wKCkgfHwgJyc7XG4gIHZhciBzMSA9IHRyaW1UcmFpbGluZ05ld2xpbmVzKHRhaWwpO1xuICB2YXIgczIgPSB0cmltTGVhZGluZ05ld2xpbmVzKHJlcGxhY2VtZW50KTtcbiAgdmFyIG5scyA9IE1hdGgubWF4KHRhaWwubGVuZ3RoIC0gczEubGVuZ3RoLCByZXBsYWNlbWVudC5sZW5ndGggLSBzMi5sZW5ndGgpO1xuICB2YXIgc2VwYXJhdG9yID0gJ1xcblxcbicuc3Vic3RyaW5nKDAsIG5scyk7XG4gIGlmIChzMSkgb3V0cHV0LnB1c2goczEpO1xuICBpZiAoc2VwYXJhdG9yKSBvdXRwdXQucHVzaChzZXBhcmF0b3IpO1xuICBpZiAoczIpIG91dHB1dC5wdXNoKHMyKTtcbn1cblxuLyoqXG4gKiBEZXRlcm1pbmVzIHdoZXRoZXIgYW4gaW5wdXQgY2FuIGJlIGNvbnZlcnRlZFxuICogQHByaXZhdGVcbiAqIEBwYXJhbSB7U3RyaW5nfEhUTUxFbGVtZW50fSBpbnB1dCBEZXNjcmliZSB0aGlzIHBhcmFtZXRlclxuICogQHJldHVybnMgRGVzY3JpYmUgd2hhdCBpdCByZXR1cm5zXG4gKiBAdHlwZSBTdHJpbmd8T2JqZWN0fEFycmF5fEJvb2xlYW58TnVtYmVyXG4gKi9cblxuZnVuY3Rpb24gY2FuQ29udmVydChpbnB1dCkge1xuICByZXR1cm4gaW5wdXQgIT0gbnVsbCAmJiAodHlwZW9mIGlucHV0ID09PSAnc3RyaW5nJyB8fCBpbnB1dC5ub2RlVHlwZSAmJiAoaW5wdXQubm9kZVR5cGUgPT09IDEgfHwgaW5wdXQubm9kZVR5cGUgPT09IDkgfHwgaW5wdXQubm9kZVR5cGUgPT09IDExKSk7XG59XG5cbmV4cG9ydCB7IFR1cm5kb3duU2VydmljZSBhcyBkZWZhdWx0IH07XG4iLCAidmFyIGhpZ2hsaWdodFJlZ0V4cCA9IC9oaWdobGlnaHQtKD86KD86dGV4dHxzb3VyY2UpLSk/KFthLXowLTldKykvXG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIGhpZ2hsaWdodGVkQ29kZUJsb2NrICh0dXJuZG93blNlcnZpY2UpIHtcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2hpZ2hsaWdodGVkQ29kZUJsb2NrJywge1xuICAgIGZpbHRlcjogZnVuY3Rpb24gKG5vZGUpIHtcbiAgICAgIHZhciBmaXJzdENoaWxkID0gbm9kZS5maXJzdENoaWxkXG4gICAgICByZXR1cm4gKFxuICAgICAgICBub2RlLm5vZGVOYW1lID09PSAnRElWJyAmJlxuICAgICAgICBoaWdobGlnaHRSZWdFeHAudGVzdChub2RlLmNsYXNzTmFtZSkgJiZcbiAgICAgICAgZmlyc3RDaGlsZCAmJlxuICAgICAgICBmaXJzdENoaWxkLm5vZGVOYW1lID09PSAnUFJFJ1xuICAgICAgKVxuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgICB2YXIgY2xhc3NOYW1lID0gbm9kZS5jbGFzc05hbWUgfHwgJydcbiAgICAgIHZhciBsYW5ndWFnZSA9IChjbGFzc05hbWUubWF0Y2goaGlnaGxpZ2h0UmVnRXhwKSB8fCBbbnVsbCwgJyddKVsxXVxuXG4gICAgICByZXR1cm4gKFxuICAgICAgICAnXFxuXFxuJyArIG9wdGlvbnMuZmVuY2UgKyBsYW5ndWFnZSArICdcXG4nICtcbiAgICAgICAgbm9kZS5maXJzdENoaWxkLnRleHRDb250ZW50ICtcbiAgICAgICAgJ1xcbicgKyBvcHRpb25zLmZlbmNlICsgJ1xcblxcbidcbiAgICAgIClcbiAgICB9XG4gIH0pXG59XG4iLCAiZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gc3RyaWtldGhyb3VnaCAodHVybmRvd25TZXJ2aWNlKSB7XG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdzdHJpa2V0aHJvdWdoJywge1xuICAgIGZpbHRlcjogWydkZWwnLCAncycsICdzdHJpa2UnXSxcbiAgICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQpIHtcbiAgICAgIHJldHVybiAnfn4nICsgY29udGVudCArICd+fidcbiAgICB9XG4gIH0pXG59XG4iLCAidmFyIHJ1bGVzID0ge31cblxuLy8gSGVscGVyIGZ1bmN0aW9uIHRvIHNhZmVseSBnZXQgdGV4dCBjb250ZW50IGFuZCBjbGVhbiBpdFxuZnVuY3Rpb24gY2xlYW5DZWxsQ29udGVudChjb250ZW50KSB7XG4gIGlmICghY29udGVudCkgcmV0dXJuICcgICAnIC8vIERlZmF1bHQgZW1wdHkgY2VsbCBjb250ZW50XG4gIFxuICAvLyBDbGVhbiBhbmQgbm9ybWFsaXplIGNvbnRlbnRcbiAgbGV0IGNsZWFuZWQgPSBjb250ZW50XG4gICAgLnRyaW0oKVxuICAgIC5yZXBsYWNlKC9cXHMrL2csICcgJykgLy8gTm9ybWFsaXplIHdoaXRlc3BhY2VcbiAgICAucmVwbGFjZSgvXFx8L2csICdcXFxcfCcpIC8vIEVzY2FwZSBwaXBlc1xuICAgIC5yZXBsYWNlKC9cXFxcL2csICdcXFxcXFxcXCcpIC8vIEVzY2FwZSBiYWNrc2xhc2hlc1xuICAgIC5yZXBsYWNlKC9cXG4rL2csICcgJykgLy8gQ29udmVydCBuZXdsaW5lcyB0byBzcGFjZXNcbiAgICAucmVwbGFjZSgvXFxyKy9nLCAnICcpIC8vIENvbnZlcnQgY2FycmlhZ2UgcmV0dXJucyB0byBzcGFjZXNcbiAgXG4gIC8vIElmIGNvbnRlbnQgaXMgc3RpbGwgZW1wdHkgb3Igb25seSB3aGl0ZXNwYWNlLCBwcm92aWRlIGRlZmF1bHRcbiAgaWYgKCFjbGVhbmVkIHx8IGNsZWFuZWQubWF0Y2goL15cXHMqJC8pKSB7XG4gICAgcmV0dXJuICcgICAnXG4gIH1cbiAgXG4gIC8vIEVuc3VyZSBtaW5pbXVtIHdpZHRoIGZvciB0YWJsZSByZWFkYWJpbGl0eVxuICBpZiAoY2xlYW5lZC5sZW5ndGggPCAzKSB7XG4gICAgY2xlYW5lZCArPSAnICcucmVwZWF0KDMgLSBjbGVhbmVkLmxlbmd0aClcbiAgfVxuICBcbiAgcmV0dXJuIGNsZWFuZWRcbn1cblxuLy8gRW5oYW5jZWQgY2VsbCByZXBsYWNlbWVudCB3aXRoIGNvbHNwYW4gc3VwcG9ydFxuZnVuY3Rpb24gY2VsbChjb250ZW50LCBub2RlLCBpbmRleCkge1xuICBpZiAoaW5kZXggPT09IG51bGwgJiYgbm9kZSAmJiBub2RlLnBhcmVudE5vZGUpIHtcbiAgICBpbmRleCA9IEFycmF5LnByb3RvdHlwZS5pbmRleE9mLmNhbGwobm9kZS5wYXJlbnROb2RlLmNoaWxkTm9kZXMsIG5vZGUpXG4gIH1cbiAgaWYgKGluZGV4ID09PSBudWxsKSBpbmRleCA9IDBcbiAgXG4gIHZhciBwcmVmaXggPSAnICdcbiAgaWYgKGluZGV4ID09PSAwKSBwcmVmaXggPSAnfCAnXG4gIFxuICBsZXQgY2VsbENvbnRlbnQgPSBjbGVhbkNlbGxDb250ZW50KGNvbnRlbnQpXG4gIFxuICAvLyBIYW5kbGUgY29sc3BhbiBieSBhZGRpbmcgZXh0cmEgZW1wdHkgY2VsbHNcbiAgbGV0IGNvbHNwYW4gPSAxXG4gIGlmIChub2RlICYmIG5vZGUuZ2V0QXR0cmlidXRlKSB7XG4gICAgY29sc3BhbiA9IHBhcnNlSW50KG5vZGUuZ2V0QXR0cmlidXRlKCdjb2xzcGFuJykgfHwgJzEnLCAxMClcbiAgICBpZiAoaXNOYU4oY29sc3BhbikgfHwgY29sc3BhbiA8IDEpIGNvbHNwYW4gPSAxXG4gIH1cbiAgXG4gIGxldCByZXN1bHQgPSBwcmVmaXggKyBjZWxsQ29udGVudCArICcgfCdcbiAgXG4gIC8vIEFkZCBlbXB0eSBjZWxscyBmb3IgY29sc3BhblxuICBmb3IgKGxldCBpID0gMTsgaSA8IGNvbHNwYW47IGkrKykge1xuICAgIHJlc3VsdCArPSAnICAgfCdcbiAgfVxuICBcbiAgcmV0dXJuIHJlc3VsdFxufVxuXG4vLyBDaGVjayBpZiB0aGlzIGlzIGEgaGVhZGluZyByb3cgKGVuaGFuY2VkIGZvciBlZGdlIGNhc2VzKVxuZnVuY3Rpb24gaXNIZWFkaW5nUm93KHRyKSB7XG4gIGlmICghdHIgfHwgIXRyLnBhcmVudE5vZGUpIHJldHVybiBmYWxzZVxuICBcbiAgdmFyIHBhcmVudE5vZGUgPSB0ci5wYXJlbnROb2RlXG4gIFxuICAvLyBDaGVjayBpZiBwYXJlbnQgaXMgVEhFQURcbiAgaWYgKHBhcmVudE5vZGUubm9kZU5hbWUgPT09ICdUSEVBRCcpIHJldHVybiB0cnVlXG4gIFxuICAvLyBDaGVjayBpZiBpdCdzIHRoZSBmaXJzdCByb3cgYW5kIGNvbnRhaW5zIFRIIGVsZW1lbnRzXG4gIGlmIChwYXJlbnROb2RlLmZpcnN0Q2hpbGQgPT09IHRyICYmIFxuICAgICAgKHBhcmVudE5vZGUubm9kZU5hbWUgPT09ICdUQUJMRScgfHwgcGFyZW50Tm9kZS5ub2RlTmFtZSA9PT0gJ1RCT0RZJykpIHtcbiAgICBcbiAgICAvLyBDaGVjayBpZiBhbGwgY2hpbGQgbm9kZXMgYXJlIFRIIChpZ25vcmUgdGV4dCBub2RlcylcbiAgICB2YXIgY2VsbE5vZGVzID0gQXJyYXkucHJvdG90eXBlLmZpbHRlci5jYWxsKHRyLmNoaWxkTm9kZXMsIGZ1bmN0aW9uKG4pIHtcbiAgICAgIHJldHVybiBuLm5vZGVUeXBlID09PSAxIC8vIEVsZW1lbnQgbm9kZXMgb25seVxuICAgIH0pXG4gICAgXG4gICAgaWYgKGNlbGxOb2Rlcy5sZW5ndGggPT09IDApIHJldHVybiBmYWxzZVxuICAgIFxuICAgIHJldHVybiBBcnJheS5wcm90b3R5cGUuZXZlcnkuY2FsbChjZWxsTm9kZXMsIGZ1bmN0aW9uIChuKSB7IFxuICAgICAgcmV0dXJuIG4ubm9kZU5hbWUgPT09ICdUSCcgXG4gICAgfSlcbiAgfVxuICBcbiAgcmV0dXJuIGZhbHNlXG59XG5cbi8vIEdldCB0YWJsZSBjb2x1bW4gY291bnQgKGhhbmRsZXMgZWRnZSBjYXNlcylcbmZ1bmN0aW9uIGdldFRhYmxlQ29sQ291bnQodGFibGUpIHtcbiAgaWYgKCF0YWJsZSB8fCAhdGFibGUucm93cykgcmV0dXJuIDBcbiAgXG4gIGxldCBtYXhDb2xzID0gMFxuICBmb3IgKGxldCBpID0gMDsgaSA8IHRhYmxlLnJvd3MubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCByb3cgPSB0YWJsZS5yb3dzW2ldXG4gICAgaWYgKCFyb3cgfHwgIXJvdy5jaGlsZE5vZGVzKSBjb250aW51ZVxuICAgIFxuICAgIGxldCBjb2xDb3VudCA9IDBcbiAgICBmb3IgKGxldCBqID0gMDsgaiA8IHJvdy5jaGlsZE5vZGVzLmxlbmd0aDsgaisrKSB7XG4gICAgICBjb25zdCBjZWxsID0gcm93LmNoaWxkTm9kZXNbal1cbiAgICAgIGlmIChjZWxsLm5vZGVUeXBlID09PSAxICYmIChjZWxsLm5vZGVOYW1lID09PSAnVEQnIHx8IGNlbGwubm9kZU5hbWUgPT09ICdUSCcpKSB7XG4gICAgICAgIGNvbnN0IGNvbHNwYW4gPSBwYXJzZUludChjZWxsLmdldEF0dHJpYnV0ZSgnY29sc3BhbicpIHx8ICcxJywgMTApXG4gICAgICAgIGNvbENvdW50ICs9IGlzTmFOKGNvbHNwYW4pID8gMSA6IE1hdGgubWF4KDEsIGNvbHNwYW4pXG4gICAgICB9XG4gICAgfVxuICAgIFxuICAgIGlmIChjb2xDb3VudCA+IG1heENvbHMpIG1heENvbHMgPSBjb2xDb3VudFxuICB9XG4gIFxuICByZXR1cm4gbWF4Q29sc1xufVxuXG4vLyBDaGVjayBpZiB0YWJsZSBzaG91bGQgYmUgc2tpcHBlZCAodG9vIHNpbXBsZSBvciBtYWxmb3JtZWQpXG5mdW5jdGlvbiBzaG91bGRTa2lwVGFibGUodGFibGUpIHtcbiAgaWYgKCF0YWJsZSkgcmV0dXJuIHRydWVcbiAgXG4gIC8vIFNraXAgY29tcGxldGVseSBlbXB0eSB0YWJsZXNcbiAgaWYgKCF0YWJsZS5yb3dzIHx8IHRhYmxlLnJvd3MubGVuZ3RoID09PSAwKSByZXR1cm4gdHJ1ZVxuICBcbiAgLy8gQ291bnQgYWN0dWFsIGNvbnRlbnQgY2VsbHNcbiAgbGV0IGNvbnRlbnRDZWxscyA9IDBcbiAgbGV0IHRvdGFsQ2VsbHMgPSAwXG4gIFxuICBmb3IgKGxldCBpID0gMDsgaSA8IHRhYmxlLnJvd3MubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCByb3cgPSB0YWJsZS5yb3dzW2ldXG4gICAgaWYgKCFyb3cgfHwgIXJvdy5jaGlsZE5vZGVzKSBjb250aW51ZVxuICAgIFxuICAgIGZvciAobGV0IGogPSAwOyBqIDwgcm93LmNoaWxkTm9kZXMubGVuZ3RoOyBqKyspIHtcbiAgICAgIGNvbnN0IGNlbGwgPSByb3cuY2hpbGROb2Rlc1tqXVxuICAgICAgaWYgKGNlbGwubm9kZVR5cGUgPT09IDEgJiYgKGNlbGwubm9kZU5hbWUgPT09ICdURCcgfHwgY2VsbC5ub2RlTmFtZSA9PT0gJ1RIJykpIHtcbiAgICAgICAgdG90YWxDZWxscysrXG4gICAgICAgIGlmIChjZWxsLnRleHRDb250ZW50ICYmIGNlbGwudGV4dENvbnRlbnQudHJpbSgpKSB7XG4gICAgICAgICAgY29udGVudENlbGxzKytcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuICBcbiAgLy8gU2tpcCBpZiBubyBjZWxscyBvciBvbmx5IG9uZSBjZWxsIHdpdGggbm8gbWVhbmluZ2Z1bCBjb250ZW50XG4gIGlmICh0b3RhbENlbGxzID09PSAwKSByZXR1cm4gdHJ1ZVxuICBpZiAodG90YWxDZWxscyA9PT0gMSAmJiBjb250ZW50Q2VsbHMgPT09IDApIHJldHVybiB0cnVlXG4gIFxuICByZXR1cm4gZmFsc2Vcbn1cblxucnVsZXMudGFibGVDZWxsID0ge1xuICBmaWx0ZXI6IFsndGgnLCAndGQnXSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgcmV0dXJuIGNlbGwoY29udGVudCwgbm9kZSwgbnVsbClcbiAgfVxufVxuXG5ydWxlcy50YWJsZVJvdyA9IHtcbiAgZmlsdGVyOiAndHInLFxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICAvLyBTa2lwIGVtcHR5IHJvd3NcbiAgICBpZiAoIWNvbnRlbnQgfHwgIWNvbnRlbnQudHJpbSgpKSByZXR1cm4gJydcbiAgICBcbiAgICB2YXIgYm9yZGVyQ2VsbHMgPSAnJ1xuICAgIFxuICAgIC8vIEFkZCBzZXBhcmF0b3Igcm93IGZvciBoZWFkaW5nXG4gICAgaWYgKGlzSGVhZGluZ1Jvdyhub2RlKSkge1xuICAgICAgY29uc3QgdGFibGUgPSBub2RlLmNsb3Nlc3QoJ3RhYmxlJylcbiAgICAgIGlmICh0YWJsZSkge1xuICAgICAgICBjb25zdCBjb2xDb3VudCA9IGdldFRhYmxlQ29sQ291bnQodGFibGUpXG4gICAgICAgIFxuICAgICAgICBpZiAoY29sQ291bnQgPiAwKSB7XG4gICAgICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBjb2xDb3VudDsgaSsrKSB7XG4gICAgICAgICAgICBjb25zdCBwcmVmaXggPSBpID09PSAwID8gJ3wgJyA6ICcgJ1xuICAgICAgICAgICAgYm9yZGVyQ2VsbHMgKz0gcHJlZml4ICsgJy0tLScgKyAnIHwnXG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIFxuICAgIHJldHVybiAnXFxuJyArIGNvbnRlbnQgKyAoYm9yZGVyQ2VsbHMgPyAnXFxuJyArIGJvcmRlckNlbGxzIDogJycpXG4gIH1cbn1cblxucnVsZXMudGFibGUgPSB7XG4gIGZpbHRlcjogJ3RhYmxlJyxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgLy8gQ2hlY2sgaWYgdGFibGUgc2hvdWxkIGJlIHNraXBwZWRcbiAgICBpZiAoc2hvdWxkU2tpcFRhYmxlKG5vZGUpKSB7XG4gICAgICByZXR1cm4gJydcbiAgICB9XG4gICAgXG4gICAgLy8gQ2xlYW4gdXAgY29udGVudCAocmVtb3ZlIGV4dHJhIG5ld2xpbmVzKVxuICAgIGNvbnRlbnQgPSBjb250ZW50LnJlcGxhY2UoL1xcbisvZywgJ1xcbicpLnRyaW0oKVxuICAgIFxuICAgIC8vIElmIG5vIGNvbnRlbnQgYWZ0ZXIgY2xlYW5pbmcsIHJldHVybiBlbXB0eVxuICAgIGlmICghY29udGVudCkgcmV0dXJuICcnXG4gICAgXG4gICAgLy8gU3BsaXQgaW50byBsaW5lcyBhbmQgZmlsdGVyIG91dCBlbXB0eSBsaW5lc1xuICAgIGNvbnN0IGxpbmVzID0gY29udGVudC5zcGxpdCgnXFxuJykuZmlsdGVyKGxpbmUgPT4gbGluZS50cmltKCkpXG4gICAgXG4gICAgaWYgKGxpbmVzLmxlbmd0aCA9PT0gMCkgcmV0dXJuICcnXG4gICAgXG4gICAgLy8gQ2hlY2sgaWYgd2UgbmVlZCB0byBhZGQgYSBoZWFkZXIgcm93XG4gICAgY29uc3QgaGFzSGVhZGVyU2VwYXJhdG9yID0gbGluZXMubGVuZ3RoID49IDIgJiYgL1xcfFxccyotKy8udGVzdChsaW5lc1sxXSlcbiAgICBcbiAgICBsZXQgcmVzdWx0ID0gbGluZXMuam9pbignXFxuJylcbiAgICBcbiAgICAvLyBJZiBubyBoZWFkZXIgc2VwYXJhdG9yIGV4aXN0cywgYWRkIGEgc2ltcGxlIG9uZVxuICAgIGlmICghaGFzSGVhZGVyU2VwYXJhdG9yICYmIGxpbmVzLmxlbmd0aCA+PSAxKSB7XG4gICAgICBjb25zdCBmaXJzdExpbmUgPSBsaW5lc1swXVxuICAgICAgY29uc3QgY29sQ291bnQgPSAoZmlyc3RMaW5lLm1hdGNoKC9cXHwvZykgfHwgW10pLmxlbmd0aCAtIDFcbiAgICAgIFxuICAgICAgaWYgKGNvbENvdW50ID4gMCkge1xuICAgICAgICBsZXQgc2VwYXJhdG9yID0gJ3wnXG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY29sQ291bnQ7IGkrKykge1xuICAgICAgICAgIHNlcGFyYXRvciArPSAnIC0tLSB8J1xuICAgICAgICB9XG4gICAgICAgIFxuICAgICAgICAvLyBJbnNlcnQgc2VwYXJhdG9yIGFmdGVyIGZpcnN0IGxpbmVcbiAgICAgICAgY29uc3QgcmVzdWx0TGluZXMgPSBbbGluZXNbMF0sIHNlcGFyYXRvciwgLi4ubGluZXMuc2xpY2UoMSldXG4gICAgICAgIHJlc3VsdCA9IHJlc3VsdExpbmVzLmpvaW4oJ1xcbicpXG4gICAgICB9XG4gICAgfVxuICAgIFxuICAgIHJldHVybiAnXFxuXFxuJyArIHJlc3VsdCArICdcXG5cXG4nXG4gIH1cbn1cblxuLy8gUmVtb3ZlIHRhYmxlIHNlY3Rpb25zIGJ1dCBrZWVwIGNvbnRlbnRcbnJ1bGVzLnRhYmxlU2VjdGlvbiA9IHtcbiAgZmlsdGVyOiBbJ3RoZWFkJywgJ3Rib2R5JywgJ3Rmb290J10sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCkge1xuICAgIHJldHVybiBjb250ZW50XG4gIH1cbn1cblxuLy8gUmVtb3ZlIGNhcHRpb25zIGFuZCBjb2xncm91cHNcbnJ1bGVzLnRhYmxlQ2FwdGlvbiA9IHtcbiAgZmlsdGVyOiBbJ2NhcHRpb24nXSxcbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uKCkgeyByZXR1cm4gJycgfVxufVxuXG5ydWxlcy50YWJsZUNvbGdyb3VwID0ge1xuICBmaWx0ZXI6IFsnY29sZ3JvdXAnLCAnY29sJ10sXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbigpIHsgcmV0dXJuICcnIH1cbn1cblxuZXhwb3J0IGRlZmF1bHQgZnVuY3Rpb24gdGFibGVzKHR1cm5kb3duU2VydmljZSkge1xuICBmb3IgKHZhciBrZXkgaW4gcnVsZXMpIHtcbiAgICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZShrZXksIHJ1bGVzW2tleV0pXG4gIH1cbn1cbiIsICJleHBvcnQgZGVmYXVsdCBmdW5jdGlvbiB0YXNrTGlzdEl0ZW1zICh0dXJuZG93blNlcnZpY2UpIHtcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ3Rhc2tMaXN0SXRlbXMnLCB7XG4gICAgZmlsdGVyOiBmdW5jdGlvbiAobm9kZSkge1xuICAgICAgcmV0dXJuIG5vZGUudHlwZSA9PT0gJ2NoZWNrYm94JyAmJiBub2RlLnBhcmVudE5vZGUubm9kZU5hbWUgPT09ICdMSSdcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSkge1xuICAgICAgcmV0dXJuIChub2RlLmNoZWNrZWQgPyAnW3hdJyA6ICdbIF0nKSArICcgJ1xuICAgIH1cbiAgfSlcbn1cbiIsICJpbXBvcnQgaGlnaGxpZ2h0ZWRDb2RlQmxvY2sgZnJvbSAnLi9oaWdobGlnaHRlZC1jb2RlLWJsb2NrLmpzJ1xuaW1wb3J0IHN0cmlrZXRocm91Z2ggZnJvbSAnLi9zdHJpa2V0aHJvdWdoLmpzJ1xuaW1wb3J0IHRhYmxlcyBmcm9tICcuL3RhYmxlcy5qcydcbmltcG9ydCB0YXNrTGlzdEl0ZW1zIGZyb20gJy4vdGFzay1saXN0LWl0ZW1zLmpzJ1xuXG5mdW5jdGlvbiBnZm0gKHR1cm5kb3duU2VydmljZSkge1xuICB0dXJuZG93blNlcnZpY2UudXNlKFtcbiAgICBoaWdobGlnaHRlZENvZGVCbG9jayxcbiAgICBzdHJpa2V0aHJvdWdoLFxuICAgIHRhYmxlcyxcbiAgICB0YXNrTGlzdEl0ZW1zXG4gIF0pXG59XG5cbmV4cG9ydCB7IGdmbSwgaGlnaGxpZ2h0ZWRDb2RlQmxvY2ssIHN0cmlrZXRocm91Z2gsIHRhYmxlcywgdGFza0xpc3RJdGVtcyB9XG5leHBvcnQgZGVmYXVsdCBnZm0gIiwgIi8qKlxuICogUGx1Z2luOiBDb25mbHVlbmNlIFBhbmVsIE1hY3Jvc1xuICogQ29udmVydHMgaW5mby93YXJuaW5nL25vdGUvdGlwIHBhbmVscyB0byBibG9ja3F1b3RlIGZvcm1hdC5cbiAqIEBpbXBsZW1lbnRzIHtUdXJuZG93blBsdWdpbn1cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbmZsdWVuY2VQYW5lbHNQbHVnaW4odHVybmRvd25TZXJ2aWNlKSB7XG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlUGFuZWwnLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIGlmIChub2RlLm5vZGVOYW1lICE9PSAnRElWJykgcmV0dXJuIGZhbHNlO1xuICAgICAgY29uc3QgY2wgPSBub2RlLmNsYXNzTGlzdDtcbiAgICAgIHJldHVybiAoXG4gICAgICAgIGNsLmNvbnRhaW5zKCdjb25mbHVlbmNlLWluZm9ybWF0aW9uLW1hY3JvJykgfHxcbiAgICAgICAgY2wuY29udGFpbnMoJ3BhbmVsJykgfHxcbiAgICAgICAgY2wuY29udGFpbnMoJ2NvbmZsdWVuY2UtaW5mb3JtYXRpb24tbWFjcm8taW5mb3JtYXRpb24nKSB8fFxuICAgICAgICBjbC5jb250YWlucygnY29uZmx1ZW5jZS1pbmZvcm1hdGlvbi1tYWNyby13YXJuaW5nJykgfHxcbiAgICAgICAgY2wuY29udGFpbnMoJ2NvbmZsdWVuY2UtaW5mb3JtYXRpb24tbWFjcm8tbm90ZScpIHx8XG4gICAgICAgIGNsLmNvbnRhaW5zKCdjb25mbHVlbmNlLWluZm9ybWF0aW9uLW1hY3JvLXRpcCcpXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoY29udGVudCwgbm9kZSkge1xuICAgICAgY29uc3QgbWFjcm9OYW1lID1cbiAgICAgICAgbm9kZS5kYXRhc2V0Py5tYWNyb05hbWUgfHxcbiAgICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtbWFjcm8tbmFtZScpIHx8XG4gICAgICAgIGRldGVjdFBhbmVsVHlwZShub2RlKTtcbiAgICAgIGNvbnN0IGxhYmVsID0gbWFjcm9OYW1lLnRvVXBwZXJDYXNlKCk7XG4gICAgICBjb25zdCBib2R5ID0gY29udGVudC50cmltKCkucmVwbGFjZSgvXFxuL2csICdcXG4+ICcpO1xuICAgICAgcmV0dXJuIGBcXG4+ICoqJHtsYWJlbH06KiogJHtib2R5fVxcblxcbmA7XG4gICAgfSxcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIGRldGVjdFBhbmVsVHlwZShub2RlKSB7XG4gIGNvbnN0IGNsID0gbm9kZS5jbGFzc0xpc3Q7XG4gIGlmIChjbC5jb250YWlucygnY29uZmx1ZW5jZS1pbmZvcm1hdGlvbi1tYWNyby13YXJuaW5nJykpIHJldHVybiAnd2FybmluZyc7XG4gIGlmIChjbC5jb250YWlucygnY29uZmx1ZW5jZS1pbmZvcm1hdGlvbi1tYWNyby1ub3RlJykpIHJldHVybiAnbm90ZSc7XG4gIGlmIChjbC5jb250YWlucygnY29uZmx1ZW5jZS1pbmZvcm1hdGlvbi1tYWNyby10aXAnKSkgcmV0dXJuICd0aXAnO1xuICByZXR1cm4gJ2luZm8nO1xufVxuIiwgIi8qKlxuICogUGx1Z2luOiBDb25mbHVlbmNlIENvZGUgQmxvY2tzXG4gKiBDb252ZXJ0cyBDb25mbHVlbmNlIGNvZGUgcGFuZWxzL2Jsb2NrcyB0byBmZW5jZWQgY29kZSBibG9ja3MgKGBgYCkuXG4gKiBTdXBwb3J0cyBib3RoIFNlcnZlci9EQyBhbmQgQ2xvdWQgSFRNTCBzdHJ1Y3R1cmVzLlxuICogQGltcGxlbWVudHMge1R1cm5kb3duUGx1Z2lufVxuICovXG5leHBvcnQgZnVuY3Rpb24gY29uZmx1ZW5jZUNvZGVQbHVnaW4odHVybmRvd25TZXJ2aWNlKSB7XG4gIC8vIFx1MjUwMFx1MjUwMCBSdWxlIDE6IENvbmZsdWVuY2UgU2VydmVyL0RDIFx1MjAxNCBkaXYuY29kZS5wYW5lbCBcdTI1MDBcdTI1MDBcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VDb2RlUGFuZWwnLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIHJldHVybiAoXG4gICAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdESVYnICYmXG4gICAgICAgIG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCdjb2RlJykgJiZcbiAgICAgICAgbm9kZS5jbGFzc0xpc3QuY29udGFpbnMoJ3BhbmVsJylcbiAgICAgICk7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudChfY29udGVudCwgbm9kZSkge1xuICAgICAgY29uc3QgcGFyYW1TdHIgPVxuICAgICAgICBub2RlLnF1ZXJ5U2VsZWN0b3IoJy5jb2RlJyk/LmRhdGFzZXQ/LnN5bnRheGhpZ2hsaWdodGVyUGFyYW1zIHx8ICcnO1xuICAgICAgY29uc3QgbGFuZyA9IGV4dHJhY3RMYW5nKHBhcmFtU3RyKTtcbiAgICAgIGNvbnN0IGNvZGVFbCA9IG5vZGUucXVlcnlTZWxlY3RvcigncHJlJyk7XG4gICAgICBjb25zdCBjb2RlID0gY29kZUVsID8gY29kZUVsLnRleHRDb250ZW50IDogX2NvbnRlbnQudHJpbSgpO1xuICAgICAgcmV0dXJuIGBcXG5cXGBcXGBcXGAke2xhbmd9XFxuJHtjb2RlfVxcblxcYFxcYFxcYFxcbmA7XG4gICAgfSxcbiAgfSk7XG5cbiAgLy8gXHUyNTAwXHUyNTAwIFJ1bGUgMjogQ29uZmx1ZW5jZSBDbG91ZCBcdTIwMTQgZGl2W2RhdGEtbm9kZS10eXBlPVwiY29kZUJsb2NrXCJdIFx1MjUwMFx1MjUwMFxuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnY29uZmx1ZW5jZUNsb3VkQ29kZUJsb2NrJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICByZXR1cm4gKFxuICAgICAgICBub2RlLm5vZGVOYW1lID09PSAnRElWJyAmJlxuICAgICAgICAobm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtbm9kZS10eXBlJykgPT09ICdjb2RlQmxvY2snIHx8XG4gICAgICAgICBub2RlLmNsYXNzTGlzdC5jb250YWlucygnY29kZS1ibG9jaycpKVxuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICBjb25zdCBsYW5nID1cbiAgICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtbGFuZ3VhZ2UnKSB8fFxuICAgICAgICBub2RlLmRhdGFzZXQ/Lmxhbmd1YWdlIHx8XG4gICAgICAgICcnO1xuICAgICAgY29uc3QgY29kZSA9IGV4dHJhY3RDb2RlVGV4dChub2RlKTtcbiAgICAgIHJldHVybiBgXFxuXFxgXFxgXFxgJHtsYW5nfVxcbiR7Y29kZX1cXG5cXGBcXGBcXGBcXG5gO1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIFx1MjUwMFx1MjUwMCBSdWxlIDM6IENvbmZsdWVuY2UgbWFjcm8gdGFibGUtYmFzZWQgY29kZSBibG9ja3MgXHUyNTAwXHUyNTAwXG4gIC8vIDx0YWJsZSBkYXRhLW1hY3JvLW5hbWU9XCJjb2RlXCI+IG9yIHdpdGggY2xhc3MgXCJ3eXNpd3lnLW1hY3JvXCJcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VDb2RlTWFjcm9UYWJsZScsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgaWYgKG5vZGUubm9kZU5hbWUgIT09ICdUQUJMRScpIHJldHVybiBmYWxzZTtcbiAgICAgIHJldHVybiAoXG4gICAgICAgIG5vZGUuZ2V0QXR0cmlidXRlKCdkYXRhLW1hY3JvLW5hbWUnKSA9PT0gJ2NvZGUnIHx8XG4gICAgICAgIChub2RlLmNsYXNzTGlzdC5jb250YWlucygnd3lzaXd5Zy1tYWNybycpICYmXG4gICAgICAgICBub2RlLnF1ZXJ5U2VsZWN0b3IoJ3ByZScpKVxuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICBjb25zdCBwYXJhbVN0ciA9XG4gICAgICAgIG5vZGUuZ2V0QXR0cmlidXRlKCdkYXRhLW1hY3JvLXBhcmFtZXRlcnMnKSB8fFxuICAgICAgICBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1zeW50YXhoaWdobGlnaHRlci1wYXJhbXMnKSB8fCAnJztcbiAgICAgIGNvbnN0IGxhbmcgPSBleHRyYWN0TGFuZyhwYXJhbVN0cik7XG4gICAgICBjb25zdCBwcmUgPSBub2RlLnF1ZXJ5U2VsZWN0b3IoJ3ByZScpO1xuICAgICAgY29uc3QgY29kZSA9IHByZSA/IHByZS50ZXh0Q29udGVudCA6IF9jb250ZW50LnRyaW0oKTtcbiAgICAgIHJldHVybiBgXFxuXFxgXFxgXFxgJHtsYW5nfVxcbiR7Y29kZX1cXG5cXGBcXGBcXGBcXG5gO1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIFx1MjUwMFx1MjUwMCBSdWxlIDQ6IHByZSB3aXRoIENvbmZsdWVuY2Utc3BlY2lmaWMgYXR0cmlidXRlcyBcdTI1MDBcdTI1MDBcbiAgLy8gQ2F0Y2hlcyA8cHJlPiB3aXRoIGRhdGEtc3ludGF4aGlnaGxpZ2h0ZXItcGFyYW1zIG9yIGNsYXNzPVwic3ludGF4aGlnaGxpZ2h0ZXItKlwiXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlUHJlQmxvY2snLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIGlmIChub2RlLm5vZGVOYW1lICE9PSAnUFJFJykgcmV0dXJuIGZhbHNlO1xuICAgICAgcmV0dXJuICEhKFxuICAgICAgICBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1zeW50YXhoaWdobGlnaHRlci1wYXJhbXMnKSB8fFxuICAgICAgICBub2RlLmNsYXNzTmFtZS5tYXRjaCgvc3ludGF4aGlnaGxpZ2h0ZXIvKSB8fFxuICAgICAgICAvLyBDb25mbHVlbmNlIENsb3VkOiA8cHJlPiBpbnNpZGUgY29kZUJsb2NrIHdyYXBwZXIgKGFscmVhZHkgaGFuZGxlZCBieSBydWxlIDIsXG4gICAgICAgIC8vIGJ1dCBjYXRjaCBzdGFuZGFsb25lIG9uZXMpXG4gICAgICAgIG5vZGUucGFyZW50RWxlbWVudD8uZ2V0QXR0cmlidXRlKCdkYXRhLW5vZGUtdHlwZScpID09PSAnY29kZUJsb2NrJ1xuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICAvLyBTa2lwIGlmIHBhcmVudCBpcyBhbHJlYWR5IGhhbmRsZWQgYnkgcnVsZSAyXG4gICAgICBpZiAobm9kZS5wYXJlbnRFbGVtZW50Py5nZXRBdHRyaWJ1dGUoJ2RhdGEtbm9kZS10eXBlJykgPT09ICdjb2RlQmxvY2snKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTsgLy8gbGV0IHJ1bGUgMiBoYW5kbGUgaXRcbiAgICAgIH1cbiAgICAgIGNvbnN0IHBhcmFtU3RyID0gbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3ludGF4aGlnaGxpZ2h0ZXItcGFyYW1zJykgfHwgJyc7XG4gICAgICBjb25zdCBsYW5nID0gZXh0cmFjdExhbmcocGFyYW1TdHIpO1xuICAgICAgY29uc3QgY29kZSA9IG5vZGUudGV4dENvbnRlbnQ7XG4gICAgICByZXR1cm4gYFxcblxcYFxcYFxcYCR7bGFuZ31cXG4ke2NvZGV9XFxuXFxgXFxgXFxgXFxuYDtcbiAgICB9LFxuICB9KTtcblxuICAvLyBcdTI1MDBcdTI1MDAgUnVsZSA1OiBHZW5lcmljIDxwcmU+PGNvZGU+IFx1MjAxNCBpbXByb3ZlIFR1cm5kb3duJ3MgZGVmYXVsdCBcdTI1MDBcdTI1MDBcbiAgLy8gVHVybmRvd24gaGFuZGxlcyB0aGlzIG5hdGl2ZWx5LCBidXQgc29tZXRpbWVzIGxvc2VzIG5ld2xpbmVzXG4gIC8vIHdoZW4gPGNvZGU+IGNvbnRhaW5zIDxzcGFuPiB3cmFwcGVycyAoc3ludGF4IGhpZ2hsaWdodGluZykuXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdwcmVDb2RlV2l0aFNwYW5zJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICBpZiAobm9kZS5ub2RlTmFtZSAhPT0gJ1BSRScpIHJldHVybiBmYWxzZTtcbiAgICAgIGNvbnN0IGNvZGUgPSBub2RlLnF1ZXJ5U2VsZWN0b3IoJ2NvZGUnKTtcbiAgICAgIGlmICghY29kZSkgcmV0dXJuIGZhbHNlO1xuICAgICAgLy8gT25seSBpbnRlcmNlcHQgaWYgY29kZSBjb250YWlucyBjaGlsZCBlbGVtZW50cyAoc3BhbnMgZm9yIHN5bnRheCBoaWdobGlnaHQpXG4gICAgICByZXR1cm4gY29kZS5jaGlsZHJlbi5sZW5ndGggPiAwO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIGNvbnN0IGNvZGVFbCA9IG5vZGUucXVlcnlTZWxlY3RvcignY29kZScpO1xuICAgICAgY29uc3QgbGFuZyA9XG4gICAgICAgIGV4dHJhY3RMYW5nRnJvbUNsYXNzKGNvZGVFbC5jbGFzc05hbWUpIHx8XG4gICAgICAgIGV4dHJhY3RMYW5nRnJvbUNsYXNzKG5vZGUuY2xhc3NOYW1lKSB8fFxuICAgICAgICAnJztcbiAgICAgIGNvbnN0IGNvZGUgPSBleHRyYWN0Q29kZVRleHQobm9kZSk7XG4gICAgICByZXR1cm4gYFxcblxcYFxcYFxcYCR7bGFuZ31cXG4ke2NvZGV9XFxuXFxgXFxgXFxgXFxuYDtcbiAgICB9LFxuICB9KTtcbn1cblxuLyoqXG4gKiBFeHRyYWN0IGxhbmd1YWdlIGZyb20gQ29uZmx1ZW5jZSBzeW50YXhoaWdobGlnaHRlciBwYXJhbXMgc3RyaW5nLlxuICogZS5nLiBcImJydXNoOiBiYXNoOyBndXR0ZXI6IHRydWVcIiBcdTIxOTIgXCJiYXNoXCJcbiAqL1xuZnVuY3Rpb24gZXh0cmFjdExhbmcocGFyYW1TdHIpIHtcbiAgY29uc3QgbWF0Y2ggPSBwYXJhbVN0ci5tYXRjaCgvYnJ1c2g6XFxzKihcXHcrKS8pO1xuICByZXR1cm4gbWF0Y2ggPyBub3JtYWxpemVMYW5ndWFnZShtYXRjaFsxXSkgOiAnJztcbn1cblxuLyoqXG4gKiBFeHRyYWN0IGxhbmd1YWdlIGZyb20gQ1NTIGNsYXNzIG5hbWVzLlxuICogZS5nLiBcImxhbmd1YWdlLWJhc2hcIiwgXCJsYW5nLWpzXCIsIFwiYnJ1c2gtcHl0aG9uXCJcbiAqL1xuZnVuY3Rpb24gZXh0cmFjdExhbmdGcm9tQ2xhc3MoY2xhc3NOYW1lKSB7XG4gIGlmICghY2xhc3NOYW1lKSByZXR1cm4gJyc7XG4gIGNvbnN0IG1hdGNoID0gY2xhc3NOYW1lLm1hdGNoKC8oPzpsYW5ndWFnZXxsYW5nfGJydXNoKS0oXFx3KykvKTtcbiAgcmV0dXJuIG1hdGNoID8gbm9ybWFsaXplTGFuZ3VhZ2UobWF0Y2hbMV0pIDogJyc7XG59XG5cbi8qKlxuICogTm9ybWFsaXplIGNvbW1vbiBsYW5ndWFnZSBhbGlhc2VzIHRvIHN0YW5kYXJkIG5hbWVzLlxuICovXG5mdW5jdGlvbiBub3JtYWxpemVMYW5ndWFnZShsYW5nKSB7XG4gIGNvbnN0IGFsaWFzZXMgPSB7XG4gICAganM6ICdqYXZhc2NyaXB0JyxcbiAgICB0czogJ3R5cGVzY3JpcHQnLFxuICAgIHB5OiAncHl0aG9uJyxcbiAgICByYjogJ3J1YnknLFxuICAgIHNoOiAnYmFzaCcsXG4gICAgc2hlbGw6ICdiYXNoJyxcbiAgICB5bWw6ICd5YW1sJyxcbiAgfTtcbiAgcmV0dXJuIGFsaWFzZXNbbGFuZy50b0xvd2VyQ2FzZSgpXSB8fCBsYW5nLnRvTG93ZXJDYXNlKCk7XG59XG5cbi8qKlxuICogRXh0cmFjdCBwbGFpbiB0ZXh0IGNvZGUgZnJvbSBhIG5vZGUsIHByZXNlcnZpbmcgbGluZSBicmVha3MuXG4gKiBIYW5kbGVzIDxzcGFuPi13cmFwcGVkIGxpbmVzLCA8YnI+IHRhZ3MsIGFuZCBwbGFpbiB0ZXh0LlxuICovXG5mdW5jdGlvbiBleHRyYWN0Q29kZVRleHQobm9kZSkge1xuICBjb25zdCBjb2RlRWwgPSBub2RlLnF1ZXJ5U2VsZWN0b3IoJ2NvZGUnKSB8fCBub2RlLnF1ZXJ5U2VsZWN0b3IoJ3ByZScpIHx8IG5vZGU7XG5cbiAgLy8gSWYgaXQgaGFzIGNoaWxkIGVsZW1lbnRzIChzcGFucyBmb3Igc3ludGF4IGhpZ2hsaWdodGluZyksIHdhbGsgdGhlIERPTVxuICBpZiAoY29kZUVsLmNoaWxkcmVuLmxlbmd0aCA+IDApIHtcbiAgICBsZXQgdGV4dCA9ICcnO1xuICAgIGZvciAoY29uc3QgY2hpbGQgb2YgY29kZUVsLmNoaWxkTm9kZXMpIHtcbiAgICAgIGlmIChjaGlsZC5ub2RlVHlwZSA9PT0gMykge1xuICAgICAgICAvLyBUZXh0IG5vZGVcbiAgICAgICAgdGV4dCArPSBjaGlsZC50ZXh0Q29udGVudDtcbiAgICAgIH0gZWxzZSBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdCUicpIHtcbiAgICAgICAgdGV4dCArPSAnXFxuJztcbiAgICAgIH0gZWxzZSBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdTUEFOJyB8fCBjaGlsZC5ub2RlTmFtZSA9PT0gJ0RJVicpIHtcbiAgICAgICAgLy8gU3Bhbi13cmFwcGVkIGxpbmUgb3IgZGl2IGxpbmVcbiAgICAgICAgdGV4dCArPSBjaGlsZC50ZXh0Q29udGVudDtcbiAgICAgICAgLy8gQWRkIG5ld2xpbmUgYWZ0ZXIgYmxvY2stbGV2ZWwgZWxlbWVudHMgb3IgaWYgbmV4dCBzaWJsaW5nIGlzbid0IGlubGluZVxuICAgICAgICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdESVYnKSB7XG4gICAgICAgICAgdGV4dCArPSAnXFxuJztcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGV4dCArPSBjaGlsZC50ZXh0Q29udGVudDtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHRleHQucmVwbGFjZSgvXFxuJC8sICcnKTsgLy8gdHJpbSB0cmFpbGluZyBuZXdsaW5lXG4gIH1cblxuICByZXR1cm4gY29kZUVsLnRleHRDb250ZW50O1xufVxuIiwgIi8qKlxuICogUGx1Z2luOiBDb25mbHVlbmNlIFRhYmxlc1xuICogSGFuZGxlcyBDb25mbHVlbmNlIENsb3VkIHRhYmxlcyB3aGVyZTpcbiAqIC0gSGVhZGVyIHJvdyAoPHRoPikgaXMgaW5zaWRlIDx0Ym9keT4gKG5vIDx0aGVhZD4pXG4gKiAtIENlbGxzIGNvbnRhaW4gPHA+LCA8ZGl2Piwgb3Igb3RoZXIgYmxvY2stbGV2ZWwgd3JhcHBlcnNcbiAqIC0gVGFibGUgbWF5IGJlIG5lc3RlZCBpbnNpZGUgY29udGFpbmVyIGRpdnNcbiAqXG4gKiBUaGlzIHJ1bGUgdGFrZXMgcHJpb3JpdHkgb3ZlciB0aGUgR0ZNIHRhYmxlIHJ1bGVzIGJ5IHByb2Nlc3NpbmdcbiAqIHRoZSA8dGFibGU+IGVsZW1lbnQgZGlyZWN0bHkgYW5kIGV4dHJhY3RpbmcgY2xlYW4gY29udGVudC5cbiAqIEBpbXBsZW1lbnRzIHtUdXJuZG93blBsdWdpbn1cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbmZsdWVuY2VUYWJsZXNQbHVnaW4odHVybmRvd25TZXJ2aWNlKSB7XG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlVGFibGUnLCB7XG4gICAgZmlsdGVyKG5vZGUpIHtcbiAgICAgIGlmIChub2RlLm5vZGVOYW1lICE9PSAnVEFCTEUnKSByZXR1cm4gZmFsc2U7XG4gICAgICBpZiAoIW5vZGUucm93cyB8fCBub2RlLnJvd3MubGVuZ3RoID09PSAwKSByZXR1cm4gZmFsc2U7XG4gICAgICAvLyBTa2lwIGR1cGxpY2F0ZSBzdGlja3kgaGVhZGVyIHRhYmxlcyAoQ29uZmx1ZW5jZSByZW5kZXJzIDIgY29waWVzKVxuICAgICAgY29uc3Qgd3JhcHBlciA9IG5vZGUuY2xvc2VzdCgnLnBtLXRhYmxlLXN0aWNreS13cmFwcGVyJyk7XG4gICAgICBpZiAod3JhcHBlcikgcmV0dXJuIGZhbHNlO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudChfY29udGVudCwgbm9kZSkge1xuICAgICAgY29uc3Qgcm93cyA9IGV4dHJhY3RSb3dzKG5vZGUpO1xuICAgICAgaWYgKHJvd3MubGVuZ3RoID09PSAwKSByZXR1cm4gJyc7XG5cbiAgICAgIC8vIERldGVjdCBoZWFkZXIgcm93OiBmaXJzdCByb3cgd2l0aCBhbGwgPHRoPiBjZWxscywgb3IgPHRoZWFkPiByb3dcbiAgICAgIGxldCBoZWFkZXJSb3cgPSBudWxsO1xuICAgICAgbGV0IGJvZHlSb3dzID0gcm93cztcblxuICAgICAgaWYgKHJvd3MubGVuZ3RoID4gMCAmJiByb3dzWzBdLmlzSGVhZGVyKSB7XG4gICAgICAgIGhlYWRlclJvdyA9IHJvd3NbMF07XG4gICAgICAgIGJvZHlSb3dzID0gcm93cy5zbGljZSgxKTtcbiAgICAgIH1cblxuICAgICAgLy8gSWYgbm8gaGVhZGVyIGRldGVjdGVkIGJ1dCB0YWJsZSBoYXMgcm93cywgdXNlIGZpcnN0IHJvdyBhcyBoZWFkZXJcbiAgICAgIC8vIChNYXJrZG93biByZXF1aXJlcyBhIGhlYWRlciByb3cpXG4gICAgICBpZiAoIWhlYWRlclJvdyAmJiBib2R5Um93cy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGhlYWRlclJvdyA9IGJvZHlSb3dzWzBdO1xuICAgICAgICBib2R5Um93cyA9IGJvZHlSb3dzLnNsaWNlKDEpO1xuICAgICAgfVxuXG4gICAgICBpZiAoIWhlYWRlclJvdykgcmV0dXJuICcnO1xuXG4gICAgICAvLyBEZXRlcm1pbmUgY29sdW1uIGNvdW50IGZyb20gdGhlIHdpZGVzdCByb3dcbiAgICAgIGNvbnN0IGNvbENvdW50ID0gTWF0aC5tYXgoXG4gICAgICAgIGhlYWRlclJvdy5jZWxscy5sZW5ndGgsXG4gICAgICAgIC4uLmJvZHlSb3dzLm1hcCgocikgPT4gci5jZWxscy5sZW5ndGgpXG4gICAgICApO1xuXG4gICAgICBpZiAoY29sQ291bnQgPT09IDApIHJldHVybiAnJztcblxuICAgICAgLy8gUGFkIHJvd3MgdG8gY29uc2lzdGVudCBjb2x1bW4gY291bnRcbiAgICAgIGNvbnN0IHBhZFJvdyA9IChjZWxscykgPT4ge1xuICAgICAgICB3aGlsZSAoY2VsbHMubGVuZ3RoIDwgY29sQ291bnQpIGNlbGxzLnB1c2goJycpO1xuICAgICAgICByZXR1cm4gY2VsbHM7XG4gICAgICB9O1xuXG4gICAgICAvLyBCdWlsZCBtYXJrZG93biB0YWJsZVxuICAgICAgY29uc3QgbGluZXMgPSBbXTtcblxuICAgICAgLy8gSGVhZGVyXG4gICAgICBjb25zdCBoQ2VsbHMgPSBwYWRSb3coWy4uLmhlYWRlclJvdy5jZWxsc10pO1xuICAgICAgbGluZXMucHVzaCgnfCAnICsgaENlbGxzLmpvaW4oJyB8ICcpICsgJyB8Jyk7XG5cbiAgICAgIC8vIFNlcGFyYXRvclxuICAgICAgbGluZXMucHVzaCgnfCAnICsgaENlbGxzLm1hcCgoKSA9PiAnLS0tJykuam9pbignIHwgJykgKyAnIHwnKTtcblxuICAgICAgLy8gQm9keSByb3dzXG4gICAgICBmb3IgKGNvbnN0IHJvdyBvZiBib2R5Um93cykge1xuICAgICAgICBjb25zdCBiQ2VsbHMgPSBwYWRSb3coWy4uLnJvdy5jZWxsc10pO1xuICAgICAgICBsaW5lcy5wdXNoKCd8ICcgKyBiQ2VsbHMuam9pbignIHwgJykgKyAnIHwnKTtcbiAgICAgIH1cblxuICAgICAgcmV0dXJuICdcXG5cXG4nICsgbGluZXMuam9pbignXFxuJykgKyAnXFxuXFxuJztcbiAgICB9LFxuICB9KTtcblxuICAvLyBQcmV2ZW50IEdGTSB0YWJsZSBydWxlcyBmcm9tIGFsc28gcHJvY2Vzc2luZyB0YWJsZSBwYXJ0c1xuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnY29uZmx1ZW5jZVRhYmxlU2VjdGlvbicsIHtcbiAgICBmaWx0ZXI6IFsndGhlYWQnLCAndGJvZHknLCAndGZvb3QnXSxcbiAgICByZXBsYWNlbWVudChjb250ZW50KSB7XG4gICAgICByZXR1cm4gY29udGVudDtcbiAgICB9LFxuICB9KTtcblxuICAvLyBTdHJpcCBkdXBsaWNhdGUgc3RpY2t5IGhlYWRlciB0YWJsZXMgKENvbmZsdWVuY2UgcmVuZGVycyBoZWFkZXIgdHdpY2UpXG4gIHR1cm5kb3duU2VydmljZS5hZGRSdWxlKCdjb25mbHVlbmNlU3RpY2t5SGVhZGVyJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICBpZiAobm9kZS5ub2RlTmFtZSAhPT0gJ0RJVicpIHJldHVybiBmYWxzZTtcbiAgICAgIHJldHVybiBub2RlLmNsYXNzTGlzdD8uY29udGFpbnMoJ3BtLXRhYmxlLXN0aWNreS13cmFwcGVyJykgfHxcbiAgICAgICAgKG5vZGUuY2xhc3NMaXN0Py5jb250YWlucygncG0tdGFibGUtY29udGFpbmVyJykgJiYgbm9kZS5jbGFzc0xpc3Q/LmNvbnRhaW5zKCdpcy1zdGlja3knKSk7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudCgpIHtcbiAgICAgIHJldHVybiAnJzsgLy8gZGlzY2FyZCBlbnRpcmVseSBcdTIwMTQgdGhlIHJlYWwgdGFibGUgaXMgaW4gcG0tdGFibGUtd3JhcHBlclxuICAgIH0sXG4gIH0pO1xufVxuXG4vKipcbiAqIEV4dHJhY3Qgcm93cyBmcm9tIGEgdGFibGUgZWxlbWVudCwgcHJlc2VydmluZyBoZWFkZXIvYm9keSBkaXN0aW5jdGlvbi5cbiAqL1xuZnVuY3Rpb24gZXh0cmFjdFJvd3ModGFibGUpIHtcbiAgY29uc3Qgcm93cyA9IFtdO1xuXG4gIGZvciAoY29uc3QgdHIgb2YgQXJyYXkuZnJvbSh0YWJsZS5xdWVyeVNlbGVjdG9yQWxsKCd0cicpKSkge1xuICAgIGlmICh0ci5wYXJlbnROb2RlICE9PSB0YWJsZSAmJiB0ci5wYXJlbnROb2RlLnBhcmVudE5vZGUgIT09IHRhYmxlKSBjb250aW51ZTtcbiAgICBjb25zdCBjZWxscyA9IFtdO1xuICAgIGxldCBpc0hlYWRlciA9IGZhbHNlO1xuICAgIGxldCB0aENvdW50ID0gMDtcbiAgICBsZXQgY2VsbENvdW50ID0gMDtcblxuICAgIGZvciAoY29uc3QgY2hpbGQgb2YgQXJyYXkuZnJvbSh0ci5jaGlsZE5vZGVzKSkge1xuICAgICAgaWYgKGNoaWxkLm5vZGVUeXBlICE9PSAxKSBjb250aW51ZTsgLy8gc2tpcCB0ZXh0IG5vZGVzXG4gICAgICBpZiAoY2hpbGQubm9kZU5hbWUgIT09ICdURCcgJiYgY2hpbGQubm9kZU5hbWUgIT09ICdUSCcpIGNvbnRpbnVlO1xuXG4gICAgICBjZWxsQ291bnQrKztcbiAgICAgIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ1RIJykgdGhDb3VudCsrO1xuXG4gICAgICBjb25zdCB0ZXh0ID0gY2xlYW5DZWxsQ29udGVudChjaGlsZCk7XG4gICAgICBjZWxscy5wdXNoKHRleHQpO1xuICAgIH1cblxuICAgIC8vIEEgaGVhZGVyIHJvdyA9IGFsbCBjZWxscyBhcmUgPHRoPiwgb3Igcm93IGlzIGluc2lkZSA8dGhlYWQ+XG4gICAgaWYgKGNlbGxDb3VudCA+IDAgJiYgdGhDb3VudCA9PT0gY2VsbENvdW50KSBpc0hlYWRlciA9IHRydWU7XG4gICAgaWYgKHRyLnBhcmVudE5vZGU/Lm5vZGVOYW1lID09PSAnVEhFQUQnKSBpc0hlYWRlciA9IHRydWU7XG5cbiAgICBpZiAoY2VsbHMubGVuZ3RoID4gMCkge1xuICAgICAgcm93cy5wdXNoKHsgY2VsbHMsIGlzSGVhZGVyIH0pO1xuICAgIH1cbiAgfVxuXG4gIHJldHVybiByb3dzO1xufVxuXG4vKipcbiAqIEV4dHJhY3QgY2xlYW4gdGV4dCBmcm9tIGEgdGFibGUgY2VsbC5cbiAqIEhhbmRsZXMgPHA+LCA8ZGl2PiwgPHNwYW4+LCBpbmxpbmUgY29kZSwgbGlua3MsIGltYWdlcywgYW5kIENvbmZsdWVuY2UgbWVkaWEgd3JhcHBlcnMuXG4gKi9cbmZ1bmN0aW9uIGNsZWFuQ2VsbENvbnRlbnQoY2VsbCkge1xuICAvLyBQcmlvcml0eTogY2hlY2sgZm9yIGFueSA8aW1nPiBhbnl3aGVyZSBpbiB0aGUgY2VsbCBmaXJzdC5cbiAgLy8gQ29uZmx1ZW5jZSB3cmFwcyBpbWFnZXMgaW4gZGVlcCBzdHJ1Y3R1cmVzIChtZWRpYVNpbmdsZSA+IGEgPiBkaXYgPiAuLi4pLFxuICAvLyBhbmQgdGhlIHZpc2libGUgdGV4dCBpcyBqdXN0IFwiT3BlbiBpbWFnZS14eHgucG5nXCIgd2hpY2ggaXMgdXNlbGVzcy5cbiAgY29uc3QgaW1ncyA9IGNlbGwucXVlcnlTZWxlY3RvckFsbCgnaW1nJyk7XG4gIGlmIChpbWdzLmxlbmd0aCA+IDApIHtcbiAgICBjb25zdCBwYXJ0cyA9IFtdO1xuICAgIC8vIENvbGxlY3QgYWxsIGltYWdlc1xuICAgIGZvciAoY29uc3QgaW1nIG9mIEFycmF5LmZyb20oaW1ncykpIHtcbiAgICAgIGNvbnN0IGFsdCA9IGltZy5nZXRBdHRyaWJ1dGUoJ2FsdCcpIHx8ICcnO1xuICAgICAgY29uc3Qgc3JjID0gaW1nLmdldEF0dHJpYnV0ZSgnc3JjJykgfHwgaW1nLmdldEF0dHJpYnV0ZSgnZGF0YS1zcmMnKSB8fCAnJztcbiAgICAgIGlmIChzcmMpIHBhcnRzLnB1c2goYCFbJHthbHR9XSgke3NyY30pYCk7XG4gICAgfVxuICAgIC8vIEFsc28gY29sbGVjdCBub24taW1hZ2UgdGV4dCBmcm9tIHRoZSBjZWxsICh0aGVyZSBtYXkgYmUgbWl4ZWQgY29udGVudClcbiAgICBjb25zdCB0ZXh0T25seSA9IGV4dHJhY3ROb25JbWFnZVRleHQoY2VsbCk7XG4gICAgaWYgKHRleHRPbmx5KSBwYXJ0cy51bnNoaWZ0KHRleHRPbmx5KTtcbiAgICByZXR1cm4gcGFydHMuam9pbignICcpXG4gICAgICAucmVwbGFjZSgvXFxuL2csICcgJylcbiAgICAgIC5yZXBsYWNlKC9cXHMrL2csICcgJylcbiAgICAgIC50cmltKClcbiAgICAgIC5yZXBsYWNlKC9cXHwvZywgJ1xcXFx8Jyk7XG4gIH1cblxuICAvLyBObyBpbWFnZXMgXHUyMDE0IHByb2Nlc3MgY2hpbGRyZW4gbm9ybWFsbHlcbiAgbGV0IHRleHQgPSAnJztcblxuICBmb3IgKGNvbnN0IGNoaWxkIG9mIEFycmF5LmZyb20oY2VsbC5jaGlsZE5vZGVzKSkge1xuICAgIHRleHQgKz0gcHJvY2Vzc05vZGUoY2hpbGQpO1xuICB9XG5cbiAgLy8gQ2xlYW4gdXA6IGNvbGxhcHNlIHdoaXRlc3BhY2UsIHRyaW0sIGVzY2FwZSBwaXBlc1xuICByZXR1cm4gdGV4dFxuICAgIC5yZXBsYWNlKC9cXG4vZywgJyAnKVxuICAgIC5yZXBsYWNlKC9cXHMrL2csICcgJylcbiAgICAudHJpbSgpXG4gICAgLnJlcGxhY2UoL1xcfC9nLCAnXFxcXHwnKTtcbn1cblxuLyoqXG4gKiBFeHRyYWN0IHRleHQgY29udGVudCBmcm9tIGEgY2VsbCwgZXhjbHVkaW5nIGFueSA8aW1nPiBlbGVtZW50cyxcbiAqIENvbmZsdWVuY2UgbWVkaWEgd3JhcHBlcnMsIHNvcnRpbmcgaWNvbnMsIGFuZCBmYWxsYmFjayBidXR0b25zLlxuICovXG5mdW5jdGlvbiBleHRyYWN0Tm9uSW1hZ2VUZXh0KGNlbGwpIHtcbiAgY29uc3QgY2xvbmUgPSBjZWxsLmNsb25lTm9kZSh0cnVlKTtcbiAgLy8gUmVtb3ZlIGltYWdlcywgbWVkaWEgd3JhcHBlcnMsIHNvcnRpbmcgaWNvbnMsIGFuZCBmYWxsYmFjayBidXR0b25zXG4gIGNvbnN0IHJlbW92ZVNlbGVjdG9ycyA9IFtcbiAgICAnaW1nJyxcbiAgICAnW2RhdGEtbm9kZS10eXBlPVwibWVkaWFTaW5nbGVcIl0nLFxuICAgICdbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYVwiXScsXG4gICAgJ2ZpZ3VyZScsICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgLy8gc29ydGluZyBpY29ucyBpbiBoZWFkZXJzXG4gICAgJ2J1dHRvbicsICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgLy8gXCJPcGVuIGltYWdlLXh4eFwiIGZhbGxiYWNrIGJ1dHRvbnNcbiAgICAnLmFrLXJlbmRlcmVyLXRhYmxlSGVhZGVyLXNvcnRpbmctaWNvbicsICAgICAvLyBzb3J0aW5nIGljb24gd3JhcHBlcnNcbiAgICAnW2RhdGEtdGVzdGlkPVwibWVkaWEtYmFkZ2VzXCJdJywgICAgICAgICAgICAgIC8vIG1lZGlhIGJhZGdlIG92ZXJsYXlzXG4gIF0uam9pbignLCAnKTtcbiAgZm9yIChjb25zdCBlbCBvZiBBcnJheS5mcm9tKGNsb25lLnF1ZXJ5U2VsZWN0b3JBbGwocmVtb3ZlU2VsZWN0b3JzKSkpIHtcbiAgICBlbC5yZW1vdmUoKTtcbiAgfVxuICAvLyBSZW1vdmUgXCJPcGVuIGltYWdlLS4uLlwiIG9yIFwiT3BlbiBTY3JlZW5zaG90Li4uXCIgdGV4dCBsZWZ0IGJ5IENvbmZsdWVuY2VcbiAgY29uc3QgdGV4dCA9IGNsb25lLnRleHRDb250ZW50XG4gICAgLnJlcGxhY2UoL09wZW4gKGltYWdlfFNjcmVlbnNob3QpW15cXG5dKi9nLCAnJylcbiAgICAudHJpbSgpO1xuICByZXR1cm4gdGV4dDtcbn1cblxuLyoqXG4gKiBQcm9jZXNzIGEgc2luZ2xlIERPTSBub2RlIGludG8gbWFya2Rvd24gdGV4dC5cbiAqL1xuZnVuY3Rpb24gcHJvY2Vzc05vZGUoY2hpbGQpIHtcbiAgaWYgKGNoaWxkLm5vZGVUeXBlID09PSAzKSB7XG4gICAgcmV0dXJuIGNoaWxkLnRleHRDb250ZW50O1xuICB9XG4gIC8vIFNraXAgQ29uZmx1ZW5jZSBVSSBlbGVtZW50cyAoc29ydGluZyBpY29ucywgZmFsbGJhY2sgYnV0dG9ucywgbWVkaWEgYmFkZ2VzKVxuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdGSUdVUkUnKSByZXR1cm4gJyc7XG4gIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0JVVFRPTicpIHJldHVybiAnJztcbiAgaWYgKGNoaWxkLmdldEF0dHJpYnV0ZT8uKCdkYXRhLXRlc3RpZCcpID09PSAnbWVkaWEtYmFkZ2VzJykgcmV0dXJuICcnO1xuICBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdQJykge1xuICAgIHJldHVybiAnICcgKyBjbGVhbklubGluZUNvbnRlbnQoY2hpbGQpO1xuICB9XG4gIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0JSJykge1xuICAgIHJldHVybiAnICc7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQ09ERScpIHtcbiAgICByZXR1cm4gJ2AnICsgY2hpbGQudGV4dENvbnRlbnQgKyAnYCc7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnUFJFJykge1xuICAgIHJldHVybiAnYCcgKyBjaGlsZC50ZXh0Q29udGVudC50cmltKCkgKyAnYCc7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQScpIHtcbiAgICAvLyBDaGVjayBpZiBsaW5rIHdyYXBzIGFuIGltYWdlXG4gICAgY29uc3QgaW1nID0gY2hpbGQucXVlcnlTZWxlY3RvcignaW1nJyk7XG4gICAgaWYgKGltZykge1xuICAgICAgY29uc3QgYWx0ID0gaW1nLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgICBjb25zdCBzcmMgPSBpbWcuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCBpbWcuZ2V0QXR0cmlidXRlKCdkYXRhLXNyYycpIHx8ICcnO1xuICAgICAgcmV0dXJuIHNyYyA/IGAhWyR7YWx0fV0oJHtzcmN9KWAgOiAnJztcbiAgICB9XG4gICAgY29uc3QgaHJlZiA9IGNoaWxkLmdldEF0dHJpYnV0ZSgnaHJlZicpIHx8ICcnO1xuICAgIGNvbnN0IGxpbmtUZXh0ID0gY2hpbGQudGV4dENvbnRlbnQudHJpbSgpO1xuICAgIHJldHVybiBocmVmID8gYFske2xpbmtUZXh0fV0oJHtocmVmfSlgIDogbGlua1RleHQ7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnU1RST05HJyB8fCBjaGlsZC5ub2RlTmFtZSA9PT0gJ0InKSB7XG4gICAgcmV0dXJuICcqKicgKyBjaGlsZC50ZXh0Q29udGVudCArICcqKic7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnRU0nIHx8IGNoaWxkLm5vZGVOYW1lID09PSAnSScpIHtcbiAgICByZXR1cm4gJyonICsgY2hpbGQudGV4dENvbnRlbnQgKyAnKic7XG4gIH1cbiAgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnSU1HJykge1xuICAgIGNvbnN0IGFsdCA9IGNoaWxkLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgY29uc3Qgc3JjID0gY2hpbGQuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCBjaGlsZC5nZXRBdHRyaWJ1dGUoJ2RhdGEtc3JjJykgfHwgJyc7XG4gICAgcmV0dXJuIGAhWyR7YWx0fV0oJHtzcmN9KWA7XG4gIH1cbiAgLy8gR2VuZXJpYzogcmVjdXJzZVxuICByZXR1cm4gY2xlYW5JbmxpbmVDb250ZW50KGNoaWxkKTtcbn1cblxuLyoqXG4gKiBFeHRyYWN0IGlubGluZSBjb250ZW50IGZyb20gYW4gZWxlbWVudCwgaGFuZGxpbmcgYmFzaWMgZm9ybWF0dGluZy5cbiAqL1xuZnVuY3Rpb24gY2xlYW5JbmxpbmVDb250ZW50KGVsKSB7XG4gIGxldCB0ZXh0ID0gJyc7XG4gIGZvciAoY29uc3QgY2hpbGQgb2YgQXJyYXkuZnJvbShlbC5jaGlsZE5vZGVzKSkge1xuICAgIGlmIChjaGlsZC5ub2RlVHlwZSA9PT0gMykge1xuICAgICAgdGV4dCArPSBjaGlsZC50ZXh0Q29udGVudDtcbiAgICB9IGVsc2UgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnQ09ERScpIHtcbiAgICAgIHRleHQgKz0gJ2AnICsgY2hpbGQudGV4dENvbnRlbnQgKyAnYCc7XG4gICAgfSBlbHNlIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0EnKSB7XG4gICAgICBjb25zdCBocmVmID0gY2hpbGQuZ2V0QXR0cmlidXRlKCdocmVmJykgfHwgJyc7XG4gICAgICBjb25zdCBsaW5rVGV4dCA9IGNoaWxkLnRleHRDb250ZW50LnRyaW0oKTtcbiAgICAgIHRleHQgKz0gaHJlZiA/IGBbJHtsaW5rVGV4dH1dKCR7aHJlZn0pYCA6IGxpbmtUZXh0O1xuICAgIH0gZWxzZSBpZiAoY2hpbGQubm9kZU5hbWUgPT09ICdTVFJPTkcnIHx8IGNoaWxkLm5vZGVOYW1lID09PSAnQicpIHtcbiAgICAgIHRleHQgKz0gJyoqJyArIGNoaWxkLnRleHRDb250ZW50ICsgJyoqJztcbiAgICB9IGVsc2UgaWYgKGNoaWxkLm5vZGVOYW1lID09PSAnRU0nIHx8IGNoaWxkLm5vZGVOYW1lID09PSAnSScpIHtcbiAgICAgIHRleHQgKz0gJyonICsgY2hpbGQudGV4dENvbnRlbnQgKyAnKic7XG4gICAgfSBlbHNlIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0JSJykge1xuICAgICAgdGV4dCArPSAnICc7XG4gICAgfSBlbHNlIGlmIChjaGlsZC5ub2RlTmFtZSA9PT0gJ0lNRycpIHtcbiAgICAgIGNvbnN0IGFsdCA9IGNoaWxkLmdldEF0dHJpYnV0ZSgnYWx0JykgfHwgJyc7XG4gICAgICBjb25zdCBzcmMgPSBjaGlsZC5nZXRBdHRyaWJ1dGUoJ3NyYycpIHx8ICcnO1xuICAgICAgdGV4dCArPSBgIVske2FsdH1dKCR7c3JjfSlgO1xuICAgIH0gZWxzZSB7XG4gICAgICB0ZXh0ICs9IGNoaWxkLnRleHRDb250ZW50O1xuICAgIH1cbiAgfVxuICByZXR1cm4gdGV4dDtcbn1cbiIsICIvKipcbiAqIFBsdWdpbjogQ29uZmx1ZW5jZSBVc2VyIE1lbnRpb25zICYgU3RhdHVzIE1hY3Jvc1xuICogQ29udmVydHMgdXNlciBsaW5rcyB0byBAbWVudGlvbnMgYW5kIHN0YXR1cyBiYWRnZXMgdG8gaW5saW5lIGNvZGUuXG4gKiBAaW1wbGVtZW50cyB7VHVybmRvd25QbHVnaW59XG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb25mbHVlbmNlTWVudGlvbnNQbHVnaW4odHVybmRvd25TZXJ2aWNlKSB7XG4gIC8vIFVzZXIgbWVudGlvbnNcbiAgdHVybmRvd25TZXJ2aWNlLmFkZFJ1bGUoJ2NvbmZsdWVuY2VNZW50aW9uJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICByZXR1cm4gKFxuICAgICAgICBub2RlLm5vZGVOYW1lID09PSAnQScgJiZcbiAgICAgICAgKG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCdjb25mbHVlbmNlLXVzZXJsaW5rJykgfHxcbiAgICAgICAgICBub2RlLmRhdGFzZXQ/LnVzZXJuYW1lICE9IG51bGwpXG4gICAgICApO1xuICAgIH0sXG4gICAgcmVwbGFjZW1lbnQoX2NvbnRlbnQsIG5vZGUpIHtcbiAgICAgIGNvbnN0IG5hbWUgPSBub2RlLnRleHRDb250ZW50LnRyaW0oKTtcbiAgICAgIHJldHVybiBgQCR7bmFtZX1gO1xuICAgIH0sXG4gIH0pO1xuXG4gIC8vIFN0YXR1cyBtYWNybyAoY29sb3JlZCBsYWJlbHMgbGlrZSBcIklOIFBST0dSRVNTXCIsIFwiRE9ORVwiKVxuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnY29uZmx1ZW5jZVN0YXR1cycsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgcmV0dXJuIChcbiAgICAgICAgbm9kZS5ub2RlTmFtZSA9PT0gJ1NQQU4nICYmXG4gICAgICAgIG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCdzdGF0dXMtbWFjcm8nKVxuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICByZXR1cm4gYFxcYCR7bm9kZS50ZXh0Q29udGVudC50cmltKCl9XFxgYDtcbiAgICB9LFxuICB9KTtcbn1cbiIsICIvKipcbiAqIFBsdWdpbjogSmlyYSBJc3N1ZSBMaW5rcyAmIEVtb3RpY29uc1xuICogQ29udmVydHMgaXNzdWUtbGluayBhbmNob3JzIHRvIFtLRVldKHVybCkgYW5kIGVtb3RpY29uIGltYWdlcyB0byB0ZXh0LlxuICogQGltcGxlbWVudHMge1R1cm5kb3duUGx1Z2lufVxuICovXG5leHBvcnQgZnVuY3Rpb24gamlyYUlzc3Vlc1BsdWdpbih0dXJuZG93blNlcnZpY2UpIHtcbiAgLy8gSXNzdWUga2V5IGxpbmtzIChlLmcuIFBST0otMTIzKVxuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnamlyYUlzc3VlTGluaycsIHtcbiAgICBmaWx0ZXIobm9kZSkge1xuICAgICAgcmV0dXJuIChcbiAgICAgICAgbm9kZS5ub2RlTmFtZSA9PT0gJ0EnICYmXG4gICAgICAgIG5vZGUuY2xhc3NMaXN0LmNvbnRhaW5zKCdpc3N1ZS1saW5rJylcbiAgICAgICk7XG4gICAgfSxcbiAgICByZXBsYWNlbWVudChfY29udGVudCwgbm9kZSkge1xuICAgICAgY29uc3Qga2V5ID0gbm9kZS5kYXRhc2V0Py5pc3N1ZUtleSB8fCBub2RlLnRleHRDb250ZW50LnRyaW0oKTtcbiAgICAgIGNvbnN0IGhyZWYgPSBub2RlLmdldEF0dHJpYnV0ZSgnaHJlZicpIHx8ICcnO1xuICAgICAgcmV0dXJuIGBbJHtrZXl9XSgke2hyZWZ9KWA7XG4gICAgfSxcbiAgfSk7XG5cbiAgLy8gRW1vdGljb24gaW1hZ2VzIFx1MjE5MiBhbHQgdGV4dFxuICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnamlyYUVtb3RpY29uJywge1xuICAgIGZpbHRlcihub2RlKSB7XG4gICAgICByZXR1cm4gKFxuICAgICAgICBub2RlLm5vZGVOYW1lID09PSAnSU1HJyAmJlxuICAgICAgICBub2RlLmNsYXNzTGlzdC5jb250YWlucygnZW1vdGljb24nKVxuICAgICAgKTtcbiAgICB9LFxuICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICByZXR1cm4gbm9kZS5nZXRBdHRyaWJ1dGUoJ2FsdCcpIHx8ICcnO1xuICAgIH0sXG4gIH0pO1xufVxuIiwgIi8qKlxuICogUGx1Z2luOiBCYXNlNjQgSW1hZ2UgSW5saW5pbmdcbiAqIFJlcGxhY2VzIDxpbWc+IHNyYyB3aXRoIGRhdGEgVVJJcyBmcm9tIGEgcHJlLWZldGNoZWQgbWFwLlxuICogRmFjdG9yeSBmdW5jdGlvbjogY3JlYXRlcyBhIHBsdWdpbiBib3VuZCB0byBhIHNwZWNpZmljIFVSTFx1MjE5MmRhdGFVUkkgbWFwLlxuICogQHBhcmFtIHtNYXA8c3RyaW5nLHN0cmluZz59IGltYWdlQmFzZTY0TWFwIC0gVVJMIFx1MjE5MiBkYXRhIFVSSSBtYXBwaW5nXG4gKiBAcmV0dXJucyB7VHVybmRvd25QbHVnaW59XG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVCYXNlNjRJbWFnZXNQbHVnaW4oaW1hZ2VCYXNlNjRNYXApIHtcbiAgcmV0dXJuIGZ1bmN0aW9uIGJhc2U2NEltYWdlc1BsdWdpbih0dXJuZG93blNlcnZpY2UpIHtcbiAgICB0dXJuZG93blNlcnZpY2UuYWRkUnVsZSgnYmFzZTY0SW1hZ2VzJywge1xuICAgICAgZmlsdGVyOiAnaW1nJyxcbiAgICAgIHJlcGxhY2VtZW50KF9jb250ZW50LCBub2RlKSB7XG4gICAgICAgIGNvbnN0IHNyYyA9IG5vZGUuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCAnJztcbiAgICAgICAgY29uc3QgYWx0ID0gbm9kZS5nZXRBdHRyaWJ1dGUoJ2FsdCcpIHx8ICcnO1xuICAgICAgICBjb25zdCByZXNvbHZlZFNyYyA9IGltYWdlQmFzZTY0TWFwLmdldChzcmMpIHx8IHNyYztcbiAgICAgICAgcmV0dXJuIGAhWyR7YWx0fV0oJHtyZXNvbHZlZFNyY30pYDtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH07XG59XG4iLCAiLyoqXG4gKiBQbHVnaW4gUmVnaXN0cnlcbiAqIENlbnRyYWwgZXhwb3J0IHBvaW50IGZvciBhbGwgVHVybmRvd24gcGx1Z2lucy5cbiAqIE5ldyBwbHVnaW5zIGNhbiBiZSBhZGRlZCBoZXJlIHdpdGhvdXQgbW9kaWZ5aW5nIHN0cmF0ZWd5IGNvZGUgKE9wZW4tQ2xvc2VkKS5cbiAqL1xuZXhwb3J0IHsgY29uZmx1ZW5jZVBhbmVsc1BsdWdpbiB9IGZyb20gJy4vY29uZmx1ZW5jZS1wYW5lbHMuanMnO1xuZXhwb3J0IHsgY29uZmx1ZW5jZUNvZGVQbHVnaW4gfSBmcm9tICcuL2NvbmZsdWVuY2UtY29kZS5qcyc7XG5leHBvcnQgeyBjb25mbHVlbmNlVGFibGVzUGx1Z2luIH0gZnJvbSAnLi9jb25mbHVlbmNlLXRhYmxlcy5qcyc7XG5leHBvcnQgeyBjb25mbHVlbmNlTWVudGlvbnNQbHVnaW4gfSBmcm9tICcuL2NvbmZsdWVuY2UtbWVudGlvbnMuanMnO1xuZXhwb3J0IHsgamlyYUlzc3Vlc1BsdWdpbiB9IGZyb20gJy4vamlyYS1pc3N1ZXMuanMnO1xuZXhwb3J0IHsgY3JlYXRlQmFzZTY0SW1hZ2VzUGx1Z2luIH0gZnJvbSAnLi9iYXNlNjQtaW1hZ2VzLmpzJztcbiIsICIvKipcbiAqIE1hcmtkb3duIFN0cmF0ZWd5XG4gKiBDb252ZXJ0cyBIVE1MIChmcm9tIEppcmEvQ29uZmx1ZW5jZSBET00pIHRvIE1hcmtkb3duLlxuICogVXNlcyBUdXJuZG93biBhcyB0aGUgY29yZSBlbmdpbmUgd2l0aCBhIHBsdWdpbiBhcmNoaXRlY3R1cmUuXG4gKlxuICogQGltcGxlbWVudHMge0NvbnZlcnNpb25TdHJhdGVneX1cbiAqL1xuaW1wb3J0IFR1cm5kb3duU2VydmljZSBmcm9tICd0dXJuZG93bic7XG5pbXBvcnQgeyBnZm0gfSBmcm9tICdAdHJ1dG8vdHVybmRvd24tcGx1Z2luLWdmbSc7XG5pbXBvcnQge1xuICBjb25mbHVlbmNlUGFuZWxzUGx1Z2luLFxuICBjb25mbHVlbmNlQ29kZVBsdWdpbixcbiAgY29uZmx1ZW5jZVRhYmxlc1BsdWdpbixcbiAgY29uZmx1ZW5jZU1lbnRpb25zUGx1Z2luLFxuICBqaXJhSXNzdWVzUGx1Z2luLFxuICBjcmVhdGVCYXNlNjRJbWFnZXNQbHVnaW4sXG59IGZyb20gJy4uL3BsdWdpbnMvaW5kZXguanMnO1xuXG5leHBvcnQgY2xhc3MgTWFya2Rvd25TdHJhdGVneSB7XG4gIC8qKiBAdHlwZSB7c3RyaW5nfSAqL1xuICBnZXQgbmFtZSgpIHtcbiAgICByZXR1cm4gJ21hcmtkb3duJztcbiAgfVxuXG4gIC8qKlxuICAgKiBDb252ZXJ0IEhUTUwgdG8gTWFya2Rvd24uXG4gICAqIEBwYXJhbSB7c3RyaW5nfSBodG1sXG4gICAqIEBwYXJhbSB7T2JqZWN0fSBbb3B0aW9uc11cbiAgICogQHBhcmFtIHtNYXA8c3RyaW5nLHN0cmluZz59IFtvcHRpb25zLmltYWdlQmFzZTY0TWFwXVxuICAgKiBAcGFyYW0ge09iamVjdH0gW29wdGlvbnMubWV0YWRhdGFdXG4gICAqIEByZXR1cm5zIHtzdHJpbmd9XG4gICAqL1xuICBjb252ZXJ0KGh0bWwsIG9wdGlvbnMgPSB7fSkge1xuICAgIGNvbnN0IHsgaW1hZ2VCYXNlNjRNYXAsIG1ldGFkYXRhIH0gPSBvcHRpb25zO1xuICAgIGNvbnN0IHNlcnZpY2UgPSB0aGlzLl9jcmVhdGVTZXJ2aWNlKGltYWdlQmFzZTY0TWFwKTtcbiAgICBsZXQgbWQgPSBzZXJ2aWNlLnR1cm5kb3duKGh0bWwpO1xuXG4gICAgaWYgKG1ldGFkYXRhICYmIE9iamVjdC5rZXlzKG1ldGFkYXRhKS5sZW5ndGggPiAwKSB7XG4gICAgICBtZCA9IHRoaXMuX2J1aWxkRnJvbnRNYXR0ZXIobWV0YWRhdGEpICsgbWQ7XG4gICAgfVxuXG4gICAgcmV0dXJuIG1kO1xuICB9XG5cbiAgLyoqXG4gICAqIENyZWF0ZSBhbmQgY29uZmlndXJlIGEgVHVybmRvd24gaW5zdGFuY2Ugd2l0aCBhbGwgcGx1Z2lucy5cbiAgICogQHByaXZhdGVcbiAgICovXG4gIF9jcmVhdGVTZXJ2aWNlKGltYWdlQmFzZTY0TWFwKSB7XG4gICAgY29uc3Qgc2VydmljZSA9IG5ldyBUdXJuZG93blNlcnZpY2Uoe1xuICAgICAgaGVhZGluZ1N0eWxlOiAnYXR4JyxcbiAgICAgIGNvZGVCbG9ja1N0eWxlOiAnZmVuY2VkJyxcbiAgICAgIGJ1bGxldExpc3RNYXJrZXI6ICctJyxcbiAgICAgIGVtRGVsaW1pdGVyOiAnKicsXG4gICAgfSk7XG5cbiAgICAvLyBDb3JlIEdGTSBzdXBwb3J0XG4gICAgc2VydmljZS51c2UoZ2ZtKTtcblxuICAgIC8vIENvbmZsdWVuY2UgcGx1Z2luc1xuICAgIHNlcnZpY2UudXNlKGNvbmZsdWVuY2VQYW5lbHNQbHVnaW4pO1xuICAgIHNlcnZpY2UudXNlKGNvbmZsdWVuY2VDb2RlUGx1Z2luKTtcbiAgICBzZXJ2aWNlLnVzZShjb25mbHVlbmNlVGFibGVzUGx1Z2luKTtcbiAgICBzZXJ2aWNlLnVzZShjb25mbHVlbmNlTWVudGlvbnNQbHVnaW4pO1xuXG4gICAgLy8gSmlyYSBwbHVnaW5zXG4gICAgc2VydmljZS51c2UoamlyYUlzc3Vlc1BsdWdpbik7XG5cbiAgICAvLyBCYXNlNjQgaW1hZ2UgaW5saW5pbmcgKGNvbmRpdGlvbmFsKVxuICAgIGlmIChpbWFnZUJhc2U2NE1hcCAmJiBpbWFnZUJhc2U2NE1hcC5zaXplID4gMCkge1xuICAgICAgc2VydmljZS51c2UoY3JlYXRlQmFzZTY0SW1hZ2VzUGx1Z2luKGltYWdlQmFzZTY0TWFwKSk7XG4gICAgfVxuXG4gICAgcmV0dXJuIHNlcnZpY2U7XG4gIH1cblxuICAvKipcbiAgICogQnVpbGQgWUFNTCBmcm9udCBtYXR0ZXIgZnJvbSBtZXRhZGF0YSBvYmplY3QuXG4gICAqIEBwcml2YXRlXG4gICAqL1xuICBfYnVpbGRGcm9udE1hdHRlcihtZXRhZGF0YSkge1xuICAgIGNvbnN0IGVudHJpZXMgPSBPYmplY3QuZW50cmllcyhtZXRhZGF0YSlcbiAgICAgIC5tYXAoKFtrZXksIHZhbHVlXSkgPT4gYCR7a2V5fTogJHtKU09OLnN0cmluZ2lmeSh2YWx1ZSl9YClcbiAgICAgIC5qb2luKCdcXG4nKTtcbiAgICByZXR1cm4gYC0tLVxcbiR7ZW50cmllc31cXG4tLS1cXG5cXG5gO1xuICB9XG59XG4iLCAiLyoqXG4gKiBDbGlwYm9hcmQgZXhwb3J0IGZvciBrZXlib2FyZCBzaG9ydGN1dHMgYW5kIGNvbnRleHQgbWVudXMuXG4gKi9cbmltcG9ydCB7IE1hcmtkb3duU3RyYXRlZ3kgfSBmcm9tICcuLi9jb252ZXJ0ZXIvc3RyYXRlZ2llcy9tYXJrZG93bi5qcyc7XG5pbXBvcnQgeyByZWdpc3RlckhhbmRsZXIgfSBmcm9tICcuL21lc3NhZ2UtYnVzLmpzJztcbmltcG9ydCB7IHNob3dOb3RpZmljYXRpb24gfSBmcm9tICcuL25vdGlmaWNhdGlvbi5qcyc7XG5cbmNvbnN0IG1hcmtkb3duU3RyYXRlZ3kgPSBuZXcgTWFya2Rvd25TdHJhdGVneSgpO1xuXG5leHBvcnQgZnVuY3Rpb24gaW5pdFNob3J0Y3V0SGFuZGxlcklzbGFuZCgpIHtcbiAgcmVnaXN0ZXJIYW5kbGVyKCdjb252ZXJ0QW5kQ29weScsIChtc2cpID0+IGhhbmRsZUNvbnZlcnRBbmRDb3B5KG1zZykpO1xufVxuXG5hc3luYyBmdW5jdGlvbiBoYW5kbGVDb252ZXJ0QW5kQ29weSh7IGh0bWwsIG1ldGFkYXRhIH0pIHtcbiAgdHJ5IHtcbiAgICBjb25zdCBtYXJrZG93biA9IG1hcmtkb3duU3RyYXRlZ3kuY29udmVydChodG1sLCB7IG1ldGFkYXRhIH0pO1xuICAgIGF3YWl0IG5hdmlnYXRvci5jbGlwYm9hcmQud3JpdGVUZXh0KG1hcmtkb3duKTtcbiAgICBzaG93Tm90aWZpY2F0aW9uKCdDb3BpZWQgYXMgTWFya2Rvd24hJyk7XG4gICAgcmV0dXJuIHsgc3VjY2VzczogdHJ1ZSB9O1xuICB9IGNhdGNoIChlKSB7XG4gICAgc2hvd05vdGlmaWNhdGlvbignQ29weSBmYWlsZWQ6ICcgKyBlLm1lc3NhZ2UsIHRydWUpO1xuICAgIHJldHVybiB7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogZS5tZXNzYWdlIH07XG4gIH1cbn1cbiIsICIvKipcbiAqIEF0dGFjaG1lbnQgQ29sbGVjdG9yIElzbGFuZFxuICogQ29sbGVjdHMgYWxsIGF0dGFjaG1lbnRzIChpbWFnZXMgKyBmaWxlcykgZnJvbSBKaXJhL0NvbmZsdWVuY2UgcGFnZXMuXG4gKiBSZXR1cm5zIHN0cnVjdHVyZWQgZGF0YSBmb3IgZG93bmxvYWRpbmcgaW50byBvcmdhbml6ZWQgZm9sZGVycy5cbiAqXG4gKiBIYW5kbGVzOiBjb2xsZWN0QXR0YWNobWVudHNcbiAqL1xuaW1wb3J0IHsgcmVnaXN0ZXJIYW5kbGVyIH0gZnJvbSAnLi9tZXNzYWdlLWJ1cy5qcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBpbml0QXR0YWNobWVudENvbGxlY3RvcklzbGFuZCgpIHtcbiAgcmVnaXN0ZXJIYW5kbGVyKCdjb2xsZWN0QXR0YWNobWVudHMnLCAoKSA9PiBQcm9taXNlLnJlc29sdmUoY29sbGVjdEF0dGFjaG1lbnRzKCkpKTtcbn1cblxuZnVuY3Rpb24gY29sbGVjdEF0dGFjaG1lbnRzKCkge1xuICBjb25zdCBhdHRhY2htZW50cyA9IHtcbiAgICBpbWFnZXM6IFtdLFxuICAgIGZpbGVzOiBbXSxcbiAgICBwYWdlVGl0bGU6IHNhbml0aXplRm9yRm9sZGVyKGRvY3VtZW50LnRpdGxlKSxcbiAgfTtcblxuICAvLyAxLiBDb2xsZWN0IGFsbCBpbWFnZXMgZnJvbSB0aGUgcGFnZSBjb250ZW50XG4gIGNvbnN0IGNvbnRlbnRFbCA9XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcignW2RhdGEtdGVzdGlkPVwicGFnZS1jb250ZW50XCJdJykgfHxcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjbWFpbi1jb250ZW50JykgfHxcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5maWVsZC5yaWNoLXRleHQuZGVzY3JpcHRpb25cIl0nKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNkZXNjcmlwdGlvbi12YWwnKSB8fFxuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ21haW4nKSB8fFxuICAgIGRvY3VtZW50LmJvZHk7XG5cbiAgY29uc3QgaW1ncyA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yQWxsKCdpbWcnKTtcbiAgY29uc3Qgc2VlblVybHMgPSBuZXcgU2V0KCk7XG5cbiAgZm9yIChjb25zdCBpbWcgb2YgaW1ncykge1xuICAgIGNvbnN0IHVybCA9IGdldEJlc3RJbWFnZVVybChpbWcpO1xuICAgIGlmICghdXJsIHx8IHVybC5zdGFydHNXaXRoKCdkYXRhOicpIHx8IHNlZW5VcmxzLmhhcyh1cmwpKSBjb250aW51ZTtcbiAgICBzZWVuVXJscy5hZGQodXJsKTtcblxuICAgIGNvbnN0IGFsdCA9IGltZy5nZXRBdHRyaWJ1dGUoJ2FsdCcpIHx8ICcnO1xuICAgIGNvbnN0IG1lZGlhTmFtZSA9IGltZy5nZXRBdHRyaWJ1dGUoJ2RhdGEtdGVzdC1tZWRpYS1uYW1lJykgfHwgJyc7XG4gICAgY29uc3QgZmlsZW5hbWUgPSBtZWRpYU5hbWUgfHwgYWx0IHx8IGV4dHJhY3RGaWxlbmFtZSh1cmwpIHx8IGBpbWFnZV8ke3NlZW5VcmxzLnNpemV9YDtcblxuICAgIGF0dGFjaG1lbnRzLmltYWdlcy5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKHVybCksXG4gICAgICBmaWxlbmFtZTogc2FuaXRpemVGaWxlbmFtZShmaWxlbmFtZSksXG4gICAgfSk7XG4gIH1cblxuICAvLyAyLiBDb2xsZWN0IGZpbGUgYXR0YWNobWVudHMgZnJvbSBDb25mbHVlbmNlIGF0dGFjaG1lbnQgcGFuZWxcbiAgY29uc3QgYXR0YWNoTGlua3MgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKFxuICAgICdbZGF0YS10ZXN0aWQ9XCJhdHRhY2htZW50LXBhbmVsXCJdIGFbaHJlZl0sIC5hdHRhY2htZW50LWNvbnRlbnQgYVtocmVmXSwgLmF0dGFjaG1lbnRzIGFbZG93bmxvYWRdJ1xuICApO1xuICBmb3IgKGNvbnN0IGxpbmsgb2YgYXR0YWNoTGlua3MpIHtcbiAgICBjb25zdCBocmVmID0gbGluay5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgICBpZiAoIWhyZWYgfHwgc2VlblVybHMuaGFzKGhyZWYpKSBjb250aW51ZTtcbiAgICBzZWVuVXJscy5hZGQoaHJlZik7XG5cbiAgICBjb25zdCBmaWxlbmFtZSA9IGxpbmsuZ2V0QXR0cmlidXRlKCdkb3dubG9hZCcpIHx8XG4gICAgICBsaW5rLnRleHRDb250ZW50LnRyaW0oKSB8fFxuICAgICAgZXh0cmFjdEZpbGVuYW1lKGhyZWYpO1xuXG4gICAgYXR0YWNobWVudHMuZmlsZXMucHVzaCh7XG4gICAgICB1cmw6IGRlY29kZUh0bWxFbnRpdGllcyhuZXcgVVJMKGhyZWYsIHdpbmRvdy5sb2NhdGlvbi5ocmVmKS50b1N0cmluZygpKSxcbiAgICAgIGZpbGVuYW1lOiBzYW5pdGl6ZUZpbGVuYW1lKGZpbGVuYW1lKSxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIDMuIENvbGxlY3QgZnJvbSBKaXJhIGF0dGFjaG1lbnQgc2VjdGlvblxuICBjb25zdCBqaXJhQXR0YWNobWVudHMgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKFxuICAgICdbZGF0YS10ZXN0aWQ9XCJpc3N1ZS52aWV3cy5pc3N1ZS1iYXNlLmZvdW5kYXRpb24uYXR0YWNobWVudC1wYW5lbFwiXSBhW2hyZWZdLCAuYXR0YWNobWVudC10aHVtYiBhW2hyZWZdJ1xuICApO1xuICBmb3IgKGNvbnN0IGxpbmsgb2YgamlyYUF0dGFjaG1lbnRzKSB7XG4gICAgY29uc3QgaHJlZiA9IGxpbmsuZ2V0QXR0cmlidXRlKCdocmVmJyk7XG4gICAgaWYgKCFocmVmIHx8IHNlZW5VcmxzLmhhcyhocmVmKSkgY29udGludWU7XG4gICAgc2VlblVybHMuYWRkKGhyZWYpO1xuXG4gICAgY29uc3QgZmlsZW5hbWUgPSBsaW5rLmdldEF0dHJpYnV0ZSgnZG93bmxvYWQnKSB8fFxuICAgICAgbGluay5xdWVyeVNlbGVjdG9yKCdpbWcnKT8uZ2V0QXR0cmlidXRlKCdhbHQnKSB8fFxuICAgICAgbGluay50ZXh0Q29udGVudC50cmltKCkgfHxcbiAgICAgIGV4dHJhY3RGaWxlbmFtZShocmVmKTtcblxuICAgIGF0dGFjaG1lbnRzLmZpbGVzLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXMobmV3IFVSTChocmVmLCB3aW5kb3cubG9jYXRpb24uaHJlZikudG9TdHJpbmcoKSksXG4gICAgICBmaWxlbmFtZTogc2FuaXRpemVGaWxlbmFtZShmaWxlbmFtZSksXG4gICAgfSk7XG4gIH1cblxuICAvLyA0LiBDb2xsZWN0IGlubGluZSBmaWxlIGF0dGFjaG1lbnRzIChDb25mbHVlbmNlIG1lZGlhIGNhcmRzLCBzbWFydCBsaW5rcywgaW5saW5lIGNhcmRzKVxuICAvLyAgICBUaGVzZSBhcmUgbm9uLWltYWdlIGZpbGVzIGVtYmVkZGVkIGlubGluZSAoZS5nLiwgLnR4dCwgLnBkZiwgLmRpZmYpXG4gIGNvbnN0IGlubGluZUZpbGVTZWxlY3RvcnMgPSBbXG4gICAgLy8gQ29uZmx1ZW5jZSBDbG91ZDogaW5saW5lIG1lZGlhIGNhcmRzXG4gICAgJ1tkYXRhLXRlc3RpZD1cIm1lZGlhLWlubGluZVwiXSBhW2hyZWZdJyxcbiAgICAnW2RhdGEtdGVzdGlkPVwibWVkaWEtZmlsZS1jYXJkLXZpZXdcIl0gYVtocmVmXScsXG4gICAgJ1tkYXRhLXRlc3RpZD1cImlubGluZS1jYXJkLXJlc29sdmVkLXZpZXdcIl0gYVtocmVmXScsXG4gICAgLy8gQ29uZmx1ZW5jZSBDbG91ZDogbWVkaWEgc2luZ2xlIChub24taW1hZ2UgZmlsZXMpXG4gICAgJ1tkYXRhLW5vZGUtdHlwZT1cIm1lZGlhU2luZ2xlXCJdIGFbaHJlZl0nLFxuICAgICdbZGF0YS1ub2RlLXR5cGU9XCJtZWRpYUlubGluZVwiXSBhW2hyZWZdJyxcbiAgICAvLyBDb25mbHVlbmNlOiBlbWJlZGRlZCBmaWxlIHdyYXBwZXJcbiAgICAnLmNvbmZsdWVuY2UtZW1iZWRkZWQtZmlsZSBhW2hyZWZdJyxcbiAgICAnc3Bhbi5jb25mbHVlbmNlLWVtYmVkZGVkLWZpbGUtd3JhcHBlciBhW2hyZWZdJyxcbiAgICAvLyBTbWFydCBsaW5rcyAvIGJsb2NrIGNhcmRzXG4gICAgJ1tkYXRhLXRlc3RpZD1cImJsb2NrLWNhcmQtcmVzb2x2ZWQtdmlld1wiXSBhW2hyZWZdJyxcbiAgICAnW2RhdGEtdGVzdGlkPVwic21hcnQtYmxvY2stdGl0bGUtcmVzb2x2ZWQtdmlld1wiXScsXG4gICAgLy8gR2VuZXJpYzogbGlua3MgdG8gQXRsYXNzaWFuIG1lZGlhIENETiBmaWxlcyAobm9uLWltYWdlKVxuICAgICdhW2hyZWYqPVwibWVkaWEtY2RuLmF0bGFzc2lhbi5jb20vZmlsZS9cIl0nLFxuICAgICdhW2hyZWYqPVwiL3dpa2kvZG93bmxvYWQvYXR0YWNobWVudHMvXCJdJyxcbiAgICAnYVtocmVmKj1cIi93aWtpL2Rvd25sb2FkL3RodW1ibmFpbHMvXCJdJyxcbiAgICAvLyBKaXJhOiBhdHRhY2htZW50IGxpbmtzIGluIGRlc2NyaXB0aW9uL2NvbW1lbnRzXG4gICAgJ2EuYXR0YWNobWVudC1saW5rW2hyZWZdJyxcbiAgICAnYVtkYXRhLWF0dGFjaG1lbnQtaWRdW2hyZWZdJyxcbiAgXTtcblxuICBjb25zdCBpbmxpbmVGaWxlcyA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yQWxsKGlubGluZUZpbGVTZWxlY3RvcnMuam9pbignLCAnKSk7XG4gIGZvciAoY29uc3QgZWwgb2YgaW5saW5lRmlsZXMpIHtcbiAgICBjb25zdCBocmVmID0gZWwuZ2V0QXR0cmlidXRlKCdocmVmJykgfHwgZWwuY2xvc2VzdCgnYScpPy5nZXRBdHRyaWJ1dGUoJ2hyZWYnKTtcbiAgICBpZiAoIWhyZWYgfHwgc2VlblVybHMuaGFzKGhyZWYpKSBjb250aW51ZTtcblxuICAgIC8vIFNraXAgaWYgaXQncyBhbiBpbWFnZSBVUkwgd2UgYWxyZWFkeSBjb2xsZWN0ZWRcbiAgICBpZiAoL1xcLihwbmd8anBnfGpwZWd8Z2lmfHN2Z3x3ZWJwKShcXD98JCkvaS50ZXN0KGhyZWYpKSBjb250aW51ZTtcblxuICAgIHNlZW5VcmxzLmFkZChocmVmKTtcblxuICAgIGNvbnN0IGZpbGVuYW1lID1cbiAgICAgIGVsLmdldEF0dHJpYnV0ZSgnZG93bmxvYWQnKSB8fFxuICAgICAgZWwuZ2V0QXR0cmlidXRlKCdkYXRhLXRlc3RpZCcpPy5pbmNsdWRlcygndGl0bGUnKSAmJiBlbC50ZXh0Q29udGVudC50cmltKCkgfHxcbiAgICAgIGVsLnRleHRDb250ZW50LnRyaW0oKSB8fFxuICAgICAgZWwuY2xvc2VzdCgnW2RhdGEtZmlsZW5hbWVdJyk/LmdldEF0dHJpYnV0ZSgnZGF0YS1maWxlbmFtZScpIHx8XG4gICAgICBleHRyYWN0RmlsZW5hbWUoaHJlZik7XG5cbiAgICBpZiAoZmlsZW5hbWUpIHtcbiAgICAgIGF0dGFjaG1lbnRzLmZpbGVzLnB1c2goe1xuICAgICAgICB1cmw6IGRlY29kZUh0bWxFbnRpdGllcyhuZXcgVVJMKGhyZWYsIHdpbmRvdy5sb2NhdGlvbi5ocmVmKS50b1N0cmluZygpKSxcbiAgICAgICAgZmlsZW5hbWU6IHNhbml0aXplRmlsZW5hbWUoZmlsZW5hbWUpLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgLy8gNS4gQ29sbGVjdCBmcm9tIGRhdGEtZmlsZWlkIGF0dHJpYnV0ZXMgKENvbmZsdWVuY2UgbWVkaWEgbm9kZXMgd2l0aG91dCB2aXNpYmxlIGxpbmtzKVxuICBjb25zdCBtZWRpYU5vZGVzID0gY29udGVudEVsLnF1ZXJ5U2VsZWN0b3JBbGwoJ1tkYXRhLWZpbGVpZF0nKTtcbiAgZm9yIChjb25zdCBub2RlIG9mIG1lZGlhTm9kZXMpIHtcbiAgICBpZiAobm9kZS50YWdOYW1lID09PSAnSU1HJykgY29udGludWU7IC8vIGltYWdlcyBhbHJlYWR5IGhhbmRsZWRcbiAgICBjb25zdCBmaWxlSWQgPSBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS1maWxlaWQnKTtcbiAgICBjb25zdCBjb2xsZWN0aW9uID0gbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtZmlsZWNvbGxlY3Rpb24nKSB8fCAnJztcbiAgICBpZiAoIWZpbGVJZCB8fCBzZWVuVXJscy5oYXMoZmlsZUlkKSkgY29udGludWU7XG4gICAgc2VlblVybHMuYWRkKGZpbGVJZCk7XG5cbiAgICAvLyBDb25zdHJ1Y3QgdGhlIGRvd25sb2FkIFVSTCBmcm9tIGZpbGUgSURcbiAgICBjb25zdCBtZWRpYU5hbWUgPSBub2RlLmdldEF0dHJpYnV0ZSgnZGF0YS10ZXN0LW1lZGlhLW5hbWUnKSB8fFxuICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoJ2RhdGEtbWVkaWEtbmFtZScpIHx8XG4gICAgICBub2RlLmNsb3Nlc3QoJ1tkYXRhLW1lZGlhLW5hbWVdJyk/LmdldEF0dHJpYnV0ZSgnZGF0YS1tZWRpYS1uYW1lJykgfHxcbiAgICAgIG5vZGUudGV4dENvbnRlbnQudHJpbSgpIHx8XG4gICAgICBmaWxlSWQ7XG5cbiAgICAvLyBVc2UgdGhlIENvbmZsdWVuY2UgZG93bmxvYWQgQVBJIFVSTCBwYXR0ZXJuXG4gICAgY29uc3QgYmFzZVVybCA9IHdpbmRvdy5sb2NhdGlvbi5vcmlnaW47XG4gICAgY29uc3QgZG93bmxvYWRVcmwgPSBgJHtiYXNlVXJsfS93aWtpL3Jlc3QvYXBpL21lZGlhZmlsZS8ke2ZpbGVJZH0vY29udGVudGA7XG5cbiAgICBhdHRhY2htZW50cy5maWxlcy5wdXNoKHtcbiAgICAgIHVybDogZG93bmxvYWRVcmwsXG4gICAgICBmaWxlbmFtZTogc2FuaXRpemVGaWxlbmFtZShtZWRpYU5hbWUpLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gNi4gQ29sbGVjdCB2aWRlb3MgKDx2aWRlbz4sIDxzb3VyY2U+LCBDb25mbHVlbmNlIHZpZGVvIHBsYXllcnMpXG4gIGNvbnN0IHZpZGVvcyA9IGNvbnRlbnRFbC5xdWVyeVNlbGVjdG9yQWxsKCd2aWRlbycpO1xuICBmb3IgKGNvbnN0IHZpZGVvIG9mIHZpZGVvcykge1xuICAgIC8vIFRyeSA8c291cmNlPiBjaGlsZHJlbiBmaXJzdCwgdGhlbiB2aWRlbyBzcmNcbiAgICBjb25zdCBzb3VyY2VzID0gdmlkZW8ucXVlcnlTZWxlY3RvckFsbCgnc291cmNlW3NyY10nKTtcbiAgICBjb25zdCBzcmNMaXN0ID0gc291cmNlcy5sZW5ndGggPiAwXG4gICAgICA/IFsuLi5zb3VyY2VzXS5tYXAoKHMpID0+IHMuZ2V0QXR0cmlidXRlKCdzcmMnKSlcbiAgICAgIDogW3ZpZGVvLmdldEF0dHJpYnV0ZSgnc3JjJyldO1xuXG4gICAgZm9yIChjb25zdCBzcmMgb2Ygc3JjTGlzdCkge1xuICAgICAgaWYgKCFzcmMgfHwgc3JjLnN0YXJ0c1dpdGgoJ2RhdGE6JykgfHwgc2VlblVybHMuaGFzKHNyYykpIGNvbnRpbnVlO1xuICAgICAgc2VlblVybHMuYWRkKHNyYyk7XG4gICAgICBjb25zdCBuYW1lID0gdmlkZW8uZ2V0QXR0cmlidXRlKCdkYXRhLXRlc3QtbWVkaWEtbmFtZScpIHx8XG4gICAgICAgIHZpZGVvLmdldEF0dHJpYnV0ZSgnZGF0YS1tZWRpYS1uYW1lJykgfHxcbiAgICAgICAgZXh0cmFjdEZpbGVuYW1lKHNyYykgfHwgYHZpZGVvXyR7c2VlblVybHMuc2l6ZX1gO1xuICAgICAgYXR0YWNobWVudHMuZmlsZXMucHVzaCh7XG4gICAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKHVwZ3JhZGVNZWRpYVVybChzcmMpKSxcbiAgICAgICAgZmlsZW5hbWU6IHNhbml0aXplRmlsZW5hbWUobmFtZSksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICAvLyA3LiBDb2xsZWN0IENvbmZsdWVuY2UgbWVkaWEgY2FyZHMgdGhhdCBhcmUgdmlkZW9zIChwb3N0ZXIgYXR0cmlidXRlID0gdmlkZW8gdGh1bWJuYWlsKVxuICBjb25zdCB2aWRlb0NhcmRzID0gY29udGVudEVsLnF1ZXJ5U2VsZWN0b3JBbGwoXG4gICAgJ1tkYXRhLXRlc3RpZD1cIm1lZGlhLWNhcmQtdmlld1wiXSB2aWRlb1tzcmNdLCBbZGF0YS10eXBlPVwidmlkZW9cIl0gW3NyY10sIFtkYXRhLXRlc3RpZCo9XCJ2aWRlb1wiXSBbc3JjXSdcbiAgKTtcbiAgZm9yIChjb25zdCB2YyBvZiB2aWRlb0NhcmRzKSB7XG4gICAgY29uc3Qgc3JjID0gdmMuZ2V0QXR0cmlidXRlKCdzcmMnKTtcbiAgICBpZiAoIXNyYyB8fCBzcmMuc3RhcnRzV2l0aCgnZGF0YTonKSB8fCBzZWVuVXJscy5oYXMoc3JjKSkgY29udGludWU7XG4gICAgc2VlblVybHMuYWRkKHNyYyk7XG4gICAgY29uc3QgbmFtZSA9IHZjLmNsb3Nlc3QoJ1tkYXRhLW1lZGlhLW5hbWVdJyk/LmdldEF0dHJpYnV0ZSgnZGF0YS1tZWRpYS1uYW1lJykgfHxcbiAgICAgIHZjLmNsb3Nlc3QoJ1tkYXRhLWZpbGVuYW1lXScpPy5nZXRBdHRyaWJ1dGUoJ2RhdGEtZmlsZW5hbWUnKSB8fFxuICAgICAgZXh0cmFjdEZpbGVuYW1lKHNyYykgfHwgJ3ZpZGVvJztcbiAgICBhdHRhY2htZW50cy5maWxlcy5wdXNoKHtcbiAgICAgIHVybDogZGVjb2RlSHRtbEVudGl0aWVzKHVwZ3JhZGVNZWRpYVVybChzcmMpKSxcbiAgICAgIGZpbGVuYW1lOiBzYW5pdGl6ZUZpbGVuYW1lKG5hbWUpLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gOC4gQ2F0Y2ggYW55IHJlbWFpbmluZyBtZWRpYSBDRE4gbGlua3MgKHZpZGVvL2F1ZGlvL2ZpbGUpIG5vdCB5ZXQgY29sbGVjdGVkXG4gIGNvbnN0IG1lZGlhQ2RuTGlua3MgPSBjb250ZW50RWwucXVlcnlTZWxlY3RvckFsbCgnYVtocmVmKj1cIm1lZGlhLWNkbi5hdGxhc3NpYW4uY29tXCJdJyk7XG4gIGZvciAoY29uc3QgbGluayBvZiBtZWRpYUNkbkxpbmtzKSB7XG4gICAgY29uc3QgaHJlZiA9IGxpbmsuZ2V0QXR0cmlidXRlKCdocmVmJyk7XG4gICAgaWYgKCFocmVmIHx8IHNlZW5VcmxzLmhhcyhocmVmKSkgY29udGludWU7XG4gICAgc2VlblVybHMuYWRkKGhyZWYpO1xuICAgIGNvbnN0IG5hbWUgPSBsaW5rLnRleHRDb250ZW50LnRyaW0oKSB8fCBleHRyYWN0RmlsZW5hbWUoaHJlZikgfHwgJ2ZpbGUnO1xuICAgIGF0dGFjaG1lbnRzLmZpbGVzLnB1c2goe1xuICAgICAgdXJsOiBkZWNvZGVIdG1sRW50aXRpZXMoaHJlZiksXG4gICAgICBmaWxlbmFtZTogc2FuaXRpemVGaWxlbmFtZShuYW1lKSxcbiAgICB9KTtcbiAgfVxuXG4gIHJldHVybiBhdHRhY2htZW50cztcbn1cblxuZnVuY3Rpb24gZ2V0QmVzdEltYWdlVXJsKGltZykge1xuICBjb25zdCBzcmNzZXQgPSBpbWcuZ2V0QXR0cmlidXRlKCdzcmNzZXQnKTtcbiAgaWYgKHNyY3NldCkge1xuICAgIGNvbnN0IGVudHJpZXMgPSBzcmNzZXQuc3BsaXQoJywnKS5tYXAoKGUpID0+IHtcbiAgICAgIGNvbnN0IHBhcnRzID0gZS50cmltKCkuc3BsaXQoL1xccysvKTtcbiAgICAgIHJldHVybiB7IHVybDogcGFydHNbMF0sIG11bHQ6IHBhcnNlRmxvYXQocGFydHNbMV0pIHx8IDEgfTtcbiAgICB9KTtcbiAgICBlbnRyaWVzLnNvcnQoKGEsIGIpID0+IGIubXVsdCAtIGEubXVsdCk7XG4gICAgaWYgKGVudHJpZXNbMF0/LnVybCkge1xuICAgICAgcmV0dXJuIHVwZ3JhZGVNZWRpYVVybChlbnRyaWVzWzBdLnVybCk7XG4gICAgfVxuICB9XG4gIGNvbnN0IHNyYyA9IGltZy5nZXRBdHRyaWJ1dGUoJ3NyYycpO1xuICByZXR1cm4gc3JjID8gdXBncmFkZU1lZGlhVXJsKHNyYykgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB1cGdyYWRlTWVkaWFVcmwodXJsKSB7XG4gIGlmICghdXJsLmluY2x1ZGVzKCdtZWRpYS1jZG4uYXRsYXNzaWFuLmNvbScpICYmICF1cmwuaW5jbHVkZXMoJ21lZGlhLmF0bGFzc2lhbi5jb20nKSkge1xuICAgIHJldHVybiB1cmw7XG4gIH1cbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJzZWQgPSBuZXcgVVJMKHVybCk7XG4gICAgcGFyc2VkLnNlYXJjaFBhcmFtcy5zZXQoJ3dpZHRoJywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnaGVpZ2h0JywgJzQwOTYnKTtcbiAgICBwYXJzZWQuc2VhcmNoUGFyYW1zLnNldCgnbW9kZScsICdmdWxsLWZpdCcpO1xuICAgIHJldHVybiBwYXJzZWQudG9TdHJpbmcoKTtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIHVybDtcbiAgfVxufVxuXG5mdW5jdGlvbiBleHRyYWN0RmlsZW5hbWUodXJsKSB7XG4gIHRyeSB7XG4gICAgY29uc3QgcGF0aG5hbWUgPSBuZXcgVVJMKHVybCkucGF0aG5hbWU7XG4gICAgY29uc3QgcGFydHMgPSBwYXRobmFtZS5zcGxpdCgnLycpO1xuICAgIHJldHVybiBwYXJ0c1twYXJ0cy5sZW5ndGggLSAxXSB8fCAnJztcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuICcnO1xuICB9XG59XG5cbmZ1bmN0aW9uIHNhbml0aXplRmlsZW5hbWUobmFtZSkge1xuICByZXR1cm4gbmFtZVxuICAgIC5yZXBsYWNlKC9bPD46XCIvXFxcXHw/KlxceDAwLVxceDFmXS9nLCAnJylcbiAgICAucmVwbGFjZSgvXFxzKy9nLCAnXycpXG4gICAgLnN1YnN0cmluZygwLCAxMjApXG4gICAgfHwgJ2ZpbGUnO1xufVxuXG5mdW5jdGlvbiBzYW5pdGl6ZUZvckZvbGRlcihuYW1lKSB7XG4gIHJldHVybiBuYW1lXG4gICAgLnJlcGxhY2UoL1s8PjpcIi9cXFxcfD8qXFx4MDAtXFx4MWZdL2csICcnKVxuICAgIC5yZXBsYWNlKC9cXHMrL2csICdfJylcbiAgICAuc3Vic3RyaW5nKDAsIDgwKVxuICAgIHx8ICdleHBvcnQnO1xufVxuXG5mdW5jdGlvbiBkZWNvZGVIdG1sRW50aXRpZXMoc3RyKSB7XG4gIHJldHVybiBzdHIucmVwbGFjZSgvJmFtcDsvZywgJyYnKTtcbn1cbiIsICIvKipcbiAqIElzbGFuZHMgT3JjaGVzdHJhdG9yXG4gKiBFbnRyeSBwb2ludCBmb3IgdGhlIGNvbnRlbnQgc2NyaXB0LlxuICogSW5pdGlhbGl6ZXMgdGhlIG1lc3NhZ2UgYnVzIGFuZCBhbGwgaXNsYW5kcy5cbiAqXG4gKiBFYWNoIGlzbGFuZCBpcyBzZWxmLWNvbnRhaW5lZCBhbmQgY29tbXVuaWNhdGVzIG9ubHkgdGhyb3VnaCB0aGUgbWVzc2FnZSBidXMuXG4gKiBOZXcgaXNsYW5kcyBjYW4gYmUgYWRkZWQgaGVyZSB3aXRob3V0IG1vZGlmeWluZyBleGlzdGluZyBvbmVzIChPcGVuLUNsb3NlZCkuXG4gKi9cbmltcG9ydCB7IGluaXRNZXNzYWdlQnVzIH0gZnJvbSAnLi9tZXNzYWdlLWJ1cy5qcyc7XG5pbXBvcnQgeyBpbml0RXh0cmFjdG9ySXNsYW5kIH0gZnJvbSAnLi9leHRyYWN0b3IuanMnO1xuaW1wb3J0IHsgaW5pdEluc2VydGVySXNsYW5kIH0gZnJvbSAnLi9pbnNlcnRlci5qcyc7XG5pbXBvcnQgeyBpbml0SHRtbEV4cG9ydGVySXNsYW5kIH0gZnJvbSAnLi9odG1sLWV4cG9ydGVyLmpzJztcbmltcG9ydCB7IGluaXRTaG9ydGN1dEhhbmRsZXJJc2xhbmQgfSBmcm9tICcuL3Nob3J0Y3V0LWhhbmRsZXIuanMnO1xuaW1wb3J0IHsgaW5pdEF0dGFjaG1lbnRDb2xsZWN0b3JJc2xhbmQgfSBmcm9tICcuL2F0dGFjaG1lbnQtY29sbGVjdG9yLmpzJztcblxuLy8gQm9vdCBzZXF1ZW5jZTogaW5pdGlhbGl6ZSBtZXNzYWdlIGJ1cywgdGhlbiByZWdpc3RlciBhbGwgaXNsYW5kc1xuaW5pdE1lc3NhZ2VCdXMoKTtcbmluaXRFeHRyYWN0b3JJc2xhbmQoKTtcbmluaXRJbnNlcnRlcklzbGFuZCgpO1xuaW5pdEh0bWxFeHBvcnRlcklzbGFuZCgpO1xuaW5pdFNob3J0Y3V0SGFuZGxlcklzbGFuZCgpO1xuaW5pdEF0dGFjaG1lbnRDb2xsZWN0b3JJc2xhbmQoKTtcbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFpQk8sV0FBUyxnQkFBZ0IsYUFBYSxTQUFTO0FBQ3BELFFBQUksU0FBUyxJQUFJLFdBQVcsR0FBRztBQUM3QixjQUFRLEtBQUsseUNBQXlDLFdBQVcsR0FBRztBQUFBLElBQ3RFO0FBQ0Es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ZW50IiwgIm5vb3BUZXN0IiwgImxleGVyIiwgIlRva2VuaXplciIsICJvcHRpb25zIiwgImxpc3QiLCAibGluayIsICJtYW5nbGUiLCAic21hcnR5cGFudHMiLCAiTGV4ZXIiLCAicnVsZXMiLCAibmV4dCIsICJpbmxpbmUiLCAiUmVuZGVyZXIiLCAiVGV4dFJlbmRlcmVyIiwgIlNsdWdnZXIiLCAic2x1ZyIsICJQYXJzZXIiLCAicGFyc2UiLCAicGFyc2VyIiwgInBhcnNlSW5saW5lIiwgImNlbGwiLCAiSG9va3MiLCAiZG9uZSIsICJzcmMiLCAidG9rZW5zIiwgImh0bWwiLCAiYXJncyIsICJfbG9vcCIsICJwcm9wIiwgIl9sb29wMiIsICJfbG9vcDMiLCAicmV0IiwgIl9sb29wNCIsICJKMk0iLCAiSjJNIiwgImVzY2FwZUh0bWwiLCAicnVsZXMiLCAicnVsZXMiLCAiaXNCbG9jayIsICJpc1ZvaWQiLCAibm9kZSIsICJuZXh0IiwgInJvb3QiLCAiY2VsbCIsICJydWxlcyIsICJjbGVhbkNlbGxDb250ZW50IiwgImNlbGwiLCAiZGVjb2RlSHRtbEVudGl0aWVzIl0KfQo=
