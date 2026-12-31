import Foundation
import EventKit

// The web view sees only the fields needed for planning. No EventKit objects,
// reminder notes, links, location data or system errors cross the bridge.
@MainActor
final class Reminders {
    private let database = ReminderDatabase()

    func handle(_ input: [String: Any]) async throws -> [String: Any] {
        let request = try ReminderRequest(input)
        return try await database.execute(request)
    }
}

private enum ReminderFailure: String, LocalizedError {
    case invalid = "FLOW_INVALID"
    case invalidDate = "FLOW_INVALID_DATE"
    case stale = "FLOW_STALE"
    case denied = "FLOW_DENIED"
    case readOnly = "FLOW_READ_ONLY"
    case needsApple = "FLOW_NEEDS_APPLE"
    case fetch = "FLOW_FETCH"
    case save = "FLOW_SAVE"

    var errorDescription: String? { rawValue }
}

private struct ReminderRequest: Sendable {
    enum Operation: String { case snapshot, authorize, create, update, complete }
    let op: Operation
    let id, revision, list, title, date, time: String?
    let done: Bool?

    init(_ input: [String: Any]) throws {
        guard let raw = input["op"] as? String, let op = Operation(rawValue: raw) else { throw ReminderFailure.invalid }
        self.op = op
        var allowed: Set<String> = ["op"]
        switch op {
        case .authorize, .snapshot: break
        case .create: allowed.formUnion(["list", "title", "date", "time"])
        case .update: allowed.formUnion(["id", "revision", "list", "title", "date", "time"])
        case .complete: allowed.formUnion(["id", "revision", "done"])
        }
        guard allowed.isSuperset(of: input.keys) else { throw ReminderFailure.invalid }
        for (key, value) in input where key != "done" {
            guard let s = value as? String, s.utf8.count <= 32_768, !s.utf8.contains(0) else { throw ReminderFailure.invalid }
        }
        id = input["id"] as? String
        revision = input["revision"] as? String
        list = input["list"] as? String
        title = input["title"] as? String
        date = input["date"] as? String
        time = input["time"] as? String
        done = input["done"] as? Bool
        if let title, title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { throw ReminderFailure.invalid }
        if list?.isEmpty == true { throw ReminderFailure.invalid }
        if op == .create, list == nil || title == nil { throw ReminderFailure.invalid }
        if op == .update || op == .complete {
            guard id?.isEmpty == false, revision?.isEmpty == false else { throw ReminderFailure.invalid }
        }
        if op == .complete {
            guard let value = input["done"] as? NSNumber, CFGetTypeID(value) == CFBooleanGetTypeID(), done != nil else {
                throw ReminderFailure.invalid
            }
        }
    }
}

private struct ReminderSchedule: Equatable {
    let date: String
    let time: String

    private static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        return calendar
    }

    static func day(_ instant: Date) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: instant)
        return day(parts)
    }

    private static func day(_ parts: DateComponents) -> String {
        guard let year = parts.year, let month = parts.month, let day = parts.day else { return "" }
        return String(format: "%04d-%02d-%02d", year, month, day)
    }

    init(date: String, time: String) {
        self.date = date
        self.time = time
    }

    init(_ parts: DateComponents?) {
        guard let parts else { self.init(date: "", time: ""); return }
        // All-day dates are calendar days, never midnight instants. Timed
        // reminders with explicit time zones appear in the Mac's local time.
        guard parts.hour != nil else { self.init(date: Self.day(parts), time: ""); return }
        var local = parts
        if parts.timeZone != nil, let instant = Self.calendar.date(from: parts) {
            local = Self.calendar.dateComponents([.year, .month, .day, .hour, .minute], from: instant)
        }
        self.init(date: Self.day(local), time: String(format: "%02d:%02d", local.hour ?? 0, local.minute ?? 0))
    }

    func components(previous: DateComponents?) throws -> DateComponents? {
        if date.isEmpty && time.isEmpty { return nil }
        let d = date.split(separator: "-")
        guard d.count == 3, let year = Int(d[0]), (1...9999).contains(year), let month = Int(d[1]),
              (1...12).contains(month), let day = Int(d[2]), (1...31).contains(day) else { throw ReminderFailure.invalidDate }
        var parts = DateComponents(calendar: Self.calendar, year: year, month: month, day: day)
        if !time.isEmpty {
            let t = time.split(separator: ":")
            guard t.count == 2, let hour = Int(t[0]), (0...23).contains(hour), let minute = Int(t[1]),
                  (0...59).contains(minute) else { throw ReminderFailure.invalidDate }
            parts.hour = hour
            parts.minute = minute
            parts.second = previous?.hour == nil ? 0 : previous?.second ?? 0
        }
        // Reject normalization of impossible days and spring-forward times.
        guard parts.isValidDate, let instant = parts.date, ReminderSchedule(parts) == self else {
            throw ReminderFailure.invalidDate
        }
        if !time.isEmpty {
            let zone = previous?.hour != nil ? previous?.timeZone : TimeZone.current
            if let zone {
                var original = Self.calendar
                original.timeZone = zone
                parts = original.dateComponents([.year, .month, .day, .hour, .minute, .second], from: instant)
                parts.calendar = original
                parts.timeZone = zone
            }
        }
        guard ReminderSchedule(parts) == self else { throw ReminderFailure.invalidDate }
        return parts
    }
}

private typealias ReminderRow = [String: any Sendable]

// Serializing saves off the UI thread keeps scrolling responsive and prevents
// two actions against the same revision from being committed together.
private actor ReminderDatabase {
    private lazy var reader = EKEventStore()
    private lazy var writer = EKEventStore()

    private var status: String {
        switch EKEventStore.authorizationStatus(for: .reminder) {
        case .notDetermined: return "notDetermined"
        case .restricted: return "restricted"
        case .fullAccess: return "authorized"
        default: return "denied"
        }
    }

    func execute(_ input: ReminderRequest) async throws -> ReminderRow {
        switch input.op {
        case .authorize, .snapshot:
            if input.op == .authorize && status == "notDetermined" {
                let success = await withCheckedContinuation { reply in
                    reader.requestFullAccessToReminders { granted, _ in reply.resume(returning: granted) }
                }
                if !success && status == "notDetermined" { throw ReminderFailure.denied }
            }
            return try await snapshot()
        case .create, .update, .complete:
            guard status == "authorized" else { throw ReminderFailure.denied }
            return try write(input)
        }
    }

    private var inaccessible: ReminderRow {
        ["status": status, "defaultList": "", "lists": [ReminderRow](), "tasks": [ReminderRow]()]
    }

    private func snapshot() async throws -> ReminderRow {
        guard status == "authorized" else { return inaccessible }
        let calendars = reader.calendars(for: .reminder).sorted {
            let order = $0.title.localizedStandardCompare($1.title)
            return order == .orderedSame ? $0.calendarIdentifier < $1.calendarIdentifier : order == .orderedAscending
        }
        let lists: [ReminderRow] = calendars.map {
            ["id": $0.calendarIdentifier, "name": $0.title, "writable": $0.allowsContentModifications]
        }
        let preferred = reader.defaultCalendarForNewReminders()?.calendarIdentifier ?? ""
        if calendars.isEmpty { return ["status": status, "defaultList": "", "lists": lists, "tasks": [ReminderRow]()] }
        let predicate = reader.predicateForReminders(in: calendars)
        let rows: [ReminderRow]? = await withCheckedContinuation { reply in
            reader.fetchReminders(matching: predicate) { items in
                reply.resume(returning: items?.compactMap { item in
                    guard item.calendar != nil else { return nil }
                    return Self.row(item)
                })
            }
        }
        guard status == "authorized" else { return inaccessible }
        guard let rows else { throw ReminderFailure.fetch }
        return ["status": "authorized", "defaultList": preferred, "lists": lists, "tasks": rows]
    }

    // A session-local optimistic lock, never an identity. Include the visible
    // fields in case the source has low-precision lastModifiedDate values.
    private static func revision(_ item: EKReminder) -> String {
        var hash = Hasher()
        hash.combine(item.calendarItemIdentifier)
        hash.combine(item.calendar?.calendarIdentifier)
        hash.combine(item.lastModifiedDate)
        hash.combine(item.creationDate)
        hash.combine(item.title)
        let due = ReminderSchedule(item.dueDateComponents)
        hash.combine(due.date)
        hash.combine(due.time)
        hash.combine(item.dueDateComponents?.timeZone?.identifier)
        hash.combine(item.isCompleted)
        hash.combine(item.completionDate)
        hash.combine(item.hasRecurrenceRules)
        return String(hash.finalize(), radix: 16)
    }

    private static func row(_ item: EKReminder) -> ReminderRow {
        let due = ReminderSchedule(item.dueDateComponents)
        return ["id": item.calendarItemIdentifier, "list": item.calendar?.calendarIdentifier ?? "",
                "title": item.title ?? "", "date": due.date, "time": due.time, "done": item.isCompleted,
                "completed": item.completionDate.map(ReminderSchedule.day) ?? "",
                "revision": revision(item), "recurring": item.hasRecurrenceRules]
    }

    private func write(_ input: ReminderRequest) throws -> ReminderRow {
        // Do not mutate objects being read by an asynchronous snapshot. Always
        // reload by EventKit ID, never by title or list position.
        writer.reset()
        let item: EKReminder
        if input.op == .create {
            item = EKReminder(eventStore: writer)
        } else {
            guard let id = input.id, let existing = writer.calendarItem(withIdentifier: id) as? EKReminder,
                  existing.calendarItemIdentifier == id, Self.revision(existing) == input.revision else { throw ReminderFailure.stale }
            guard existing.calendar?.allowsContentModifications == true else { throw ReminderFailure.readOnly }
            item = existing
        }

        if let list = input.list {
            guard let target = writer.calendars(for: .reminder).first(where: { $0.calendarIdentifier == list }),
                  target.allowsContentModifications else { throw ReminderFailure.readOnly }
            // Cross-account migrations can change IDs and drop unsupported fields.
            if input.op == .create {
                item.calendar = target
            } else if item.calendar?.calendarIdentifier != list {
                guard let source = item.calendar?.source?.sourceIdentifier, source == target.source?.sourceIdentifier else {
                    throw ReminderFailure.needsApple
                }
                item.calendar = target
            }
        }
        if let done = input.done, item.isCompleted != done { item.isCompleted = done }
        if let title = input.title, item.title != title { item.title = title }
        if input.date != nil || input.time != nil { try Self.changeSchedule(item, input) }
        guard item.hasChanges || input.op == .create else { return ["task": Self.row(item), "verified": true] }

        let requestedList = item.calendar?.calendarIdentifier
        let requestedTitle = item.title
        let requestedDue = ReminderSchedule(item.dueDateComponents)
        let requestedDone = item.isCompleted
        let requestedID = input.id
        guard status == "authorized" else { throw ReminderFailure.denied }
        do { try writer.save(item, commit: true) } catch { throw ReminderFailure.save }

        // If a committed item is temporarily unavailable (e.g. recurrence
        // expansion), never report a failed create that might be retried.
        let id = item.calendarItemIdentifier
        let fallback = Self.row(item)
        writer.reset()
        guard let saved = writer.calendarItem(withIdentifier: id) as? EKReminder, saved.calendar != nil else {
            return ["task": fallback, "verified": false]
        }
        let verified = (requestedID == nil || requestedID == id)
            && saved.calendarItemIdentifier == id && saved.calendar?.calendarIdentifier == requestedList
            && saved.title == requestedTitle && ReminderSchedule(saved.dueDateComponents) == requestedDue
            && saved.isCompleted == requestedDone
        return ["task": Self.row(saved), "verified": verified]
    }

    private static func changeSchedule(_ item: EKReminder, _ input: ReminderRequest) throws {
        let previous = item.dueDateComponents
        let old = ReminderSchedule(previous)
        let new = ReminderSchedule(date: input.date ?? old.date, time: input.time ?? (input.date == "" ? "" : old.time))
        if new == old { return }
        let next = try new.components(previous: previous)
        if next == nil && item.hasRecurrenceRules { throw ReminderFailure.needsApple }
        if let start = item.startDateComponents {
            let startValue = ReminderSchedule(start)
            // EventKit sometimes materializes an all-day start as midnight.
            guard startValue == old || (startValue.date == old.date && old.time.isEmpty && startValue.time == "00:00") else {
                throw ReminderFailure.needsApple
            }
        }

        let alarms = item.alarms ?? []
        let timed = alarms.filter { $0.structuredLocation == nil && $0.proximity == .none }
        if !timed.isEmpty && (next == nil || (!old.time.isEmpty && new.time.isEmpty)) {
            // Removing these alarms implicitly would be destructive.
            throw ReminderFailure.needsApple
        }
        if !old.time.isEmpty, !new.time.isEmpty, let previous,
           let oldInstant = Calendar(identifier: .gregorian).date(from: previous), let newInstant = next?.date {
            // Preserve offsets of early alerts. Relative and geofence alarms
            // stay attached to the existing reminder without reconstruction.
            let delta = newInstant.timeIntervalSince(oldInstant)
            var adjusted = false
            for alarm in timed {
                if let absolute = alarm.absoluteDate {
                    alarm.absoluteDate = absolute.addingTimeInterval(delta)
                    adjusted = true
                }
            }
            if adjusted { item.alarms = alarms }
        } else if timed.contains(where: { $0.absoluteDate != nil }) {
            throw ReminderFailure.needsApple
        }
        item.startDateComponents = next
        item.dueDateComponents = next
        if old.time.isEmpty && !new.time.isEmpty && timed.isEmpty, let instant = next?.date {
            item.addAlarm(EKAlarm(absoluteDate: instant))
        }
    }
}
