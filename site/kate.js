"use strict";

// Entry-level sales and marketing postings in the Kansas City area. Everything is
// worked out in the browser from the same history file the other pages use.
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

  const SALES_MARKETING = /\b(sales?|marketing|merchandis\w*|business development|account (?:executive|representative|rep)|brand|social media|advertising|promotions?|public relations|communications?|copywrit\w*|content|seo|campaign)\b/i;
  // Titles that are not entry level, or are not sales or marketing work at all.
  const TOO_SENIOR = /\b(senior|sr|manager|director|head|lead|principal|staff|vp|vice president|chief|supervisor|president|team leader|experienced)\b|\s(?:II|III|IV|[2-9])(?:\s*[-(]|$)/i;
  const NOT_THE_WORK = /\b(engineer\w*|developer|artist|designer|videographer|audio|analyst|administrator|tailor|alterations?|fitter|financial advisor|relationship manager|consultant|product manager)\b/i;


  // Only full-time, paid work: no part-time, on-call, temporary, seasonal or unpaid roles.
  const NOT_FULL_TIME = /\b(part[- ]?time|on[- ]call|flexible|per diem|temp(?:orary)?|seasonal|intern(?:ship)?|volunteer|unpaid|commission[- ]only|contractor)\b/i;

  const entryLevel = (r) => {
    const text = `${r.title} ${r.department}`;
    return AREA.test(r.location) && SALES_MARKETING.test(text) &&
      !TOO_SENIOR.test(r.title) && !NOT_FULL_TIME.test(`${r.title} ${r.department}`) && !NOT_THE_WORK.test(r.title);
  };

  const kind = (r) => /marketing|brand|social media|advertis|public relations|communications|copywrit|content/i
    .test(`${r.title} ${r.department}`) ? "Marketing" : "Sales";
  const order = (a, b) => a.employer.localeCompare(b.employer) || a.title.localeCompare(b.title);

  function list(name, postings, emptyText) {
    const items = $(`${name}-list`), more = $(`${name}-more`);
    $(`${name}-note`).textContent = postings.length ? plural(postings.length, "posting") + "." : emptyText;
    items.replaceChildren();
    let shown = 0;
    const showMore = () => {
      for (const row of postings.slice(shown, shown + PAGE)) {
        items.append(JW.postingItem(row, { tags: [kind(row)], meta: row.first_seen ? `First seen ${row.first_seen}` : "" }));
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
    const mine = rows.filter(entryLevel);
    const open = mine.filter((r) => r.status === "open").sort(order);
    const added = mine.filter((r) => r.first_seen === runDate && r.first_run === "false").sort(order);
    const removed = mine.filter((r) => r.removed_date === runDate).sort(order);
    $("open").textContent = number(open.length);
    $("new-count").textContent = number(added.length);
    $("removed-count").textContent = number(removed.length);
    $("employers").textContent = number(new Set(open.map((r) => r.employer)).size);
    list("new", added, "No new entry-level sales or marketing postings in the latest run.");
    list("removed", removed, "No postings were removed in the latest run.");
    list("open", open, "No open entry-level sales or marketing postings right now.");
  } catch (error) {
    $("run-time").textContent = "";
    JW.showError(error);
  }
})();
