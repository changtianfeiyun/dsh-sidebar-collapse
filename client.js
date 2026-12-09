/**
 * dsh-sidebar-collapse - client half.
 *
 * Host facts this file relies on:
 *   * The sidebar renders its panel rows from the root-scoped
 *     'sidebar.panellist' slot and renders the "More" menu from the
 *     'sidebar.panellist.actions' slot.
 *   * That slot hands its occupants the owner props
 *     { entries, onOpen, onPinnedChange, onDismiss }. onPinnedChange(id, false)
 *     is the public way to move a panel row out of the sidebar and into the
 *     More menu; entries never contains the fixed "plugins" panel.
 *   * Every panel row except the fixed one carries its own unpin button
 *     (class contains "panelUnpin") while the sidebar is wide.
 *   * The shell keeps the pin state in memory only, so a fresh launch always
 *     shows every row again. This module restores the collapsed layout.
 *
 * The collapse loop clicks the shell's own per-row unpin buttons, bottom-up,
 * and measures progress by counting the panel rows that remain. When a click
 * does not reduce the count that row is skipped for the rest of the pass, so
 * the loop can never stall on a single row.
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-collapse',
  factory: (require) => {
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
    var STORAGE_KEY = 'dsh-sidebar-collapse.mode'
    var MODE_COLLAPSED = 'collapsed'
    var MODE_EXPANDED = 'expanded'
    var CLICK_MS = 160

    /** Action to run once the More menu has mounted this occupant. */
    var pending = null

    var isZh = String((navigator && navigator.language) || '').toLowerCase().indexOf('zh') === 0
    var TEXT = isZh
      ? { collapse: '\u6298\u53e0\u5168\u90e8\u9762\u677f', expand: '\u5c55\u5f00\u5168\u90e8\u9762\u677f' }
      : { collapse: 'Collapse all panels', expand: 'Expand all panels' }

    function readMode() {
      try {
        return window.localStorage.getItem(STORAGE_KEY) === MODE_EXPANDED ? MODE_EXPANDED : MODE_COLLAPSED
      } catch (error) {
        return MODE_COLLAPSED
      }
    }

    function writeMode(value) {
      try {
        window.localStorage.setItem(STORAGE_KEY, value)
      } catch (error) {
        /* storage is optional */
      }
    }

    var mode = readMode()
    var loopStart = null
    var menuBusy = false

    /**
     * The More menu unmounts as soon as the first pin change lands, which used
     * to kill the setTimeout chain inside applyAll after a single id. The queue
     * therefore lives here, at module scope, so it survives that unmount.
     */
    var chain = null
    var chainTimer = null

    function runChain() {
      if (chainTimer) return
      chainTimer = setInterval(function () {
        if (!chain) {
          clearInterval(chainTimer)
          chainTimer = null
          menuBusy = false
          return
        }
        if (chain.index >= chain.ids.length) {
          var done = chain.done
          chain = null
          clearInterval(chainTimer)
          chainTimer = null
          menuBusy = false
          if (done) {
            try {
              done()
            } catch (error) {
              /* keep going */
            }
          }
          return
        }
        var id = chain.ids[chain.index++]
        try {
          chain.fn(id, chain.pinned)
        } catch (error) {
          /* keep going */
        }
      }, CLICK_MS)
    }

    /** Change the mode the loop sees, not just the stored one. */
    function setMode(value) {
      mode = value
      writeMode(value)
      if (value === MODE_COLLAPSED && loopStart) loopStart()
    }

    /** The nav that holds the panel rows. */
    function panelNav() {
      var navs = document.querySelectorAll('nav')
      for (var i = 0; i < navs.length; i++) {
        if (navs[i].querySelector('[class*="panelRow"]')) return navs[i]
      }
      return null
    }

    /** Panel rows drawn right now, the More launcher excluded. */
    function rowCount(nav) {
      if (!nav) return 0
      var buttons = nav.querySelectorAll('button[class*="panelRow"]')
      var count = 0
      for (var i = 0; i < buttons.length; i++) {
        if (!buttons[i].getAttribute('aria-haspopup')) count += 1
      }
      return count
    }

    function moreTrigger(nav) {
      if (!nav) return null
      return nav.querySelector('button[aria-haspopup="menu"]')
    }

    /** Pin state for every listed panel, one id per tick, survive the menu closing. */
    function applyAll(entries, onPinnedChange, pinned, done) {
      var ids = []
      for (var i = 0; i < entries.length; i++) {
        if (!!entries[i].pinned !== !!pinned) ids.push(entries[i].id)
      }
      if (!ids.length) {
        if (done) done()
        return
      }
      menuBusy = true
      chain = { ids: ids, fn: onPinnedChange, pinned: pinned, index: 0, done: done }
      runChain()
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
        if (!pending) return
        var action = pending
        pending = null
        try {
          action(entries, onPinnedChange)
        } catch (error) {
          /* keep the menu usable */
        }
      })

      function collapseAll() {
        setMode(MODE_COLLAPSED)
        applyAll(entries, onPinnedChange, false, null)
        if (onDismiss) onDismiss()
      }

      function expandAll() {
        setMode(MODE_EXPANDED)
        applyAll(entries, onPinnedChange, true, null)
        if (onDismiss) onDismiss()
      }

      return h(React.Fragment, null, [
        menuRow(TEXT.collapse, collapseAll),
        menuRow(TEXT.expand, expandAll),
      ])
    }

    /** Click the per-row unpin buttons, bottom-up, until no unpinnable row remains. */
    function domCollapseAll(onDone) {
      var skipped = {}
      var tries = 0
      function step() {
        var nav = panelNav()
        var before = rowCount(nav)
        if (!nav || before <= 1 || tries > 80) {
          if (onDone) onDone()
          return
        }
        var buttons = nav.querySelectorAll('button[class*="panelUnpin"]')
        var target = null
        var key = ''
        for (var i = buttons.length - 1; i >= 0; i--) {
          var label = String(buttons[i].getAttribute('aria-label') || '')
          if (!skipped[label]) {
            target = buttons[i]
            key = label
            break
          }
        }
        if (!target) {
          if (onDone) onDone()
          return
        }
        tries += 1
        try {
          target.click()
        } catch (error) {
          /* ignore */
        }
        setTimeout(function () {
          if (rowCount(panelNav()) >= before) skipped[key] = true
          step()
        }, CLICK_MS)
      }
      step()
    }

    /** Open the More menu once and let the occupant drive onPinnedChange. */
    function menuCollapseAll(onDone) {
      var trigger = moreTrigger(panelNav())
      if (!trigger) {
        if (onDone) onDone()
        return
      }
      if (trigger.getAttribute('aria-expanded') === 'true') {
        if (onDone) onDone()
        return
      }
      pending = function (entries, onPinnedChange) {
        applyAll(entries, onPinnedChange, false, onDone)
      }
      try {
        trigger.click()
      } catch (error) {
        pending = null
        if (onDone) onDone()
        return
      }
      setTimeout(function () {
        if (pending) {
          pending = null
          if (onDone) onDone()
        }
      }, 2500)
    }

    /** Collapse every panel row above the fixed one. */
    function collapseEverything(onDone) {
      domCollapseAll(function () {
        if (rowCount(panelNav()) > 1) {
          menuCollapseAll(onDone)
        } else if (onDone) {
          onDone()
        }
      })
    }

    function apply(ctx) {
      ctx.slots.inject(SLOT, function () {
        return ctx.slots.register({
          name: SLOT,
          id: ENTRY_ID,
          order: 10,
        }, CollapseMenu)
      })

      var timer = null
      var attempts = 0
      var running = false
      function tick() {
        if (mode !== MODE_COLLAPSED) {
          if (timer) {
            clearInterval(timer)
            timer = null
          }
          return
        }
        if (running || menuBusy) return
        attempts += 1
        if (rowCount(panelNav()) > 1) {
          running = true
          collapseEverything(function () {
            running = false
          })
        } else if (timer) {
          clearInterval(timer)
          timer = null
        }
        if (attempts > 120 && timer) {
          clearInterval(timer)
          timer = null
        }
      }
      loopStart = function () {
        if (timer) return
        attempts = 0
        timer = setInterval(tick, 700)
      }
      loopStart()

      if (ctx && typeof ctx.effect === 'function') {
        ctx.effect(function () {
          if (timer) clearInterval(timer)
          timer = null
          if (chainTimer) clearInterval(chainTimer)
          chainTimer = null
          chain = null
          pending = null
        }, 'dsh-sidebar-collapse: cleanup')
      }
    }

    return { apply: apply, inject: ['slots'], name: 'sidebar-collapse' }
  },
})
