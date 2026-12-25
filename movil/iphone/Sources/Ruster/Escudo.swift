import Escudo
import Foundation
import WebKit

/// El escudo. Lo visual y los retoques, con el mismo motor en Rust que el ordenador. Los bloqueos, con las reglas de WebKit:
/// en el iPhone ninguna aplicación puede mirar cada petición.
final class Escudo: Thread {
    static let uno = Escudo()
    static let nada = "{\"fijos\":[],\"criba\":[],\"genericas\":false}"
    private var cola: [() -> Void] = [], cerrojo = NSCondition(), delicadas: [String: Bool] = [:]
    private(set) var reglas: [WKContentRuleList] = []
    var alTener: (() -> Void)?
    /// En incógnito, lo que se cambia dura lo que la aplicación abierta.
    var deMomento: [String: Bool] = [:]

    /// El motor guarda sus listas en el hilo que las abre: siempre se le pregunta desde este.
    override func main() {
        while true {
            cerrojo.lock()
            while cola.isEmpty { cerrojo.wait() }
            let f = cola.removeFirst()
            cerrojo.unlock()
            autoreleasepool { f() }
        }
    }
    private func en(_ f: @escaping () -> Void) {
        cerrojo.lock()
        cola.append(f)
        cerrojo.signal()
        cerrojo.unlock()
    }
    private func espera<T>(_ f: @escaping () -> T) -> T {
        let s = DispatchSemaphore(value: 0)
        var r: T!
        en {
            r = f()
            s.signal()
        }
        s.wait()
        return r
    }

    private func con<T>(_ d: Data, _ f: (UnsafePointer<UInt8>, Int) -> T) -> T {
        let p = reservar(d.count)!
        d.copyBytes(to: p, count: d.count)
        defer { liberar(p, d.count) }
        return f(p, d.count)
    }
    private func pide(_ s: String) -> String {
        con(Data(s.utf8)) { p, n in
            w_visual(p, n).map { String(decoding: UnsafeBufferPointer(start: $0, count: largo()), as: UTF8.self) } ?? ""
        }
    }
    static func archivo(_ n: String) -> Data {
        Bundle.main.url(forResource: n, withExtension: nil).flatMap {
            try? Data(contentsOf: $0, options: .mappedIfSafe)
        } ?? Data()
    }
    static func texto(_ n: String) -> String { String(decoding: archivo(n), as: UTF8.self) }

    func arranca() {
        stackSize = 8 << 20
        qualityOfService = .userInitiated
        start()
        en {
            _ = self.con(Self.archivo("recursos.json")) { w_recursos($0, $1) }
            if !self.con(Self.archivo("escudo.motor"), { w_abrir($0, $1) }) {
                NSLog("Ruster: el escudo no ha arrancado")
            }
        }
        Task { @MainActor in
            await self.ponReglas()
            self.alTener?()
        }
    }

    func delicada(_ url: String) -> Bool {
        let h = Datos.huesped(url)
        if let d = delicadas[h] { return d }
        let d = espera { self.con(Data(h.utf8)) { w_delicada($0, $1) } }
        delicadas[h] = d
        return d
    }
    func encendido(_ url: String) -> Bool {
        let o = Datos.origen(url)
        if o.isEmpty { return false }
        if let m = deMomento[o] { return m }
        return Datos.u.object(forKey: "escudo " + o) as? Bool ?? !delicada(url)
    }
    func cambia(_ url: String, privada: Bool) {
        let o = Datos.origen(url)
        let v = !encendido(url)
        if privada {
            deMomento[o] = v
        } else {
            deMomento[o] = nil
            if v == !delicada(url) {
                Datos.u.removeObject(forKey: "escudo " + o)
            } else {
                Datos.u.set(v, forKey: "escudo " + o)
            }
        }
    }

    private static let buscador = try! NSRegularExpression(
        pattern:
            "^https?://((www\\.)?google(\\.[a-z]{2,3}){1,2}/(search|webhp|[?#]|$)|((www|cn)\\.)?bing\\.com/|((www|html|lite|noai|safe)\\.)?duckduckgo\\.com/|search\\.brave\\.com/|(www\\.)?ecosia\\.org/|([a-z-]+\\.)?search\\.(yahoo|aol)\\.com/|(www\\.)?(startpage|qwant|ask|swisscows)\\.com/)",
        options: .caseInsensitive)
    /// Lo que pregunta visual.js. La dirección del marco la pone la aplicación, no la página.
    func visual(_ pregunta: String, pagina: String, marco: String) -> String {
        guard encendido(pagina),
            var p = (try? JSONSerialization.jsonObject(with: Data(pregunta.utf8))) as? [String: Any],
            let t = p["t"] as? String, t != "guion"
        else { return Self.nada }
        p["u"] = marco
        guard let d = try? JSONSerialization.data(withJSONObject: p) else { return Self.nada }
        let s = espera { self.pide(String(decoding: d, as: UTF8.self)) }
        guard Self.buscador.firstMatch(in: pagina, range: NSRange(pagina.startIndex..., in: pagina)) != nil,
            var r = (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? [String: Any]
        else { return s }
        r["entera"] = true
        return (try? JSONSerialization.data(withJSONObject: r)).map { String(decoding: $0, as: UTF8.self) } ?? s
    }
    /// Los retoques de las listas para una web, listos para meter solo en ella. YouTube lleva el suyo.
    func guion(_ marco: String) -> String {
        let o = Datos.origen(marco)
        let h = Datos.huesped(marco)
        if o.isEmpty { return "" }
        let yt = ["youtube.com", "youtube-nocookie.com"].contains { h == $0 || h.hasSuffix("." + $0) }
        guard let d = try? JSONSerialization.data(withJSONObject: ["t": "guion", "u": marco]) else { return "" }
        let g = yt ? Self.texto("youtube.js") : espera { self.pide(String(decoding: d, as: UTF8.self)) }
        return g.isEmpty ? "" : "if (location.origin === '\(o)') {\n\(g)\n}"
    }

    /// Las reglas van en trozos, y cada uno con todas las excepciones detrás. WebKit las guarda compiladas para la próxima vez.
    /// Si rechaza un trozo por una sola regla, se parte en dos hasta dejar fuera solo la mala.
    @MainActor private func ponReglas() async {
        guard let almacen = WKContentRuleListStore.default() else { return }
        let v = "r" + (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")
        let hechas = (await almacen.availableIdentifiers() ?? []).sorted()
        if Datos.u.string(forKey: "reglas") == v {
            for n in hechas where n.hasPrefix(v + " ") {
                if let l = try? await almacen.contentRuleList(forIdentifier: n) { reglas.append(l) }
            }
            if !reglas.isEmpty { return }
        }
        for n in hechas { try? await almacen.removeContentRuleList(forIdentifier: n) }
        let (corta, deja): ([String], String) = await Task.detached {
            guard
                let j = (try? JSONSerialization.jsonObject(with: Self.archivo("reglas.json")))
                    as? [String: [[String: Any]]]
            else { return ([], "") }
            func t(_ l: [[String: Any]]) -> [String] {
                l.compactMap {
                    (try? JSONSerialization.data(withJSONObject: $0)).map { String(decoding: $0, as: UTF8.self) }
                }
            }
            return (t(j["corta"] ?? []), t(j["deja"] ?? []).joined(separator: ","))
        }.value
        var trozos = stride(from: 0, to: corta.count, by: 25000).map { Array(corta[$0..<min($0 + 25000, corta.count)]) }
        var n = 0
        var fallos = 0
        while !trozos.isEmpty {
            let t = trozos.removeFirst()
            let con = "[" + t.joined(separator: ",") + (deja.isEmpty ? "" : "," + deja) + "]"
            if let l = try? await almacen.compileContentRuleList(
                forIdentifier: "\(v) \(n)", encodedContentRuleList: con)
            {
                reglas.append(l)
                n += 1
                alTener?()
            } else {
                fallos += 1
                if t.count > 1, fallos < 60 {
                    trozos.insert(contentsOf: [Array(t[..<(t.count / 2)]), Array(t[(t.count / 2)...])], at: 0)
                }
            }
        }
        if !reglas.isEmpty { Datos.u.set(v, forKey: "reglas") }
    }
}
