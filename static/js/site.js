// PhyState project page. Writes the comparison blocks (scene tabs + one 4D viewer block per scene, the supplementary page's
// markup with fewer controls) into each <div class="d4" data-set="...">; d4viewer.js (loaded after this file) then wires them up.
// Each 4D view flashes a "Drag to orbit" hint for about a second the first time it is on screen. Also plays the rope MPC videos
// while they are on screen.
{
  const LAYERS = '<span class="seg lay" role="group" aria-label="4D layer"><button type="button" data-mode="pc" aria-pressed="true">Point cloud</button>'
    + '<button type="button" data-mode="vel" aria-pressed="false">Velocity</button><button type="button" data-mode="coll" aria-pressed="false">Collision</button></span>';
  // d4viewer.js (the supplementary page's script, verbatim) wires its 2D-track, zoom, reset and point-size controls without checking
  // that they exist, so every block keeps them, hidden: the page offers only play, the frame slider, the layers and dragging.
  const UNUSED = '<span hidden><input type="checkbox" class="trk"><button type="button" class="zout"></button><button type="button" class="zin"></button>'
    + '<button type="button" class="reset"></button><button type="button" class="pdn"></button><button type="button" class="pup"></button></span>';
  const HINT = '<span class="orbit-hint" aria-hidden="true"><span class="hand"></span><span class="olbl">Drag to orbit</span></span>';
  const VIDEO_MODELS = [["ours", "PhyState (ours)", "4D from its own latents"], ["wan", "Video-latent baseline", "4D read from its RGB"]];
  // [data folder, tab name]; models = [file key, name, note]. The real demo's "gt" column shows the 4D read from the real frames ("recon").
  const SETS = {
    real: { kind: "real", K: 4, T: 22, scenes: [["real_5_32", "Box tossed at a bottle"]],
      models: [["gt", "Real video", "4D read from the real frames"], ...VIDEO_MODELS, ["cosmos", "Cosmos-Edge", "4D read from its RGB"]] },
    kubric: { kind: "kubric", K: 4, T: 24, scenes: [1, 2, 3, 4].map(n => [`kubric_${n}`, `Scene ${n}`]),
      models: [["gt", "Ground truth", "Kubric render"], ...VIDEO_MODELS, ["cosmos", "Cosmos-Edge", "4D read from its RGB"]] },
    droid: { kind: "droid", K: 1, T: 11,
      scenes: [["droid_08", "Shoe lifted"], ["droid_01", "Cloth lifted"], ["droid_02", "Drawer pulled open"], ["droid_03", "Bread on a spatula"],
        ["droid_04", "Cloth released"], ["droid_05", "Drawer pushed shut"], ["droid_06", "Glass lid moved"], ["droid_07", "Cloth dragged"],
        ["droid_09", "Mug dragged"], ["droid_10", "Cup lifted"]],
      models: [["gt", "Ground truth", "recorded video"], ...VIDEO_MODELS, ["pwl", "PointWorld-L", "3D points; tracks on real video"]] },
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const card = (S, ds, [key, name, note]) => {
    const realGt = S.kind === "real" && key === "gt";
    const rgb = key === "pwl" ? `videos/${ds}/pwl_tracks.mp4` : `videos/${ds}/${key}_rgb.mp4`;
    return `<figure class="mc${key === "ours" ? " ours" : ""}"><figcaption><b>${esc(name)}</b><span>${esc(note)}</span></figcaption>`
      + `<div class="vw"><video muted playsinline preload="none" data-rgb="${rgb}"></video></div>`
      + `<div class="p4w"><canvas class="p4d" data-m="${realGt ? "recon" : key}" aria-label="4D view: ${esc(name)}"></canvas>`
      + `<span class="ld">loading …</span>${HINT}</div></figure>`;
  };
  const block = (S, ds) => {
    const droid = S.kind === "droid";
    return `<div class="cmp ${droid ? "droid" : S.kind === "real" ? "real" : "kubric"}" data-ds="${ds}" data-k="${S.K}" data-t="${S.T}">
  <div class="bar">
    <button type="button" class="play" aria-pressed="false">▶ Play</button>
    <input type="range" class="fr" min="0" max="${S.T - 1}" value="${S.K - 1}" aria-label="frame">
    <span class="flbl"></span>
    ${droid ? "" : LAYERS}${UNUSED}
  </div>
  <div class="mgrid">${S.models.map(m => card(S, ds, m)).join("")}</div>
</div>`;
  };

  document.querySelectorAll(".d4[data-set]").forEach(box => {
    const S = SETS[box.dataset.set], id = box.dataset.set;
    const tabs = S.scenes.length < 2 ? "" : `<div class="tabs" role="tablist" aria-label="Scenes">${S.scenes.map(([ds, name], i) =>
      `<button type="button" role="tab" id="${id}-tab-${i}" aria-controls="${id}-scene-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${esc(name)}</button>`).join("")}</div>`;
    box.innerHTML = tabs + S.scenes.map(([ds], i) =>
      `<div class="scene" id="${id}-scene-${i}"${tabs ? ` role="tabpanel" aria-labelledby="${id}-tab-${i}"` : ""}${i ? " hidden" : ""}>${block(S, ds)}</div>`).join("");
    const T = [...box.querySelectorAll(".tabs button")], P = [...box.querySelectorAll(".scene")];
    const show = i => {
      T.forEach((t, j) => { t.setAttribute("aria-selected", i === j); t.tabIndex = i === j ? 0 : -1; });
      P.forEach((p, j) => { p.hidden = i !== j; });
    };
    T.forEach((t, i) => {
      t.addEventListener("click", () => show(i));
      t.addEventListener("keydown", ev => {
        const d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        ev.preventDefault(); const j = (i + d + T.length) % T.length; show(j); T[j].focus();
      });
    });
  });

  // A 4D view's hint plays once (CSS animation on .hint), when the view is first on screen and its data has loaded (d4viewer adds
  // .ok); views still loading are checked again every 0.2 s, for up to 30 s.
  const hintObserver = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const w = e.target; hintObserver.unobserve(w);
    let tries = 0;
    const go = () => { if (w.classList.contains("ok")) w.classList.add("hint"); else if (++tries < 150) setTimeout(go, 200); };
    go();
  }), { threshold: 0.6 });
  document.querySelectorAll(".d4 .p4w").forEach(w => hintObserver.observe(w));

  const mpc = document.querySelector(".mpc-videos");
  if (mpc) {
    const V = [...mpc.querySelectorAll("video")];
    const mpcObserver = new IntersectionObserver(es => V.forEach(v => {
      if (es[es.length - 1].isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
    }), { threshold: 0.25 });
    mpcObserver.observe(mpc);
  }
}
