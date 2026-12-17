// Render the site's existing vector mark at native resolution for each Finder view.
import AppKit

let mark = NSImage(contentsOfFile: CommandLine.arguments[1])!
let destination = URL(fileURLWithPath: CommandLine.arguments[2])
for points in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let n = points * scale
        let size = CGFloat(n)
        let bmp = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n,
            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
            colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        let frame = NSRect(x: 0, y: 0, width: size, height: size)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bmp)
        let square = frame.insetBy(dx: size * 0.1, dy: size * 0.1)
        NSColor(srgbRed: 1, green: 0.96, blue: 0.89, alpha: 1).setFill()
        NSBezierPath(roundedRect: square, xRadius: size * 0.19, yRadius: size * 0.19).fill()
        mark.draw(in: square.insetBy(dx: size * 0.07, dy: size * 0.07))
        NSGraphicsContext.restoreGraphicsState()
        let suffix = scale == 2 ? "@2x" : ""
        let url = destination.appendingPathComponent("icon_\(points)x\(points)\(suffix).png")
        try bmp.representation(using: .png, properties: [:])!.write(to: url)
    }
}
