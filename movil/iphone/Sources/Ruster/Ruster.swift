import UIKit

@main
final class Ruster: UIResponder, UIApplicationDelegate {
    func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?)
        -> Bool
    {
        Escudo.uno.arranca()
        return true
    }
    func application(
        _ a: UIApplication, configurationForConnecting s: UISceneSession, options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let c = UISceneConfiguration(name: "Ruster", sessionRole: s.role)
        c.delegateClass = Escena.self
        return c
    }
}

final class Escena: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var v: Ventana? { window?.rootViewController as? Ventana }
    func scene(_ s: UIScene, willConnectTo x: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let s = s as? UIWindowScene else { return }
        let w = UIWindow(windowScene: s)
        w.rootViewController = Ventana()
        w.makeKeyAndVisible()
        window = w
        if let u = options.urlContexts.first?.url { v?.nueva(u.absoluteString) }
    }
    func scene(_ s: UIScene, openURLContexts c: Set<UIOpenURLContext>) {
        if let u = c.first?.url { v?.nueva(u.absoluteString) }
    }
    func sceneWillResignActive(_ s: UIScene) {
        v?.guarda()
        v?.tapa(true)
    }
    func sceneDidBecomeActive(_ s: UIScene) { v?.tapa(false) }
}
