import UIKit
import WebKit

/// La ventana: barra abajo, pestañas, inicio y menús.
final class Ventana: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, UITextFieldDelegate,
    UITableViewDataSource, UITableViewDelegate
{
    var pestanas: [Pestana] = [], actual: Pestana!, cerradas: [String] = []
    private let hueco = UIView(), barra = UIView(), campo = UITextField(), escudo = UIButton(type: .system),
        atras = UIButton(type: .system), numero = UIButton(type: .system), menu = UIButton(type: .system),
        avance = UIProgressView(progressViewStyle: .bar), sugiere = UITableView(), inicio = UIScrollView(),
        tapadera = UIView()
    private var ofrece: [Web] = [], abajo: NSLayoutConstraint!, bajadas: [ObjectIdentifier: URL] = [:]
    private var privada: Bool { actual?.privada ?? false }

    override func viewDidLoad() {
        super.viewDidLoad()
        monta()
        Escudo.uno.alTener = { [weak self] in
            guard let self else { return }
            for p in self.pestanas where p.w != nil { p.prepara(p.url, pagina: p.url) }
        }
        for u in Datos.u.stringArray(forKey: "sesion") ?? [] {
            let p = Pestana(self, privada: false)
            p.url = u
            pestanas.append(p)
        }
        if pestanas.isEmpty {
            nueva("")
        } else {
            elige(pestanas[min(max(0, Datos.u.integer(forKey: "cual")), pestanas.count - 1)])
        }
    }
    func guarda() {
        let l = pestanas.filter { !$0.privada && !$0.url.isEmpty }
        Datos.u.set(l.map(\.url), forKey: "sesion")
        Datos.u.set(l.firstIndex { $0 === actual } ?? 0, forKey: "cual")
    }
    /// En la vista de aplicaciones abiertas, lo de incógnito no se ve.
    func tapa(_ si: Bool) { tapadera.isHidden = !(si && privada) }

    // MARK: piezas
    private func boton(_ b: UIButton, _ icono: String, _ que: String, _ f: ((UIAction) -> Void)? = nil) {
        b.setImage(UIImage(systemName: icono), for: .normal)
        b.tintColor = .label
        b.accessibilityLabel = que
        if let f { b.addAction(UIAction(handler: f), for: .touchUpInside) }
        b.widthAnchor.constraint(equalToConstant: 42).isActive = true
    }
    private func llena(_ v: UIView, _ en: UIView) {
        v.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            v.topAnchor.constraint(equalTo: en.topAnchor), v.bottomAnchor.constraint(equalTo: en.bottomAnchor),
            v.leadingAnchor.constraint(equalTo: en.leadingAnchor),
            v.trailingAnchor.constraint(equalTo: en.trailingAnchor),
        ])
    }
    private func monta() {
        view.backgroundColor = .systemBackground
        barra.backgroundColor = .secondarySystemBackground
        for v in [hueco, barra, avance] {
            v.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(v)
        }
        boton(atras, "chevron.left", "Atrás") { [weak self] _ in self?.vuelve() }
        boton(escudo, "shield", "Escudo") { [weak self] _ in self?.panelEscudo() }
        boton(numero, "square.on.square", "Pestañas") { [weak self] _ in self?.listaPestanas() }
        boton(menu, "ellipsis", "Menú")
        menu.showsMenuAsPrimaryAction = true
        campo.placeholder = "Busca o escribe una dirección"
        campo.font = .systemFont(ofSize: 16)
        campo.keyboardType = .webSearch
        campo.returnKeyType = .go
        campo.autocorrectionType = .no
        campo.autocapitalizationType = .none
        campo.spellCheckingType = .no
        campo.clearButtonMode = .whileEditing
        campo.delegate = self
        campo.addAction(UIAction { [weak self] _ in self?.sugiereCon() }, for: .editingChanged)
        let caja = UIStackView(arrangedSubviews: [escudo, campo])
        caja.backgroundColor = .tertiarySystemFill
        caja.layer.cornerRadius = 21
        caja.isLayoutMarginsRelativeArrangement = true
        caja.directionalLayoutMargins = .init(top: 0, leading: 0, bottom: 0, trailing: 10)
        let f = UIStackView(arrangedSubviews: [atras, caja, numero, menu])
        f.spacing = 2
        f.translatesAutoresizingMaskIntoConstraints = false
        barra.addSubview(f)
        abajo = view.keyboardLayoutGuide.topAnchor.constraint(equalTo: f.bottomAnchor, constant: 6)
        NSLayoutConstraint.activate([
            hueco.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            hueco.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            hueco.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            hueco.bottomAnchor.constraint(equalTo: barra.topAnchor),
            barra.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            barra.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            barra.bottomAnchor.constraint(equalTo: view.bottomAnchor), abajo,
            f.topAnchor.constraint(equalTo: barra.topAnchor, constant: 7),
            f.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 4),
            f.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -4),
            f.heightAnchor.constraint(equalToConstant: 42),
            avance.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            avance.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            avance.bottomAnchor.constraint(equalTo: barra.topAnchor),
        ])
        inicio.alwaysBounceVertical = true
        inicio.keyboardDismissMode = .onDrag
        hueco.addSubview(inicio)
        llena(inicio, hueco)
        sugiere.dataSource = self
        sugiere.delegate = self
        sugiere.isHidden = true
        sugiere.keyboardDismissMode = .onDrag
        hueco.addSubview(sugiere)
        llena(sugiere, hueco)
        tapadera.backgroundColor = .systemBackground
        tapadera.isHidden = true
        view.addSubview(tapadera)
        llena(tapadera, view)
        menu.menu = UIMenu(children: [UIDeferredMenuElement.uncached { [weak self] f in f(self?.opciones() ?? []) }])
    }

    // MARK: inicio
    private func pintaInicio() {
        inicio.subviews.forEach { $0.removeFromSuperview() }
        let c = UIStackView()
        c.axis = .vertical
        c.alignment = .center
        c.spacing = 22
        c.translatesAutoresizingMaskIntoConstraints = false
        inicio.addSubview(c)
        NSLayoutConstraint.activate([
            c.topAnchor.constraint(equalTo: inicio.contentLayoutGuide.topAnchor, constant: 70),
            c.bottomAnchor.constraint(equalTo: inicio.contentLayoutGuide.bottomAnchor, constant: -30),
            c.centerXAnchor.constraint(equalTo: inicio.frameLayoutGuide.centerXAnchor),
            c.widthAnchor.constraint(equalTo: inicio.frameLayoutGuide.widthAnchor, constant: -40),
        ])
        let r = UILabel()
        let t = NSMutableAttributedString(
            string: "Ruster",
            attributes: [
                .font: UIFont.systemFont(ofSize: 54, weight: .bold), .foregroundColor: UIColor.label, .kern: -1.5,
            ])
        t.addAttribute(
            .foregroundColor, value: UIColor(red: 0.898, green: 0.149, blue: 0.169, alpha: 1),
            range: NSRange(location: 1, length: 1))
        r.attributedText = t
        c.addArrangedSubview(r)
        func parrafo(_ s: String, _ n: CGFloat) {
            let l = UILabel()
            l.text = s
            l.font = .systemFont(ofSize: n)
            l.textColor = .secondaryLabel
            l.numberOfLines = 0
            l.textAlignment = .center
            c.addArrangedSubview(l)
        }
        if privada {
            parrafo("Incógnito", 20)
            parrafo(
                "No se guarda el historial ni las cookies, y no salen sugerencias. Lo que descargues sí se queda. Tu operadora y las webs siguen viendo tu conexión.",
                15)
            return
        }
        let l = Datos.frecuentes()
        for i in stride(from: 0, to: l.count, by: 4) {
            let f = UIStackView()
            f.distribution = .fillEqually
            f.alignment = .top
            c.addArrangedSubview(f)
            f.widthAnchor.constraint(lessThanOrEqualToConstant: 520).isActive = true
            let a = f.widthAnchor.constraint(equalTo: c.widthAnchor)
            a.priority = .defaultHigh
            a.isActive = true
            for j in i..<(i + 4) {
                guard j < l.count else {
                    f.addArrangedSubview(UIView())
                    continue
                }
                let w = l[j]
                let h = Datos.huesped(w.url)
                let k = h.unicodeScalars.reduce(0) { $0 + Int($1.value) }
                var b = UIButton.Configuration.plain()
                b.imagePlacement = .top
                b.imagePadding = 7
                b.title = h
                b.titleLineBreakMode = .byTruncatingTail
                b.contentInsets = .init(top: 4, leading: 2, bottom: 4, trailing: 2)
                b.titleTextAttributesTransformer = .init {
                    var x = $0
                    x.font = .systemFont(ofSize: 12)
                    x.foregroundColor = .label
                    return x
                }
                b.image = UIGraphicsImageRenderer(size: CGSize(width: 50, height: 50)).image { _ in
                    UIColor(hue: CGFloat(k * 47 % 360) / 360, saturation: 0.62, brightness: 0.68, alpha: 1).setFill()
                    UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: 50, height: 50)).fill()
                    let s = h.prefix(1).uppercased() as NSString
                    let q: [NSAttributedString.Key: Any] = [
                        .font: UIFont.systemFont(ofSize: 21, weight: .medium), .foregroundColor: UIColor.white,
                    ]
                    let z = s.size(withAttributes: q)
                    s.draw(at: CGPoint(x: 25 - z.width / 2, y: 25 - z.height / 2), withAttributes: q)
                }.withRenderingMode(.alwaysOriginal)
                f.addArrangedSubview(
                    UIButton(configuration: b, primaryAction: UIAction { [weak self] _ in self?.ir(w.url) }))
            }
        }
        var d = UIButton.Configuration.plain()
        d.title = "♥ Apoya Ruster con un donativo de 5 €"
        d.baseForegroundColor = .secondaryLabel
        d.buttonSize = .small
        c.addArrangedSubview(
            UIButton(
                configuration: d,
                primaryAction: UIAction { [weak self] _ in
                    self?.ir(
                        "https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&no_shipping=1&business=yuanxvalencia%40gmail.com&item_name=Ruster&amount=5.00&currency_code=EUR"
                    )
                }))
    }

    // MARK: pestañas
    func nueva(_ u: String, privada: Bool = false) {
        if !u.isEmpty, let a = actual, a.w == nil, a.url.isEmpty, a.privada == privada {
            a.carga(u)
            return
        }
        let p = Pestana(self, privada: privada)
        pestanas.insert(
            p, at: actual.flatMap { a in pestanas.firstIndex { $0 === a } }.map { $0 + 1 } ?? pestanas.count)
        elige(p)
        if !u.isEmpty { p.carga(u) }
    }
    func elige(_ p: Pestana) {
        actual = p
        campo.resignFirstResponder()
        overrideUserInterfaceStyle = p.privada ? .dark : .unspecified
        if p.w == nil, !p.url.isEmpty { p.carga(p.url) } else { enseña() }
    }
    func enseña() {
        guard let actual else { return }
        for v in hueco.subviews where v is WKWebView && v !== actual.w { v.removeFromSuperview() }
        if let w = actual.w {
            if w.superview == nil {
                hueco.insertSubview(w, at: 0)
                llena(w, hueco)
            }
            inicio.isHidden = true
        } else {
            pintaInicio()
            inicio.isHidden = false
        }
        avanza(actual)
        pinta()
    }
    func cierra(_ p: Pestana) {
        guard let i = pestanas.firstIndex(where: { $0 === p }) else { return }
        pestanas.remove(at: i)
        if !p.privada, !p.url.isEmpty { cerradas.append(p.url) }
        p.destruye()
        if p.privada, !pestanas.contains(where: \.privada) {
            Pestana.almacenPrivado = nil
            Escudo.uno.deMomento = [:]
        }
        if p === actual {
            actual = nil
            if pestanas.isEmpty { nueva("") } else { elige(pestanas[min(i, pestanas.count - 1)]) }
        } else {
            pinta()
        }
    }
    func ir(_ t: String) {
        let u = Datos.direccion(t)
        campo.resignFirstResponder()
        if !u.isEmpty { actual.carga(u) }
    }
    func vuelve() {
        if let w = actual.w {
            if w.canGoBack {
                w.goBack()
            } else if pestanas.count > 1 {
                cierra(actual)
            } else {
                actual.destruye()
                actual.url = ""
                actual.titulo = ""
                enseña()
            }
        }
    }
    func avanza(_ p: Pestana) {
        guard p === actual else { return }
        let n = p.w?.estimatedProgress ?? 1
        avance.progress = Float(n)
        avance.isHidden = p.w == nil || n >= 1
    }
    func pinta() {
        guard let actual else { return }
        let u = actual.url
        let si = !u.isEmpty && Escudo.uno.encendido(u)
        escudo.isEnabled = !u.isEmpty
        escudo.setImage(UIImage(systemName: u.isEmpty || si ? "shield.fill" : "shield.slash"), for: .normal)
        escudo.tintColor = si ? UIColor(red: 0.83, green: 0.34, blue: 0.17, alpha: 1) : .secondaryLabel
        atras.isEnabled = actual.w != nil
        numero.setImage(
            UIImage(systemName: pestanas.count <= 50 ? "\(pestanas.count).square" : "square.on.square"), for: .normal)
        if !campo.isEditing {
            campo.text = u.replacingOccurrences(of: "^https://(www\\.)?", with: "", options: .regularExpression)
                .replacingOccurrences(of: "/$", with: "", options: .regularExpression)
        }
    }
    private func hoja(_ t: String, _ v: UIViewController) {
        v.title = t
        v.navigationItem.rightBarButtonItem = UIBarButtonItem(
            systemItem: .done, primaryAction: UIAction { [weak v] _ in v?.dismiss(animated: true) })
        let n = UINavigationController(rootViewController: v)
        n.overrideUserInterfaceStyle = overrideUserInterfaceStyle
        present(n, animated: true)
    }
    func listaPestanas() {
        let l = Lista()
        l.filas = { [weak self] in
            (self?.pestanas ?? []).map {
                (
                    $0.url.isEmpty ? "Nueva pestaña" : $0.titulo.isEmpty ? Datos.huesped($0.url) : $0.titulo,
                    ($0.privada ? "Incógnito · " : "") + ($0.url.isEmpty ? "Inicio" : Datos.huesped($0.url))
                )
            }
        }
        l.toca = { [weak self] i in
            guard let self else { return }
            self.dismiss(animated: true)
            self.elige(self.pestanas[i])
        }
        l.quita = { [weak self] i in
            guard let self else { return }
            self.cierra(self.pestanas[i])
        }
        l.navigationItem.leftBarButtonItems = [
            UIBarButtonItem(
                title: "Nueva",
                primaryAction: UIAction { [weak self] _ in
                    self?.dismiss(animated: true)
                    self?.nueva("")
                }),
            UIBarButtonItem(
                title: "Incógnito",
                primaryAction: UIAction { [weak self] _ in
                    self?.dismiss(animated: true)
                    self?.nueva("", privada: true)
                }),
        ]
        hoja("Pestañas", l)
    }

    // MARK: la barra
    func textFieldDidBeginEditing(_ t: UITextField) {
        t.text = actual.url
        DispatchQueue.main.async { t.selectAll(nil) }
    }
    func textFieldDidEndEditing(_ t: UITextField) {
        sugiere.isHidden = true
        pinta()
    }
    func textFieldShouldReturn(_ t: UITextField) -> Bool {
        ir(t.text ?? "")
        return true
    }
    /// En incógnito no se sugiere nada.
    private func sugiereCon() {
        ofrece = privada ? [] : Datos.sugerencias(campo.text ?? "")
        sugiere.isHidden = ofrece.isEmpty
        sugiere.reloadData()
    }
    func tableView(_ t: UITableView, numberOfRowsInSection s: Int) -> Int { ofrece.count }
    func tableView(_ t: UITableView, cellForRowAt i: IndexPath) -> UITableViewCell {
        let c = UITableViewCell()
        var x = c.defaultContentConfiguration()
        x.text = ofrece[i.row].titulo
        x.secondaryText = ofrece[i.row].url
        x.textProperties.numberOfLines = 1
        x.secondaryTextProperties.numberOfLines = 1
        x.secondaryTextProperties.color = .secondaryLabel
        c.contentConfiguration = x
        return c
    }
    func tableView(_ t: UITableView, didSelectRowAt i: IndexPath) { ir(ofrece[i.row].url) }

    // MARK: menús
    private func opciones() -> [UIMenuElement] {
        func a(_ t: String, _ i: String, _ f: @escaping (Ventana) -> Void) -> UIAction {
            UIAction(title: t, image: UIImage(systemName: i)) { [weak self] _ in if let self { f(self) } }
        }
        var web: [UIMenuElement] = []
        if let w = actual.w {
            if w.canGoForward { web.append(a("Adelante", "chevron.right") { $0.actual.w?.goForward() }) }
            web.append(a("Recargar", "arrow.clockwise") { $0.actual.w?.reload() })
            let u = actual.url
            let fav = Datos.favoritos.contains { $0.url == u }
            if !privada {
                web.append(
                    a(fav ? "Quitar de favoritos" : "Añadir a favoritos", fav ? "star.slash" : "star") { v in
                        if fav {
                            Datos.favoritos.removeAll { $0.url == u }
                        } else {
                            Datos.favoritos.append(
                                Web(url: u, titulo: v.actual.titulo.isEmpty ? u : v.actual.titulo, t: Date()))
                        }
                    })
            }
            web += [
                a("Compartir", "square.and.arrow.up") { v in
                    guard let x = URL(string: u) else { return }
                    let s = UIActivityViewController(activityItems: [x], applicationActivities: nil)
                    s.popoverPresentationController?.sourceView = v.menu
                    v.present(s, animated: true)
                },
                a("Buscar en la página", "magnifyingglass") {
                    $0.actual.w?.findInteraction?.presentFindNavigator(showingReplace: false)
                },
                a(actual.escritorio ? "Versión para móvil" : "Versión de ordenador", "desktopcomputer") {
                    $0.actual.escritorio.toggle()
                    $0.actual.w?.reloadFromOrigin()
                },
            ]
        }
        var otras: [UIMenuElement] = [
            a("Nueva pestaña", "plus") { $0.nueva("", privada: false) },
            a("Nueva de incógnito", "eyeglasses") { $0.nueva("", privada: true) },
        ]
        if !cerradas.isEmpty, !privada {
            otras.append(a("Volver a abrir la cerrada", "arrow.uturn.left") { $0.nueva($0.cerradas.removeLast()) })
        }
        let mas: [UIMenuElement] =
            [a("Favoritos", "star") { $0.favoritos() }] + (privada ? [] : [a("Historial", "clock") { $0.historial() }])
            + [
                a("Descargas", "arrow.down.circle") { v in
                    UIApplication.shared.open(URL(string: "shareddocuments://" + Ventana.carpeta.path)!) {
                        if !$0 { v.avisa("Están en la aplicación Archivos, en «En mi iPhone», Ruster") }
                    }
                }, a("Ajustes", "gearshape") { $0.ajustes() },
            ]
        return [web, otras, mas].filter { !$0.isEmpty }.map { UIMenu(options: .displayInline, children: $0) }
    }
    private func avisa(_ t: String) {
        let a = UIAlertController(title: nil, message: t, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Vale", style: .default))
        encima.present(a, animated: true)
    }
    private var encima: UIViewController {
        var v: UIViewController = self
        while let x = v.presentedViewController, !x.isBeingDismissed { v = x }
        return v
    }
    private func pregunta(
        _ t: String?, _ m: String?, _ si: String, rojo: Bool = false, no: (() -> Void)? = nil, _ f: @escaping () -> Void
    ) {
        let a = UIAlertController(title: t, message: m, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in no?() })
        a.addAction(UIAlertAction(title: si, style: rojo ? .destructive : .default) { _ in f() })
        encima.present(a, animated: true)
    }
    private func panelEscudo() {
        let u = actual.url
        let si = Escudo.uno.encendido(u)
        pregunta(
            Datos.huesped(u),
            si
                ? "Escudo encendido: se quitan anuncios y rastreadores."
                : Escudo.uno.delicada(u)
                    ? "Escudo apagado. En bancos, pagos y sitios oficiales empieza así, para que nada falle."
                    : "Escudo apagado en esta web.", si ? "Apagar en esta web" : "Encender en esta web"
        ) { [weak self] in
            guard let self else { return }
            Escudo.uno.cambia(u, privada: self.privada)
            self.actual.prepara(u, pagina: u)
            self.actual.w?.reload()
            self.pinta()
        }
    }
    private func favoritos() {
        let l = Lista()
        l.vacio = "Añade webs desde el menú y saldrán aquí y en el inicio."
        l.filas = { Datos.favoritos.map { ($0.titulo, $0.url) } }
        l.toca = { [weak self] i in
            self?.dismiss(animated: true)
            self?.ir(Datos.favoritos[i].url)
        }
        if !privada { l.quita = { Datos.favoritos.remove(at: $0) } }
        hoja("Favoritos", l)
    }
    private func historial() {
        let l = Lista()
        let c = Calendar.current
        let f = DateFormatter()
        f.dateStyle = .short
        f.timeStyle = .short
        f.doesRelativeDateFormatting = true
        l.vacio = "Aquí saldrán las webs que visites."
        l.busca = true
        l.partes = ["Todo", "Hoy", "Semana", "Mes"]
        l.trae = { q, i in
            Datos.busca(
                q,
                desde: i == 1
                    ? c.startOfDay(for: Date())
                    : i == 2
                        ? c.dateInterval(of: .weekOfYear, for: Date())!.start
                        : i == 3 ? c.dateInterval(of: .month, for: Date())!.start : .distantPast)
        }
        l.filas = { [weak l] in (l?.webs ?? []).map { ($0.titulo, f.string(from: $0.t) + " · " + $0.url) } }
        l.toca = { [weak self, weak l] i in
            guard let w = l?.webs[i] else { return }
            self?.dismiss(animated: true)
            self?.ir(w.url)
        }
        l.quita = { [weak l] i in
            guard let l else { return }
            let u = l.webs[i].url
            Datos.historial.removeAll { $0.url == u }
            l.recarga()
        }
        l.navigationItem.leftBarButtonItem = UIBarButtonItem(
            title: "Borrar todo",
            primaryAction: UIAction { [weak self, weak l] _ in
                self?.pregunta("¿Borrar todo el historial?", "No se puede deshacer.", "Borrar todo", rojo: true) {
                    Datos.historial = []
                    self?.cerradas = []
                    l?.recarga()
                }
            })
        l.navigationItem.leftBarButtonItem?.tintColor = .systemRed
        hoja("Historial", l)
    }
    private func ajustes() {
        let l = Lista()
        let v = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
        l.filas = {
            [
                ("Buscador", Datos.buscador),
                ("Borrar cookies y archivos temporales", "Cierra tus sesiones en las webs"),
                (
                    "Escudo",
                    Escudo.uno.reglas.isEmpty
                        ? "Preparando las reglas…" : "En marcha. Las listas se renuevan con cada versión de Ruster"
                ), ("Ruster " + v, "Para iPhone y iPad, con WebKit. Código con licencia MPL 2.0"),
            ]
        }
        l.toca = { [weak self, weak l] i in
            guard let self, let l else { return }
            switch i {
            case 0:
                let a = UIAlertController(title: "Buscador", message: nil, preferredStyle: .alert)
                for b in Datos.buscadores {
                    a.addAction(
                        UIAlertAction(title: b.0, style: .default) { _ in
                            Datos.buscador = b.0
                            l.recarga()
                        })
                }
                a.addAction(UIAlertAction(title: "Cancelar", style: .cancel))
                l.present(a, animated: true)
            case 1:
                self.pregunta("¿Borrar cookies y archivos temporales?", nil, "Borrar", rojo: true) {
                    WKWebsiteDataStore.default().removeData(
                        ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast
                    ) {}
                }
            case 3:
                let t = UITextView()
                let x = UIViewController()
                t.text = Escudo.texto("licencias.txt")
                t.isEditable = false
                x.view = t
                x.title = "Licencias"
                l.navigationController?.pushViewController(x, animated: true)
            default: break
            }
        }
        hoja("Ajustes", l)
    }

    // MARK: navegación
    private func de(_ w: WKWebView) -> Pestana? { pestanas.first { $0.w === w } }
    func webView(
        _ w: WKWebView, decidePolicyFor a: WKNavigationAction, preferences f: WKWebpagePreferences,
        decisionHandler d: @escaping @MainActor (WKNavigationActionPolicy, WKWebpagePreferences) -> Void
    ) {
        guard let u = a.request.url, let p = de(w) else {
            d(.cancel, f)
            return
        }
        let s = u.absoluteString
        let principal = a.targetFrame?.isMainFrame ?? false
        f.preferredContentMode = p.escritorio ? .desktop : .mobile
        if a.shouldPerformDownload {
            d(.download, f)
            return
        }
        guard ["http", "https", "about", "data", "blob"].contains(u.scheme?.lowercased() ?? "") else {
            d(.cancel, f)
            if a.navigationType == .linkActivated || principal {
                pregunta(Datos.huesped(p.url) + " quiere abrir otra aplicación", nil, "Abrir") {
                    UIApplication.shared.open(u)
                }
            }
            return
        }
        if principal, s.hasPrefix("http") {
            p.prepara(s, pagina: s)
        } else if a.targetFrame != nil, s.hasPrefix("http") {
            p.prepara(s, pagina: p.url, principal: false)
        }
        d(.allow, f)
    }
    func webView(
        _ w: WKWebView, decidePolicyFor r: WKNavigationResponse,
        decisionHandler d: @escaping @MainActor (WKNavigationResponsePolicy) -> Void
    ) {
        let c = ((r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? "").lowercased()
        guard !r.canShowMIMEType || r.isForMainFrame && c.hasPrefix("attachment") else {
            d(.allow)
            return
        }
        pregunta(nil, "¿Descargar \(r.response.suggestedFilename ?? "el archivo")?", "Descargar", no: { d(.cancel) }) {
            d(.download)
        }
    }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        if let p = de(w), !p.privada, let u = w.url?.absoluteString { Datos.visita(u, w.title ?? "") }
        pinta()
    }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { falla(w, e) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { falla(w, e) }
    private func falla(_ w: WKWebView, _ e: Error) {
        let e = e as NSError
        if e.code == NSURLErrorCancelled || e.domain == "WebKitErrorDomain" { return }
        if actual?.w === w { avisa("No se ha podido abrir la web. " + e.localizedDescription) }
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }
    func webView(
        _ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction,
        windowFeatures f: WKWindowFeatures
    ) -> WKWebView? {
        guard let p = de(w), let i = pestanas.firstIndex(where: { $0 === p }) else { return nil }
        let n = Pestana(self, privada: p.privada)
        let v = n.monta(c)
        n.url = a.request.url?.absoluteString ?? ""
        pestanas.insert(n, at: i + 1)
        elige(n)
        return v
    }
    func webViewDidClose(_ w: WKWebView) { if let p = de(w) { cierra(p) } }

    // MARK: lo que preguntan las webs
    func webView(
        _ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo,
        completionHandler h: @escaping @MainActor () -> Void
    ) {
        let a = UIAlertController(title: f.securityOrigin.host, message: m, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Vale", style: .default) { _ in h() })
        encima.present(a, animated: true)
    }
    func webView(
        _ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo,
        completionHandler h: @escaping @MainActor (Bool) -> Void
    ) { pregunta(f.securityOrigin.host, m, "Vale", no: { h(false) }) { h(true) } }
    func webView(
        _ w: WKWebView, runJavaScriptTextInputPanelWithPrompt m: String, defaultText t: String?,
        initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping @MainActor (String?) -> Void
    ) {
        let a = UIAlertController(title: f.securityOrigin.host, message: m, preferredStyle: .alert)
        a.addTextField { $0.text = t }
        a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in h(nil) })
        a.addAction(UIAlertAction(title: "Vale", style: .default) { [weak a] _ in h(a?.textFields?.first?.text) })
        encima.present(a, animated: true)
    }
    func webView(
        _ w: WKWebView, contextMenuConfigurationForElement e: WKContextMenuElementInfo,
        completionHandler h: @escaping @MainActor (UIContextMenuConfiguration?) -> Void
    ) {
        guard let u = e.linkURL?.absoluteString else {
            h(nil)
            return
        }
        h(
            UIContextMenuConfiguration(identifier: nil, previewProvider: nil) { [weak self] l in
                UIMenu(
                    children: [
                        UIAction(title: "Abrir en una pestaña nueva", image: UIImage(systemName: "plus.square")) { _ in
                            guard let self else { return }
                            self.nueva(u, privada: self.privada)
                        },
                        UIAction(title: "Abrir en incógnito", image: UIImage(systemName: "eyeglasses")) { _ in
                            self?.nueva(u, privada: true)
                        },
                    ] + l)
            })
    }

    // MARK: descargas. Quedan en Archivos, en la carpeta de Ruster
    static var carpeta: URL { FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0] }
    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) {
        d.delegate = self
    }
    func download(
        _ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename n: String,
        completionHandler h: @escaping @MainActor (URL?) -> Void
    ) {
        let n = n.replacingOccurrences(of: "/", with: "_")
        let b = (n as NSString).deletingPathExtension
        let x = (n as NSString).pathExtension
        var u = Self.carpeta.appendingPathComponent(n)
        var i = 1
        while FileManager.default.fileExists(atPath: u.path) {
            u = Self.carpeta.appendingPathComponent("\(b) (\(i))" + (x.isEmpty ? "" : "." + x))
            i += 1
        }
        bajadas[ObjectIdentifier(d)] = u
        h(u)
    }
    func downloadDidFinish(_ d: WKDownload) {
        guard let u = bajadas.removeValue(forKey: ObjectIdentifier(d)) else { return }
        pregunta("Descarga terminada", u.lastPathComponent, "Compartir") { [weak self] in
            guard let self else { return }
            let s = UIActivityViewController(activityItems: [u], applicationActivities: nil)
            s.popoverPresentationController?.sourceView = self.menu
            self.present(s, animated: true)
        }
    }
    func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) {
        bajadas[ObjectIdentifier(d)] = nil
        avisa("No se ha podido descargar. " + e.localizedDescription)
    }
}

/// Una lista en una hoja: pestañas, favoritos, historial y ajustes.
final class Lista: UITableViewController, UISearchResultsUpdating {
    var filas: () -> [(String, String)] = { [] }, toca: (Int) -> Void = { _ in }, quita: ((Int) -> Void)?, vacio = "",
        busca = false, partes: [String] = []
    var trae: ((String, Int) -> [Web])?, webs: [Web] = []
    private let parte = UISegmentedControl(), buscador = UISearchController()
    override func viewDidLoad() {
        super.viewDidLoad()
        if busca {
            buscador.searchResultsUpdater = self
            buscador.obscuresBackgroundDuringPresentation = false
            buscador.searchBar.placeholder = "Buscar"
            navigationItem.searchController = buscador
            navigationItem.hidesSearchBarWhenScrolling = false
        }
        if !partes.isEmpty {
            for (i, t) in partes.enumerated() { parte.insertSegment(withTitle: t, at: i, animated: false) }
            parte.selectedSegmentIndex = 0
            parte.addAction(UIAction { [weak self] _ in self?.recarga() }, for: .valueChanged)
            parte.frame.size.height = 36
            tableView.tableHeaderView = parte
        }
        recarga()
    }
    func recarga() {
        if let trae { webs = trae(buscador.searchBar.text ?? "", max(0, parte.selectedSegmentIndex)) }
        tableView.reloadData()
        let l = UILabel()
        l.text = filas().isEmpty ? vacio : nil
        l.textColor = .secondaryLabel
        l.textAlignment = .center
        l.numberOfLines = 0
        tableView.backgroundView = l
    }
    func updateSearchResults(for s: UISearchController) { recarga() }
    override func tableView(_ t: UITableView, numberOfRowsInSection s: Int) -> Int { filas().count }
    override func tableView(_ t: UITableView, cellForRowAt i: IndexPath) -> UITableViewCell {
        let c = UITableViewCell()
        let f = filas()[i.row]
        var x = c.defaultContentConfiguration()
        x.text = f.0
        x.secondaryText = f.1
        x.textProperties.numberOfLines = quita == nil ? 0 : 1
        x.secondaryTextProperties.numberOfLines = quita == nil ? 0 : 1
        x.secondaryTextProperties.color = .secondaryLabel
        c.contentConfiguration = x
        if quita != nil {
            let b = UIButton(
                type: .close,
                primaryAction: UIAction { [weak self, weak c] _ in
                    guard let self, let c, let i = self.tableView.indexPath(for: c) else { return }
                    self.quita?(i.row)
                    self.recarga()
                })
            b.sizeToFit()
            c.accessoryView = b
        }
        return c
    }
    override func tableView(_ t: UITableView, didSelectRowAt i: IndexPath) {
        t.deselectRow(at: i, animated: true)
        toca(i.row)
    }
}
