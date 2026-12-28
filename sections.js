const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

// One button per item; returns step() so the deck controls can move through them
function collection(container, className, items, label, show) {
  let current = 0;
  const buttons = items.map((item, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.innerHTML = label(item, i);
    button.setAttribute("aria-label", item.title);
    for (const [key, value] of Object.entries(item.vars)) button.style.setProperty(key, value);
    button.addEventListener("click", () => select(i));
    $(container).append(button);
    return button;
  });
  function select(i) {
    current = (i + items.length) % items.length;
    buttons.forEach((b, n) => b.setAttribute("aria-pressed", n === current));
    show(items[current], current);
  }
  select(0);
  return { step: d => select(current + d) };
}

function printScreen(selector, item, prefix = "") {
  const screen = $(selector);
  screen.innerHTML = `${prefix}<h3>${item.title}</h3><p>${item.text}</p>`;
}

function printNote(selector, item) {
  const note = $(selector);
  note.innerHTML = `<h3>${item.title}</h3><p>${item.text}</p>`;
  note.classList.remove("pop");
  void note.offsetWidth;
  note.classList.add("pop");
}

/* About: draggable desktop */
const file = (title, tag, color, left, top, text) => ({ title, tag, text, vars: { "--f": color, left: `min(${left}, calc(100% - var(--w, 108px)))`, top } });
collection(".desk", "file", [
  file("Who I am", "ME", "var(--orange)", "3%", "3%", "A product and business-minded software engineer with a biomedical engineering background, fluent in both software and stakeholder needs."),
  file("Engineering", "5+", "var(--sky)", "76%", "3%", "5+ years of software engineering across multiple teams, including DevOps and QA."),
  file("Product", "2+", "var(--pink)", "2%", "27%", "2+ years in platform product management: talking to stakeholders, writing user stories and translating business needs."),
  file("Industries", "4×", "var(--stone)", "80%", "27%", "I've built software and become a product expert in insurance, banking, biopharma and biotechnology."),
  file("People", "☺", "#eee8da", "3%", "51%", "Strong connections are fundamental to how I work. I've helped organise an offsite for a US company, and lunches with the Head of Technology I worked for."),
  file("Creativity", "✶", "var(--kraft)", "77%", "51%", "I have a good eye for aesthetics, and creativity is very present in my day-to-day life."),
  file("My CV", "CV", "#f6f1e1", "3%", "75%",
    `Platform Product Owner and Backend Engineer, Sartorius (2025 to now)<br>Business & Integration Architecture Analyst, Accenture (2022 to 2024)<br>Biomedical Engineering degree, San Pablo CEU (2017 to 2021)
     <span class="links"><a class="pill" href="assets/SofiaGrandia_CV.pdf" target="_blank" rel="noopener">Open CV</a><a class="pill" href="assets/SofiaGrandia_CV.pdf" download>Download PDF</a></span>`),
  file("Courses", "✎", "#ffd27a", "77%", "75%",
    `<span class="group">Ongoing</span>Claude Platform 101<br>Building with the Claude API<br>NextGen's FDE
     <span class="group">Completed</span>Product Manager<br>Program Management<br>Product Owner<br>Operations
     <span class="aside">I made these four courses myself with AI and printed out the workbooks.</span>`)
], f => `<i>${f.tag}</i>${f.title}`, (item, i) => printScreen("#about .screen", item, `<p class="meta">FILE 0${i + 1} / 08</p>`));

$$(".file").forEach(icon => {
  let start;
  icon.addEventListener("pointerdown", e => {
    start = [e.clientX - icon.offsetLeft, e.clientY - icon.offsetTop];
    icon.setPointerCapture(e.pointerId);
  });
  icon.addEventListener("pointermove", e => {
    if (!icon.hasPointerCapture(e.pointerId)) return;
    const desk = icon.parentElement;
    icon.style.left = Math.max(0, Math.min(e.clientX - start[0], desk.clientWidth - icon.offsetWidth)) + "px";
    icon.style.top = Math.max(0, Math.min(e.clientY - start[1], desk.clientHeight - icon.offsetHeight)) + "px";
  });
});

/* What I do: flat pencils. end is which way the sharpened tip points */
const pencil = (label, color, text_color, end, height, tilt, drop, title, text) =>
  ({ label, end, title, text, vars: { "--f": color, "--text": text_color, "--h": height, "--r": tilt, "--y": drop } });
collection(".row", "pencil", [
  pencil("Ownership", "#c99a6b", "#2b1a0c", "up", "84%", "-6deg", "16px", "Application ownership", "Looking after an application end to end, and keeping an eye on how it's doing."),
  pencil("Requirements", "#f1f0ec", "#222", "none", "88%", "4deg", "-20px", "Requirements gathering and user stories", "Listening to stakeholders and turning business needs into stories a team can build."),
  pencil("Agile", "#1f7a35", "#fff", "none", "92%", "-1deg", "8px", "Agile delivery coordination", "Keeping the backlog, the team and the delivery moving together."),
  pencil("Collaboration", "#1d1d1f", "#fff", "up", "94%", "7deg", "-10px", "Cross-functional collaboration", "Helping technical and business teams pull in the same direction."),
  pencil("Docs", "#1677c9", "#fff", "down", "90%", "11deg", "6px", "Technical documentation and project tracking", "Writing things down so decisions and progress are easy to find."),
  pencil("Code + APIs", "#b8402c", "#fff", "down", "80%", "-8deg", "-4px", "Software development and API integration", "Still hands-on: I build software and connect systems.")
], p => `<span class="shaft"><b>${p.label}</b><em>Sofía G. Grandía</em></span>${p.end === "none" ? "" : '<span class="tip"></span><span class="tip-lead"></span>'}`,
  item => printNote("#work .note", item));
$$(".pencil").forEach((button, i) => button.classList.add(["up", "none", "none", "up", "down", "down"][i]));

/* Skills: key ring */
const tag = (short, title, color, angle, text) => ({ short, title, text, vars: { "--f": color, "--a": angle } });
collection(".ring", "swatch", [
  tag("Strategy", "Product strategy and prioritisation", "#ec3fb4", "-30deg", "Shaping the roadmap and backlog."),
  tag("Data", "Data-informed decision-making", "#eee8da", "-18deg", "Continuously monitoring applications so decisions rest on what's really happening."),
  tag("Growth", "Continuous improvement", "#7fb4d6", "-6deg", "Spotting operational and process opportunities, then acting on them."),
  tag("People", "Stakeholder management", "var(--orange)", "6deg", "Aligning technical and business teams."),
  tag("Ideas", "Innovation and ideation", "#c6d65b", "18deg", "Proposing new ideas with new technologies, including experience with AI."),
  tag("Design", "Design and brand", "var(--pink)", "30deg", "Brands, monograms, drawings and webpages, learned through my own projects.")
], (t, i) => `<em>No. 0${i + 1}</em><b>${t.short}</b>`, item => printNote("#skills .note", item));

/* Side quests: floppy disks. The same drawing is used on the desk in scene.js */
function drawFloppy(g, color, name) {
  const size = g.canvas.width;
  g.save();
  g.scale(size / 320, size / 320);
  const rect = (x, y, w, h, fill, r = 0) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r / 2);
    g.fill();
    if (!fill.startsWith("#000")) {
      g.strokeStyle = "#24201a";
      g.lineWidth = 3;
      g.stroke();
    }
  };
  g.fillStyle = color;
  g.beginPath();
  [[8, 12], [14, 6], [290, 6], [314, 30], [314, 308], [308, 314], [12, 314], [6, 308]].forEach(p => g.lineTo(...p));
  g.closePath();
  g.fill();
  g.strokeStyle = "#24201a";
  g.lineWidth = 5;
  g.stroke();
  rect(68, 6, 184, 98, "#00000022", 3);
  rect(78, 6, 164, 92, "#9b9d9c", 3);
  rect(104, 18, 36, 68, color, 2);
  g.fillStyle = "#c4c6c6";
  g.beginPath();
  g.arc(160, 150, 40, 0, 7);
  g.fill();
  g.strokeStyle = "#0005";
  g.lineWidth = 3;
  g.stroke();
  rect(151, 141, 18, 18, "#222", 3);
  rect(178, 144, 12, 24, "#222", 3);
  for (const x of [16, 292]) rect(x, 30, 12, 14, "#0006", 2);
  rect(34, 204, 252, 100, "#f6f2e6", 5);
  rect(34, 204, 252, 14, "#0000001f");
  g.strokeStyle = "#5978a855";
  g.lineWidth = 1.5;
  for (const y of [248, 282]) {
    g.beginPath();
    g.moveTo(46, y);
    g.lineTo(274, y);
    g.stroke();
  }
  rect(294, 286, 12, 16, "#111", 2);
  g.translate(160, 262);
  g.rotate(-.035);
  g.fillStyle = "#1d2a55";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = '34px "Marker", cursive';
  g.fillText(name, 0, 0, 236);
  g.restore();
}

const disk = (label, color, tilt, title, text) => ({ label, color, title, text, vars: { "--tilt": tilt } });
const disks = [
  disk("jewellery", "#efc92c", "-4deg", "Handmade jewellery", "I built an online handmade jewellery brand and ran its sales, marketing and social media."),
  disk("weddings", "#23803f", "3deg", "Wedding stationery", "Brand, monograms and drawings for personalised wedding invitations, menus, maps and more."),
  disk("web studio", "#c23a7c", "-2deg", "Web studio", "Webpages for event-planning companies and small business owners: client conversations, design, frontend and backend."),
  disk("gatherings", "#bd4a3c", "4deg", "Gatherings", "Organised part of an offsite for a US company, and lunches with the Head of Technology I worked for.")
];
collection(".disks", "disk", disks, () => '<canvas width="320" height="320"></canvas>',
  (item, i) => printScreen("#projects .screen", item, `<p class="meta">DISK 0${i + 1} / 04</p>`));
document.fonts.load('34px "Marker"').finally(() =>
  $$(".disk canvas").forEach((canvas, i) => drawFloppy(canvas.getContext("2d"), disks[i].color, disks[i].label)));

/* What's next: terminal */
const replies = {
  help: "Press the keys 1 to 4, or type: goals, next, email, linkedin, clear",
  goals: "Long-term goal: lead software teams, building bridges between stakeholders, business and engineering.",
  next: "Looking for more challenging environments, more product ownership, and the chance to learn how different kinds of businesses work.",
  email: '<a href="mailto:sofiaggrandia@gmail.com">sofiaggrandia@gmail.com</a>',
  linkedin: '<a href="https://www.linkedin.com/in/sofia-g-grandia/">linkedin.com/in/sofia-g-grandia</a>'
};
const steps = ["goals", "next", "email", "linkedin"];
let step = 0;
function run(typed) {
  const command = steps[typed - 1] || typed;
  const log = $("#log");
  if (command === "clear") {
    step = 0;
    return log.replaceChildren();
  }
  const echo = document.createElement("p");
  echo.className = "command";
  echo.textContent = "> " + command;
  const reply = document.createElement("p");
  reply.innerHTML = Object.hasOwn(replies, command) ? replies[command] : "Unknown command. Try help.";
  log.append(echo, reply);
  if (command === steps[step]) {
    step++;
    if (step === steps.length) {
      const end = document.createElement("p");
      end.className = "command";
      end.textContent = "Does it align with you? Then let's talk.";
      log.append(end);
    }
  }
  $(".terminal").scrollTop = $(".terminal").scrollHeight;
}
// Enter is handled directly because some previews block form submission
$("#command").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const command = $("#command").value.trim().toLowerCase();
  if (command) run(command);
  $("#command").value = "";
});
// Keep the cursor on the input line, without opening the keyboard on touch screens
const typing = () => matchMedia("(pointer: fine)").matches && $("#command").focus({ preventScroll: true });
$$("[data-run]").forEach(key => key.addEventListener("click", () => { run(key.dataset.run); typing(); }));
$(".terminal").addEventListener("click", e => { if (!e.target.closest("a")) $("#command").focus({ preventScroll: true }); });
addEventListener("keydown", e => {
  if (location.hash === "#next" && e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey) $("#command").focus({ preventScroll: true });
});
run("help");

/* Ask my AI agent: a flip-screen phone */
// Paste your server's address here to switch the agent on: see assistant/README.md
const ASK_URL = "https://sofia-assistant.sggrandia.workers.dev";
// Your own computer always shows example answers: the agent only accepts your live site
const EXAMPLE = !location.protocol.startsWith("http") || location.hostname === "localhost";
const examples = [
  [/e-?mail|contact|write/i, "I've drafted an email for you. Fill in the brackets, check it and send it.", [{ tool: "draft_email", subject: "Hello Sofía", body: "Hi Sofía,\n\nI saw your portfolio and would like to talk about [role or project].\n\n[Your name]" }]],
  [/project|side|show/i, "She has built a jewellery brand, wedding stationery and websites. Have a look:", [{ tool: "open_section", section: "projects" }]],
  [/sartorius|current|now/i, "At Sartorius, Sofía is a Platform Product Owner and Backend Engineer. She owns the strategy, roadmap and backlog for three technical platforms and still builds in Java and Spring Boot."],
  [/language|french|spanish|english/i, "Sofía speaks Spanish and English natively, and French at B1 level."],
  [/./, "In the live version, Claude will answer this. Try asking about Sartorius, her side projects or emailing her."]
];
const sections = { about: "About me", work: "What I do", skills: "The keys I carry", projects: "Side quests", next: "Where I'm going" };

// The agent's tools only add buttons: the visitor decides whether to press them
function act({ tool, section, subject, body }) {
  const link = document.createElement("a");
  link.className = "action";
  if (tool === "open_section" && Object.hasOwn(sections, section)) {
    link.href = "#" + section;
    link.textContent = `Open ${sections[section]} →`;
  } else if (tool === "draft_email") {
    say(`Subject: ${subject}\n\n${body}`, "draft");
    link.href = `mailto:sofiaggrandia@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    link.textContent = "Open in my email →";
  } else return;
  $("#chat").append(link);
}

function say(text, className = "") {
  const line = document.createElement("p");
  line.className = className;
  line.textContent = text;
  $("#chat").append(line);
  const screen = $(".chat");
  screen.scrollTop = screen.scrollHeight;
  return line;
}

let waiting = false;
async function ask(question) {
  if (!question || waiting) return;
  waiting = true;
  say("> " + question, "command");
  const reply = say("thinking…");
  try {
    let result;
    if (ASK_URL && !EXAMPLE) {
      const response = await fetch(ASK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question })
      });
      result = await response.json();
    } else {
      await new Promise(done => setTimeout(done, 600));
      const [, answer, actions] = examples.find(([words]) => words.test(question));
      result = EXAMPLE ? { answer: "(example) " + answer, actions }
        : { answer: "I'm not switched on yet. Email Sofía: sofiaggrandia@gmail.com" };
    }
    reply.textContent = result.answer;
    result.actions?.forEach(act);
  } catch {
    reply.textContent = "I can't be reached right now. Email Sofía: sofiaggrandia@gmail.com";
  }
  waiting = false;
  $(".chat").scrollTop = $(".chat").scrollHeight;
}

const question = $("#question");
const send = () => {
  const text = question.value.trim();
  if (!text || waiting) return;
  question.value = "";
  ask(text);
};
question.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  send();
});
$$("[data-ask]").forEach(button => button.addEventListener("click", () => ask(button.dataset.ask)));

// the phone's own keys type into its screen
for (const row of ["1234567890", "qwertyuiop", "asdfghjkl?", ["z", "x", "c", "v", "b", "n", "m", ",", ".", "del"], ["space", "send"]]) {
  const line = document.createElement("div");
  for (const name of row) {
    const key = document.createElement("button");
    key.type = "button";
    key.textContent = name === "del" ? "⌫" : name;
    key.setAttribute("aria-label", name);
    if (name.length > 1) key.className = name;
    key.addEventListener("click", () => {
      clack(name === "space" ? "" : name === "send" ? "enter" : name);
      if (name === "send") return send();
      if (name === "del") question.value = question.value.slice(0, -1);
      else if (question.value.length < question.maxLength) question.value += name === "space" ? " " : name;
      question.scrollLeft = question.scrollWidth;
    });
    line.append(key);
  }
  $(".qwerty").append(line);
}
say("Hi! I'm Sofía's AI agent. Ask me about her, or ask me to show you something or draft her an email.");

/* Windows: the address hash decides which one is open */
function route() {
  $$(".view").forEach(v => v.hidden = "#" + v.id !== location.hash);
  const view = $(".view:not([hidden])");
  view?.querySelector(".close").focus({ preventScroll: true });
  if (view?.id === "next") typing();
  if (view?.id === "ask" && matchMedia("(pointer: fine)").matches) $("#question").focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent("windowchange", { detail: !!view }));
}
const close = () => { location.hash = ""; };
addEventListener("hashchange", route);
addEventListener("keydown", e => { if (e.key === "Escape" && location.hash) close(); });
$$(".close").forEach(key => key.addEventListener("click", close));
route();
