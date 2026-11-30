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
		{ days: [2, 4], start: "19:00", end: "22:00" }, // Tue & Thu, 7pm–10pm
		{ days: [6, 0], start: "13:00", end: "19:00" }  // Sat & Sun, 1pm–7pm
	];

	var visitorTZ = "";
	try { visitorTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}

	/* ---------- Footer year ---------- */
	var yearEls = document.querySelectorAll("[data-year]");
	for (var y = 0; y < yearEls.length; y++) yearEls[y].textContent = new Date().getFullYear();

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
	var timeInput = form.querySelector("input[name='Preferred time']");
	var tzField   = form.querySelector("input[name='Student time zone']");
	var nzField   = form.querySelector("input[name='Requested time in NZ']");
	var preview   = form.querySelector(".nz-preview");

	if (tzField) tzField.value = visitorTZ || "Unknown";

	// Earliest bookable date: 7 days from today (visitor's calendar).
	if (dateInput){
		var min = new Date();
		min.setDate(min.getDate() + 7);
		var iso = min.getFullYear() + "-" +
			String(min.getMonth() + 1).padStart(2, "0") + "-" +
			String(min.getDate()).padStart(2, "0");
		dateInput.min = iso;
	}

	function withinHours(nz){
		var mins = nz.hour * 60 + nz.minute;
		return SCHEDULE.some(function(slot){
			var s = slot.start.split(":"), e = slot.end.split(":");
			return slot.days.indexOf(nz.weekday) !== -1 &&
				mins >= (+s[0] * 60 + +s[1]) && mins < (+e[0] * 60 + +e[1]);
		});
	}

	function updatePreview(){
		if (!dateInput || !timeInput || !preview) return;
		if (!dateInput.value || !timeInput.value){
			preview.className = "nz-preview";
			if (nzField) nzField.value = "";
			return;
		}
		var when = new Date(dateInput.value + "T" + timeInput.value); // visitor's local time
		if (isNaN(when)) return;
		var nzText = when.toLocaleString("en-NZ", {
			timeZone: NZ_TZ, weekday: "long", day: "numeric", month: "long",
			hour: "numeric", minute: "2-digit"
		});
		if (nzField) nzField.value = nzText;
		var ok = withinHours(partsIn(NZ_TZ, when));
		preview.textContent = ok
			? "That's " + nzText + " in New Zealand. That's within my hours. 👍"
			: "That's " + nzText + " in New Zealand, which is outside my usual hours. " +
			  "You can still send it, and I'll suggest the closest time I have free.";
		preview.className = "nz-preview show" + (ok ? "" : " warn");
	}
	if (dateInput) dateInput.addEventListener("change", updatePreview);
	if (timeInput) timeInput.addEventListener("change", updatePreview);

	form.addEventListener("submit", function(){
		updatePreview();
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
