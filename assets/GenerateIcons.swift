import AppKit
import Foundation

let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let destination = root.appendingPathComponent("assets/Focisive.iconset")
func color(_ hex: UInt32) -> NSColor {
    .init(srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1)
}
func writePNG(_ size: Int, to url: URL, draw: () -> Void) throws {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    rep.size = NSSize(width: size, height: size)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSGraphicsContext.current?.imageInterpolation = .high
    let scale = NSAffineTransform()
    scale.scale(by: CGFloat(size) / 40)
    scale.concat()
    draw()
    NSGraphicsContext.restoreGraphicsState()
    let png = rep.representation(using: .png, properties: [:])!
    try png.write(to: url, options: .atomic)
}
func stroke(_ points: [[CGPoint]], shade: NSColor, width: CGFloat) {
    let path = NSBezierPath()
    path.lineCapStyle = .round; path.lineJoinStyle = .round; path.lineWidth = width
    for part in points {
        path.move(to: part[0]); part.dropFirst().forEach { path.line(to: $0) }
    }
    shade.setStroke(); path.stroke()
}
func pt(_ x: CGFloat, _ svgY: CGFloat) -> CGPoint { .init(x: x, y: 40-svgY) }
func mark() {
    let tile = NSBezierPath(roundedRect: .init(x: 2, y: 2, width: 36, height: 36), xRadius: 10, yRadius: 10)
    NSGradient(starting: color(0x21475A), ending: color(0x102A3A))!.draw(in: tile, angle: -90)
    stroke([[pt(10.5,16),pt(10.5,10.5),pt(16,10.5)],
            [pt(24,10.5),pt(29.5,10.5),pt(29.5,16)],
            [pt(29.5,24),pt(29.5,29.5),pt(24,29.5)],
            [pt(16,29.5),pt(10.5,29.5),pt(10.5,24)]], shade: color(0xA3E9D7), width: 2.5)
    stroke([[pt(15,20),pt(18.7,23.8),pt(25.6,16)]], shade: color(0xFFD68A), width: 3)
}
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
for size in [16, 32, 128, 256, 512] {
    try writePNG(size, to: destination.appendingPathComponent("icon_\(size)x\(size).png"), draw: mark)
    try writePNG(size * 2, to: destination.appendingPathComponent("icon_\(size)x\(size)@2x.png"), draw: mark)
}
try writePNG(1024, to: root.appendingPathComponent("assets/Focisive.png"), draw: mark)
