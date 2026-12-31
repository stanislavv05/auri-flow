import Foundation

/// A serial writer for device-only data. A failed or corrupt read locks out writes
/// until a valid state has been loaded. All content stays in Application Support.
actor Storage {
    struct Result: Sendable {
        let json: String
        let recovered: Bool
    }
    enum Failure: Error { case unreadable, invalid, notLoaded, write }
    private let directory: URL
    private let manager = FileManager.default
    private var loaded = false
    private static let limit = 32 * 1024 * 1024

    init(directory: URL) {
        self.directory = directory
    }

    private func prepare() throws {
        if !manager.fileExists(atPath: directory.path) {
            try manager.createDirectory(at: directory, withIntermediateDirectories: true,
                                        attributes: [.posixPermissions: 0o700])
        }
        let attrs = try manager.attributesOfItem(atPath: directory.path)
        guard attrs[.type] as? FileAttributeType == .typeDirectory,
              (attrs[.ownerAccountID] as? NSNumber)?.uint32Value == getuid() else {
            throw Failure.unreadable
        }
        if (attrs[.posixPermissions] as? NSNumber)?.intValue != 0o700 {
            try manager.setAttributes([.posixPermissions: 0o700], ofItemAtPath: directory.path)
        }
    }

    private func valid(_ data: Data) -> Bool {
        guard !data.isEmpty, data.count <= Self.limit,
              String(data: data, encoding: .utf8) != nil,
              let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return false }
        return !object.isEmpty
    }

    private func bytes(_ file: String) throws -> Data? {
        let url = directory.appendingPathComponent(file)
        let attrs: [FileAttributeKey: Any]
        do { attrs = try manager.attributesOfItem(atPath: url.path) }
        catch CocoaError.fileReadNoSuchFile { return nil }
        guard attrs[.type] as? FileAttributeType == .typeRegular,
              (attrs[.ownerAccountID] as? NSNumber)?.uint32Value == getuid(),
              (attrs[.size] as? NSNumber)?.intValue ?? Int.max <= Self.limit
        else { throw Failure.unreadable }
        return try Data(contentsOf: url)
    }

    private func atomic(_ data: Data, _ file: String) throws {
        let url = directory.appendingPathComponent(file)
        try data.write(to: url, options: .atomic)
        try manager.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
    }

    func load() throws -> Result {
        loaded = false
        try prepare()
        let current = try bytes("state.json")
        if let current, valid(current) {
            loaded = true
            return Result(json: String(decoding: current, as: UTF8.self), recovered: false)
        }
        if let previous = try bytes("previous.json") {
            guard valid(previous) else { throw Failure.unreadable }
            if let current {
                try atomic(current, "damaged-\(UUID().uuidString).json")
            }
            try atomic(previous, "state.json")
            loaded = true
            return Result(json: String(decoding: previous, as: UTF8.self), recovered: true)
        }
        guard current == nil else { throw Failure.unreadable }
        loaded = true
        return Result(json: "", recovered: false)
    }

    func save(_ json: String) throws {
        guard loaded else { throw Failure.notLoaded }
        let data = Data(json.utf8)
        guard valid(data) else { throw Failure.invalid }
        try prepare()
        if let current = try bytes("state.json") {
            guard valid(current) else { throw Failure.unreadable }
            if current == data { return }
            try atomic(current, "previous.json")
        } else {
            // Provide recovery even if the user has only saved once.
            try atomic(data, "previous.json")
        }
        try atomic(data, "state.json")
    }

    func status(_ status: String, lists: Int, tasks: Int) throws {
        try prepare()
        let data = try JSONSerialization.data(withJSONObject: [
            "status": status, "lists": lists, "tasks": tasks
        ] as [String: Any], options: .sortedKeys)
        try atomic(data, "status.json")
    }
}
