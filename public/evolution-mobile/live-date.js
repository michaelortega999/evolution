// Live date/time for the phone page headers.
// The page art (page-*.png) has a fixed sample date ("TUESDAY / SEP 15, 2026 / 9:41 AM")
// baked into the header date panel. This covers only that text area with the device's
// current date and time. The art itself is not edited or redrawn; nothing is stored.
(() => {
  "use strict";
  const ATTR = "data-live-date";
  // Text area inside the header date panel, as a fraction of the page art (887x1774).
  const BOX = { left: 0.649, top: 0.031, width: 0.2, height: 0.048 };

  function parts(now) {
    const day = now.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
    const date = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
    const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return [day, date, time];
  }

  function build(img) {
    const host = img.parentElement;
    if (!host || host.querySelector(":scope > [" + ATTR + "]")) return;
    const box = document.createElement("div");
    box.setAttribute(ATTR, "");
    box.setAttribute("aria-live", "off");
    box.style.cssText =
      "position:absolute;pointer-events:none;box-sizing:border-box;display:flex;flex-direction:column;" +
      "justify-content:center;gap:0.15em;background:linear-gradient(180deg,#000a12,#010f19);" +
      "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;line-height:1.05;white-space:nowrap;overflow:hidden;" +
      `left:${BOX.left * 100}%;top:${BOX.top * 100}%;width:${BOX.width * 100}%;height:${BOX.height * 100}%;`;
    const colors = ["#22d3f5", "#e8eef2", "#22d3f5"];
    const scale = [0.66, 1, 0.66];
    const lines = colors.map((c, i) => {
      const s = document.createElement("span");
      s.style.cssText = `color:${c};font-size:calc(var(--ld-unit, 10px) * ${scale[i]});letter-spacing:0.01em`;
      box.appendChild(s);
      return s;
    });
    host.appendChild(box);
    const size = () => box.style.setProperty("--ld-unit", img.getBoundingClientRect().width * 0.032 + "px");
    const tick = () => parts(new Date()).forEach((t, i) => { if (lines[i].textContent !== t) lines[i].textContent = t; });
    size();
    tick();
    if (window.ResizeObserver) new ResizeObserver(size).observe(img);
    box._ldTimer = setInterval(() => { if (!box.isConnected) clearInterval(box._ldTimer); else tick(); }, 15000);
  }

  function scan() {
    document.querySelectorAll('img[src*="/page-"][src$=".png"]').forEach(build);
  }

  function start() {
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
