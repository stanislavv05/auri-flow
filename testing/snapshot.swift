import AppKit
import WebKit
@MainActor final class Screens: NSObject, WKNavigationDelegate, NSApplicationDelegate {
  var view: WKWebView!
  var frames: [(Int,Int,Int,Int)] = []
  var output: URL!
  func applicationDidFinishLaunching(_ n: Notification) {
    let path=URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
    let html=path.appendingPathComponent(ProcessInfo.processInfo.environment["FLOW_HTML"] ?? "Flow.html")
    output=path.appendingPathComponent("shots")
    let conf=WKWebViewConfiguration()
    conf.websiteDataStore = .nonPersistent()
    view=WKWebView(frame:CGRect(x:0,y:0,width:1340,height:830), configuration:conf)
    view.navigationDelegate=self
    let arg=CommandLine.arguments.dropFirst()
    for frame in arg { let t=frame.split(separator:",").compactMap{Int($0)};if t.count==4{frames.append((t[0],t[1],t[2],t[3]))} }
    if frames.isEmpty{frames=[(0,0,1340,830),(0,1,1340,830),(0,2,1340,830)]}
    view.loadFileURL(html,allowingReadAccessTo:html)
    DispatchQueue.main.asyncAfter(deadline:.now()+40){exit(12)}
  }
  func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
    guard let smoke=try? String(contentsOfFile:"testing/smoke.js",encoding:.utf8) else{exit(7)}
    view.evaluateJavaScript(smoke){v,err in
      if let err {print(err);exit(8)}
      print("WebKit smoke:",v ?? "no result")
      self.next()
    }
  }
  func next(){
    guard let (l,t,w,h)=frames.first else{NSApp.terminate(nil);return}
    frames.removeFirst()
    view.setFrameSize(CGSize(width:w,height:h))
    let mode=Int(ProcessInfo.processInfo.environment["ART"] ?? "2") ?? 2
    let language=ProcessInfo.processInfo.environment["FLOW_LANG"]=="ru" ? "ru":"en"
    let setup="if(lang!=='\(language)')act('language');act('tab:1');act('motif:\(mode)');act('look:\(l)');act('tab:\(t)');document.body.classList.add('sample');document.querySelector('main').scrollTop=0;"
    view.evaluateJavaScript(setup){_,err in
      if let err {print(err);exit(3)}
      DispatchQueue.main.asyncAfter(deadline:.now()+0.38){
        self.view.evaluateJavaScript("""
        JSON.stringify([document.querySelector('h1')?.textContent,...['main','aside'].map(q=>{let e=document.querySelector(q);return [e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]}),Array.from(document.querySelectorAll('button')).filter(b=>!b.matches('.mini,.skillnode')&&b.scrollWidth>b.clientWidth+2).map(b=>b.className).join(','),document.fonts.check('16px Onest')])
        """){ v,err in
            guard let report = v as? String else{exit(9)}
            print(l,t,w,report)
            if let items = try? JSONSerialization.jsonObject(with: Data(report.utf8)) as? [Any],
               let main=items[1] as? [Int],let nav=items[2] as? [Int],
               main[0]==0,nav[0]==0,nav[1]==0,
               true,
               (items[3] as? String) == "" { } else {print("inspect bounds")}
         }
        let cfg=WKSnapshotConfiguration()
        cfg.snapshotWidth=NSNumber(value:w)
        self.view.takeSnapshot(with:cfg){ img,err in
         guard let img, let data=img.tiffRepresentation,let rep=NSBitmapImageRep(data:data), let jpg=rep.representation(using:.jpeg,properties:[.compressionFactor:0.93]) else {print("no image");exit(4)}
         let prefix=ProcessInfo.processInfo.environment["ART"] != nil ? "flow-\(language)-\(mode)" : "flow"
         do{try jpg.write(to:self.output.appendingPathComponent("\(prefix)-\(l)-\(t)-\(w).jpg"))} catch {print(error);exit(5)}
         self.next()
        }
      }
    }
  }
}
let app=NSApplication.shared
let screens=Screens()
app.setActivationPolicy(.prohibited)
app.delegate=screens
app.run()
