#if FLOW_CHECK
import Foundation

/// Linked only by the isolated smoke-test bundle. It cannot reach EventKit.
@MainActor
final class Reminders {
    func handle(_ input: [String: Any]) async throws -> [String: Any] {
        switch input["op"] as? String {
        case "snapshot", "authorize":
            return ["status": "authorized", "lists": [["id": "test", "name": "Fixture"]],
                    "tasks": [["id": "demo", "title": "Never write me to diagnostics"]]]
        default:
            throw CocoaError(.userCancelled)
        }
    }
}
#endif
