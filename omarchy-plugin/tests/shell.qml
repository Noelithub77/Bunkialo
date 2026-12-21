import QtQuick
import Quickshell
import Quickshell.Io
import "plugins/noel.bunkialo" as Bunkialo

// Loads the plugin's service against a fake `bunkialo` (see run.sh) and
// reports what it shows over IPC.
ShellRoot {
  id: root
  Bunkialo.Service { id: service }

  IpcHandler {
    target: "bunkialo-fixture"
    function status(): string {
      return JSON.stringify({
        classes: service.snapshot.timetable.length,
        notifications: service.snapshot.notifications.length,
        mealDays: service.messMenu.length,
        error: service.errorMessage,
        stale: service.stale,
        loading: service.loading,
        wifixAvailable: service.wifixAvailable,
        wifixConnected: service.wifixConnected,
        wifixNetwork: service.wifixNetwork
      })
    }
    function login(): void { service.loginWifix() }
    function refresh(): void { service.refresh(true) }
  }
}
