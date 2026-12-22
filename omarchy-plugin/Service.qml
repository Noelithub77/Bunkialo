import QtQuick
import Quickshell
import Quickshell.Io
import "BunkialoApi.js" as Api
import "BunkialoCache.js" as Cache
import "Cli.js" as Cli
import "." as Local

// Everything comes from the bunkialo CLI: `bunkialo desktop` for the
// timetable, mess menu and notifications, and the WiFix daemon's status file
// for the campus portal. The plugin holds no logins of its own.
Item {
  id: root

  readonly property string home: String(Quickshell.env("HOME") || "")
  readonly property string cli: Cli.command.charAt(0) === "@" ? root.home + "/.local/bin/bunkialo" : Cli.command
  readonly property string cacheDir: {
    var base = String(Quickshell.env("XDG_CACHE_HOME") || "")
    return (base || root.home + "/.cache") + "/bunkialo-omarchy"
  }
  readonly property string cachePath: root.cacheDir + "/snapshot.json"
  readonly property string settingsPath: root.cacheDir + "/settings.json"
  readonly property string wifixStatusPath: String(Quickshell.env("XDG_RUNTIME_DIR") || "") + "/bunkialo/wifix.json"

  property var snapshot: ({ generatedAt: 0, timetable: [], notifications: [] })
  property var messMenu: []
  property var classAlertKeys: ({})
  property int leadMinutes: 10
  property real lastRefreshAt: 0
  property real notificationSeenAt: 0
  property bool stale: false
  property bool loading: false
  property string errorMessage: ""
  property date now: new Date()
  property bool timetableExpanded: false
  property bool menuExpanded: false
  property bool wifixMode: false
  property bool forceRefresh: false

  readonly property bool hasData: root.snapshot.timetable.length > 0
    || root.snapshot.notifications.length > 0
  readonly property int unreadCount: root.snapshot.notifications.filter(function(row) {
    if (!row || row.unread !== true) return false
    var createdAt = Date.parse(String(row.createdAt || ""))
    return !isFinite(createdAt) || createdAt > root.notificationSeenAt
  }).length
  readonly property bool unread: root.unreadCount > 0
  readonly property var glance: Api.currentAndNext(root.snapshot.timetable, root.now)
  readonly property var mealGlance: Api.mealWindow(root.messMenu, root.now)

  // The campus portal as `bunkialo wifix daemon` reports it.
  property var wifixStatus: ({})
  readonly property string wifixState: String(root.wifixStatus.state || "")
  readonly property bool wifixAvailable: ["in", "required", "out", "checking", "unknown"].indexOf(root.wifixState) >= 0
    && String(root.wifixStatus.interface || "") !== ""
  readonly property string wifixInterface: root.wifixAvailable ? String(root.wifixStatus.interface) : ""
  readonly property string wifixKind: String(root.wifixStatus.kind || "")
  readonly property string wifixNetwork: String(root.wifixStatus.network || "")
  readonly property bool wifixChecking: root.wifixState === "checking"
  readonly property bool wifixConnected: root.wifixState === "in"
  readonly property bool wifixPaused: root.wifixStatus.paused === true
  readonly property string wifixMessage: String(root.wifixStatus.message || "")

  signal dataChanged()

  function runCli(args) { Quickshell.execDetached([root.cli].concat(args)) }
  // A logout by hand keeps auto-login off until the next login or the link drops.
  function loginWifix() { root.runCli(["wifix", "login"]); return "connecting" }
  function logoutWifix() { root.runCli(["wifix", "logout"]); return "logging-out" }
  function detectWifix(force) { root.runCli(["wifix", "check"]) }

  function toggleTimetable() {
    root.timetableExpanded = !root.timetableExpanded
    root.dataChanged()
  }

  function toggleMenu() {
    root.menuExpanded = !root.menuExpanded
    root.dataChanged()
  }

  function toggleExpanded() {
    var expand = !(root.timetableExpanded && root.menuExpanded)
    root.timetableExpanded = expand
    root.menuExpanded = expand
    root.dataChanged()
    return expand ? "expanded" : "collapsed"
  }

  function setError(message) {
    root.errorMessage = String(message || "Refresh failed")
    root.stale = root.hasData || root.lastRefreshAt > 0
    root.loading = false
    root.dataChanged()
  }

  function markInboxSeen() {
    root.notificationSeenAt = Date.now()
    root.persist()
    root.dataChanged()
  }

  function readCache(raw) {
    var parsed = Cache.parse(raw)
    if (!parsed) return
    root.snapshot = Api.parseSnapshot(JSON.stringify(parsed))
    root.messMenu = Array.isArray(parsed.mess) ? parsed.mess : []
    root.lastRefreshAt = Number(parsed.generatedAt) || 0
    root.notificationSeenAt = Number(parsed.notificationSeenAt) || 0
    var keys = {}
    ;(parsed.alertKeys || []).forEach(function(key) { keys[String(key)] = true })
    root.classAlertKeys = keys
    root.dataChanged()
  }

  function readSettings(raw) {
    try {
      var value = Number(JSON.parse(String(raw || "")).leadMinutes)
      if (isFinite(value)) root.leadMinutes = Math.max(0, Math.min(60, Math.round(value)))
    } catch (error) {
      root.leadMinutes = 10
    }
  }

  function setLeadMinutes(value) {
    var next = Number(value)
    if (!isFinite(next)) return
    root.leadMinutes = Math.max(0, Math.min(60, Math.round(next)))
    mkdirProc.after = function() {
      settingsFile.setText(JSON.stringify({ leadMinutes: root.leadMinutes }, null, 2) + "\n")
    }
    mkdirProc.running = true
  }

  function refresh(force) {
    if (desktopProc.running) return
    root.loading = true
    root.errorMessage = ""
    desktopProc.command = [root.cli, "desktop"].concat(force ? ["--refresh"] : [])
    desktopProc.running = true
    root.dataChanged()
  }

  function applySnapshot(raw) {
    var parsed
    try {
      parsed = JSON.parse(String(raw || ""))
    } catch (error) {
      root.setError("Bunkialo returned an invalid snapshot · run `bunkialo desktop` to check")
      return
    }
    var errors = parsed.errors || {}
    var next = Api.parseSnapshot(JSON.stringify(parsed))
    // A failed fetch keeps what is already shown.
    if (errors.notifications) next.notifications = root.snapshot.notifications
    if (errors.timetable && next.timetable.length === 0) next.timetable = root.snapshot.timetable
    var previousIds = Cache.notificationIds(root.snapshot.notifications)
    var hadIds = Object.keys(previousIds).length > 0
    next.notifications.forEach(function(row) {
      var id = String(row.id || "")
      if (id && hadIds && previousIds[id] !== true)
        Quickshell.execDetached(["notify-send", "-a", "Bunkialo", String(row.title || "Bunkialo"), String(row.body || "")])
    })
    root.snapshot = next
    if (Array.isArray(parsed.mess) && parsed.mess.length > 0) root.messMenu = parsed.mess
    root.lastRefreshAt = Date.now()
    root.loading = false
    var problem = errors.timetable || errors.notifications || errors.mess || ""
    root.errorMessage = String(problem)
    root.stale = problem !== ""
    root.persist()
    root.dataChanged()
  }

  function persist() {
    mkdirProc.after = function() {
      cacheFile.setText(Cache.serialize({
        generatedAt: root.lastRefreshAt,
        timetable: root.snapshot.timetable,
        notifications: root.snapshot.notifications,
        mess: root.messMenu,
        notificationSeenAt: root.notificationSeenAt,
        alertKeys: Object.keys(root.classAlertKeys)
      }))
    }
    mkdirProc.running = true
  }

  function notifyClass(title, body, key) {
    if (root.classAlertKeys[key] === true) return
    var next = Object.assign({}, root.classAlertKeys)
    next[key] = true
    root.classAlertKeys = next
    Quickshell.execDetached(["notify-send", "-a", "Bunkialo", title, body])
    root.persist()
  }

  function checkClassAlerts() {
    if (root.snapshot.timetable.length === 0) return
    var current = Api.currentAndNext(root.snapshot.timetable, root.now)
    if (current.currentClass) {
      var started = current.currentClass.id + ":" + root.now.toDateString() + ":start"
      root.notifyClass("Class started", current.currentClass.courseName, started)
    }
    Api.upcomingSlots(root.snapshot.timetable, root.now).forEach(function(item) {
      var minutesUntil = (item.start.getTime() - root.now.getTime()) / 60000
      if (minutesUntil >= 0 && minutesUntil <= root.leadMinutes) {
        var key = item.slot.id + ":" + item.start.toDateString() + ":lead"
        root.notifyClass("Class in " + Math.ceil(minutesUntil) + " minutes",
          item.slot.courseName + " · " + Api.formatTime(item.slot.startTime), key)
      }
    })
  }

  IpcHandler {
    target: "noel.bunkialo"

    function toggleExpanded(): string {
      return root.toggleExpanded()
    }

    function showWifix(): string {
      root.wifixMode = true
      if (root.wifixConnected) root.detectWifix(false)
      else root.loginWifix()
      root.dataChanged()
      return "wifix"
    }

    function loginWifix(): string { return root.loginWifix() }
    function logoutWifix(): string { return root.logoutWifix() }
  }

  FileView {
    id: cacheFile
    path: root.cachePath
    printErrors: false
    onLoaded: root.readCache(text())
  }

  FileView {
    id: settingsFile
    path: root.settingsPath
    printErrors: false
    onLoaded: root.readSettings(text())
  }

  FileView {
    path: root.wifixStatusPath
    watchChanges: true
    printErrors: false
    onFileChanged: reload()
    onLoaded: {
      try { root.wifixStatus = JSON.parse(text()) } catch (error) {}
      root.dataChanged()
    }
  }

  Process {
    id: mkdirProc
    property var after: null
    command: ["mkdir", "-p", root.cacheDir]
    onExited: function(exitCode) {
      var action = mkdirProc.after
      mkdirProc.after = null
      if (exitCode === 0 && action) action()
    }
  }

  Process {
    id: desktopProc
    property string lastError: ""
    property bool exited: false
    stdout: StdioCollector {
      waitForEnd: true
      onStreamFinished: if (String(text || "").trim() !== "") root.applySnapshot(text)
    }
    stderr: StdioCollector {
      waitForEnd: true
      onStreamFinished: desktopProc.lastError = String(text || "").trim().split("\n").pop()
    }
    onStarted: desktopProc.exited = false
    // A missing binary never starts, so no exit arrives.
    onRunningChanged: if (!running) Qt.callLater(function() {
      if (!desktopProc.exited && root.loading)
        root.setError("Install the bunkialo CLI, then run `bunkialo setup`")
    })
    onExited: function(exitCode) {
      desktopProc.exited = true
      if (exitCode !== 0)
        root.setError(exitCode === 127 || desktopProc.lastError === ""
          ? "Install the bunkialo CLI, then run `bunkialo setup`"
          : desktopProc.lastError.replace(/^bunkialo: /, ""))
    }
  }

  // The CLI caches the data files for an hour; notifications are the part
  // that changes, so a refresh every 30 minutes is enough.
  Timer {
    interval: 30 * 60 * 1000
    running: true
    repeat: true
    onTriggered: root.refresh(false)
  }

  Timer {
    interval: 30 * 1000
    running: true
    repeat: true
    triggeredOnStart: true
    onTriggered: {
      root.now = new Date()
      root.checkClassAlerts()
      root.dataChanged()
    }
  }

  Component.onCompleted: {
    Local.ServiceBridge.service = root
    Qt.callLater(function() { root.refresh(false) })
  }
  Component.onDestruction: {
    if (Local.ServiceBridge.service === root) Local.ServiceBridge.service = null
  }
}
