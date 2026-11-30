"use strict";

(async () => {
  const { el, number, plural } = JW;
  const $ = (id) => document.getElementById(id);
  const PAGE = 25;

  // Financial analyst postings first, then by employer and title.
  const order = (a, b) =>
    (b.in_role === "true") - (a.in_role === "true") ||
    a.employer.localeCompare(b.employer) || a.title.localeCompare(b.title);

  function list(name, postings, emptyText) {
    const items = $(`${name}-list`), more = $(`${name}-more`);
    const inRole = postings.filter((r) => r.in_role === "true").length;
    $(`${name}-note`).textContent = postings.length
      ? `${plural(postings.length, "posting")}, ${number(inRole)} in the financial analyst role (listed first).`
      : emptyText;
    items.replaceChildren();
    let shown = 0;
    const showMore = () => {
      for (const row of postings.slice(shown, shown + PAGE)) {
        items.append(JW.postingItem(row, { tags: row.in_role === "true" ? ["Financial analyst"] : [] }));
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
      `Last run: ${when.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })} your time ` +
      `(${status.run_time.replace("T", " ").replace("Z", " UTC")})`;
    $("days").textContent = number(status.days_with_success);
    $("open").textContent = number(status.open);
    $("new-count").textContent = number(status.new_today);
    $("removed-count").textContent = number(status.removed_today);

    const firstDay = runDate === status.first_run_date;
    const latest = {
      new: rows.filter((r) => r.first_seen === runDate && r.first_run === "false").sort(order),
      removed: rows.filter((r) => r.removed_date === runDate).sort(order),
    };
    const empty = {
      new: firstDay
        ? "This is the first day of watching. Everything found today was already open, so nothing counts as new yet."
        : "No new postings in the latest run.",
      removed: "No postings were removed in the latest run.",
    };
    const open = rows.filter((r) => r.status === "open");

    // The big numbers are the status file's counts for all locations. The lists
    // follow the switch, with the count for the five areas under each number.
    JW.areaSwitch($("areas"), "mine", (choice) => {
      const here = (r) => Areas.matches(r.location, choice);
      for (const [id, postings] of [["open", open], ["new-count", latest.new], ["removed-count", latest.removed]]) {
        $(`${id}-areas`).textContent = choice
          ? `all locations · ${number(postings.filter(here).length)} in your areas` : "";
      }
      for (const name of ["new", "removed"]) {
        const none = choice && latest[name].length
          ? `None of the ${plural(latest[name].length, "posting")} ${name} in the latest run ` +
            "is in your five areas. Choose “All locations” to see them."
          : empty[name];
        list(name, latest[name].filter(here), none);
      }
    });

    const employers = new Map(rows.map((r) => [r.source, r.employer]));
    const failed = status.sources.filter((s) => !s.ok).length;
    $("source-note").textContent = failed
      ? `${number(failed)} of ${plural(status.sources.length, "source")} failed. Their postings are left unchanged.`
      : `All ${plural(status.sources.length, "source")} answered. The number is how many postings each returned.`;
    const sorted = [...status.sources].sort((a, b) => a.ok - b.ok || a.name.localeCompare(b.name));
    for (const source of sorted) {
      $("sources").append(el(
        "li", {},
        el("span", { class: "name", text: employers.get(source.name) ?? source.name }),
        el("span", { class: "count", text: number(source.count) }),
        el("span", { class: source.ok ? "state" : "state failed", text: source.ok ? "OK" : "Failed" }),
      ));
    }
  } catch (error) {
    $("run-time").textContent = "";
    JW.showError(error);
  }
})();
