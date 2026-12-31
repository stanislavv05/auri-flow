#if FLOW_CHECK
import Foundation

@main
struct StorageTest {
    static func main() async throws {
        let directory = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
        let store = Storage(directory: directory)
        let state = directory.appendingPathComponent("state.json")
        let backup = directory.appendingPathComponent("previous.json")
        let first = #"{"local":[{"title":"Ёж 🦔 & café"}]}"#
        let second = #"{"local":[{"title":"ABC"}]}"#
        let empty = try await store.load()
        precondition(empty.json.isEmpty)
        try await store.save(first)
        try await store.save(second)
        try await store.save(second) // no-op must not replace the backup
        let restored = try await Storage(directory: directory).load()
        precondition(restored.json == second && !restored.recovered)
        let prior = try String(contentsOf: backup, encoding: .utf8)
        precondition(prior == first)
        for (f, mode) in [(directory, 0o700), (backup, 0o600), (state, 0o600)] {
            let attrs = try FileManager.default.attributesOfItem(atPath: f.path)
            precondition((attrs[.posixPermissions] as? NSNumber)?.intValue == mode)
        }
        try Data("{".utf8).write(to: state)
        let recovery = try await store.load()
        precondition(recovery.recovered && recovery.json == first)
        let current = try String(contentsOf: state, encoding: .utf8)
        precondition(current == first)
        try Data("{".utf8).write(to: state)
        try Data("{".utf8).write(to: backup)
        do {
            _ = try await store.load()
            fatalError("accepted corrupt files")
        } catch Storage.Failure.unreadable { }
        do {
            try await store.save(second)
            fatalError("overwrote corrupt files")
        } catch Storage.Failure.notLoaded { }
        print("Storage OK")
    }
}
#endif
