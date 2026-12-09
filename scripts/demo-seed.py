#!/usr/bin/env python3
"""
Generates supabase/seed/demo.sql: a complete demo wedding ("Sofia & Mateo", slug "demo")
with ~150 guests, RSVPs, meals, a floor plan with seats, messages, tasks and a day-of
timeline. Dates are relative to the day the SQL runs, so the demo always looks current.

    python3 scripts/demo-seed.py            # writes the SQL
    # then run supabase/seed/demo.sql in the Supabase SQL editor (re-runnable)

The SQL deletes and recreates the "demo" event. It makes demo@getcelebra.com the owner
if that user exists.
"""
import json
import random
import uuid
from pathlib import Path

random.seed(22)
NS = uuid.UUID("6c1b1c3e-2d1f-4c55-9d37-0b7f5d1e0a11")
uid = lambda *k: str(uuid.uuid5(NS, "/".join(map(str, k))))
q = lambda s: "null" if s is None else "'" + str(s).replace("'", "''") + "'"
arr = lambda xs: "array[" + ",".join(q(x) for x in xs) + "]::text[]" if xs else "'{}'::text[]"
EV = uid("event")
DAY = "(current_date + 164)"  # wedding ~5 months out
ago = lambda days, hours=0: f"(now() - interval '{days} days {hours} hours')"

FIRST_F = ["Sofia", "Valentina", "Camila", "Isabella", "Lucia", "Emma", "Olivia", "Mia", "Ava", "Grace", "Chloe", "Natalia", "Elena", "Rachel", "Hannah", "Leah", "Maya", "Noa", "Julia", "Sara", "Ana", "Paula", "Daniela", "Rosa", "Clara", "Laura", "Nicole", "Megan", "Abby", "Zoe"]
FIRST_M = ["Mateo", "Daniel", "David", "Lucas", "Diego", "Sam", "Ethan", "Noah", "Leo", "Adam", "Ben", "Jake", "Michael", "Tomás", "Andrés", "Javier", "Marco", "Nico", "Gabriel", "Oliver", "Ryan", "Josh", "Eli", "Aaron", "Luis", "Carlos", "Felipe", "Max", "Owen", "Alex"]
KIDS = ["Lily", "Theo", "Mila", "Leo", "Nora", "Gael", "Ari", "Ivy", "Sol", "Emi", "Teo", "Luna"]
LAST = ["Garcia", "Levy", "Ruiz", "Cohen", "Martinez", "Klein", "Herrera", "Goldberg", "Lopez", "Friedman", "Torres", "Shapiro", "Romero", "Katz", "Navarro", "Weiss", "Morales", "Stein", "Castro", "Rosen", "Vargas", "Adler", "Rivera", "Mendez", "Bloom", "Ortiz", "Hart", "Silva", "Green", "Reyes"]
MEALS = ["Chicken", "Fish", "Beef", "Vegetarian"]
DIET = ["Vegetarian", "Gluten-free", "Nut allergy", "Vegan", "Kosher", "Lactose intolerant", "Shellfish allergy"]

sql: list[str] = []
add = sql.append

add("begin;")
add("delete from campaigns where event_id in (select id from events where slug = 'demo');")
add("delete from automations where event_id in (select id from events where slug = 'demo');")
add("delete from events where slug = 'demo';")
add(f"""insert into events (id, slug, type, title, hosts, event_date, timezone, locale, status, rsvp_deadline, limits, meal_options, final_count_due, created_at)
values ('{EV}', 'demo', 'wedding', 'Sofia & Mateo''s Wedding', 'Sofia & Mateo', {DAY}, 'America/New_York', 'en', 'draft',
  {DAY} - 37, '{{"max_guests": 300, "max_messages": 2000}}', array['Chicken','Fish','Beef','Vegetarian'], {DAY} - 14, {ago(60)});""")

# Owner: the demo login, if it exists.
add(f"insert into event_members (event_id, user_id, role) select '{EV}', id, 'owner' from auth.users where email = 'demo@getcelebra.com' on conflict do nothing;")

# Sessions
S1, S2 = uid("s", 1), uid("s", 2)
add(f"""insert into event_sessions (id, event_id, name, starts_at, venue_name, address, map_url, sort) values
('{S1}', '{EV}', 'Ceremony', ({DAY} + time '16:00') at time zone 'America/New_York', 'Vizcaya Gardens', '3251 S Miami Ave, Miami, FL', 'https://maps.google.com/?q=Vizcaya+Museum+and+Gardens', 0),
('{S2}', '{EV}', 'Reception', ({DAY} + time '18:00') at time zone 'America/New_York', 'The Grand Ballroom', '3251 S Miami Ave, Miami, FL', 'https://maps.google.com/?q=Vizcaya+Museum+and+Gardens', 1);""")

# Website
sections = [
    {"id": "hero", "type": "hero", "title": "Sofia & Mateo", "subtitle": "We're getting married!", "imageUrl": "https://images.unsplash.com/photo-1519741497674-611481863552?w=1600&q=80"},
    {"id": "countdown", "type": "countdown"},
    {"id": "story", "type": "text", "title": "Our story", "body": "We met on a rainy Tuesday in Brooklyn, both reaching for the last copy of the same book. Seven years, two cities and one very patient dog later, we're getting married — and we can't imagine celebrating without you."},
    {"id": "schedule", "type": "schedule", "title": "Schedule"},
    {"id": "dress", "type": "text", "title": "Dress code", "body": "Garden formal. The ceremony is on the lawn, so leave the stilettos at home!"},
    {"id": "gifts", "type": "gifts", "title": "Registry", "text": "Your presence is the best gift. If you'd like to give something, we've put together a honeymoon fund and a small registry.", "links": [{"label": "Honeymoon fund", "url": "https://example.com/honeymoon"}, {"label": "Crate & Barrel", "url": "https://www.crateandbarrel.com/gift-registry"}]},
    {"id": "gallery", "type": "gallery", "title": "Gallery", "images": [
        "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=900&q=80",
        "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=900&q=80",
        "https://images.unsplash.com/photo-1460978812857-470ed1c77af0?w=900&q=80"]},
    {"id": "rsvp", "type": "rsvp", "title": "RSVP", "text": "Kindly reply by the RSVP deadline. We saved a seat just for you."},
    {"id": "faq", "type": "faq", "title": "FAQ", "items": [
        {"q": "Are kids welcome?", "a": "Absolutely! There's a kids' menu and a supervised play corner."},
        {"q": "Is there parking?", "a": "Free valet parking at the main entrance."},
        {"q": "Where should I stay?", "a": "We have a room block at the Mayfair Hotel until April 1 — mention our names."}]},
]
add(f"insert into event_sites (event_id, theme_id, sections, published, style) values ('{EV}', 'garden', {q(json.dumps(sections))}::jsonb, true, '{{}}'::jsonb);")

# RSVP questions
QSONG, QSHUTTLE = uid("q", 1), uid("q", 2)
add(f"""insert into rsvp_questions (id, event_id, label, kind, options, per_guest, sort) values
('{QSONG}', '{EV}', 'What song will get you on the dance floor?', 'text', '{{}}', false, 0),
('{QSHUTTLE}', '{EV}', 'Will you take the shuttle from the hotel?', 'select', array['Yes','No'], false, 1);""")

# Guests: ~60 households, 150 people
SONGS = ["September – Earth, Wind & Fire", "Despacito", "Mr. Brightside", "Dancing Queen", "Vivir Mi Vida", "Uptown Funk", "Shout", "La Bamba", "Don't Stop Me Now", "Hava Nagila"]
households, guests = [], []
names_used = set()
hh_i = 0
while len(guests) < 150:
    hh_i += 1
    last = LAST[hh_i % len(LAST)] if hh_i <= len(LAST) else random.choice(LAST)
    side = "Sofia" if hh_i % 2 else "Mateo"
    kind = random.choices(["couple", "family", "single", "couple"], [4, 3, 3, 1])[0]
    tags = [random.choice(["Family", "College friends", "Work", "Childhood friends", "Neighbors"])] if random.random() < 0.8 else []
    if "Family" in tags or kind == "family":
        tags = ["Family"]
    members = []
    if kind in ("couple", "family"):
        members += [(random.choice(FIRST_F), False), (random.choice(FIRST_M), False)]
    else:
        members += [(random.choice(FIRST_F + FIRST_M), False)]
    if kind == "family":
        members += [(k, True) for k in random.sample(KIDS, random.choice([1, 2, 2, 3]))]
    members = members[: 150 - len(guests)]
    hid = uid("hh", hh_i)
    hname = f"The {last} family" if kind == "family" else (f"{members[0][0]} & {members[1][0]} {last}" if len(members) > 1 else f"{members[0][0]} {last}")
    plus = 1 if kind == "single" and random.random() < 0.4 else 0
    # household-level RSVP outcome
    r = random.random()
    status = "yes" if r < 0.70 else "no" if r < 0.80 else "maybe" if r < 0.87 else "pending"
    responded = None if status == "pending" else ago(random.randint(0, 34), random.randint(0, 23))
    if hh_i <= 6 and status != "pending":
        responded = f"(now() - interval '{hh_i * 37} minutes')"  # fresh activity
    channel = random.choice(["web", "web", "whatsapp", "whatsapp", "email"])
    households.append(dict(id=hid, name=hname, side=side, tags=tags, plus=plus, status=status, responded=responded, channel=channel, members=[]))
    for j, (first, child) in enumerate(members):
        gid = uid("g", hh_i, j)
        email = None if child else f"{first.lower().replace('á','a').replace('é','e').replace('ó','o')}.{last.lower()}{hh_i}@example.com"
        phone = None if child or random.random() < 0.15 else f"+1305555{1000 + hh_i * 10 + j:04d}"
        if not child and random.random() < 0.05:
            email = phone = None  # a few with no contact
        g = dict(id=gid, hh=hid, first=first, last=last, email=email, phone=phone, child=child,
                 meal=None, dietary=None, status=status)
        if status == "yes":
            g["meal"] = "Kids menu" if child else (random.choice(MEALS) if random.random() < 0.88 else None)
            if random.random() < 0.15:
                g["dietary"] = random.choice(DIET)
        guests.append(g)
        households[-1]["members"].append(g)

add("insert into households (id, event_id, name, side, tags, max_plus_ones, created_at) values\n" + ",\n".join(
    f"('{h['id']}', '{EV}', {q(h['name'])}, {q(h['side'])}, {arr(h['tags'])}, {h['plus']}, {ago(58)})" for h in households) + ";")
add("insert into guests (id, event_id, household_id, first_name, last_name, email, phone, is_child, meal, dietary, created_at) values\n" + ",\n".join(
    f"('{g['id']}', '{EV}', '{g['hh']}', {q(g['first'])}, {q(g['last'])}, {q(g['email'])}, {q(g['phone'])}, {str(g['child']).lower()}, {q(g['meal'])}, {q(g['dietary'])}, {ago(58)})" for g in guests) + ";")

rows = []
for h in households:
    for g in h["members"]:
        for s in (S1, S2):
            st = h["status"]
            if st == "yes" and s == S1 and random.random() < 0.06:
                st = "no"  # reception only
            rows.append(f"('{g['id']}', '{s}', '{EV}', '{st}', {q(h['channel']) if h['responded'] else 'null'}, {h['responded'] or 'null'})")
add("insert into rsvp_responses (guest_id, session_id, event_id, status, channel, responded_at) values\n" + ",\n".join(rows) + ";")

ans = []
for h in households:
    if h["status"] == "yes":
        lead = h["members"][0]
        if random.random() < 0.6:
            ans.append(f"('{QSONG}', '{lead['id']}', '{EV}', {q(random.choice(SONGS))})")
        ans.append(f"('{QSHUTTLE}', '{lead['id']}', '{EV}', {q(random.choice(['Yes', 'No', 'No']))})")
add("insert into rsvp_answers (question_id, guest_id, event_id, value) values\n" + ",\n".join(ans) + ";")

# Templates, campaigns, automation, messages
T_EMAIL, T_REM, T_WA = uid("t", 1), uid("t", 2), uid("t", 3)
add(f"""insert into message_templates (id, event_id, channel, name, subject, body, wa_template_name, wa_language) values
('{T_EMAIL}', '{EV}', 'email', 'Invitation', 'Sofia & Mateo — You''re invited!', 'Hi {{{{first_name}}}},\n\nWe''d love for you to join us at {{{{event_title}}}} on {{{{event_date}}}}.\n\nEverything you need to know, and your RSVP, is on our page.', null, null),
('{T_REM}', '{EV}', 'email', 'RSVP reminder', 'Will you join us? Please RSVP', 'Hi {{{{first_name}}}},\n\nWe haven''t received your RSVP for {{{{event_title}}}} yet. Could you let us know using the link below?', null, null),
('{T_WA}', '{EV}', 'whatsapp', 'WhatsApp invitation', null, 'Hi {{{{first_name}}}}, you''re invited to {{{{event_title}}}} on {{{{event_date}}}}. RSVP here: {{{{rsvp_link}}}}', 'event_invitation', 'en_US');""")
C1, C2 = uid("c", 1), uid("c", 2)
add(f"""insert into campaigns (id, event_id, template_id, name, audience, scheduled_at, status, created_at) values
('{C1}', '{EV}', '{T_WA}', 'WhatsApp invitations', '{{}}', null, 'done', {ago(35)}),
('{C2}', '{EV}', '{T_EMAIL}', 'Email invitations', '{{}}', null, 'done', {ago(35)});""")
add(f"insert into automations (id, event_id, template_id, name, days_before, audience, enabled) values ('{uid('a', 1)}', '{EV}', '{T_REM}', 'RSVP reminder', 45, '{{\"rsvp\": [\"pending\"]}}', true);")

msgs = []
for h in households:
    for g in h["members"]:
        if g["child"]:
            continue
        for ch, addr, camp, tpl in (("whatsapp", g["phone"], C1, T_WA), ("email", g["email"], C2, T_EMAIL)):
            if not addr:
                continue
            d = random.randint(30, 35)
            replied = h["status"] != "pending" and h["channel"] == ch
            if random.random() < 0.03:
                st, extra = "failed", "'Recipient not reachable'"
            elif replied:
                st, extra = "replied", "null"
            else:
                st, extra = random.choice(["read", "read", "delivered"] if ch == "whatsapp" else ["opened", "opened", "delivered", "clicked"]), "null"
            sent = ago(d)
            delivered = "null" if st == "failed" else ago(d, -1)
            opened = ago(d - 1) if st in ("read", "opened", "clicked", "replied") else "null"
            rep = ago(d - 2) if st == "replied" else "null"
            msgs.append(f"('{uid('m', g['id'], ch)}', '{EV}', '{g['id']}', '{camp}', '{ch}', {q(addr)}, '{tpl}', '{st}', {extra}, 1, {sent}, {sent}, {delivered}, {opened}, {rep})")
add("insert into messages (id, event_id, guest_id, campaign_id, channel, to_address, template_id, status, error, attempts, queued_at, sent_at, delivered_at, opened_at, replied_at) values\n" + ",\n".join(msgs) + ";")

# Floor plan
L = uid("layout")
add(f"insert into venue_layouts (id, event_id, name, width, height, share_enabled, share_seating) values ('{L}', '{EV}', 'Grand Ballroom', 1600, 1000, true, true);")
items = [("dance_floor", "Dance floor", 800, 330, 320, 320), ("dj", "DJ", 800, 120, 120, 60), ("bar", "Bar", 1480, 500, 60, 160),
         ("cake", "Cake", 120, 860, 60, 60), ("gifts", "Gifts & cards", 260, 940, 120, 50), ("entrance", "Entrance", 800, 985, 120, 20)]
add("insert into layout_items (id, layout_id, event_id, kind, label, x, y, w, h) values\n" + ",\n".join(
    f"('{uid('item', k)}', '{L}', '{EV}', '{k}', {q(lbl)}, {x}, {y}, {w}, {h})" for k, lbl, x, y, w, h in items) + ";")
tables = [("Sweetheart", "rect", 2, 800, 560, "sweetheart", 48, True)]
pos = [(200, 200), (380, 200), (200, 400), (380, 400), (200, 600), (380, 600), (560, 740),
       (1220, 200), (1400, 200), (1220, 400), (1400, 400), (1220, 600), (1400, 600), (1040, 740)]
for i, (x, y) in enumerate(pos):
    tables.append((f"Table {i + 1}", "round", 8, x, y, "round60", 60, False))
tids = [uid("table", t[0]) for t in tables]
add("insert into seating_tables (id, layout_id, event_id, label, shape, capacity, x, y, preset, size_in, one_sided) values\n" + ",\n".join(
    f"('{tid}', '{L}', '{EV}', {q(t[0])}, '{t[1]}', {t[2]}, {t[3]}, {t[4]}, '{t[5]}', {t[6]}, {str(t[7]).lower()})" for tid, t in zip(tids, tables)) + ";")

# Seat attending households, keeping each together, leaving ~10% unseated.
free = {tid: t[2] for tid, t in zip(tids[1:], tables[1:])}
order = list(free)
seats = []
for h in households:
    if h["status"] != "yes" or random.random() < 0.1:
        continue
    people = [g for g in h["members"]]
    for tid in sorted(order, key=lambda t: (households.index(h) % 2 == 0) ^ (order.index(t) < 7)):
        if free[tid] >= len(people):
            for g in people:
                seats.append(f"('{L}', '{g['id']}', '{tid}', '{EV}', {tables[tids.index(tid)][2] - free[tid]})")
                free[tid] -= 1
            break
add("insert into seat_assignments (layout_id, guest_id, table_id, event_id, seat_index) values\n" + ",\n".join(seats) + ";")

# Tasks
TASKS = [("Book the venue", 300, True, "Vendors"), ("Hire the photographer", 270, True, "Vendors"), ("Publish the wedding website", 220, True, "Guests"),
         ("Send save-the-dates", 190, True, "Guests"), ("Book the band", 160, True, "Vendors"), ("Order the wedding dress", 150, True, "Attire"),
         ("Send invitations by WhatsApp", 35, True, "Guests"), ("Book the florist", 12, False, "Vendors"), ("Choose the cake flavors", 4, False, "Food"),
         ("Reserve the hotel room block", -2, False, "Guests"), ("Finalize the menu with the caterer", -20, False, "Food"),
         ("Buy the wedding rings", -45, False, "Attire"), ("Send RSVP reminders", -120, False, "Guests"), ("Send final head count to the venue", -150, False, "Vendors"),
         ("Seating chart to the venue", -155, False, "Vendors"), ("Pack for the honeymoon", -162, False, "Personal")]
add("insert into tasks (id, event_id, title, category, assignee, due_date, done_at) values\n" + ",\n".join(
    f"('{uid('task', i)}', '{EV}', {q(t)}, {q(c)}, {q(random.choice(['Sofia', 'Mateo', 'Planner']))}, current_date - {d}, {ago(d - 3) if done else 'null'})"
    for i, (t, d, done, c) in enumerate(TASKS)) + ";")

# Day-of timeline
DAYPLAN = [("09:00", None, "Hair & makeup", "Bridal suite", "Sofia, bridesmaids"), ("12:00", None, "Photographer arrives", None, "Photographer"),
           ("14:30", None, "First look", "Rose garden", "Sofia, Mateo, photographer"), ("15:00", None, "Wedding party photos", "Gardens", "Wedding party"),
           ("16:00", "16:30", "Ceremony", "Vizcaya Gardens", "Everyone"), ("16:30", None, "Family photos", "Main stairs", "Both families"),
           ("17:00", None, "Cocktail hour", "Terrace", "Band, bar"), ("18:00", None, "Grand entrance", "Ballroom", "DJ"),
           ("18:15", None, "Dinner", "Ballroom", "Caterer"), ("19:15", None, "Toasts", "Ballroom", "Maid of honor, best man"),
           ("19:30", None, "First dance", "Dance floor", "DJ"), ("20:30", None, "Cake cutting", "Ballroom", "Caterer"), ("22:30", "23:00", "Send-off", "Main entrance", "Everyone")]
add("insert into timeline_items (id, event_id, day, start_time, end_time, title, location, people) values\n" + ",\n".join(
    f"('{uid('tl', i)}', '{EV}', {DAY}, '{s}', {q(e)}, {q(t)}, {q(loc)}, {q(p)})" for i, (s, e, t, loc, p) in enumerate(DAYPLAN)) + ";")

add("commit;")
out = Path(__file__).resolve().parent.parent / "supabase" / "seed" / "demo.sql"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("-- Generated by scripts/demo-seed.py. Re-runnable: replaces the 'demo' event.\n" + "\n".join(sql) + "\n")
yes = sum(1 for g in guests if g["status"] == "yes")
print(f"{out}: {len(households)} households, {len(guests)} guests ({yes} attending), {len(seats)} seated, {len(msgs)} messages")
