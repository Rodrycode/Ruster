// swift-tools-version: 6.0
import PackageDescription

// El escudo (Rust) se compila aparte con crear.sh, que deja aquí Escudo.xcframework.
let package = Package(
    name: "Ruster",
    platforms: [.iOS(.v16)],
    products: [.library(name: "Ruster", targets: ["Ruster"])],
    targets: [
        .binaryTarget(name: "Escudo", path: "Escudo.xcframework"),
        .target(name: "Ruster", dependencies: ["Escudo"], swiftSettings: [.swiftLanguageMode(.v5)]),
    ]
)
