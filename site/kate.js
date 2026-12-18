"use strict";

// Full-time, paid, entry-level postings in the Kansas City area, in two views:
// sales and marketing, and general business. Everything is worked out in the
// browser from the same history file the other pages use.
(async () => {
  const { number, plural } = JW;
  const $ = (id) => document.getElementById(id);
  const PAGE = 25;

  // Kansas City, KS and MO, Overland Park, and the towns around them. A city
  // counts only with its state, so Independence, KS (far south) is not Independence, MO.
  const AREA = new RegExp(
    "\\b(?:Kansas City|North Kansas City|Overland Park|Olathe|Lenexa|Leawood|Shawnee|Prairie Village|Merriam|" +
    "Mission|Mission Hills|Westwood|Fairway|Roeland Park|Gardner|De Soto|Edgerton|Bonner Springs|Basehor|" +
    "Lake Quivira)\\s*,\\s*(?:KS|Kansas)\\b|" +
    "\\b(?:Kansas City|North Kansas City|Independence|Lee'?s Summit|Blue Springs|Liberty|Gladstone|Riverside|" +
    "Raytown|Grandview|Belton|Claycomo|Parkville|Raymore|Harrisonville|Excelsior Springs|Pleasant Hill|" +
    "Grain Valley|Oak Grove|Smithville|Peculiar)\\s*,\\s*(?:MO|Missouri)\\b|" +
    "\\bKansas City (?:metro|area)\\b", "i");

  // Any company counts. What decides a posting is its title and department.
  const SALES = /\b(sales?|selling|account (?:executive|representative|rep|associate)|portfolio executive|specialty representative|account specialist|business development|territory|merchandis\w*|client (?:executive|partner)|relationship (?:associate|specialist))\b/i;
  const MARKETING = /\b(marketing|brand|social media|advertising|promotions?|public relations|communications?|copywrit\w*|content|seo|campaign|creative strategist)\b/i;
  const BUSINESS = /\b(analyst|associate|coordinator|assistant|specialist|representative|rep|administrator|clerk|trainee|apprentice|rotational|leadership development|early career|new grad\w*|entry[- ]level|junior|jr|buyer|planner|recruiter|underwriter|adjuster|claims|accountant|accounting|auditor|bookkeeper|billing|collections|payroll|human resources|hr|customer (?:service|success|support)|operations|logistics|supply chain|procurement|purchasing|finance|financial|business|project|program|office|executive assistant|compliance|risk|loan|banker|teller|insurance|paralegal)\b/i;

  // Not entry level: seniority words and level numbers of 2 or more. "Manager" is
  // fine only when the title also says associate, assistant, or junior.
  const HARD_SENIOR = /\b(senior|sr|director|head|lead|principal|staff|vp|vice president|chief|supervisor|president|team leader|experienced|executive director|fellow)\b|\s(?:II|III|IV|[2-9])(?:\s*[-(]|$)/i;
  const MANAGER = /\bmanager\b/i;
  const JUNIOR_WORD = /\b(associate|assistant|junior|jr|trainee|entry[- ]level|early career|rotational)\b/i;
  const NOT_BUSINESS_WORK = /\b(engineer\w*|developer|software|programmer|devops|data scientist|architect|artist|designer|videographer|audio|technician|mechanic|operator|driver|nurse|physician|pharmac\w*|therapist|dental|clinical|lab|laborer|warehouse|janitor|custodian|cook|cashier|barista|tailor|alterations?|fitter|detailer|security officer|machinist|welder|electrician|plumber|teacher|professor)\b/i;
  // Only full-time, paid work: no part-time, on-call, temporary, seasonal or unpaid roles.
  const NOT_FULL_TIME = /\b(part[- ]?time|on[- ]call|flexible|per diem|temp(?:orary)?|seasonal|intern(?:ship)?|volunteer|unpaid|commission[- ]only|contractor|co-?op)\b/i;

  const isEntry = (r) => {
    const t = r.title;
    if (HARD_SENIOR.test(t) || NOT_FULL_TIME.test(`${t} ${r.department}`)) return false;
    return !MANAGER.test(t) || JUNIOR_WORD.test(t);
  };
  const inArea = (r) => AREA.test(r.location);

  // A posting goes to Sales & marketing if its title or department says so, else
  // to General business if it reads like an entry-level office or business job.
  const VIEWS = {
    sales: {
      label: "Sales & marketing",
      test: (r) => (SALES.test(`${r.title} ${r.department}`) || MARKETING.test(`${r.title} ${r.department}`)) &&
        !/\b(analyst|administrator|consultant|financial advisor|relationship manager|product manager)\b/i.test(r.title),
      tag: (r) => (MARKETING.test(`${r.title} ${r.department}`) && !SALES.test(r.title) ? "Marketing" : "Sales"),
    },
    business: {
      label: "General business",
      test: (r) => BUSINESS.test(r.title) && !/financial advisor/i.test(r.title) && !SALES.test(r.title) && !MARKETING.test(r.title),
      tag: () => "Business",
    },
  };
  const wanted = (r) => isEntry(r) && inArea(r) && !NOT_BUSINESS_WORK.test(r.title);

  const order = (a, b) => a.employer.localeCompare(b.employer) || a.title.localeCompare(b.title);

  function list(name, postings, emptyText, tag) {
    const items = $(`${name}-list`), more = $(`${name}-more`);
    $(`${name}-note`).textContent = postings.length ? plural(postings.length, "posting") + "." : emptyText;
    items.replaceChildren();
    let shown = 0;
    const showMore = () => {
      for (const row of postings.slice(shown, shown + PAGE)) {
        items.append(JW.postingItem(row, { tags: [tag(row)], meta: row.first_seen ? `First seen ${row.first_seen}` : "" }));
      }
      shown = Math.min(shown + PAGE, postings.length);
      more.hidden = shown >= postings.length;
      more.textContent = `Show more (${number(postings.length - shown)} left)`;
    };
    more.onclick = showMore;
    showMore();
  }

  try {
    const { status, rows, runDate } = await JW.data();
    const when = new Date(status.run_time);
    $("run-time").textContent =
      `Last run: ${when.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })} your time`;
    const base = rows.filter(wanted);
    const buttons = {};

    function show(id) {
      const view = VIEWS[id];
      const mine = base.filter(view.test);
      const open = mine.filter((r) => r.status === "open").sort(order);
      const added = mine.filter((r) => r.first_seen === runDate && r.first_run === "false").sort(order);
      const removed = mine.filter((r) => r.removed_date === runDate).sort(order);
      for (const [key, button] of Object.entries(buttons)) button.setAttribute("aria-pressed", String(key === id));
      $("open").textContent = number(open.length);
      $("new-count").textContent = number(added.length);
      $("removed-count").textContent = number(removed.length);
      $("employers").textContent = number(new Set(open.map((r) => r.employer)).size);
      const what = view.label.toLowerCase();
      list("new", added, `No new ${what} postings in the latest run.`, view.tag);
      list("open", open, `No open ${what} postings right now.`, view.tag);
      list("removed", removed, "No postings were removed in the latest run.", view.tag);
    }

    const group = JW.el("div", { class: "switch", role: "group", "aria-label": "Kind of job" });
    for (const [id, view] of Object.entries(VIEWS)) {
      const count = base.filter((r) => r.status === "open" && view.test(r)).length;
      const button = JW.el("button", { type: "button", text: `${view.label} (${number(count)})` });
      button.addEventListener("click", () => show(id));
      buttons[id] = button;
      group.append(button);
    }
    $("views").replaceChildren(group);
    show("sales");
  } catch (error) {
    $("run-time").textContent = "";
    JW.showError(error);
  }
})();
