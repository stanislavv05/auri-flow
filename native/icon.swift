import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let rgb = CGColorSpace(name: CGColorSpace.sRGB)!
func color(_ hex: Int, _ alpha: CGFloat = 1) -> CGColor {
    let channels = [16, 8, 0].map { CGFloat((hex >> $0) & 255) / 255 }
    return CGColor(colorSpace: rgb, components: channels + [alpha])!
}
let navy = color(0x0B1931), cream = color(0xF6F2E9), gold = color(0xCDAE72)
let box = CGPath(roundedRect: CGRect(x: 6, y: 6, width: 52, height: 52),
                 cornerWidth: 12, cornerHeight: 12, transform: nil)

// Two peaks form an open A and an inner path in the same proportions as the sidebar.
let mark = CGMutablePath()
mark.move(to: CGPoint(x: 13, y: 48))
mark.addLine(to: CGPoint(x: 28, y: 16))
mark.addQuadCurve(to: CGPoint(x: 36, y: 16), control: CGPoint(x: 32, y: 9))
for (x, y) in [(51,48), (42,48), (32,25), (22,48)] {
    mark.addLine(to: CGPoint(x: x, y: y))
}
mark.closeSubpath()
mark.addLines(between: [CGPoint(x: 26, y: 46), CGPoint(x: 29, y: 39),
                        CGPoint(x: 35, y: 39), CGPoint(x: 38, y: 46)])
mark.closeSubpath()

func render(_ n: Int) -> Data {
    let ctx = CGContext(data: nil, width: n, height: n, bitsPerComponent: 8,
                        bytesPerRow: 0, space: rgb, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    let unit = CGFloat(n) / 64
    ctx.translateBy(x: 0, y: CGFloat(n))
    ctx.scaleBy(x: unit, y: -unit)
    func gradient(_ colors: [CGColor], from start: CGPoint, to end: CGPoint) {
        let g = CGGradient(colorsSpace: rgb, colors: colors as CFArray, locations: nil)!
        ctx.drawLinearGradient(g, start: start, end: end, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
    }
    func glow(_ x: CGFloat, _ y: CGFloat, _ radius: CGFloat, _ tint: CGColor) {
        let center = CGPoint(x: x, y: y)
        let g = CGGradient(colorsSpace: rgb, colors: [tint, tint.copy(alpha: 0)!] as CFArray, locations: nil)!
        ctx.drawRadialGradient(g, startCenter: center, startRadius: 0, endCenter: center, endRadius: radius, options: [])
    }

    ctx.addPath(box)
    ctx.clip()
    gradient([color(0x29466D), navy, color(0x102748)], from: CGPoint(x: 15, y: 6), to: CGPoint(x: 44, y: 58))
    glow(13, 6, 32, color(0x9CCFFF, 0.41))
    glow(56, 49, 26, color(0x548BCC, 0.38))
    glow(29, 61, 19, color(0xCDAE72, 0.18))

    // Soft curved reflection, then a narrow bevel with opposing highlights.
    ctx.saveGState()
    ctx.addEllipse(in: CGRect(x: -37, y: -38, width: 112, height: 68))
    ctx.clip()
    gradient([color(0xF6F2E9, 0.17), color(0xF6F2E9, 0.02)],
             from: CGPoint(x: 13, y: 3), to: CGPoint(x: 32, y: 35))
    ctx.restoreGState()
    ctx.saveGState()
    ctx.addPath(box.copy(strokingWithWidth: 1.6, lineCap: .round, lineJoin: .round, miterLimit: 1))
    ctx.clip()
    gradient([cream, color(0xBFD9FF, 0.18), color(0xBFD9FF, 0.04), color(0xF6F2E9, 0.65)],
             from: CGPoint(x: 16, y: 5), to: CGPoint(x: 45, y: 59))
    ctx.restoreGState()

    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -1.6 * unit), blur: 3 * unit, color: color(0x030A1A, 0.72))
    ctx.addPath(mark)
    ctx.setFillColor(gold)
    ctx.fillPath()
    ctx.restoreGState()
    ctx.addPath(mark)
    ctx.clip()
    gradient([cream, color(0xF1DAAA), gold], from: CGPoint(x: 24, y: 11), to: CGPoint(x: 39, y: 48))
    ctx.addPath(mark)
    ctx.setStrokeColor(color(0xF6F2E9, 0.65))
    ctx.setLineWidth(0.7)
    ctx.strokePath()
    return NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!
}

for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let name = "icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
        try render(size * scale).write(to: folder.appendingPathComponent(name))
    }
}
