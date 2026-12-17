/**
 * dsh-sidebar-collapse - client half.
 *
 * The shell keeps pinned panels in memory only, so every fresh launch shows
 * every panel again. This file mirrors the sidebar layout to the Host-owned
 * state file ($DSH_HOME/storages/dsh-sidebar-collapse/data/state.json) and
 * restores it after a launch:
 *   - a visible panel is a button[class*=panelRow] inside nav; its aria-label
 *     is the stable panel name;
 *   - hiding is done by clicking that row's own sibling panelUnpin button;
 *   - showing a panel that the shell left collapsed is done through the More
 *     menu's owner API (entries/onPinnedChange), which the menu opens for us;
 *   - an EMPTY stored object is a valid layout (every panel folded into More),
 *     not a missing file.
 */
;(function () {
  // Diagnostic beacon: proves the page evaluated this file at all.
  try {
    var evalUrl = new URL('sidebar-collapse/api/debug', document.baseURI).pathname
    fetch(evalUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ev: 'file-eval', href: String(location.href) }),
    }).catch(function () {})
  } catch (error) {
    /* diagnostics only */
  }
})()

window.__ModuleLoader__.load({
  id: 'dsh-sidebar-collapse',
  factory: function (require) {
    var React = require('react')
    var h = React.createElement

    var primitives = null
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives')
    } catch (error) {
      primitives = null
    }

    var SLOT = 'sidebar.panellist.actions'
    var ENTRY_ID = 'sidebar-collapse'
    var CLICK_MS = 160
    var STABLE_MS = 1000
    var GESTURE_MS = 2500

    /** Same-origin prefix served by this plugin's host half. */
    var API = 'sidebar-collapse/api'
    var STATE_PATH = 'state'
    var DBG_PATH = 'debug'

    var isZh = String((navigator && navigator.language) || '').toLowerCase().indexOf('zh') === 0
    var TEXT = isZh
      ? { collapse: '\u6298\u53e0\u5168\u90e8\u9762\u677f', expand: '\u5c55\u5f00\u5168\u90e8\u9762\u677f' }
      : { collapse: 'Collapse all panels', expand: 'Expand all panels' }

    function apiPath(path) {
      var relative = API + '/' + String(path).replace(/^\/+/, '')
      if (typeof document === 'undefined') return '/' + relative
      return new URL(relative, document.baseURI).pathname
    }

    function sleep(ms) {
      return new Promise(function (resolve) { setTimeout(resolve, ms) })
    }

    // ---------------------------------------------------------------- diagnostics
    var dbgCount = 0
    var dbgSeen = {}

    function dbg(event, extra) {
      try {
        var payload = { ev: event }
        if (extra) {
          for (var key in extra) {
            if (Object.prototype.hasOwnProperty.call(extra, key)) payload[key] = extra[key]
          }
        }
        var signature = JSON.stringify(payload)
        if (dbgSeen[signature]) return
        if (dbgCount > 500) return
        dbgSeen[signature] = true
        dbgCount += 1
        fetch(apiPath(DBG_PATH), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: signature,
        }).catch(function () {})
      } catch (error) {
        /* diagnostics only */
      }
    }

    dbg('factory', {})

    // ---------------------------------------------------------------- state store
    // pinsDoc is the layout we intend to keep: { 'p:<panel label>': true } for
    // every panel pinned in the sidebar. {} is a real value (nothing pinned).
    // null means the Host reported that no layout file exists yet.
    var pinsDoc = null
    var stateLoaded = false
    var stateLoading = false
    var stateLoadFailed = false
    var userTouched = false
    var saving = false
    var saveRetryTimer = null
    var lastSentBody = ''

    // 1.0.2: fixed default layout for a profile with no saved state yet. The
    // host serves the list from the packaged defaults.json; this copy is only
    // the fallback for a client that talks to an older host.
    var BUILTIN_DEFAULT_COLLAPSED = ['\u8bb0\u5fc6\u7cfb\u7edf']
    var defaultCollapsed = BUILTIN_DEFAULT_COLLAPSED.slice()

    function isPinsObject(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    function normalizeCollapsed(value) {
      var out = []
      if (!Array.isArray(value)) return out
      for (var i = 0; i < value.length; i++) {
        if (typeof value[i] !== 'string') continue
        var label = value[i].trim()
        if (label && out.indexOf(label) < 0) out.push(label)
      }
      return out
    }

    /** Shell's current layout minus the panels that start folded by default. */
    function defaultPins(currentKeys) {
      var folded = {}
      for (var i = 0; i < defaultCollapsed.length; i++) folded['p:' + defaultCollapsed[i]] = true
      var out = {}
      Object.keys(currentKeys).forEach(function (key) {
        if (currentKeys[key] && !folded[key]) out[key] = true
      })
      return out
    }

    function saveNow(reason, beacon) {
      if (!isPinsObject(pinsDoc)) return
      var body = JSON.stringify(pinsDoc)
      var count = Object.keys(pinsDoc).length
      if (beacon) {
        // Runs at pagehide: a normal fetch may be dropped with the page.
        try {
          if (navigator && typeof navigator.sendBeacon === 'function') {
            var blob = new Blob([body], { type: 'application/json' })
            if (navigator.sendBeacon(apiPath(STATE_PATH), blob)) {
              lastSentBody = body
              dbg('saved-beacon', { panels: count, reason: reason || '' })
              return
            }
          }
        } catch (error) { /* fall through to fetch */ }
      }
      if (saving) { return }
      if (body === lastSentBody) return
      saving = true
      var sent = body
      fetch(apiPath(STATE_PATH), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: sent,
        keepalive: true,
        cache: 'no-store',
      }).then(function (response) {
        if (!response.ok) throw new Error('status ' + response.status)
        return response.json()
      }).then(function () {
        if (sent === lastSentBody) return
        lastSentBody = sent
        dbg('saved', { panels: count, reason: reason || '' })
      }).catch(function (error) {
        dbg('save-failed', { message: String((error && error.message) || error) })
      }).then(function () {
        saving = false
        if (isPinsObject(pinsDoc) && JSON.stringify(pinsDoc) !== lastSentBody) {
          if (saveRetryTimer) clearTimeout(saveRetryTimer)
          saveRetryTimer = setTimeout(function () {
            saveRetryTimer = null
            saveNow('retry')
          }, 500)
        }
      })
    }

    function writePins(value, reason) {
      if (!isPinsObject(value)) return
      userTouched = true
      pinsDoc = value
      saveNow(reason || 'write')
    }

    function loadState() {
      if (stateLoaded || stateLoading) return
      stateLoading = true
      fetch(apiPath(STATE_PATH), { cache: 'no-store' })
        .then(function (response) {
          if (!response.ok) throw new Error('status ' + response.status)
          return response.json()
        })
        .then(function (answer) {
          if (!answer || answer.ok !== true) throw new Error('bad response')
          var stored = isPinsObject(answer.state) ? answer.state : null
          if (answer.defaults && Array.isArray(answer.defaults.collapsed)) {
            defaultCollapsed = normalizeCollapsed(answer.defaults.collapsed)
          }
          if (userTouched) {
            // The user already changed the layout while this first GET was in
            // flight: keep the newer in-memory pinsDoc, but still mark the state
            // machine ready or the pump would stay disabled forever.
            stateLoaded = true
            stateLoadFailed = false
            dbg('hydrated-skipped', { reason: 'user-touched' })
            return
          }
          pinsDoc = stored
          lastSentBody = stored ? JSON.stringify(stored) : ''
          stateLoaded = true
          stateLoadFailed = false
          dbg('hydrated', { hasDoc: stored !== null, panels: stored ? Object.keys(stored).length : 0 })
        })
        .catch(function (error) {
          if (!stateLoadFailed) dbg('hydrate-failed', { message: String((error && error.message) || error) })
          stateLoadFailed = true
          setTimeout(loadState, 1200)
        })
        .then(function () { stateLoading = false })
    }

    // ---------------------------------------------------------------- more-menu owner API
    /** Owner props seen on the slot while the More menu is open. */
    var liveEntries = null
    var livePin = null
    var liveDismiss = null
    var liveSeq = 0
    var chain = null
    var chainTimer = null
    var menuBusy = false

    function entryLabel(entry) {
      if (!entry) return ''
      var raw = entry.label
      if (raw === undefined || raw === null) raw = entry.name || entry.title || ''
      return String(raw).trim()
    }

    function entryKey(entry) {
      var label = entryLabel(entry)
      return label ? 'p:' + label : ''
    }

    function countPinned(entries) {
      var count = 0
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].pinned) count += 1
      }
      return count
    }

    function runChain() {
      if (chainTimer) return
      chainTimer = setInterval(function () {
        if (!chain) {
          clearInterval(chainTimer)
          chainTimer = null
          menuBusy = false
          return
        }
        if (chain.index >= chain.items.length) {
          var done = chain.done
          chain = null
          clearInterval(chainTimer)
          chainTimer = null
          menuBusy = false
          if (done) {
            try { done() } catch (error) { /* keep going */ }
          }
          return
        }
        var item = chain.items[chain.index++]
        try {
          chain.fn(item.id, item.pinned)
        } catch (error) { /* keep going */ }
      }, CLICK_MS)
    }

    function queueChanges(items, fn, done) {
      if (!fn || !items.length) {
        if (done) done()
        return
      }
      menuBusy = true
      dbg('queue-changes', { count: items.length })
      chain = { items: items, fn: fn, index: 0, done: done }
      runChain()
    }

    /** Drive every listed panel to one pin state (used by the More menu rows). */
    function applyAll(entries, onPinnedChange, pinned, done) {
      var items = []
      for (var i = 0; i < entries.length; i++) {
        if (!!entries[i].pinned !== !!pinned) items.push({ id: entries[i].id, pinned: pinned })
      }
      queueChanges(items, onPinnedChange, done)
    }

    function menuRow(label, onSelect) {
      if (primitives && primitives.MenuItemButton) {
        return h(primitives.MenuItemButton, { onSelect: onSelect }, h('span', null, label))
      }
      return h('button', {
        type: 'button',
        role: 'menuitem',
        onClick: onSelect,
        style: {
          display: 'block',
          width: '100%',
          textAlign: 'left',
          background: 'transparent',
          border: 'none',
          color: 'inherit',
          font: 'inherit',
          padding: '6px 10px',
          borderRadius: '6px',
          cursor: 'pointer',
        },
      }, label)
    }

    /** Occupant of 'sidebar.panellist.actions'. */
    function CollapseMenu(props) {
      var entries = Array.isArray(props.entries) ? props.entries : []
      var onPinnedChange = props.onPinnedChange
      var onDismiss = props.onDismiss

      React.useEffect(function () {
        liveEntries = entries
        livePin = onPinnedChange || null
        liveDismiss = onDismiss || null
        liveSeq += 1
      })

      dbg('slot', { entries: entries.length, pinned: countPinned(entries) })

      function collapseAll() {
        // Save the INTENT immediately: the shell animates pins one by one over
        // ~1.6s, and the app may be closed before the first pump tick lands.
        // {} means zero pinned panels; the Host accepts and preserves it.
        writePins({}, 'collapse-all')
        applyAll(entries, onPinnedChange, false, null)
        if (onDismiss) onDismiss()
      }

      function expandAll() {
        var target = {}
        for (var i = 0; i < entries.length; i++) {
          var key = entryKey(entries[i])
          if (key) target[key] = true
        }
        writePins(target, 'expand-all')
        applyAll(entries, onPinnedChange, true, null)
        if (onDismiss) onDismiss()
      }

      return h(React.Fragment, null, [
        menuRow(TEXT.collapse, collapseAll),
        menuRow(TEXT.expand, expandAll),
      ])
    }

    // ---------------------------------------------------------------- sidebar DOM helpers
    /** The nav that holds the panel rows. */
    function panelNav() {
      var navs = document.querySelectorAll('nav')
      for (var i = 0; i < navs.length; i++) {
        if (navs[i].querySelector('[class*="panelRow"]')) return navs[i]
      }
      return null
    }

    /** Identity of a panel row: its own aria-label, which is the panel name. */
    function rowKey(button) {
      if (!button) return ''
      var label = String(button.getAttribute('aria-label') || '').trim()
      if (label) return 'p:' + label
      var text = String(button.textContent || '').trim()
      return text ? 'p:' + text : ''
    }

    /** Panel rows currently drawn in the sidebar (the More launcher excluded). */
    function rowButtons(nav) {
      var out = []
      if (!nav) return out
      var all = nav.querySelectorAll('button[class*="panelRow"]')
      for (var i = 0; i < all.length; i++) {
        if (!all[i].getAttribute('aria-haspopup')) out.push(all[i])
      }
      return out
    }

    function rowCount(nav) {
      return rowButtons(nav).length
    }

    /**
     * The unpin control is a sibling of the row button, not a child, so its
     * identity comes from the row in the same entry - never from its own
     * translated sentence label.
     */
    function unpinKey(button) {
      var entry = button && button.parentElement
      if (!entry) return ''
      var row = entry.querySelector('button[class*="panelRow"]')
      if (row) return rowKey(row)
      var nested = button.closest ? button.closest('[class*="panelEntry"]') : null
      if (nested) return rowKey(nested.querySelector('button[class*="panelRow"]'))
      return ''
    }

    function unpinButtons(nav) {
      if (!nav) return []
      return Array.prototype.slice.call(nav.querySelectorAll('button[class*="panelUnpin"]'))
    }

    /** The unpin button that belongs to this exact row (null for an unpinnable row). */
    function unpinForRow(row) {
      if (!row) return null
      var key = rowKey(row)
      var parent = row.parentElement
      if (parent) {
        var list = parent.querySelectorAll('button[class*="panelUnpin"]')
        for (var i = 0; i < list.length; i++) {
          if (unpinKey(list[i]) === key) return list[i]
        }
      }
      var holder = row.closest ? row.closest('[class*="panelEntry"]') : null
      if (holder) {
        var nested = holder.querySelectorAll('button[class*="panelUnpin"]')
        for (var j = 0; j < nested.length; j++) {
          if (unpinKey(nested[j]) === key) return nested[j]
        }
      }
      return null
    }

    function moreTrigger(nav) {
      if (!nav) return null
      return nav.querySelector('button[aria-haspopup="menu"]')
    }

    /** True while the shell's More menu is on screen (our two rows are in it). */
    function menuIsOpen() {
      try {
        var items = document.querySelectorAll('[role="menuitem"]')
        for (var i = 0; i < items.length; i++) {
          var text = String(items[i].textContent || '').trim()
          if (text === TEXT.collapse || text === TEXT.expand) return true
        }
      } catch (error) { /* DOM unavailable */ }
      return false
    }

    function signatureOf(keys) {
      return Object.keys(keys).sort().join('|')
    }

    // ---------------------------------------------------------------- apply
    function apply(ctx) {
      var disposed = false
      var restored = false
      var restoring = false
      var restoreTries = 0
      var nextRestoreAt = 0
      var lastSignature = null
      var stableSig = ''
      var stableSince = 0
      var settleUntil = 0
      var timer = null
      var lastGestureAt = 0

      // Registering the menu is presentation-only; it must never abort the
      // persistence loop below.
      try {
        ctx.slots.inject(SLOT, function () {
          return ctx.slots.register({
            name: SLOT,
            id: ENTRY_ID,
            order: 10,
          }, CollapseMenu)
        })
      } catch (error) {
        dbg('inject-failed', { message: String((error && error.message) || error) })
      }

      dbg('apply', {})

      /**
       * A real pointer/key gesture on an unpin control or a More-menu item
       * expresses user intent. Programmatic clicks made by the restore loop do
       * not emit pointerdown, so they never count as a gesture.
       */
      function noteUserGesture(event) {
        if (disposed || !event) return
        try {
          if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return
          var target = event.target
          if (!target || typeof target.closest !== 'function') return
          if (target.closest('button[class*="panelUnpin"]') || target.closest('[role="menuitem"]') || target.closest('[role="menu"] button')) {
            lastGestureAt = Date.now()
          }
        } catch (error) { /* ignore */ }
      }
      document.addEventListener('pointerdown', noteUserGesture, true)
      document.addEventListener('keydown', noteUserGesture, true)

      /** Visible panels right now, plus the identities of the unpinnable ones. */
      function snapshotDom() {
        var nav = panelNav()
        var keys = {}
        var rows = rowButtons(nav)
        for (var i = 0; i < rows.length; i++) {
          var key = rowKey(rows[i])
          if (key) keys[key] = true
        }
        return { nav: nav, keys: keys, rows: rows.length, unpins: unpinButtons(nav).length }
      }

      /** Visible rows that still have a usable unpin control, yet are not wanted. */
      function unresolvedExtras(wanted, state) {
        var out = []
        var rows = rowButtons(state && state.nav ? state.nav : panelNav())
        for (var i = 0; i < rows.length; i++) {
          var key = rowKey(rows[i])
          if (key && !wanted[key] && unpinForRow(rows[i])) out.push(key)
        }
        return out
      }

      /** Click the shell's unpin controls until every unwanted panel is gone. */
      async function hideExtras(wanted) {
        var blocked = {}
        var clicks = 0
        while (!disposed && clicks < 80) {
          var nav = panelNav()
          if (!nav) return
          var rows = rowButtons(nav)
          var target = null
          for (var i = rows.length - 1; i >= 0; i--) {
            var key = rowKey(rows[i])
            if (!key || wanted[key] || blocked[key]) continue
            var button = unpinForRow(rows[i])
            if (!button) continue
            target = { key: key, button: button }
            break
          }
          if (!target) return
          clicks += 1
          try { target.button.click() } catch (error) { /* try the next one */ }
          var gone = false
          for (var w = 0; w < 6; w++) {
            await sleep(w === 0 ? 120 : 90)
            var still = rowButtons(panelNav()).some(function (b) { return rowKey(b) === target.key })
            if (!still) { gone = true; break }
          }
          // A row that did not react (e.g. a disabled control in a narrow
          // layout) is skipped for this pass, never treated as hidden.
          if (!gone) blocked[target.key] = true
        }
      }

      async function closeMoreMenu() {
        if (!menuIsOpen()) return
        try {
          if (liveDismiss) liveDismiss()
        } catch (error) { /* fall back to the trigger */ }
        await sleep(150)
        if (menuIsOpen()) {
          var trigger = moreTrigger(panelNav())
          if (trigger) {
            try { trigger.click() } catch (error) { /* ignore */ }
          }
          await sleep(150)
        }
      }

      /**
       * Pin panels that the shell currently has folded into More. The owner
       * API for that is the props of the More-menu slot, so when the menu is
       * closed we open it through its own trigger, use the real
       * onPinnedChange, then dismiss it again. No user interaction needed.
       */
      async function pinMissing(wanted) {
        var openedByUs = false
        if (!(menuIsOpen() && liveEntries && livePin)) {
          var before = liveSeq
          var trigger = moreTrigger(panelNav())
          if (!trigger) return { ok: false, entries: null }
          try { trigger.click() } catch (error) { return { ok: false, entries: null } }
          openedByUs = true
          var waited = 0
          while (waited < 2500 && !disposed) {
            await sleep(80)
            waited += 80
            if (liveSeq > before && liveEntries && livePin) break
          }
        }
        if (!liveEntries || !livePin) {
          if (openedByUs) await closeMoreMenu()
          return { ok: false, entries: null }
        }
        var entries = liveEntries
        var pin = livePin
        var items = []
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i]
          if (!entry || entry.pinned) continue
          var key = entryKey(entry)
          if (!key || !wanted[key]) continue
          items.push({ id: entry.id, pinned: true })
        }
        if (items.length) {
          dbg('expand', { panels: items.length })
          await new Promise(function (resolve) { queueChanges(items, pin, resolve) })
          await sleep(220)
        }
        if (openedByUs) await closeMoreMenu()
        return { ok: true, entries: entries }
      }

      /** Bring the sidebar to the stored layout; never overwrites it on a miss. */
      async function restore(saved) {
        restoring = true
        try {
          var wanted = {}
          Object.keys(saved).forEach(function (key) { if (saved[key]) wanted[key] = true })
          await hideExtras(wanted)
          var now = snapshotDom()
          var missing = Object.keys(wanted).filter(function (key) { return !now.keys[key] })
          var got = null
          if (missing.length) {
            got = await pinMissing(wanted)
            await sleep(200)
            now = snapshotDom()
            missing = Object.keys(wanted).filter(function (key) { return !now.keys[key] })
          }
          // A saved panel that is neither visible nor registered yet may be a
          // plugin whose client mounts late during startup. Keep its saved key
          // and let it join once it mounts; only keys the owner already lists
          // but that still failed to pin block convergence. Never prune here.
          var pendingMissing = missing
          if (missing.length && got && got.ok && got.entries) {
            var known = {}
            for (var e = 0; e < got.entries.length; e++) {
              var knownKey = entryKey(got.entries[e])
              if (knownKey) known[knownKey] = true
            }
            pendingMissing = missing.filter(function (key) { return !!known[key] })
            var unknownMissing = missing.filter(function (key) { return !known[key] })
            if (unknownMissing.length) dbg('missing-not-registered', { keys: unknownMissing.join(',') })
          }
          var extras = unresolvedExtras(wanted, now)
          if (pendingMissing.length || extras.length) {
            // Not converged: keep the stored layout and retry later. A partial
            // layout must never become the new saved baseline.
            dbg('restore-retry', { extra: extras.length, missing: pendingMissing.length, attempt: restoreTries })
            nextRestoreAt = Date.now() + Math.min(1200 + restoreTries * 250, 5000)
            return false
          }
          restored = true
          lastSignature = signatureOf(now.keys)
          stableSig = lastSignature
          stableSince = Date.now()
          settleUntil = Date.now() + 500
          nextRestoreAt = 0
          dbg('restored', { rows: now.rows, extra: 0, missing: 0, pinned: Object.keys(wanted).length })
          return true
        } finally {
          restoring = false
        }
      }

      /** Main loop: wait for a stable DOM, restore once, then persist manual changes. */
      async function pump() {
        if (disposed || !stateLoaded) return
        if (restoring || menuBusy) return
        var current = snapshotDom()
        if (!current.nav || current.rows === 0) return
        var sig = signatureOf(current.keys)
        if (sig !== stableSig) { stableSig = sig; stableSince = Date.now() }
        if (!restored) {
          // Let the sidebar finish its first render before treating the DOM as
          // the layout: a half-rendered sidebar must not hide panels or become
          // the baseline.
          if (sig !== stableSig || Date.now() - stableSince < 700) return
          if (Date.now() < nextRestoreAt) return
          if (pinsDoc === null) {
            var seeded = defaultPins(current.keys)
            if (signatureOf(seeded) !== sig) {
              // No saved layout yet: this profile starts from the packaged
              // default. Persist that intent FIRST (so a crash during the fold
              // still restores the same layout), then fold the default rows
              // through the shell's own unpin control.
              pinsDoc = seeded
              saveNow('default-baseline')
              dbg('default-baseline', { rows: current.rows, pinned: Object.keys(seeded).length, collapsed: defaultCollapsed.join(',') })
              restoreTries += 1
              dbg('restoring', { wanted: Object.keys(seeded).join(','), attempt: restoreTries })
              await restore(pinsDoc)
              return
            }
            restored = true
            lastSignature = sig
            settleUntil = Date.now() + 300
            dbg('baseline', { rows: current.rows })
            writePins(current.keys, 'baseline')
            return
          }
          restoreTries += 1
          dbg('restoring', { wanted: Object.keys(pinsDoc).join(','), attempt: restoreTries })
          await restore(pinsDoc)
          return
        }
        if (Date.now() < settleUntil) return
        var wanted = {}
        if (isPinsObject(pinsDoc)) Object.keys(pinsDoc).forEach(function (key) { if (pinsDoc[key]) wanted[key] = true })
        var actionableExtras = unresolvedExtras(wanted, current)
        var missingKeys = Object.keys(wanted).filter(function (key) { return !current.keys[key] })
        if (!actionableExtras.length && !missingKeys.length) {
          // Fixed rows that the shell never lets you unpin (for example the
          // always-visible 插件 row) are not part of the saved pin layout.
          if (sig !== lastSignature) lastSignature = sig
          return
        }
        if (Date.now() - stableSince < STABLE_MS) return
        // Only a genuine user gesture may change the saved layout. This is
        // what keeps a plugin that mounts several seconds AFTER restore (and
        // therefore starts out pinned by the fresh shell) from being saved as
        // a user choice: with no gesture we fold it back to the stored layout.
        if (Date.now() - lastGestureAt < GESTURE_MS) {
          lastSignature = sig
          stableSig = sig
          stableSince = Date.now()
          settleUntil = Date.now() + 400
          writePins(current.keys, 'layout-change')
          return
        }
        // A missing saved key without a gesture is a not-yet-mounted/renamed
        // panel, never something to erase or thrash on. Saved keys stay intact;
        // only an unexpected visible row is folded back automatically.
        if (!actionableExtras.length) return
        if (Date.now() < nextRestoreAt) return
        restoreTries += 1
        dbg('reconcile', {
          extra: actionableExtras.length,
          missing: missingKeys.length,
          extraKeys: actionableExtras.join(','),
          missingKeys: missingKeys.join(','),
        })
        await restore(pinsDoc)
      }

      function onPageHide() {
        if (disposed || !stateLoaded || !restored || restoring || menuBusy) return
        if (!isPinsObject(pinsDoc)) return
        // Never snapshot the DOM blindly here: a late-mounting panel could
        // have appeared just before the page is hidden. Only flush the saved
        // intent, or a manual gesture that happened within the last moments.
        if (Date.now() - lastGestureAt < GESTURE_MS) {
          var current = snapshotDom()
          if (current.nav && current.rows) {
            var sig = signatureOf(current.keys)
            if (sig !== lastSignature) {
              lastSignature = sig
              pinsDoc = current.keys
              userTouched = true
            }
          }
        }
        if (JSON.stringify(pinsDoc) !== lastSentBody) saveNow('pagehide', true)
      }

      loadState()

      timer = setInterval(function () {
        pump().catch(function (error) {
          dbg('pump-failed', { message: String((error && error.message) || error) })
        })
      }, 300)

      // Timer callbacks can be throttled while the window is not focused, so the
      // first passes are also driven by short one-shot timeouts.
      ;[250, 600, 1100, 1800, 3000].forEach(function (delay) {
        setTimeout(function () {
          if (disposed) return
          pump().catch(function (error) {
            dbg('pump-failed', { message: String((error && error.message) || error) })
          })
        }, delay)
      })

      window.addEventListener('pagehide', onPageHide)

      dbg('armed', { hasTimer: !!timer })

      if (ctx && typeof ctx.effect === 'function') {
        ctx.effect(function () {
          // Cordis runs this callback immediately and treats its RETURN VALUE
          // as the disposer. Cleanup must therefore be the returned function:
          // the old version cleared the interval at registration time.
          return function () {
            disposed = true
            if (timer) clearInterval(timer)
            timer = null
            if (chainTimer) clearInterval(chainTimer)
            chainTimer = null
            chain = null
            if (saveRetryTimer) clearTimeout(saveRetryTimer)
            saveRetryTimer = null
            try { window.removeEventListener('pagehide', onPageHide) } catch (error) { /* ignore */ }
            try { document.removeEventListener('pointerdown', noteUserGesture, true) } catch (error) { /* ignore */ }
            try { document.removeEventListener('keydown', noteUserGesture, true) } catch (error) { /* ignore */ }
          }
        }, 'dsh-sidebar-collapse: cleanup')
      }
    }

    return { apply: apply, inject: ['slots'], name: 'sidebar-collapse' }
  },
})
