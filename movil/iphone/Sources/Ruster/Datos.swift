import Foundation

struct Web: Codable {
    var url: String
    var titulo: String
    var t: Date
    var n: Int = 1
}

/// Ajustes, historial y favoritos. En incógnito nadie llama a lo que guarda.
enum Datos {
    static let buscadores: [(String, String)] = [
        ("Google", "https://www.google.com/search?q="), ("DuckDuckGo", "https://duckduckgo.com/?q="),
        ("Brave", "https://search.brave.com/search?q="), ("Bing", "https://www.bing.com/search?q="),
        ("Ecosia", "https://www.ecosia.org/search?q="),
    ]
    static let u = UserDefaults.standard
    static var buscador: String {
        get { u.string(forKey: "buscador") ?? "Google" }
        set { u.set(newValue, forKey: "buscador") }
    }
    static var historial: [Web] = lee("historial") { didSet { guarda(historial, "historial") } }
    static var favoritos: [Web] = lee("favoritos") { didSet { guarda(favoritos, "favoritos") } }

    private static func sitio(_ n: String) -> URL {
        let d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        return d.appendingPathComponent(n + ".json")
    }
    private static func lee(_ n: String) -> [Web] {
        (try? Data(contentsOf: sitio(n))).flatMap { try? JSONDecoder().decode([Web].self, from: $0) } ?? []
    }
    private static let cola = DispatchQueue(label: "datos")
    private static func guarda(_ l: [Web], _ n: String) {
        cola.async {
            try? JSONEncoder().encode(l).write(
                to: sitio(n), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
    }

    static func visita(_ url: String, _ titulo: String) {
        guard url.hasPrefix("http") else { return }
        var l = historial
        var w = Web(url: url, titulo: titulo.isEmpty ? url : titulo, t: Date())
        if let i = l.firstIndex(where: { $0.url == url }) {
            w.n = l[i].n + 1
            l.remove(at: i)
        }
        l.insert(w, at: 0)
        historial = Array(l.prefix(5000))
    }
    static func titula(_ url: String, _ titulo: String) {
        if !titulo.isEmpty, let i = historial.firstIndex(where: { $0.url == url }), historial[i].titulo != titulo {
            historial[i].titulo = titulo
        }
    }
    private static func casa(_ w: Web, _ q: String) -> Bool {
        w.titulo.localizedCaseInsensitiveContains(q) || w.url.localizedCaseInsensitiveContains(q)
    }
    static func busca(_ q: String, desde: Date) -> [Web] {
        historial.filter { $0.t >= desde && (q.isEmpty || casa($0, q)) }
    }
    static func sugerencias(_ q: String) -> [Web] {
        let q = q.trimmingCharacters(in: .whitespaces)
        if q.isEmpty { return [] }
        var ya = Set<String>()
        return Array(
            (favoritos.filter { casa($0, q) }.prefix(3)
                + historial.filter { casa($0, q) }.sorted { $0.n > $1.n }.prefix(6)).filter {
                    ya.insert($0.url).inserted
                }.prefix(6))
    }
    static func frecuentes() -> [Web] {
        var ya = Set<String>()
        var r: [Web] = []
        for w in favoritos + historial.sorted(by: { $0.n > $1.n }) where r.count < 12 {
            let h = huesped(w.url)
            if ya.insert(h).inserted {
                r.append(favoritos.contains { $0.url == w.url } ? w : Web(url: origen(w.url) + "/", titulo: h, t: w.t))
            }
        }
        return r
    }
    static func huesped(_ s: String) -> String {
        let h = URL(string: s)?.host?.lowercased() ?? ""
        return h.hasPrefix("www.") ? String(h.dropFirst(4)) : h
    }
    static func origen(_ s: String) -> String {
        guard let x = URL(string: s), let e = x.scheme?.lowercased(), e == "http" || e == "https",
            let h = x.host?.lowercased()
        else { return "" }
        let p = x.port.map { $0 == (e == "https" ? 443 : 80) ? "" : ":\($0)" } ?? ""
        return "\(e)://\(h)\(p)"
    }

    /// De lo escrito en la barra a una dirección; si no lo es, se busca.
    static func direccion(_ t: String) -> String {
        let t = t.trimmingCharacters(in: .whitespacesAndNewlines)
        if t.isEmpty { return "" }
        func es(_ r: String) -> Bool { t.range(of: r, options: [.regularExpression, .caseInsensitive]) != nil }
        if es("^(https?|about):") { return t }
        if !es("\\s") {
            if es("^(localhost|\\d{1,3}(\\.\\d{1,3}){3})(:\\d+)?([/?#].*)?$") { return "http://" + t }
            if es("^[^/?#@:]+\\.[^/?#@:.\\d][^/?#@:.]+\\.?(:\\d+)?([/?#].*)?$") { return "https://" + t }
        }
        var c = CharacterSet.alphanumerics
        c.insert(charactersIn: "-_.~")
        return (buscadores.first { $0.0 == buscador } ?? buscadores[0]).1
            + (t.addingPercentEncoding(withAllowedCharacters: c) ?? "")
    }
}
