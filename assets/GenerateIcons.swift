import AppKit
import Foundation

let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let destination = root.appendingPathComponent("assets/Focisive.iconset")
let svg = try String(contentsOf: root.appendingPathComponent("assets/Focisive.svg"), encoding: .utf8)
func writePNG(_ size: Int, to url: URL) throws {
    // Give AppKit the output dimensions before decoding, including the 16 pt icon.
    let markup = svg.replacingOccurrences(of: "<svg ", with: "<svg width=\"\(size)\" height=\"\(size)\" ")
    guard let mark = NSImage(data: Data(markup.utf8)) else { throw CocoaError(.fileReadCorruptFile) }
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    rep.size = NSSize(width: size, height: size)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSGraphicsContext.current?.imageInterpolation = .high
    mark.draw(in: NSRect(origin: .zero, size: rep.size))
    NSGraphicsContext.restoreGraphicsState()
    let png = rep.representation(using: .png, properties: [:])!
    try png.write(to: url, options: .atomic)
}
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
for size in [16, 32, 128, 256, 512] {
    try writePNG(size, to: destination.appendingPathComponent("icon_\(size)x\(size).png"))
    try writePNG(size * 2, to: destination.appendingPathComponent("icon_\(size)x\(size)@2x.png"))
}
try writePNG(1024, to: root.appendingPathComponent("assets/Focisive.png"))
