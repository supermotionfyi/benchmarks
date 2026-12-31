export function createHud(doc, world) {
  const el = (id) => doc.getElementById(id);
  const marker = el("marker");
  const markerPath = el("marker-path");
  const markerLabel = el("marker-label");
  const markerAway = el("marker-away");
  const ui = el("ui");
  const placed = el("placed");
  const caption = el("caption");
  const fade = el("fade");
  const logEls = [0, 1, 2, 3, 4].map((i) => el("log-" + i));

  return {
    update(t) {
      const h = world.hudAt(t);
      ui.setAttribute("opacity", String(h.uiOpacity));
      caption.setAttribute("opacity", String(h.captionOpacity));
      fade.setAttribute("opacity", String(h.blackOpacity));
      placed.textContent = h.placedText;
      for (let i = 0; i < logEls.length; i++) {
        const node = logEls[i];
        const line = h.logLines[i];
        if (!line) {
          node.textContent = "";
          continue;
        }
        node.setAttribute("y", String(line.y));
        node.setAttribute("fill", line.color);
        node.setAttribute("opacity", String(line.fade));
        node.textContent = line.content;
      }
      const m = h.marker;
      if (!m) {
        marker.setAttribute("opacity", "0");
        return;
      }
      marker.setAttribute("opacity", String(m.opacity));
      markerPath.setAttribute("d", m.path);
      markerLabel.setAttribute("x", String(m.labelX));
      markerLabel.setAttribute("y", String(m.labelY));
      markerLabel.textContent = m.label;
      markerAway.setAttribute("x", String(m.awayX));
      markerAway.setAttribute("y", String(m.awayY));
      markerAway.textContent = m.away;
    },
  };
}
