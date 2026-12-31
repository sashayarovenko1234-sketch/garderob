/* Each rack has one set of proportions. Measurements are fractions of the
   full distance from the hook to the hem, independent of photo padding. */
const cuts = {
  tee:   { full: .735, side: .300, neck: .157, step: .275 },
  pants: { full: .515, side: .290, neck: .116, step: .270, heavy: true },
  crew:  { full: .765, side: .389, neck: .157, step: .318, heavy: true },
  zip:   { full: .725, side: .302, neck: .126, step: .275, heavy: true },
  long:  { full: .715, side: .322, neck: .157, step: .285 }
};

// Each view stores the fabric bounds [left, right, top, bottom] in source
// pixels. Slope is the source waistband angle expressed as rise over run.
function piece(key, name, cut, frames, options = {}) {
  const shape = cuts[cut];
  return {
    key, name, cut, shape, frames, ...options, heavy: !!shape.heavy,
    front: key + '-front.png', back: key + '-back.png',
    side: (options.sideKey || key) + '-side.png'
  };
}

const categories = [
  { title: "Футболки", items: [
    piece("magadan", "Магадан", "tee", {front:[22,1061,224,1426],side:[345,766,211,1426],back:[15,1071,222,1414]}),
    piece("black", "Чёрная футболка", "tee", {front:[18,1068,226,1423],side:[342,764,215,1421],back:[11,1074,225,1417]}),
    piece("white", "Белая футболка", "tee", {front:[16,1070,231,1426],side:[329,759,217,1429],back:[12,1072,226,1421]}),
    piece("sabbath", "Футболка Black Sabbath", "tee", {front:[11,607,118,755],side:[57,417,177,1213],back:[10,610,118,756]}, {sideKey:"sabbath-v2"}),
    piece("checklist", "Чёрная футболка Everybody", "tee", {front:[40,671,148,845],side:[41,350,145,852],back:[43,674,146,846]}),
    piece("signed", "Белая футболка с подписями", "tee", {front:[26,657,155,827],side:[45,361,144,831],back:[41,677,155,826]})
  ] },
  { title: "Штаны", items: [
    piece("graphite", "Джинсы с лампасами", "pants", {front:[135,890,186,1522],side:[294,730,179,1524,-.273],back:[140,883,175,1518]}),
    piece("washed", "Широкие штаны Washed Black", "pants", {front:[20,555,125,968],side:[25,349,131,971,.072],back:[21,562,125,969]}, {mirror:true,clipSpan:.73}),
    piece("grey-denim", "Прямые серые джинсы", "pants", {front:[10,498,131,934],side:[29,368,186,1215,-.202],back:[11,514,131,934]}, {sideKey:"grey-denim-v2"}),
    piece("ice-denim", "Широкие светло-голубые джинсы", "pants", {front:[15,560,137,942],side:[39,400,192,1217,-.193],back:[20,553,137,941]}, {sideKey:"ice-denim-v2",clipSpan:.72}),
    piece("brown", "Шоколадные штаны на шнурке", "pants", {front:[81,527,136,953],side:[68,356,142,960,-.196],back:[67,512,136,953]})
  ] },
  { title: "Свитшоты", items: [
    piece("quarter", "Чёрный свитшот Quarter Zip", "crew", {front:[25,617,104,768],side:[164,482,91,776],back:[23,623,104,768]}, {neck:.12}),
    piece("grey-quarter", "Серый свитшот Quarter Zip", "crew", {front:[28,657,104,796],side:[74,411,95,805],back:[25,660,104,796]}, {neck:.12}),
    piece("blackcrew", "Чёрный свитшот", "crew", {front:[18,676,148,824],side:[20,403,143,842],back:[24,694,146,824]}),
    piece("future", "Кремовый свитшот Future", "crew", {front:[26,674,154,829],side:[22,387,139,847],back:[19,686,153,832]}),
    piece("creamcrew", "Молочный свитшот", "crew", {front:[37,668,151,811],side:[28,394,141,832],back:[35,664,151,811]})
  ] },
  { title: "Зипки", items: [
    piece("grey-zip", "Серая зипка", "zip", {front:[16,1066,185,1417],side:[343,742,191,1422],back:[31,1054,222,1417]}),
    piece("black-zip", "Чёрная зипка", "zip", {front:[14,1071,177,1419],side:[333,750,186,1433],back:[29,1056,222,1418]}),
    piece("slatezip", "Графитовая зипка", "zip", {front:[47,699,122,852],side:[37,316,123,854],back:[32,690,140,852]}),
    piece("russia", "Синяя зипка Russia", "zip", {front:[20,665,126,851],side:[53,315,128,854],back:[51,702,141,851]})
  ] },
  { title: "Лонгслив", items: [
    piece("long", "Чёрный лонгслив", "long", {front:[59,675,155,831],side:[42,344,149,842],back:[50,664,152,831]})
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

// Top edge of each neckline where the wooden shoulders enter the fabric.
// Values are in the same 1000-unit space as the common hanger.
const joints = {
  magadan: [[-82,82,-37,37],[-47,30,-12,-8],[-79,80,-32,33]],
  black: [[-86,84,-41,39],[-43,36,-7,-6],[-85,83,-35,35]],
  white: [[-84,84,-37,36],[-38,40,-5,0],[-87,85,-34,34]],
  sabbath: [[-89,86,-39,38],[-41,35,-8,-4],[-89,89,-40,38]],
  checklist: [[-82,82,-37,37],[-38,39,-6,0],[-80,86,-27,37]],
  signed: [[-88,83,-29,24],[-32,38],[-90,82,-31,22]],
  quarter: [[-45,57],[-26,32],[-50,52]],
  'grey-quarter': [[-43,52],[-27,33],[-45,50]],
  blackcrew: [[-77,80,-22,26],[-38,54,5,8],[-88,91,-22,24]],
  future: [[-79,97,-11,28],[-47,43],[-85,87,-17,19]],
  creamcrew: [[-92,89,-18,26],[-37,60],[-92,97,-19,23]],
  'grey-zip': [[-43,52],[-29,32],[-72,74,-29,32]],
  'black-zip': [[-43,46],[-27,28],[-73,76,-30,32]],
  slatezip: [[-48,53],[-41,22],[-76,73,-26,23]],
  russia: [[-51,48],[-40,24],[-67,68,-19,21]],
  long: [[-81,93,-29,41],[-29,61,5,18],[-79,83,-27,29]]
};
// Project the same hardware for every view. The hook remains on the rail
// while the width of the hanger changes with the rotation of the garment.
function drawSupport(ctx, side, neck, joint) {
  ctx.save();
  const metal = ctx.createLinearGradient(-18,0,18,0);
  metal.addColorStop(0,'#242325');
  metal.addColorStop(.55,'#373638');
  metal.addColorStop(1,'#29282a');
  const [l,r,a=0,b=0] = joint || (side ? [-40,40] : [-84,84,-35,35]);
  const depth = neck-90;
  const curve = side ? 22 : 42;
  const apex = (a+b)/2;
  ctx.fillStyle=metal;
  ctx.beginPath();
  ctx.moveTo(l,neck+1);
  ctx.bezierCurveTo(l*.48,neck-depth*.45,-curve,90,0,90);
  ctx.bezierCurveTo(curve,90,r*.48,neck-depth*.45,r,neck+1);
  ctx.lineTo(b,neck+1);
  ctx.lineTo(apex,neck-(b-a)*.26+1);
  ctx.lineTo(a,neck+1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Trace the original jeans hardware in source pixels, including the clips.
const trouserSupports = {
  side: {scale:.69, waist:111, outline:'M390 0H645V110L604 126V152L588 155L586 135L435 178L420 182V196L411 197L410 187L390 190Z'},
  front:{scale:.88, waist:149, outline:'M250 0H775V155H722V184Q722 188 718 188H701Q698 188 698 184V155H326V184Q326 187 323 187H305Q302 187 302 184V155H250Z'},
  back: {scale:.97, waist:145, outline:'M280 0H745V140H696V165H679V140H347V165H329V140H280Z'}
};

function drawTrouserSupport(ctx, source, support, widthRatio) {
  ctx.save();
  ctx.translate(0, 4);
  ctx.scale(support.scale * widthRatio, support.scale);
  ctx.translate(-512, 0);
  ctx.clip(new Path2D(support.outline));
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

function alignView(image,item,position,source) {
  const [left,right,start,end,slope=0] = item.frames[position];
  const side=position==='side';
  const support=item.cut==='pants' && trouserSupports[position];
  const neck=support ? support.waist : (item.cut==='zip' && position==='back' ? .154 : item.neck || item.shape.neck)*1000;
  const h=Math.min(1480, Math.max(850, image.naturalHeight));
  const view=document.createElement('canvas');
  view.width=Math.ceil(.88*h);
  view.height=h;
  const ctx=view.getContext('2d');
  ctx.translate(view.width/2,0);
  ctx.scale(h/1000,h/1000);
  const width=1000*(side ? item.shape.side : item.shape.full);
  const mid=(left+right)/2;
  const scale=width/(right-left);
  const joint = joints[item.key]?.[["front","side","back"].indexOf(position)];
  ctx.save();
  const mirror = side && item.mirror;
  if (mirror) ctx.scale(-1,1);
  ctx.beginPath();
  const clipTop = slope ? 0 : neck;
  ctx.rect(-width/2-3,clipTop,width+6,1000-clipTop);
  ctx.clip();
  // Match the waistband to the clips while keeping the hem level.
  if (!slope) {
    ctx.drawImage(image, -mid*scale,neck-start*(980-neck)/(end-start),
      image.naturalWidth*scale,image.naturalHeight*(980-neck)/(end-start));
  } else {
    ctx.save();
    // Keep the side view mirrored when drawing columns in canvas pixels.
    ctx.setTransform(mirror ? -1 : 1,0,0,1,mirror ? view.width : 0,0);

    for(let x=0;x<view.width;x++){
      const d=(x-view.width/2)*1000/(h*scale);
      const sy=start+d*slope;
      const offset=(x-view.width/2)*(mirror ? -1 : 1);
      const top=neck*h/1000 - .29*offset;
      ctx.drawImage(image,mid+d,sy,1000/(h*scale),end-sy,x,top,1,.98*h-top);
    }
    ctx.restore();
  }
  ctx.restore();
  if (support) {
    // The full views of wide-leg trousers have narrower waists.
    const widthRatio = side ? 1 : (item.clipSpan || .91);
    drawTrouserSupport(ctx,source,support,widthRatio);
  } else {
    drawSupport(ctx,side,neck,joint);
  }
  return view;
}




function drawHook(ctx, center, height) {
  ctx.save();
  ctx.translate(center, 0);
  ctx.scale(height, height);
  ctx.beginPath();
  ctx.moveTo(-.022, .035);
  ctx.arc(0, .035, .022, Math.PI, 2 * Math.PI + 1.15);
  ctx.quadraticCurveTo(0, .059, 0, .069);
  ctx.lineTo(0, .094);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#484744";
  ctx.lineWidth = .005;
  ctx.stroke();
  ctx.translate(-.0008, -.0007);
  ctx.strokeStyle = "#c8c6bd";
  ctx.lineWidth = .0018;
  ctx.stroke();
  ctx.restore();
}

const originalSupports = new Map();
function originalSupport(position) {
  if (!originalSupports.has(position)) {
    const source = new Image();
    source.src = 'graphite-' + position + '.png';
    originalSupports.set(position, source.decode().then(() => source));
  }
  return originalSupports.get(position);
}

const imageCache = new Map();
function loadView(item, position) {
  const file = item[position];
  if (!imageCache.has(file)) {
    const image = new Image();
    image.src = file;
    imageCache.set(file, Promise.all([image.decode(),
      item.cut === 'pants' && originalSupport(position)
    ]).then(([,source]) => alignView(image, item, position, source)));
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
    if (!enlarged) canvas.parentElement.style.translate = (hook.value / 14 * 100) + "% 0";
    const pose = [turn, hem, tilt].map(body => body.value.toFixed(2)).join("/");
    if (pose === lastPose) return;
    lastPose = pose;
    const { width, height } = canvas;
    const center = width / 2;
    ctx.clearRect(0, 0, width, height);
    // Use one view for the whole garment, including the lagging hem.
    const sideOn = turn.value >= 58 && turn.value < 98;
    const image = sideOn ? views.side : turn.value < 90 ? views.front : views.back;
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
      const depth = heavy ? .24 : .18;
      const span = Math.hypot(Math.cos(radians), depth * Math.sin(radians));
      const shift = height * tilt.value * Math.max(0, y - .025);
      const x = center + shift;
      const ratio = item.shape.side / item.shape.full;
      // Match projected widths where the visible view changes.
      const fit = smoothstep(34, 65, angle) * (1 - smoothstep(65, 92, angle));
      const faceSpan = span + (ratio - span) * fit;
      const scale = sideOn ? faceSpan / ratio : faceSpan;
      const w = height * image.width / image.height * scale;
      const sourceScale = image.height / height;
      ctx.drawImage(image, 0, top * sourceScale, image.width,
        (bottom - top) * sourceScale, x - w / 2, top, w, bottom - top);
    }
    ctx.globalCompositeOperation = "destination-over";
    if (item.cut !== 'pants') drawHook(ctx, center, height);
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
  Promise.all([loadView(item, "front"), loadView(item, "side"), enlarged && loadView(item, "back")])
    .then(([front, side, back]) => {
      views = {front, side, back};
      if (canvas.isConnected) render();
    }).catch(() => {
      console.warn("Не удалось загрузить ракурс",item.name);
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

// Only filter switches between garments. Entering the rack stays immediate.
let pendingHanger = null;
let switchTimer;

function cancelSwitch() {
  clearTimeout(switchTimer);
  pendingHanger = null;
}

rack.onpointermove = event => {
  const button = event.target.closest("button");
  if (button && button === pendingHanger) return;
  cancelSwitch();
  if (!activeHanger || event.pointerType !== "mouse") {
    if (button) selectHanger(button);
    else if (activeHanger) {
      const rect = activeHanger.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      if (Math.abs(event.clientX - center) > rect.width * 1.53) selectHanger(null);
    }
    return;
  }
  if (!button) {
    // Keep the preview while crossing the space between moving hangers.
    const first = rack.firstElementChild.getBoundingClientRect();
    const last = rack.lastElementChild.getBoundingClientRect();
    if (event.clientX < first.left || event.clientX > last.right) selectHanger(null);
    return;
  }
  if (button === activeHanger) return;
  const previous = activeHanger;
  pendingHanger = button;
  switchTimer = setTimeout(() => {
    pendingHanger = null;
    if (activeHanger === previous && button.matches(":hover")) selectHanger(button);
  }, 75);
};
rack.onpointerleave = () => {
  cancelSwitch();
  selectHanger(null);
};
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
  get("closet").style.setProperty("--spacing", items[0]?.shape.step ?? .275);
  get("closet").style.setProperty("--slots", Math.max(1, items.length));
  get("home").hidden = true;
  get("closet").hidden = false;
  get("title").textContent = title;
  get("empty").hidden = items.length > 0;
  get("tabs").querySelectorAll("button").forEach((tab, i) => {
    if (i === category) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  cancelSwitch();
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
