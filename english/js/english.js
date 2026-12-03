/* ==========================================================================
   English lessons — shared script
   - scroll-reveal animations
   - shows my NZ teaching hours in the visitor's own time zone
   - booking form: 7-day minimum, auto time zone, live NZ-time preview
   ========================================================================== */

(function(){
	"use strict";

	document.documentElement.classList.remove("no-js");

	var NZ_TZ = "Pacific/Auckland";

	/* My available hours, in NEW ZEALAND time.
	   Days: 0 = Sunday, 1 = Monday ... 6 = Saturday.
	   Keep this in sync with the hours written in the HTML (.schedule lists). */
	var SCHEDULE = [
		{ days: [1, 2, 4, 5], start: "14:00", end: "17:00" } // Mon, Tue, Thu & Fri, 2pm–5pm
	];

	var visitorTZ = "";
	try { visitorTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}

	/* ---------- Footer year ---------- */
	var yearEls = document.querySelectorAll("[data-year]");
	for (var y = 0; y < yearEls.length; y++) yearEls[y].textContent = new Date().getFullYear();

	/* ---------- Theme switch (Auto / Light / Dark) ----------
	   "auto" = no data-theme attribute, so the CSS follows the device setting.
	   The saved choice is applied early by the inline script in each <head>. */
	var root = document.documentElement;
	var themeButtons = document.querySelectorAll("[data-theme-choice]");

	function showTheme(){
		var current = root.getAttribute("data-theme") || "auto";
		themeButtons.forEach(function(b){
			b.setAttribute("aria-pressed", b.getAttribute("data-theme-choice") === current ? "true" : "false");
		});
	}

	function setTheme(choice){
		if (choice === "light" || choice === "dark"){
			root.setAttribute("data-theme", choice);
			try { localStorage.setItem("theme", choice); } catch (e) {}
		} else {
			root.removeAttribute("data-theme");
			try { localStorage.removeItem("theme"); } catch (e) {}
		}
		showTheme();
	}

	themeButtons.forEach(function(b){
		b.addEventListener("click", function(){ setTheme(b.getAttribute("data-theme-choice")); });
	});

	// Keep other open tabs in step when the choice changes.
	window.addEventListener("storage", function(e){
		if (e.key !== "theme") return;
		if (e.newValue === "light" || e.newValue === "dark") root.setAttribute("data-theme", e.newValue);
		else root.removeAttribute("data-theme");
		showTheme();
	});

	showTheme();

	/* ---------- Scroll reveal ---------- */
	var reveals = document.querySelectorAll(".reveal");
	if ("IntersectionObserver" in window){
		var io = new IntersectionObserver(function(entries){
			entries.forEach(function(entry){
				if (entry.isIntersecting){
					entry.target.classList.add("in");
					io.unobserve(entry.target);
				}
			});
		}, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
		reveals.forEach(function(el, i){
			el.style.transitionDelay = ((i % 3) * 80) + "ms";
			io.observe(el);
		});
	} else {
		reveals.forEach(function(el){ el.classList.add("in"); });
	}

	/* ---------- Time zone helpers ---------- */

	// Parts of a moment as seen in a given time zone.
	function partsIn(tz, date){
		var p = new Intl.DateTimeFormat("en-US", {
			timeZone: tz, hourCycle: "h23", weekday: "short",
			year: "numeric", month: "2-digit", day: "2-digit",
			hour: "2-digit", minute: "2-digit", second: "2-digit"
		}).formatToParts(date);
		var o = {};
		p.forEach(function(x){ o[x.type] = x.value; });
		return {
			year: +o.year, month: +o.month, day: +o.day,
			hour: +o.hour % 24, minute: +o.minute, second: +o.second,
			weekday: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(o.weekday)
		};
	}

	// The UTC instant for a wall-clock time in New Zealand on a given NZ date.
	function nzWallToInstant(y, m, d, hh, mm){
		var guess = Date.UTC(y, m - 1, d, hh, mm);
		var p = partsIn(NZ_TZ, new Date(guess));
		var offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess;
		return new Date(guess - offset);
	}

	function fmtTime(date, tz){
		return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz });
	}

	/* ---------- Show my hours in the visitor's time zone ---------- */
	var schedules = document.querySelectorAll(".schedule[data-local]");
	var visitorInNZ = visitorTZ === NZ_TZ || /^Pacific\/(Auckland|Chatham)$/.test(visitorTZ);

	if (schedules.length && visitorTZ && !visitorInNZ){
		var today = partsIn(NZ_TZ, new Date());
		schedules.forEach(function(list){
			var items = list.querySelectorAll("li");
			SCHEDULE.forEach(function(slot, i){
				var li = items[i];
				if (!li) return;
				var s = slot.start.split(":"), e = slot.end.split(":");
				var startI = nzWallToInstant(today.year, today.month, today.day, +s[0], +s[1]);
				var endI   = nzWallToInstant(today.year, today.month, today.day, +e[0], +e[1]);
				var local  = partsIn(visitorTZ, startI);
				var dayDiff = Math.round(
					(Date.UTC(local.year, local.month - 1, local.day) -
					 Date.UTC(today.year, today.month - 1, today.day)) / 86400000);
				var note = dayDiff < 0 ? " (the day before, your time)"
				         : dayDiff > 0 ? " (the day after, your time)" : "";
				var span = document.createElement("span");
				span.className = "local";
				span.textContent = "Your time: " + fmtTime(startI, visitorTZ) + " – " +
					fmtTime(endI, visitorTZ) + note;
				li.appendChild(span);
			});
		});
		var tzLabels = document.querySelectorAll("[data-visitor-tz]");
		tzLabels.forEach(function(el){ el.textContent = visitorTZ.replace(/_/g, " "); });
	}

	/* ---------- Booking form ---------- */
	var form = document.querySelector("form.booking");
	if (!form) return;

	var dateInput = form.querySelector("input[name='Preferred date']");
	var timeSelect = form.querySelector("select[name='Preferred time']");
	var tzField   = form.querySelector("input[name='Student time zone']");
	var nzField   = form.querySelector("input[name='Requested time in NZ']");
	var preview   = form.querySelector(".nz-preview");

	if (tzField) tzField.value = visitorTZ || "Unknown";
	if (timeSelect) timeSelect.required = true;

	// Earliest bookable date: 7 days from today (visitor's calendar).
	if (dateInput){
		var min = new Date();
		min.setDate(min.getDate() + 7);
		var iso = min.getFullYear() + "-" +
			String(min.getMonth() + 1).padStart(2, "0") + "-" +
			String(min.getDate()).padStart(2, "0");
		dateInput.min = iso;
	}

	function toMin(hhmm){ var a = hhmm.split(":"); return +a[0] * 60 + +a[1]; }

	// 25 min for the free first meeting, 50 min for a paid lesson.
	function sessionMinutes(){
		var r = form.querySelector("input[name='Session']:checked");
		return r && /25/.test(r.value) ? 25 : 50;
	}

	// Every start time (on the hour and half-hour, NZ time) that fits fully inside
	// my hours and falls on the given date in the visitor's own time zone.
	function slotsFor(dateStr){
		var p = dateStr.split("-").map(Number);
		var dur = sessionMinutes(), out = [];
		for (var k = -1; k <= 2; k++){           // NZ dates around the chosen date
			var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + k));
			var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate(), wd = d.getUTCDay();
			SCHEDULE.forEach(function(slot){
				if (slot.days.indexOf(wd) === -1) return;
				for (var t = toMin(slot.start); t + dur <= toMin(slot.end); t += 30){
					var inst = nzWallToInstant(y, m, dd, Math.floor(t / 60), t % 60);
					if (inst.getFullYear() === p[0] && inst.getMonth() + 1 === p[1] && inst.getDate() === p[2]){
						out.push(inst);
					}
				}
			});
		}
		return out.sort(function(a, b){ return a - b; });
	}

	function nzLong(inst){
		return inst.toLocaleString("en-NZ", {
			timeZone: NZ_TZ, weekday: "long", day: "numeric", month: "long",
			hour: "numeric", minute: "2-digit"
		});
	}

	function setPlaceholder(text){
		timeSelect.innerHTML = "";
		var o = document.createElement("option");
		o.value = ""; o.textContent = text;
		timeSelect.appendChild(o);
	}

	function fillTimes(){
		if (!dateInput || !timeSelect) return;
		var previous = timeSelect.selectedOptions[0] && timeSelect.selectedOptions[0].dataset.iso;
		if (!dateInput.value){
			setPlaceholder(timeSelect.dataset.empty || "Pick a date first");
			timeSelect.disabled = true;
			updatePreview();
			return;
		}
		var slots = slotsFor(dateInput.value);
		if (!slots.length){
			setPlaceholder(timeSelect.dataset.none || "No lesson times on this day");
			timeSelect.disabled = true;
			updatePreview();
			return;
		}
		setPlaceholder(timeSelect.dataset.choose || "Choose a time");
		slots.forEach(function(inst){
			var o = document.createElement("option");
			var local = inst.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
			var nz = inst.toLocaleTimeString("en-NZ", { timeZone: NZ_TZ, hour: "numeric", minute: "2-digit" });
			o.value = local;
			o.textContent = visitorInNZ ? local : local + "  (" + nz + " NZ)";
			o.dataset.iso = inst.toISOString();
			if (o.dataset.iso === previous) o.selected = true;
			timeSelect.appendChild(o);
		});
		timeSelect.disabled = false;
		updatePreview();
	}

	function updatePreview(){
		if (!preview || !timeSelect) return;
		var opt = timeSelect.selectedOptions[0];
		if (!dateInput.value){
			preview.className = "nz-preview";
		} else if (timeSelect.disabled){
			preview.textContent = timeSelect.dataset.none || "No lesson times on this day. Please pick another date.";
			preview.className = "nz-preview show warn";
		} else if (opt && opt.dataset.iso){
			var nzText = nzLong(new Date(opt.dataset.iso));
			if (nzField) nzField.value = nzText;
			preview.textContent = (preview.dataset.label || "In New Zealand that's") + " " + nzText + ". 👍";
			preview.className = "nz-preview show";
			return;
		} else {
			preview.className = "nz-preview";
		}
		if (nzField) nzField.value = "";
	}

	if (dateInput) dateInput.addEventListener("change", fillTimes);
	if (timeSelect) timeSelect.addEventListener("change", updatePreview);
	form.querySelectorAll("input[name='Session']").forEach(function(r){
		r.addEventListener("change", fillTimes);
	});
	fillTimes();

	form.addEventListener("submit", function(){
		var btn = form.querySelector("button[type='submit']");
		if (btn){
			btn.disabled = true;
			btn.dataset.label = btn.dataset.label || btn.textContent;
			btn.textContent = btn.getAttribute("data-sending") || "Sending…";
		}
	});

	// If someone presses Back after submitting, make the button usable again.
	window.addEventListener("pageshow", function(){
		var btn = form.querySelector("button[type='submit']");
		if (btn && btn.disabled){
			btn.disabled = false;
			if (btn.dataset.label) btn.textContent = btn.dataset.label;
		}
	});
})();
