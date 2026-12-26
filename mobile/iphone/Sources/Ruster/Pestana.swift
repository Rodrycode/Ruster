import UIKit
import WebKit

/// Una pestaña. El motor es el del iPhone, WebKit.
final class Pestana: NSObject, WKScriptMessageHandlerWithReply {
    unowned let ventana: Ventana
    let privada: Bool
    var url = "", titulo = "", escritorio = false
    private(set) var w: WKWebView?
    private var guiones: [String: String] = [:], vigias: [NSKeyValueObservation] = []
    private static let mundo = WKContentWorld.world(name: "ruster")
    /// Lo de incógnito vive solo en memoria y se tira al cerrar la última.
    static var almacenPrivado: WKWebsiteDataStore?

    init(_ v: Ventana, privada: Bool) {
        ventana = v
        self.privada = privada
    }

    @discardableResult func monta(_ dada: WKWebViewConfiguration? = nil) -> WKWebView {
        if let w { return w }
        let c = dada ?? WKWebViewConfiguration()
        c.userContentController = WKUserContentController()
        if dada == nil {
            if privada {
                let a = Self.almacenPrivado ?? .nonPersistent()
                Self.almacenPrivado = a
                c.websiteDataStore = a
            }
        }
        // Se presenta como Safari, que es el motor que lleva.
        let v = ProcessInfo.processInfo.operatingSystemVersion
        c.applicationNameForUserAgent = "Version/\(v.majorVersion).\(v.minorVersion) Mobile/15E148 Safari/604.1"
        c.allowsInlineMediaPlayback = true
        c.preferences.isElementFullscreenEnabled = true
        c.mediaTypesRequiringUserActionForPlayback = .all
        c.preferences.javaScriptCanOpenWindowsAutomatically = false
        c.userContentController.addScriptMessageHandler(self, contentWorld: Self.mundo, name: "rusterEscudo")
        let n = WKWebView(frame: .zero, configuration: c)
        w = n
        n.navigationDelegate = ventana
        n.uiDelegate = ventana
        n.allowsBackForwardNavigationGestures = true
        n.isFindInteractionEnabled = true
        let t = UIRefreshControl()
        t.addAction(
            UIAction { [weak n, weak t] _ in
                n?.reload()
                t?.endRefreshing()
            }, for: .valueChanged)
        n.scrollView.refreshControl = t
        vigias = [
            n.observe(\.estimatedProgress) { [weak self] _, _ in self.map { $0.ventana.avanza($0) } },
            n.observe(\.url) { [weak self] w, _ in
                guard let self, let u = w.url?.absoluteString else { return }
                self.url = u
                self.ventana.pinta()
            },
            n.observe(\.title) { [weak self] w, _ in
                guard let self, let t = w.title, !t.isEmpty else { return }
                self.titulo = t
                if !self.privada { Datos.titula(self.url, t) }
            },
        ]
        prepara("", pagina: "")
        return n
    }

    /// Reglas y guiones de esta página, puestos antes de que empiece a cargar.
    func prepara(_ marco: String, pagina: String, principal: Bool = true) {
        guard let c = w?.configuration.userContentController else { return }
        if principal { guiones = [:] }
        let si = Escudo.uno.encendido(pagina)
        if si {
            let o = Datos.origen(marco)
            let g = Escudo.uno.guion(marco)
            if !principal, g.isEmpty || guiones[o] != nil { return }
            if !g.isEmpty { guiones[o] = g }
        } else if !principal {
            return
        }
        c.removeAllUserScripts()
        func pon(_ s: String, _ m: WKContentWorld) {
            c.addUserScript(WKUserScript(source: s, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: m))
        }
        pon(Escudo.texto("comun.js"), .page)
        for g in guiones.values { pon(g, .page) }
        if si { pon(Escudo.texto("visual.js"), Self.mundo) }
        if principal {
            c.removeAllContentRuleLists()
            if si { Escudo.uno.reglas.forEach(c.add) }
        }
    }
    func userContentController(
        _ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void
    ) {
        guard let p = m.body as? String, let marco = m.frameInfo.request.url?.absoluteString else {
            r(Escudo.nada, nil)
            return
        }
        r(Escudo.uno.visual(p, pagina: url, marco: marco), nil)
    }

    func carga(_ s: String) {
        guard
            let u = URL(string: s)
                ?? URL(string: s.addingPercentEncoding(withAllowedCharacters: .urlFragmentAllowed) ?? "")
        else { return }
        url = u.absoluteString
        monta().load(URLRequest(url: u))
        ventana.enseña()
    }
    func destruye() {
        vigias = []
        w?.stopLoading()
        w?.removeFromSuperview()
        w?.configuration.userContentController.removeAllScriptMessageHandlers()
        w = nil
    }
}
