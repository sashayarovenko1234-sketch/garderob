// Для каждой вещи нужны название и два фото на вешалке: {name, front, back}.
const categories = [
  { title: "Футболки", items: [
    { name: "Магадан", side: "magadan-side.png", front: "magadan-front.png", back: "magadan-back.png" },
    { name: "Чёрная футболка", side: "black-side.png", front: "black-front.png", back: "black-back.png" },
    { name: "Белая футболка", side: "white-side.png", front: "white-front.png", back: "white-back.png" }
  ] },
  { title: "Джинсы", items: [
    { name: "Джинсы с лампасами", heavy: true, side: "graphite-side.png", front: "graphite-front.png", back: "graphite-back.png", waistRatio: .48, hemRatio: .58 }
  ] },
  { title: "Свитшоты", items: [] },
  { title: "Зипки", items: [
    { name: "Серая зипка", heavy: true, side: "grey-zip-side.png", front: "grey-zip-front.png", back: "grey-zip-back.png" },
    { name: "Чёрная зипка", heavy: true, side: "black-zip-side.png", front: "black-zip-front.png", back: "black-zip-back.png" }
  ] }
];

const get = id => document.getElementById(id);
const detail = get("detail");
const photo = get("photo");
let category = 0;
let selected = 0;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

// The hook slides along the rail. The shoulders and hem follow it with
// separate damped springs, integrated in small steps even on slower displays.
function spring(value) {
  return { value, velocity: 0 };
}

function advance(body, target, frequency, damping, dt) {
  const restoring = frequency * frequency * (target - body.value);
  body.velocity += (restoring - 2 * damping * frequency * body.velocity) * dt;
  body.value += body.velocity * dt;
}

function smoothstep(low, high, value) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

const imageCache = new Map();
function loadView(file) {
  if (!imageCache.has(file)) {
    const image = new Image();
    image.src = file;
    imageCache.set(file, image.decode().then(() => image));
  }
  return imageCache.get(file);
}

function garment(item, enlarged = false) {
  const canvas = document.createElement("canvas");
  canvas.className = "garment";
  const ctx = canvas.getContext("2d");
  const heavy = item.heavy;
  const speed = heavy ? .84 : 1;
  const rest = enlarged ? 0 : 65;
  const hook = spring(0);
  const tilt = spring(0);
  const turn = spring(rest);
  const hem = spring(rest);
  const bodies = [hook, tilt, turn, hem];
  let target = rest;
  let offset = 0;
  let dragging = false;
  let frame = 0;
  let lastTime;
  let views;
  let lastPose = "";

  function render() {
    if (!views) return;
    if (!enlarged) canvas.parentElement.style.translate = hook.value + "vh 0";
    const pose = [turn, hem, tilt].map(body => body.value.toFixed(2)).join("/");
    if (pose === lastPose) return;
    lastPose = pose;
    const { width, height } = canvas;
    const center = width / 2;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    // Integer row boundaries keep adjoining strips seamless. A hanging
    // garment twists progressively below the rigid wooden hanger.
    const still = Math.abs(turn.value - hem.value) + Math.abs(tilt.value) < .02;
    const atPhoto = [0, 65, 180].some(angle => Math.abs(turn.value - angle) < .01);
    const rows = still && atPhoto ? 1 : 144;
    for (let row = 0; row < rows; row++) {
      const top = Math.round(height * row / rows);
      const bottom = Math.round(height * (row + 1) / rows);
      const y = (top + bottom) / (2 * height);
      const drape = smoothstep(.12, 1, y);
      const angle = turn.value + (hem.value - turn.value) * drape;
      const radians = angle * Math.PI / 180;
      const sideWeight = smoothstep(43, 61, angle) * (1 - smoothstep(92, 110, angle));
      const face = angle < 90 ? views.front : views.back;
      const depth = heavy ? .24 : .18;
      const span = Math.hypot(Math.cos(radians), depth * Math.sin(radians));
      const shift = height * tilt.value * Math.max(0, y - .025);
      const x = center + shift;
      // The short sleeves extend beyond the torso only in the frontal view.
      const shoulder = 1 - smoothstep(.16, .37, y);
      const torso = smoothstep(.44, .57, y);
      const topRatio = heavy
        ? .41 + .08 * shoulder - .05 * smoothstep(.6, .84, y)
        : .4 + .1 * torso + .04 * shoulder;
      const ratio = item.waistRatio
        ? item.waistRatio + (item.hemRatio - item.waistRatio) * smoothstep(.1, .75, y)
        : topRatio;
      // Match the projected widths of both views before blending them.
      const fit = smoothstep(34, 65, angle) * (1 - smoothstep(65, 92, angle));
      const faceSpan = span + (ratio - span) * fit;
      const sideSpan = faceSpan / ratio;

      function draw(image, scale, alpha) {
        if (alpha <= 0) return;
        const w = height * image.naturalWidth / image.naturalHeight * scale;
        const sourceScale = image.naturalHeight / height;
        ctx.globalAlpha = alpha;
        ctx.drawImage(image, 0, top * sourceScale, image.naturalWidth,
          (bottom - top) * sourceScale, x - w / 2, top, w, bottom - top);
      }
      draw(face, faceSpan, 1 - sideWeight);
      draw(views.side, sideSpan, sideWeight);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function tick(now) {
    frame = 0;
    if (!canvas.isConnected) return;
    let elapsed = Math.min(.05, (now - lastTime) / 1000);
    lastTime = now;
    while (elapsed > 0) {
      const dt = Math.min(elapsed, 1 / 120);
      const velocity = hook.velocity;
      advance(hook, offset, 13 * speed, .97, dt);
      advance(turn, target, dragging ? 38 : (enlarged ? 9 : 12) * speed, .91, dt);
      advance(hem, turn.value, 22 * speed, .76, dt);
      // Horizontal acceleration swings the cloth opposite to the hook.
      tilt.velocity -= (hook.velocity - velocity) * .004;
      advance(tilt, turn.velocity * .000045, 9 * speed, .52, dt);
      elapsed -= dt;
    }
    const goals = [offset, 0, target, target];
    const settled = reduceMotion.matches || bodies.every((body, i) =>
      Math.abs(body.value - goals[i]) < .001 && Math.abs(body.velocity) < .012);
    if (settled) {
      bodies.forEach((body, i) => {
        body.value = goals[i];
        body.velocity = 0;
      });
    } else {
      frame = requestAnimationFrame(tick);
    }
    render();
  }

  canvas.move = (angle, distance = 0, held = false) => {
    target = angle;
    offset = distance;
    dragging = held;
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  canvas.angle = () => turn.value;
  canvas.height = enlarged ? 1440 : Math.min(1080, Math.ceil(innerHeight * .54 * devicePixelRatio));
  canvas.width = Math.round(canvas.height * .94);
  Promise.all([loadView(item.front), loadView(item.side), enlarged && loadView(item.back)])
    .then(([front, side, back]) => {
      views = {front, side, back};
      if (canvas.isConnected) render();
    }).catch(() => {
      canvas.style.background = 'url("' + item.front + '") center top / contain no-repeat';
    });
  return canvas;
}

const rack = get("rack");
let activeHanger = null;

function selectHanger(hanger) {
  if (activeHanger === hanger) return;
  activeHanger = hanger;
  const buttons = Array.from(rack.children);
  const position = buttons.indexOf(hanger);
  buttons.forEach((button, index) => {
    const current = index === position;
    const distance = hanger ? Math.sign(index - position) * 14 : 0;
    button.classList.toggle("selected", current);
    button.firstElementChild.move(current ? 0 : 65, distance);
  });
}

// Only deliberate pointer movement may select a new garment. Sliding
// neighbours passing under a stationary cursor must not restart the turn.
rack.onpointermove = event => {
  const button = event.target.closest("button");
  if (button) selectHanger(button);
  else if (activeHanger) {
    const rect = activeHanger.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    if (Math.abs(event.clientX - center) > rect.width * 1.53) selectHanger(null);
  }
};
rack.onpointerleave = () => selectHanger(null);
rack.onfocusin = event => {
  if (event.target.matches(":focus-visible")) selectHanger(event.target);
};
rack.onfocusout = event => {
  if (!rack.contains(event.relatedTarget)) selectHanger(null);
};

function button(label, action) {
  const element = document.createElement("button");
  element.textContent = label;
  element.onclick = action;
  return element;
}

categories.forEach(({title}, index) => {
  for (const nav of [get("menu"), get("tabs")]) {
    nav.append(button(title, () => openCategory(index)));
  }
});

function openCategory(index) {
  category = (index + categories.length) % categories.length;
  const {title, items} = categories[category];
  get("home").hidden = true;
  get("closet").hidden = false;
  get("title").textContent = title;
  get("empty").hidden = items.length > 0;
  get("tabs").querySelectorAll("button").forEach((tab, i) => {
    if (i === category) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  activeHanger = null;
  rack.replaceChildren(...items.map((item, i) => {
    const hanger = button("", () => showItem(i));
    hanger.setAttribute("aria-label", item.name);
    const shape = garment(item);
    hanger.append(shape);
    return hanger;
  }));
}

function goHome() {
  get("closet").hidden = true;
  get("home").hidden = false;
  get("menu").children[category].focus();
}

function showItem(index) {
  const items = categories[category].items;
  selected = (index + items.length) % items.length;
  detail.querySelectorAll(".prev, .next").forEach(control => {
    control.hidden = items.length < 2;
  });
  drag = null;
  const item = items[selected];
  setZoom(false);
  get("name").textContent = item.name;
  photo.classList.remove("reversed");
  photo.setAttribute("aria-label", item.name + " спереди");
  const picked = garment(item, true);
  photo.replaceChildren(picked);
  if (!detail.open) {
    detail.showModal();
    if (!reduceMotion.matches) {
      const start = rack.children[selected].getBoundingClientRect();
      const end = photo.getBoundingClientRect();
      const dx = start.left + start.width / 2 - end.left - end.width / 2;
      const dy = start.top - end.top;
      picked.animate([
        { transform: "translate(" + dx + "px," + dy + "px) scale(" + start.height / end.height + ")" },
        { transform: "translate(0,-4px) scale(1.01)", offset: .78 },
        { transform: "none" }
      ], {duration: 520, easing: "cubic-bezier(.25,.65,.25,1)"});
    }
  }
}

function flip() {
  turnTo(!photo.classList.contains("reversed"));
}

function turnTo(reversed) {
  photo.classList.toggle("reversed", reversed);
  photo.setAttribute("aria-label", get("name").textContent + (reversed ? " сзади" : " спереди"));
  photo.firstElementChild.move(reversed ? 180 : 0);
}

function setZoom(active) {
  photo.classList.toggle("large", active);
  photo.style.transformOrigin = "center";
  get("zoom").textContent = active ? "Уменьшить" : "Увеличить";
}

let drag = null;
photo.onpointerdown = event => {
  if (event.button !== 0 || drag) return;
  const shape = photo.firstElementChild;
  drag = {
    x: event.clientX,
    start: shape.angle(),
    reversed: photo.classList.contains("reversed"),
    shape,
    moved: false
  };
  photo.setPointerCapture(event.pointerId);
};

function releaseDrag(cancelled) {
  if (!drag) return;
  const { moved, reversed, distance } = drag;
  drag = null;
  if (!moved) {
    if (!cancelled) setZoom(!photo.classList.contains("large"));
    return;
  }
  turnTo(!cancelled && distance > 40 ? !reversed : reversed);
}
photo.onpointerup = () => releaseDrag(false);
photo.onlostpointercapture = () => releaseDrag(true);
photo.onpointermove = event => {
  if (drag) {
    drag.distance = Math.abs(event.clientX - drag.x);
    if (!drag.moved && drag.distance < 5) return;
    drag.moved = true;
    const change = 180 * drag.distance / (photo.offsetWidth * .72);
    const angle = drag.start + (drag.reversed ? -change : change);
    drag.shape.move(Math.max(0, Math.min(180, angle)), 0, true);
    return;
  }
  if (!photo.classList.contains("large")) return;
  const x = (event.clientX - photo.offsetLeft) / photo.offsetWidth;
  const y = (event.clientY - photo.offsetTop) / photo.offsetHeight;
  photo.style.transformOrigin = x * 100 + "% " + y * 100 + "%";
};
get("flip").onclick = flip;
get("zoom").onclick = () => setZoom(!photo.classList.contains("large"));
get("back").onclick = goHome;
get("close").onclick = () => detail.close();
detail.onclick = event => {
  if (event.target === detail) detail.close();
};

function step(direction) {
  if (detail.open && categories[category].items.length === 1) return;
  if (detail.open) showItem(selected + direction);
  else openCategory(category + direction);
}
document.querySelectorAll(".prev").forEach(el => el.onclick = () => step(-1));
document.querySelectorAll(".next").forEach(el => el.onclick = () => step(1));
document.addEventListener("keydown", event => {
  if (get("closet").hidden) return;
  if (event.key === "Escape" && !detail.open) goHome();
  if (event.key === "ArrowRight") step(1);
  if (event.key === "ArrowLeft") step(-1);
});
